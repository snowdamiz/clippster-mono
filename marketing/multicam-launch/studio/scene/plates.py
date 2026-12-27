"""Cycles plates per camera: 'base' (all practicals, LED wall black) and 'screen' (LED wall only, white). Plus light probes."""
import bpy,sys,os
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
S=bpy.context.scene
from mathutils import Vector
r=bpy.data.objects['cam_reaction'];r.location=(-1.75,1.40,1.50);r.data.lens=56;r.rotation_euler=(Vector((.65,.345,1.14))-r.location).to_track_quat('-Z','Y').to_euler();S.render.engine='CYCLES';S.cycles.use_denoising=True;S.render.use_persistent_data=True;S.cycles.use_adaptive_sampling=True;S.cycles.adaptive_threshold=.02
S.cycles.max_bounces=5;S.cycles.diffuse_bounces=3;S.cycles.glossy_bounces=3
S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='16';S.render.image_settings.exr_codec='ZIP'
O=sys.argv[2]+'/';os.makedirs(O,exist_ok=True)
BIG={'host','guest','duo','reaction','facecam','facecam2','wide'}
em=[]
for m in bpy.data.materials:
    if m.node_tree and m.name!='screenmat' and not m.name.split('_')[0] in('host','guest','p1','p2'):
        b=m.node_tree.nodes.get('Principled BSDF')
        if b and b.inputs['Emission Strength'].default_value>0:em.append((b,b.inputs['Emission Strength'].default_value))
sb=bpy.data.materials['screenmat'].node_tree.nodes['Principled BSDF'];sb.inputs['Base Color'].default_value=(.004,.004,.004,1);bg=S.world.node_tree.nodes['Background']
def mode(k):
    on=k=='base'
    for b,v in em:b.inputs['Emission Strength'].default_value=v if on else 0
    for l in bpy.data.collections['lights'].objects:l.hide_render=not on
    bg.inputs[1].default_value=.5 if on else 0;sb.inputs['Emission Strength'].default_value=0 if on else 1
only=sys.argv[3].split(',') if len(sys.argv)>3 else None
for k in (sys.argv[4].split(',') if len(sys.argv)>4 else ('base','screen')):
    mode(k)
    for o in bpy.data.collections['cams'].objects:
        n=o.name[4:]
        if only and n not in only:continue
        w=1920 if n in BIG else 1280;S.render.resolution_x,S.render.resolution_y=w,w*9//16;S.cycles.samples=(32 if k=='base' else 12)
        S.camera=o;S.render.filepath=f'{O}{n}_{k}.exr';bpy.ops.render.render(write_still=True);print('DONE',n,k,flush=True)
    c=bpy.data.cameras.new('probe'+k);c.type='PANO';c.panorama_type='EQUIRECTANGULAR';c.clip_start=.02;co=bpy.data.objects.new('probe'+k,c);S.collection.objects.link(co);co.rotation_euler=(1.5708,0,0);S.camera=co;S.render.resolution_x,S.render.resolution_y=512,256;S.cycles.samples=128
    if not only or 'probe' in only:
        for pn,p in (('pod',(0,.25,1.3)),('desk',(4.0,1.75,1.5))):
            co.location=p;S.render.filepath=f'{O}probe_{pn}_{k}.exr';bpy.ops.render.render(write_still=True)
