import * as T from 'three'
import {plantCells} from './sprays'
import {swayWood} from './foliage'

// Share one ring at each bend. Transport the reference axis along the
// branch instead of resetting the bark angle and taper at each joint.
export function stemGeometry(paths){
 const pos=[],uv=[],color=[],tri=[],seams=[]
 const tangent=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),radial=new T.Vector3()
 for(const {points,radii,sides} of paths){
   const base=points[0],phase=base.x*2.7+base.z*3.4
   const wraps=Math.max(1,Math.round(radii[0]*2*Math.PI/.61))
   let arc=0
   for(let j=0;j<points.length;j++){
     const p=points[j],prev=points[j-1],next=points[j+1]
     tangent.subVectors(next||p,p).normalize()
     if(prev){
       tangent.add(radial.subVectors(p,prev).normalize()).normalize()
       arc+=prev.distanceTo(p)
     }else if(Math.abs(tangent.x)>.8)u.set(0,0,1)
     else u.set(1,0,0)
     v.crossVectors(tangent,u).normalize()
     u.crossVectors(v,tangent).normalize()
     const start=pos.length/3
     // Close thin ends on the attachment point. A full ring here
     // wastes vertices and leaves a visible hole below the leaf fan.
     if(!next&&radii[j]<=.008){
       pos.push(p.x,p.y,p.z)
       uv.push(.5*wraps+phase%1,arc/.51+Math.sin(phase))
       color.push(.88,.88,.88)
       for(let i=start-sides-1;i<start-1;i++)tri.push(i,i+1,start)
       continue
     }
     seams.push(start,start+sides)
     const flare=Math.max(0,1-arc/(radii[0]*2.75))
     for(let i=0;i<=sides;i++){
       const a=i%sides*2*Math.PI/sides
       const ripple=Math.sin(3*a+phase+arc*.72)
       const scale=1+.031*ripple+.05*Math.sin(2*a-phase)+.16*flare*flare*ripple
       radial.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
       const r=radii[j]*scale
       pos.push(p.x+r*radial.x,p.y+r*radial.y,p.z+r*radial.z)
       uv.push(i/sides*wraps+phase%1,arc/.51+Math.sin(phase))
       const shade=.91-(radii[0]>.13?.24:.08)*flare+.043*ripple+.07*radial.y
       color.push(shade,shade+.025*flare,shade-.038*flare)
       if(!j||!i)continue
       const b=start+i,a0=b-sides-1
       tri.push(a0-1,a0,b-1,b-1,a0,b)
     }
   }
 }
 const g=new T.BufferGeometry()
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,size))
 g.setIndex(tri)
 g.computeVertexNormals()
 // Duplicate only the UV boundary. Light must not reveal that seam.
 const n=g.attributes.normal
 for(let i=0;i<seams.length;i+=2){
   const a=seams[i],b=seams[i+1]
   u.fromBufferAttribute(n,a).add(v.fromBufferAttribute(n,b)).normalize()
   n.setXYZ(a,u.x,u.y,u.z)
   n.setXYZ(b,u.x,u.y,u.z)
 }
 // These channels have bounded range. Keep positions and the long
 // continuous bark UVs in full precision, including near the camera.
 const normal=new T.Int16BufferAttribute(n.count*3,3,true)
 const shade=new T.Uint8BufferAttribute(n.count*3,3,true)
 const c=g.attributes.color
 for(let i=0;i<n.count;i++){
   normal.setXYZ(i,n.getX(i),n.getY(i),n.getZ(i))
   shade.setXYZ(i,Math.min(1,c.getX(i)),Math.min(1,c.getY(i)),Math.min(1,c.getZ(i)))
 }
 g.setAttribute('normal',normal)
 g.setAttribute('color',shade)
 g.computeBoundingSphere()
 g.boundingSphere.radius+=.78
 return g
}

export function stems(root,env,material){
 const paths=[]
 function sweep(points,radii,sides=8){paths.push({points,radii,sides})}
 function finish(){
   const group=new T.Group()
   material.vertexColors=true
   swayWood(material,env)
   for(const cell of plantCells(paths,({points:[p]})=>[p.x,p.z])){
     const mesh=new T.Mesh(stemGeometry(cell),material)
     mesh.userData.branchRuns=true
     mesh.castShadow=mesh.receiveShadow=mesh.userData.vegetation=true
     group.add(mesh)
   }
   root.add(group)
 }
 return {sweep,finish}
}
