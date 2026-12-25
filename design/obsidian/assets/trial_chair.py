"""Generate the original Obsidian swivel chair in Blender 4.5, in metres.

From repository root: blender --background --factory-startup --python-exit-code 1
--python design/obsidian/assets/trial_chair.py

Placement proxy (inventory.chair): 590 mm X by 610 mm depth. Local origin is
the centre of the floor rectangle, front -Y, up Z. glTF exports front +Z, up Y.
The footprint is fixed, including the casters. Preserve the editable individual
parts in the local working copy. Batch by material only for the shipped GLB.
"""
from pathlib import Path
from math import sin, cos, pi, copysign, tau
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
BLEND = ROOT / 'evidence/realism/04/task-chair.blend'
GLB = ROOT / 'public/models/obsidian/task-chair.glb'
for output in (BLEND, GLB):
    output.parent.mkdir(exist_ok=True, parents=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def material(name, color, roughness, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    pbr = m.node_tree.nodes.get('Principled BSDF')
    pbr.inputs['Base Color'].default_value = (*color, 1)
    pbr.inputs['Roughness'].default_value = roughness
    pbr.inputs['Metallic'].default_value = metallic
    m.diffuse_color = (*color, 1)
    return m


fabric = material('fabric', (1, 1, 1), .87)
polymer = material('polymer', (.018, .021, .023), .38)
graphite = material('graphite', (.055, .061, .067), .57, .15)
satin = material('satin', (.38, .36, .31), .32, .78)
parts = {m: [] for m in (fabric, polymer, graphite, satin)}


def loft(name, mat, rings):
    """Stitch equal-count rings. Wrap the seam in UV space only."""
    n = len(rings[0])
    vertices = [v for ring in rings for v in ring]
    faces, uvs = [], []
    for j in range(len(rings)-1):
        a, b = j/(len(rings)-1), (j+1)/(len(rings)-1)
        for i in range(n):
            u, v = i/n, (i+1)/n
            p, q = j*n+i, j*n+(i+1)%n
            faces.append((p, q, q+n, p+n))
            uvs.append(((u, a), (v, a), (v, b), (u, b)))
    for start in (0, len(vertices)-n):
        faces.append(tuple(range(start, start+n)))
        uvs.append([(.5+.49*cos(tau*i/n), .5+.49*sin(tau*i/n)) for i in range(n)])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name='Surface')
    for face, coords in zip(mesh.polygons, uvs):
        face.use_smooth = len(face.vertices) == 4
        for loop, xy in zip(face.loop_indices, coords):
            uv.data[loop].uv = xy
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    parts[mat].append(obj)


def section(n, power):
    for i in range(n):
        a = tau*i/n
        yield tuple(copysign(abs(t)**power, t) for t in (cos(a), sin(a)))


def tube(name, mat, origin, axis, profile, n=12):
    """Profile values are (distance on axis, radius)."""
    d = Vector(axis).normalized()
    x = d.cross(Vector((0, 0, 1))) if abs(d.z) < .99 else Vector((1, 0, 0))
    x.normalize()
    y = d.cross(x)
    loft(name, mat, [[Vector(origin)+t*d+r*(u*x+v*y) for u, v in section(n, 1)]
                     for t, r in profile])


def rail(name, mat, profile, cross, n=8, power=.46):
    # The cross section travels with each bend, including swept frame stays.
    rings = []
    for i, (center, width, thickness) in enumerate(profile):
        prev = Vector(profile[max(0, i-1)][0])
        nxt = Vector(profile[min(len(profile)-1, i+1)][0])
        tangent = (nxt-prev).normalized()
        y = tangent.cross(Vector(cross)).normalized()
        x = y.cross(tangent)
        rings.append([Vector(center)+u*width*x+v*thickness*y for u, v in section(n, power)])
    loft(name, mat, rings)


# The upholstered seat has a low rounded leading edge, high side bolsters
# and a subtle pelvic recess that fades out towards the knees.
def pan(name, mat, rows, bolster):
    rings = []
    for y, z, width, height in rows:
        rings.append([(u*width, y, z+height*v+bolster*u*u*(.55+.45*v))
                      for u, v in section(24, .58)])
    loft(name, mat, rings)


pan('Waterfall cushion', fabric, [
    (-.247,.456,.172,.003),(-.242,.458,.207,.016),
    (-.226,.466,.229,.029),(-.196,.476,.24,.039),
    (-.125,.481,.243,.043),(-.038,.477,.244,.041),
    (.053,.472,.241,.039),(.134,.474,.232,.041),
    (.178,.480,.213,.037),(.196,.482,.186,.025),
    (.203,.482,.160,.006)], .024)
pan('Sculpted seat pan', polymer, [
    (-.233,.443,.179,.006),(-.214,.437,.222,.014),
    (-.154,.427,.239,.022),(.02,.419,.234,.024),
    (.156,.438,.223,.022),(.188,.454,.19,.012)], .017)


def back(name, mat, rows):
    # Transverse wrap follows the rib cage while the lumbar curve bows forward.
    rings = []
    for z, y, width, depth in rows:
        rings.append([(u*width, y+v*depth-.048*u*u, z) for u, v in section(24,.56)])
    loft(name, mat, rings)


back('Contoured back shell', polymer, [
    (.531,.245,.136,.004),(.544,.248,.18,.011),(.577,.24,.206,.014),
    (.659,.216,.216,.014),(.721,.219,.213,.014),
    (.838,.254,.222,.016),(.939,.278,.235,.014),
    (.978,.286,.224,.013),(.996,.289,.199,.011),(1.001,.29,.17,.004)])
back('Lumbar upholstery', fabric, [
    (.54,.22,.134,.005),(.553,.219,.177,.019),(.586,.201,.194,.028),
    (.657,.178,.204,.031),(.717,.185,.201,.028),
    (.82,.22,.21,.028),(.927,.247,.221,.024),
    (.965,.256,.216,.022),(.984,.261,.191,.016),(.989,.268,.16,.005)])

up = (0,0,1)
tube('Lift shroud', polymer, (0,0,0), up,
     [(.083,.032),(.089,.043),(.141,.043),(.152,.038),(.245,.035),(.253,.031)], 20)
tube('Lift piston', satin, (0,0,0), up, [(.245,.024),(.372,.024)], 16)
tube('Piston seal', graphite, (0,0,0), up, [(.246,.037),(.257,.037),(.261,.031)], 16)
rail('Tilt control housing', polymer, [
    ((0,-.116,.387),.058,.012),((0,-.084,.384),.081,.032),
    ((0,.079,.384),.094,.04),((0,.121,.389),.076,.023)], (1,0,0), 12)
tube('Seat tension adjuster', graphite, (0,-.078,0), up,
     [(.31,.032),(.316,.041),(.341,.042),(.35,.03),(.378,.026)])
rail('Height lever', satin, [((.053,-.017,.371),.009,.008),
    ((.127,-.046,.36),.009,.006),((.185,-.053,.355),.009,.006)], up)
rail('Lever paddle', polymer, [((.161,-.05,.357),.018,.011),
    ((.212,-.06,.36),.033,.013),((.224,-.06,.361),.024,.008)], (0,1,0))

for s, side in ((-1,'Left'),(1,'Right')):
    rail(side+' flex back stay', polymer, [
        ((s*.05,.075,.384),.032,.023),((s*.062,.195,.38),.033,.021),
        ((s*.07,.246,.422),.028,.018),((s*.074,.265,.492),.025,.016),
        ((s*.088,.264,.549),.024,.018),((s*.12,.231,.64),.023,.018),
        ((s*.146,.218,.681),.023,.014)], (1,0,0))
    tube(side+' stay pivot', satin, (s*.119,.232,.638), (0,1,0),
         [(0,.012),(.019,.012),(.021,.009)])
    rail(side+' arm bracket', polymer, [
        ((s*.073,.072,.399),.042,.016),((s*.2,.072,.391),.041,.017),
        ((s*.238,.072,.4),.036,.016),((s*.257,.072,.435),.031,.016),
        ((s*.257,.061,.551),.029,.015)],(0,1,0))
    rail(side+' telescoping arm', graphite, [
        ((s*.257,.061,.535),.022,.011),((s*.257,.048,.612),.023,.011),
        ((s*.257,.009,.637),.032,.012),((s*.257,-.051,.647),.022,.009)], (1,0,0))
    rail(side+' arm pad support', polymer, [
        ((s*.257,-.149,.65),.019,.005),((s*.257,-.107,.645),.031,.011),
        ((s*.257,.079,.646),.031,.011),((s*.257,.103,.656),.022,.005)],(1,0,0))
    rail(side+' padded armrest', graphite, [
        ((s*.257,-.165,.666),.019,.006),((s*.257,-.152,.666),.032,.014),
        ((s*.257,-.104,.666),.036,.018),((s*.257,.058,.667),.035,.018),
        ((s*.257,.108,.673),.029,.014),((s*.257,.116,.673),.016,.005)], (1,0,0),12,.62)
    tube(side+' adjustment key', satin, (s*.263,.053,.529), (s,0,0),
         [(.006,.009),(.012,.009)], 8)

# Each twin caster has its own steel pin, fork, paired treads and inset hubs.
# The axle is horizontal. The 12-sided tread samples both vertical extrema.
for i in range(5):
    a = tau*i/5
    radial = Vector((sin(a),cos(a),0))
    axle = Vector((cos(a),-sin(a),0))
    def point(r,z):
        return radial*r+Vector((0,0,z))
    label = f'Caster {i+1} '
    rail(label+'swept spoke', polymer, [
        (point(.023,.126),.034,.022),(point(.066,.125),.029,.019),
        (point(.173,.109),.023,.014),(point(.235,.096),.021,.014),
        (point(.249,.092),.016,.011)], axle)
    tube(label+'pivot', satin, point(.232,0), up, [(.063,.011),(.097,.011)],8)
    rail(label+'fork', polymer, [
        (point(.232,.078),.016,.011),(point(.231,.061),.018,.016),
        (point(.245,.035),.009,.014)],axle)
    for s, suffix in ((-1,'A'),(1,'B')):
        origin = point(.245,.035)
        tube(label+'tread '+suffix, graphite, origin, axle*s,
             [(.005,.031),(.008,.035),(.021,.035),(.024,.031)])
        tube(label+'hub '+suffix, polymer, origin, axle*s,
             [(.023,.022),(.025,.022),(.026,.015)])

scene['asset'] = 'Obsidian swivel chair'
scene['proxy_m'] = [.59,.61]
scene['forward'] = '-Y'
bpy.context.view_layer.update()
for obj in scene.objects:
    for vert in obj.data.vertices:
        x,y,z = vert.co
        assert abs(x)<=.295001 and abs(y)<=.305001 and z>=-.000001, (obj.name,x,y,z)
    if 'tread' in obj.name:
        assert abs(min(v.co.z for v in obj.data.vertices))<1e-6
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)

# The saved source keeps named parts. Export four meshes without modifiers,
# animation or scene dependencies, ready for one instanced draw per material.
for mat, pieces in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = pieces[0]
    for part in pieces:
        part.select_set(True)
    bpy.ops.object.join()
    pieces[0].name='Chair '+mat.name
    pieces[0].data.name='Chair '+mat.name
triangles=sum(len(f.vertices)-2 for obj in scene.objects for f in obj.data.polygons)
assert triangles<8000, triangles
bpy.ops.export_scene.gltf(
    filepath=str(GLB), export_format='GLB', export_yup=True, export_materials='EXPORT',
    export_normals=True, export_texcoords=True, export_animations=False,
    export_cameras=False, export_lights=False, export_extras=False)
print(f'Chair: {triangles} triangles, {GLB.stat().st_size} bytes')
assert GLB.stat().st_size<450000
