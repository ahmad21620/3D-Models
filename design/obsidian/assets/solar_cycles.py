"""Cycles reference for the nine orthographic aperture tests. Coordinates in metres."""
import bpy, sys, os, json
from mathutils import Vector
from math import radians
root = os.path.abspath(sys.argv[sys.argv.index('--')+1])
cases = json.load(open(os.path.join(root, 'solar.json'), encoding='utf8'))
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 8
sc.cycles.use_denoising = False
sc.cycles.max_bounces = 3
sc.render.resolution_x = sc.render.resolution_y = 256
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format='PNG'
sc.view_settings.view_transform = 'Standard'
sc.world.use_nodes = True
sky = sc.world.node_tree.nodes.get('Background')
white = bpy.data.materials.new('diffuse shell')
white.use_nodes = True
white.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.42,.42,.42,1)
def block(x,y,z,w,h,d):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
    m=bpy.context.object
    m.scale=(w,d,h)
    m.data.materials.append(white)
    return m
for desc in cases:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    w,d=desc['w'],desc['d']
    for spec in desc['shell']:
        m=block(*spec)
        if spec[1]>0:m.visible_camera=False
    bpy.ops.object.camera_add(location=(0,0,6))
    sc.camera = bpy.context.object
    sc.camera.data.type='ORTHO'
    sc.camera.data.ortho_scale=max(w,d)
    x,y,z=desc['dir']
    bpy.ops.object.light_add(type='SUN')
    sun=bpy.context.object
    sun.rotation_euler=Vector((-x,z,-y)).to_track_quat('-Z','Y').to_euler()
    sun.data.angle=radians(.53)
    sun.data.color=desc['sun']
    sky.inputs[0].default_value=(*desc['sky'],1)
    sky.inputs[1].default_value=desc['diffuse']*.34
    sc.cycles.max_bounces=3
    for direct in (True,False):
        sun.data.energy=desc['power']*1.6 if direct else 0
        sc.render.filepath=os.path.join(root,desc['name']+'-cycles'+('' if direct else '-fill')+'.png')
        bpy.ops.render.render(write_still=True)
    # A separate noiseless pass isolates only the direct solar footprint.
    sc.cycles.max_bounces=0
    sky.inputs[1].default_value=0
    sun.data.energy=desc['power']*1.6
    sc.render.filepath=os.path.join(root,desc['name']+'-cycles-direct.png')
    bpy.ops.render.render(write_still=True)
