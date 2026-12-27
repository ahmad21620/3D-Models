import {steel,powder,veneer} from './finishLibrary'
import {plans,world,local,outline,rise} from './plans'

// Distances are in building metres. A plan anchor stays where it was drawn.
// Intersect the rear sightlines with the actual exterior instead of moving a
// suite when the footprint narrows. +z points towards the room's entrance.
export const glazing={sill:.38,head:3.01,transom:2.4,bay:1.55,post:.072}
export const entry={level:1,edge:1,centre:22.6,width:3.2,x:42}
export const cafeScreen=q=>q.key==='1-0'
// Fixed four-light screen on the corridor side of Reception. Dimensions
// are in room coordinates. It remains a collision boundary in travel.js.
export const receptionScreen=q=>q.key==='1-5'
export const transom={half:2.56,bottom:.29,top:2.855,inset:.067}
export const viewWidth=q=>cafeScreen(q)?q.w/2:1
const eps=1e-6
const inside=q=>['gallery','foyer','forum'].includes(q.type)||q.name==='Lounge'
export const hasWindow=q=>q.i>0&&!q.open&&!inside(q)&&q.type!=='garage'

function axes(i){
 const p=outline(i)
 return p.map(([x,z],edge)=>{
   const [u,v]=p[(edge+1)%p.length]
   const length=Math.hypot(u-x,v-z),c=(u-x)/length,s=(v-z)/length
   const at=t=>[x+t*c,z+t*s]
   const along=([X,Z])=>(X-x)*c+(Z-z)*s
   const dist=([X,Z])=>(Z-z)*c-(X-x)*s
   return {i,edge,length,yaw:Math.atan2(-s,c),at,along,dist}
 })
}
const walls=plans.map((_,i)=>axes(i))
const rear=new Map()
function rearFace(q){
 const p=world(q,0,-q.d/2)
 const axis=walls[q.i].find(a=>Math.abs(a.dist(p))<.24&&a.dist(world(q,0,1))-a.dist(world(q,0,0))>.999)
 if(!axis||q.open)return null
 const [x0,z0]=local(q,...axis.at(0)),[x1,z1]=local(q,...axis.at(axis.length))
 const slope=(z1-z0)/(x1-x0)
 const at=x=>z0+(x-x0)*slope
 const left=at(-q.w/2),right=at(q.w/2)
 const from=axis.along(world(q,-q.w/2,left)),to=axis.along(world(q,q.w/2,right))
 return {axis,at,from,to,left,right,width:to-from,yaw:-Math.atan(slope),center:at(0),bays:Math.ceil(q.w/glazing.bay)}
}
for(const q of plans.flat())rear.set(q.key,rearFace(q))
export const rearPlane=q=>rear.get(q.key)
export const rearLimit=q=>{
 const r=rearPlane(q)
 return r?Math.max(r.left,r.right):-q.d/2
}

// An edge is divided once at party walls, solid ends and the entry.
// The same intervals drive the metalwork and the transparent pass.
function divide(axis){
 const {i,edge,length,dist,along}=axis
 const owners=[]
 function add(lo,hi,kind,q){
   lo=Math.max(0,lo);hi=Math.min(length,hi)
   if(hi-lo>eps)owners.push({lo,hi,kind,q})
 }
 if(i===0)add(0,length,'solid')
 else{
   if(i===entry.level&&edge===entry.edge)add(entry.centre-entry.width/2,entry.centre+entry.width/2,'entry')
   for(const q of plans[i]){
     if(q.open)continue
     const f=rearPlane(q)
     if(f?.axis===axis)add(f.from,f.to,hasWindow(q)?'glass':'solid',q)
     for(const side of [-1,1]){
       const p=world(q,side*q.w/2,-q.d/2),b=world(q,side*q.w/2,q.d/2)
       if(Math.abs(dist(p))<eps&&Math.abs(dist(b))<eps)add(Math.min(along(p),along(b)),Math.max(along(p),along(b)),'solid')
     }
   }
 }
 owners.sort((a,b)=>a.lo-b.lo)
 const spans=[]
 let t=0
 for(const o of owners){
   if(o.lo<t-eps)throw Error('Overlapping enclosure spans on floor '+i+', edge '+edge)
   if(o.lo-t>eps)spans.push({lo:t,hi:o.lo,kind:'glass'})
   spans.push({...o,lo:Math.max(o.lo,t)})
   t=o.hi
 }
 if(length-t>eps)spans.push({lo:t,hi:length,kind:'glass'})
 for(const p of spans)if(p.kind==='glass'){
   p.bays=p.q?rearPlane(p.q).bays:Math.ceil((p.hi-p.lo)/2.45)
 }
 return {...axis,spans}
}
export const facades=walls.map(floor=>floor.map(divide))

