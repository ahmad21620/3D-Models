import * as T from 'three'
import {kit,slab} from './model'
import {outline,rise,plans} from './plans'
import {partition,furnish,stairOpenings} from './spatial'
import {plaque} from './finish'
import {presets} from './project'

// Reuse the footprint and room placements on every storey. The active
// level supplies its own floor, walls and furniture. The other storeys
// remain in the scene when seen from the grounds or through the windows.
export function structure(level,book){
 const shell=new T.Group()
 for(let i=level===0?0:1;i<(level===0?1:rise.length);i++){
   const part=new T.Group(),k=kit(part,true),points=outline(i)
   const height=(rise[i+1]??(rise[i]+3.78))-rise[i]
   part.position.y=rise[i]-rise[level]
   const top=i===6
   if(i!==level){
     slab(part,points,-.18,.18,'#827c71',stairOpenings())
     if(i>0){
       for(const q of plans[i]){
         partition(k,q,3.24)
         furnish(k,q,(book[q.key]||presets[q.key]).items,1)
       }
     }
   }
   if(top)slab(part,points,3.29,.34,'#79736d')
   points.forEach(([x,z],edge)=>{
     const [u,v]=points[(edge+1)%points.length]
     const length=Math.hypot(u-x,v-z),yaw=Math.atan2(z-v,u-x)
     const beam=(color,start,end,y,h,depth,out=0)=>{
       const t=(start+end)/(2*length)
       k.box(color,x+t*(u-x)-Math.sin(yaw)*out,y,z+t*(v-z)-Math.cos(yaw)*out,end-start,h,depth,yaw)
     }
     const door=i===1&&edge===1
     const sections=door?[[0,21],[24.2,length]]:[[0,length]]
     for(const [a,b] of sections){
       beam('#51483e',a,b,.19,.38,.16)
       beam('#21292c',a,b,2.4,.064,.16)
       const count=Math.ceil((b-a)/2.95)
       for(let j=0;j<=count;j++){
         const t=a+j*(b-a)/count
         beam('#25282a',t-.057,t+.057,1.63,3.26,.24,.082)
         beam('#956d43',t-.031,t+.031,1.63,3.26,.044,.214)
       }
     }
     if(i===0)beam('#766859',0,length,1.63,3.26,.16)
     beam('#313439',0,length,(height+3.01)*.5,height-3.01,.36)
     beam('#a48660',0,length,height-.13,.067,.41)
   })
   if(i===1){
     for(const z of [20.95,24.25])k.box('#875c37',42.17,1.54,z,.45,3.08,.14)
     k.box('#302c29',43.66,3.12,22.6,4,.2,6)
     for(const z of [20.5,24.7])k.box('!#ffde9e',43.8,3.0,z,3.45,.036,.079)
     plaque(part,'O B S I D I A N',45.68,3.18,22.6,3.62,Math.PI/2)
     plaque(part,'EXIT    /    Village',41.76,2.86,22.6,2.33,-Math.PI/2)
     // Timber soffit follows the sloping edge of the projecting upper floors.
     for(let x=42.4;x<68.9;x+=.31){
       const end=46.8-x*32.5/69
       k.box('#805536',x,7.57,end/2,.27,.12,end)
     }
     for(const x of [44,49,54,59,64]){
       for(let z=2;z<46-x*32.5/69;z+=4){
         k.box('#302b26',x,7.47,z,.26,.12,1.66)
         k.box('!#ffdfa2',x,7.4,z,.14,.026,1.56)
       }
     }
     for(const z of [3,11,16]){
       k.cyl('#7d766c',63,3.8,z,.58,7.6)
       k.cyl('#524b44',63,.16,z,.76,.32)
       k.cyl('!#ffe0ab',63,.34,z,.69,.04)
     }
   }
   k.finish()
   shell.add(part)
 }
 return shell
}
