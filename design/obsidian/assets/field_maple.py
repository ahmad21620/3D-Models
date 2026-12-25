"""One street-grown Acer campestre. Blender 4.5, metric. See README for the bake."""
import bpy
import json
import math
import random
from mathutils import Vector
from pathlib import Path

here=Path(__file__).resolve().parent
repo=here.parents[2]
work=repo/'evidence/realism/05'
target=repo/'public/models/obsidian/field-maple.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
rng=random.Random(236671)
R=rng.uniform
V=Vector
sin,cos,pi=math.sin,math.cos,math.pi
up=V((0,0,1))
height=10.307273213337732
def radial(a):
    return V((cos(a),sin(a),0))

class Batch:
    def __init__(self):
        self.p=[]
        self.faces=[]
        self.uv=[]
        self.bend=[]
        self.colors=[]
        self.seam={}
    def add(self,p,u,v,bend=0,color=(1,1,1)):
        self.p.append(tuple(p))
        self.uv.append((u,v))
        self.bend.append(bend)
        self.colors.append((*color,1))
        return len(self.p)-1
    def obj(self,name,mat):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.p,[],self.faces)
        mesh.materials.append(mat)
        mesh.update()
        assert not mesh.validate(), name
        uv=mesh.uv_layers.new(name='Surface')
        for f in mesh.polygons:
            f.use_smooth=True
            for k in f.loop_indices:
                idx=mesh.loops[k].vertex_index
                u,v=self.uv[idx]
                uv.data[k].uv=(u+self.seam.get((f.index,idx),0),v)
        cols=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
        cols.data.foreach_set('color',[v for c in self.colors for v in c])
        if max(self.bend):
            mesh.attributes.new('_BEND','FLOAT','POINT').data.foreach_set('value',self.bend)
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj

wood,sprays,blades=Batch(),Batch(),Batch()
def unit(v):
    assert v.length>.000001
    return v.normalized()
