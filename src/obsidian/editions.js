import * as T from 'three'
import {steel,powder,veneer,linen} from './finishLibrary'

// Each batch has one print stock and a per-instance plate number. The
// twelve-pixel bleed stays outside the mount even at shallow angles.
let stock,pending
export function prepareEditions(){
 if(typeof Image==='undefined')return
 if(!pending){
   const image=new Image()
   stock=new T.Texture(image)
   stock.colorSpace=T.SRGBColorSpace
   stock.anisotropy=4
   image.src='/finishes/editions.webp'
   pending=image.decode().then(()=>{
     stock.needsUpdate=true
     window.dispatchEvent(new Event('vesper:finish-ready'))
   }).catch(()=>{stock=null})
 }
 return pending
}
export function printStock(){
 prepareEditions()
 return stock
}
export const plate=i=>({tint:'#ffffff',plate:i})
export const sequence=[0,5,11,4,8,2,7,10,6,1,14,9,3]
export const numberFor=id=>[...String(id)].reduce((s,c)=>(s*31+c.charCodeAt(0))>>>0,0)
const brass=steel('#b49461'),ebony=powder('#242628'),oak=veneer('#946643')

// Work in the picture's own coordinates. Positive depth always faces
// the viewer, also on the corridor side of an angled office partition.
function hanging(k,x,y,z,yaw,w,h,id,lit=false){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 const box=(color,u,v,t,W,H,D)=>k.box(color,x+u*c+s*t,y+v,z+c*t-s*u,W,H,D,yaw)
 const timber=id%3===0?oak:ebony
 box(timber,0,0,.022,w,h,.044)
 box(brass,0,0,.045,w-.034,h-.034,.005)
 box('#f3eee1',0,0,.049,w-.045,h-.045,.006)
 const border=Math.min(w,h)*.081
 k.put('a',plate(id),x+s*.053,y+.009,z+c*.053,w-border*2,h-border*2,1,yaw)
 for(const dir of [-1,1]){
   box(timber,dir*(w-.021)/2,0,.054,.021,h,.031)
   box(timber,0,dir*(h-.021)/2,.054,w-.042,.021,.031)
 }
 if(lit){
   const v=h*.5+.116
   for(const side of [-1,1])box(brass,side*w*.159,v,.092,.019,.016,.184)
   box(brass,0,v,.18,w*.5,.034,.045)
   box('!#ffebb6',0,v-.019,.178,w*.47,.007,.026)
 }
}

// Keep the glass edges, the door opening and wall-mounted user lamps clear.
export function collection(k,q,rear,lights){
 if(!q.i||q.open||q.key==='1-0'||q.type==='service')return
 const W=q.w/2,D=q.d/2,depth=D-rear,mid=(D+rear)*.5
 const seed=q.i*17+Number(q.key.split('-')[1])*7
 const wall=(z,w)=>!lights.some(l=>l.p===4&&Math.abs(z-l.z)<w*.5+.31)
 // Reserve the fixed triptychs and the freestanding gallery panels
 // before choosing work for adjoining walls. A sconce can hide a print
 // without reshuffling the others during an edit.
 const social=q.type==='lounge'
 const triptych=q.type==='reception'?[4,6,5]:q.type==='meeting'&&q.key!=='3-1'?[8,14,10]:null
 const used=new Set(triptych)
 if(q.type==='gallery'){
   const start=q.i*3+Number(q.key.split('-')[1])
   for(let j=0;j<Math.floor(q.w/1.82);j++)used.add(sequence[(start+j)%sequence.length])
 }
 function select(id){
   let i=sequence.indexOf(id)
   for(let n=0;n<sequence.length&&used.has(id);n++)id=sequence[++i%sequence.length]
   used.add(id)
   return id
 }
 if(q.type==='office'||q.type==='meeting'||social||q.type==='gallery'){
   const at=social?D-1.42:mid
   const span=social?1.8:Math.min(3.43,depth-1.55)
   const count=social?1:q.key==='3-1'?2:q.name==='Boardroom'||seed%3===1?3:seed%3===0?2:1
   const width=count===1?Math.min(span,2.25):span/count-.105
   const index=seed%sequence.length
   for(let j=0;j<count;j++){
     const z=at+(j-(count-1)*.5)*span/count
     const family=[[4,6,5],[2,0,3],[8,14,10],[4,7,5]][Math.floor(seed/3)%4]
     const id=select(q.key==='3-1'?[10,8][j]:q.type==='gallery'?[11,9,3][j]:count===3?family[j]:sequence[(index+3*j)%sequence.length])
     if(!wall(z,width))continue
     hanging(k,W-.193,1.678,z,-Math.PI/2,width,count===1?1.29:1.415,id,count===1)
   }
 }
 // The two wings at a doorway are intentionally different. Keep the
 // thinner ensemble on the side with a short return.
 if(q.w>=6.8){
   const side=seed%2?1:-1
   const x=(W+1.15)*.5
   const w=Math.min(1.38,(W-1.63)*.64)
   const pair=W>4.5
   for(let j=0;j<=(pair?1:0);j++){
     const offset=pair?(j-.5)*(w+.129):0
     hanging(k,x*side+offset,1.621,D+.094,0,w,1.488,select(sequence[(seed+5*j)%sequence.length]))
   }
   if(social||q.type==='office'||q.type==='reception'){
     hanging(k,-side*x,1.766,D-.094,Math.PI,Math.min(W-1.78,1.95),1.146,select(sequence[(seed+2)%sequence.length]),true)
   }
 }
 if(triptych){
   const gallery=q.type==='reception'
   for(let j=-1;j<=1;j++){
     const z=mid+j*(gallery?1.66:1.09)
     hanging(k,-W+.214,1.89,z,Math.PI/2,gallery?1.47:.91,1.257,triptych[j+1])
   }
 }
}

