"""Configure a non-debuggable release without signing credentials."""
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def configure(gradle, code):
    if not 1 <= code <= 2100000000:
        raise ValueError('Invalid version code')
    text = Path(gradle).read_text()
    if 'signingConfigs' in text or re.search(r'signingConfig\s+\S+', text):
        raise ValueError('Unsigned release must not contain a signing configuration')
    text, codes = re.subn(r'versionCode\s+\d+', f'versionCode {code}', text)
    text, names = re.subn(r'versionName\s+"[^"]*"', f'versionName "1.{code}"', text)
    text, releases = re.subn(r'(release\s*\{)', r'\1\n            debuggable false', text, count=1)
    if not codes or not names or not releases:
        raise ValueError('Cannot identify Android version and release block')
    Path(gradle).write_text(text)


if __name__ == '__main__':
    configure(ROOT / 'android/app/build.gradle', int(os.environ.get('VERSION_CODE', '1')))
    print('Unsigned release configured; signing is required before installation.')