// Only the common core spans the full party wall. A room's finish is
// independent, so portal culling cannot take away a neighbour's wall.
const shared=new Map()
const sideKey=(q,side)=>q.key+'/'+side
for(const floor of plans)for(const q of floor){
 if(q.open)continue
 for(const side of [-1,1]){
   const [x,z]=world(q,side*q.w/2,0)
   const neighbour=floor.find(r=>r!==q&&!r.open&&Math.abs(r.a-q.a)<eps&&Math.abs(q.d-r.d)<eps&&
     Math.hypot(...world(r,-side*r.w/2,0).map((v,j)=>v-(j?z:x)))<eps)
   if(neighbour)shared.set(sideKey(q,side),neighbour)
 }
}
export const partyWall=(q,s)=>shared.get(sideKey(q,s))

function rails(beam,a,b,bays,post){
 const {sill,transom}=glazing
 beam(powder('#55493f'),a,b,sill/2,sill,.18,.012)
 // A recessed toe, a standing aluminium cover and the glazing gasket.
 // Floor finishes terminate inside the cover, also in the cutaway.
 beam(powder('#312f2d'),a,b,.039,.078,.045,-.089)
 beam(steel('#967c60'),a,b,.081,.006,.037,-.094)
 beam(powder('#62574d'),a,b,.227,.28,.036,-.085)
 beam(steel('#9d876f'),a,b,sill-.006,.012,.22,.006)
 // Cut each transom to the clear opening. Uprights remain uninterrupted.
 const step=(b-a)/bays
 for(let j=0;j<=bays;j++){
   const t=a+step*j
   post(t)
   if(j<bays&&step>glazing.post){
     const u=t+glazing.post/2,v=t+step-glazing.post/2
     beam('#282d2e',u,v,transom,.056,.146)
     beam('#4b4239',u,v,sill+.012,.024,.192,.009)
   }
 }
}
function upright(beam,t){
 const {sill,head,post}=glazing,y=(sill+head)/2,h=head-sill
 beam('#26292a',t-post/2,t+post/2,y,h,.204)
 beam('#9b7851',t-.021,t+.021,y,h,.019,.1115)
}
export function outerWalls(k,i,cutHeight=Infinity){
 // The plan uses the same enclosure cut at waist height.
 const block=(color,x,y,z,w,h,d,yaw=0)=>{
   const low=y-h*.5,high=Math.min(cutHeight,y+h*.5)
   if(high>low+eps)k.box(color,x,(low+high)*.5,z,w,high-low,d,yaw)
 }
 const corners=new Set()
 const height=(rise[i+1]??(rise[i]+3.78))-rise[i]
 for(const {spans,yaw,length,at} of facades[i]){
   const beam=(color,start,end,y,h,d,out=0)=>{
     const [x,z]=at((start+end)/2)
     block(color,x-Math.sin(yaw)*out,y,z-Math.cos(yaw)*out,end-start,h,d,yaw)
   }
   const posts=new Set()
   const post=t=>{
     if(t<eps||length-t<eps){
       const [x,z]=at(t<eps?0:length)
       const key=Math.round(x*1e5)+'/'+Math.round(z*1e5)
       if(!corners.has(key)){
         const {sill,head}=glazing
         block('#26292a',x,(sill+head)/2,z,.177,head-sill,.177)
         corners.add(key)
       }
       return
     }
     const tag=Math.round(t*1e5)
     if(!posts.has(tag)){upright(beam,t);posts.add(tag)}
   }
   for(const {lo,hi,kind,bays} of spans){
     if(kind==='glass')rails(beam,lo,hi,bays,post)
     if(kind==='solid')beam(i?'#47494a':'#766859',lo,hi,glazing.head/2,glazing.head,i?.106:.174,i?.043:0)
   }
   // The old head extended 180 mm under the next floor, its top exactly
   // coplanar with the walking surface. Rebate the inside at the slab
   // edge and land the outer lip underneath the next window's toe.
   const shoulder=height-.026
   beam('#313439',0,length,(shoulder+glazing.head)*.5,shoulder-glazing.head,.36)
   beam('#313439',0,length,height-.013,.026,.203,.0785)
   beam('#a48660',0,length,height-.13,.067,.041,.2005)
 }
 for(const q of plans[i]){
   if(!partyWall(q,1))continue
   const f=rearPlane(q),z0=f?f.right:-q.d/2,z1=q.d/2-.0515
   const [x,z]=world(q,q.w/2,(z0+z1)/2)
   block('#cabbab',x,1.63,z,.204,3.26,z1-z0,q.a)
 }
}

