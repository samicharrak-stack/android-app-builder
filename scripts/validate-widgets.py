"""Reject RemoteViews resources that Android cannot inflate before packaging."""
from pathlib import Path
import argparse
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
NS = "{http://schemas.android.com/apk/res/android}"


def validate_layout(path):
    root = ET.parse(path).getroot()
    allowed = {"FrameLayout", "LinearLayout", "RelativeLayout", "TextView", "ImageView", "ProgressBar", "Button", "Space", "View"}
    for view in root.iter():
        if view.tag not in allowed:
            raise ValueError(f"{path.name}: unsupported RemoteViews class {view.tag}")
        if view.get(NS + "autoSizeTextType") == "uniform":
            minimum = view.get(NS + "autoSizeMinTextSize")
            maximum = view.get(NS + "autoSizeMaxTextSize")
            if minimum and maximum and float(maximum.removesuffix("sp")) <= float(minimum.removesuffix("sp")):
                raise ValueError(f"{path.name}: maximum text size must exceed minimum")


def validate(manifest=None):
    resources = ROOT / "native/android/res"
    layouts = list((resources / "layout").glob("sakina_widget*.xml"))
    for path in layouts:
        validate_layout(path)
    for path in (resources / "xml").glob("sakina_widget*_info.xml"):
        provider = ET.parse(path).getroot()
        name = provider.get(NS + "initialLayout", "").removeprefix("@layout/")
        if not (resources / "layout" / (name + ".xml")).is_file():
            raise ValueError(f"{path.name}: initial layout missing")
    if manifest:
        receivers = ET.parse(manifest).getroot().findall("application/receiver")
        registered = [r for r in receivers if r.find("meta-data") is not None and r.find("meta-data").get(NS + "name") == "android.appwidget.provider"]
        if len(registered) != len(layouts):
            raise ValueError("Not all widget providers were registered")
    print(f"Validated {len(layouts)} Android widgets")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest")
    validate(parser.parse_args().manifest)