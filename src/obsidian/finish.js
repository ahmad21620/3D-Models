import {rearLimit} from './enclosure'
import * as T from 'three'

import {inventory,finishedY} from './objects'

// A single room-sized contact map keeps furniture grounded even in the night scene.
export function contact(root,q,items,walk=false,lights=[]){
 const back=rearLimit(q),depth=q.d/2-back,mid=(q.d/2+back)/2
 const c=document.createElement('canvas'),s=Math.min(walk?40:118,(walk?512:1536)/Math.max(q.w,q.d))
 c.width=Math.floor(q.w*s);c.height=Math.floor(depth*s)
 const map=new T.CanvasTexture(c)
 const shade=new T.Mesh(new T.PlaneGeometry(q.w,depth),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 shade.rotation.x=-Math.PI/2;shade.position.set(0,finishedY+.0003,mid);root.add(shade)
 const ctx=c.getContext('2d')
 ctx.scale(c.width/q.w,c.height/depth);ctx.translate(q.w/2,-back)
 function paint(items,lamps=[]){
 ctx.clearRect(-q.w/2,back,q.w,depth)
 for(const o of items){
 const [,w,d]=inventory[o.t]
 ctx.save();ctx.translate(o.x,o.z);ctx.rotate(-(o.a||0)*Math.PI/180)
 function pool(x,z,rx,rz,a){
   ctx.save();ctx.translate(x,z);ctx.scale(rx,rz)
   const light=ctx.createRadialGradient(0,0,0,0,0,1)
   light.addColorStop(0,'rgba(19,12,8,'+a+')')
   light.addColorStop(.55,'rgba(29,20,12,'+a*.36+')')
   light.addColorStop(1,'rgba(29,20,12,0)')
   ctx.fillStyle=light;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 if(o.t==='chair'){
   pool(0,0,.43,.43,.67)
   for(let j=0;j<5;j++)pool(Math.sin(j*Math.PI*.4)*.235,Math.cos(j*Math.PI*.4)*.235,.135,.105,.91)
 }else if(o.t==='table'||o.t==='coffee'){
   for(let i of [-1,1])pool(i*w*.31,0,d*.42,d*.42,.88)
 }else if(['sofa','arm','desk','bench','bar'].includes(o.t)){
     if(o.t!=='desk')for(const side of [-1,1])pool(side*w*.24,0,w*.45,d*.72,.57)
   for(let i of [-1,1])for(let j of [-1,1])pool(i*w*.417,j*d*.39,.115,.115,.74)
 }else if(o.t==='bike'||o.t==='car'){
   for(const i of [-1,1]){
    if(o.t==='bike')pool(.54*i,0,.17,.09,.9)
    else for(const j of [-1,1])pool(i*.89,j*1.35,.2,.27,.87)
   }
 }else pool(0,0,w*.64,d*.64,.7)
 ctx.scale(w*.75+.11,d*.69+.13)
 const g=ctx.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#1d0f098a');g.addColorStop(.55,'#1d0f094d');g.addColorStop(1,'#23180800')
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 for(const l of lamps)if(l.p===3){
  const x=l.x-.27
  const halo=ctx.createRadialGradient(x,l.z,.15,x,l.z,.29)
  halo.addColorStop(0,'#1d110bc9')
  halo.addColorStop(1,'#1d110b00')
  ctx.fillStyle=halo;ctx.fillRect(x-.29,l.z-.29,.58,.58)
 }
 if(!q.open){
 ctx.fillStyle='rgba(35,21,14,.075)'
 for(let j=0;j<7;j++){
 ctx.fillRect(-q.w/2,back,.045*j,depth)
 ctx.fillRect(q.w/2-.06*j,back,.06*j,depth)
 ctx.fillRect(-q.w/2,back,q.w,j*.046)
 }
 }
 map.needsUpdate=true
 }
 paint(items,lights)
 return paint
}
export {texture} from './surfaces'
export function plaque(root,text,x,y,z,w,angle=0){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=132
 const g=canvas.getContext('2d');g.fillStyle='#242729';g.fillRect(0,0,512,132)
 g.fillStyle='#ff7525';g.fillRect(0,0,9,132);g.fillStyle='#fff4dc'
 g.font='bold 48px Arial';g.fillText(text,29,81,454)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const sign=new T.Mesh(new T.PlaneGeometry(w,w*.258),new T.MeshBasicMaterial({map}))
 sign.position.set(x,y,z);sign.rotation.y=angle;root.add(sign)
}