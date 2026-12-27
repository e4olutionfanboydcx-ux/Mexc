"""Macht aus den Renderpässen die Ebenen der Seite: python ebenen.py <Ordner mit basis/glut/maske.png> <img-Ordner> <orte.js>"""
import sys, json, numpy as np
from PIL import Image, ImageFilter
D, Z, O = sys.argv[1:4]
IDS = ['vorsitz', 'strategie', 'betrieb', 'finanzen', 'wachstum', 'risiko', 'boardroom', 'recherche', 'technik', 'stamm']
b = Image.open(D + '/basis.png').convert('RGBA'); g = Image.open(D + '/glut.png').convert('RGBA'); m = np.array(Image.open(D + '/maske.png').convert('RGBA'))
G = Image.new('RGB', g.size, (0, 0, 0)); G.paste(g.convert('RGB'), mask=g.getchannel('A'))
v = np.array(b); h = v.shape[0]; v[..., 3] = (v[..., 3] * np.clip((h - np.arange(h)) / (h * .13), 0, 1)[:, None]).astype(np.uint8); b = Image.fromarray(v)  # Hirnstamm läuft aus
b.save(Z + '/hirn.webp', quality=86, method=6); s = b.resize((1100, 792), Image.LANCZOS); s.save(Z + '/hirn-s.webp', quality=80, method=6)
r = np.round((m[..., 0].astype(int) - 20) / 24).astype(int); r[m[..., 3] < 128] = -1; k = np.array(Image.fromarray((r + 1).astype(np.uint8)).resize((1000, 720), Image.NEAREST).filter(ImageFilter.ModeFilter(13))).astype(int) - 1
a = np.zeros((180, 250, 4), np.uint8); kk = k[2::4, 2::4]; a[..., :3] = np.clip(kk * 24 + 20, 0, 255)[..., None]; a[..., 3] = np.where(kk >= 0, 255, 0); Image.fromarray(a).save(Z + '/maske.png', optimize=True)
G1 = np.array(G.resize((1000, 720), Image.LANCZOS)).astype(float); dunkel = Image.new('RGBA', (1000, 720), (22, 16, 18, 255)); B1 = np.array(Image.alpha_composite(dunkel, b.resize((1000, 720), Image.LANCZOS)).convert('RGB')).astype(float); orte = {}
for i, n in enumerate(IDS[:9]):
    w = Image.fromarray(((k == i) * 255).astype(np.uint8)); f = np.array(w.filter(ImageFilter.GaussianBlur(9))).astype(float) / 255 * (k >= 0); L = G1 * f[..., None]
    hof = np.array(Image.fromarray(np.clip(L, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(16))).astype(float) * .55; L = np.clip(L + hof, 0, 255)
    Image.fromarray(L.astype(np.uint8)).save(f'{Z}/glut-{n}.webp', quality=74, method=6)
    if n != 'boardroom': Image.fromarray(np.clip(255 - (255 - B1) * (255 - L) / 255, 0, 255).astype(np.uint8)).resize((480, 346), Image.LANCZOS).save(f'{Z}/areal-{n}.webp', quality=78, method=6)
    q = w.resize((250, 180), Image.NEAREST); t = 0; p = q  # Innerster Punkt durch schrittweises Abtragen
    while np.array(p).any(): t = p; p = p.filter(ImageFilter.MinFilter(3))
    y, x = np.nonzero(np.array(t)); orte[n] = [round(float(x.mean()) / 2.5, 1), round(float(y.mean()) / 1.8, 1)]
orte.update(strategie=[74.5, 27], betrieb=[57.5, 18], vorsitz=[85, 39], du=[37, 95], web=[88, 88])  # Schilder ohne Überlappung
open(O, 'w').write('// Erzeugt von render/ebenen.py: Mittelpunkte der Areale im Bild, in Prozent.\nexport const REIHE = ' + json.dumps(IDS[:9]) + ';\nexport const ORTE = ' + json.dumps(orte) + ';\n'); print(orte)
