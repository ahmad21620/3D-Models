import {ceilingKit,fittedCeiling,pinboard,feltWall,wallLining} from './interiorFit'
import {liftCeiling} from './arrival'
import {veneer,steel,concrete,pile,linen} from './finishLibrary'
import {Shape} from 'three'
import {cafeScreen,receptionScreen,transom} from './enclosure'
import {mobile,gardenFrame} from './gallery'
import {gold,ink} from './objects'

const walnut=veneer('#5c3b28'), copper=veneer('#97643d'), stone=concrete('#bdad94')
const lightFor=q=>q.i===2?'!#e8eee8':'!#ffdfa9'

// The return uses full-sized stone or veneer leaves on both sides of the
// opening, with separate jamb seals, veneer lipping and a recessed diffuser.
// No part enters the original opening or sits in front of the room sign.
function portal(k,q){
 const W=q.w/2,D=q.d/2,beam=3.24*.88
 const utility=q.i===0||['service','bike'].includes(q.type)
 const social=['reception','gallery','lounge'].includes(q.type)
 const hardwood=q.i===2?veneer('#b69770'):veneer('#825e44')
 const frame=utility?steel('#91928c'):steel('#b8a185')
 const facing=utility?concrete('#b8b8b0'):hardwood
 const pull=utility?.122:social?.334:.237
 const start=.959+pull,end=W-.199,width=end-start
 const light=utility?'!#edf2f0':'!#ffebc9'
 for(const side of [-1,1]){
   const wing=W-.915
   k.box(stone,side*(W-wing*.5),.09,D,wing,.167,.136)
   k.box(gold,side*(W-wing*.5),.179,D,wing,.009,.14)
   for(const face of [-1,1]){
     const b=(c,u,y,z,w,h,d)=>k.box(c,side*u,y,D+face*z,w,h,d)
     // Stand the stop clear of the facing and return the cap past
     // the substrate. Even a narrow shared edge shimmers along the hall.
     b(ink,.906,beam*.5,.071,.096,beam,.045)
     b(frame,.881,beam*.5,.093,.037,beam,.011)
     b(facing,.95+pull/2,1.687,.07,pull,2.994,.037)
     b(frame,.95+pull,1.683,.079,.011,2.984,.041)
     if(!utility){
       b(ink,.974,1.614,.091,.032,2.52,.012)
       b(light,.974,1.614,.098,.009,2.493,.004)
     }
     if(width<.18)continue
     const n=Math.ceil(width/(social?1.31:1.13)),pitch=width/n
     const x=(start+end)/2
     // Pale honed slabs outside, warm acoustic finish towards work areas.
     b('#51483e',x,1.677,.063,width,2.976,.021)
     for(let j=0;j<n;j++){
       const at=start+pitch*(j+.5)
       const pale=(j+q.i)%3===0
       const panel=utility?concrete('#bbbcb6'):face===1?
         concrete(pale?'#c9bbaa':'#c4b8a7'):social||q.type==='meeting'?
         veneer(pale?'#916f53':'#89684d'):linen(pale?'#c7c1af':'#c4bfaf')
       b(panel,at,1.624,.083,pitch-.006,2.855,.022)
       if(social&&j===0)b(frame,at-pitch*.5+.024,1.624,.096,.008,2.853,.006)
     }
     b(facing,x,3.126,.087,width+.008,.127,.072)
     b(ink,x,3.055,.097,width-.024,.018,.043)
     if(!utility)b(light,x,3.045,.1,width-.081,.004,.014)
   }
   k.box(frame,side*(.95+pull/2),.12,D,pull+.024,.24,.191)
 }
 for(const face of [-1,1]){
   k.box(ink,0,beam+.039,D+face*.089,1.88,.059,.022)
   k.box(frame,0,beam+.019,D+face*.105,1.81,.011,.006)
 }
 k.box(concrete('#b3aa99'),0,.0195,D+.0525,1.698,.039,.105)
 k.box(gold,0,.03925,D+.0525,1.7,.0005,.015)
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

// A framed acoustic triptych. Individual cut felt ribs have real depth
// and occlude one another at the oblique angles along the side aisle.
function textileStudy(k,q){
 const frame=-q.w/2+.152
 const mid=1.625,width=1.06,height=1.42
 for(const j of [-1,0,1]){
   const z=j*1.1
   k.box(ink,frame,mid,z,.036,height+.046,width+.043)
   k.box(steel('#614631'),frame+.025,mid,z,.015,height+.023,width+.022)
   k.box(pile('#b2a390'),frame+.039,mid,z,.014,height,width)
   for(const s of [-1,1]){
     k.box(veneer('#aa7953'),frame+.048,mid+s*(height*.5+.011),z,.035,.02,width+.044)
     k.box(veneer('#aa7953'),frame+.048,mid,z+s*(width*.5+.012),.035,height+.006,.021)
   }
 }
 const ribbons=[[],[],[],[]]
 // Each rib follows the same smoothly changing field across frame breaks.
 for(const j of [-1,0,1])for(let row=0;row<32;row++){
   const v=(row+.5)/32
   const outline=new Shape()
   const point=(i,sign)=>{
     const x=width*(i/24-.5)*.98+j*1.1
     const t=v+.0093*sign
     const y=(t-.5)*1.38+Math.sin(t*Math.PI)*(
       .197*Math.sin(x*2.7+v*.93)+.103*Math.cos(4.93*x-2.2*v)+.047*Math.sin(6.6*x+v*1.8))
     return [-x,y]
   }
   outline.moveTo(...point(0,-1))
   for(let i=1;i<=24;i++)outline.lineTo(...point(i,-1))
   for(let i=24;i>=0;i--)outline.lineTo(...point(i,1))
   outline.closePath()
   ribbons[row<9?0:row<18?1:row<21?2:3].push(outline)
 }
 const colors=['#395751','#7b8862','#ae5a39','#bca789']
 ribbons.forEach((g,i)=>k.relief('h'+q.key+'-felt-'+i,g,linen(colors[i]),frame+.045,mid,0))
 k.box(walnut,frame+.058,2.573,0,.135,.063,3.407)
 k.box(lightFor(q),frame+.079,2.537,0,.062,.009,3.28)
}

// Cope the acoustic rafts around the perimeter and leave the centre clear
// for the user's suspended fixtures. Open zones have no added walls.
function ceiling(k,q){
 const W=q.w/2,D=q.d/2
 const light=lightFor(q)
 const stoneTone=q.i===2?'#e4e3de':'#dddcd5'
 k.box('#6a6860',0,3.248,0,q.w,.016,q.d)
 const columns=Math.max(2,Math.round(q.w/1.26)),rows=Math.max(2,Math.round(q.d/1.26))
 const sx=(q.w-.52)/columns,sz=(q.d-.43)/rows
 for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
   const x=(i-(columns-1)/2)*sx,z=(j-(rows-1)/2)*sz
   k.box((i+j)%3===0?'#d9d8d1':stoneTone,x,3.238,z,sx-.014,.019,sz-.014)
 }
 for(const side of [-1,1]){
   k.box(ink,side*(W-.19),3.225,0,.117,.023,q.d-.16)
   k.box('#ad9b81',0,3.225,side*(D-.115),q.w-.502,.024,.048)
   const x=side*W*.61,Z=D-.56,len=Math.min(1.156,q.w*.27)
   k.box('#c3b9a5',x,3.221,Z,len+.063,.027,.194)
   k.box(ink,x,3.205,Z,len,.014,.154)
   for(let j=-2;j<=2;j++)k.box('#acaa9d',x,3.195,Z+.029*j,len-.038,.02,.012)
   k.cyl(ink,x,3.219,-D+.57,.137,.025,.137)
   k.cyl('#ad9b81',x,3.204,-D+.57,.109,.011,.109)
   k.cyl('#ccb890',x,3.198,-D+.57,.079,.005,.079)
   k.box(light,side*(W-.218),3.209,0,.019,.012,q.d-.42)
 }
}