def sample(a,b,c,d,t):
    return b+((c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)*.5
def interpolate(points,radii,steps):
    out=[]
    for i in range(len(points)-1):
        a,b,c,d=points[max(0,i-1)],points[i],points[i+1],points[min(i+2,len(points)-1)]
        for j in range(steps):
            t=j/steps
            out.append((sample(a,b,c,d,t),radii[i]*(1-t)+radii[i+1]*t))
    return out+[(points[-1],radii[-1])]

# Parallel transport keeps the texture running along each branch. Wrap
# cylindrical UVs on the same vertices so shading normals cross the seam.
stats=dict(tubes=0,shoots=0,blades=0,collars=0,roots=0,leafWidths=[],forkAngles=[],attachments=[])
def tube(points,radii,n=6,steps=1,trunk=False,root=False):
    data=interpolate(points,radii,steps)
    stats['tubes']+=1
    phase=R(0,2*pi)
    length=0
    prev=None
    loops=2 if trunk else 1
    uvScale=min(1.,max(.14,radii[0]*2*pi))
    offset=R(.02,.84)
    for j,(p,r) in enumerate(data):
        if j: length+=(p-data[j-1][0]).length
        t=unit(data[min(j+1,len(data)-1)][0]-data[max(0,j-1)][0])
        a=unit(t.orthogonal() if prev is None else prev-t*t.dot(prev))
        b=t.cross(a)
        prev=a
        ring=[]
        for i in range(n):
            angle=2*pi*i/n
            k=angle+length*.11
            shape=.053*sin(5*k+phase)+.045*cos(3*k+phase)+.022*sin(9*k-.5*phase)
            if trunk:
                crown=.18*math.exp(-2.2*length)+.021
                shape+=crown*(cos(7*k+.8*sin(angle))+.54*cos(4*k-1.6))
                shape+=.018*sin(19*k+1.9*length)+.009*cos(29*angle+.3*length)
            v=p+(a*cos(angle)+b*sin(angle))*r*(1+shape)
            if root or trunk:
                v.z=max(0,v.z)
            # Darken crevices at the soil line, ease into warm young wood.
            light=.58+.42*min(1,v.z*1.65) if root or trunk else .97
            light*=1+.55*shape
            young=max(0,1-r/.085)
            col=(light*(.6+.04*young),light*(.57-.042*young),light*(.53-.052*young))
            ring.append(wood.add(v,offset+loops*i/n,length/uvScale+offset,0,col))
        if j:
            for i in range(n):
                e=(i+1)%n
                if e==0:
                    for idx in (last[e],ring[e]):wood.seam[len(wood.faces),idx]=loops
                wood.faces.append((last[i],last[e],ring[e],ring[i]))
        last=ring
    wood.faces.append(tuple(last))
    return data

def collar(start,curve,r,host,steps=3):
    # The limb begins within the host. A raised asymmetric shoulder tapers
    # to the wood as it leaves the parent cylinder.
    stats['collars']+=1
    shoulder=start.lerp(curve[0],min(.57,host*1.15/(curve[0]-start).length))
    throat=shoulder.lerp(curve[0],.28)
    idx=len(wood.p)
    n=24 if r>.09 else 14
    branch=tube([start,shoulder,throat]+curve,
        [r*1.44,r*1.19,r*.95,r*.86,r*.67,r*.36,r*.115],n,steps)
    junctions.append((idx,len(wood.p)))
    return branch

def attach(data,f):
    # Attach to the actual sampled parent axis, not a smoothed chord.
    i=round((len(data)-1)*f)
    p,r=data[i]
    stats['attachments'].append((p,r))
    return p,r

p=[V(x) for x in [(0,0,0),(-.012,0,.15),(-.04,-.015,.32),(-.075,-.026,.68),
 (-.13,-.048,1.15),(-.195,-.04,1.63),(-.285,-.011,2.1),(-.37,.075,2.48),
 (-.48,.126,2.84),(-.63,.163,3.32),(-.815,.172,3.85),(-.865,.14,4.22),
 (-1.005,.074,4.67),(-1.155,.145,5.25),(-1.32,.37,5.79),(-1.24,.28,6.91),
 (-1.72,.05,7.99),(-1.89,.38,9.12)]]
radii=[.449,.382,.324,.282,.261,.248,.232,.231,.22,.209,.198,.176,.153,.143,.124,.091,.052,.016]
spine=tube(p,radii,38,3,trunk=True)
spine_faces=len(wood.faces)
junctions=[]
for i in range(7):
    a=2*pi*i/7+R(-.27,.27)
    reach=R(.6,.9)
    d=radial(a)
    leg=[p[3]+d*.14,d*.225+up*.36,d*.36+up*.17,
            radial(a+.09)*reach*.78+up*.065,radial(a+.24)*reach]
    tube(leg,[.08,.121,.113,.065,.009],12,3,root=True)
    stats['roots']+=1

# Small pruned limbs with rolled, darkened cut edges.
def wound(point,normal,r):
    a=unit(normal.cross(up))
    b=normal.cross(a)
    n=21
    for layer,(s,h,c) in enumerate([(1.32,-.33,.75),(1.04,.05,.97),(.81,.125,.84),(.68,.02,.56),(.52,0,.7),(.07,.01,.87)]):
        ring=[]
        for j in range(n):
            angle=2*pi*j/n
            x,y=cos(angle),sin(angle)
            v=(a*x+b*y*1.18)*r*s*(1+.067*sin(3*angle)+.052*cos(5*angle))
            ring.append(wood.add(point+v+normal*h*r,.32+.1*x*s,.4+.132*y*s,0,(c*.54,c*.43,c*.325)))
        if layer:
            for j in range(n):
                k=(j+1)%n
                wood.faces.append((prev[j],prev[k],ring[k],ring[j]))
        prev=ring
    wood.faces.append(tuple(prev))
for j,a,r in [(6,1.9,.053),(8,2.78,.082),(10,-1.23,.051)]:
    d=radial(a)
    cut=p[j]+d*(radii[j]+r*.82)+up*r*.44
    tube([p[j],p[j].lerp(cut,.69),cut],[r*1.45,r*1.31,r*.91],15,2)
    wound(cut,unit(d+up*.33),r)

# A spray is a shallow folded surface. Its polygon follows the baked shoot,
# and the texture origin at (0.50, 0.02) is fixed on the supporting twig.
def shoot(base,v,length,gain):
    d=unit(v)
    e=unit(d.orthogonal())
    spin=R(0,2*pi)
    w=e*cos(spin)+d.cross(e)*sin(spin)
    n=unit(w.cross(d))
    tile=rng.randrange(4)
    phase=base.z*.8+base.y*2.7
    last=None
    tint=(gain*R(.91,1.05),gain*R(.95,1.06),gain*R(.88,1.12))
    for f,width,lift in [(0,.07,0),(.18,.37,0.),(.42,.49,.076),(.75,.49,.089),(1,.29,.018)]:
        row=[]
        for s in (-1,0,1):
            # Curl the two halves away from the stem. Avoid flat sheets
            # when the shoots are viewed at a grazing angle from below.
            curl=s*s*width*min(f*3,1)*(.285+.16*sin(phase+f*3+s))
            p=base+length*(d*(f-.02)+w*width*s+n*(lift-curl))
            color=tuple(min(1,c*(.69+.38*f)) for c in tint)
            row.append(sprays.add(p,(tile%2+.5+width*s)*.5,(tile//2+f)*.5,max(0,(f-.18)/.82),color))
        if last:
            for j in (0,1):sprays.faces.append((last[j],last[j+1],row[j+1],row[j]))
        last=row
    stats['shoots']+=1

# Small, five-lobed blades on outer shoots have real geometry. The midrib
# curves out of plane and opposite leaves leave the same paired node.
shape=[(-.16,-.032),(-.28,.031),(-.34,.16),(-.2,.23),(-.44,.36),(-.49,.53),(-.42,.65),
       (-.29,.625),(-.16,.495),(-.188,.745),(-.103,.93),(0,1)]
outline=shape+[(-x,y) for x,y in reversed(shape[:-1])]
def blade(base,d,w,L):
    n=unit(w.cross(d))
    gain=R(.69,1)
    color=(R(.096,.23)*gain,R(.18,.34)*gain,R(.025,.069)*gain)
    mid=blades.add(base+d*L*.34+n*.003,.5,.34,.06,color)
    edge=[blades.add(base,.5,0,0,color)]
    for x,y in outline:
        col=tuple(c*(.94+.16*y+.12*x) for c in color)
        point=base+L*(d*y+w*x+n*(.075*y-.21*abs(x)-.112*y*y))
        edge.append(blades.add(point,x+.5,y,.04+max(0,y)*.21,col))
    # Fan about the vein inside the ring of rounded lobes.
    for i,k in enumerate(edge):
        blades.faces.append((mid,edge[i-1],k))
    stats['blades']+=1
    stats['leafWidths'].append(L*.98)

def leader(p,d):
    side=unit(d.cross(up))
    hook=p+d*.43+up*.028
    q=hook+d*.318+up*.09+side*R(-.075,.075)
    stem=tube([p,hook,q],[.007,.004,.0015],5,2)
    for i in range(4):
        origin,r=attach(stem,(i+1)/4)
        a=i*pi*.5+R(-.22,.22)
        direction=side*cos(a)+d.cross(side)*sin(a)
        for k in (-1,1):
            axis=unit(d*R(.22,.88)+direction*k+up*.23)
            pivot=origin+axis*R(.023,.042)
            tube([origin,pivot],[.0014,.00076],3)
            blade(pivot,axis,unit(axis.cross(up)),R(.054,.095))

# Choose the least crowded of several potential directions. Reserve
# deliberate sky windows between the lower limbs, and grow into free space.
occupied=[]
def clear_tip(origin,angle,high):
    choices=[]
    for i in range(6):
        a=angle+R(-.44,.44)
        tip=origin+radial(a)*R(.55,1.14)+up*R(.25,.91)
        if high:tip.z-=.16
        distance=min([(tip-other).length for other in occupied] or [1.4])
        score=min(distance,1.35)-.35*max(0,tip.x-1.42)-.62*max(0,tip.z-9.28)
        choices.append((score,tip))
    best=max(choices,key=lambda p:p[0])[1]
    occupied.append(best)
    return best

def fan(p,v,area,angle):
    top=p.z>8.5
    count=3 if area>.68 else 2
    for i in range(count):
        a=angle+i*2.39+R(-.39,.39)
        end=p+radial(a)*R(.19,.62)+unit(v)*.23+up*R(-.14,.42)
        joint=p.lerp(end,.53)+up*R(-.14,.06)
        tube([p,joint,end],[.014,.009,.004],5)
        # Avoid dense radial rosettes at the ends. Leave air above the curb.
        for j in range(1+int(i==0 or (area>.91 and i==1))):
            axis=unit(end-joint)+radial(a+j*2.4)*R(.61,1.03)+up*R(-.52,.47)
            shoot(end if j!=1 else joint,axis,R(.76,.994),min(1,.74+.21*area+.018*(p.z-6)))
        if i==0 and (area>.91 or top and area>.74):
            leader(end,unit(end-joint))

# Fork heights, bearings and scaffold lengths are design choices for the site.
# Lower branches seek the street. The rising leader forks more steeply.
limbs=[(9,198,3.8,1.85,.126),(10,32,2.4,1.77,.111),(11,118,3.25,2.24,.104),
       (12,280,3.28,1.71,.105),(13,234,3.24,2.68,.092),(13,69,2.9,1.8,.079),
       (14,158,3.16,2.16,.086),(14,337,2.67,1.7,.076),(15,305,2.12,1.49,.061),
       (15,101,2.53,1.76,.054),(16,202,1.73,1.16,.043),(16,5,1.84,.88,.04)]
for i,(idx,bearing,reach,rise,r) in enumerate(limbs):
    angle=math.radians(bearing)
    base=p[idx]
    d=radial(angle)
    across=radial(angle+pi*.5)
    pt=base+d*reach+up*rise
    bend=R(-.41,.4)
    a=base.lerp(pt,.23)+across*bend*.67+up*R(.04,.31)
    b=base.lerp(pt,.51)+across*bend+up*R(-.29,.14)
    c=base.lerp(pt,.77)+across*R(-.28,.28)+up*R(-.32,.08)
    branch=collar(base,[a,b,c,pt],r,radii[idx])
    stats['forkAngles'].append(round(math.degrees((a-base).angle(p[idx+1]-base)),1))
    for j in range(6):
        start,pr=attach(branch,[.39,.51,.63,.74,.87,1.][j])
        outward=angle+(-1 if j%2 else 1)*R(.57,1.35)
        v=radial(outward)*R(.55,1.23)+up*R(.45,1.46)
        if i>7:v.z*=.53
        elbow=start+v*.49+across*R(-.16,.18)+up*R(-.09,.12)
        end=start+v
        radius=min(.052,pr*.72)
        fork=tube([start,start.lerp(elbow,.18),elbow,end],[radius*1.35,radius,radius*.61,.008],7,2)
        for k in range(3):
            joint,jr=attach(fork,(4+k)/6)
            heading=outward+(-1 if k==1 else 1)*R(.36,1.12)
            tip=clear_tip(joint,heading,i>7)
            hook=joint.lerp(tip,.48)+up*R(-.15,.095)+across*R(-.14,.14)
            tube([joint,hook,tip],[max(.009,.73*jr),.0085,.005],5)
            area=min(1.,.51+.105*math.hypot(tip.x+1.4,tip.y)+.035*(tip.z-6.))
            fan(tip,tip-hook,area,heading)
fan(p[-1],up,1,1.4)
# A rounded crown loses height at the perimeter and rises over the
# central leader. Use the same function on every vertex on both sides
# of a joint, including the first baked part of each leafy shoot.
def profile(x,y,z):
    t=min(1.,max(0.,(z-3.1)/5.7))
    d=math.hypot(x+1.6,y)
    return x,y,z+t*t*(3-2*t)*(.66-.065*d*d+.2*sin(y+.5*x))
for mesh in (wood,sprays,blades):
    mesh.p=[profile(*v) for v in mesh.p]
scale=height/max(z for mesh in (wood,sprays,blades) for x,y,z in mesh.p)
for mesh in (wood,sprays,blades):
    mesh.p=[(x,y,z*scale) for x,y,z in mesh.p]
stats['scaleY']=scale
stats['attachments']=len(stats['attachments'])
stats['leafWidthRange']=min(stats['leafWidths']),max(stats.pop('leafWidths'))
stats['lowestFoliage']=min(z for mesh in (sprays,blades) for x,y,z in mesh.p)
stats['triangles']={k:sum(len(f)-2 for f in mesh.faces) for k,mesh in [('wood',wood),('shoots',sprays),('leaves',blades)]}
stats['bounds']=[[op(p[j] for m in (wood,sprays,blades) for p in m.p) for j in range(3)] for op in (min,max)]
assert stats['lowestFoliage']>2.8
print(stats,flush=True)
(work/'specimen.json').write_text(json.dumps(stats,indent=2))

def finish(name,texture=None):
    bark=name=='maple-bark'
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.use_backface_culling=bark
    t=m.node_tree
    b=t.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value=.67
    if not texture:
        return m
    def image(file,linear=True):
        img=t.nodes.new('ShaderNodeTexImage')
        img.image=bpy.data.images.load(str(work/file))
        if linear:img.image.colorspace_settings.name='Non-Color'
        img.image.pack()
        return img
    img=image('bark-color.jpg' if bark else 'crown-cut.png',False)
    t.links.new(img.outputs['Color'],b.inputs['Base Color'])
    normal=t.nodes.new('ShaderNodeNormalMap')
    normal.inputs['Strength'].default_value=.84 if bark else .59
    t.links.new(image(texture+'-normal.jpg').outputs['Color'],normal.inputs['Color'])
    t.links.new(normal.outputs['Normal'],b.inputs['Normal'])
    sep=t.nodes.new('ShaderNodeSeparateColor')
    t.links.new(image(texture+'-surface.png').outputs['Color'],sep.inputs['Color'])
    t.links.new(sep.outputs['Green'],b.inputs['Roughness'])
    t.links.new(sep.outputs['Blue'],b.inputs['Metallic'])
    if not bark:
        m.surface_render_method='DITHERED'
        threshold=t.nodes.new('ShaderNodeMath')
        threshold.operation='GREATER_THAN'
        threshold.inputs[1].default_value=.42
        t.links.new(img.outputs['Alpha'],threshold.inputs[0])
        t.links.new(threshold.outputs[0],b.inputs['Alpha'])
        m['transmissionChannel']='metallicRoughnessTexture.r'
    return m

trunk=wood.obj('Field maple | leader, buttresses and forks',finish('maple-bark','bark'))
# Transfer the parent surface frame to the shoulder of every major limb.
# Interpolate across the actual trunk triangles, unwrap the cylindrical
# seam locally, then transition to branch grain as the collar leaves it.
def dress_collars(obj):
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform
    mesh=obj.data
    layer=mesh.uv_layers.active.data
    colors=mesh.color_attributes['Tint'].data
    normals=[v.normal.copy() for v in mesh.vertices]
    faces=[]
    mapping=[]
    for tri in mesh.loop_triangles:
        if tri.polygon_index>=spine_faces:continue
        faces.append(tuple(tri.vertices))
        mapping.append(tuple(layer[j].uv.copy() for j in tri.loops))
    body=BVHTree.FromPolygons(wood.p,faces,all_triangles=True)
    # Store separate UVs so the two bark patterns can fade without
    # stretching either image across a front-facing fork.
    parents={}
    blend=[0.]*len(wood.p)
    for start,stop in junctions:
        points={}
        for i in range(start,stop):
            q=mesh.vertices[i].co
            p,normal,j,dist=body.find_nearest(q)
            if (q-p).dot(normal)<0:dist=0
            if dist>.29:continue
            a,b,c=faces[j]
            def point_on_frame(vec):
                return barycentric_transform(p,mesh.vertices[a].co,mesh.vertices[b].co,mesh.vertices[c].co,*vec)
            t=min(1.,max(0.,(dist-.027)/.218))
            t=t*t*(3-2*t)
            outward=point_on_frame([normals[v] for v in (a,b,c)]).normalized()
            normals[i]=outward.lerp(normals[i],t).normalized()
            color=point_on_frame([V(colors[v].color[:3]) for v in (a,b,c)])
            colors[i].color=(*color.lerp(V(colors[i].color[:3]),t),1)
            u,v,_=point_on_frame([V((*x,0.)) for x in mapping[j]])
            points[i]=(u,v,t)
        for i,(u,v,t) in points.items():
            parents[i]=(u,v)
            blend[i]=1-t
    host=mesh.uv_layers.new(name='TrunkProjection',do_init=False)
    for face in mesh.polygons:
        if not any(i in parents for i in face.vertices):continue
        origin=next(parents[i] for i in face.vertices if i in parents)
        for k in face.loop_indices:
            u,v=parents.get(mesh.loops[k].vertex_index,origin)
            host.data[k].uv=(u+round(origin[0]-u),v)
    mesh.attributes.new('_COLLAR','FLOAT','POINT').data.foreach_set('value',blend)
    mesh.normals_split_custom_set_from_vertices(normals)
    mesh.update()
dress_collars(trunk)
trunk['collisionRadius']=.21/.51
trunk['siteID']='east-verge-03'
shoots=sprays.obj('Field maple | opposite shoots',finish('maple-shoot','crown'))
leaves=blades.obj('Field maple | outer blades',finish('maple-leaf'))

def light_volume():
    # Optical depth along +/- X, Y, Z in glTF coordinates. Integrate over
    # the actual folds, then blur the density rather than the visibility.
    # This leaves broad gaps open and softens only local self-occlusion.
    import numpy as np
    step=.195
    def grid(points):
        xyz=np.asarray(points)
        return (xyz[:,[0,2,1]]*[1,1,-1]+[10,1,9])/step
    pcs=grid(sprays.p)
    a,b,c,d=pcs[np.asarray(sprays.faces)].transpose(1,0,2)
    area=.5*np.linalg.norm(np.cross(c-a,d-b),axis=1)
    # Approximately 40% cutout fill and half the solid surface area on
    # average when a randomly tilted shoot is seen along an axis.
    field=np.zeros((100,70,100))
    for corner in [a,b,c,d]:
        np.add.at(field,tuple(np.rint(corner).astype(int).T),.25*.40*.5*area)
    for axis in range(3):
        for k in range(4):
            field=.5*field+.25*(np.roll(field,-1,axis)+np.roll(field,1,axis))
    def path(axis,sign):
        density=field if sign==-1 else np.flip(field,axis)
        depth=density.cumsum(axis)-.5*density
        return np.exp(-(depth if sign==-1 else np.flip(depth,axis)))
    layers=np.stack([path(ax,sign) for sign in [1,-1] for ax in range(3)],axis=3)
    def bake(batch,mesh):
        coords=grid(batch.p)
        lo=np.floor(coords).astype(int)
        frac=coords-lo
        assert np.all(lo>=0) and np.all(lo+1<field.shape)
        sample=np.zeros((len(lo),6))
        for delta in np.ndindex(2,2,2):
            weight=np.where(delta,frac,1-frac).prod(axis=1)
            sample+=layers[tuple((lo+delta).T)]*weight[:,None]
        print('Canopy openness',mesh.name,np.percentile(sample,[1,50,99]),flush=True)
        for i,name in enumerate(['_LIGHTPOS','_LIGHTNEG']):
            attr=mesh.attributes.new(name,'FLOAT_VECTOR','POINT')
            attr.data.foreach_set('vector',sample[:,3*i:3*i+3].astype('f').ravel())
    return bake

exposure=light_volume()
exposure(sprays,shoots.data)
exposure(blades,leaves.data)

bpy.ops.wm.save_as_mainfile(filepath=str(work/'field-maple.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_extras=True,
   export_normals=True,export_texcoords=True,export_materials='EXPORT',export_image_format='AUTO',
   export_vertex_color='ACTIVE',export_attributes=True)
print('Exported field maple',target.stat().st_size,flush=True)
