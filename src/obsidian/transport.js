import {plans} from './plans'
import {hasWindow,rearPlane} from './enclosure'

// Each zone has 6 planar charts, 3 horizontal probe grids and 3 filtered
// reflection lobes. Two replicated guard texels on each side. No atlas mips.
export const chart=24,pad=2,pitch=chart+2*pad
export const zones=[],index={}
const keys=new Map()
for(const q of plans.flat()){
 const f=rearPlane(q)
 const key=[q.w,q.d,f?.center??-q.d/2,f?.yaw??0,f?.bays??0,+hasWindow(q),+q.open,+(q.type==='garage')].map(v=>Math.round(v*1e5)).join('/')
 if(!keys.has(key)){
   keys.set(key,zones.length)
   zones.push(q)
 }
 index[q.key]=keys.get(key)
}
export const nx=4,ny=Math.ceil(zones.length/nx),width=4*pitch*nx,height=3*pitch*ny
export const start=z=>[z%nx*4*pitch,Math.floor(z/nx)*3*pitch]
