import {prepareSurfaces} from './surfaces'
import {roomVolume} from './roomVolume'
import {supportedLights} from './support'
import {illuminate} from './solar'
import {daylight} from './daylight'
import React,{useState,useLayoutEffect,useRef} from 'react'
import * as T from 'three'
import {setup,V,PI,kit} from './model'
import {editorVista} from './editorVista'
import {sample} from './spatial'
import {texture,contact} from './finish'
import {dispose,point,ray} from './Atlas'
import {object,fixture,itemName} from './objects'
import {clamp,unit,products} from '../model'
// Build each part in object space once. Always apply the absolute pose to its
// original matrix so long drags and undo cannot accumulate rounding errors.
function editable(scene,build){
 let group,previous=[],parts
 const pose=new T.Matrix4(),matrix=new T.Matrix4()
 return rows=>{
 const rebuild=!group||previous.length!==rows.length||rows.some((o,i)=>{
 const p=previous[i]
 return p.id!==o.id||p.growth!==o.growth||p.role!==o.role||p.section!==o.section||p.t!==o.t||p.clearTop!==o.clearTop||p.color!==o.color||p.p!==o.p||p.y!==o.y||
 p.on!==o.on||p.k!==o.k||!!p.b!==!!o.b
 })
 if(rebuild){
 if(group){scene.remove(group);dispose(group)}
 group=new T.Group()
 const k=kit(group)
 parts=new Map()
 for(const o of rows){
 parts.set(o.id,[])
 build(k,{...o,x:0,z:0,a:0})
 }
 k.finish()
 texture(group)
 for(const mesh of group.children)mesh.userData.ids.forEach((id,i)=>{
 const base=new T.Matrix4()
 mesh.getMatrixAt(i,base)
 parts.get(id).push({mesh,i,base})
 })
 scene.add(group)
 }
 rows.forEach((o,j)=>{
 if(!rebuild&&o===previous[j])return
 pose.makeRotationY(o.t?o.a*PI/180:0).setPosition(o.x,0,o.z)
 for(const {mesh,i,base} of parts.get(o.id)){
 mesh.setMatrixAt(i,matrix.multiplyMatrices(pose,base))
 mesh.instanceMatrix.needsUpdate=true
 mesh.boundingSphere=null
 }
 })
 previous=rows
 return group
 }
}

function target(l,q){
 const h=unit(l),wall=l.p===4
 const x=wall?l.x:l.x+h*Math.tan(l.a*PI/180)
 const z=l.z+h*Math.tan((wall?-l.a:l.pitch||0)*PI/180)
 return new V(clamp(x,-q.w/2,q.w/2),.1,clamp(z,-q.d/2,q.d/2))
}

