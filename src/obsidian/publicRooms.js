import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {powder,steel,veneer,linen,concrete} from './finishLibrary'

const coal=powder('#272727'),metal=steel('#bab9b4'),malt=veneer('#955638'),ash=veneer('#cea777')
const cream=powder('#cbc6bc'),stone=concrete('#c2b5a2')
const leg=(points)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),18,.011,7,false)
// Two pressed blanks and continuous mandrel-bent tube loops. The thin seat
// profile needs subdivision across its width, including the flat centre.
function press(back){
 // Sweep a closed, eased section around a rounded rectangle. Concentric
 // inner rings follow the dish instead of bridging it with one flat face.
 const pos=[],uv=[],ix=[],w=back?.209:.218,h=back?.081:.203,r=back?.056:.068
 const sides=32
 for(const [scale,edge,z] of [[.28,0,-.008],[.63,0,-.008],[1,.005,-.008],[1,0,-.004],[1,0,.004],[1,.005,.008],[.63,0,.008],[.28,0,.008]]){
   for(let j=0;j<sides;j++){
     const a=(Math.floor(j/8)+j%8/7)*Math.PI/2
     const x=scale*((j<8||j>=24?w-r:r-w)+(r-edge)*Math.cos(a))
     const y=scale*((j<16?h-r:r-h)+(r-edge)*Math.sin(a))
     if(back)pos.push(x,.797+y-.24*x*x,-.23+1.62*x*x+z-.16*y)
     else pos.push(x,.452+z+.42*x*x-.018*Math.exp(-((y+.20)**2)/.0011),-y+.016)
     uv.push(x,y)
   }
 }
 for(let i=0;i<7;i++)for(let j=0;j<sides;j++){
   const k=i*sides+j,l=i*sides+(j+1)%sides
   ix.push(k,l,l+sides,k,l+sides,k+sides)
 }
 for(let j=1;j<sides-1;j++)ix.push(0,j+1,j,224,224+j,225+j)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(ix);g.computeVertexNormals()
 return g
}
export const publicShapes={
 // A turned cast foot, eased rim and flared socket. Keep the two
 // faces of the black edging and the veneer top separate above it.
 M:()=>new T.LatheGeometry([
   [0,0],[.231,0],[.233,.004],[.241,.005],[.246,.009],[.246,.017],
   [.243,.022],[.238,.024],[.072,.03],[.059,.033],[.047,.042],[.037,.056],
   [.037,.677],[.043,.689],[.056,.696],[.136,.696],[.14,.699],[.14,.718],[0,.718]
 ].map(v=>new T.Vector2(...v)),40),
 J:()=>mergeGeometries([press(false),press(true)]),
 L:()=>mergeGeometries([-1,1].flatMap(s=>[
   leg([[.224*s,.014,-.259],[.216*s,.39,-.154],[.21*s,.651,-.165],[.16*s,.747,-.172],[0,.765,-.219]]),
   leg([[.229*s,.014,.235],[.191*s,.36,.15],[.153*s,.438,.116],[0,.441,.112]])
 ])),
 O:()=>new T.LatheGeometry([[0,-.015],[.492,-.015],[.499,-.012],[.5,-.009],[.5,.012],[.497,.015],[0,.015]].map(v=>new T.Vector2(...v)),64)
}
export function publicPiece(o,make,dye){
 const {role}=o
 const b=make('b'),r=make('r'),c=make('c'),f=make('f'),ring=make('t')
 if(role==='bistro'){
   if(o.t==='chair'){
     make('J')(veneer(o.color===3?'#704229':o.color===1?'#8a4c30':dye),0,0,0,1,1,1)
     make('L')(metal,0,0,0,1,1,1)
     for(const s of [-1,1]){
       c(coal,s*.224,.012,-.259,.029,.024,.029)
       c(coal,s*.229,.012,.235,.029,.024,.029)
       b(metal,.169*s,.438,-.04,.025,.039,.327,0,-.045)
       c(metal,.159*s,.761,-.185,.015,.022,.015,0,Math.PI/2)
     }
   }else{
     make('M')(coal,0,0,0,1,1,1)
     make('O')(coal,0,.724,0,.997,.46,.997)
     make('O')(ash,0,.739,0,1,.73,1)
   }
 }else if(role==='theatre'){
   for(const s of [-1,1]){
     b(coal,.252*s,.03,.01,.054,.06,.467)
     b(coal,.252*s,.31,0,.046,.528,.069)
     r(malt,.251*s,.623,-.012,.063,.042,.38)
   }
   r(coal,0,.383,-.008,.484,.063,.476)
   r(linen(dye),0,.457,0,.462,.119,.436)
   r(malt,0,.693,-.228,.485,.553,.036,0,-.11)
   r(linen(dye),0,.716,-.184,.476,.485,.097,0,-.11)
 }else if(role==='stage'){
   b(coal,0,1.478,0,1.54,2.956,.196)
   for(let j=-7;j<=7;j++)b(malt,j*.1,1.5,-.113,.073,2.934,.033)
   // Three narrow display cabinets carry contiguous thirds of the slide.
   const section=o.section
   for(let j=-7;j<=7;j++)b(linen(j%2?'#475255':'#586467'),j*.102,1.515,.113,.096,2.84,.038)
   b('!#ffe2b7',0,2.873,.138,1.469,.023,.018)
   b(coal,0,1.892,.151,1.54,1.934,.067)
   make('m'+(4+section))('!#ffffff',0,1.91,.191,1.54,1.782,1)
   for(let j=0;j<3;j++)r(coal,(j-1)*.39,.767,.19,.382,.161,.161)
 }else if(['welcome','checkin','machine','pantry','serve'].includes(role)){
   const desk=role==='welcome',island=role==='serve',low=role==='checkin',w=desk||island?2.2:1.8
   const H=low?.83:desk||island?1.05:.932
   const staff=desk||island||low?-1:1
   b(coal,0,.052,0,w-.15,.104,.56)
   b(island||low?malt:stone,0,H*.5,.014,w-.042,H-.113,.642)
   r(stone,0,H-.025,0,w,.05,.72)
   if(staff<0){
     for(let j=0;j<Math.floor(w/.039);j++)b(j%4?malt:ash,-w*.5+.039+j*.039,H*.49,.342,.021,H-.22,.028)
     b('!#ffdfaf',0,H-.094,.348,w-.061,.013,.012)
   }
   for(let j=-1;j<=1;j++){
     const x=j*(w-.08)/3
     b(cream,x,H*.482,staff*.332,(w-.103)/3,H-.219,.041)
     b(coal,x,H-.169,staff*.355,.159,.014,.01)
   }
   if(desk){
     b(coal,-.11,H+.012,0,.24,.024,.19)
     b(metal,-.11,H+.156,0,.049,.289,.039)
     r(coal,-.11,H+.306,0,.647,.378,.037)
     make('m1')('!#ffffff',-.11,H+.306,-.022,.622,.349,1,Math.PI)
     b(coal,-.16,H+.011,-.223,.43,.022,.13)
     c(metal,-.875,H+.21,.06,.019,.42,.019)
     c(coal,-.875,H+.012,.06,.174,.024,.174)
     f(cream,-.875,H+.444,.06,.231,.148,.231)
     c('!#fff1c8',-.875,H+.374,.06,.218,.019,.218)
   }else if(low||island){
     r(coal,-.51,H+.033,.031,.174,.066,.213)
     r('!#82c4be',-.51,H+.069,.031,.139,.009,.123)
     for(let j=0;j<4;j++)b(cream,.424,H+.005+j*.008,.1,.224,.009,.158,.08*j)
   }else if(role==='machine'){
     r(metal,-.141,H+.304,-.173,.888,.552,.286)
     r(coal,-.141,H+.042,.048,.896,.079,.494)
     r(malt,-.141,H+.471,.107,.871,.143,.312)
     for(let j=-5;j<=5;j++)b(metal,-.14+j*.068,H+.084,.136,.019,.006,.241)
     for(const x of [-.372,-.015]){
       c(metal,x,H+.376,.132,.122,.083,.122)
       c(coal,x+.072,H+.353,.216,.031,.19,.031,.65,Math.PI/2)
       c(cream,x,H+.141,.125,.099,.108,.099)
       for(let j=0;j<3;j++)b('!#f3edc7',x+j*.037,H+.496,.266,.022,.014,.007)
     }
     c(coal,.613,H+.212,-.083,.185,.411,.185)
     f(steel('#71634e'),.613,H+.489,-.083,.201,.172,.201,0,Math.PI)
     c(coal,.613,H+.586,-.083,.21,.023,.21)
     c(metal,.613,H+.287,.023,.072,.089,.072)
   }else{
     b(malt,0,H+.792,-.295,1.78,1.577,.093)
     for(const s of [-1,1])b(ash,s*.867,H+.803,-.083,.051,1.612,.505)
     for(let j=0;j<4;j++){
       const y=H+.4*j
       b(ash,0,y+.021,-.08,1.691,.042,.507)
       b('!#ffe3bd',0,y+.386,.123,1.639,.018,.018)
       for(let i=0;i<8;i++){
         const x=-.691+i*.19,h=j%2?.243:.13
         c(i%3?cream:malt,x,y+.042+h/2,-.01,.134,h,.134)
         if(j%2)c(coal,x,y+.05+h,-.01,.139,.019,.139)
         else ring(cream,x+.079,y+.129,-.01,.073,.082,.081)
       }
     }
     b(ash,0,H+1.619,-.08,1.78,.038,.507)
   }
 }else return false
 return true
}
