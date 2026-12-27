import bpy, sys, math, random, json
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
mode=sys.argv[1]; out=sys.argv[2]; W=int(sys.argv[3]); H=int(sys.argv[4]); SPP=int(sys.argv[5])
night = mode=='nacht'; hero = mode in('tag','nacht')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; col=sc.collection
def srgb(h): 
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return [c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in v]+[1]
M={}
def mat(name,color='#888888',rough=.5,metal=0,emit=0,noise=0,scale=6,stretch=(1,1,1),color2=None,bump=0,coat=0):
    if name in M: return M[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n.get('Principled BSDF')
    b.inputs['Base Color'].default_value=srgb(color); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if coat: b.inputs['Coat Weight'].default_value=coat
    if emit: b.inputs['Emission Color'].default_value=srgb(color); b.inputs['Emission Strength'].default_value=emit
    if color2:
        tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch
        nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=8; nz.inputs['Distortion'].default_value=noise
        r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.68
        r.color_ramp.elements[0].color=srgb(color); r.color_ramp.elements[1].color=srgb(color2)
        l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],nz.inputs['Vector']); l.new(nz.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
        if bump:
            bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02
            l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    M[name]=m; return m
walnut=mat('walnut','#4a2c1b',.38,noise=1.2,scale=3,stretch=(1,9,9),color2='#7d5133',bump=.08,coat=.2)
oak=mat('oak','#a57a4e',.45,noise=1,scale=2.4,stretch=(1,10,10),color2='#c79d6c',bump=.06)
dark=mat('dark','#17181a',.35); black=mat('blackmetal','#1c1c1e',.35,metal=.8); brass=mat('brass','#b08a4a',.28,metal=1); steel=mat('steel','#c4c7ca',.25,metal=1)
plaster=mat('plaster','#e9e5de',.85,color2='#f1eee8',scale=3); concrete=mat('concrete','#8f8c87',.8,scale=2.2,color2='#a9a6a0',bump=.15)
stone=mat('stone','#cfc8bc',.3,noise=2.5,scale=.9,color2='#e6e1d8',coat=.15)
leather=mat('leather','#2a211d',.42,scale=60,color2='#352a25',bump=.2); tan=mat('tan','#8a5230',.45,scale=60,color2='#9b6039',bump=.2)
cloth=mat('cloth','#6f7378',.95,scale=120,color2='#80848a',bump=.3); cream=mat('cream','#ddd4c4',.95,scale=120,color2='#e8e0d2',bump=.3)
leaf=mat('leaf','#2f5a34',.5,scale=4,color2='#4e7d46'); soil=mat('soil','#3a2b20',.9); pot=mat('pot','#d8d3ca',.6); paper=mat('paper','#f4f1ea',.8)
screen=mat('screen','#a9c8dc',.3,emit=1.6 if not night else 2.4); lamp=mat('lampglow','#ffdba8',.4,emit=9 if night else 3)
def glassmat(name='glass',tint='#eef5f4',base=.05):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
    o=n.new('ShaderNodeOutputMaterial'); t=n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=srgb(tint); g=n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.02
    f=n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value=.5; pw=n.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=4; l.new(f.outputs['Facing'],pw.inputs[0]); ma=n.new('ShaderNodeMath'); ma.operation='MULTIPLY_ADD'; ma.inputs[1].default_value=.35; ma.inputs[2].default_value=.03; l.new(pw.outputs[0],ma.inputs[0]); x=n.new('ShaderNodeMixShader'); l.new(ma.outputs[0],x.inputs[0]); l.new(t.outputs[0],x.inputs[1]); l.new(g.outputs[0],x.inputs[2]); l.new(x.outputs[0],o.inputs[0]); return m
glass=glassmat()
def floormat(name,c1,c2,w=1.4,h=.16,rough=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n.get('Principled BSDF'); b.inputs['Roughness'].default_value=rough
    tc=n.new('ShaderNodeTexCoord'); br=n.new('ShaderNodeTexBrick'); br.inputs['Color1'].default_value=srgb(c1); br.inputs['Color2'].default_value=srgb(c2); br.inputs['Mortar'].default_value=[x*.35 for x in srgb(c1)[:3]]+[1]
    br.inputs['Scale'].default_value=1; br.inputs['Mortar Size'].default_value=.004; br.inputs['Brick Width'].default_value=w; br.inputs['Row Height'].default_value=h
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,14,1); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.6; nz.inputs['Detail'].default_value=7
    mx=n.new('ShaderNodeMixRGB'); mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.55
    l.new(tc.outputs['Object'],br.inputs['Vector']); l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],nz.inputs['Vector']); l.new(br.outputs[0],mx.inputs[1]); l.new(nz.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],b.inputs['Base Color']); return m
