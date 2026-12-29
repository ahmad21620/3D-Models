import {rise} from './plans.js'

// All new models and eye positions use metres, Y up. Only the landscape
// scene keeps the original miniature coordinates. Do this conversion once.
export const scale=.51
export const datum=.27
// The hardstand ends at the rear edge of the east avenue's pavement.
export const apron={west:-14.95,east:22-1.5-.516}
export const site=[3,-10],origin=[34,18]
export const eyeHeight=1.62
export const metres=n=>n/scale
export const villagePosition=(x,z)=>[site[0]+(x-origin[0])*scale,site[1]+(z-origin[1])*scale]
export const floorPosition=(X,Z)=>[origin[0]+metres(X-site[0]),origin[1]+metres(Z-site[1])]
export const floorHeight=h=>metres(h-datum)
// Convert a static district AABB once, before the per-view slab tests.
export function floorBounds(bounds){
 const b=bounds.clone()
 for(const p of [b.min,b.max]){
   const [x,z]=floorPosition(p.x,p.z)
   p.set(x,floorHeight(p.y),z)
 }
 return b
}
export function districtPosition(x,y,z,level=1){
 const [X,Z]=villagePosition(x,z)
 return [X,datum+(rise[level]+y)*scale,Z]
}
export const mapTransform='translate('+origin.join(' ')+') scale('+metres(1)+') translate('+site.map(x=>-x).join(' ')+')'
export const districtToFloorGLSL='(sitePos.xz-vec2('+site.map(v=>v.toFixed(1)).join(',')+'))/'+scale+'+vec2('+origin.map(v=>v.toFixed(1)).join(',')+')'
