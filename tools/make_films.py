#!/usr/bin/env python3
"""Turn the frames written by tools/record_films.cjs into README GIFs and home-page films.

Usage: python3 tools/make_films.py
Writes films/<clip>_<lang>.gif (for the README), films/<clip>_<lang>.webm and films/<clip>_<lang>.jpg
(for index.html), all cropped to the main column of the lab.
Needs Pillow, and the ffmpeg that Playwright installs (VP8 only) for the WebM films.
"""
import glob
import pathlib
import subprocess
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILMS = ROOT / "films"
FPS = 8
CROP = (250, 49, 920, 760)  # main column, below the top strip, at a 1280 x 860 viewport


def ffmpeg() -> str:
    found = sorted(glob.glob(str(pathlib.Path.home() / ".cache/ms-playwright/ffmpeg-*/ffmpeg-linux")))
    if not found:
        sys.exit("ffmpeg from Playwright not found: run npx playwright install")
    return found[-1]


def main() -> int:
    ff = ffmpeg()
    for d in sorted((FILMS / "frames").iterdir()):
        frames = sorted(d.glob("*.jpg"))
        hold = [frames[-1]] * FPS  # pause on the last frame before the loop restarts
        gif = [Image.open(f).crop(CROP).convert("RGB") for f in frames + hold]
        pal = gif[len(gif) // 2].quantize(colors=128, method=Image.Quantize.MEDIANCUT)
        out = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in gif]
        out[0].save(FILMS / f"{d.name}.gif", save_all=True, append_images=out[1:], duration=1000 // FPS, loop=0, optimize=True)
        mjpeg = d / "all.mjpeg"  # this ffmpeg build reads a piped JPEG sequence only from a file
        with mjpeg.open("wb") as fh:
            for im in gif:
                im.save(fh, "JPEG", quality=92)
        subprocess.run([ff, "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", str(mjpeg),
                        "-c:v", "libvpx", "-b:v", "1500k", "-crf", "10", "-an", str(FILMS / f"{d.name}.webm")], check=True)
        mjpeg.unlink()
        gif[-1].save(FILMS / f"{d.name}.jpg", quality=85)
        sizes = ", ".join(f"{p.suffix[1:]} {p.stat().st_size // 1024} kB" for p in (FILMS / f"{d.name}.gif", FILMS / f"{d.name}.webm", FILMS / f"{d.name}.jpg"))
        print(f"{d.name}: {len(frames)} frames; {sizes}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
