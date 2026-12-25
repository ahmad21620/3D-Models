import {Shape} from 'three'
import {mobile,gardenFrame,corridorPanels} from './gallery'
import {gold,ink,white,tones} from './objects'

const walnut='#5c3b28', copper='#97643d', stone='#bdad94'
const lightFor=q=>q.i===2?'!#e8eee8':'!#ffdfa9'

// Keep the 1.72m opening and the existing plaque clear. The reveals sit
// outside the jambs, so none of the decorative layers projects into the door.
function portal(k,q){
 const W=q.w/2,D=q.d/2,beam=3.24*.88
 const wood=q.i===2?'#b68559':walnut
 const light=lightFor(q)
 const edge=Math.min(.46,W-1.08)
 for(const side of [-1,1]){
   const wing=W-.915
   k.box(stone,side*(W-wing*.5),.09,D,wing,.167,.136)
   k.box(gold,side*(W-wing*.5),.179,D,wing,.009,.14)
   for(const face of [-1,1]){
     const z=D+face*.066
     k.box(wood,side*(.91+edge/2),1.585,z,edge,3.17,.029)
     const count=Math.floor(edge/.048)
     for(let j=0;j<count;j++){
       k.box(j%3===0?copper:wood,side*(.91+edge*(j+.5)/count),1.659,z+face*.018,.028,2.973,.013)
     }
     k.box(ink,side*.901,beam*.5,z,.105,beam,.045)
     k.box(gold,side*.868,beam*.5,z+face*.027,.013,beam,.014)
     const x=side*(.891+edge)
     k.box(ink,x,1.56,z+face*.022,.055,2.54,.014)
     k.box(light,x,1.59,z+face*.031,.018,2.42,.006)
   }
   // Satin bronze kick plates conceal the ends of the walnut flutes.
   k.box('#ba9975',side*(.929+edge/2),.12,D,edge+.064,.24,.191)
 }
 for(const face of [-1,1]){
   k.box(ink,0,beam+.028,D+face*.083,1.88,.059,.022)
   k.box(gold,0,beam+.006,D+face*.096,1.81,.011,.006)
 }
 k.box('#b3aa99',0,.024,D,1.698,.049,.21)
 k.box(gold,0,.05,D,1.7,.004,.015)
}

// Three shallow framed panels form a single relief. The sampled skyline
// continues across the frame breaks. Each room has a stable phase and palette.
function relief(k,q,center,width){
 const back=-q.w/2+.134, mid=1.625
 const phase=q.i*.7+Number(q.key.split('-')[1])*.71
 const evening=q.type==='lounge'||q.type==='cafe'||q.type==='reception'
 const colors=evening?['#403434','#ac6648','#965844','#5c3b28']:
   q.i===2?['#dae0d6','#819795','#395751','#263d46']:
   ['#dfcdb1','#a18e76','#456763','#263d3f']
 const panel=width/3-.044,H=Math.min(1.48,panel*1.52)
 const face=(c,x,y,z,w,h,d)=>k.box(c,back+x,mid+y,center+z,w,h,d)
 for(let j=-1;j<=1;j++){
   const z=j*width/3
   face(ink,.022,0,z,.044,H+.038,panel+.026)
   face(gold,.046,0,z,.009,H+.012,panel+.008)
   face(colors[0],.053,0,z,.008,H,panel)
   // The relief casts real shadows rather than relying on a printed texture.
   if(j===0){
     k.cyl(evening?'#e4b958':gold,back+.063,mid+H*.223,center+panel*.105,H*.275,.011,H*.275,0,0,Math.PI/2)
     k.put('t',gold,back+.066,mid+H*.223,center+panel*.105,H*.337,H*.337,.028,Math.PI/2)
   }
   for(let i=-3;i<=3;i++)face(gold,.104,-.434*H,z+panel*i/7,.009,.009,panel*.064)
   face(ink,.069,-H*.5-.017,z,.091,.029,panel+.024)
 }
 // Cut each contour as a continuous strip with a real return at the edges.
 const profiles=[
   t=>.525+.103*Math.sin(t*12+phase)+.059*Math.cos(t*23+phase)+.02*Math.sin(t*71),
   t=>.36+.065*Math.sin(t*19-phase)+.055*Math.cos(t*8),
   t=>.16+.041*Math.cos(t*10+phase)
 ]
 profiles.forEach((height,n)=>{
   const shapes=[-1,0,1].map(j=>{
     const shape=new Shape(),start=j*width/3-panel/2
     shape.moveTo(-start,0)
     for(let i=0;i<=52;i++){
       const z=start+panel*i/52
       shape.lineTo(-z,H*height(z/width))
     }
     shape.lineTo(-start-panel,0)
     shape.closePath()
     return shape
   })
   k.relief('h'+q.key+'-'+n,shapes,colors[n+1],back+.057+.016*n,mid-H/2,center)
 })
 // Concealed light trough above the composition.
 face(walnut,.065,.969,0,.126,.069,width+.11)
 face(lightFor(q),.09,.931,0,.055,.01,width-.03)
}

