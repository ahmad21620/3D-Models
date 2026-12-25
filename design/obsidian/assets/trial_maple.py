"""Generate the original field maple trial. Run the card generator first.
World metres. Browser (x, y, z) maps to Blender (x, -z, y).
"""
import bpy
import math
import random
from mathutils import Vector
from pathlib import Path

root=Path(__file__).resolve().parents[3]
work=root/'evidence/realism/04'
target=root/'public/models/obsidian'
target.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(236671)
R=rng.uniform
V=Vector
sin,cos,pi=math.sin,math.cos,math.pi
up=V((0,0,1))
height=10.307273213337732
def radial(a):
    return V((cos(a),sin(a),0))

def surface(name,filename,both=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.use_backface_culling=not both
    tree=m.node_tree
    b=tree.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value=.79 if not both else .66
    img=tree.nodes.new('ShaderNodeTexImage')
    img.image=bpy.data.images.load(str(work/filename))
    img.image.pack()
    tree.links.new(img.outputs['Color'],b.inputs['Base Color'])
    if both:
        m.surface_render_method='DITHERED'
        threshold=tree.nodes.new('ShaderNodeMath')
        threshold.operation='GREATER_THAN'
        threshold.inputs[1].default_value=.42
        tree.links.new(img.outputs['Alpha'],threshold.inputs[0])
        tree.links.new(threshold.outputs[0],b.inputs['Alpha'])
    return m

class Batch:
    def __init__(self):
        self.p=[]
        self.faces=[]
        self.uv=[]
    def add(self,p,u,v):
        self.p.append(tuple(p))
        self.uv.append((u,v))
        return len(self.p)-1
    def obj(self,name,mat):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.p,[],self.faces)
        uv=mesh.uv_layers.new(name='Surface')
        for k,loop in enumerate(mesh.loops):
            uv.data[k].uv=self.uv[loop.vertex_index]
        mesh.materials.append(mat)
        for f in mesh.polygons:
            f.use_smooth=True
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj

wood=Batch()
leaves=Batch()
def tube(points,radii,n=7):
    phase=R(0,2*pi)
    length=0
    prev=None
    for j,(p,r) in enumerate(zip(points,radii)):
        if j: length+=(p-points[j-1]).length
        t=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
        a=(t.orthogonal() if prev is None else prev-t*t.dot(prev)).normalized()
        b=t.cross(a)
        prev=a
        ring=[]
        for i in range(n+1):
            angle=2*pi*i/n
            shaped=r*(1+.064*sin(5*angle+phase+.22*length)+.037*cos(3*angle+phase))
            v=p+(a*cos(angle)+b*sin(angle))*shaped
            v.z=max(0,v.z)
            ring.append(wood.add(v,2*pi*radii[0]*i/n,length))
        if j:
            for i in range(n):
                wood.faces.append((last[i],last[i+1],ring[i+1],ring[i]))
        last=ring
    wood.faces.append(tuple(last[:-1]))

def card(base,direction,size):
    # Three pitched strips trim transparent corners and lift the centre vein.
    axis=direction.normalized()
    e=axis.orthogonal().normalized()
    a=R(0,2*pi)
    w=e*cos(a)+axis.cross(e)*sin(a)
    normal=axis.cross(w)
    tile=rng.randrange(4)
    start=(tile%2)*.5
    bottom=(tile//2)*.5
    last=None
    for y,width,arch in [(.02,.155,0),(.32,.43,.09),(.67,.486,.11),(.996,.28,.01)]:
        row=[]
        for side in (-1,1):
            dx=side*width
            v=base+size*(axis*(y-.025)+w*dx+normal*arch)
            row.append(leaves.add(v,start+(.5+dx)*.5,bottom+y*.5))
        if last:leaves.faces.append((last[0],last[1],row[1],row[0]))
        last=row

def crown(base,axis,size):
    f=axis.normalized()
    for j in range(4):
        v=f+radial(j*2.39+base.x*2)*R(.5,1.35)+up*R(-.44,.36)
        card(base-f*.064,v,size*R(.75,1.26))

# Trunk cambium follows the dominant fork. Buttress flutes meet grade.
p=[V(x) for x in [(0,0,0),(-.012,0,.19),(-.084,-.026,.68),(-.21,-.064,1.62),
 (-.42,.09,2.44),(-.71,.155,3.54),(-1.07,.08,4.6),(-1.37,.37,5.79),
 (-1.24,.28,6.91),(-1.72,.05,7.99),(-1.89,.38,9.12)]]
tube(p,[.405,.356,.282,.251,.232,.203,.171,.128,.093,.058,.021],14)
for i in range(7):
    a=2*pi*i/7+R(-.3,.3)
    tube([p[2]+radial(a)*.161,radial(a)*.25+up*.225,radial(a)*.45+up*.062,
          radial(a+.24)*R(.65,.94)], [.082,.142,.096,.018],7)

# Scaffolds, branchlets and uncorrelated terminals. The long scaffold grows
# over the street. Keep windows on the house side free of the branch tips.
for i in range(12):
    idx=5+i//3
    base=p[idx].lerp(p[idx+1],(i%3)*.286)
    angle=pi+i*2.398+R(-.3,.3)
    d=radial(angle)
    across=radial(angle+pi*.5)
    reach=(4.12-.13*i)*R(.72,1.19)
    if d.x>0:reach*=.67
    dz=R(1.34,2.15) if i<8 else R(.66,1.56)
    tip=base+d*reach+up*dz
    elbow=base.lerp(tip,.39)+across*R(-.36,.41)+up*R(-.12,.28)
    mid=elbow.lerp(tip,.53)+up*R(-.35,.17)
    r=.12-.0057*i
    tube([base,base.lerp(elbow,.15),elbow,mid,tip],[r*1.16,r*.92,r*.76,r*.45,.017],9)
    for j in range(5):
        a,b=(elbow,mid) if j<2 else (mid,tip)
        branch=a.lerp(b,([.04,.5,.13,.61,1])[j])
        outward=radial(angle+(-1 if j%2 else 1)*R(.59,1.64))
        f=outward*R(.54,1.31)+up*R(.22,1.29)
        bud=branch+f
        hook=branch.lerp(bud,.49)+across*R(-.22,.19)+up*R(-.11,.16)
        tube([branch,hook,bud],[r*.45,r*.26,.012],6)
        for k in range(3):
            origin=hook.lerp(bud,k*.5)
            v=radial(R(-pi,pi))*R(.26,.65)+up*R(.02,.64)
            end=origin+v
            tube([origin,end],[.016,.005],4)
            crown(end,v,R(.88,1.38))

crown(p[-1],up,1.16)
# Keep the measured top at the original seeded tree height.
factor=height/max(v[2] for v in leaves.p)
for mesh in (wood,leaves):
    mesh.p=[(x,y,z*factor) for x,y,z in mesh.p]
stem=wood.obj('Acer campestre | scaffold',surface('maple-bark','maple-bark.png'))
canopy=leaves.obj('Acer campestre | sprays',surface('maple-shoot','maple-spray.png',True))
stem['collisionRadius']=.21/.51
stem['siteID']='east-verge-03'
bpy.ops.wm.save_as_mainfile(filepath=str(work/'field-maple.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(target/'field-maple.glb'),export_format='GLB',export_yup=True,export_extras=True,
   export_normals=True,export_texcoords=True,export_materials='EXPORT',export_image_format='AUTO')
print('Maple',height,'metres',sum(len(f)-2 for f in wood.faces+leaves.faces),'triangles')
