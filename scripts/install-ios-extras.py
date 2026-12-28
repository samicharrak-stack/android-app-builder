#!/usr/bin/env python3
"""Configure the Capacitor-generated iOS Xcode project for Sakina."""
from __future__ import annotations

import json
import os
import plistlib
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IOS_APP = ROOT / "ios" / "App" / "App"
XCODEPROJ = ROOT / "ios" / "App" / "App.xcodeproj"
PBXPROJ = XCODEPROJ / "project.pbxproj"
INFO_PLIST = IOS_APP / "Info.plist"
ICON_SRC = ROOT / "native" / "ios" / "AppIcon-1024.png"
ADHAN_SRC = ROOT / "native" / "ios" / "adhan.caf"


def configure_info_plist() -> None:
    if not INFO_PLIST.exists():
        raise FileNotFoundError(f"Missing {INFO_PLIST}; run 'npx cap add ios' first.")
    with INFO_PLIST.open("rb") as f:
        data = plistlib.load(f)

    data["CFBundleDisplayName"] = "سكينة"
    data["CFBundleDevelopmentRegion"] = "ar"
    data["CFBundleLocalizations"] = ["ar", "en"]
    data["NSLocationWhenInUseUsageDescription"] = (
        "يحتاج تطبيق سكينة إلى موقعك لحساب مواقيت الصلاة واتجاه القبلة بدقة."
    )
    data["NSMicrophoneUsageDescription"] = (
        "يحتاج تطبيق سكينة إلى الميكروفون للاستماع إلى تسميعك ومقارنته بنص الآية."
    )
    data["NSSpeechRecognitionUsageDescription"] = (
        "يستخدم تطبيق سكينة التعرّف الصوتي لمراجعة التسميع باللغة العربية."
    )
    bg_modes = list(data.get("UIBackgroundModes") or [])
    if "audio" not in bg_modes:
        bg_modes.append("audio")
    data["UIBackgroundModes"] = bg_modes
    data["ITSAppUsesNonExemptEncryption"] = False
    build_num = os.environ.get("BUILD_NUMBER")
    if build_num and build_num.isdigit():
        data["CFBundleVersion"] = build_num

    with INFO_PLIST.open("wb") as f:
        plistlib.dump(data, f, sort_keys=False)
    print("Updated Info.plist")


def configure_app_icon() -> None:
    if not ICON_SRC.exists():
        raise FileNotFoundError(f"Missing {ICON_SRC}")
    iconset = IOS_APP / "Assets.xcassets" / "AppIcon.appiconset"
    iconset.mkdir(parents=True, exist_ok=True)
    for old in iconset.glob("*.png"):
        old.unlink()

    target = iconset / "AppIcon-512@2x.png"
    shutil.copy2(ICON_SRC, target)

    contents = {
        "images": [
            {
                "filename": "AppIcon-512@2x.png",
                "idiom": "universal",
                "platform": "ios",
                "size": "1024x1024",
            }
        ],
        "info": {"author": "xcode", "version": 1},
    }
    (iconset / "Contents.json").write_text(json.dumps(contents, indent=2) + "\n", encoding="utf-8")
    print(f"Copied 1024x1024 opaque AppIcon to {target}")


def register_adhan_caf() -> None:
    if not ADHAN_SRC.exists():
        raise FileNotFoundError(f"Missing {ADHAN_SRC}")
    dst = IOS_APP / "adhan.caf"
    shutil.copy2(ADHAN_SRC, dst)

    if not PBXPROJ.exists():
        raise FileNotFoundError(f"Missing {PBXPROJ}")
    text = PBXPROJ.read_text(encoding="utf-8")
    if "adhan.caf" in text:
        print("adhan.caf already registered in project.pbxproj")
        return

    file_ref_id = "5A4B3C2D1E0F9A8B7C6D5E41"
    build_file_id = "5A4B3C2D1E0F9A8B7C6D5E42"

    # 1. PBXBuildFile section
    build_entry = f"\t\t{build_file_id} /* adhan.caf in Resources */ = {{isa = PBXBuildFile; fileRef = {file_ref_id} /* adhan.caf */; }};\n"
    text, n1 = re.subn(
        r"(/\* Begin PBXBuildFile section \*/\n)",
        lambda m: m.group(1) + build_entry,
        text,
        count=1,
    )

    # 2. PBXFileReference section
    ref_entry = f"\t\t{file_ref_id} /* adhan.caf */ = {{isa = PBXFileReference; lastKnownFileType = audio; path = adhan.caf; sourceTree = \"<group>\"; }};\n"
    text, n2 = re.subn(
        r"(/\* Begin PBXFileReference section \*/\n)",
        lambda m: m.group(1) + ref_entry,
        text,
        count=1,
    )

    # 3. Add to App PBXGroup (the group containing Info.plist)
    text, n3 = re.subn(
        r"([^\n]*Info\.plist \*/,\n)",
        lambda m: m.group(1) + f"\t\t\t\t{file_ref_id} /* adhan.caf */,\n",
        text,
        count=1,
    )

    # 4. Add to PBXResourcesBuildPhase (next to Assets.xcassets in Resources)
    text, n4 = re.subn(
        r"([^\n]*Assets\.xcassets in Resources \*/,\n)",
        lambda m: m.group(1) + f"\t\t\t\t{build_file_id} /* adhan.caf in Resources */,\n",
        text,
        count=1,
    )

    if not (n1 and n2 and n3 and n4):
        raise RuntimeError(
            f"Failed to register adhan.caf in project.pbxproj (matches: {n1}, {n2}, {n3}, {n4})"
        )

    PBXPROJ.write_text(text, encoding="utf-8")
    print("Copied and registered adhan.caf in Xcode project")


def ensure_shared_scheme() -> None:
    scheme_dir = XCODEPROJ / "xcshareddata" / "xcschemes"
    scheme_file = scheme_dir / "App.xcscheme"
    if scheme_file.exists():
        print("Shared App.xcscheme already exists")
        return
    text = PBXPROJ.read_text(encoding="utf-8")
    match = re.search(r"([0-9A-F]{24})\s*/\*\s*App\s*\*/\s*=\s*\{\s*isa\s*=\s*PBXNativeTarget;", text)
    target_id = match.group(1) if match else "504EC3031FED79650016851F"
    scheme_dir.mkdir(parents=True, exist_ok=True)
    scheme_xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1600" version="1.7">
   <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES">
      <BuildActionEntries>
         <BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">
            <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{target_id}" BuildableName="App.app" BlueprintName="App" ReferencedContainer="container:App.xcodeproj"/>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>
"""
    scheme_file.write_text(scheme_xml, encoding="utf-8")
    print(f"Created shared App.xcscheme for target {target_id}")


def main() -> int:
    configure_info_plist()
    configure_app_icon()
    register_adhan_caf()
    ensure_shared_scheme()
    return 0


if __name__ == "__main__":
    sys.exit(main())