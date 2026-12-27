"""Original 'After Hours' virtual studio: set, cast, lights and 15 physical camera positions."""
import os;W=os.environ['STUDIO_WORK'].rstrip('/')+'/'
import bpy,math,random,numpy as np,sys,os
from mathutils import Vector,Matrix,Quaternion
from scipy.spatial.transform import Rotation as Ro
random.seed(4)
A=W+'rocketbox/Assets/Avatars/Adults/';FPS=30;N=630
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.render.fps=FPS;S.frame_start=0;S.frame_end=N-1
C={n:bpy.data.collections.new(n) for n in ['set','cast','lights','cams','screen']}
for c in C.values():S.collection.children.link(c)
def put(o,c):
    for k in list(o.users_collection):k.objects.unlink(o)
    C[c].objects.link(o);return o
def srgb(h):
    h=h.lstrip('#');v=[int(h[i:i+2],16)/255 for i in (0,2,4)];return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]+[1]
mats={}
def mat(name,col='#888888',rough=.5,metal=0,emit=0,wood=False,noise=0,coat=0):
    if name in mats:return mats[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];mats[name]=m
    c=srgb(col);b.inputs['Base Color'].default_value=c;b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat
    if emit:b.inputs['Emission Color'].default_value=c;b.inputs['Emission Strength'].default_value=emit
    if wood or noise:
        tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');no=nt.nodes.new('ShaderNodeTexNoise');rp=nt.nodes.new('ShaderNodeValToRGB')
        mp.inputs['Scale'].default_value=(1.2,14,14) if wood else (noise,)*3;no.inputs['Detail'].default_value=8;no.inputs['Scale'].default_value=1.6
        rp.color_ramp.elements[0].position=.3;rp.color_ramp.elements[1].position=.72
        k=.42 if wood else .75;rp.color_ramp.elements[0].color=[x*k for x in c[:3]]+[1];rp.color_ramp.elements[1].color=[min(1,x*1.25) for x in c[:3]]+[1]
        nt.links.new(tc.outputs['Object'],mp.inputs[0]);nt.links.new(mp.outputs[0],no.inputs[0]);nt.links.new(no.outputs[0],rp.inputs[0]);nt.links.new(rp.outputs[0],b.inputs['Base Color'])
        bm=nt.nodes.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.12;nt.links.new(no.outputs[0],bm.inputs['Height']);nt.links.new(bm.outputs[0],b.inputs['Normal'])
    return m
def fin(o,m,bev=0,col='set',smooth=False):
    o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE'
    if smooth or bev:
        for p in o.data.polygons:p.use_smooth=True
        if bev:o.modifiers.new('w','WEIGHTED_NORMAL')
    return put(o,col)
def box(loc,size,m,rot=(0,0,0),bev=0,col='set'):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return fin(o,m,bev,col)
def cyl(a,b,r,m,r2=None,v=28,bev=0):
    a,b=Vector(a),Vector(b);d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');fin(o,m,bev,smooth=not bev)
    if not bev:o.data.set_sharp_from_angle(angle=.7)
    return o
