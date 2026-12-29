import {districtPosition} from './site.js'
import {outline,rise} from './plans.js'
import {roofHeight} from './access.js'

// Each line follows x = x0 + tilt * y. Clip its path once on the CPU.
// The projecting floors shelter the portico. Above the setback a drop
// can still land on the open terrace beside the smaller top floor.
export const tilt=.19
function volume(i,bottom,top){
 const points=outline(i).map(([x,z])=>districtPosition(x,0,z))
 const edges=points.map(([x,,z],j)=>{
   const [u,,v]=points[(j+1)%points.length]
   const nx=z-v,nz=u-x
   return {nx,nz,c:nx*x+nz*z-.05*Math.hypot(nx,nz)}
 })
 return {edges,min:districtPosition(0,bottom,0)[1],max:districtPosition(0,top,0)[1]}
}
const shelter=[
 volume(6,rise[6],rise[6]+roofHeight),
 volume(5,rise[3],rise[6]+.022),
 volume(1,0,rise[3])
]
export function rainStop(x,z){
 for(const {edges,min,max} of shelter){
   let low=min,high=max
   for(const {nx,nz,c} of edges){
     const gap=c-nx*x-nz*z
     if(nx>0)low=Math.max(low,gap/(nx*tilt))
     else if(nx<0)high=Math.min(high,gap/(nx*tilt))
     else if(gap>0){high=-1;break}
     if(low>high)break
   }
   if(low<=high)return high
 }
 return 0
}
