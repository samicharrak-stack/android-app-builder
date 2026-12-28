import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("widgets", ROOT / "scripts/validate-widgets.py")
widgets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(widgets)


class WidgetResourcesTests(unittest.TestCase):
    def test_every_widget_has_valid_remoteviews_resources(self):
        widgets.validate()

    def test_equal_auto_size_bounds_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "widget.xml"
            path.write_text('<TextView xmlns:android="http://schemas.android.com/apk/res/android" android:autoSizeTextType="uniform" android:autoSizeMinTextSize="10sp" android:autoSizeMaxTextSize="10sp" />')
            with self.assertRaisesRegex(ValueError, "must exceed minimum"):
                widgets.validate_layout(path)

    def test_custom_views_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "widget.xml"
            path.write_text('<app.sakina.prayer.SakinaPatternView />')
            with self.assertRaisesRegex(ValueError, "unsupported RemoteViews"):
                widgets.validate_layout(path)