def sph(loc,r,m,sc=(1,1,1),seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=r,location=loc);o=bpy.context.object;o.scale=sc;return fin(o,m,smooth=True)
def text(s,loc,size,m,rot=(math.pi/2,0,0),ext=.012):
    cu=bpy.data.curves.new(s,'FONT');cu.body=s;cu.size=size;cu.extrude=ext;cu.align_x='CENTER'
    cu.font=bpy.data.fonts.load('/tmp/inter.ttf') if os.path.exists('/tmp/inter.ttf') else cu.font
    o=bpy.data.objects.new(s,cu);S.collection.objects.link(o);o.location=loc;o.rotation_euler=rot
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o=bpy.context.object;o.select_set(False);return fin(o,m)
floor=mat('floor','#22262b',.28,noise=1.1);wall=mat('wall','#14181d',.85);walnut=mat('walnut','#7b4a2a',.34,wood=True,coat=.25);oak=mat('oak','#9a6236',.5,wood=True)
black=mat('black','#0d0f12',.42);steel=mat('steel','#2a2e34',.32,.9);chrome=mat('chrome','#a9b0b8',.2,1);felt=mat('felt','#23323a',.95,noise=30);teal=mat('teal','#17424a',.9,noise=24);leather=mat('leather','#5a2f1c',.45,noise=40)
rug=mat('rug','#5b2b22',.98,noise=26);plant=mat('plant','#2d5a34',.6);pot=mat('pot','#c9b8a2',.7);cream=mat('cream','#e6dccb',.5);glass=mat('lens','#0a1220',.05,.2,coat=1)
cy=mat('ledcyan','#38bdf8',.5,emit=9);warm=mat('ledwarm','#ffb066',.5,emit=9);bulb=mat('bulb','#ffcf96',.5,emit=22);tally=mat('tally','#ff3b30',.5,emit=8);soft=mat('softbox','#fff1df',.5,emit=2.2);scr=mat('smallscreen','#0b2636',.3,emit=.6)
# ---- shell
box((0,0,-.05),(18,16,.1),floor);box((0,4.1,2.2),(18,.2,4.6),wall);box((-6.4,0,2.2),(.2,16,4.6),wall);box((7.0,0,2.2),(.2,16,4.6),wall);box((0,-7.6,2.2),(18,.2,4.6),wall)
for i in range(15):box((-5.9+i*.86,-7.45,1.7),(.74,.07,2.4),teal,bev=.03)
for i in (3,8,13):box((-6.33+i*.86,-7.44,1.7),(.03,.05,2.5),warm)
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=2.35,depth=.03,location=(0,.3,.015));fin(bpy.context.object,rug,.008)
for i in range(46):
    x=-6.2+i*.075
    box((x,3.92,2.0),(.042,.09,4.0),oak,bev=.004)
for i in range(52):
    x=2.95+i*.075
    box((x,3.92,2.0),(.042,.09,4.0),oak,bev=.004)
for x in (-2.72,2.78):box((x,3.86,1.95),(.035,.05,3.7),cy)
for y in np.arange(-3.4,3.8,.9):box((-6.25,y,1.7),(.07,.74,2.4),teal,bev=.03);box((6.85,y,1.7),(.07,.74,2.4),teal,bev=.03)
for y in (-2.95,-.25,2.45):box((-6.24,y,1.7),(.05,.03,2.5),warm);box((6.84,y,1.7),(.05,.03,2.5),cy)
# LED wall
box((0,3.86,2.05),(5.3,.16,2.85),black,bev=.01)
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,3.77,2.05),rotation=(math.pi/2,0,0));o=bpy.context.object;o.scale=(4.8,2.7,1);bpy.ops.object.transform_apply(scale=True,rotation=True);fin(o,mat('screenmat','#ffffff',.6,emit=1),col='screen');o.name='LEDWALL'
# riser under the player desk
box((4.0,1.9,.07),(4.6,3.0,.14),black,bev=.01);box((4.0,.39,.075),(4.6,.02,.05),cy)
# ---- podcast table
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1,depth=.055,location=(0,.2,.735));o=bpy.context.object;o.scale=(1.0,.58,1);bpy.ops.object.transform_apply(scale=True);fin(o,walnut,.012)
for x in (-.42,.42):cyl((x,.2,.02),(x,.2,.71),.045,steel);cyl((x,.2,.02),(x,.2,.045),.26,steel)
def chair(x,y,yaw,h,m=leather):
    R=Matrix.Translation((x,y,h))@Matrix.Rotation(yaw,4,'Z')
    def b(l,s,mm,rx=0,bev=.04):
        o=box((0,0,0),s,mm,bev=bev);o.matrix_world=R@Matrix.Translation(l)@Matrix.Rotation(rx,4,'X')
    b((0,.02,.40),(.54,.52,.11),m);b((0,.31,.76),(.52,.10,.62),m,-.13);b((-.31,.06,.6),(.06,.40,.05),m,0,.02);b((.31,.06,.6),(.06,.40,.05),m,0,.02);b((-.31,.1,.48),(.03,.03,.22),steel,0,.005);b((.31,.1,.48),(.03,.03,.22),steel,0,.005)
    a=R@Vector((0,0,0));cyl(a+Vector((0,0,.03)),a+Vector((0,0,.36)),.035,chrome)
    for k in range(5):
        t=yaw+k*math.tau/5;cyl(a+Vector((0,0,.07)),a+Vector((.3*math.cos(t),.3*math.sin(t),.045)),.02,steel)
