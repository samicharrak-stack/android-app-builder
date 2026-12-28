import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('android_icon', ROOT / 'scripts/install-android-icon.py')
icon = importlib.util.module_from_spec(spec)
spec.loader.exec_module(icon)


class AndroidIconTests(unittest.TestCase):
    def test_original_icon_is_used_for_all_densities_and_adaptive_launchers(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(icon.subprocess, 'run') as run:
            icon.install(Path(tmp))
            self.assertEqual(run.call_count, 15)
            for call in run.call_args_list:
                self.assertIn(str(ROOT / 'native/ios/AppIcon-1024.png'), call.args[0])
                self.assertTrue(call.kwargs['check'])
            for name in ['ic_launcher', 'ic_launcher_round']:
                xml = ET.parse(Path(tmp) / 'mipmap-anydpi-v26' / f'{name}.xml').getroot()
                self.assertEqual(xml.tag, 'adaptive-icon')
                self.assertEqual(xml.find('foreground').get('{http://schemas.android.com/apk/res/android}drawable'), '@mipmap/ic_launcher_foreground')


if __name__ == '__main__':
    unittest.main()