parquet=floormat('parquet','#c49a6c','#a87d52'); tiles=floormat('tiles','#efe9df','#e2dbcf',1.2,1.2,.18); darkpar=floormat('darkpar','#8a603f','#6f4a30')
# ---------- Grundformen
def link(o,m,bev=0):
    col.objects.link(o); o.data.materials.append(m)
    if bev: d=o.modifiers.new('b','BEVEL'); d.width=bev; d.segments=3; [setattr(p,'use_smooth',True) for p in o.data.polygons]; w=o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
CUBE=[(-.5,-.5,-.5),(.5,-.5,-.5),(.5,.5,-.5),(-.5,.5,-.5),(-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)]
FACE=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
XF=[Matrix.Identity(4)]
def box(m,x,y,z,sx,sy,sz,bev=.01,rot=0):
    """Mitte x,y; Unterkante z"""
    me=bpy.data.meshes.new('b'); me.from_pydata([(a*sx,b*sy,c*sz) for a,b,c in CUBE],[],FACE); me.update()
    o=bpy.data.objects.new('b',me); o.matrix_world=XF[-1]@Matrix.Translation((x,y,z+sz/2))@Matrix.Rotation(rot,4,'Z'); return link(o,m,min(bev,min(sx,sy,sz)*.4) if bev else 0)
def cyl(m,x,y,z,r,h,r2=None,seg=32,axis=None):
    import bmesh
    me=bpy.data.meshes.new('c'); b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h); b.to_mesh(me); b.free()
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    o=bpy.data.objects.new('c',me); o.matrix_world=XF[-1]@Matrix.Translation((x,y,z+h/2))@(Matrix.Rotation(math.pi/2,4,axis) if axis else Matrix.Identity(4)); return link(o,m)
def ball(m,x,y,z,r,sz=1):
    import bmesh
    me=bpy.data.meshes.new('s'); b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=32,v_segments=16,radius=r); b.to_mesh(me); b.free()
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new('s',me); o.matrix_world=XF[-1]@Matrix.Translation((x,y,z))@Matrix.Diagonal((1,1,sz,1)); return link(o,m)
class at:
    def __init__(s,x,y,r=0,z=0,fy=1): s.m=Matrix.Translation((x,y,z))@Matrix.Rotation(r,4,'Z')@Matrix.Diagonal((1,fy,1,1))
    def __enter__(s): XF.append(XF[-1]@s.m)
    def __exit__(s,*a): XF.pop()
# ---------- Möbel (Vorderseite = -y)
def chair(m=leather,arms=True):
    box(m,0,0,.43,.52,.5,.1,.04); box(m,0,.25,.5,.5,.09,.68,.04)
    if arms: [box(black,s*.29,.02,.62,.05,.36,.035,.012) for s in(-1,1)]; [box(black,s*.29,.02,.45,.03,.03,.18,.005) for s in(-1,1)]
    cyl(black,0,0,.1,.03,.34); [box(black,.15*math.cos(a),.15*math.sin(a),.06,.32,.045,.035,.01,a) for a in[i*2*math.pi/5 for i in range(5)]]
def armchair(m=tan):
    box(m,0,0,.18,.78,.74,.26,.06); box(m,0,.3,.36,.78,.18,.46,.07); [box(m,s*.34,-.02,.3,.13,.7,.32,.05) for s in(-1,1)]; [cyl(black,a*.3,b*.28,0,.018,.18) for a in(-1,1) for b in(-1,1)]
def sofa(w=2,m=cloth):
    box(m,0,0,.14,w,.86,.24,.05); box(m,0,.34,.3,w,.2,.48,.07); [box(m,s*(w/2-.08),0,.25,.16,.86,.36,.05) for s in(-1,1)]
    k=2 if w<2.2 else 3; c=(w-.34)/k; [box(m,-w/2+.17+c*(i+.5),-.06,.36,c-.02,.66,.13,.05) for i in range(k)]; [cyl(black,a*(w/2-.1),b*.34,0,.02,.14) for a in(-1,1) for b in(-1,1)]
def monitor(w=.62,ry=0):
    box(dark,0,0,.16,w,.025,w*.58,.008); box(screen,0,-.014,.175,w-.03,.006,w*.58-.03,0); box(black,0,.04,.02,.04,.03,.28,.005); box(black,0,.03,0,.22,.16,.015,.005)
