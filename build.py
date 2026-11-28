#!/usr/bin/env python3
"""Builds dist/floppy-fish.artifact.html: index.html with style.css and js/*.js inlined into one page.
Usage: python3 build.py   (run from the project folder)"""
import re, pathlib

root = pathlib.Path(__file__).parent
html = (root / 'index.html').read_text()

title = re.search(r'<title>.*?</title>', html, re.S).group(0)
claude_meta = re.search(r'<meta name="claude:viewport-fit-sides"[^>]*>', html).group(0)
fonts = re.search(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>', html).group(0)
body = re.search(r'<body>(.*)</body>', html, re.S).group(1)

scripts = re.findall(r'<script src="([^"]+)"></script>', body)
body = re.sub(r'<script src="[^"]+"></script>\s*', '', body)
css = (root / 'style.css').read_text()
js = '\n'.join((root / s).read_text() for s in scripts)
assert '</script' not in js.lower(), 'script text must not contain a closing script tag'

out = '\n'.join([title, claude_meta, fonts, '<style>\n' + css + '</style>', body.strip(), '<script>\n' + js + '\n</script>', ''])
dist = root / 'dist'
dist.mkdir(exist_ok=True)
(dist / 'floppy-fish.artifact.html').write_text(out)
print('wrote', dist / 'floppy-fish.artifact.html', len(out), 'bytes')
