import {pantry} from './furnishings'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {powder,steel,veneer,linen,concrete} from './finishLibrary'

const coal=powder('#272727'),metal=steel('#d7d4ca'),malt=veneer('#955638'),ash=veneer('#d3ae7b')
const cream=powder('#cbc6bc'),stone=concrete('#c2b5a2')
const tube=(points,n=18,r=.009)=>new T.TubeGeometry(
 new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,9,false)

// Bent side frames meet under the pressed blank. A separate continuous
// bow runs behind the lumbar panel, with its terminals welded to the sides.
function frame(){
 const rails=[tube([
   [-.213,.438,-.112],[-.225,.502,-.143],[-.226,.625,-.165],
   [-.209,.713,-.177],[-.166,.767,-.201],[-.09,.77,-.237],
   [0,.771,-.25],[.09,.77,-.237],[.166,.767,-.201],
   [.209,.713,-.177],[.226,.625,-.165],[.225,.502,-.143],[.213,.438,-.112]
 ],32,.0095)]
 for(const s of [-1,1]){
   rails.push(tube([
     [.247*s,.012,-.257],[.222*s,.277,-.176],[.214*s,.409,-.137],
     [.212*s,.442,-.112],[.208*s,.454,-.076],[.208*s,.454,.095],
     [.215*s,.435,.137],[.22*s,.389,.166],[.249*s,.012,.242]
   ],24))
   const z=s*.106
   rails.push(tube([[-.21,.444,z],[-.175,.437,z],[0,.437,z],[.175,.437,z],[.21,.444,z]],10,.008))
 }
 return mergeGeometries(rails)
}
// Two pressed blanks and continuous mandrel-bent tube loops. The thin seat
// profile needs subdivision across its width, including the flat centre.
function press(back){
 // Sweep a closed, eased section around a rounded rectangle. Concentric
 // inner rings follow the dish instead of bridging it with one flat face.
 const pos=[],uv=[],ix=[],w=back?.209:.219,h=back?.074:.201,r=back?.068:.106
 const sides=32
 for(const [scale,edge,z] of [[.28,0,-.008],[.63,0,-.008],[1,.005,-.008],[1,0,-.004],[1,0,.004],[1,.005,.008],[.63,0,.008],[.28,0,.008]]){
   for(let j=0;j<sides;j++){
     const a=(Math.floor(j/8)+j%8/7)*Math.PI/2
     const x=scale*((j<8||j>=24?w-r:r-w)+(r-edge)*Math.cos(a))
     const y=scale*((j<16?h-r:r-h)+(r-edge)*Math.sin(a))
     if(back)pos.push(x,.794+y-.42*x*x,-.234+1.62*x*x+z-.16*y)
     else pos.push(x,.453+z+.36*x*x-.021*Math.exp(-((y+.20)**2)/.00125),-y+.016)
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
 L:frame,
 O:()=>new T.LatheGeometry([[0,-.015],[.492,-.015],[.499,-.012],[.5,-.009],[.5,.012],[.497,.015],[0,.015]].map(v=>new T.Vector2(...v)),64)
}
export function publicPiece(o,make,dye){
 const {role}=o
 const b=make('b'),r=make('r'),c=make('c'),f=make('f'),ring=make('t')
 if(role==='bistro'){
   if(o.t==='chair'){
     make('J')(veneer(o.color===3?'#82492b':o.color===1?'#9b5836':dye),0,0,0,1,1,1)
     make('L')(metal,0,0,0,1,1,1)
     for(const s of [-1,1]){
       for(const [x,z] of [[.247,-.257],[.249,.242]]){
         c(coal,s*x,.008,z,.023,.016,.023)
         c(metal,s*x,.018,z,.021,.011,.021)
       }
       // Grommets bridge the dished shell to the crossrails.
       for(const z of [-.106,.106])c(coal,.128*s,.446,z,.032,.014,.032)
       c(metal,.161*s,.768,-.194,.024,.026,.024,-.46*s,Math.PI/2)
       c(coal,.161*s,.768,-.208,.011,.007,.011,-.46*s,Math.PI/2)
     }
   }else{
     make('M')(coal,0,0,0,1,1,1)
     // 33 mm black edge band, 3 mm exposed veneer above the lip.
     make('O')(coal,0,.731,0,1,.96,1)
     make('O')(ash,0,.747,0,.993,.2,.993)
     c(coal,0,.064,0,.087,.019,.087)
     c(metal,0,.072,0,.081,.003,.081)
     for(const s of [-1,1])for(const t of [-1,1])
       c(metal,s*.073,.696,t*.073,.012,.008,.012)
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
   for(let j=0;j<3;j++){
     const x=(j-1)*.39
     r(coal,x,.767,.19,.382,.161,.161)
     b(linen('#303131'),x,.767,.27,.34,.118,.008)
     b(metal,x+.129,.734,.275,.04,.008,.003)
   }
 }else if(['welcome','checkin','machine','pantry','serve'].includes(role)){
   const floor=Number(o.id?.split('-')[0])||1
   const cream=powder(['#cbc6bc','#cbc6bc','#d2c8b7','#647b77','#795547','#4d5964','#aca08b'][floor]||'#cbc6bc')
   const desk=role==='welcome',island=role==='serve',low=role==='checkin',w=desk||island?2.2:1.8
   const H=low?.83:desk||island?1.05:.932
   const staff=desk||island||low?-1:1
   b(coal,0,.052,0,w-.15,.104,.56)
   b(island||low?malt:stone,0,H*.5,.01,w-.042,H-.099,.658)
   if(island)make('B')(veneer('#cda779'),0,H-.029,0,1,1,1)
   else r(stone,0,H-.025,0,w,.05,.72)
   if(island){
     r(coal,0,H-.061,0,w-.09,.022,.63)
     b(metal,0,.099,.302,w-.113,.046,.017)
     // Rolled tray, porcelain saucers and a slotted napkin dispenser.
     r(malt,.31,H+.011,-.078,.606,.022,.293)
     for(const z of [-.216,.061])b(malt,.31,H+.029,z,.604,.025,.014)
     for(const x of [.126,.315,.501])for(let i=0;i<3;i++){
       c(cream,x,H+.026+i*.009,-.078,.15,.008,.15)
       ring(cream,x,H+.032+i*.009,-.078,.154,.154,.03,0,Math.PI/2)
     }
     r(metal,.847,H+.089,-.04,.205,.178,.158)
     b(coal,.847,H+.179,-.04,.144,.004,.046)
     b(cream,.847,H+.201,-.04,.129,.054,.021,0,.18)
     b(cream,.847,H+.22,-.031,.137,.025,.005,0,.68)
   }
   if(staff<0){
     // Set the counter front into a shadow rebate. Keep the centre
     // quiet and restrict the reeded timber to the two corner returns.
     const finish=island?ash:desk?stone:malt
     const width=w-.49
     for(const side of [-1,1]){
       b(finish,side*width*.25,H*.49,.345,width*.5-.005,H-.22,.016)
       for(let j=0;j<5;j++)b(malt,side*(width*.5+.026+j*.039),H*.49,.345,.028,H-.22,.023)
       b(metal,side*(width*.5+.004),H*.49,.348,.005,H-.22,.017)
     }
     b(coal,0,H-.075,.342,w-.108,.035,.02)
     b('!#ffebc9',0,H-.09,.348,w-.133,.009,.016)
   }
   const pitch=(w-.08)/3
   b(coal,0,H*.48,staff*.342,w-.072,H-.204,.014)
   for(let j=-1;j<=1;j++){
     const x=j*pitch
     b(cream,x,H*.482,staff*.351,pitch-.005,H-.219,.014)
     b(metal,x,H-.131,staff*.354,pitch-.019,.005,.012)
   }
   if(desk){
     b(coal,-.11,H+.012,0,.24,.024,.19)
     b(metal,-.11,H+.156,0,.049,.289,.039)
     r(coal,-.11,H+.306,0,.647,.378,.037)
     make('m1')('!#ffffff',-.11,H+.306,-.022,.622,.349,1,Math.PI)
     b(coal,-.16,H+.011,-.223,.43,.022,.13)
     // Customer-facing sign holder and document slot.
     b(metal,.63,H+.009,.135,.356,.018,.089)
     b(coal,.63,H+.109,.135,.31,.191,.018,0,-.12)
     b(cream,.63,H+.111,.145,.284,.162,.003,0,-.12)
     for(let j=0;j<3;j++)b(malt,.63,H+.13-.016*j,.145+.002*j,.14-.032*j,.004,.004,0,-.12)
     b(coal,.388,H+.003,-.197,.255,.006,.088)
     b(metal,.388,H+.007,-.197,.222,.003,.008)
     c(metal,-.875,H+.21,.06,.019,.42,.019)
     c(coal,-.875,H+.012,.06,.174,.024,.174)
     f(cream,-.875,H+.444,.06,.231,.148,.231)
     c('!#fff1c8',-.875,H+.374,.06,.218,.019,.218)
   }else if(low||island){
     r(coal,-.51,H+.033,.031,.174,.066,.213)
     r('!#82c4be',-.51,H+.069,.031,.139,.009,.123)
     if(low)for(let j=0;j<4;j++)b(cream,.424,H+.005+j*.008,.1,.224,.009,.158,.08*j)
     else{
       // A tablet stand fixed to the cashier end of the bar.
       b(metal,-.51,H+.118,-.076,.042,.212,.034)
       r(coal,-.51,H+.239,-.068,.295,.185,.026,0,-.25)
       b(powder('#354142'),-.51,H+.236,-.083,.271,.161,.005,0,-.25)
     }
   }else if(role==='machine'){
     // Full-height splashback and concealed task strip over the machine.
     b(cream,0,H+.425,-.341,1.794,.852,.035)
     for(let j=-1;j<=1;j++){
       const x=.594*j
       b(malt,x,H+1.211,-.145,.593,.729,.417)
       b(cream,x,H+1.223,.073,.586,.699,.024)
       b(coal,x,H+.861,.069,.582,.012,.021)
     }
     b('!#ffe4b9',0,H+.842,.036,1.732,.011,.019)
     r(metal,-.141,H+.304,-.173,.888,.552,.286)
     r(metal,-.141,H+.563,.019,.898,.042,.516)
     for(const x of [-.55,.266]){
       c(metal,x,H+.622,-.132,.014,.078,.014)
       c(metal,x,H+.622,.168,.014,.078,.014)
       b(metal,x,H+.664,.018,.014,.013,.314)
     }
     for(const z of [-.132,.168])b(metal,-.141,H+.664,z,.818,.013,.014)
     for(let i=0;i<5;i++){
       const x=-.444+.15*i
       f(cream,x,H+.619,.009,.105,.07,.105,0,Math.PI)
       ring(cream,x+.053,H+.619,.009,.046,.052,.045)
     }
     r(coal,-.141,H+.04,.048,.896,.08,.494)
     r(malt,-.141,H+.471,.107,.871,.143,.312)
     for(let j=-5;j<=5;j++)b(metal,-.14+j*.068,H+.083,.136,.019,.006,.241)
     for(const s of [-1,1]){
       const x=-.141+.37*s
       c(coal,x,H+.47,.267,.09,.028,.09,0,Math.PI/2)
       c(metal,x,H+.47,.283,.068,.017,.068,0,Math.PI/2)
       c(metal,x,H+.308,.188,.021,.231,.021,0,-.24)
       c(coal,x,H+.312,.188,.036,.089,.036,0,-.24)
     }
     c(metal,-.171,H+.472,.269,.099,.017,.099,0,Math.PI/2)
     c(cream,-.171,H+.472,.279,.081,.006,.081,0,Math.PI/2)
     b(coal,-.181,H+.482,.283,.004,.039,.004,0,0,.68)
     for(const x of [-.372,-.015]){
       c(metal,x,H+.376,.132,.122,.083,.122)
       c(coal,x+.072,H+.353,.216,.031,.19,.031,.65,Math.PI/2)
       c(metal,x,H+.312,.132,.029,.057,.029)
       c(cream,x,H+.093,.125,.148,.014,.148)
       f(cream,x,H+.148,.125,.101,.096,.101,0,Math.PI)
       c(malt,x,H+.196,.125,.086,.002,.086)
       ring(cream,x+.052,H+.154,.125,.061,.061,.042)
       for(let j=0;j<3;j++)b('!#f3edc7',x+j*.037,H+.496,.266,.022,.014,.007)
     }
     c(coal,.613,H+.209,-.083,.185,.418,.185)
     f(steel('#71634e'),.613,H+.489,-.083,.201,.172,.201,0,Math.PI)
     c(coal,.613,H+.586,-.083,.21,.023,.21)
     c(metal,.613,H+.287,.023,.072,.089,.072)
     c(metal,.613,H+.037,.038,.186,.025,.186)
     b(coal,.613,H+.015,.026,.186,.03,.206)
     for(const x of [-.742,.412]){
       c(metal,x,H+.097,.053,.136,.194,.136)
       c(coal,x,H+.195,.053,.122,.004,.122)
       ring(metal,x+.074,H+.116,.053,.056,.12,.064)
     }
   }else{
     b(malt,0,H+.792,-.295,1.78,1.577,.093)
     for(const s of [-1,1])b(ash,s*.867,H+.803,-.083,.051,1.612,.505)
     for(let j=0;j<4;j++){
       const y=H+.4*j
       b(ash,0,y+.021,-.08,1.691,.042,.507)
       b('!#ffe3bd',0,y+.392,.123,1.639,.018,.018)
       for(let i=0;i<7;i++){
         const x=(i-3)*.204+(j%2?.014:-.014),h=j%2?.212+(i%3)*.024:.124
         if(pantry(make,j,i,x,y+.042,floor))continue
         const mug=i%3?cream:malt
         c(mug,x,y+.042+h/2,-.01,.134,h,.134)
         if(!(j%2)){
           c(powder('#776250'),x,y+.042+h+.0008,-.01,.116,.002,.116)
           ring(mug,x,y+.042+h+.001,-.01,.134,.134,.043,0,Math.PI/2)
         }
         if(j%2){
           c(coal,x,y+.05+h,-.01,.139,.019,.139)
           c(i%2?ash:stone,x,y+.132,-.01,.135,.064,.135)
           b(coal,x,y+.141,.058,.035,.01,.004)
         }
         else ring(mug,x+.079,y+.115,-.01,.073,.082,.081)
       }
     }
     b(ash,0,H+1.619,-.08,1.78,.038,.507)
   }
 }else return false
 return true
}