def desk(top=walnut,w=1.9,d=.9,mon=1,style=0):
    box(top,0,0,.71,w,d,.045,.008)
    if style==0: [box(black,s*(w/2-.1),0,0,.05,d-.12,.71,.006) for s in(-1,1)]
    elif style==1: [box(top,s*(w/2-.24),0,.02,.44,d-.1,.69,.008) for s in(-1,1)]; [box(brass,s*(w/2-.24),d/2-.046,.2+i*.2,.14,.012,.015,0) for s in(-1,1) for i in range(3)]; box(top,0,-d/2+.12,.2,w-.9,.03,.5,.004)
    else: [cyl(black,a*(w/2-.08),b*(d/2-.08),0,.022,.71) for a in(-1,1) for b in(-1,1)]
    for i in range(mon):
        with at((i-(mon-1)/2)*.68,-.12,math.pi-(i-(mon-1)/2)*.3,.755): monitor()
    box(dark,0,.2,.756,.42,.13,.014,.004); box(paper,w*.3,.12,.756,.21,.3,.012,.002,.2); box(paper,w*.31,.13,.768,.21,.3,.01,.002,.05); cyl(pot,-w*.3,.18,.756,.038,.09)
def desklamp(): cyl(brass,0,0,0,.08,.02); cyl(brass,0,0,0,.009,.42); cyl(lamp,0,0,.34,.1,.14,.07)
def plant(h=1.5,n=26):
    cyl(pot,0,0,0,.19,.42,.24); cyl(soil,0,0,.38,.21,.045)
    for i in range(n):
        a=i*2.4+random.random()*.4; t=random.uniform(.35,1); L=random.uniform(.38,.62)*h*.62; tilt=.25+(1-t)*1.0
        v=[];f=[];S=7
        for k in range(S+1):
            s=k/S; wd=.085*h*.62*math.sin(math.pi*min(1,s*.93+.07))+.003; r=s*L*math.sin(tilt+s*.7); z=.42+t*h*.35+s*L*math.cos(tilt+s*.75)
            for q in(-1,0,1): v.append((r*math.cos(a)-q*wd*math.sin(a),r*math.sin(a)+q*wd*math.cos(a),z+abs(q)*.015))
        for k in range(S):
            for q in(0,1): b=k*3+q; f.append((b,b+1,b+4,b+3))
        me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.update(); [setattr(p,'use_smooth',True) for p in me.polygons]; o=bpy.data.objects.new('l',me); o.matrix_world=XF[-1].copy(); link(o,leaf)
    for i in range(5): cyl(leaf,.05*math.cos(i*1.3),.05*math.sin(i*1.3),.4,.01,h*.4)
BK=[mat('bk%d'%i,c,.7) for i,c in enumerate(['#7a2430','#2f4358','#c9b48a','#3c4a3d','#8c8c88','#1f1f22','#b46a3c','#e4ddcf'])]
def shelf(w=1.8,h=2.2,m=walnut,rows=5,fill=.85):
    box(m,0,.16,0,w,.02,h,.002); [box(m,s*(w/2-.015),0,0,.03,.34,h,.003) for s in(-1,1)]; [box(m,0,0,i*(h-.03)/rows,w-.04,.33,.028,.002) for i in range(rows+1)]
    for r in range(rows):
        x=-w/2+.06; z=r*(h-.03)/rows+.03
        while x<w/2-.1:
            if random.random()>fill: x+=random.uniform(.12,.35); continue
            t=random.uniform(.022,.05); q=random.uniform(.55,.82)*(h/rows-.05); box(random.choice(BK),x+t/2,.0,z,t,.22,q,.002); x+=t+.002
