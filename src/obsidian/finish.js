import * as T from 'three'

import {inventory} from './objects'

// A single room-sized contact map keeps furniture grounded even in the night scene.
export function contact(root,q,items){
 const c=document.createElement('canvas'),s=Math.min(118,1536/q.w)
 c.width=Math.floor(q.w*s);c.height=Math.floor(q.d*s)
 const map=new T.CanvasTexture(c)
 const shade=new T.Mesh(new T.PlaneGeometry(q.w,q.d),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 shade.rotation.x=-Math.PI/2;shade.position.y=.065;root.add(shade)
 const ctx=c.getContext('2d')
 ctx.translate(c.width/2,c.height/2);ctx.scale(s,s)
 function paint(items){
 ctx.clearRect(-q.w/2,-q.d/2,q.w,q.d)
 for(const o of items){
 const [,w,d]=inventory[o.t]
 ctx.save();ctx.translate(o.x,o.z);ctx.rotate(-o.a*Math.PI/180)
 ctx.scale(w*.75+.11,d*.69+.13)
 const g=ctx.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#1d0f09aa');g.addColorStop(.55,'#1d0f094d');g.addColorStop(1,'#23180800')
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 ctx.fillStyle='rgba(35,21,14,.075)'
 for(let j=0;j<7;j++){
 ctx.fillRect(q.w/2-.06*j,-q.d/2,.06*j,q.d)
 ctx.fillRect(-q.w/2,-q.d/2,q.w,j*.046)
 }
 map.needsUpdate=true
 }
 paint(items)
 return paint
}
export function texture(root){
 root.traverse(o=>{
 if(!o.material?.isMeshStandardMaterial)return
 o.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 grainPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 #ifdef USE_INSTANCING
 grainPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
 #else
 grainPoint=transformed;
 #endif`)
 shader.fragmentShader='varying vec3 grainPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 v=grainPoint;
 float n=fract(sin(dot(floor(v*390.),vec3(19.213,52.364,73.33)))*12743.4);
 float timber=smoothstep(.03,.16,diffuseColor.r-diffuseColor.b);
 float bands=sin(v.z*491.+1.8*sin(v.x*2.+v.y*8.)+2.*sin(v.z*42.))+sin(v.x*353.+sin(v.y*9.));
 diffuseColor.rgb*=1.+(n-.5)*.11+timber*bands*.039;
 `)
 }
 })
}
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