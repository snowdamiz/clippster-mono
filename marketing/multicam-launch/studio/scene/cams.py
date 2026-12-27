# name: (position, target, lens mm, fstop, visible rig)
CAMS={
'host':((1.05,-1.65,1.30),(-.83,.44,1.20),72,2.2,1),
'guest':((-1.05,-1.65,1.28),(.88,.44,1.14),70,2.2,1),
'duo':((0,-2.55,1.30),(0,.5,1.06),36,3.5,0),
'reaction':((-1.75,1.40,1.50),(.65,.345,1.14),56,2.8,0),
'facecam':((3.3,1.27,1.42),(3.3,2.0,1.40),21,4,0),
'facecam2':((4.7,1.27,1.40),(4.7,2.0,1.33),25,4,0),
'left':((-4.6,-2.2,1.55),(1.2,1.3,1.1),32,5.6,1),
'right':((6.2,-2.5,1.8),(1.5,1.5,1.1),30,5.6,0),
'overhead':((0,.2,3.3),(0,.36,.7),30,8,0),
'jib':((-3.3,-4.0,3.3),(1.5,1.6,.7),27,8,0),
'profile':((2.7,-.75,1.32),(-.75,.50,1.17),72,2.8,1),
'wide':((1.3,-4.7,1.75),(1.45,1.2,1.22),23,8,0),
'desk':((2.1,-.55,1.62),(4.15,1.95,1.22),40,3.5,0),
'backstage':((6.1,3.3,2.0),(1.2,-.4,.95),28,5.6,0),
'detail':((.18,-1.10,1.16),(-.70,.36,1.02),55,2.0,0),
}
def lamp(kind,loc,tgt,power,col,size=1,sy=None,blend=.5,ang=60):
    l=bpy.data.lights.new('L','AREA' if kind=='area' else 'SPOT');l.energy=power;l.color=srgb(col)[:3]
    if kind=='area':l.shape='RECTANGLE';l.size=size;l.size_y=sy or size
    else:l.spot_size=math.radians(ang);l.spot_blend=blend;l.shadow_soft_size=size
    o=bpy.data.objects.new('L',l);C['lights'].objects.link(o);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
lamp('area',(-2.6,-2.6,2.9),(-.6,.5,1.1),165,'#ffe3c4',1.3);lamp('area',(2.6,-2.6,2.9),(.7,.5,1.1),155,'#ffe3c4',1.3)
lamp('area',(-1.6,2.9,3.1),(-.9,.5,1.1),70,'#8fd8ff',.7);lamp('area',(1.6,2.9,3.1),(.9,.5,1.1),70,'#ffc58f',.7)
lamp('area',(4.0,-.9,3.0),(4.0,2.0,1.2),140,'#fff0e0',1.6,.8);lamp('area',(4.0,3.5,3.0),(4.0,1.9,1.2),80,'#5cc6ff',2.0,.4)
lamp('spot',(-4.4,2.4,3.4),(-4.4,3.9,1.2),60,'#ffbe85',.1,ang=70);lamp('spot',(4.9,2.6,3.4),(4.9,3.9,1.6),50,'#ffbe85',.1,ang=80);lamp('area',(0,-4.5,3.9),(0,0,0),70,'#c7dcff',4,2)
S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;S.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.028,.04,1);S.world.node_tree.nodes['Background'].inputs[1].default_value=.5
for n,(p,t,l,fs,r) in CAMS.items():
    c=bpy.data.cameras.new(n);c.lens=l;c.dof.use_dof=True;c.dof.aperture_fstop=fs;c.dof.focus_distance=(Vector(t)-Vector(p)).length;c.clip_start=.05
    o=bpy.data.objects.new('cam_'+n,c);C['cams'].objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    if n=='overhead':o.rotation_euler=(.0,0,0)
    if r:rig(p,t)
