"""Assign a valid APK version without release signing credentials."""
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def configure(path, version):
    code = int(version)
    if not 1 <= code <= 2100000000:
        raise ValueError('Invalid version code')
    text = Path(path).read_text()
    text, count = re.subn(r'versionCode\s+\d+', f'versionCode {code}', text, count=1)
    if count != 1:
        raise ValueError('Missing Android versionCode')
    text = re.sub(r'versionName\s+"[^"]*"', f'versionName "0.{code}-test"', text, count=1)
    Path(path).write_text(text)


if __name__ == '__main__':
    configure(ROOT / 'android/app/build.gradle', os.environ.get('VERSION_CODE', '1'))