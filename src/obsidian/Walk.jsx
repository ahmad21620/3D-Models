import React,{useEffect,useRef,useState,useLayoutEffect} from 'react'
import * as T from 'three'
import {setup,V,kit,PI} from './model'
import {dispose} from './Atlas'
import {plans,levels,outline,world,local} from './plans'
import {cores,sample,viewWindow,partition,lightsArt,spots} from './spatial'
import {object,ink,white,gold} from './objects'
import {spawn,step,atRoom,halfStair} from './travel'
import {presets} from './project'
import {plaque} from './finish'
import {clamp} from '../model'

function shaft(base){
 const r=new T.Group(),k=kit(r),H=halfStair(base)
 const b=k.box
 b('#b7aa93',0,H-.1,9.66,4.76,.2,3.14)
 b('#a59176',0,H+1,8.14,4.76,2*H+3,.22)

 for(let s of [-1,1]){
 b('#b3aa99',s*2.35,H,13,.16,2*H,9.8)
 for(let j=0;j<13;j++){
 let f=(j+.5)/13,y=H*(s<0?f:2-f),z=17.9-6.7*f
 b('#a67a52',s*1.14,y-.12,z,2.25,.25,.53)
 b('#dab991',s*1.14,y,z+.23,2.25,.03,.052)
 b(ink,s*.09,y+.46,z,.044,.94,.045)
 b(gold,s*.09,y+.95,z,.088,.07,.55,0,-s*Math.atan(H/6.7))
 if(j%3===0)b('!#ffde9b',s*2.255,y+.46,z,.044,.09,.43)
 }
 }
 plaque(r,'<  '+levels[base]+'     /     '+levels[base+1]+'  >',0,H+1.57,8.29,2.52)
 k.finish();return r
}
function hallway(i,scene,book){
 const g=new T.Group(),k=kit(g),b=k.box,points=outline(i)
 for(let h of [0,3.26]){
 const s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
 for(let cx of cores){
 const hole=new T.Path();hole.moveTo(cx-2.32,-8.16);hole.lineTo(cx+2.32,-8.16);hole.lineTo(cx+2.32,-17.91);hole.lineTo(cx-2.32,-17.91);hole.closePath();s.holes.push(hole)
 }
 const floor=new T.Mesh(new T.ShapeGeometry(s).rotateX(-PI/2),new T.MeshStandardMaterial({color:h?'#efeadf':'#bdad94',side:T.DoubleSide}))
 floor.position.y=h;floor.receiveShadow=true;g.add(floor)
 }
 points.forEach(([x,z],j)=>{
 const [u,v]=points[(j+1)%points.length],w=Math.hypot(u-x,v-z)
 b('#635b50',(x+u)/2,.26,(z+v)/2,w,.52,.11,Math.atan2(z-v,u-x))
 b('#b1bdbc',(x+u)/2,1.75,(z+v)/2,w,3.1,.07,Math.atan2(z-v,u-x))
 })
 for(let x=2;x<(i===1||i===2?42:69);x+=4)for(let z=2;z<47-.471*x;z+=4)if(!(z>=8&&z<=18&&cores.some(cx=>Math.abs(cx-x)<3)))b('!#fff0c8',x,3.22,z,2.38,.043,.144)
 for(const x of cores){
 for(let j of [i-1,i]){
 if(j<0||j>5)continue
 const stairs=shaft(j);stairs.position.set(x,j===i?0:-halfStair(j)*2,0);g.add(stairs)
 }
 const cap=i<6?halfStair(i)*2+3.25:3.25
 b('#d5c9b0',x,cap,13,4.86,.19,10.12)
 b('#ae9880',x,cap/2,8.05,4.86,cap,.18)
 for(let s of [-1,1])b('#a58f78',x+s*2.42,cap/2,13,.18,cap,9.86)
 if(i<6)b('#bdad94',x,cap-3.25,18.86,4.9,.13,2.1)
 if(i<6)b('#b5a48c',x,cap-1.6,19.93,4.9,3.38,.2)
 plaque(g,levels[i]+'  /  Stairs',x,2.89,17.92,1.92)

 if(i===6||i===0)b(ink,x+(i===6?-1.15:1.15),1.6,17.93,2.31,3.29,.1)
 }
 k.finish();scene.add(g)
 const rooms=plans[i].map(q=>{
 const data=book[q.key]||presets[q.key],group=new T.Group()
 group.position.set(q.x,0,q.z);group.rotation.y=q.a
 const low=new T.Group(),k=kit(low)
 partition(k,{...q,x:0,z:0,a:0},3.24)
 for(const item of data.items)object(k,item,1)
 if(!q.open&&q.type!=='garage')plaque(group,q.name,0,2.99,q.d/2+.102,1.53)
 k.finish();group.add(low,lightsArt(data.lights));g.add(group)
 return {q,group,low,data}
 })
 return {g,rooms}
}
export function Walk({path,go,studio}){
 const ref=useRef(),stick=useRef([0,0]),p=useRef(spawn(path.level,path.area,studio.book)),[error,fail]=useState(false)
 const [where,report]=useState(''),[inside,setInside]=useState()
 const dial=useRef()
 const startLevel=useRef(path.level)
 const exit=()=>p.current.i!==startLevel.current?go({page:'plan',level:p.current.i},true):go({page:path.area!==undefined?'studio':'plan',level:path.level,...path.area!==undefined?{area:path.area}:{}},'up')
 useLayoutEffect(()=>{
 const el=ref.current
 let surface
 try{surface=setup(el)}catch{fail(true);return}
 const {scene,renderer,sky,sun,light}=surface
 const camera=new T.PerspectiveCamera(73,1,.045,110),keys=new Set(),pos=p.current
 let current=-1,world,near,group,raf,drag,prev=0,dirty=true
 renderer.setPixelRatio(Math.min(1.35,devicePixelRatio))
 renderer.shadowMap.autoUpdate=false
 scene.background=new T.Color('#b5c3c6');scene.fog=new T.FogExp2('#cec7b6',.018)
 sky.intensity=[1.28,1.83,1.24,.42][studio.time];sun.intensity=.48
 function resize(){
 camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight,false);dirty=true
 }
 function render(){
 const visibleLevel=pos.flight?pos.flight.base+(pos.x>pos.flight.cx?1:0):pos.i
 if(current!==visibleLevel){
 if(world){scene.remove(world.g);dispose(world.g)}
 current=visibleLevel;near=null
 world=hallway(current,scene,studio.book)
 }
 const q=atRoom(current,pos.x,pos.z)
 const cx=cores.find(x=>Math.abs(pos.x-x)<2.7&&pos.z>17.9&&pos.z<21)
 let status=pos.flight?'Stairs · '+levels[pos.flight.base]+' / '+levels[pos.flight.base+1]:cx?(current===6?'Right flight ↓':current===0?'Left flight ↑':'Left flight ↑ · Right flight ↓'):q?.name||'Concourse'
 report(status);setInside(q)
 let nearest=world.rooms.find(d=>d.q===q)
 if(!nearest)nearest=world.rooms.find(({q})=>{const [u,v]=local(q,pos.x,pos.z);return Math.abs(u)<1.5&&Math.abs(v-q.d/2)<1.5})
 if(nearest!==near||dirty){
 if(group){scene.remove(group);dispose(group);group=null}
 if(near?.low)near.low.visible=true
 near=nearest
 if(near){
 const {group:base,q,data}=near
 near.low.visible=false
 group=new T.Group();group.position.copy(base.position);group.rotation.y=q.a
 const room=sample(q,data.items,true)
 if(!['gallery','foyer','forum','garage'].includes(q.type))viewWindow(room,q,studio.time===3)
 group.add(room);spots(group,data.lights);scene.add(group)
 }
 light(15,new V(pos.x,0,pos.z))
 renderer.shadowMap.needsUpdate=true
 dirty=false
 }
 camera.position.set(pos.x,1.62+(pos.y||0)+(pos.i-current)*(pos.flight?halfStair(pos.flight.base)*2:0),pos.z)
 camera.rotation.set(pos.pitch,pos.a,0,'YXZ')
 renderer.render(scene,camera)
 ref.currentMap?.setAttribute('transform','translate('+pos.x+' '+pos.z+')');if(dial.current)dial.current.style.transform='rotate('+(-pos.a)+'rad)'
 }
 const has=(...names)=>names.some(key=>keys.has(key))?1:0
 function tick(time){
 const dt=Math.min(.055,(time-prev)/1000);prev=time
 const forward=has('w','arrowup')-has('s','arrowdown')-stick.current[1],side=has('d')-has('a')+stick.current[0],turn=has('arrowleft')-has('arrowright')
 if(turn)pos.a+=turn*dt*1.76
 if(side||forward){
 const len=Math.max(1,Math.hypot(forward,side)),speed=(has('shift')?5:3.3)*dt/len
 const dx=(side*Math.cos(pos.a)-forward*Math.sin(pos.a))*speed,dz=(-forward*Math.cos(pos.a)-side*Math.sin(pos.a))*speed
 const old=pos.i
 for(let j=0;j<3;j++)step(pos,dx/3,dz/3,studio.book)
 if(old!==pos.i)go({page:'walk',level:pos.i},true)
 }
 if(side||forward||turn||dirty)render()
 raf=requestAnimationFrame(tick)
 }
 function down(e){if(e.key==='Escape'){exit();return}if(e.key.startsWith('Arrow'))e.preventDefault();keys.add(e.key.toLowerCase())}
 const up=e=>keys.delete(e.key.toLowerCase()),blur=()=>{keys.clear();stick.current=[0,0];drag=null}
 window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur)
 el.onpointerdown=e=>{drag=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(!drag)return;pos.a-=(e.clientX-drag[0])*.005;pos.pitch=clamp(pos.pitch-(e.clientY-drag[1])*.004,-1.17,1.05);drag=[e.clientX,e.clientY];render()}
 el.onpointerup=el.onpointercancel=()=>drag=null
 const ro=new ResizeObserver(resize);ro.observe(el);resize();render();raf=requestAnimationFrame(tick)
 return ()=>{ro.disconnect();cancelAnimationFrame(raf);removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',blur);dispose(scene);surface.release()}
 },[])
 const steer=e=>{
 if(!e.currentTarget.hasPointerCapture(e.pointerId))return
 const r=e.currentTarget.getBoundingClientRect()
 const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,f=Math.max(33,Math.hypot(x,y))
 stick.current=[x/f,y/f];e.currentTarget.firstChild.style.translate=x/f*30+'px '+y/f*30+'px'
 }
 return <div className="walking">
 <div className="viewport" role="img" ref={ref} aria-label="Walk through Obsidian"/>
 <div className="walkTop"><button onClick={exit}>← Exit walk</button><b>{levels[p.current.i]} / {where}</b>
 {inside&&<button className="editHere" onClick={()=>go({page:'studio',level:inside.i,area:plans[inside.i].indexOf(inside)},true)}>Edit area ↗</button>}</div>
 <div className="pad" aria-label="Drag to move" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);steer(e)}} onPointerMove={steer} onLostPointerCapture={e=>{stick.current=[0,0];e.currentTarget.firstChild.style.translate='0px 0px'}}><span>✥</span></div>
 <div className="walkTip">{error?'WebGL unavailable. Return to the floor plan.':<><span>WASD to move · Arrows to turn · </span>Drag to look</>}</div>
 <div className="mapInset"><svg viewBox="-2 -2 73 51"><polygon fill="#c6bdab" points={outline(p.current.i).map(v=>v.join(',')).join(' ')}/>{plans[p.current.i].map(q=><rect key={q.key} width={q.w} height={q.d} x={-q.w/2} y={-q.d/2} fill={q===inside?'#ff8b38':'#80766a'} transform={'translate('+q.x+' '+q.z+') rotate('+(-q.a*180/PI)+')'}/>)}{cores.map(x=><text key={x} x={x-2} y="14" fontSize="5">⇅</text>)}<g ref={el=>{ref.currentMap=el}}><circle r="2" fill="#ff6200" stroke="white" strokeWidth=".6"/><path ref={dial} d="M0 -5L-1.6 -2H1.6Z" fill="#24201b"/></g></svg></div>
 </div>
}
import './walk.css'
