from pathlib import Path
import bpy,math
root=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Crimson-Motion.blend'))
scene=bpy.context.scene
rig=bpy.data.objects['Krul_Rig']
assert len(rig.pose.bones)>=218
assert len(rig.animation_data.nla_tracks[0].strips)==53
assert len(scene.timeline_markers)==53
def pose(label,offset):
    marker=scene.timeline_markers[label]
    scene.frame_set(marker.frame+offset)
    assert all(math.isfinite(x) for b in rig.pose.bones for x in b.head)
    return rig.pose.bones['Hand.R'].head.copy()
idle=pose('Спокойная поза',8)
assert max(rig.pose.bones[x].scale.x for x in ['Noctis','Folio','Console','Throne','Locket'])<.0005
wave=pose('Приветствие',37)
assert wave.z-idle.z>.42
mouth=0
for t in range(10,45,3):
    pose('Речь',t)
    mouth=max(mouth,bpy.data.objects['LipSync'].data.shape_keys.key_blocks['AA'].value)
assert mouth>.18
for name,prop in [('Сердечко','Locket'),('Чтение','Folio'),('Летучая мышь','Noctis'),('Печатает','Console'),('Чаепитие','Teacup'),('Котёнок','Mallow'),('С зонтом','Parasol'),('Букет роз','Bouquet'),('Бабочки','Faerie0'),('За геймпадом','Gamepad'),('Письмо','Letter'),('На полумесяце','Throne')]:
    pose(name,73)
    b=rig.pose.bones[prop]
    assert .53<b.head.z<1.6 and b.scale.y>.91,(name,b.scale,b.head)
    print('PROP',name,round(b.head.z,3),round(b.scale.y,3))
assert bpy.data.objects['Peplum'].data.shape_keys.key_blocks['Seated'].value>.93
assert len([o for o in bpy.data.objects if o.type=='MESH'])>=137
assert len([i for i in bpy.data.images if i.packed_file])>=33
print('VERIFIED',len(scene.timeline_markers),'markers',scene.frame_end,'frames',len(bpy.data.actions),'animation actions')
print('Wrist delta',(wave-idle).length,'mouth',mouth)
print('COMPLETE')