def rug(m,w,d): box(m,0,0,.0,w,d,.014,.004)
def pic(m,w,h,z=1.2): box(black,0,0,z,w,.03,h,.004); box(paper,0,-.017,z+.02,w-.04,.006,h-.04,0); box(m,0,-.021,z+.09,w-.2,.004,h-.2,0)
def pendant(z=2.1,r=.2): cyl(lamp,0,0,z,r*.9,.02); cyl(black,0,0,z+.015,r,.13,r*.55); cyl(black,0,0,z+.14,.006,2.95-z if not hero else .5)
rugm={k:mat('rug'+k,c,.98,scale=70,color2=d,bump=.4) for k,c,d in[('a','#5a1f28','#6d2a34'),('b','#33475b','#40566c'),('c','#b9ab94','#c9bca6'),('d','#3d4a42','#4b5a50'),('e','#8a8580','#9a958f'),('f','#a8653a','#ba764a')]}
art={k:mat('art'+k,c,.7,noise=5,scale=1.6,color2=d) for k,c,d in[('a','#7a2430','#e2c9a6'),('b','#24405a','#c7d6db'),('c','#c98a3d','#2d2a28'),('d','#4b6b57','#eee3c8')]}
# ---------- Räume: lokal u 0..6.4, v 0 (Flur) .. 4.8 (Fenster)
RW,RD=6.4,4.8
R={'vorsitz':(12.8,7.8,1),'strategie':(0,7.8,1),'finanzen':(6.4,7.8,1),'technik':(19.2,7.8,1),'betrieb':(25.6,7.8,1),'risiko':(0,4.8,-1),'wachstum':(19.2,4.8,-1),'recherche':(25.6,4.8,-1)}
wallc={'vorsitz':walnut,'strategie':mat('w1','#39495a',.85,scale=3,color2='#41536a'),'finanzen':mat('w2','#d9cdb8',.85,scale=3,color2='#e2d8c6'),'technik':concrete,'betrieb':plaster,'risiko':mat('w3','#4c1d25',.8,scale=3,color2='#592630'),'wachstum':mat('w4','#dcd6cc',.85,scale=3,color2='#e6e1d8'),'recherche':mat('w5','#3f5148',.85,scale=3,color2='#4a5d53')}
def furnish(k):
    pi=math.pi
    if k=='vorsitz':
        with at(3.2,2.3): rug(rugm['a'],4.2,3)
        with at(3.2,3.05): desk(walnut,2.4,1.05,1,1)
        with at(4.1,2.85,0,.755): desklamp()
        with at(3.2,3.95): chair(leather)
        with at(2.4,1.7,pi-.25): armchair(tan)
        with at(4.0,1.7,pi+.25): armchair(tan)
        with at(6.1,2.6,-pi/2): shelf(3,2.3)
        with at(.28,2.6,pi/2): pic(art['a'],1.7,1.1)
        with at(.7,4.2): plant(1.7)
    if k=='strategie':
        with at(3.4,2.6): rug(rugm['b'],3.6,2.8)
        with at(3.5,3.3): desk(oak,2.0,.9,1,2)
        with at(3.5,4.1): chair(tan)
        with at(1.5,1.6):
            cyl(walnut,0,0,.02,.26,.03); cyl(walnut,0,0,0,.04,.6); box(walnut,0,0,.6,.8,.8,.04)
            for i in range(8):
                for j in range(8): box(paper if (i+j)%2 else dark,(i-3.5)*.085,(j-3.5)*.085,.64,.084,.084,.008,0)
            for i in range(8):
                for c,y in((paper,-3.5),(paper,-2.5),(dark,2.5),(dark,3.5)): cyl(c,(i-3.5)*.085,y*.085,.648,.025,.07+.05*(abs(y)>3)*(.5+.5*random.random()),.012,16)
        with at(1.5,.75,pi): armchair(cream)
        with at(1.5,2.5): armchair(cream)
        with at(.28,2.9,pi/2): pic(art['b'],2.2,1.3,1.0)
        with at(6.1,2.5,-pi/2): shelf(2.2,1.2,oak,3,.7)
        with at(5.8,4.2): plant(1.5)
    if k=='finanzen':
        with at(3.2,2.5): rug(rugm['c'],3.8,2.6)
        with at(3.2,3.1): desk(walnut,2.1,.95,2,1)
        with at(3.2,3.95): chair(leather)
        with at(3.2,1.7,pi): armchair(leather)
        with at(6.12,2.5,-pi/2): shelf(4,2.3,walnut,6,.97)
        with at(.6,3.0): cyl(walnut,0,0,0,.18,.55,.1); ball(mat('globe','#a78a5a',.4,scale=1.2,noise=1,color2='#35566b'),0,0,.84,.29); cyl(brass,0,0,.82,.33,.03)
        with at(.28,2.2,pi/2): pic(art['c'],1.1,.9)
        with at(.28,1.2,pi/2): pic(art['c'],1.1,.9)
        with at(.65,4.25): plant(1.3)
    if k=='technik':
        with at(3.3,2.7): rug(rugm['e'],3.6,2.4)
        with at(3.3,3.2): desk(oak,2.5,.95,3,2)
        with at(3.3,4.0): chair(cloth)
        led=mat('led','#7fd6b0',.4,emit=5)
        for i in range(3):
            with at(5.9,1.3+i*.72,-pi/2):
                box(dark,0,0,0,.68,.8,2.1,.01)
                for j in range(12): box(black,0,-.405,.12+j*.16,.6,.02,.13,.003); box(led,.2,-.418,.17+j*.16,.03+.05*random.random(),.006,.012,0)
        with at(1.0,1.6):
            box(oak,0,0,.86,1.5,.7,.05); [cyl(black,a*.66,b*.27,0,.025,.86) for a in(-1,1) for b in(-1,1)]
            cyl(steel,.3,0,.91,.1,.08); box(steel,.3,0,.98,.09,.09,.42,.02); box(steel,.12,0,1.36,.42,.08,.08,.02); box(steel,-.08,0,1.14,.07,.07,.26,.02); cyl(brass,.3,0,1.36,.06,.1,axis='X')
        with at(.27,3.3,pi/2): box(dark,0,0,1.0,1.9,.05,1.08,.01); box(screen,0,-.028,1.03,1.84,.006,1.02,0)
        with at(.7,4.25): plant(1.2)
    if k=='betrieb':
        with at(3.2,2.8): rug(rugm['e'],3.6,2.6)
        with at(3.4,3.3): desk(oak,2.0,.9,2,2)
        with at(3.4,4.1): chair(leather)
        with at(6.15,2.6,-pi/2):
            box(steel,0,0,.8,3.2,.03,1.4,.005); box(paper,0,-.018,.83,3.14,.006,1.34,0)
            nc=[mat('n%d'%i,c,.8) for i,c in enumerate(['#e9b84a','#c9543f','#5d8ea6','#7ba06c'])]
            for c in range(4):
                if c: box(dark,-1.57+c*.785,-.022,.86,.008,.004,1.28,0)
                for r in range([6,4,3,5][c]): box(random.choice(nc),-1.18+c*.785+random.uniform(-.16,.16),-.024,1.96-r*.2,.26,.006,.15,0)
        with at(5.0,1.2):
            cyl(oak,0,0,1.02,.42,.04); cyl(black,0,0,0,.035,1.02); cyl(black,0,0,0,.26,.02)
        with at(.3,2.4,pi/2): shelf(2.6,1.5,oak,4,.75)
        with at(5.7,4.2): plant(1.6)
    if k=='risiko':
        with at(3.2,2.6): rug(rugm['e'],3.6,2.6)
        with at(3.2,3.2): desk(walnut,2.0,.95,1,1)
        with at(2.45,3.0,0,.755): desklamp()
        with at(3.2,4.05): chair(leather)
        with at(3.9,1.6,pi+.2): armchair(leather)
        with at(5.8,1.4,-pi/2): box(dark,0,0,0,.95,.8,1.35,.03); box(black,0,-.41,.08,.8,.03,1.19,.02); cyl(steel,.05,-.45,.55,.13,.05,axis='X'); [box(steel,.05,-.485,.66,.32,.02,.025,.004) for i in(0,)]; box(steel,.05,-.485,.51,.025,.02,.32,.004)
        with at(.3,2.5,pi/2): shelf(2.6,2.2,walnut,5,.9)
        with at(6.13,3.2,-pi/2): pic(art['a'],1.3,1.0)
        with at(5.75,4.2): plant(1.2)
    if k=='wachstum':
        with at(3.1,2.4): rug(rugm['f'],3.8,3)
        with at(3.9,3.4): desk(oak,1.9,.85,1,2)
        with at(3.9,4.15): chair(cream)
        with at(1.0,2.5,pi/2): sofa(2.1,cream)
        with at(2.3,2.5): cyl(walnut,0,0,.36,.4,.04); [cyl(black,.24*math.cos(a),.24*math.sin(a),0,.018,.36) for a in(0,2.1,4.2)]; box(BK[0],0.05,0,.4,.22,.3,.03,.004,.4)
        with at(6.13,2.4,-pi/2): pic(art['c'],1.0,1.3,1.0)
        with at(6.13,1.2,-pi/2): pic(art['d'],1.0,1.3,1.0)
        with at(6.13,3.6,-pi/2): pic(art['b'],1.0,1.3,1.0)
        with at(.65,4.25): plant(1.7)
    if k=='recherche':
        with at(3.2,2.6): rug(rugm['d'],3.4,2.4)
        with at(3.2,3.1): desk(walnut,2.3,.95,1,1)
        with at(2.35,2.9,0,.755): desklamp()
        with at(3.2,3.95): chair(tan)
        with at(6.12,2.4,-pi/2): shelf(4.2,2.5,walnut,6,.96)
        with at(.28,2.4,pi/2): shelf(4.2,2.5,walnut,6,.96)
        for i in range(4): box(random.choice(BK),4.05,3.05,.756+i*.045,.24,.32,.043,.003,random.uniform(-.3,.3))
        with at(5.3,1.1,.5): armchair(tan)
        for s in(-1,1): box(oak,5.45,2.0+s*.2,0,.04,.05,2.3,.005)
        [box(oak,5.45,2.0,.3+i*.32,.04,.4,.03,.004) for i in range(6)]
