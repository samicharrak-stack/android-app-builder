"""Package native media from maintained resources and the original public audio provider.

No preview URLs, credentials or Lovable storage keys are required on the CI runner.
"""
from pathlib import Path
import concurrent.futures
import json
import shutil
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parent.parent


def safe_target(root, path):
    target = (Path(root) / path.lstrip('/')).resolve()
    if not target.is_relative_to(Path(root).resolve()):
        raise ValueError('Media path escapes the public directory')
    return target


def fetch_audio(entry, public=None):
    path, url = entry
    if not path.startswith('/audio/') or not url.startswith('https://everyayah.com/data/'):
        raise ValueError('Unsupported audio source')
    target = safe_target(public or ROOT / 'public', path)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.stat().st_size > 1000:
        return
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'Sakina media packaging'})
            with urllib.request.urlopen(request, timeout=60) as response:
                data = response.read()
            if len(data) < 1000 or not (data.startswith(b'ID3') or data[0] == 0xff):
                raise ValueError('Audio provider did not return an MP3')
            temp = target.with_suffix('.tmp')
            temp.write_bytes(data)
            temp.replace(target)
            return
        except Exception:
            if attempt == 2:
                raise


def main():
    media = json.loads((ROOT / 'src/assets/media-map.json').read_text())
    public = ROOT / 'public'
    for name in ('amiri_bold.ttf', 'plex_arabic_regular.ttf', 'plex_arabic_semibold.ttf'):
        target = public / 'fonts' / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / 'native/android/res/font' / name, target)
    target = public / 'assets/adhan-bg.jpg'
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / 'native/android/res/drawable/sakina_alert_scene.jpg', target)
    for size in (192, 512):
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i',
                        str(ROOT / 'native/ios/AppIcon-1024.png'), '-vf', f'scale={size}:{size}',
                        str(public / f'icon-{size}.png')], check=True)
    for name, source in [('icon-maskable-512.png', 'icon-512.png'),
                         ('app-icon.png', 'icon-512.png'), ('apple-touch-icon.png', 'icon-192.png')]:
        shutil.copy2(public / source, public / name)
    subprocess.run(['python3', str(ROOT / 'scripts/prepare-adhan.py')], check=True)
    audio = [(path, url) for path, url in media.items() if path.startswith('/audio/')]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(fetch_audio, audio))
    print(f'Packaged {len(audio)} recitations, adhan, fonts and icons without secrets.')


if __name__ == '__main__':
    main()