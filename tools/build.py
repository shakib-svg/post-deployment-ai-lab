#!/usr/bin/env python3
"""Build the single-file laboratory from src/.

Usage: python3 tools/build.py [--check]
  --check  exit with status 1 if lab/post-deployment-ai-lab.html is not up to date.
Only the Python standard library is used, and the output is byte-for-byte reproducible.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT = ROOT / "lab" / "post-deployment-ai-lab.html"
VERSION = "1.1.1"

ORDER = ["core.js", "charts.js", "ui.js", "refs.js"] + \
    sorted(p.relative_to(SRC).as_posix() for p in (SRC / "stations").glob("s*.js")) + ["boot.js"]


def build() -> str:
    css = "\n".join((SRC / n).read_text(encoding="utf-8") for n in ("fonts.css", "style.css"))
    js = "\n".join((SRC / name).read_text(encoding="utf-8") for name in ORDER)
    js = js.replace("</script", "<\\/script")
    html = (SRC / "shell.html").read_text(encoding="utf-8")
    html = html.replace("{{VERSION}}", VERSION).replace("{{CSS}}", css).replace("{{JS}}", js)
    # The page must never load anything from elsewhere.
    for pat in (r"\bfetch\(", r"XMLHttpRequest", r"<link\b", r"<script\s+src", r"@import", r"url\(\s*['\"]?https?:"):
        if re.search(pat, html):
            raise SystemExit(f"build: forbidden pattern {pat!r} found")
    return html


def main() -> int:
    html = build()
    if "--check" in sys.argv:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != html:
            print("lab/post-deployment-ai-lab.html is out of date: run python3 tools/build.py")
            return 1
        print("build is up to date")
        return 0
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(html.encode('utf-8')) / 1024:.0f} kB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
