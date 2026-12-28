import importlib.util
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class TestApkTests(unittest.TestCase):
    def test_test_version_needs_no_signing_secrets(self):
        config = load('test_config', 'configure-test.py')
        with tempfile.TemporaryDirectory() as tmp:
            gradle = Path(tmp) / 'build.gradle'
            gradle.write_text('defaultConfig { versionCode 1\nversionName "1.0" }')
            with patch.dict('os.environ', {}, clear=True):
                config.configure(gradle, 42)
            self.assertIn('versionCode 42', gradle.read_text())
            self.assertIn('versionName "0.42-test"', gradle.read_text())
            self.assertNotIn('signingConfigs', gradle.read_text())
            with self.assertRaises(ValueError):
                config.configure(gradle, 0)

    def test_media_cannot_write_outside_public(self):
        media = load('native_media', 'materialize-media.py')
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                media.safe_target(tmp, '/../private.txt')
            self.assertEqual(media.safe_target(tmp, '/audio/a.mp3'), Path(tmp) / 'audio/a.mp3')

    def test_media_rejects_preview_and_secret_sources(self):
        media = load('native_media', 'materialize-media.py')
        with self.assertRaises(ValueError):
            media.fetch_audio(('/audio/a.mp3', 'https://id-preview--example.lovable.app/audio/a.mp3'))

    def test_ci_builds_installable_signed_test_without_secrets(self):
        workflow = (ROOT / '.github/workflows/andriod.yml').read_text()
        self.assertIn('assembleDebug', workflow)
        self.assertIn('app-debug.apk', workflow)
        self.assertIn('apksigner" verify', workflow)
        self.assertNotIn('${{ secrets.', workflow)
        self.assertIn('install-android-icon.py', workflow)
        self.assertIn('bun run build', workflow)

    def test_android_setup_does_not_request_removed_tools_package(self):
        workflow = (ROOT / '.github/workflows/andriod.yml').read_text()
        setup = re.search(
            r'uses: android-actions/setup-android@v3\n((?: {8,}[^\n]+\n)+)',
            workflow,
        )
        self.assertIsNotNone(setup, 'Android setup must explicitly configure packages')
        packages = re.search(r"packages: ['\"]([^'\"]+)['\"]", setup.group(1))
        self.assertIsNotNone(packages, 'Missing Android SDK packages override')
        self.assertEqual(packages.group(1).split(), ['platform-tools'])

    def test_unsigned_release_is_not_debuggable(self):
        config = load('unsigned_config', 'configure-unsigned-release.py')
        with tempfile.TemporaryDirectory() as tmp:
            gradle = Path(tmp) / 'build.gradle'
            gradle.write_text('android { defaultConfig { versionCode 1\nversionName "1.0" } buildTypes { release { minifyEnabled false } } }')
            with patch.dict('os.environ', {}, clear=True):
                config.configure(gradle, 42)
            result = gradle.read_text()
            self.assertIn('debuggable false', result)
            self.assertIn('versionCode 42', result)
            self.assertNotIn('signingConfig', result)
            with self.assertRaises(ValueError):
                config.configure(gradle, 0)



if __name__ == '__main__':
    unittest.main()