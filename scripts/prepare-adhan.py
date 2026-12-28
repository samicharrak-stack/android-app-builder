"""Materialize every fixed adhan voice for offline WebView and Android alarms."""
from pathlib import Path
import shutil
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
VOICES = {
    "zahrani": ("a11-mansour-al-zahrani.mp3", "adhan_zahrani"),
    "alafasy-calm": ("a9.mp3", "adhan_alafasy_calm"),
    "alafasy-dubai": ("a4.mp3", "adhan_alafasy_dubai"),
    "ozcan": ("a2.mp3", "adhan_ozcan"),
}

def package(root=ROOT):
    root = Path(root)
    raw = root / "native/android/res/raw"
    raw.mkdir(parents=True, exist_ok=True)
    for voice, (file, resource) in VOICES.items():
        target = root / "public/adhans" / f"{voice}.mp3"
        target.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request("https://cdn.aladhan.com/audio/adhans/" + file, headers={"User-Agent": "Sakina audio packaging"})
        with urllib.request.urlopen(request, timeout=60) as response:
            data = response.read()
        if len(data) < 1000 or not (data.startswith(b"ID3") or data[0] == 0xff):
            raise ValueError(f"Incomplete or invalid adhan: {voice}")
        target.write_bytes(data)
        shutil.copy2(target, raw / f"{resource}.mp3")
    shutil.copy2(root / "public/adhans/zahrani.mp3", root / "public/adhan.mp3")
    shutil.copy2(root / "public/adhans/zahrani.mp3", raw / "adhan.mp3")
    caf = root / "native/ios/adhan.caf"
    caf.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(root / "public/adhan.mp3"),
                    "-t", "29", "-c:a", "pcm_s16le", "-ar", "22050", "-ac", "1", str(caf)], check=True)
    print("Packaged all four adhan voices locally for Android and WebView.")

if __name__ == "__main__":
    package()