XL,YT=32,12.6; WH=2.0 if hero else 2.95
# Boden, Decke darunter, Hochhaus
box(concrete,16,6.3,-.5,32.8,13.4,.499,0); box(tiles,16,6.3,-.02,32.4,13,.02,0)
for k,(x,y,f) in R.items(): box(darkpar if k in('risiko','recherche','vorsitz') else parquet,x+3.2,y+f*2.4,0,RW-.1,RD-.05,.006,0)
box(parquet,12.8,2.4,0,12.7,4.75,.006,0)
facade=mat('facade','#2b3238',.12,metal=.3)
fw=floormat('fw','#51606a','#3d4a54',1.6,3.2,.1)
fl=6
for i in range(fl):
    z=-.5-3.4*(i+1); box(facade,16,6.3,z,32.2,12.8,2.9,0); box(concrete,16,6.3,z+2.9,32.7,13.3,.5,0)
    if hero:
        for j in range(41): box(black,-.1+j*.805,-.16,z,.07,.12,2.9,0)
        for j in range(17): box(black,32.16,-.1+j*.8,z,.12,.07,2.9,0); 
        for j in range(20):
            if random.random()<(.5 if night else .07): box(mat('win%d'%(j%3),['#ffd9a0','#ffe6c2','#f6c98a'][j%3],.5,emit=2.2 if night else .25),.7+j*1.61,-.105,z+.15,1.5,.02,2.6,0)
