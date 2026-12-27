"""Bake 21 s of seated performance per avatar by layering Rocketbox mocap clips.
Lower body: a seated clip. Upper body: crossfades between seated idle and gesture clips. Output: local rotations."""
import os;W=os.environ['STUDIO_WORK'].rstrip('/')+'/'
import bpy,glob,numpy as np,json,sys
from mathutils import Matrix
R=W+'rocketbox/Assets/';FPS=30;N=630
def fbx(p):
    n=set(bpy.data.objects);bpy.ops.import_scene.fbx(filepath=p);return [o for o in bpy.data.objects if o not in n]
cache={}
def clip(name):
    """Armature-space rotation matrices (F,B,3,3) and pelvis location for a mocap clip."""
    if name in cache:return cache[name]
    objs=fbx(glob.glob(f'{R}Animations/*static/{name}.max.fbx')[0])
    arm=[o for o in objs if o.type=='ARMATURE'][0]
    a,b=arm.animation_data.action.frame_range;fs=range(int(a),int(b)+1)
    names=[x.name for x in arm.pose.bones]
    G=np.zeros((len(fs),len(names),3,3));P=np.zeros((len(fs),3))
    for i,f in enumerate(fs):
        bpy.context.scene.frame_set(f)
        W=arm.matrix_world
        for j,pb in enumerate(arm.pose.bones): G[i,j]=np.array((W@pb.matrix).to_3x3().normalized())
        P[i]=(W@arm.pose.bones[0].matrix).translation[:]
    parent=[names.index(x.parent.name) if x.parent else -1 for x in arm.pose.bones]
    # parent-relative rotations are independent of the avatar's proportions
    L=np.array([G[:,j] if parent[j]<0 else np.einsum('fji,fjk->fik',G[:,parent[j]],G[:,j]) for j in range(len(names))]).transpose(1,0,2,3)
    for o in objs:bpy.data.objects.remove(o,do_unlink=True)
    cache[name]=(names,L,P);print(name,len(fs),P[0],flush=True);return cache[name]
def q(m):  # batch matrix->quat
    from scipy.spatial.transform import Rotation as Ro
    s=m.shape;return Ro.from_matrix(m.reshape(-1,3,3)).as_quat().reshape(*s[:-2],4)
def smooth(t,a,b):
    x=np.clip((t-a)/(b-a),0,1);return x*x*(3-2*x)
UPPER=['Spine1','Spine2','Neck','Head','Clavicle','UpperArm','Forearm','Hand','Finger']
def perform(base,layers,base_start=30):
    """layers: (clip,start_s,end_s,clip_in_frames,weight)"""
    names,L,P=clip(base);t=np.arange(N)/FPS
    n=len(L)-1;ix=np.abs((np.arange(N)+base_start+n)%(2*n)-n) # ping-pong short loops
    out=q(L[ix]);pel=P[ix]
    for (c,a,b,inn,w) in layers:
        n2,L2,_=clip(c);idx=np.clip(inn+((t-a)*FPS).astype(int),0,len(L2)-1);Q2=q(L2)[idx]
        env=smooth(t,a,a+.45)*(1-smooth(t,b-.5,b))*w
        for j,nm in enumerate(names):
            if nm not in n2 or not any(u in nm for u in UPPER):continue
            y=Q2[:,n2.index(nm)];x=out[:,j];y=y*np.sign((x*y).sum(1,keepdims=True)+1e-9)
            o=x*(1-env[:,None])+y*env[:,None];out[:,j]=o/np.linalg.norm(o,axis=1,keepdims=True)
    return dict(names=names,quat=out,pelvis=pel)
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    P={
    'host':perform('m_sit_table_idle_neutral_01',[('m_claphands_01',.45,1.55,18,1),('m_gestic_talk_excited_01',1.6,6.5,70,.85),('m_gestic_talk_excited_01',10.7,12.9,560,.8),('m_cheer_05',12.9,15.4,22,.85),('m_gestic_talk_relaxed_01',16.3,20.6,165,.9)]),
    'guest':perform('f_sit_table_idle_neutral_01',[('f_gestic_talk_relaxed_01',6.2,11.0,45,.85),('f_cheer_05',12.9,14.5,24,.75),('f_gestic_talk_excited_01',14.1,17.0,48,.85)]),
    'p1':perform('m_sit_table_breathe_01',[('m_cheer_01',12.75,18.3,350,.95)]),
    'p2':perform('f_sit_table_breathe_01',[('f_cheer_01',12.85,18.2,40,.95)]),
    }
    np.save(W+'motion.npy',P,allow_pickle=True)