function openZone(k,q,walk,run){
 const D=q.d/2
 if(!walk)return
 if(q.key==='1-13')return liftCeiling(k)
 if(['forum','gallery','lounge'].includes(q.type))return fittedCeiling(run,q,-D)
 if(q.type==='foyer')mobile(k,q)
 if(q.type==='garden'){
   gardenFrame(k,q)
   for(const side of [-1,1]){
     const x=side*q.w*.265+(side>0?-.44:.123)
     for(const edge of [-1,1]){
       run(walnut,x+edge*2.636,3.124,0,.12,.171,5.25)
       run(gold,x+edge*2.636,3.033,0,.081,.017,5.18)
     }
     for(let j=-10;j<=10;j++)run(veneer('#b88a5a'),x,3.187,j*.241,5.256,.112,.076)
   }
   return
 }
 const bars=Math.min(52,Math.ceil(q.w/.245))
 const span=q.w-.67
 for(let j=0;j<bars;j++){
   const x=((j+.5)/bars-.5)*span
   run(q.i===2?veneer('#c4966e'):walnut,x,3.13,0,.053,.169,q.d-.78)
 }
 for(const side of [-1,1]){
   const z=side*(D-.41)
   run(ink,0,3.122,z,span+.14,.105,.139)
   run(lightFor(q),0,3.061,z,span-.26,.019,.051)
 }
}