# Außenhülle
def pane(x1,y1,x2,y2,h=None,step=1.6,rail=True):
    h=h or (1.0 if hero else WH)
    L=math.hypot(x2-x1,y2-y1); a=math.atan2(y2-y1,x2-x1); cx,cy=(x1+x2)/2,(y1+y2)/2
    box(glass,cx,cy,.05,L,.02,h-.1,0,a); box(black,cx,cy,0,L,.06,.06,0,a)
    if rail: box(black,cx,cy,h-.06,L,.06,.06,0,a)
    n=max(1,round(L/step)); [box(black,x1+(x2-x1)*i/n,y1+(y2-y1)*i/n,0,.05,.06,h,0,a) for i in range(n+1)]
pane(0,YT,XL,YT); pane(0,0,0,4.8) if not hero else pane(0,0,0,4.8); pane(0,4.8,0,7.8); pane(XL,0,XL,YT)
pane(0,7.8,0,YT)
if hero: pane(0,0,XL,0,1.05)
else: pane(0,0,XL,0)
wallmat=plaster
def wall(x,y,f,k,side):
    # eigene Wandfarbe pro Raumseite
    box(wallc[k],x,y+f*2.4,0,.06,RD,WH,0)
for k,(x,y,f) in R.items(): 
    wall(x+.06,y,f,k,0); wall(x+RW-.06,y,f,k,1)
    pane(x+.1,y,x+4.6,y); pane(x+5.8,y,x+RW-.1,y); hero or (box(black,x+5.2,y,2.2,1.2,.06,.06,0),box(glass,x+5.2,y,2.26,1.2,.02,.6,0))
    with at(x,y,0,0,1):
        if f==1: furnish(k)
        else:
            XF.append(XF[-1]@Matrix.Translation((RW,0,0))@Matrix.Rotation(math.pi,4,'Z')); furnish(k); XF.pop()
box(plaster,6.4+.02,2.4,0,.05,4.8,WH,0); 
# Boardroom
pane(6.5,4.8,11.8,4.8); pane(13.8,4.8,19.1,4.8)
with at(12.8,2.4):
    rug(rugm['e'],9,3.6)
    box(walnut,0,0,.7,6.6,1.5,.06,.02); box(brass,0,0,.665,6.5,1.4,.035,.005); [box(walnut,s*1.9,0,0,.7,.7,.67,.02) for s in(-1,1)]
    for i in range(6):
        for s in(-1,1):
            with at(-2.65+i*1.06,s*1.12,0 if s>0 else math.pi): chair(leather)
            box(paper,-2.65+i*1.06,s*.5,.762,.21,.29,.008,.002,.05*random.uniform(-2,2)); cyl(glass if 0 else pot,-2.35+i*1.06,s*.42,.762,.035,.08)
    for s in(-1,1):
        with at(s*3.75,0,-s*math.pi/2): chair(tan)
    cyl(pot,0,0,.76,.12,.12,.17); [ball(leaf,.09*math.cos(i),.09*math.sin(i),.95+.03*(i%3),.08) for i in range(7)]
    with at(-6.2,0,math.pi/2): box(dark,0,0,.85,2.7,.05,1.5,.01); box(screen,0,-.028,.88,2.64,.006,1.44,0)
    with at(6.22,0,-math.pi/2): pic(art['b'],2.4,1.4,.95)
    for s in(-1,1):
        with at(s*5.6,1.8): plant(1.6)
    if hero is False or night:
        for i in range(5):
            with at(-2.4+i*1.2,0): pendant(1.95,.17)
