"""Gehirn als Leitstand: Windungen, acht Areale und Kern. python gehirn.py <Ausgabeordner> <Breite> <Samples> [paesse]"""
import bpy, numpy as np, sys, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
OUT, W, SP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); PASS = (sys.argv[4] if len(sys.argv) > 4 else 'basis,glut,maske').split(',')
SUB = 8
IDS = ['vorsitz', 'strategie', 'betrieb', 'finanzen', 'wachstum', 'risiko', 'boardroom', 'recherche', 'technik', 'stamm']
rng = np.random.default_rng(11)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def wellen(P, k0, n, seed, streu=.12):
    r = np.random.default_rng(seed); d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; k = d * (k0 * (1 + streu * r.normal(size=n)))[:, None]; f = np.zeros(len(P))
    for a, ph in zip(k, r.uniform(0, 2 * np.pi, n)): f += np.cos(P @ a + ph)
    return f / math.sqrt(n / 2)
def ell(D, c, a):  # Strahl aus dem Ursprung auf ein Ellipsoid, hinterer Schnittpunkt
    c, a = np.array(c), np.array(a); q = D / a; m = c / a; A = (q * q).sum(1); B = (q * m).sum(1); C = (m * m).sum() - 1; s = B * B - A * C
    return np.where(s > 0, (B + np.sqrt(np.maximum(s, 0))) / A, 0)
def smax(l, k=.045): l = np.stack(l); m = l.max(0); return m + k * np.log(np.exp((l - m) / k).sum(0))
def kugel(sub):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); o = bpy.context.object; v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return o, v / np.linalg.norm(v, axis=1)[:, None]
def setze(o, P, attr):
    o.data.vertices.foreach_set('co', P.ravel()); o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool))
    for n, w in attr.items(): a = o.data.attributes.new(n, 'FLOAT', 'POINT'); a.data.foreach_set('value', w.astype(np.float32))
    o.data.update()
def normalen(o): o.data.update(); n = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', n); return n.reshape(-1, 3)

# Großhirn
o, D = kugel(SUB)
seite = np.sign(D[:, 1]) + (D[:, 1] == 0)
S = D.copy(); S[:, 1] = np.abs(S[:, 1])
r = smax([ell(S, (0.02, .12, .06), (1.0, .60, .68)), ell(S, (-.42, .12, .0), (.66, .50, .56)), ell(S, (.52, .14, .02), (.56, .46, .54))])
rt = ell(S, (.24, .44, -.30), (.60, .27, .27)); rt2 = ell(S, (-.20, .42, -.24), (.56, .28, .28)); t = smax([rt, rt2], .03)
weich = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
naht = np.exp(-((r - t) / .026) ** 2) * weich(t, .3, .5) * weich(S[:, 1], .2, .4) * weich(D[:, 0], -.42, -.1)
R = smax([r, np.maximum(t, .01)], .022)
P = D * R[:, None]
P[:, 2] = np.where(P[:, 2] < -.42, -.42 + (P[:, 2] + .42) * .45, P[:, 2])
setze(o, P, {}); N = normalen(o)
Q = P * np.array([1, 1, 1]); warp = np.stack([wellen(P, 3.2, 24, s) for s in (1, 2, 3)], 1) * .07
f = wellen(Q + warp + seite[:, None] * np.array([.13, 0, .07]), 29, 130, 5, .07); g = wellen(Q + warp * 1.4, 58, 110, 9, .12)
tief = np.exp(-(f / .27) ** 2); fein = np.exp(-(g / .2) ** 2) * (1 - tief) * .22
mitte = np.exp(-(P[:, 1] / .035) ** 2) * (P[:, 2] > -.3)
dep = .062 * tief + .012 * fein - .016 * np.sqrt(np.clip(np.abs(f), 0, 1.2)) + .085 * naht + .16 * mitte
P2 = P - N * dep[:, None]
sulk = np.clip(tief + .45 * fein + naht + mitte, 0, 1)
u, v = P[:, 0] + wellen(P, 9, 30, 21) * .035, P[:, 2] + wellen(P, 9, 30, 22) * .035
SEED = np.array([(.90, .06, 0), (.52, .50, .02), (.10, .62, 0), (-.40, .52, .02), (-.88, .02, .02), (.56, -.06, 0), (.03, .10, -.06)])
d = np.stack([np.hypot((u - a), (v - b) * 1.05) - w for a, b, w in SEED], 1); rid = d.argmin(1)
rid = np.where((t > r + .0) & (S[:, 1] > .25) & (P[:, 0] > -.62), 7, rid)
setze(o, P2, {'tiefe': sulk, 'reg': rid.astype(float)}); gross = o