def mic(base,tip,look):
    base,tip,look=map(Vector,(base,tip,look));mid=(base+tip)/2+Vector((0,.0,.22));mid=base*.55+tip*.45+Vector((0,.10,.20))
    cyl(base,base+Vector((0,0,.10)),.022,steel);cyl(base+Vector((0,0,.1)),mid,.011,steel);sph(mid,.018,steel);cyl(mid,tip,.011,steel);sph(tip,.016,steel)
    d=(look-tip).normalized();cyl(tip-d*.09,tip+d*.05,.03,black);cyl(tip+d*.05,tip+d*.115,.037,felt);sph(tip+d*.115,.037,felt);cyl(tip-d*.095,tip-d*.085,.024,chrome)
def mug(x,y,z,m):cyl((x,y,z),(x,y,z+.095),.04,m,.043)
# ---- player desk
box((4.0,1.42,.86),(3.1,.72,.04),black,bev=.008);box((4.0,1.08,.62),(3.0,.03,.46),felt,bev=.01);box((4.0,1.058,.40),(3.0,.012,.018),cy)
for x in (2.6,5.4):box((x,1.42,.49),(.05,.6,.72),steel,bev=.005)
for px in (3.3,4.7):
    box((px,1.23,1.125),(.60,.03,.35),black,bev=.008);box((px,1.249,1.125),(.57,.004,.32),scr);box((px,1.235,.95),(.05,.04,.2),steel);box((px,1.25,.885),(.24,.17,.012),steel,bev=.004)
    box((px,1.55,.893),(.42,.14,.022),steel,bev=.006);box((px+.33,1.55,.89),(.065,.105,.03),black,bev=.014);box((px+.33,1.55,.882),(.26,.24,.004),felt)
    text('01' if px<4 else '02',(px,1.052,.55),.2,cream,ext=.004)
    cyl((px,1.235,1.30),(px,1.235,1.335),.016,black);box((px,1.235,1.335),(.09,.035,.032),black,bev=.008);cyl((px,1.25,1.335),(px,1.262,1.335),.011,glass)
mug(3.98,1.5,.88,cream)
# ---- dressing
def pl(x,y,h,n=26):
    cyl((x,y,0),(x,y,.36),.15,pot,.2)
    for i in range(n):
        a=random.random()*math.tau;l=h*(.55+.45*random.random());out=.16+.34*random.random();pts=[Vector((x,y,.34)),Vector((x+math.cos(a)*out*.35,y+math.sin(a)*out*.35,.34+l*.65)),Vector((x+math.cos(a)*out,y+math.sin(a)*out,.34+l))]
        me=bpy.data.meshes.new('leaf');w=.045+.04*random.random();sd=Vector((-math.sin(a),math.cos(a),0));vs=[];fs=[]
        for k in range(9):
            t=k/8;p=pts[0]*(1-t)**2+pts[1]*2*t*(1-t)+pts[2]*t*t;ww=w*math.sin(math.pi*min(1,.06+t*.94))**.8*(1.1 if t<.9 else .7);vs+=[p-sd*ww,p+Vector((0,0,-.012)),p+sd*ww]
            if k:j=3*k;fs+=[(j-3,j-2,j+1,j),(j-2,j-1,j+2,j+1)]
        me.from_pydata(vs,[],fs);o=bpy.data.objects.new('leaf',me);S.collection.objects.link(o);fin(o,plant,smooth=True)
pl(-2.95,2.9,1.25);pl(-5.3,2.9,1.5,34);pl(2.35,3.2,1.0);pl(6.3,.4,1.3)
for sx in (-4.4,):
    for z in (.9,1.45,2.0,2.55):
        box((sx,3.72,z),(1.7,.3,.035),walnut,bev=.004);box((sx,3.60,z-.022),(1.6,.01,.008),warm)
        x=sx-.78
        while x<sx+.7:
            if random.random()<.22:
                sph((x+.08,3.7,z+.1),.075,random.choice([pot,cream,mat('brass','#b98b45',.3,.9)]),(1,1,1.1));x+=.24;continue
            w=.022+.03*random.random();h=.2+.12*random.random();box((x+w/2,3.71,z+.02+h/2),(w,.19,h),mat(f'bk{random.randrange(6)}',['#a8472e','#1d4e5f','#d7c7a4','#2b2f36','#c08a3a','#39594a'][random.randrange(6)],.7),bev=.003);x+=w+.004
