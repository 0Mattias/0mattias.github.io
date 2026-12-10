"""Re-hash the inline scripts for the pages' Content-Security-Policy.

Each page allows exactly one inline script, by the SHA-256 of its text.
Change a character of that script and the browser refuses to run it,
silently, and the page falls back to its no-script state. Run this after
editing the script in the head of index.html or 404.html; it rewrites
the hash in each page's policy and says whether anything changed.

Run:  python3 tools/csp.py
"""

import base64
import hashlib
import re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
# the one executable inline script: a bare <script>, no src and no type
INLINE = re.compile(r"<script>(.*?)</script>", re.S)
HASH = re.compile(r"'sha256-[A-Za-z0-9+/=]+'")


def main():
    for name in ("index.html", "404.html"):
        path = REPO / name
        html = path.read_text()
        scripts = INLINE.findall(html)
        if len(scripts) != 1:
            raise SystemExit("%s: expected one inline script, found %d" % (name, len(scripts)))
        digest = base64.b64encode(hashlib.sha256(scripts[0].encode()).digest()).decode()
        new, n = HASH.subn("'sha256-%s'" % digest, html, count=1)
        if n != 1:
            raise SystemExit("%s: no sha256 source in its policy" % name)
        if new != html:
            path.write_text(new)
        print("%s  sha256-%s  %s" % (name, digest, "updated" if new != html else "unchanged"))


if __name__ == "__main__":
    main()
