import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GRADLE = ROOT / "android/app/build.gradle"


def main():
    text = GRADLE.read_text()
    required = ["SIGN_STORE_FILE", "SIGN_STORE_PASSWORD", "SIGN_KEY_ALIAS", "SIGN_KEY_PASSWORD"]
    if any(not os.environ.get(key) for key in required):
        raise SystemExit("Configure Android signing secrets before a release build.")
    code = int(os.environ.get("VERSION_CODE", "1"))
    name = os.environ.get("VERSION_NAME", f"1.{code}")
    if code < 1 or code > 2100000000 or not re.fullmatch(r"[0-9A-Za-z._-]+", name):
        raise SystemExit("Invalid Android version metadata")

    text = re.sub(r"versionCode\s+\d+", f"versionCode {code}", text)
    text = re.sub(r'versionName\s+"[^"]*"', f'versionName "{name}"', text)
    # Android 7.0+ (covers old phones); Capacitor 8 cannot go lower.
    text = re.sub(r"minSdkVersion\s+\S+", "minSdkVersion 24", text)

    signing = '''
    signingConfigs {
        release {
            storeFile file(System.getenv("SIGN_STORE_FILE"))
            storePassword System.getenv("SIGN_STORE_PASSWORD")
            keyAlias System.getenv("SIGN_KEY_ALIAS")
            keyPassword System.getenv("SIGN_KEY_PASSWORD")
            v1SigningEnabled true
            v2SigningEnabled true
        }
    }
'''
    text = text.replace("    buildTypes {", signing + "    buildTypes {", 1)
    text = re.sub(
        r"release\s*\{\s*minifyEnabled\s+\w+",
        "release {\n            signingConfig signingConfigs.release\n            debuggable false\n            minifyEnabled false\n            shrinkResources false",
        text,
        count=1,
    )
    if "signingConfig signingConfigs.release" not in text:
        raise SystemExit("Could not add release signing to build.gradle")
    GRADLE.write_text(text)
    print(f"Release build configured: versionCode {code}, versionName {name}")


if __name__ == "__main__":
    main()
