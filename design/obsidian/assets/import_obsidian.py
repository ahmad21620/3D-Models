"""Create an editable metre-scale archive in Blender from the portable building."""
from collections import Counter
import json
from pathlib import Path
import sys
import bpy

path = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=True,
                          import_select_created_objects=False, loglevel=40)
objects = list(scene.objects)
roles = Counter(o.get('role', '') for o in objects)
floors = sorted((o for o in objects if o.get('role') == 'floor'),
                key=lambda o: o['index'])
heights = [round(o.matrix_world.translation.z, 3) for o in floors]
print(roles, heights, flush=True)
assert heights == [-3.6, 0, 4.5, 7.8, 11.55, 15.3, 19.05]
assert roles['area'] == 126 and roles['item'] == 1381 and roles['fixture'] == 253
assert roles['stair'] == 12

def collection(parent, name):
    col = bpy.data.collections.new(name)
    parent.children.link(col)
    return col

# Keeping object parenting preserves area origins and object-local pivots.
layers = {}
for root in floors:
    level = collection(scene.collection, root.name)
    layers[root] = {'floor': level}
    for key, label in [('fixed', 'Building fabric'), ('furnishings', 'Furnishings'), ('lighting', 'Lighting')]:
        layers[root][key] = collection(level, f"{root['index']} - {label}")

members, panes = [], []
for obj in objects:
    p, dest = obj, 'fixed'
    while p is not None and p not in layers:
        role = p.get('role')
        if role in ('furnishings', 'lighting'):
            dest = role
        if role == 'area' and p == obj:
            dest = 'floor'
        p = p.parent
    if p is None:
        assert obj.type == 'EMPTY', obj.name
        continue
    members.append((obj, p))
    if obj.type == 'MESH' and obj.active_material and obj.active_material.name == 'Curtain glass':
        panes.append(obj)
    target = layers[p]['floor' if obj == p else dest]
    target.objects.link(obj)
    for old in list(obj.users_collection):
        if old != target:
            old.objects.unlink(obj)
print('Imported panes', len(panes), flush=True)
assert len(panes) == 117
reception = bpy.data.objects['Reception glass']
assert reception.parent.name == 'Fixed 1-5'
assert reception.active_material.name == 'Reception glass'
for floor in floors:
    level = layers[floor]['floor']
    level.hide_viewport = True
    bpy.context.view_layer.update()
    assert all(o.visible_get() == (root != floor) for o, root in members if o.type == 'MESH')
    level.hide_viewport = False
    bpy.context.view_layer.update()

def detail(key):
    root = next(o for o in objects if o.get('key') == key)
    meshes = [o for o in root.children_recursive if o.type == 'MESH']
    return {'materials': sorted({m.name for o in meshes for m in o.data.materials}),
            'polygons': sum(len(o.data.polygons) for o in meshes)}

cafe, task = detail('1-0f4'), detail('3-1f2')
print(cafe, task)
assert {'brushed steel', 'walnut veneer'} <= set(cafe['materials'])
assert {'woven linen', 'brushed steel'} <= set(task['materials'])
assert min(cafe['polygons'], task['polygons']) > 150
for name in ['concrete', 'walnut veneer', 'brushed steel', 'woven linen']:
    mat = bpy.data.materials[name]
    images = [n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE']
    assert len(images) >= 3 and all(i.packed_file for i in images)
assert all(img.packed_file for img in bpy.data.images if img.source == 'FILE')
bpy.ops.wm.save_as_mainfile(filepath=str(path.with_suffix('.blend')))
summary = {'blender': bpy.app.version_string, 'roles': dict(roles), 'elevations': heights,
           'isolatedFloors': len(floors), 'panes': len(panes), 'cafeChair': cafe,
           'officeChair': task, 'materials': len(bpy.data.materials), 'images': len(bpy.data.images)}
path.with_name('blender.json').write_text(json.dumps(summary, indent=2))
