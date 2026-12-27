S.render.fps=30;S.render.fps_base=1.0
import json
KEEP={'AA_VI_01_PP','AA_VI_02_FF','AA_VI_06_CH','AA_VI_07_SS','AA_VI_10_aa','AA_VI_11_E','AA_VI_13_O','AA_VI_14_U','AK_03_BrowInnerUp','AK_04_BrowOuterUpLeft','AK_05_BrowOuterUpRight','AK_07_CheekSquintLeft','AK_08_CheekSquintRight','AK_09_EyeBlinkLeft','AK_10_EyeBlinkRight','AK_19_EyeSquintLeft','AK_20_EyeSquintRight','AK_21_EyeWideLeft','AK_22_EyeWideRight','AK_25_JawOpen','AK_44_MouthSmileLeft','AK_45_MouthSmileRight','AK_48_MouthUpperUpLeft','AK_49_MouthUpperUpRight'}
OUT=W+'out/';os.makedirs(OUT,exist_ok=True)
for o in C['cast'].objects:
    if o.type=='MESH' and o.data.shape_keys:
        for k in list(o.data.shape_keys.key_blocks)[1:]:
            if k.name not in KEEP:o.shape_key_remove(k)
def sel(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
def gl(n,**k):bpy.ops.export_scene.gltf(filepath=OUT+n,export_format='GLB',use_selection=True,**k)
for key in ('host','guest','p1','p2'):
    r=bpy.data.objects[key+'_root'];a=bpy.data.objects[key];ob=[r,a]+[o for o in C['cast'].objects if o.type=='MESH' and o.name.startswith(key+'_')]
    sel(ob);gl(key+'.glb',export_animations=True,export_frame_range=True,export_force_sampling=True,export_morph=True,export_morph_normal=True,export_image_format='JPEG',export_jpeg_quality=92,export_animation_mode='ACTIVE_ACTIONS')
sel(list(C['set'].objects));gl('set.glb',export_apply=True,export_materials='NONE',export_animations=False,export_texcoords=False)
cam={}
from bpy_extras.object_utils import world_to_camera_view as w2c
S.render.resolution_x,S.render.resolution_y=1920,1080
for n in CAMS:
    o=bpy.data.objects['cam_'+n];bpy.context.view_layer.update()
    cam[n]=dict(m=[list(r) for r in o.matrix_world],fov=math.degrees(2*math.atan(36/o.data.lens/2*9/16)))
lights=[dict(type=l.data.type,p=list(l.location),m=[list(r) for r in l.matrix_world],e=l.data.energy,c=list(l.data.color)) for l in C['lights'].objects]
json.dump(dict(cams=cam,lights=lights),open(OUT+'scene.json','w'))
