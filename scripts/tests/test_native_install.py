import importlib.util
import tempfile
import unittest
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('install_extras', ROOT / 'scripts/install-android-extras.py')
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)
NS = '{http://schemas.android.com/apk/res/android}'

class NativeInstallTests(unittest.TestCase):
    def test_microphone_permission_service_query_and_plugin_survive_reinstallation(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            (target / 'AndroidManifest.xml').write_text('<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application /></manifest>')
            installer.install(target)
            installer.install(target)
            manifest = ET.parse(target / 'AndroidManifest.xml').getroot()
            permissions = [e.get(NS + 'name') for e in manifest.findall('uses-permission')]
            self.assertEqual(permissions.count('android.permission.RECORD_AUDIO'), 1)
            self.assertEqual(permissions.count('android.permission.ACCESS_COARSE_LOCATION'), 1)
            self.assertEqual(permissions.count('android.permission.ACCESS_FINE_LOCATION'), 1)
            actions = [e.get(NS + 'name') for e in manifest.findall('queries/intent/action')]
            self.assertEqual(actions.count('android.speech.RecognitionService'), 1)
            main = (target / 'java/app/sakina/prayer/MainActivity.java').read_text()
            self.assertIn('registerPlugin(SakinaSpeechPlugin.class)', main)
            self.assertTrue((target / 'java/app/sakina/prayer/SakinaSpeechPlugin.java').is_file())

if __name__ == '__main__':
    unittest.main()
