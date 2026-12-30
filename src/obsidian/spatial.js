import {additions} from './furnishings'
import {wallFit} from './wallFit'
import {fittedLayout} from './buildingLight'
import {asBuilt} from './cafeLighting'
import {cores,stairVoids} from './access'
import {finish,veneer,concrete,steel} from './finishLibrary'
import {receptionGlass} from './cafeGlazing'
import {partition,rearLimit,outerWalls,receptionScreen} from './enclosure'
export {partition}
import {supportedLights} from './support'
import {joinery} from './joinery'
import * as T from 'three'
import {contact,texture} from './finish'
import {kit,slab,PI,V} from './model'
import {object,fixture,white,gold,ink,finishedY,tones} from './objects'
import {plans,outline,furnishing,world} from './plans'
export function furnish(k,q,items,lod){
 for(const o of items){
 const [x,z]=world(q,o.x,o.z)
 object(k,{...o,x,z,a:o.a+q.a*180/PI},lod)
 }
}
// Tile the top plane instead of overlaying joints or floating the rug.
// All pieces end at the same elevation, including parking paint and borders.
export function roomFloor(k,q,local=false,selected=false){
 const W=q.w/2,D=q.d/2,rear=rearLimit(q)
 function piece(color,left,right,back,front,surface=color.finishID??0){
  // Sink the edges into the wall cores. Ending a board exactly on the
  // outside wall made its 39 mm end grain flash in the corridor.
  if(!q.open){
    left=Math.max(left,-W+.058)
    right=Math.min(right,W-.058)
    back=Math.max(back,rear+.042)
  }
  if(right-left<1e-6||front-back<1e-6)return
  const u=(left+right)/2,v=(back+front)/2
  const [x,z]=local?[u,v]:world(q,u,v)
  const panel=local&&right-left>10&&front-back>4&&k.panel?k.panel:k.box
  panel(color,x,finishedY/2,z,right-left,finishedY,front-back,local?0:q.a,0,0,null,surface)
 }
 if(selected)return piece('!#ff7717',-W,W,rear,D)
 if(q.type==='garage'){
  let start=-W
  for(let j=0;j<=Math.floor(q.w/2.8);j++){
   const x=-W+j*2.8
   piece('#77756d',start,x-.0415,rear,D,finish.concrete)
   piece(white,Math.max(-W,x-.0415),Math.min(x+.0415,W),rear,D)
   start=x+.0415
  }
  piece('#77756d',start,W,rear,D,finish.concrete)
  return
 }
 const plain=q.type==='bike'?concrete('#c5ad8f'):veneer(q.type==='office'?'#c5ad8f':'#e2c7a6')
 if(q.type==='service'||q.i===0&&q.type!=='lounge')return piece(concrete('#a19e94'),-W,W,rear,D)
 if(q.key==='1-0')return piece(concrete('#dccfbe'),-W,W,rear,D)
 if(q.type==='cafe'||q.type==='reception')return piece(concrete('#b6b2aa'),-W,W,rear,D)
 if(!local||q.type==='bike')return piece(plain,-W,W,rear,D)
 let left=-W,right=W,back=rear,front=D
 if(q.open){
  for(const [color,w] of [[plain,.104],[q.type==='foyer'||q.type==='forum'?gold:q.type==='garden'?tones[0]:ink,.033],[plain,.038],[concrete('#bdad94'),.109]]){
   piece(color,left,right,back,back+w)
   piece(color,left,right,front-w,front)
   piece(color,left,left+w,back+w,front-w)
   piece(color,right-w,right,back+w,front-w)
   left+=w;right-=w;back+=w;front-=w
  }
 }
 if(q.key==='1-13'){
   // Limestone circulation strip, edge-to-edge textile inlays under each group.
   let start=left
   const tile=concrete('#d6cdbd')
   for(const [a,b,z] of [[-6.75,-1.7,-.02],[2.13,6.17,-.46]]){
     piece(tile,start,a,back,front)
     piece(tile,a,b,back,z)
     piece(a<0?'#aaa397':'#b6ae9e',a,b,z,3.32,finish.pile)
     piece(tile,a,b,3.32,front)
     start=b
   }
   piece(tile,start,right,back,front)
   return
 }
 // Stone for circulation and wet planting, tightly woven insets in the
 // work bays. Keep the same continuous 39 mm datum at every threshold.
 if(q.type==='foyer'||q.type==='garden'||q.type==='forum'){
   return piece(concrete(q.type==='garden'?'#cabfa9':q.type==='forum'?'#ae9a83':'#ded4c5'),left,right,back,front)
 }
 const seed=q.i*17+Number(q.key.split('-')[1])*7
 const work=q.type==='office',meeting=q.type==='meeting'
 const rugW=W*(work?.77:meeting?.81:.76),rugD=D*(work?.71:meeting?.79:.69)
 const swatches=work?['#85817a','#919591','#948d81','#868986','#a09888']:
   meeting?['#9b8c76','#8a9189','#998983','#a39e95','#7e898c']:
   ['#a69380','#908975','#9a8b7b','#78908c','#b6a898']
 piece(swatches[seed%5]||swatches[0],-rugW,rugW,Math.max(back,-rugD),rugD,finish.pile)
 const wood=work||q.type==='gallery'?['#caa885','#ddbd94','#d7b78a','#d2af8a']:
   ['#926548','#976a4f','#a5714d','#8d5c40']
 function boards(a,b,z0,z1){
  for(let z=z0;z<z1;z+=.22){
   const end=Math.min(z+.22,z1)
   let x=a
   while(x<b){
    let u=x+1.15+k.rnd()*1.75
    if(u>b-.35)u=b
    piece(wood[Math.floor(k.rnd()*wood.length)],x,u,z,end,finish.veneer)
    x=u
   }
  }
 }
 boards(left,right,back,-rugD)
 boards(left,-rugW,Math.max(back,-rugD),rugD)
 boards(rugW,right,Math.max(back,-rugD),rugD)
 boards(left,right,Math.max(back,rugD),front)
}
export {cores}
export function stairOpenings(){
 return stairVoids.map(([left,right,back,front])=>{
   const hole=new T.Path()
   hole.moveTo(left,-back)
   hole.lineTo(right,-back)
   hole.lineTo(right,-front)
   hole.lineTo(left,-front)
   hole.closePath()
   return hole
 })
}
export function levelArt(i,detail=false,state={},active=-1){
 const r=new T.Group(),k=kit(r)
 slab(r,outline(i),-.38,.38,concrete('#d7cdbb'))
 plans[i].forEach((q,index)=>{
 const items=state[q.key]?.items||furnishing(q)
 partition(k,q,detail?3.2:1.04,false,false,true)
 roomFloor(k,q,false,index===active)
 furnish(k,q,items,detail?0:1)
 if(detail){
 for(const l of supportedLights(state[q.key]?.lights||[],items)){
 const [x,z]=world(q,l.x,l.z)
 fixture(k,{...l,x,z})
 }
 }
 })
 outerWalls(k,i,detail?3.2:1.04)
 const H=detail?3.25:1.3
 for(const x of cores){
 for(let s of [-1,1]){
 k.box('#a5917e',x+2.38*s,H*.5,13,.18,H,9.8)
 for(let j=0;j<12;j++)k.box(veneer('#a6845f'),x+1.16*s,.055+j*H/24,16.9-j*.42,2.1,.105,.425)
 k.box(ink,x+s*.1,H*.5,14.4,.05,.077,5.45,0,H*.08)
 }
 k.box(steel('#ba9975'),x,H*.24,10.05,4.62,H*.45,3.35)
 }
 if(detail){
 k.box('#efe4cf',33,3.31,22,78,.12,54)
 for(let x=2;x<69;x+=5)for(let z=2;z<47-.471*x;z+=5)k.box('!#fff4d1',x,3.226,z,2.4,.04,.13)
 }
 k.finish();texture(r);return r
}
export function sample(q=plans[3][0],items=furnishing(q),walk=false,lights=[]){
 const r=new T.Group(),k=kit(r,walk)
 const W=q.w/2,D=q.d/2,rear=rearLimit(q)
 partition(k,q,3.24,!walk,true)
 if(q.key==='1-0'){
   const tile=kit(r,walk)
   roomFloor(tile,q,true)
   tile.finish()
   r.children.at(-1).userData.marble=true
   r.userData.furnished=walk&&asBuilt(items)
 }else roomFloor(k,q,true)
 if(!walk)slab(r,[[-W,rear],[W,rear],[W,D],[-W,D]],-.22,.22,concrete('#bea17f'))
 joinery(k,q,walk,rear,lights)
 if(walk)wallFit(k,r,q,rear,lights)
 if(!walk&&receptionScreen(q))r.add(receptionGlass(true))
 k.finish()
 if(items){
   // Furniture can be culled independently of the portal, walls and ceiling.
   const first=r.children.length
   const furnishings=kit(r,walk)
   for(const o of items)object(furnishings,o,0,lights.some(l=>l.p===5&&l.support===o.id))
   furnishings.finish()
   for(let j=first;j<r.children.length;j++)r.children[j].userData.interiorContents=true
 }
 if(walk&&q.key==='1-0')for(const mesh of r.children){
   const f=mesh.userData.finishes
   if(mesh.geometry.type==='ExtrudeGeometry'&&mesh.userData.ids?.every(id=>items?.some(o=>o.id===id&&o.role==='serve')))mesh.userData.bistro='B'
   mesh.userData.casework=!!f&&f.every(id=>id===0||id===1||id===4||id===5||id===6)
 }
 r.userData.fitted=walk&&fittedLayout(q,items,lights)
 if(walk&&q.key!=='1-0')r.userData.finishRoom=q
 texture(r);if(items&&!r.userData.furnished&&!r.userData.fitted)contact(r,q,items,walk,lights)
 if(items&&r.userData.fitted){
   // The existing baked floor includes the base layout. Keep it and
   // composite only the footprints of the new movable furnishings.
   const extra=items.filter(o=>additions[o.t])
   if(extra.length)contact(r,q,extra,true,[],true)
 }
 return r
}

export const pendants=[{id:'one',p:0,x:0,z:0,y:2.12,b:75,k:2700,a:0,on:true}]
export function lightsArt(ls,q,items){
 const r=new T.Group(),k=kit(r,true);for(let l of supportedLights(ls,items))fixture(k,l,q.type==='garage');k.finish();texture(r);return r
}