// Wall-mounted folios. The index and spacing follow the cork and enamel
// panels in interiorFit, including the narrower study variant.
export function pinUp(k,origin,mid,field,end,sign,seed){
 const x=origin+.047
 const add=(id,y,z,w,h)=>k.put('a',plate(id),x,y,mid+z,w,h,1,Math.PI/2)
 add(12,1.712+Math.sin(seed)*.073,-sign*(end*.5+.183),.569,.397)
 add(13,1.395,-sign*(end*.5-.088),.396,.264)
 add(15,1.758,sign*(field*.5-.14),Math.min(1.18,end-.56),.73)
 for(let j=0;j<3;j++){
   const z=mid+sign*(field*.5+end*.36)
   k.box(linen(['#ecca87','#c48b72','#95afa0'][j]),x,1.385+.257*j,z,.006,.196,.183)
   k.box(brass,x+.005,1.458+.257*j,z,.008,.023,.022)
 }
}

// An interior finish study, on the return opposite the framed piece.
// The front of the portal lining is 94 mm from the partition centre.
export function materialStudy(k,q){
 if(!q.i||q.open||q.type!=='office'||q.w<6.8)return
 const seed=q.i*17+Number(q.key.split('-')[1])*7
 const side=seed%2?1:-1
 const x=side*(q.w*.25+.5),z=q.d*.5-.094
 const width=Math.min(2.42,q.w*.5-1.74)
 const b=(c,u,y,d,w,h,t)=>k.box(c,x-u,y,z-d,w,h,t)
 const sheet=(id,u,y,w,h,t)=>k.put('a',plate(id),x-u,y,z-t,w,h,1,Math.PI)
 const brassPin=steel('#c6aa75')
 b(ebony,0,1.691,.013,width,1.064,.026)
 b(oak,0,1.691,.028,width-.026,1.044,.009)
 b(linen(seed%3===0?'#687474':'#aa967c'),0,1.691,.036,width-.058,1.012,.011)
 // Pinned site study, then loose elevations under two stationery clips.
 const start=-width*.5+.108
 b('#e5dfce',start+.336,1.82,.044,.694,.511,.005)
 sheet(12,start+.336,1.815,.655,.46,.047)
 b('#e8e4da',start+.474,1.423,.05,.488,.313,.006)
 sheet(13,start+.474,1.422,.439,.276,.054)
 for(const u of [start+.085,start+.585])b(brassPin,u,2.074,.052,.045,.024,.013)
 b(ebony,start+.48,1.573,.057,.063,.029,.012)
 const linenSamples=['#6c8380','#b05c39','#ddc9ae','#b29175','#51636c']
 const swatches=[oak,veneer('#7a4935'),brass,ebony,...linenSamples.map(linen)]
 const span=width-.977,n=Math.floor(span/.21),step=span/n
 for(let j=0;j<n;j++){
   const u=width*.5-.091-step*(j+.5)
   for(let i=0;i<2;i++){
     const y=1.542+i*.379
     const c=swatches[(seed+3*j+5*i)%swatches.length]
     b('#e1d9cc',u,y,.047,step-.021,.341,.011)
     b(c,u,y+.018,.062,step-.038,.269,.024)
     b(ebony,u-.018,y-.142,.054,.068,.007,.004)
     b(brassPin,u,y+.151,.076,.031,.023,.009)
   }
 }
 b(ebony,0,1.181,.072,width+.026,.021,.149)
 for(let j=0;j<3;j++)b([ebony,brass,oak][j],.262+j*.168,1.199,.109,.131,.015,.013)
}
