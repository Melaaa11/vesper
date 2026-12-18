"""Bind the baked clips to editable Blender actions and place them on a review timeline."""
import json, struct, bpy, math
from pathlib import Path
import numpy as np
from mathutils import Quaternion, Vector
from functools import lru_cache

root=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Crimson.blend'))
bpy.context.preferences.filepaths.save_version=0
rig=bpy.data.objects['Krul_Rig']
scene=bpy.context.scene
scene.render.fps=24
data=(root.parent/'Vesper'/'Assets'/'Crimson.glb').read_bytes()
length,=struct.unpack_from('<I',data,12)
doc=json.loads(data[20:20+length])
bin_offset=28+length
nodes=doc['nodes']
parents={kid:i for i,n in enumerate(nodes) for kid in n.get('children',[])}
def quat(a):return Quaternion((a[3],a[0],a[1],a[2])).normalized()
def local(i):return quat(nodes[i].get('rotation',(0,0,0,1)))
@lru_cache(maxsize=None)
def world(i):
    if i not in parents:return local(i)
    return world(parents[i])@local(i)
toBlender=Quaternion((1,0,0),math.pi/2)
def values(i):
    a=doc['accessors'][i]
    b=doc['bufferViews'][a['bufferView']]
    width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    start=bin_offset+b.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(data,dtype='<f4',count=a['count']*width,offset=start).reshape(-1,width)
def key(action,path,idx,frames,vals,group):
    curve=action.fcurves.new(data_path=path,index=idx,action_group=group)
    curve.keyframe_points.add(len(frames))
    curve.keyframe_points.foreach_set('co',np.column_stack([frames,vals]).astype(np.float32).ravel())
    for k in curve.keyframe_points:k.interpolation='LINEAR'
    curve.update()

start=1
names={'idle':'Спокойная поза','wave':'Приветствие','turn':'Оборот','wink':'Подмигивание',
       'dance':'Танец','bow':'Поклон','talk':'Речь','listen':'Слушает','heart':'Сердечко',
       'hair':'Поправляет волосы','giggle':'Смеётся','ponder':'Задумалась','bat':'Летучая мышь','book':'Чтение',
       'keys':'Печатает','stretch':'Потягивается','walk':'Прогулка','sit':'На полумесяце','surprise':'Удивление',
       'pout':'Недовольна','yawn':'Зевает','royal':'Королева','curtsy':'Реверанс'}
props={'Locket':'heart','Folio':'book','Noctis':'bat','Console':'keys','Throne':'sit'}
names.update({'focus':'Посмотри на меня','rap':'Рэп','melancholy':'Меланхолия','bloom':'Букет роз','butterfly':'Бабочки','peace':'Знак победы','paws':'Лапки','peek':'Прятки','hurry':'Позвать','phonk':'Фонк','folk':'Хоровод'})
names.update({"tea":"Чаепитие","arcade":"За геймпадом","parasol":"С зонтом","kitten":"Котёнок","letter":"Письмо","clock":"Карманные часы","applause":"Аплодисменты","salute":"Отдаёт честь","shy":"Смущение","sleep":"Дремлет","electro":"Шафл · электро","rock":"Рок","hiphop":"Хип-хоп","idol":"Поп","waltz":"Вальс","swing":"Свинг · джаз","lofi":"Лоу-фай","latin":"Латина","breaks":"Драм-н-бейс"})
props.update({"Bouquet":"bloom","Faerie0":"butterfly","Faerie1":"butterfly","Faerie2":"butterfly","Teacup":"tea","Saucer":"tea","Mallow":"kitten","Gamepad":"arcade","Parasol":"parasol","Letter":"letter","Pocket":"clock"})
for bone in props:
    rig.pose.bones[bone].scale=(.00001,)*3
tracks={}
checks=[]
for index,clip in enumerate(doc['animations']):
    actions={}
    label=names[clip['name']]
    scene.timeline_markers.new(label,frame=start)
    for channel in clip['channels']:
        sampler=clip['samplers'][channel['sampler']]
        frames=values(sampler['input'])[:,0]*24+1
        duration=int(round(frames[-1]-1))
        samples=values(sampler['output']).reshape(len(frames),-1)
        node_id=channel['target']['node']
        node=nodes[node_id]
        name=node['name']
        path=channel['target']['path']
        owner=rig if path!='weights' else bpy.data.objects[name].data.shape_keys
        if owner not in actions:
            actions[owner]=bpy.data.actions.new(f'{index+1:02} · {label} · '+('Armature' if owner==rig else name))
        action=actions[owner]
        if path=='weights':
            morph_names=doc['meshes'][node['mesh']]['extras']['targetNames']
            for n,morph in enumerate(morph_names):
                key(action,owner.key_blocks[morph].path_from_id('value'),0,frames,samples[:,n],name)
        else:
            bone=rig.pose.bones[name]
            bone.rotation_mode='QUATERNION'
            rest=rig.data.bones[name].matrix_local.to_quaternion()
            correction=rest.inverted()@toBlender@world(node_id)
            inverse=local(node_id).inverted()
            if path=='rotation':
                rot=[correction@inverse@quat(sample)@correction.inverted() for sample in samples]
                for n in range(4):key(action,bone.path_from_id('rotation_quaternion'),n,frames,[q[n] for q in rot],name)
            elif path=='translation':
                pos=[correction@inverse@(Vector(sample)-Vector(node.get('translation',(0,0,0)))) for sample in samples]
                for n in range(3):key(action,bone.path_from_id('location'),n,frames,[p[n] for p in pos],name)
            elif path=='scale':
                for n in range(3):key(action,bone.path_from_id('scale'),n,frames,samples[:,n],name)
    # Explicitly stow every prop not used by this action. Blender NLA resets
    # untouched channels to their neutral values when switching strips.
    for name,active in props.items():
        if clip['name']==active or (clip['name']=='sleep' and name=='Throne'):continue
        for n in range(3):key(actions[rig],rig.pose.bones[name].path_from_id('scale'),n,[1,duration+1],[.00001,.00001],name)
    for owner,action in actions.items():
        if owner not in tracks:
            owner.animation_data_create()
            tracks[owner]=owner.animation_data.nla_tracks.new()
            tracks[owner].name='Vesper • Движения'
        strip=tracks[owner].strips.new(label,start,action)
        strip.extrapolation='NOTHING'
        strip.blend_type='REPLACE'
        strip.name=label
    checks.append((clip['name'],start+int(duration*.46)))
    start+=duration+1

scene.frame_start=1
scene.frame_end=start-1
for action,frame in checks:
    scene.frame_set(frame)
    wrist=rig.pose.bones['Hand.R'].head
    print('POSE',action,frame,[round(v,3) for v in wrist])
    if action=='wave':assert wrist.z>1.25
    for prop,visible in props.items():
        v=rig.pose.bones[prop].scale.x
        assert (v>(.18 if prop.startswith('Faerie') else .9) if action==visible or (action=='sleep' and prop=='Throne') else v<.0005),(prop,action,v)
    if action=='talk':assert bpy.data.objects['LipSync'].data.shape_keys.key_blocks['AA'].value>.013
scene.frame_set(checks[1][1])
if 'Cape' in bpy.data.collections:
    col=bpy.data.collections['Cape']
    col.hide_viewport=False
    col.hide_render=False
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Crimson-Motion.blend'),compress=True)
print('COMPLETE',len(checks),'clips',len(rig.pose.bones),'bones',len(bpy.data.actions),'actions')

