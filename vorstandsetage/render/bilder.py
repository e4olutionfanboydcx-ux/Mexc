"""Schneidet und verkleinert die gerenderten PNGs: python bilder.py <Ordner mit PNG> <Zielordner>"""
import sys, os
from PIL import Image
a, b = sys.argv[1:3]
for f in sorted(os.listdir(a)):
    if not f.endswith('.png'): continue
    n = f[:-4]; im = Image.open(os.path.join(a, f)).convert('RGB')
    if n in ('tag', 'nacht'): im = im.crop((0, round(im.height * .19), im.width, round(im.height * .81))); g, k = 2000, 1280
    else: g, k = 1200, 960
    for w, e, q in ((g, '', 84), (k, '-s', 78)): im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(os.path.join(b, f'{n}{e}.webp'), quality=q, method=6)
