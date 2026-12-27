import {arrival} from './arrival'
import {steel,veneer,powder,concrete} from './finishLibrary'
import * as T from 'three'
import {cores} from './spatial'
import {plans,local,levels,outline} from './plans'

// Reject bays that would cut into a room ceiling, stairwell or the bevelled facade.
function clear(i,x,z){
 const p=outline(i)
 for(let j=0;j<p.length;j++){
   const [a,b]=p[j],[u,v]=p[(j+1)%p.length]
   if((u-a)*(z-b)-(v-b)*(x-a)<Math.abs(u-a)*1.44+Math.abs(v-b)*1.44)return false
 }
 if(cores.some(cx=>Math.abs(cx-x)<3.96&&z>6.48&&z<19.59))return false
 for(const q of plans[i]){
   const [u,v]=local(q,x,z)
   const pad=1.44*(Math.abs(Math.sin(q.a))+Math.abs(Math.cos(q.a)))
   if(Math.abs(u)<q.w/2+pad&&Math.abs(v)<q.d/2+pad)return false
 }
 return true
}

export function concourse(g,k,i){
 const {box:b}=k
 if(i===1)arrival(g,k)
 const bronze=steel('#bb8956'),walnut=veneer('#5c3b28'),edge=powder('#292a2a')
 for(let x=1.5;x<69;x+=3)for(let z=1.5;z<47;z+=3){
   if(i===0||!clear(i,x,z))continue
   b(concrete('#c5ad8f'),x,3.239,z,2.994,.038,2.994)
   for(const side of [-1,1]){
     b(edge,x+side*1.433,3.166,z,.116,.099,2.979)
     b(edge,x,3.166,z+side*1.431,2.75,.099,.12)
     b(bronze,x+side*1.382,3.166,z,.015,.037,2.75)
     b('!#ffdfaa',x,3.169,z+side*1.359,2.72,.026,.034)
   }
   for(let j=-4;j<=4;j++)b(veneer('#97643d'),x+j*.254,3.203,z,.241,.035,2.69)
   b(edge,x,3.169,z,1.81,.076,.129)
   b('!#fff0c8',x,3.126,z,1.75,.013,.082)
 }
 for(const cx of cores){
   // Continuous portal returns and flush threshold strips.
   b(walnut,cx,3.079,18.022,5.046,.332,.238)
   b('!#ffdfa9',cx,2.902,18.069,4.59,.02,.109)
   for(const side of [-1,1]){
     const x=cx+side*2.424
     b(walnut,x,1.48,18.014,.23,2.96,.237)
     b(bronze,x-side*.1,1.48,18.14,.026,2.96,.024)
     for(let j=0;j<4;j++)b(veneer('#97643d'),x-.089+j*.059,1.48,18.142,.031,2.96,.035)
     b(concrete('#bdad94'),x,.105,18.14,.24,.21,.091)
     b(powder('#292a2a'),cx+side*2.526,.112,13,.057,.224,9.78)
     for(let n=0;n<11;n++){
       const z=8.5+n*.884
       b(n%3?concrete('#b3aa99'):concrete('#bdad94'),cx+side*2.53,1.713,z,.046,2.971,.877)
       b(bronze,cx+side*2.556,1.715,z+.438,.01,2.961,.009)
     }
   }
   for(const z of [18.19,18.31])b(bronze,cx,.004,z,4.82,.007,.026)
   // Recessed paired lift fronts on the outside of each stair core.
   for(const direction of [-1,1]){
     const x=cx+direction*2.561
     for(const z of [11.05,14.95]){
       b(powder('#252629'),x,1.31,z,.066,2.62,2.22)
       for(const side of [-1,1]){
         b(steel('#967c5a'),x+direction*.039,1.252,z+side*.487,.035,2.5,.963)
         b(steel('#bb8956'),x+direction*.067,1.31,z+side*1.081,.067,2.62,.076)
         b('!#ffdfaa',x+direction*.069,1.322,z+side*.996,.022,2.53,.022)
         for(let j=0;j<7;j++)b(steel('#ba9975'),x+direction*.061,.274,z+side*(.061+j*.136),.01,.016,.083)
       }
       // Raised bronze head, a shadow line at the door and a recessed
       // warm slot under the outer cap. Stay inside the jamb projection.
       b(edge,x+direction*.048,2.561,z,.042,.112,2.073)
       b(bronze,x+direction*.078,2.598,z,.038,.057,2.173)
       b('!#ffdda1',x+direction*.081,2.558,z,.015,.017,1.968)
       b(steel('#d1bb95'),x+direction*.061,.065,z,.016,.047,1.953)
       b(bronze,x+direction*.027,2.798,z,.038,.289,.583)
       b(powder('#292a2a'),x+direction*.048,2.798,z,.065,.253,.54)
       for(const s of [-1,1])b('!#ffdfa9',x+direction*.087,2.792,z+s*.055,.014,.024,.149,0,s*.61)
     }
     b(bronze,x+direction*.024,1.218,13,.038,.562,.222)
     b(powder('#292a2a'),x+direction*.041,1.218,13,.064,.529,.195)
     for(const h of [1.142,1.287])k.cyl('!#ffdfa9',x+direction*.085,h,13,.062,.025,.062,0,0,Math.PI/2)
   }
   landing(g,cx,i)
 }
}

function landing(g,cx,i){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=256
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#242524';ctx.fillRect(0,0,1024,256)
 ctx.fillStyle='#ebba77'
 ctx.font='500 156px Georgia'
 ctx.fillText(['P','G','M','02','03','04','05'][i],42,177)
 ctx.fillRect(247,45,3,166)
 ctx.font='500 33px Arial'
 ctx.fillText('O B S I D I A N     /     S T A I R   '+(cx===cores[0]?'A':'B'),302,98)
 ctx.fillStyle='#fff5dc';ctx.font='500 56px Arial'
 ctx.fillText(levels[i],301,183)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const face=new T.Mesh(new T.PlaneGeometry(2.42,.605),new T.MeshBasicMaterial({map}))
 face.position.set(cx,2.915,18.176);g.add(face)
}

export function stairDetails(k,H,soffit){
 const b=k.box
 for(const side of [-1,1]){
   const x=side*2.257
   for(let row=0;row<5;row++)for(let n=0;n<7;n++){
     const y=(row+.5)*(2*H/5),z=8.8+n*1.4
     b((n+row)%3?concrete('#b3aa99'):concrete('#bdad94'),x,y,z,.025,2*H/5-.012,1.391)
   }
   const slope=-side*Math.atan(H/6.7)
   const y=.925+H*(side<0?.5:1.5)
   b(veneer('#5c3b28'),side*2.124,y,14.55,.082,.068,Math.hypot(H,6.7),0,slope)
   b(steel('#bb8956'),side*2.124,y-.041,14.55,.061,.019,Math.hypot(H,6.7),0,slope)
   for(let j=1;j<=12;j+=3){
     const u=j/13,z=17.9-u*6.7,Y=.85+(side<0?u:2-u)*H
     b(powder('#292a2a'),side*2.174,Y,z,.148,.037,.046)
     b(steel('#bb8956'),side*2.124,Y+.032,z,.026,.079,.031)
   }
 }
 // Timber ceiling slats and concealed light above each half landing.
 for(let j=-9;j<=9;j++)b(veneer('#623a24'),j*.246,soffit-.0525,9.66,.214,.105,2.69)
 for(const x of [-1.6,1.6])b('!#ffdfaa',x,soffit-.113,9.66,.047,.016,2.7)
}
