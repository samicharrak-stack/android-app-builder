import importlib.util
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('adhan_packaging', ROOT / 'scripts/prepare-adhan.py')
adhan = importlib.util.module_from_spec(spec)
spec.loader.exec_module(adhan)

class AdhanPackagingTests(unittest.TestCase):
    def test_four_remaining_voices_are_packaged_without_removed_voice(self):
        data = b'ID3' + b'\0' * 2000
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(adhan.urllib.request, 'urlopen', side_effect=lambda *args, **kwargs: io.BytesIO(data)), patch.object(adhan.subprocess, 'run'):
                adhan.package(directory)
            root = Path(directory)
            for voice, (_, resource) in adhan.VOICES.items():
                self.assertEqual((root / f'public/adhans/{voice}.mp3').read_bytes(), data)
                self.assertEqual((root / f'native/android/res/raw/{resource}.mp3').read_bytes(), data)
            self.assertEqual((root / 'public/adhan.mp3').read_bytes(), data)
            self.assertEqual((root / 'native/android/res/raw/adhan.mp3').read_bytes(), data)
            self.assertEqual(len(adhan.VOICES), 4)
            self.assertNotIn('nafees', adhan.VOICES)
            self.assertFalse((root / 'public/adhans/nafees.mp3').exists())

    def test_invalid_audio_does_not_get_packaged(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(adhan.urllib.request, 'urlopen', return_value=io.BytesIO(b'<html>missing</html>')):
                with self.assertRaises(ValueError):
                    adhan.package(directory)