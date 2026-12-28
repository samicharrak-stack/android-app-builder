import importlib.util
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("release_config", Path(__file__).parents[1] / "configure-release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

class ReleaseTests(unittest.TestCase):
    def test_missing_signing_secrets_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "build.gradle"
            path.write_text("android { buildTypes {} }")
            with patch.object(release, "GRADLE", path), patch.dict(os.environ, {}, clear=True):
                with self.assertRaises(SystemExit):
                    release.main()

    def test_signed_release_never_embeds_passwords(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "build.gradle"
            path.write_text('android {\n    defaultConfig { versionCode 1\n versionName "1.0"\n minSdkVersion rootProject.ext.minSdkVersion }\n    buildTypes {\n        release {\n            minifyEnabled false\n        }\n    }\n}')
            env = {"SIGN_STORE_FILE": "/tmp/test.jks", "SIGN_STORE_PASSWORD": 'sample"$password', "SIGN_KEY_ALIAS": "sampleAlias", "SIGN_KEY_PASSWORD": "sample\\password", "VERSION_CODE": "42"}
            with patch.object(release, "GRADLE", path), patch.dict(os.environ, env, clear=True):
                release.main()
            result = path.read_text()
            self.assertIn("signingConfig signingConfigs.release", result)
            self.assertIn("debuggable false", result)
            self.assertIn("versionCode 42", result)
            self.assertNotIn("abortOnError false", result)
            for value in [env["SIGN_STORE_PASSWORD"], env["SIGN_KEY_PASSWORD"]]:
                self.assertNotIn(value, result)

if __name__ == "__main__":
    unittest.main()
