"""
Raises the site's version number by one and stamps today's date. Run it before every publish:

    python tools/bump-version.py

It updates three things so they never drift apart:
  - js/version.js        the number and date shown in the footer ("Version 63 · Updated Dec 2, 2026")
  - index.html, admin.html   every ?v=NN cache number on the CSS/JS links (phones fetch fresh copies)
Then it prints the commit prefix and tag to use, for example:  v63  /  git tag v63
"""
import datetime
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
version_js = root / 'js' / 'version.js'

text = version_js.read_text(encoding='utf-8')
m = re.search(r"window\.ET_VERSION = \{ n: (\d+), date: '([\d-]+)' \};", text)
if not m:
    sys.exit('Could not find the version line in js/version.js')

new_n = int(m.group(1)) + 1
today = datetime.date.today().isoformat()
text = text.replace(m.group(0), "window.ET_VERSION = { n: %d, date: '%s' };" % (new_n, today))
version_js.write_bytes(text.encode('utf-8'))


def restamp(path):
    raw = path.read_bytes().decode('utf-8')
    changed, count = re.subn(r'\?v=\d+', '?v=%d' % new_n, raw)
    path.write_bytes(changed.encode('utf-8'))
    return count


for name in ('index.html', 'admin.html'):
    print('%s: %d cache links now ?v=%d' % (name, restamp(root / name), new_n))

print('Version %d, updated %s' % (new_n, today))
print('Commit message should start with "v%d: ", and tag the commit:  git tag v%d' % (new_n, new_n))
