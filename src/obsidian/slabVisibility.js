import {rise,outline} from './plans.js'
import {roofHeight,cores} from './access.js'

// Work in the building's absolute elevation. Each cap is convex except
// for the stair cutouts. Shrink the outside and grow each opening to
// preserve grazing rays, including partial samples at the silhouette.
function cap(level,height){
 const points=outline(level)
 const edges=points.map(([x,z],i)=>{
   const [u,v]=points[(i+1)%points.length]
   const nx=z-v,nz=u-x
   return {nx,nz,c:nx*x+nz*z+.07*Math.hypot(nx,nz)}
 })
 return {edges,height}
}
const caps=rise.slice(1).map((y,i)=>cap(i+1,y-.018))
caps.push(cap(6,rise[6]+roofHeight-.018))

// Shell contents use a translation only. Project both ends of a
// conservative box through the eye onto a separating floor. All eight
// corners must fit, and no part of the footprint may enter a shaft.
export function behindSlab({min,max},base,eye,level){
 // Within a stairwell, the open side of a landing can expose a strip
 // of the garden above the lintel. Use the actual exit and depth buffer
 // there. A horizontal section alone does not model this sight line.
 if(eye.z>7.8&&eye.z<18.4&&cores.some(x=>Math.abs(eye.x-x)<2.65))return false
 const y=eye.y+rise[level],lo=min.y+base,hi=max.y+base
 const up=y<lo
 if(!up&&y<=hi)return false
 for(let i=up?caps.length-1:0;up?i>=0:i<caps.length;i+=up?-1:1){
   const {height:h,edges}=caps[i]
   if(up?h>lo-.002||h<y+.2:h<hi+.002||h>y-.2)continue
   const a=(h-y)/(lo-y),b=(h-y)/(hi-y)
   const left=eye.x+Math.min((min.x-eye.x)*a,(min.x-eye.x)*b)
   const right=eye.x+Math.max((max.x-eye.x)*a,(max.x-eye.x)*b)
   const back=eye.z+Math.min((min.z-eye.z)*a,(min.z-eye.z)*b)
   const front=eye.z+Math.max((max.z-eye.z)*a,(max.z-eye.z)*b)
   if(back<18.01&&front>8.06&&cores.some(x=>left<x+2.42&&right>x-2.42))continue
   let solid=true
   for(const {nx,nz,c} of edges){
     if(nx*(nx<0?right:left)+nz*(nz<0?front:back)<c){solid=false;break}
   }
   if(solid)return true
 }
 return false
}
