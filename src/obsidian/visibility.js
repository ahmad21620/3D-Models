import * as T from 'three'
import {facades,glazing} from './enclosure'
import {covered} from './visibleRooms'

// A portal is rejected only when the viewer is within the wall height,
// and the entire segment lies behind solid cores. Preserve grazing views.
function segment(at,lo,hi,kind,edge){
 const [x,z]=at(lo),[u,v]=at(hi)
 const min=new T.Vector3(Math.min(x,u)-.15,kind==='entry'?0:glazing.sill,Math.min(z,v)-.15)
 const max=new T.Vector3(Math.max(x,u)+.15,glazing.head+.04,Math.max(z,v)+.15)
 return {bounds:new T.Box3(min,max),edge:[x,z,u,v],east:edge===1}
}
const portals=facades.map(edges=>edges.flatMap(({at,spans,edge})=>spans
 .filter(s=>s.kind!=='solid')
 .map(({lo,hi,kind})=>{
   const portal=segment(at,lo,hi,kind,edge)
   // A narrow line of sight to the end of a long window should not
   // force the entire street into the view. Keep the same safety margin
   // on every part and never impose a minimum visible area.
   const n=Math.ceil((hi-lo)/1.5)
   if(n>1)portal.slices=Array.from({length:n},(_,j)=>
     segment(at,lo+(hi-lo)*j/n,lo+(hi-lo)*(j+1)/n,kind))
   return portal
 })))

// Only the east edge of the two recessed floors can see the
// cantilever. Test the actual openings, including near-tangent rays.
export function seesOverhang(i,eye,frustum,walls){
 for(const p of portals[i]){
   if(!p.east||!frustum.intersectsBox(p.bounds))continue
   if(!covered(walls,eye,...p.edge))return true
 }
 return false
}

export function seeSite(i,eye,frustum,walls,openings){
 if(eye.outside||eye.y<=.08||eye.y>=3.19)return true
 for(const {bounds,edge,slices} of portals[i]){
   if(!frustum.intersectsBox(bounds)||covered(walls,eye,...edge))continue
   if(!openings)return true
   if(!slices)openings.push(bounds)
   else for(const s of slices){
     if(frustum.intersectsBox(s.bounds)&&!covered(walls,eye,...s.edge))openings.push(s.bounds)
   }
 }
 return !!openings?.length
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
