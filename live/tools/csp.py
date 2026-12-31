"""Re-hash the inline scripts for the pages' Content-Security-Policy.

Each page allows its own inline scripts and no others, by the SHA-256 of
their text. Change a character of one and the browser refuses to run it,
silently, and the page falls back to its no-script state. Run this after
editing a script inside index.html or 404.html; it rewrites the hashes in
each page's policy and says whether anything changed.

Run:  python3 tools/csp.py
"""

import base64
import hashlib
import re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
# an executable inline script: a bare <script>, no src and no type
INLINE = re.compile(r"<script>(.*?)</script>", re.S)
HASH = re.compile(r"'sha256-[A-Za-z0-9+/=]+'(?: 'sha256-[A-Za-z0-9+/=]+')*")


def main():
    for name in ("index.html", "404.html"):
        path = REPO / name
        html = path.read_text()
        scripts = INLINE.findall(html)
        if not scripts:
            raise SystemExit("%s: no inline script" % name)
        digests = [base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() for s in scripts]
        new, n = HASH.subn(" ".join("'sha256-%s'" % d for d in digests), html, count=1)
        if n != 1:
            raise SystemExit("%s: no sha256 source in its policy" % name)
        if new != html:
            path.write_text(new)
        print("%s  %d scripts  %s" % (name, len(scripts), "updated" if new != html else "unchanged"))


if __name__ == "__main__":
    main()
