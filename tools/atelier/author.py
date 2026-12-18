from pathlib import Path
import sys
import bpy
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
from sculpt import *
from portrait import face

bpy.ops.wm.read_factory_settings(use_empty=True)
joint('Master',None,(0,0,0),(0,10,0))
joint('Hips','Master',(0,84,0),(0,96,0))
joint('Spine','Hips',(0,96,0),(0,111,0))
joint('Chest','Spine',(0,111,0),(0,127,-1))
joint('Neck','Chest',(0,127,-1),(0,136,0))
joint('Head','Neck',(0,136,0),(0,156,0))

face()
for name in ['coiffure','couture','limbs','ornament','atelier_detail','finery','garniture','posy','theatre','leisure','garden','city']:
    if (root/(name+'.py')).exists():
        __import__(name).create()
rig=assemble()
bpy.context.scene.render.fps=30
bpy.context.scene.unit_settings.system='METRIC'
bpy.context.scene.view_settings.view_transform='Standard'
bpy.context.preferences.filepaths.save_version=0
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.type='SOLID'
        space.shading.color_type='VERTEX'
        space.shading.light='STUDIO'
        space.overlay.show_overlays=False
        space.region_3d.view_distance=2.58
        space.region_3d.view_location=(0,0,.837)
        space.region_3d.view_rotation=Euler((pi/2,0,0)).to_quaternion()
        space.region_3d.view_perspective='ORTHO'

def export(name,groups):
    for obj in bpy.context.scene.objects:
        obj.select_set(obj==rig or obj.get('section') in groups)
    bpy.ops.export_scene.gltf(filepath=str(root/(name+'.glb')),export_format='GLB',export_skins=True,use_selection=True,
    export_morph=True,export_morph_normal=False,export_all_vertex_colors=True,export_vertex_color='ACTIVE',
    export_extras=True,export_animations=False,export_yup=True,export_tangents=True,
    export_texcoords=True,export_normals=True)
def keep(obj):
    return obj.name.startswith(('TrailingRibbon','Signet','RingStone'))
classic=set(collections)-{'City'}
export('Crimson',classic)
export('Citywear',{'City'})
if '--full' in sys.argv:
    export('Street',set(collections)-{'Cape','Dress','Court','Boots','Brooches'})
for obj in bpy.context.scene.objects:obj.select_set(obj==rig)
textiles.for_blender()
rig['City']=0
rig.id_properties_ui('City').update(min=0,max=1,description='Костюм. 0 — платье, 1 — городская куртка')
for group in ('City','Dress','Cape','Boots','Court','Brooches'):
    for obj in collections[group].objects:
        if keep(obj):continue
        for key in ('hide_viewport','hide_render'):
            driver=obj.driver_add(key).driver
            driver.type='SCRIPTED'
            variable=driver.variables.new()
            variable.name='city'
            variable.type='SINGLE_PROP'
            variable.targets[0].id=rig
            variable.targets[0].data_path='["City"]'
            driver.expression='city < 0.5' if group=='City' else 'city > 0.5'
for mesh in collections['City'].objects:
    if not mesh.data.shape_keys:continue
    for target in list(mesh.data.shape_keys.key_blocks)[1:]:
        if not target.name.startswith('SleeveSlide'):continue
        side=target.name[-1]
        source=bpy.data.objects['Sleeve.'+side].data.shape_keys
        drv=target.driver_add('value').driver
        drv.type='AVERAGE'
        var=drv.variables.new()
        var.type='SINGLE_PROP'
        var.targets[0].id_type='KEY'
        var.targets[0].id=source
        var.targets[0].data_path=source.key_blocks[target.name].path_from_id('value')
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Crimson.blend'))
print('COMPLETE',len(bones),'joints',sum(len(p.coords) for p in parts.values()),'verts')