// Open-cell aluminium, laid out on whole modules so the light trays
// replace individual cells. Keep all components in the existing box batches.
function cafeCeiling(k,q,rear){
 const W=q.w/2,D=q.d/2
 const edge=.73
 const left=-W+.21,right=W-edge,front=D-.091,back=rear+.15
 const w=right-left,d=front-back,x=(left+right)/2,z=(front+back)/2
 const nx=Math.round(w/.1),nz=Math.round(d/.1),dx=w/nx,dz=d/nz
 const grid=k.grid||k.box,blade='#c3ced7'
 grid('#303c47',0,3.214,z,q.w-.28,.022,d+.018)
 for(let i=0;i<=nx;i++)grid(blade,left+dx*i,3.181,z,.008,.044,d)
 for(let i=0;i<=nz;i++)grid(blade,x,3.1815,back+dz*i,w,.043,.008)
 const margin=n=>((n-1)%10)*.5
 for(let i=Math.ceil(margin(nx));i<nx;i+=10){
   for(let j=Math.ceil(margin(nz));j<nz;j+=10){
     const u=left+(i+.5)*dx,v=back+(j+.5)*dz
     k.box('#81909b',u,3.177,v,.046,.048,dz-.01)
     k.box('!#fbfdff',u,3.145,v,.031,.023,dz-.018)
   }
 }
 // The deeper tray over the service wall carries a continuous diffuser.
 const trim=veneer('#a67149')
 k.box(trim,0,3.097,back-.048,q.w-.27,.24,.1)
 k.box(trim,-W+.174,3.087,z,.082,.256,d)
 k.box(trim,right+edge/2-.067,3.065,z,edge-.134,.295,d)
 k.box('#6c4931',right+.018,2.915,z,.036,.014,d)
 k.box('#83644c',right+.266,2.91,z,.411,.02,d-.08)
 k.box('!#fff0d9',right+.266,2.896,z,.385,.011,d-.105)
}

function cafePanels(k,q,walk,rear){
 const mid=(rear+q.d/2-.09)*.5,depth=q.d/2-.09-rear
 for(const sign of walk?[-1,1]:[1]){
   const x=sign*(q.w/2-.146),count=6,bay=depth/count
   k.box('#674932',x,1.58,mid,.022,2.77,depth)
   for(let j=0;j<count;j++){
     const tint=sign>0?veneer(j%2?'#b98a5e':'#bf9063'):'#e1dace'
     k.box(tint,x-sign*.013,1.58,mid+bay*(j-2.5),.008,2.752,bay-.005)
   }
   k.box(stone,x-sign*.016,.126,mid,.035,.183,depth)
 }
}

