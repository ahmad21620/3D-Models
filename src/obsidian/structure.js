import * as T from 'three'
import {terrace} from './roof'
import {portico} from './portico'
import {kit,slab} from './model'
import {outline,rise,plans} from './plans'
import {furnish,roomFloor,stairOpenings} from './spatial'
import {outerWalls,partition,entry} from './enclosure'
import {plaque} from './finish'
import {presets} from './project'

// Reuse the footprint and room placements on every storey. The active
// level supplies its own floor, walls and furniture. The other storeys
// remain in the scene when seen from the grounds or through the windows.
export function structure(level,book,archive=false,reuse=false,time=1){
 const shell=new T.Group()
 for(let i=level===0?0:1;i<(level===0?1:rise.length);i++){
   if(archive&&i!==level)continue
   const part=new T.Group(),k=kit(part,true),points=outline(i)
   part.position.y=rise[i]-rise[level]
   const top=i===6
   if(archive)slab(part,points,-.178,.17,'#827c71',i?stairOpenings():[])
   if(i!==level||reuse){
     const interior=reuse?new T.Group():part,contents=reuse?kit(interior,true):k
     slab(interior,points,i===3?-.034:-.18,i===3?.034:.18,'#827c71',stairOpenings())
     if(i>0){
       for(const q of plans[i]){
         partition(contents,q,3.24,false,false,true)
         roomFloor(contents,q)
         furnish(contents,q,(book[q.key]||presets[q.key]).items,1)
       }
     }
     if(reuse){
       contents.finish()
       interior.renderOrder=2
       part.userData={floor:i,interior}
       interior.userData.slabBase=rise[i]
       part.add(interior)
     }
   }
   if(top)terrace(part,archive,time)
   outerWalls(k,i)
   if(i===1){
     portico(part,kit,entry.x,entry.centre)
     plaque(part,'EXIT    /    Village',entry.x-.24,2.86,entry.centre,2.33,-Math.PI/2)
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
