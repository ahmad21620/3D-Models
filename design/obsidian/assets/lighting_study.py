"""Paired Cycles studies of contact and daylight. Keep the WebGL optics.
The envelope is deliberately matte, without the WebGL finish shaders.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Matrix, Vector

root=Path(__file__).resolve().parents[3]
folder=root/sys.argv[sys.argv.index('--')+1]
basis=Matrix.Rotation(math.pi/2,4,'X')

def material(rgb,glow=False):
    m=bpy.data.materials.new('Sample')
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    if glow:
        shader.inputs['Emission Color'].default_value=(*rgb,1)
        shader.inputs['Emission Strength'].default_value=2.2
    return m

def block(x,y,z,w,h,d,rgb):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
    obj=bpy.context.object
    obj.scale=(w,d,h)
    obj.data.materials.append(material(rgb))

# Blender 4.5 combines all primitives of a GLB on import. Exclude only
# custom WebGL wind and irradiance attributes with different vector widths.
def import_path(key):
    source=root/'public/models/obsidian'/(key+'.glb')
    if key!='field-maple':
        return source
    import struct
    raw=source.read_bytes()
    length=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+length])
    for mesh in doc['meshes']:
        for primitive in mesh['primitives']:
            a=primitive['attributes']
            primitive['attributes']={k:v for k,v in a.items() if not k.startswith('_')}
    text=json.dumps(doc,separators=(',',':')).encode()
    text+=b' '*(-len(text)%4)
    data=raw[20+length:]
    dest=folder/'maple-study.glb'
    dest.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(text)+len(data),len(text),b'JSON')+text+data)
    return dest

def asset(key,mat,color=None):
    bpy.ops.import_scene.gltf(filepath=str(import_path(key)))
    objects=list(bpy.context.selected_objects)
    transform=basis @ Matrix([mat[4*i:4*i+4] for i in range(4)]).transposed() @ basis.inverted()
    for obj in objects:
        if not obj.parent:
            obj.matrix_world=transform @ obj.matrix_world
        if color and obj.type=='MESH':
            for j,m in enumerate(obj.data.materials):
                if m.name.startswith('fabric'):
                    obj.data.materials[j]=material(color)

for key in ['day-conference','day-street','sunset-conference','sunset-street']:
    if '--resume' in sys.argv and (folder/(key+'-cycles.png')).is_file():continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    p=json.loads((folder/(key+'.json')).read_text())
    state=p['state']
    for name,g in p['groups'].items():
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(g['points'],[],g['faces'])
        obj=bpy.data.objects.new(name,mesh)
        s.collection.objects.link(obj)
        obj.matrix_world=basis
        mesh.materials.append(material(g['color'],name.endswith('light')))
    if 'maple' in p:
        asset('field-maple',p['maple'])
        block(0,-.055,0,108,.11,76,(.15,.22,.07))
    else:
        for c in p['chairs']:asset('task-chair',c['matrix'],c['color'])
        q=p['room']
        block(q['x'],3.32,q['z'],q['w'],.12,q['d'],(.83,.79,.69))
        block(q['x'],.19,0,q['w'],.38,.19,(.08,.06,.05))
        block(q['x'],2.4,0,q['w'],.056,.15,(.024,.028,.028))
        block(q['x'],3.14,0,q['w'],.26,.19,(.04,.05,.05))
        bays=math.ceil(q['w']/1.55)
        for i in range(bays+1):
            block(q['x']+q['w']*(i/bays-.5),1.69,0,.072,2.63,.204,(.024,.028,.028))
        bpy.ops.object.light_add(type='AREA',location=(q['x'],-q['z'],2.92))
        lamp=bpy.context.object
        lamp.data.energy=28
        lamp.data.color=(1,.72,.44)
        lamp.data.shape='DISK'
        lamp.data.size=1.1
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    s.camera=cam
    cam.matrix_world=basis @ Matrix.Translation(p['eye']) @ Matrix.Rotation(state['yaw'],4,'Y') @ Matrix.Rotation(state['pitch'],4,'X')
    cam.data.sensor_fit='VERTICAL'
    cam.data.sensor_height=24
    cam.data.lens=12/math.tan(math.radians(state['fov']/2))
    cam.data.clip_start=.05355 if 'maple' in p else .105
    s.world=bpy.data.worlds.new('Sky')
    s.world.use_nodes=True
    bg=s.world.node_tree.nodes.get('Background')
    day=state['preset']==1
    bg.inputs['Color'].default_value=(.78,.85,1,1) if day else (.66,.74,1,1)
    bg.inputs['Strength'].default_value=(1.12 if day else .72)*1.55/math.pi
    bpy.ops.object.light_add(type='SUN')
    sun=bpy.context.object
    sun.data.energy=(1.12 if day else .72)*3.25
    sun.data.color=(1,.86,.7) if day else (1,.47,.18)
    sun.data.angle=.0093
    x,y,z=state['sun']
    sun.rotation_euler=Vector((-x,z,-y)).to_track_quat('-Z','Y').to_euler()
    s.render.engine='CYCLES'
    s.cycles.device='CPU'
    s.cycles.samples=6
    s.cycles.max_bounces=4
    s.cycles.transparent_max_bounces=18
    s.cycles.use_denoising=True
    s.view_settings.view_transform='Khronos PBR Neutral'
    s.view_settings.exposure=math.log2(p['exposure'])
    s.render.resolution_percentage=100
    s.render.resolution_x,s.render.resolution_y=state['buffer']
    s.render.image_settings.file_format='PNG'
    s.render.filepath=str(folder/(key+'-cycles.png'))
    print(key,p['eye'],p['exposure'],flush=True)
    bpy.ops.render.render(write_still=True)
