import {veneer,concrete} from './finishLibrary'
import * as T from 'three'
import {terrace} from './roof'
import {portico} from './portico'
import {kit,slab} from './model'
import {outline,rise,plans} from './plans'
import {furnish,roomFloor,stairOpenings} from './spatial'
import {outerWalls,partition,entry} from './enclosure'
import {plaque,texture} from './finish'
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
     const colonnade=new T.Group(),edge=kit(colonnade,true)
     for(let x=42.4;x<68.9;x+=.31){
       const end=46.8-x*32.5/69
       edge.box(veneer('#ad7e56'),x,7.57,end/2,.27,.12,end)
     }
     for(const x of [44,49,54,59,64]){
       for(let z=2;z<46-x*32.5/69;z+=4){
         k.box('#302b26',x,7.47,z,.26,.12,1.66)
         k.box('!#ffdfa2',x,7.4,z,.14,.026,1.56)
       }
     }
     for(const z of [3,11,16]){
       edge.cyl(concrete('#938e83'),63,3.8,z,.58,7.6,.58)
       k.cyl('#524b44',63,.16,z,.76,.32,.76)
       k.cyl('!#ffe0ab',63,.34,z,.69,.04,.69)
     }
     edge.finish()
     if(!archive){
       texture(colonnade)
       for(const mesh of colonnade.children){
         const m=mesh.material,prior=m.onBeforeCompile,key=m.customProgramCacheKey()
         m.customProgramCacheKey=()=>key+'-covered-return'
         m.onBeforeCompile=function(s,r){
           prior.call(this,s,r)
           s.vertexShader='varying vec3 canopyP;\n'+s.vertexShader.replace('#include <project_vertex>',
             '#include <project_vertex>\ncanopyP=(instanceMatrix*vec4(transformed,1.)).xyz;')
           s.fragmentShader='varying vec3 canopyP;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
             vec2 delta=canopyP.xz-vec2(44.,2.);
             float col=clamp(floor(delta.x*.2+.5),0.,4.);
             float last=floor((44.-(44.+col*5.)*.471)*.25);
             delta-=vec2(5.*col,4.*clamp(floor(delta.y*.25+.5),0.,last));
             delta.y=max(0.,abs(delta.y)-.77);
             float pool=1./(1.+8.*dot(delta,delta));
             float edge=smoothstep(0.,4.,canopyP.z-43.+canopyP.x*.471);
             outgoingLight+=diffuseColor.rgb*mix(vec3(.35,.32,.27),vec3(.51,.57,.65),edge);
             outgoingLight+=diffuseColor.rgb*vec3(2.,1.35,.8)*pool;
             #include <opaque_fragment>`)
         }
       }
     }
     part.add(colonnade)
   }
   k.finish()
   shell.add(part)
 }
 return shell
}