text('AFTER HOURS',(4.75,3.84,2.72),.40,mat('sign','#fff3e2',.5,emit=7))
box((4.75,3.85,2.55),(2.6,.03,.02),cy)
# pendant lamps + overhead truss and softboxes
for x,y in ((-1.55,1.7),(1.55,1.7)):
    cyl((x,y,2.35),(x,y,4.4),.004,black);cyl((x,y,2.12),(x,y,2.36),.15,black,.04);sph((x,y,2.13),.055,bulb)
for y in (-2.2,1.2):
    for dz in (0,.25):
        for dy in (0,.25):cyl((-6.2,y+dy,3.75+dz),(6.8,y+dy,3.75+dz),.022,steel,v=10)
    for i in range(33):
        x=-6.1+i*.4;cyl((x,y,3.75),(x+.2,y+.25,4.0),.01,steel,v=6);cyl((x+.2,y+.25,3.75),(x+.4,y,4.0),.01,steel,v=6)
def spot(x,y,z,tgt):
    d=(Vector(tgt)-Vector((x,y,z))).normalized();p=Vector((x,y,z));cyl(p-d*.18,p+d*.12,.085,black,.10);cyl(p+d*.12,p+d*.125,.088,soft);cyl(p,p+Vector((0,0,.28)),.012,steel)
for x in (-4,-2.4,2.4,4,5.4):spot(x,1.15,3.5,(x*.4,-.6,.6))
for x in (-3,-1,1,3,4.8):spot(x,-2.25,3.5,(x*.6,1,1))
# film cameras on tripods (visible hardware for real camera positions)
def rig(p,t):
    p,t=Vector(p),Vector(t);d=(t-p).normalized();R=d.to_track_quat('Y','Z').to_matrix().to_4x4();M=Matrix.Translation(p-d*.32)@R
    for l,s,m,bv in [((0,0,0),(.13,.26,.15),black,.012),((-.085,.02,.05),(.012,.12,.08),steel,.004),((0,-.02,.13),(.05,.16,.03),steel,.006),((0,-.17,.0),(.09,.07,.11),steel,.008),((.0,.10,.084),(.018,.018,.012),tally,0)]:
        o=box((0,0,0),s,m,bev=bv);o.matrix_world=M@Matrix.Translation(l)
    a=M@Vector((0,.12,0));b=M@Vector((0,.27,0));cyl(a,b,.048,black,.056);cyl(b,b+d*.003,.05,glass)
    o=box((0,0,0),(.15,.01,.10),scr);o.matrix_world=M@Matrix.Translation((-.17,-.08,.09))@Matrix.Rotation(math.pi,4,'Z')
    h=p.z-.12;base=p-d*.32;cyl((base.x,base.y,h-.1),(base.x,base.y,h),.05,black);cyl((base.x,base.y,h*.55),(base.x,base.y,h-.08),.028,steel)
    for k in range(3):
        an=k*math.tau/3+.5;cyl((base.x,base.y,h-.12),(base.x+math.cos(an)*.42,base.y+math.sin(an)*.42,.02),.016,steel)
# ---- cast
mo=np.load(W+'motion.npy',allow_pickle=True).item()
BODY=['Pelvis','Spine','Neck','Head','Clavicle','UpperArm','Forearm','Hand','Finger','Thigh','Calf','Foot','Toe']
def img(p,nc=False):
    i=bpy.data.images.load(p,check_existing=True)
    if nc:i.colorspace_settings.name='Non-Color'
    return i
