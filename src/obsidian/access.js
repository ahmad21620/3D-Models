import {outline} from './plans.js'

// All dimensions are in the same metre grid used by Walk and the archive.
// The roof is the upper landing of Level 05, not another editable floor.
export const cores=[9.7,39.4]
export const stairVoids=cores.map(cx=>[cx-2.32,cx+2.32,8.16,17.91])
export const roofHeight=3.75
export const ramp={foot:43.8,head:64.8,lintel:47.8,z:8.83,half:1.62,wall:.16,drop:3.6}
export const rampHeight=x=>ramp.drop*Math.max(0,Math.min(1,(x-ramp.foot)/(ramp.head-ramp.foot)))
export const rampLane=(x,z,r=.205)=>x>=ramp.foot&&x<=ramp.head&&Math.abs(z-ramp.z)<=ramp.half-r
export function rampBarrier(x,z,r=.205){
 const d=Math.abs(z-ramp.z)
 return x>ramp.foot-r&&x<ramp.head+r&&d<ramp.half+ramp.wall+r&&d>ramp.half-r
}
export const roofSpawn=()=>({i:6,roof:true,x:10.85,z:20.1,y:roofHeight,a:-2.09,pitch:-.12})
export const beds=[
 [5,23,5.6,1.18],[15.4,23,4.9,1.18],[23,24,5.8,1.18],[31,22.7,5.8,1.18],
 [36.4,24.3,4.6,1.18],[5.3,34,5.5,1.18],[15.5,34.8,5.4,1.18],
 [23.8,30.9,5.2,1.18],[33.1,27.5,4.6,1.18],[47.4,17.3,5.4,1.18],
 [5,4.25,5.5,1.18],[17.7,5.2,5.2,1.18],[28,5.2,5.2,1.18]
]
export const lounges=[[10.4,28.5],[21,27.6],[29.2,16.3],[46.9,12.1]]
export const shadePosts=[[6.6,25.9],[14.2,25.9],[6.6,31.1],[14.2,31.1],[25.4,13.7],[33,13.7],[25.4,18.9],[33,18.9]]
export const plantRoom=[46,5.3,11.8,4.2]
export const roofBlocks=[...beds.map(([x,z,w,d])=>[x,z-.24,w,d+.48]),plantRoom,
 ...shadePosts.map(([x,z])=>[x,z,.16,.16]),...lounges.flatMap(([x,z])=>[
   [x,z-1.42,3.3,.82],[x-1.88,z+.12,.84,1.74],[x+1.88,z+.12,.84,1.74],[x,z+.15,1.42,.84]])]
// The deck covers a convex outline. Project the highest corners of an
// oversized prism around the five lower storeys onto it. Only omit those
// storeys when *every* corner falls within the opaque slab. The two holes
// lead into closed shafts. Near the rail the overhanging offices stay live.
const below=[[-2,-2],[71,-2],[71,16.5],[0,50],[-2,50]]
export function behindDeck({x,y,z}){
 if(y<=roofHeight+.1)return false
 const t=(y-roofHeight)/(y-.65)
 for(const [u,v] of below){
   const X=x+(u-x)*t,Z=z+(v-z)*t
   if(X<.2||Z<.2||X+22/27*Z>63.7||Z+20/42*X>46.7)return false
 }
 return true
}
export function roofWalkable(x,z){
 const p=outline(6)
 for(let j=0;j<p.length;j++){
   const [u,v]=p[j],[a,b]=p[(j+1)%p.length]
   if(((a-u)*(z-v)-(b-v)*(x-u))<.43*Math.hypot(a-u,b-v))return false
 }
 return !roofBlocks.some(([u,v,w,d])=>Math.abs(x-u)<w*.5+.2&&Math.abs(z-v)<d*.5+.2)
}
