import * as T from 'three'
import {partition} from './enclosure'
import {cores} from './spatial'
import {plans} from './plans'

// Prime early Z with one instanced draw inside the solid wall cores.
// No cut planes through glazing, transoms, doors or open shared spaces.
// A small inset keeps the real shaded skin closer even at shallow angles.
export function depthShell(level){
 const boxes=[],walls=[]
 const box=(_,x,y,z,w,h,d,yaw=0)=>{
   if(h<2.8||Math.min(w,d)<.03)return
   const m=new T.Matrix4().makeRotationY(yaw)
   m.scale(new T.Vector3(w-.02,h-.02,d-.02)).setPosition(x,y,z)
   boxes.push(m)
   if(h>=3.24&&y-h/2<=0&&y+h/2>=3.24){
     const u=w>d?w*.5-.012:0,v=w>d?0:d*.5-.012
     const dx=u*Math.cos(yaw)+v*Math.sin(yaw),dz=v*Math.cos(yaw)-u*Math.sin(yaw)
     walls.push([x-dx,z-dz,x+dx,z+dz])
   }
 }
 for(const q of plans[level])partition({box},q,3.24,false,false,true)
 for(const x of cores){
   box(null,x,1.62,8.105,5.02,3.24,.29)
   for(const sign of [-1,1])box(null,x+sign*2.39,1.62,13.1325,.24,3.24,9.765)
 }
 const mat=new T.MeshBasicMaterial({colorWrite:false,toneMapped:false})
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,boxes.length)
 mesh.name='solid-wall-depth'
 boxes.forEach((m,i)=>mesh.setMatrixAt(i,m))
 mesh.userData.walls=walls
 mesh.renderOrder=-9999
 return mesh
}
