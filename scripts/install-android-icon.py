"""Install the supplied Sakina icon in legacy and adaptive Android launchers."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent.parent


def install(target=None):
    res = Path(target) if target else ROOT / 'android/app/src/main/res'
    source = ROOT / 'native/ios/AppIcon-1024.png'
    for density, size in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        folder = res / f'mipmap-{density}'
        folder.mkdir(parents=True, exist_ok=True)
        for name in ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']:
            # Adaptive icons need an inner safe zone instead of cropping the artwork.
            scale = size if name != 'ic_launcher_foreground' else round(size * 0.6)
            subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source),
                            '-vf', f'scale={scale}:{scale},format=rgba,pad={size}:{size}:(ow-iw)/2:(oh-ih)/2:color=0x07565B',
                            '-frames:v', '1', str(folder / f'{name}.png')], check=True)
    adaptive = res / 'mipmap-anydpi-v26'
    adaptive.mkdir(parents=True, exist_ok=True)
    for name in ['ic_launcher', 'ic_launcher_round']:
        (adaptive / f'{name}.xml').write_text('''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/sakina_brand" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
''')
    print('Installed original Sakina launcher icon.')


if __name__ == '__main__':
    install()