# Flur und Empfang
with at(16,6.3):
    box(walnut,0,-.2,0,3.0,.7,1.05,.02); box(stone,0,-.2,1.05,3.1,.8,.05,.01); box(lamp,0,-.56,.12,2.7,.012,.03,0)
    with at(0,.55): chair(leather)
    with at(.4,-.05,math.pi,1.1): monitor(.5)
for x,m in((5.5,cream),(24.2,cloth)):
    with at(x,6.3): rug(rugm['c'],3.6,2)
    with at(x-1.2,6.3,math.pi/2): sofa(1.7,m)
    with at(x+1.2,6.3,-math.pi/2): armchair(tan)
    with at(x,6.3): box(stone,0,0,.3,.9,.6,.05,.01); box(black,0,0,0,.7,.4,.3,.01)
for x in(.7,9.6,20.6,31.3):
    with at(x,6.3): plant(1.7)
# Stadt
rr=random.Random(3)
def bmat(i):
    n='city%d'%i
    if n in M: return M[n]
    c=[('#b9b1a5','#4a5560'),('#8f9aa3','#39454f'),('#a08a78','#3b3f45'),('#cfc9bf','#55616b'),('#77828b','#2d3740'),('#9c6f5b','#40474e')][i]
    m=bpy.data.materials.new(n); m.use_nodes=True; nd=m.node_tree.nodes; l=m.node_tree.links; b=nd.get('Principled BSDF'); b.inputs['Roughness'].default_value=.4
    g=nd.new('ShaderNodeNewGeometry'); s=nd.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],s.inputs[0])
    ad=nd.new('ShaderNodeMath'); ad.operation='ADD'; l.new(s.outputs[0],ad.inputs[0]); l.new(s.outputs[1],ad.inputs[1])
    def stripe(sock,per,th):
        a=nd.new('ShaderNodeMath'); a.operation='FLOORED_MODULO'; a.inputs[1].default_value=per; l.new(sock,a.inputs[0]); c2=nd.new('ShaderNodeMath'); c2.operation='GREATER_THAN'; c2.inputs[1].default_value=th; l.new(a.outputs[0],c2.inputs[0]); return c2.outputs[0]
    u=nd.new('ShaderNodeMath'); u.operation='MULTIPLY'; l.new(stripe(ad.outputs[0],2.4,.8),u.inputs[0]); l.new(stripe(s.outputs[2],3.3,1.3),u.inputs[1])
    ns=nd.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Normal'],ns.inputs[0]); up=nd.new('ShaderNodeMath'); up.operation='LESS_THAN'; up.inputs[1].default_value=.5; l.new(ns.outputs[2],up.inputs[0]); u2=nd.new('ShaderNodeMath'); u2.operation='MULTIPLY'; l.new(u.outputs[0],u2.inputs[0]); l.new(up.outputs[0],u2.inputs[1])
    mx=nd.new('ShaderNodeMixRGB'); mx.inputs[1].default_value=srgb(c[0]); mx.inputs[2].default_value=srgb(c[1]); l.new(u2.outputs[0],mx.inputs[0]); l.new(mx.outputs[0],b.inputs['Base Color'])
    if night:
        wn=nd.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions='2D'; cb=nd.new('ShaderNodeCombineXYZ')
        for sk,per,ix in((ad.outputs[0],2.4,0),(s.outputs[2],3.3,1)):
            d=nd.new('ShaderNodeMath'); d.operation='DIVIDE'; d.inputs[1].default_value=per; l.new(sk,d.inputs[0]); fl_=nd.new('ShaderNodeMath'); fl_.operation='FLOOR'; l.new(d.outputs[0],fl_.inputs[0]); l.new(fl_.outputs[0],cb.inputs[ix])
        l.new(cb.outputs[0],wn.inputs[0]); gt=nd.new('ShaderNodeMath'); gt.operation='GREATER_THAN'; gt.inputs[1].default_value=.72; l.new(wn.outputs[0],gt.inputs[0]); e=nd.new('ShaderNodeMath'); e.operation='MULTIPLY'; l.new(gt.outputs[0],e.inputs[0]); l.new(u2.outputs[0],e.inputs[1]); e2=nd.new('ShaderNodeMath'); e2.operation='MULTIPLY'; e2.inputs[1].default_value=1.6; l.new(e.outputs[0],e2.inputs[0]); b.inputs['Emission Color'].default_value=srgb('#ffcf8f'); l.new(e2.outputs[0],b.inputs['Emission Strength'])
    M[n]=m; return m