export function Room({data,studio,furniture,item,choose,mode,camera,cameraTilt,canvasRef,resetRef}){
 const ref=useRef(),box=useRef(),api=useRef(),now=useRef()
 const [failed,fail]=useState(false)
 const {room:q,items,lights,time,selected}=data
 const selectedLamp=lights.find(l=>l.id===selected)
 const lampAim=!furniture&&mode===2&&selectedLamp
 now.current={data,studio,furniture,choose,camera,cameraTilt,lampAim}
 useLayoutEffect(()=>{
 const el=ref.current
 if(canvasRef)canvasRef.current=null
 let env
 try{env=setup(el)}catch{fail(true);return}
 if(canvasRef)canvasRef.current=env.renderer.domElement
 const {scene,cam,frame,sun,sky,light}=env
 light(Math.max(q.w,7))
 const arrange=editable(scene,(k,o)=>object(k,o,0,o.clearTop)),hang=editable(scene,fixture)
 const room=sample(q,null)
 let waiting=true,disposed=false
 prepareSurfaces().then(()=>{waiting=false;if(!disposed)update()})
 scene.add(room)
 const shade=contact(room,q,[])
 const field=roomVolume(q)
 let current,contents,fixtures,view,lamps,drag,raf,a=-.61,tilt=.54
 function draw(){
 raf=null
 const {data,camera,cameraTilt}=now.current
 if(waiting||!el.clientWidth||!el.clientHeight)return
 const covered=scene=>scene?.lights.filter(l=>l.p===5).map(l=>l.support).sort().join('|')
 const clearTop=covered(data),rearrange=current?.items!==data.items||clearTop!==covered(current)
 if(rearrange){
   contents=arrange(clearTop?data.items.map(o=>(o.t==='table'||o.t==='round')&&data.lights.some(l=>l.p===5&&l.support===o.id)?{...o,clearTop:true}:o):data.items)
 }
 if(current?.time!==data.time){
 view?.dispose()
 view=editorVista(scene,env.renderer,q,data.time,update)
 illuminate(env.renderer,sun,sky,data.time,q.a)
 }
 if(current?.lights!==data.lights||current?.items!==data.items)shade(data.items,data.lights)
 if(current?.lights!==data.lights||current?.items!==data.items&&data.lights.some(l=>l.p===5)){
 lamps=supportedLights(data.lights,data.items)
 fixtures=hang(lamps)
 }
 if(current?.time!==data.time||rearrange||current?.lights!==data.lights){
   if(rearrange)field.update(room,contents)
   daylight(room,q,data.time,false,lamps,false,0,field)
   daylight(contents,q,data.time,false,lamps,true,0,field)
   daylight(fixtures,q,data.time,false,lamps,true,0,field)
 }
 current=data
 if(camera!==undefined)a=-camera*PI/180
 if(cameraTilt!==undefined)tilt=cameraTilt*PI/180
 const ratio=el.clientWidth/el.clientHeight
 const w=q.w*Math.cos(a)-q.d*Math.sin(a),d=q.d*Math.cos(a)-q.w*Math.sin(a)
 const h=d*Math.sin(tilt)+3.6*Math.cos(tilt)+.38
 const span=Math.max((w+.9)*1.08,h*ratio)
 frame(span,a,tilt,new V(0,1.38,0),0,{beforeRender(){
   view?.render(a,tilt,env.renderer.domElement.width/span)
 }})
 const dots=box.current.querySelectorAll('[data-object]')
 for(const dot of dots){
 const o=[...lamps,...data.items].find(o=>o.id===dot.dataset.object)
 if(!o)continue
 let x=o.x,z=o.z,y=o.t?.68:unit(o)
 if(dot.dataset.aim)({x,y,z}=target(o,q))
 const [X,Y]=point(cam,x,y,z)
 dot.style.left=X+'%';dot.style.top=Y+'%'
 }
 }
 function update(){raf??=requestAnimationFrame(draw)}
 function start(e,id,aim=false){
 const {data,furniture,studio,choose}=now.current
 if(!studio||drag||e.button!==0||!e.isPrimary)return
 // Freeze the projection for this grab. The pin moves and can even resize
 // when selected. Only the viewport defines screen-to-world coordinates.
 const bounds=el.getBoundingClientRect(),camera=cam.clone()
 const r=ray(e,camera,bounds)
 if(!id){
 const mesh=furniture?contents:fixtures
 const hit=mesh&&r.intersectObject(mesh)[0]
 id=hit?.object.userData.ids?.[hit.instanceId]
 }
 const o=(furniture?data.items:data.lights).find(o=>o.id===id)
 if(id&&!o)return
 if(o&&!aim){
 if(furniture)choose(id)
 else studio.select(id)
 }
 e.preventDefault()
 if(id&&e.currentTarget!==el)e.currentTarget.focus({preventScroll:true})
 const wall=o?.p===4&&!aim
 const plane=wall?new T.Plane(new V(1,0,0),-o.x):new T.Plane(new V(0,1,0),0)
 const project=e=>ray(e,camera,bounds).ray.intersectPlane(plane,new V())
 drag={pointer:e.pointerId,owner:e.currentTarget,x:e.clientX,y:e.clientY,a,tilt,o,project,origin:project(e),aim,wall}
 if(o)studio.start()
 e.currentTarget.setPointerCapture(e.pointerId)
 }
 function move(e){
 if(!drag||drag.pointer!==e.pointerId)return
 const {studio}=now.current,{x,y,a:initial,o,origin,aim,wall}=drag
 const dx=e.clientX-x,dy=e.clientY-y
 if(Math.hypot(dx,dy)<3&&!drag.moved)return
 if(dx===drag.dx&&dy===drag.dy)return
 drag.dx=dx;drag.dy=dy;drag.moved=true
 if(!o){a=clamp(initial+dx*.005,-1.47,-.03);tilt=clamp(drag.tilt+dy*.005,.22,1.4);update();return}
 const p=drag.project(e)
 if(!p||!origin)return
 const delta=p.sub(origin)
 if(aim){aimAt(target(o,q).add(delta),o);return}
 const pos={...o}
 for(const axis of wall?['y','z']:['x','z'])pos[axis]=+(o[axis]+Math.round(delta[axis]*100)/100).toFixed(6)
 if(o.t)studio.furnish(pos)
 else studio.change(pos)
 }
 function aimAt(p,l){
 if(!p)return
 const angle=x=>clamp(Math.round(Math.atan(x/unit(l))*180/PI),-65,65)
 now.current.studio.change({...l,a:angle(l.p===4?l.z-p.z:p.x-l.x),pitch:l.p===4?0:angle(p.z-l.z)})
 }
 function finish(e){
 if(!drag||drag.pointer!==e.pointerId)return
 if(e.type!=='pointerup'){abort();return}
 move(e)
 const {studio,lampAim}=now.current,d=drag
 drag=null
 if(d.o)studio.end()
 else if(!d.moved&&lampAim)aimAt(d.project(e),lampAim)
 }
 function abort(){
 if(!drag)return
 const d=drag
 drag=null
 if(d.owner.hasPointerCapture(d.pointer))d.owner.releasePointerCapture(d.pointer)
 if(d.o)now.current.studio.cancel()
 else{a=d.a;tilt=d.tilt;update()}
 }
 function key(e){
 if(!drag)return
 if(e.key==='Escape'){e.preventDefault();abort()}
 else if(e.ctrlKey||e.metaKey)abort()
 else if(e.key.startsWith('Arrow'))e.preventDefault()
 }
 if(studio)window.addEventListener('keydown',key,true)
 if(studio)window.addEventListener('blur',abort)
 api.current={update,start,move,finish}
 if(resetRef)resetRef.current=()=>{a=-.61;tilt=.54;update()}
 const ro=new ResizeObserver(update);ro.observe(el);draw()
 window.addEventListener('vesper:finish-ready',update)
 return ()=>{disposed=true;window.removeEventListener('vesper:finish-ready',update);window.removeEventListener('keydown',key,true);window.removeEventListener('blur',abort);abort();ro.disconnect();cancelAnimationFrame(raf);view?.dispose();field.dispose();dispose(scene);env.release()}
 },[q.key])
 useLayoutEffect(()=>api.current?.update(),[items,lights,furniture,item,mode,camera,cameraTilt,time,selected])
 const bind=(id,aim)=>({onPointerDown:e=>api.current?.start(e,id,aim),onPointerMove:e=>api.current?.move(e),onPointerUp:e=>api.current?.finish(e),onLostPointerCapture:e=>api.current?.finish(e),onPointerCancel:e=>api.current?.finish(e)})
 return <div className="workModel" ref={box}>
 <div className="viewport" role="img" ref={ref} {...(studio?bind():{})} aria-label={q.name+' cutaway'}/>
 {failed?<p className="fallbackNote">WebGL unavailable. Enable 3D and reload.</p>:studio&&<>
 {(furniture?items.filter(o=>o.id===item):lights).map(o=><button key={o.id} data-object={o.id} className={'workPin '+(o.t||o.id===selected?'chosen':'')} aria-label={o.t?'Move '+itemName(o):'Select '+products[o.p].name} {...bind(o.id)}
 onClick={e=>{if(e.detail===0&&!o.t)studio.select(o.id)}}
 onKeyDown={e=>{if(e.defaultPrevented||!e.key.startsWith('Arrow'))return
 e.preventDefault()
 const dx=e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0,dz=e.key==='ArrowDown'?.1:e.key==='ArrowUp'?-.1:0
 const p=o.p===4?{...o,y:o.y-dz,z:o.z+dx}:{...o,x:o.x+dx,z:o.z+dz}
 if(o.t)studio.furnish(p);else studio.change(p)}}>{o.t||o.id===selected?'✥':''}</button>)}
 {lampAim&&<button className="workPin landing" data-aim="1" data-object={selected} aria-label="Beam target" {...bind(selected,true)} onKeyDown={e=>{if(!e.defaultPrevented&&e.key.startsWith('Arrow')){e.preventDefault();studio.change({...lampAim,a:clamp(lampAim.a+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),-65,65),pitch:lampAim.p===4?0:clamp((lampAim.pitch||0)+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0),-65,65)})}}}>◎</button>}
 </>}
 </div>
}