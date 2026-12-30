"""Check that every DOI in the lab resolves and that its registered title and year match the citation.

Usage: python verify/check_refs.py   (needs network access; uses the public Crossref and DataCite APIs)
Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
"""
import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UA = {"User-Agent": "post-deployment-ai-lab-reference-check/1.0"}


def norm(s):
    s = unicodedata.normalize("NFKD", re.sub(r"[\u2010-\u2015-]", " ", re.sub(r"<[^>]+>", "", s))).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9 ]+", " ", s)


def words(s):
    return {w for w in norm(s).split() if len(w) > 3}


def fetch(doi):
    q = urllib.parse.quote(doi)
    for url, kind in ((f"https://api.crossref.org/works/{q}", "crossref"), (f"https://api.datacite.org/dois/{q}", "datacite")):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                d = json.load(r)
            if kind == "crossref":
                m = d["message"]; t = (m.get("title") or [""])[0]
                y = (m.get("published-print") or m.get("published-online") or m.get("issued") or {}).get("date-parts", [[None]])[0][0]
                return kind, t, y
            a = d["data"]["attributes"]
            return kind, (a.get("titles") or [{}])[0].get("title", ""), a.get("publicationYear")
        except Exception:  # noqa: BLE001 - try the next registry
            continue
    return None, None, None


def main():
    src = (ROOT / "src" / "refs.js").read_text(encoding="utf8")
    refs = [(k, t, d) for k, t, d in re.findall(r"R\('([^']+)',\s*'((?:[^'\\]|\\.)*)'(?:,\s*'([^']*)')?", src)]
    used = set(re.findall(r"refs:\s*\[([^\]]*)\]", "\n".join(p.read_text(encoding="utf8") for p in (ROOT / "src" / "stations").glob("s*.js"))))
    used = {k.strip(" '\"") for block in used for k in block.split(",") if k.strip()}
    ok = bad = 0
    for key, text, doi in refs:
        flag = "" if key in used else "  (not cited by any station)"
        if not doi:
            print(f"SKIP  {key:<15} no DOI (web or legal source){flag}"); continue
        kind, title, year = fetch(doi)
        time.sleep(0.2)
        cited_year = re.findall(r"(?:19|20)\d\d", text)
        overlap = len(words(title) & words(text)) / max(1, len(words(title))) if title else 0
        good = kind is not None and overlap >= 0.6 and (year is None or str(year) in cited_year or any(abs(int(c) - int(year)) <= 1 for c in cited_year))
        ok += good; bad += not good
        print(f"{'PASS' if good else 'FAIL'}  {key:<15} {kind or 'not found':<9} {year}  title overlap {overlap:.0%}  {doi}{flag}")
    print(f"\n{ok} DOIs verified, {bad} problems, {len(refs)} references in total, {len(used)} cited")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
