import * as T from 'three'
import {facades,glazing} from './enclosure'
import {covered} from './visibleRooms'

// A portal is rejected only when the viewer is within the wall height,
// and the entire segment lies behind solid cores. Preserve grazing views.
const portals=facades.map(edges=>edges.flatMap(({at,spans})=>spans
 .filter(s=>s.kind!=='solid')
 .map(({lo,hi,kind})=>{
   const [x,z]=at(lo),[u,v]=at(hi)
   const min=new T.Vector3(Math.min(x,u)-.15,kind==='entry'?0:glazing.sill,Math.min(z,v)-.15)
   const max=new T.Vector3(Math.max(x,u)+.15,glazing.head+.04,Math.max(z,v)+.15)
   return {bounds:new T.Box3(min,max),edge:[x,z,u,v]}
 })))

export function seeSite(i,eye,frustum,walls){
 if(eye.outside||eye.y<=.08||eye.y>=3.19)return true
 for(const {bounds,edge} of portals[i]){
   if(frustum.intersectsBox(bounds)&&!covered(walls,eye,...edge))return true
 }
 return false
}

// The Three bounding sphere of a long floor extends far past its walls.
// Test the actual storey box first. Never cull from the shadow pass.
export function storeyBounds(shell){
 for(const part of shell.children){
   const b=new T.Box3().setFromObject(part)
   part.userData.bounds=b
   part.userData.offset=b.min.y-part.position.y
   part.userData.height=b.max.y-b.min.y
 }
}
export function showShell(shell,frustum,sealed,shadow){
 for(const part of shell.children){
   const {bounds:b,offset,height}=part.userData
   b.min.y=offset+part.position.y
   b.max.y=b.min.y+height
   part.visible=shadow||((!sealed||part.position.y===0)&&frustum.intersectsBox(b))
 }
}
