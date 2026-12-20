import React,{useState,useLayoutEffect,useRef} from 'react'
import * as T from 'three'
import {setup,V,PI} from './model'
import {sample,lightsArt,viewWindow,spots} from './spatial'
import {dispose,point,ground,ray} from './Atlas'
import {clamp,unit,products} from '../model'
import {inventory} from './objects'
export function Room({data,studio,furniture,item,choose,mode,camera,canvasRef,resetRef}){
 const ref=useRef(),box=useRef(),api=useRef(),now=useRef()
 const [failed,fail]=useState(false)
 const {room:q,items,lights,time,selected}=data
 const selectedLamp=lights.find(l=>l.id===selected)
 const lampAim=!furniture&&mode===2&&selectedLamp
 now.current={data,studio,furniture,item,choose,mode,camera,lampAim}
 useLayoutEffect(()=>{
 const el=ref.current
 if(canvasRef)canvasRef.current=null
 let env
 try{env=setup(el)}catch{fail(true);return}
 if(canvasRef)canvasRef.current=env.renderer.domElement
 const {renderer,scene,cam,frame,sun,sky,light}=env
 light(Math.max(q.w,7))
 let current,fixture,room,illumination,drag,raf,a=-.61,tilt=.54
 function draw(){
 const {data,camera,furniture,item,lampAim}=now.current
 if(!el.clientWidth||!el.clientHeight)return
 if(current?.items!==data.items||current?.time!==data.time){
 if(room){scene.remove(room);dispose(room)}
 room=sample(q,data.items)
 if(!['gallery','foyer','forum','garage'].includes(q.type))viewWindow(room,q,data.time===3)
 scene.add(room)
 sky.intensity=[1.09,1.96,1.13,.37][data.time];sun.intensity=[1.18,2.1,.78,.08][data.time]
 sky.color.set(['#ffc69b','#fff7eb','#ffd6b8','#8194ce'][data.time])
 }
 if(current?.lights!==data.lights){
 if(fixture){scene.remove(fixture,illumination);dispose(fixture);dispose(illumination)}
 fixture=lightsArt(data.lights)
 illumination=new T.Group();spots(illumination,data.lights)
 scene.add(fixture,illumination)
 }
 current=data
 if(camera!==undefined)a=-camera*PI/180
 const ratio=el.clientWidth/el.clientHeight
 const w=q.w*Math.cos(a)-q.d*Math.sin(a),d=q.d*Math.cos(a)-q.w*Math.sin(a)
 const h=d*Math.sin(tilt)+3.6*Math.cos(tilt)+.38
 frame(Math.max((w+.9)*1.08,h*ratio),a,tilt,new V(0,1.38,0))
 const dots=box.current.querySelectorAll('[data-object]')
 for(const dot of dots){
 const o=[...data.lights,...data.items].find(o=>o.id===dot.dataset.object)
 if(!o)continue
 let x=o.x,z=o.z,y=o.t?.68:unit(o)
 if(dot.dataset.aim){
 x+=y*Math.tan(o.a*PI/180);z+=y*Math.tan((o.pitch||0)*PI/180)
 x=clamp(x,-q.w/2,q.w/2);z=clamp(z,-q.d/2,q.d/2);y=.1
 }
 const [X,Y]=point(cam,x,y,z)
 dot.style.left=X+'%';dot.style.top=Y+'%'
 }
 }
 function update(){cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)}
 const start=(e,id,aim=false)=>{
 const {data,furniture,studio,choose,lampAim}=now.current
 if(!studio||e.button!==0)return
 let object
 if(!id&&furniture){const m=ray(e,cam).intersectObject(room).find(h=>h.object.userData.ids?.[h.instanceId])
 id=m?.object.userData.ids[m.instanceId]}
 if(id){
 object=(furniture?data.items:data.lights).find(o=>o.id===id)
 if(!object)return
 if(!aim){if(furniture)choose(id);else studio.select(id)}
 }
 const y=aim?0:object&&!furniture?unit(object):0
 const start=ground(e,cam,y)
 drag={x:e.clientX,y:e.clientY,a,tilt,object,start,height:y,aim}
 if(object)studio.start()
 e.currentTarget.setPointerCapture(e.pointerId)
 }
 const move=e=>{
 if(!drag)return
 const {studio}=now.current,{x,y,a:initial,object:o,start,height,aim}=drag
 if(Math.hypot(e.clientX-x,e.clientY-y)<3&&!drag.moved)return
 drag.moved=true
 if(!o){a=clamp(initial+(e.clientX-x)*.005,-1.47,-.03);tilt=clamp(drag.tilt+(e.clientY-y)*.005,.22,1.4);update();return}
 const p=ground(e,cam,height)
 if(!p||!start)return
 const pos={...o,x:+(o.x+p.x-start.x).toFixed(2),z:+(o.z+p.z-start.z).toFixed(2)}
 if(aim)aimAt(p,o)
 else if(o.t)studio.furnish(pos)
 else studio.change(pos)
 }
 function aimAt(p,l){
 if(!p)return
 const angle=x=>clamp(Math.round(Math.atan(x/unit(l))*180/PI),-65,65)
 now.current.studio.change({...l,a:angle(p.x-l.x),pitch:l.p===4?0:angle(p.z-l.z)})
 }
 function finish(e){
 if(!drag)return
 const {studio,lampAim}=now.current
 if(e.type==='pointercancel')studio.cancel()
 else if(drag.object)studio.end()
 else if(!drag.moved&&lampAim)aimAt(ground(e,cam),lampAim)
 drag=null
 }
 api.current={update,start,move,finish}
 if(resetRef)resetRef.current=()=>{a=-.61;tilt=.54;update()}
 const ro=new ResizeObserver(update);ro.observe(el);draw()
 return ()=>{ro.disconnect();cancelAnimationFrame(raf);dispose(scene);env.release()}
 },[q.key])
 useLayoutEffect(()=>api.current?.update(),[items,lights,furniture,item,mode,camera,time,selected])
 const bind=(id,aim)=>({onPointerDown:e=>api.current?.start(e,id,aim),onPointerMove:e=>api.current?.move(e),onPointerUp:e=>api.current?.finish(e),onPointerCancel:e=>api.current?.finish(e)})
 return <div className="workModel" ref={box}>
 <div className="viewport" role="img" ref={ref} {...bind()} aria-label={q.name+' cutaway'}/>
 {failed?<p className="fallbackNote">WebGL unavailable. Edit with the inspector or enable 3D and reload.</p>:studio&&<>
 {(furniture?items.filter(o=>o.id===item):lights).map(o=><button key={o.id} data-object={o.id} className={'workPin '+(o.t||o.id===selected?'chosen':'')} aria-label={o.t?'Move '+inventory[o.t][0]:'Select '+products[o.p].name} {...bind(o.id)}
 onClick={e=>{if(e.detail===0&&!o.t)studio.select(o.id)}}
 onKeyDown={e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();const p={...o,x:o.x+(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0),z:o.z+(e.key==='ArrowDown'?.1:e.key==='ArrowUp'?-.1:0)};if(o.t)studio.furnish(p);else studio.change(p)}}>{o.t||o.id===selected?'✥':''}</button>)}
 {lampAim&&<button className="workPin landing" data-aim="1" data-object={selected} aria-label="Beam target" {...bind(selected,true)} onKeyDown={e=>{if(e.key.startsWith('Arrow')){e.preventDefault();studio.change({...lampAim,a:clamp(lampAim.a+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),-65,65),pitch:clamp((lampAim.pitch||0)+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0),-65,65)})}}}>◎</button>}
 </>}
 </div>
}