GZ=-62
box(mat('asphalt','#3d4044',.85,scale=.3,color2='#4a4d51'),16,120,GZ-1,1400,1400,1,0)
P=34
for i in range(-9,12):
    for j in range(-6,16):
        x=16+i*P; y=6+j*P
        if i==0 and j==0: continue
        box(mat('walk','#8b8780',.9),x,y,GZ,P-9,P-9,.25,0)
        if rr.random()<.1:
            box(mat('grass','#4d6b3c',.95,scale=.6,color2='#6b8a50'),x,y,GZ+.25,P-11,P-11,.2,0); 
            for t in range(9): ball(leaf,x+rr.uniform(-10,10),y+rr.uniform(-10,10),GZ+5,rr.uniform(2,3.4),1.1)
            continue
        near=abs(i)<=1 and -2<=j<=1
        for a in(-1,1):
            for b in(-1,1):
                if rr.random()<.12: continue
                h=rr.uniform(14,36) if near else rr.choice([18,24,30,40,52,rr.uniform(50,(78 if j>3 else 58))])
                s=rr.uniform(9.5,11.5); box(bmat(rr.randrange(6)),x+a*6.1,y+b*6.1,GZ+.2,s,s,h,0)
                if rr.random()<.6: box(concrete,x+a*6.1+rr.uniform(-2,2),y+b*6.1,GZ+.2+h,3.5,3,2.2,0)
# Innenansicht: Decke und Licht
def area(x,y,z,sx,sy,power,c='#ffe2bd'):
    L=bpy.data.lights.new('a','AREA'); L.shape='RECTANGLE'; L.size=sx; L.size_y=sy; L.energy=power; L.color=srgb(c)[:3]; o=bpy.data.objects.new('a',L); o.location=(x,y,z); col.objects.link(o); o.visible_camera=False
if not hero:
    box(plaster,16,6.3,2.95,32.6,13.2,.1,0); box(plaster,16,6.3,2.7,32.4,.1,.25,0)
    for k,(x,y,f) in R.items():
        area(x+3.2,y+f*2.2,2.92,4.5,2.6,105); [cyl(lamp,x+1.2+i*2,y+f*(1+j*2.4),2.935,.07,.02) for i in range(3) for j in range(2)]
    area(12.8,2.4,2.92,9,2.5,130)
elif night:
    for k,(x,y,f) in R.items(): area(x+3.2,y+f*2.4,4.6,4.2,3,150)
    area(12.8,2.4,4.6,10,3,260); area(16,6.3,4.6,30,1.6,330)
# Himmel
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; bg=n['Background']; sky=n.new('ShaderNodeTexSky')
el=math.radians(38 if not night else 1.0); az=math.radians(215 if hero else 200)
for a,v in(('sun_elevation',el),('sun_rotation',az),('sun_size',math.radians(1.6)),('sun_intensity',.5)):
    try: setattr(sky,a,v)
    except Exception as e: print(a,e)
if night: sky.sun_disc=False
w.node_tree.links.new(sky.outputs[0],bg.inputs[0]); bg.inputs[1].default_value={'tag':.11,'nacht':.10}.get(mode,.13)
# Kamera
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); col.objects.link(co); sc.camera=co
def look(p,t,lens): co.location=p; co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler(); cam.lens=lens
if hero: look((15.0,-29,29),(16,7.0,-.3),41)
elif mode=='boardroom': look((7.0,4.35,1.75),(14.2,1.5,.75),21)
else:
    x,y,f=R[mode]
    if f==1: look((x+.55,y+.25,1.62),(x+4.0,y+4.2,.95),21)
    else: look((x+RW-.55,y-.25,1.62),(x+RW-4.0,y-4.2,.95),21)
cam.clip_end=2000
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=8; c.transparent_max_bounces=16; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure={'tag':.55,'nacht':.6}.get(mode,.55)
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.image_settings.file_format='PNG'; sc.render.filepath=out; bpy.context.view_layer.update()
if hero:
    pts={k:(x+3.2,y+f*2.4,0) for k,(x,y,f) in R.items()}; res={}
    def pr(v): q=world_to_camera_view(sc,co,Vector(v)); return [round(q.x*100,2),round((1-q.y)*100,2)]
    for k,(x,y,f) in R.items():
        y0,y1=sorted((y,y+f*RD)); res[k]=[pr((x,y0,0)),pr((x+RW,y0,0)),pr((x+RW,y1,0 if 0 else 1.6)),pr((x,y1,1.6))]
    res['boardroom']=[pr((6.4,0,0)),pr((19.2,0,0)),pr((19.2,4.8,1.6)),pr((6.4,4.8,1.6))]
    json.dump(res,open(out+'.json','w'))
bpy.ops.render.render(write_still=True); print('OK',out)