// The cutaway editor has no surrounding shell. Reuse its exact
// opening, including the small rotation at the south face of level 05.
function localWindow(box,q,H){
 const f=rearPlane(q)
 if(!f)return
 const c=Math.cos(f.yaw),s=Math.sin(f.yaw)
 const beam=(color,a,b,y,h,d,out=0)=>{
   const t=(a+b)/2
   box(color,c*t-s*out,y,f.center-s*t-c*out,b-a,h,d,f.yaw)
 }
 rails(beam,-f.width/2,f.width/2,f.bays,t=>upright(beam,t))
 beam('#313439',-f.width/2,f.width/2,(H+glazing.head)/2,H-glazing.head,.29)
}

export function partition(k,q,H=3.24,cut=false,localSpace=false,shell=false){
 if(q.open)return
 const W=q.w/2,D=q.d/2,f=rearPlane(q)
 const walk=shell||localSpace&&!cut
 const box=(color,x,y,z,w,h,d,yaw=0)=>{
   const [X,Z]=localSpace?[x,z]:world(q,x,z)
   k.box(color,X,y,Z,w,h,d,yaw+(localSpace?0:q.a))
 }
 if(hasWindow(q)){
   if(!walk)localWindow(box,q,H)
 }else if(!f||!walk||q.i>0&&inside(q)){
   box('#e1ddce',0,H/2,-D+.065,q.w,H,.13)
 }
 const front=!cut&&q.type!=='garage'
 for(const side of [-1,1]){
   const h=cut&&side<0?.45:H
   const z0=f?f.at(side*W)-.001:-D+.13
   const z1=front?D-.0515:D
   const party=walk&&partyWall(q,side)
   const thickness=party ? .032 : .134
   const color=side===1?'#d8d6cf':'#c9c4ba'
   if(side===1&&receptionScreen(q)){
     const {half,bottom,top,inset}=transom
     const panel=(a,b,low,high,tint=color)=>{
       high=Math.min(high,h)
       if(high>low)box(tint,W-inset,(low+high)*.5,(a+b)*.5,thickness,high-low,b-a)
     }
     panel(z0,-half,0,h)
     panel(half,z1,0,h)
     panel(-half,half,0,bottom,'#a39484')
     panel(-half,half,top,h,'#815538')
   }else box(color,side*(W-.134+thickness/2),h/2,(z0+z1)/2,thickness,h,z1-z0)
   box('#635649',side*(W-.146),.092,(z0+z1)/2,.024,.15,z1-z0)
   if(front){
     const width=W-.9025
     if(cafeScreen(q)){
       const x=side*(W-width*.5)
       if(!localSpace){
         box('#776b5e',x,.057,D,width,.096,.134)
         box('#ae7346',x,H*.94,D,width,H*.12,.16)
         for(const t of [W-.141,.9025+width*.5])box('#83776b',side*t,H*.44,D,.052,H*.88,.119)
         box('#614631',side*.86,H*.44,D,.085,H*.88,.152)
         continue
       }
       const frame=powder('#c4bcb0'),cap=steel('#dad7cd'),seal='#564e43'
       const head=H*.88
       box(frame,x,.063,D,width,.079,.084)
       box(cap,x,.096,D,width,.015,.096)
       box(seal,x,.106,D,width,.007,.029)
       box(frame,x,head-.019,D,width,.038,.086)
       box(seal,x,head-.042,D,width,.009,.033)
       box(frame,side*(W-.144),head*.5,D,.048,head,.084)
       // Flush butt joint between panes. Leave the logo uninterrupted.
       box('#9caaa8',side*2.85,head*.5,D,.006,head,.01)
       box(frame,side*.86,head*.5,D,.085,head,.124)
       box(seal,side*.906,head*.5,D,.009,head,.032)
       for(const face of [-1,1]){
         box(cap,side*.86,head*.5,D+face*.064,.059,head,.006)
         box(seal,side*.834,head*.5,D+face*.068,.005,head,.003)
         if(side===1){
           box(cap,.863,1.08,D+face*.072,.058,.194,.013)
           box(seal,.863,1.08,D+face*.08,.041,.134,.005)
         }else for(const y of [.29,1.42,2.56]){
           box(cap,-.847,y,D+face*.076,.044,.092,.024)
         }
       }
       continue
     }else box('#d6d3cb',side*(W-width*.5),H/2,D,width,H,.103)
     box('#614631',side*.86,H*.44,D,.085,H*.88,.152)
   }
 }
 if(front&&localSpace&&cafeScreen(q)){
   box(veneer('#a97146'),0,H*.94,D,q.w,H*.12,.184)
   box(powder('#bfb7ab'),0,H*.88-.019,D,1.805,.038,.124)
   box(steel('#c8bfb0'),0,H*.88+.009,D,q.w,.018,.193)
 }else if(front)box('#ae7346',0,H*.94,D,1.805,H*.12,.16)
}
