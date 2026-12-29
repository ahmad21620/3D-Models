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

// The penthouse pulls in at the east corner. Its floor cannot close the
// projecting storey below. Form the terrace from the actual two outlines,
// independent of which walkable interior is mounted at the moment.
export function setbackRoof(part,k){
 const below=outline(5),above=outline(6)
 const points=[above[1],below[1],below[2],below[3],above[2]]
 const y=rise[6]-rise[5]
 const cap=slab(part,points,y-.18,.202,concrete('#adab9f'))
 cap.name='East setback roof'
 // Folded coping on the exposed edges, clear of the upper glazing.
 for(const [j,end] of [[0,1],[1,2],[2,3]]){
   const [x,z]=points[j],[u,v]=points[end]
   const w=Math.hypot(u-x,v-z),yaw=Math.atan2(z-v,u-x)
   k.box('#4c4a49',(x+u)/2,y+.077,(z+v)/2,w,.14,.295,yaw)
   k.box('#957d61',(x+u)/2,y+.158,(z+v)/2,w,.022,.34,yaw)
 }
 return cap
}

// Seen up through the glass from the street. Keep the same ceiling plane
// and shaft cutouts as the occupied floor, without loading six detailed
// room sets. Filter the line emitters over the pixel footprint at grazing
// angles. No light objects, additional shadow maps or per-frame updates.
function distantInterior(interior,points,time,level){
 const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
 shape.holes.push(...stairOpenings())
 const g=new T.ShapeGeometry(shape).rotateX(-Math.PI/2)
 const mat=new T.MeshBasicMaterial({side:T.BackSide})
 const ceiling=new T.Mesh(g,mat)
 ceiling.position.y=3.26
 ceiling.renderOrder=8
 ceiling.name='Office ceiling'
 interior.add(ceiling)
 const warmth=[.83,.56,1.,.88][time]
 mat.customProgramCacheKey=()=>'clerestory'
 mat.onBeforeCompile=s=>{
   s.uniforms.office={value:new T.Vector2(warmth,level)}
   s.vertexShader='varying vec2 officeUV;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nofficeUV=position.xz;')
   s.fragmentShader='varying vec2 officeUV;uniform vec2 office;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 grid=officeUV/vec2(3.2,3.)+office.y*vec2(.17,.28);
    vec2 p=abs(fract(grid)-.5)*vec2(3.2,3.);
    vec2 aa=clamp(fwidth(officeUV),vec2(.005),vec2(1.));
    vec2 halfSize=vec2(.97,.054);
    vec2 strip=clamp((halfSize-p)/aa+.5,0.,1.)-clamp((-halfSize-p)/aa+.5,0.,1.);
    float zone=fract(dot(floor(grid*.5),vec2(.38197,.671))+office.y*.37);
    float live=mix(.058,1.,smoothstep(.19,.62,zone));
    vec2 d=max(vec2(0.),p-vec2(.91,0.));
    float glow=1./(1.+6.*dot(d,d));
    vec3 lamp=mix(vec3(1.,.61,.33),vec3(1.,.89,.68),zone);
    float edge=min(min(officeUV.x,69.-officeUV.x),min(officeUV.y,(47.-officeUV.y-officeUV.x*.471014)*.9046));
    float perimeter=1./(1.+.31*edge*edge);
    vec3 fill=vec3(.018,.021,.027)+vec3(.044,.067,.111)*perimeter;
    outgoingLight=fill+office.x*lamp*(.019+live*(.041+.15*glow+2.9*strip.x*strip.y));
    #include <opaque_fragment>`)
 }
 // Return a little of the ceiling light to the partition heads and wood.
 for(const mesh of interior.children){
   if(!mesh.isInstancedMesh||!mesh.material.isMeshStandardMaterial||mesh.material.transparent)continue
   const m=mesh.material
   m.customProgramCacheKey=()=>'office-return'
   m.onBeforeCompile=s=>{
     s.uniforms.warmth={value:warmth}
     s.vertexShader='varying float spill;\n'+s.vertexShader.replace('#include <project_vertex>',
       '#include <project_vertex>\nspill=.115+.32*smoothstep(.04,3.2,(instanceMatrix*vec4(transformed,1.)).y);')
     s.fragmentShader='varying float spill;uniform float warmth;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
       'outgoingLight+=diffuseColor.rgb*vec3(1.,.715,.457)*warmth*spill;\n#include <opaque_fragment>')
   }
 }
}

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
       if(i>0)distantInterior(interior,points,time,i)
       interior.renderOrder=2
       part.userData={floor:i,interior}
       interior.userData.slabBase=rise[i]
       part.add(interior)
     }
   }
   if(i===5){
     const cap=setbackRoof(part,k)
     if(!archive){
       texture(cap)
       const m=cap.material,prior=m.onBeforeCompile,key=m.customProgramCacheKey()
       m.customProgramCacheKey=()=>key+'-setback'
       m.onBeforeCompile=function(s,r){
         prior.call(this,s,r)
         s.vertexShader='varying vec2 roofP;\n'+s.vertexShader.replace('#include <project_vertex>',
           '#include <project_vertex>\nroofP=position.xz;')
         s.fragmentShader='varying vec2 roofP;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
           vec2 cell=roofP/.61;
           vec2 aa=max(fwidth(cell),vec2(.0001));
           vec2 edge=abs(fract(cell+.5)-.5);
           vec2 joint=clamp(.5+(.005-edge)/aa,0.,1.)*min(vec2(1.),.01/aa);
           float inset=min(69.-roofP.x,(47.-roofP.y-roofP.x*.471014)*.9046);
           float wall=(roofP.x-64.)*.77524+roofP.y*.63167;
           float ao=.42+.58*smoothstep(.04,.77,min(min(inset,roofP.y),wall));
           outgoingLight=(outgoingLight+.23*diffuseColor.rgb*vec3(.86,.95,1.))*
             ao*(1.-.52*max(joint.x,joint.y));
           #include <opaque_fragment>`)
       }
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