export function joinery(k,q,walk,rear=-q.d/2,lights=[]){
 const run=ceilingKit(k,q,lights)
 const W=q.w/2,D=q.d/2
 const service=['garage','bike','service'].includes(q.type)
 if(walk&&service)fittedCeiling(run,q,rear)
 if(walk&&q.i===0){
   const lane=q.type==='garage'
   for(let j=0;j<Math.floor(q.w/2.8);j++){
     const x=-W+1.46+2.8*j
     run(ink,x,3.102,0,.18,.079,q.d-.81)
     run('!#ecf6ff',x,3.048,0,.098,.033,q.d-.97)
     if(lane){
       k.box('#e5b34a',x,.081,-D+.287,1.42,.082,.177)
       for(let s of [-1,1])k.box(ink,x+s*.407,.124,-D+.287,.235,.005,.181)
     }
   }
 }
 if(q.open){
   if(q.i!==0)openZone(k,q,walk,run)
   return
 }
 const midZ=(rear+D)/2,spanZ=D-rear
 if(cafeScreen(q)){
   if(walk)cafeCeiling(k,q,rear)
   cafePanels(k,q,walk,rear)
   return
 }
 if(walk){
   if(q.type!=='garage')portal(k,q)
   const offset=(rear+D)/2
   const soffit={box:(c,x,y,z,...args)=>k.box(c,x,y,z+offset,...args),cyl:(c,x,y,z,...args)=>k.cyl(c,x,y,z+offset,...args)}
   if(q.type==='cafe'){
     k.box('#445059',0,3.228,midZ,q.w-.03,.032,spanZ-.03)
     for(let j=1;j<(q.w-.07)/.119;j++)k.box('#9da8af',-W+j*.119,3.177,midZ,.009,.071,spanZ)
     for(let j=1;j<(spanZ-.09)/.119;j++)k.box('#9da8af',0,3.177,rear+j*.119,q.w,.071,.009)
     for(let x=-W+.76;x<W-.56;x+=1.19)for(let z=rear+.78;z<D;z+=1.19)
       k.box('!#fffaef',x,3.123,z,.042,.04,.206)
   }else if(!service&&q.i!==0){
     if(q.type==='reception')ceiling(soffit,{...q,d:spanZ})
     else fittedCeiling(run,q,rear)
   }
   if(!service){
     for(const side of [-1,1]){
       k.box(stone,side*(W-.155),.138,midZ,.034,.186,spanZ-.188)
       k.box(gold,side*(W-.156),.237,midZ,.039,.011,spanZ-.188)
     }
     const panelCount=q.type==='meeting'?1:Math.ceil(q.d/1.38)
     for(let i=1;i<panelCount;i++){
       const z=rear+i*spanZ/panelCount
       k.box('#58463a',-W+.14,1.69,z,.016,2.91,.013)
     }
     if(q.key==='3-1')textileStudy(k,q)
     else if(q.type==='office')pinboard(k,q,midZ,spanZ)
     else if(q.type==='meeting')feltWall(k,q,midZ,spanZ)
     else if(['lounge','cafe'].includes(q.type))relief(k,q,.08,Math.min(q.d*.595,3.42))
     else feltWall(k,q,midZ,spanZ)
   }
 }
 if(receptionScreen(q)){
   const {half,bottom,top,inset}=transom
   const x=W-inset,h=top-bottom,y=(bottom+top)*.5
   // Rebated mullions with a narrower satin cap on each face. Match the
   // corridor plinth, then turn the timber reveal into the light trough.
   for(let j=-2;j<=2;j++){
     const z=j*half*.5
     k.box(ink,x,y,z,.144,h,.046)
     for(const face of [-1,1]){
       k.box(steel('#ac9e88'),x+face*.081,y,z,.018,h,.036)
       k.box(steel('#d7b986'),x+face*.092,y,z,.006,h,.013)
     }
   }
   for(const at of [bottom+.022,top-.022]){
     k.box(ink,x,at,0,.142,.044,2*half)
     for(const face of [-1,1])k.box(gold,x+face*.076,at,0,.01,.021,2*half)
   }
   for(const side of [-1,1]){
     for(let j=0;j<6;j++)k.box(veneer(j%2?'#96613b':'#805134'),x,1.58,
       side*(half+.052+j*.053),.18,2.64,.038)
   }
   k.box(stone,x+.081,.145,0,.028,.29,spanZ-.07)
   for(const face of [-1,1]){
     k.box(walnut,x+face*.10,3.073,0,.072,.296,spanZ-.154)
     k.box(lightFor(q),x+face*.101,2.916,0,.066,.016,spanZ-.164)
   }
   return
 }
 if(['office','meeting','gallery','lounge'].includes(q.type)){
   wallLining(k,q,midZ,spanZ)
   if(!walk)k.box(stone,W-.159,.138,midZ,.042,.19,spanZ-.29)
   return
 }
 if(!service){
   const end=spanZ-.22,n=Math.round(end/(q.i===2?.085:.113))
   k.box(walnut,W-.145,1.588,midZ,.028,2.71,end)
   for(let j=0;j<n;j++){
     const color=q.i===2?veneer('#c4966e'):j%4===0?veneer('#814f33'):copper
     k.box(color,W-.173,1.588,midZ+end*((j+.5)/n-.5),.06,2.71,end/n*.73)
   }
   k.box(veneer('#6a533d'),W-.19,3.082,midZ,.125,.23,end)
   k.box(lightFor(q),W-.201,2.953,midZ,.13,.025,end)
   if(!walk)k.box(stone,W-.159, .138,midZ,.042,.19,end)
 }
}
