import * as T from 'three'
import {contact,texture} from './finish'
import {kit,slab,PI,V} from './model'
import {object,fixture,white,gold,ink,oak,tones} from './objects'
import {plans,outline,furnishing,world} from './plans'
export function furnish(k,q,items,lod){
 for(const o of items){
 const [x,z]=world(q,o.x,o.z)
 object(k,{...o,x,z,a:o.a+q.a*180/PI},lod)
 }
}
export function partition(k,q,H=3.2,cut=false){
 const W=q.w/2,D=q.d/2
 const b=(color,x,y,z,w,h,d)=>{let [X,Z]=world(q,x,z);k.box(color,X,y,Z,w,h,d,q.a)}
 const inside=['gallery','foyer','forum'].includes(q.type)||q.name==='Lounge'
 b(q.type==='garage'?'#77756d':q.type==='office'?'#c5ad8f':'#e2c7a6',0,.008,0,q.w,.036,q.d)
 if(q.type==='garage'){
 for(let j=0;j<=Math.floor(q.w/2.8);j++)b(white,-W+j*2.8,.036,0,.083,.01,q.d)
 }
 if(!q.open){
 if(inside){
 b(white,0,H/2,-D,q.w,H,.13)
 }else{
 b(ink,0,.21,-D,q.w,.42,.14)
 b(ink,0,H-.114,-D,q.w,.228,.14)
 let count=Math.ceil(q.w/1.55)
 for(let j=0;j<=count;j++)b(ink,-W+j*q.w/count,H/2,-D,.078,H,.124)
 b(ink,0,H*.74,-D,q.w,.052,.11)
 }
 for(let s of [-1,1]){
 const h=cut&&s<0?.45:H
 b(s===1?'#e6d9c4':'#c3ab93',s*(W-.074),h/2,0,.12,h,q.d)
 b('#635649',s*(W-.14),.087,0,.024,.15,q.d)
 if(!cut&&q.type!=='garage'){
 const edge=(W-.86)/2
 b('#d5c7b5',s*(W-edge),H/2,D,edge*2,H,.103)
 b('#614631',s*.86,H*.44,D,.085,H*.88,.152)
 }
 }
 if(!cut&&q.type!=='garage')b(oak,0,H*.94,D,1.8,H*.12,.16)
 }
}
export const cores=[9.7,39.4]
export function levelArt(i,detail=false,state={},active=-1){
 const r=new T.Group(),k=kit(r)
 slab(r,outline(i),-.38,.38,'#d7cdbb')
 plans[i].forEach((q,index)=>{
 const items=state[q.key]?.items||furnishing(q)
 partition(k,q,detail?3.2:1.04)
 furnish(k,q,items,detail?0:1)
 if(index===active)k.box('!#ff7717',q.x,.042,q.z,q.w,.016,q.d,q.a)
 if(detail){
 for(const l of state[q.key]?.lights||[]){
 const [x,z]=world(q,l.x,l.z)
 fixture(k,{...l,x,z})
 }
 }
 })
 const H=detail?3.25:1.3
 for(const x of cores){
 for(let s of [-1,1]){
 k.box('#a5917e',x+2.38*s,H*.5,13,.18,H,9.8)
 for(let j=0;j<12;j++)k.box('#a6845f',x+1.16*s,.055+j*H/24,16.9-j*.42,2.1,.105,.425)
 k.box(ink,x+s*.1,H*.5,14.4,.05,.077,5.45,0,H*.08)
 }
 k.box('#ba9975',x,H*.24,10.05,4.62,H*.45,3.35)
 }
 if(detail){
 const points=outline(i)
 points.forEach(([x,z],j)=>{
 const [u,v]=points[(j+1)%points.length],w=Math.hypot(u-x,v-z)
 k.box('#4e5150',(x+u)/2,.29,(z+v)/2,w,.58,.13,Math.atan2(z-v,u-x))
 })
 k.box('#efe4cf',33,3.31,22,78,.12,54)
 for(let x=2;x<69;x+=5)for(let z=2;z<47-.471*x;z+=5)k.box('!#fff4d1',x,3.226,z,2.4,.04,.13)
 }
 k.finish();return r
}
export function sample(q=plans[3][0],items=furnishing(q),walk=false){
 const r=new T.Group(), k=kit(r),s={...q,x:0,z:0,a:0}
 const W=q.w/2,D=q.d/2
 partition(k,s,3.24,!walk)
 slab(r,[[-W,-D],[W,-D],[W,D],[-W,D]],-.22,.22,'#bea17f')
 if(q.type!=='garage'&&q.type!=='bike')for(let j=0;j<Math.ceil(q.d/.22);j++){
 let z=-D+.11+j*.22
 if(z>D)break
 const c=['#b68559','#c4966e','#cb9f78','#bf9069'][Math.floor(k.rnd()*4)]
 k.box(c,0,.033,z,q.w,.012,.217)
 for(let i=0;i<5;i++)k.box('#aa7953',q.w*(k.rnd()-.5),.041,z,.009,.005,.215)
 }
 if(q.type!=='garage'&&q.type!=='bike'){
 k.box(q.type==='office'?'#958571':'#b2a390',0,.045,0,q.w*.77,.023,q.d*.71)
 for(let j=0;j<58;j++)k.box('#928573',0,.059,(j/58-.5)*q.d*.69,q.w*.76,.003,.008)
 for(let j=0;j<Math.floor(q.d/.116);j++)k.box(j%2?'#97643d':'#623a24',W-.155,1.64,j*.116-D+.06,.07,3.22,.094)
 }
 items?.forEach(o=>object(k,o))
 if(walk)k.box('#e2d9bf',0,3.3,0,q.w,.11,q.d)
 if(!q.open&&q.type!=='garage'&&q.type!=='bike'){
 k.box('#6a533d',W-.19,3.065,0,.125,.23,q.d)
 k.box('!#ffdfaa',W-.201,2.95,0,.13,.025,q.d)
 }
 k.finish();texture(r);if(items)contact(r,q,items)
 return r
}
export function viewWindow(r,q,night=false){
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512)
 const cols=night?['#1b243e','#534671','#d18061']:['#7f9abd','#e9d8bd','#ffaa68']
 cols.forEach((v,i)=>g.addColorStop(i/2,v));ctx.fillStyle=g;ctx.fillRect(0,0,1024,512)
 let seed=5;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<3;i++)for(let x=0;x<1024;){
 const w=20+rand()*65,y=135+i*90+rand()*180
 ctx.fillStyle=['#98999d','#666a71','#393e44'][i];ctx.fillRect(x,y,w,512)
 for(let X=x+3;X<x+w-5;X+=7)for(let Y=y+5;Y<512;Y+=11){ctx.fillStyle=rand()<.17?'#ffe6b1':'#4b5560';ctx.fillRect(X,Y,4,6)}
 x+=w+rand()*7}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const window=new T.Mesh(new T.PlaneGeometry(q.w,3.1),new T.MeshBasicMaterial({map:tex}))
 window.position.set(0,1.57,-q.d/2+.043);r.add(window)
}
export function spots(scene,lights){
 for(let l of lights){
 if(!l.on||!l.b)continue
 let t=new T.SpotLight(new T.Color('#ff9f4b').lerp(new T.Color('#c9e6ff'),(l.k-2000)/4500),l.b*.29,8,.99,.67,1.75)
 const y=l.y+(l.p===5?.23:0)
 t.position.set(l.x,y-.1,l.z)
 if(l.p===4){
 t.intensity*=.24
 for(const sign of [-1,1]){
 const beam=sign===1?t:t.clone()
 beam.position.y=y+sign*.22;beam.angle=.71
 beam.target.position.set(l.x+.08,y+sign*1.1,l.z+sign*1.1*Math.tan(l.a*PI/180))
 if(sign===-1)scene.add(beam,beam.target)
 }
 }else t.target.position.set(l.x+Math.tan(l.a*PI/180)*y,0,l.z+Math.tan((l.pitch||0)*PI/180)*y)
 if(l.p===5)t.intensity*=.045
 scene.add(t,t.target)
 }
}
export const pendants=[{id:'one',p:0,x:0,z:0,y:2.12,b:75,k:2700,a:0,on:true}]
export function lightsArt(ls){
 const r=new T.Group(),k=kit(r);for(let l of ls)fixture(k,l);k.finish();return r
}