def avatar(key,folder,loc,yaw,sx=1):
    n=set(bpy.data.objects);bpy.ops.import_scene.fbx(filepath=f'{A}{folder}/Export/{folder}_facial.fbx');new=[o for o in bpy.data.objects if o not in n]
    arm=[o for o in new if o.type=='ARMATURE'][0];ms=[o for o in new if o.type=='MESH'];T=f'{A}{folder}/Textures/';fs=os.listdir(T);pre=fs[0].split('_')[0]
    for me in ms:
        put(me,'cast');me.name=f'{key}_{me.name}'
        for m in me.data.materials:
            part='head' if 'head' in m.name else 'opacity' if 'opacity' in m.name else 'body';m.name=f'{key}_{part}';m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
            out=nt.nodes.new('ShaderNodeOutputMaterial');b=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(b.outputs[0],out.inputs[0]);tx=nt.nodes.new('ShaderNodeTexImage');tx.image=img(f'{T}{pre}_{part}_color.tga');nt.links.new(tx.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.52 if part=='head' else .8;b.inputs['Specular IOR Level'].default_value=.3
            if part=='opacity':nt.links.new(tx.outputs[1],b.inputs['Alpha'])
            else:
                nn=nt.nodes.new('ShaderNodeTexImage');nn.image=img(f'{T}{pre}_{part}_normal.tga',1);nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(nn.outputs[0],nm.inputs[1]);nt.links.new(nm.outputs[0],b.inputs['Normal'])
        print(key,me.name,len(me.data.vertices),[m.name for m in me.data.materials])
    for o in new:
        if o.type not in('ARMATURE','MESH'):bpy.data.objects.remove(o)
    put(arm,'cast');arm.name=key
    if arm.animation_data:arm.animation_data_clear()
    M=mo[key];names=M['names'];W=arm.matrix_world.to_3x3().normalized();sc=arm.matrix_world.to_scale()[0]
    rest={b.name:b.matrix_local.to_3x3() for b in arm.data.bones}
    for pb in arm.pose.bones:
        if not any(x in pb.name for x in BODY) or pb.name not in names:continue
        L=Ro.from_quat(M['quat'][:,names.index(pb.name)]).as_matrix();pr=pb.parent
        base=np.array(W@rest[pb.name]) if pr is None else np.array(rest[pr.name].inverted()@rest[pb.name])
        B=np.einsum('ji,fjk->fik',base,L);qs=Ro.from_matrix(B).as_quat()
        for i in range(1,N):
            if (qs[i]*qs[i-1]).sum()<0:qs[i]*=-1
        pb.rotation_mode='QUATERNION'
        act=arm.animation_data_create()
        for f in range(0,N,1 if any(x in pb.name for x in('Arm','arm','Head','Neck','Spine','Hand','Clav')) else 3):
            q=qs[f];pb.rotation_quaternion=(q[3],q[0],q[1],q[2]);pb.keyframe_insert('rotation_quaternion',frame=f)
        if pr is None:
            p0=M['pelvis'][0];tgt=Vector((0,0,p0[2]))
            for f in range(0,N,3):
                d=Vector(M['pelvis'][f]-p0);loc_w=tgt+d;l=arm.matrix_world.inverted()@loc_w;pb.location=rest[pb.name].inverted()@(l-pb.bone.head_local);pb.keyframe_insert('location',frame=f)
    e=bpy.data.objects.new(key+'_root',None);C['cast'].objects.link(e);w=arm.matrix_world.copy();arm.parent=e
    for me in ms:
        if me.parent is None:me.parent=e
    e.location=loc;e.rotation_euler=(0,0,yaw);return arm
if __name__=='__main__':
    H=(-.98,.52);G=(.98,.52)
    avatar('host','Male_Adult_12',(*H,0),math.radians(50));avatar('guest','Female_Adult_15',(*G,0),math.radians(-50))
    avatar('p1','Male_Adult_04',(3.3,2.03,.14),0);avatar('p2','Female_Adult_12',(4.7,2.03,.14),0)
    chair(*H,math.radians(50),0);chair(*G,math.radians(-50),0);chair(3.3,2.03,0,.14,black);chair(4.7,2.03,0,.14,black)
    for a in bpy.data.objects:
        if a.type=='ARMATURE':
            S.frame_set(90);p=a.matrix_world@a.pose.bones['Bip01 Head'].matrix.translation;print('HEAD',a.name,[round(x,3) for x in p])
    mic((-.35,.02,.76),(-.62,.10,1.10),(-.86,.38,1.18));mic((.35,.02,.76),(.62,.10,1.10),(.86,.38,1.18))
    mug(-.2,.42,.76,cream);mug(.28,.45,.76,mat('mugb','#1d4e5f',.4,coat=.4));box((.02,.12,.768),(.21,.15,.012),mat('note','#e9e2d2',.8),rot=(0,0,.2))
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cams.py')).read())
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'export.py')).read())
    bpy.ops.wm.save_as_mainfile(filepath=W+'studio.blend')