function textiles(k,q){
 const W=q.w/2,D=q.d/2
 const fabric=q.type==='office'?tones[q.i%2?0:5]:q.type==='gallery'?tones[2]:tones[4]
 const n=q.type==='office'?5:3
 const span=Math.min(q.d*.63,4.35),unit=span/n
 for(let j=0;j<n;j++){
   const z=(j-(n-1)/2)*unit
   k.box(ink,-W+.154,1.65,z,.04,1.536,unit-.022)
   k.box(fabric,-W+.181,1.65,z,.046,1.515,unit-.037)
   for(let i=0;i<6;i++){
     const len=.21+.71*(.5+.5*Math.sin((j*6+i)*.272+q.i))+.135*Math.sin(i*.65)
     const offset=z+unit*(i-2.5)/7
     k.box(i===2?gold:'#bca789',-W+.21,1.65,offset,.017,len,.018)
   }
 }
 k.box(walnut,-W+.172,.845,0,.082,.041,span+.066)
 k.box(gold,-W+.214,.848,0,.008,.01,span+.051)
}

// Cope the acoustic rafts around the perimeter and leave the centre clear
// for the user's suspended fixtures. Open zones have no added walls.
function ceiling(k,q){
 const W=q.w/2,D=q.d/2
 const light=lightFor(q)
 const stoneTone=q.i===2?'#f0ede3':'#e2d9bf'
 k.box(stoneTone,0,3.3,0,q.w,.11,q.d)
 const columns=Math.max(2,Math.round(q.w/1.26)),rows=Math.max(2,Math.round(q.d/1.26))
 const sx=(q.w-.52)/columns,sz=(q.d-.43)/rows
 for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
   const x=(i-(columns-1)/2)*sx,z=(j-(rows-1)/2)*sz
   k.box((i+j)%3===0?'#d8cdbb':stoneTone,x,3.238,z,sx-.014,.019,sz-.014)
 }
 for(const side of [-1,1]){
   k.box(ink,side*(W-.19),3.225,0,.117,.023,q.d-.16)
   k.box('#ad9b81',0,3.225,side*(D-.115),q.w-.32,.024,.048)
   const x=side*W*.61,Z=D-.56,len=Math.min(1.156,q.w*.27)
   k.box('#c3b9a5',x,3.221,Z,len+.063,.027,.194)
   k.box(ink,x,3.205,Z,len,.014,.154)
   for(let j=-2;j<=2;j++)k.box('#acaa9d',x,3.195,Z+.029*j,len,.02,.012)
   k.cyl(ink,x,3.219,-D+.57,.137,.025,.137)
   k.cyl('#ad9b81',x,3.204,-D+.57,.109,.011,.109)
   k.cyl('#ccb890',x,3.198,-D+.57,.079,.005,.079)
   k.box(light,side*(W-.218),3.209,0,.019,.012,q.d-.42)
 }
}

function openZone(k,q,walk){
 const W=q.w/2,D=q.d/2
 const reception=q.type==='foyer'||q.type==='forum'
 const rim=reception?gold:q.type==='garden'?tones[0]:ink
 for(const sign of [-1,1]){
   k.box(rim,sign*(W-.12),.043,0,.033,.007,q.d-.19)
   k.box(rim,0,.043,sign*(D-.12),q.w-.28,.007,.033)
   k.box('#bdad94',sign*(W-.23),.042,0,.109,.005,q.d-.4)
   k.box('#bdad94',0,.042,sign*(D-.23),q.w-.56,.005,.109)
 }
 if(!walk)return
 if(q.type==='foyer')mobile(k,q)
 if(q.type==='garden')gardenFrame(k,q)
 const bars=Math.min(52,Math.ceil(q.w/.245))
 const span=q.w-.67
 for(let j=0;j<bars;j++){
   const x=((j+.5)/bars-.5)*span
   k.box(q.i===2?'#c4966e':walnut,x,3.13,0,.053,.169,q.d-.78)
 }
 for(const side of [-1,1]){
   const z=side*(D-.41)
   k.box(ink,0,3.122,z,span+.14,.105,.139)
   k.box(lightFor(q),0,3.061,z,span-.26,.019,.051)
 }
}

export function joinery(k,q,walk){
 const W=q.w/2,D=q.d/2
 if(q.open){openZone(k,q,walk);return}
 const service=['garage','bike','service'].includes(q.type)
 if(walk){
   if(q.type!=='garage'){portal(k,q);corridorPanels(k,q)}
   ceiling(k,q)
   if(!service){
     for(const side of [-1,1]){
       k.box(stone,side*(W-.155),.138,0,.034,.186,q.d-.188)
       k.box(gold,side*(W-.156),.237,0,.039,.011,q.d-.188)
     }
     const panelCount=Math.ceil(q.d/1.38)
     for(let i=1;i<panelCount;i++){
       const z=-D+i*q.d/panelCount
       k.box('#58463a',-W+.14,1.69,z,.016,2.91,.013)
     }
     if(['meeting','lounge','cafe','reception'].includes(q.type))relief(k,q,.08,Math.min(q.d*.595,3.42))
     else textiles(k,q)
   }
 }
 if(!service){
   const end=q.d-.22,n=Math.round(end/(q.i===2?.085:.113))
   k.box(walnut,W-.145,1.588,0,.028,2.71,end)
   for(let j=0;j<n;j++){
     const color=q.i===2?'#c4966e':j%4===0?'#814f33':copper
     k.box(color,W-.173,1.588,end*((j+.5)/n-.5),.06,2.71,end/n*.73)
   }
   k.box('#6a533d',W-.19,3.082,0,.125,.23,end)
   k.box(lightFor(q),W-.201,2.953,0,.13,.025,end)
   if(!walk)k.box(stone,W-.159,.138,0,.042,.19,end)
 }
}
