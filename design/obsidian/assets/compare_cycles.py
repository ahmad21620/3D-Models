"""Render the two native, metre-scale trials in Cycles for comparison.
Run tests/realism-models.mjs --cameras first. Camera coordinates are relative
to the asset pivot, with +Y up, the same basis as the web renderer.
"""
import bpy
import math
import json
import sys
from pathlib import Path
from mathutils import Matrix

root=Path(__file__).resolve().parents[3]
output=root/sys.argv[sys.argv.index('--')+1]
cameras=json.loads((output/'cameras.json').read_text(encoding="utf-8"))
for key,p in cameras.items():
    if '--chairs' in sys.argv and p['model']!='task-chair':continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(root/'public/models/obsidian'/(p['model']+'.glb')))
    b=Matrix.Rotation(math.pi/2,4,'X')
    def linear(rgb):
        srgb=[int(rgb[j:j+2],16)/255 for j in (0,2,4)]
        return [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in srgb]
    for obj in s.objects:
        if obj.type!='MESH': continue
        obj.rotation_mode='XYZ'
        obj.rotation_euler.z=p['turn']
        for m in obj.data.materials:
            if m.name=='fabric':
                shader=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
                shader.inputs['Base Color'].default_value=(*linear(p['tint']),1)
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    s.camera=cam
    cam.matrix_world=b @ Matrix.Translation(p['eye']) @ Matrix.Rotation(p['yaw'],4,'Y') @ Matrix.Rotation(p['pitch'],4,'X')
    cam.data.sensor_fit='VERTICAL'
    cam.data.sensor_height=24
    cam.data.lens=12/math.tan(math.radians(p['fov']/2))
    cam.data.clip_start=.025
    s.world=bpy.data.worlds.new('Studio sky')
    s.world.use_nodes=True
    bg=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs['Color'].default_value=(1,1,1,1)
    bg.inputs['Strength'].default_value=p['fill']/math.pi
    bpy.ops.object.light_add(type='SUN')
    sun=bpy.context.object
    sun.data.energy=p['intensity']
    sun.data.angle=.0093
    x,y,z=p['sun']
    from mathutils import Vector
    sun.rotation_euler=Vector((-x,z,-y)).to_track_quat('-Z','Y').to_euler()
    s.render.engine='CYCLES'
    s.cycles.device='CPU'
    s.cycles.samples=8
    s.cycles.max_bounces=3
    s.cycles.transparent_max_bounces=18
    s.cycles.use_denoising=True
    s.render.film_transparent=True
    s.view_settings.view_transform='Standard'
    s.render.resolution_percentage=100
    s.render.resolution_x,s.render.resolution_y=p['size']
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGBA'
    s.render.filepath=str(output/(key+'-cycles.png'))
    print(key,p,flush=True)
    bpy.ops.render.render(write_still=True)
