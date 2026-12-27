import * as T from 'three'
import {partition} from './enclosure'
import {cores} from './spatial'
import {plans,rise} from './plans'
import {flightGeometry} from './stairs'

// Prime early Z with one instanced draw inside the solid wall cores.
// No cut planes through glazing, transoms, doors or open shared spaces.
// A small inset keeps the real shaded skin closer even at shallow angles.
export function depthShell(level){
 const boxes=[],walls=[]
 const insert=(x,y,z,w,h,d,yaw=0)=>{
   const m=new T.Matrix4().makeRotationY(yaw)
   m.scale(new T.Vector3(w-.02,h-.02,d-.02)).setPosition(x,y,z)
   boxes.push(m)
 }
 const box=(_,x,y,z,w,h,d,yaw=0)=>{
   // Only prime full-height solids. The distant facade proxy also
   // contains 2.85 m mullions that do not coincide with the glass
   // butt joints of the detailed walkable room.
   if(h<3.23||Math.min(w,d)<.03)return
   insert(x,y,z,w,h,d,yaw)
   if(h>=3.24&&y-h/2<=0&&y+h/2>=3.24){
     const u=w>d?w*.5-.012:0,v=w>d?0:d*.5-.012
     const dx=u*Math.cos(yaw)+v*Math.sin(yaw),dz=v*Math.cos(yaw)-u*Math.sin(yaw)
     walls.push([x-dx,z-dz,x+dx,z+dz])
   }
 }
 for(const q of plans[level])partition({box},q,3.24,false,false,true)
 for(const x of cores){
   const below=(rise[level-1]??rise[level])-rise[level]
   const top=(rise[level+1]??rise[level])-rise[level]+3.25
   const middle=(below+top)*.5
   box(null,x,middle,8.105,5.02,top-below,.29)
   for(const sign of [-1,1])box(null,x+sign*2.39,middle,13.1325,.24,top-below,9.765)
   // Include the solids of both visible flights in the same early depth
   // draw. Keep the 2D portal test independent of treads and thin nosings.
   for(const base of [level-1,level]){
     if(base<0||base>=rise.length-1)continue
     const offset=rise[base]-rise[level]
     flightGeometry((_,u,y,z,w,h,d)=>{
       if(h>.08&&d>.08)insert(x+u,y+offset,z,w,h,d)
     },(rise[base+1]-rise[base])*.5)
   }
 }
 const mat=new T.MeshBasicMaterial({colorWrite:false,toneMapped:false})
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,boxes.length)
 mesh.name='solid-wall-depth'
 boxes.forEach((m,i)=>mesh.setMatrixAt(i,m))
 mesh.userData.walls=walls
 mesh.renderOrder=-9999
 return mesh
}

// The same wall, casework and ceiling boxes can overlap several times at
// the foot of a stair. Share their immutable geometry and instance buffers
// with an early depth draw. Polygon offset leaves the real skin in front.
// The other floors have cheaper materials and stay outside this group.
export function finishDepth(root,depth){
 const group=new T.Group(),entries=[]
 const material=new T.MeshBasicMaterial({colorWrite:false,polygonOffset:true,polygonOffsetUnits:2})
 group.renderOrder=-2
 root.updateMatrixWorld(true)
 root.traverse(o=>{
   if(!o.isInstancedMesh||(o.geometry.type!=='BoxGeometry'&&!(o.userData.casework&&o.geometry.type==='RoundedBoxGeometry'))||!o.geometry.attributes.finishIndex||
      !o.material.isMeshStandardMaterial||o.material.transparent||!o.material.colorWrite||!o.count)return
   const proxy=new T.InstancedMesh(o.geometry,material,0)
   proxy.instanceMatrix=o.instanceMatrix
   proxy.count=o.count
   proxy.matrix.copy(o.matrixWorld)
   proxy.matrixAutoUpdate=false
   if(!o.boundingSphere)o.computeBoundingSphere()
   proxy.boundingSphere=o.boundingSphere
   entries.push({proxy,source:o})
   group.add(proxy)
 })
 depth.add(group)
 return inside=>{
   group.visible=inside
   if(!inside)return
   for(const {proxy,source} of entries){
     let p=source
     while(p&&p.visible)p=p.parent
     proxy.visible=!p
     proxy.instanceMatrix=source.instanceMatrix
     proxy.count=source.count
   }
 }
}