# Kleinhirn mit feinen Blättern
o, D = kugel(SUB - 1); K = D * np.array([.36, .50, .27]); y = np.abs(D[:, 1])
la = np.sin((K[:, 2] * 1.0 + .10 * (K[:, 0] + .3) ** 2 + .015 * wellen(D, 5, 20, 31)) * 92); fur = np.clip(.5 - .5 * la, 0, 1) ** 2.2; grob = np.exp(-(np.sin(K[:, 2] * 15 + .5) / .16) ** 2)
kd = .017 * fur + .035 * grob + .06 * np.exp(-(K[:, 1] / .05) ** 2); K = K * (1 - kd / .33)[:, None] + np.array([-.56, 0, -.56])
setze(o, K, {'tiefe': np.clip(fur * .75 + grob, 0, 1), 'reg': np.full(len(D), 8.)}); klein = o
# Hirnstamm
o, D = kugel(6); z = D[:, 2]; B = np.stack([D[:, 0] * (.135 + .06 * np.exp(-((z - .25) / .25) ** 2)), D[:, 1] * (.135 + .05 * np.exp(-((z - .25) / .25) ** 2)), z * .46], 1); B[:, 0] += -.16 - .20 * (.5 - z * .5) ** 1.6; B[:, 2] += -.74
setze(o, B, {'tiefe': np.zeros(len(D)), 'reg': np.full(len(D), 9.)}); stamm = o
OBJ = [gross, klein, stamm]

cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 85
ziel = Vector((-.01, 0, -.15)); a, h = math.radians(-79), math.radians(15); co.location = ziel + Vector((math.cos(a) * -math.cos(h), math.sin(a) * math.cos(h), math.sin(h))) * 6.35
co.rotation_euler = (ziel - co.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SP; c.use_denoising = True; c.max_bounces = 5; sc.render.resolution_x = W; sc.render.resolution_y = round(W * .72); sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.use_persistent_data = True
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']
def licht(p, e, gr, f):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = gr; l.color = f; q = bpy.data.objects.new('l', l); q.location = p; q.rotation_euler = (Vector((0, 0, -.1)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q); return q
# Kamera schaut von links, vorne (x+) liegt im Bild links
LI = [licht((2.6, -3.0, 3.4), 520, 1.6, (.90, .95, 1)), licht((-3.6, 1.2, 2.2), 760, 1.0, (1, .55, .42)), licht((3.4, 2.4, .6), 420, 1.0, (.72, .82, 1)), licht((0, -4, -2.5), 60, 3, (.75, .8, 1))]
def mat(art):
    m = bpy.data.materials.new(art); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new; out = N('ShaderNodeOutputMaterial'); at = N('ShaderNodeAttribute'); at.attribute_name = 'tiefe'; rg = N('ShaderNodeAttribute'); rg.attribute_name = 'reg'
    if art == 'basis':
        b = N('ShaderNodeBsdfPrincipled'); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.074, .070, .078, 1); r.color_ramp.elements[1].color = (.012, .006, .007, 1); r.color_ramp.elements[0].position = .12; r.color_ramp.elements[1].position = .95
        L(at.outputs['Fac'], r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .42; b.inputs['Metallic'].default_value = .25; b.inputs['Coat Weight'].default_value = .3; b.inputs['Coat Roughness'].default_value = .22; L(b.outputs[0], out.inputs[0])
    elif art == 'glut':
        e = N('ShaderNodeEmission'); r = N('ShaderNodeValToRGB'); el = r.color_ramp.elements; el[0].position = .05; el[0].color = (.030, .004, .002, 1); el[1].position = 1; el[1].color = (1, .55, .20, 1); q = el.new(.55); q.color = (.42, .075, .018, 1)
        L(at.outputs['Fac'], r.inputs[0]); L(r.outputs[0], e.inputs[0]); e.inputs[1].default_value = 1.5; d = N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (.5, .3, .2, 1); s = N('ShaderNodeAddShader'); L(e.outputs[0], s.inputs[0]); L(d.outputs[0], s.inputs[1]); L(s.outputs[0], out.inputs[0])
    else:
        e = N('ShaderNodeEmission'); k = N('ShaderNodeCombineColor'); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = 24 / 255; mu.inputs[2].default_value = 20 / 255; L(rg.outputs['Fac'], mu.inputs[0]); [L(mu.outputs[0], k.inputs[i]) for i in range(3)]; L(k.outputs[0], e.inputs[0]); L(e.outputs[0], out.inputs[0])
    return m
for p in PASS:
    m = mat(p)
    for q in OBJ: q.data.materials.clear(); q.data.materials.append(m)
    for l in LI: l.hide_render = p != 'basis'
    bg.inputs[0].default_value = (.06, .06, .075, 1) if p == 'basis' else (0, 0, 0, 1); sc.view_settings.view_transform = 'Raw' if p == 'maske' else ('AgX' if p == 'basis' else 'Standard')
    if p == 'basis': sc.view_settings.look = 'AgX - Medium High Contrast'
    else: sc.view_settings.look = 'None'
    c.use_denoising = p != 'maske'; c.samples = {'maske': 1, 'glut': max(16, SP // 2)}.get(p, SP); c.pixel_filter_type = 'BOX' if p == 'maske' else 'BLACKMAN_HARRIS'; c.filter_width = .01 if p == 'maske' else 1.5
    sc.render.dither_intensity = 0 if p == 'maske' else 1; sc.render.filepath = os.path.join(OUT, p + '.png'); bpy.ops.render.render(write_still=True); print('FERTIG', p, flush=True)
