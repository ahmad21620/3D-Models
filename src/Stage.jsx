import React,{useRef,useState,useLayoutEffect} from 'react'
import {Move,Rotate3D} from './icons'
import {createRenderer} from './renderer'
import {clamp,place,products,rooms,unit} from './model'

export default function Stage({scene,angle,tilt,orbit,select,change,start,end,cancel,aim=false,preview=false,snapshot}){
 const ref=useRef(),box=useRef(),engine=useRef(),drag=useRef(),live=useRef(),[fallback,fail]=useState(false)
 const [anchors,set]=useState({points:[],corners:[],w:1,h:1})
 live.current={scene,angle,tilt,aim}
 useLayoutEffect(()=>{
 const cv=ref.current
 function lost(){fail(true)}
 cv.addEventListener('webglcontextlost',lost)
 try{
 engine.current=createRenderer(cv,(points,corners,w,h,target,mount)=>{if(!preview)set({points,corners,w,h,target,mount})})
 }catch(err){console.error(err);fail(true)}
 const ro=new ResizeObserver(()=>{const v=live.current;engine.current?.update(v.scene,v.angle,v.tilt,v.aim)})
 ro.observe(cv)
 return ()=>{ro.disconnect();engine.current?.destroy();cv.removeEventListener('webglcontextlost',lost)}
 },[])
 useLayoutEffect(()=>{
 engine.current?.update(scene,angle,tilt,aim)
 if(snapshot)snapshot.current=ref.current
 },[scene,angle,tilt,aim])
 const point=(e,l)=>{
 const r=ref.current.getBoundingClientRect()
 return engine.current?.unproject(e.clientX-r.left,e.clientY-r.top,l)
 }
 function direct(e,l){
 const r=ref.current.getBoundingClientRect()
 change(engine.current.aimAt(e.clientX-r.left,e.clientY-r.top,l))
 }
 function down(e,id){
 if(preview||e.button!==0||drag.current)return
 e.preventDefault();e.stopPropagation()
 e.currentTarget.setPointerCapture(e.pointerId)
 e.currentTarget.focus({preventScroll:true})
 const handle=!!e.currentTarget.closest('.rotator')
 const rect=ref.current.getBoundingClientRect()
 const [tx,ty]=anchors.target||[Infinity,Infinity]
 const onTarget=Math.hypot(e.clientX-rect.left-tx,e.clientY-rect.top-ty)<=14
 const beam=aim&&!handle&&(!id||onTarget)
 const l=scene.lights.find(q=>q.id===(beam?scene.selected:id))
 if(l){select(l.id);start()}
 drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,a:angle,t:tilt,l,beam,handle,origin:l&&point(e,l)}
 if(beam&&l&&!onTarget)direct(e,l)
 }
 function move(e){
 const d=drag.current
 if(!d||d.id!==e.pointerId)return
 const dx=e.clientX-d.x,dy=e.clientY-d.y
 if(Math.abs(dx)+Math.abs(dy)>3)d.moved=true
 if(d.beam&&d.l)return d.moved&&direct(e,d.l)
 if(aim&&d.l)return
 if(!d.l)return orbit(clamp(d.a+(d.handle?dx/(w*.0055):-dx*.19),2,86),clamp(d.t+dy*.09,14,52))
 const now=point(e,d.l)
 if(now&&d.origin){
 const delta=now.sub(d.origin),l=d.l
 change(place(l,scene.room,{x:l.x+delta.x,y:l.y+delta.y,z:l.z+delta.z}))
 }
 }
 function done(e,abort){
 const d=drag.current
 if(!d||e.pointerId!==undefined&&e.pointerId!==d.id)return
 drag.current=null
 if(!d.l&&!d.moved&&e.currentTarget.closest('.stage')&&e.target.closest('.rotator')&&!abort)spin(angle>72?-40:10)
 if(d.l)abort?cancel():end()
 else if(abort)orbit(d.a,d.t)
 }
 const {points,corners,w,h,target,mount}=anchors
 const front=corners[1]?.[1]??h
 const span=(corners[2]?.[0]-corners[0]?.[0])||w
 const base=Math.min(h+(w<550?14:32),front+(w<550?24:40))
 const radius=Math.min(.39*h,Math.max(span*.124,front-(corners[0]?.[1]+corners[2]?.[1])/2)+span*.045)||h*.23
 const fixture=scene.lights.find(l=>l.id===scene.selected)
 const chosen=points.find(p=>p[0]===scene.selected)
 const spin=(delta)=>orbit(clamp(angle+delta,2,86),tilt)
 const orbitKeys=e=>{
 if(e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();orbit(angle,clamp(tilt+(e.key==='ArrowUp'?3:-3),14,52));return}
 if(['Home','End'].includes(e.key))e.preventDefault()
 if(e.key==='Home')orbit(2,tilt)
 if(e.key==='End')orbit(86,tilt)
 if(e.key.startsWith('Arrow')){e.preventDefault();spin(['ArrowRight','ArrowUp'].includes(e.key)?5:-5)}
 }
 const interactions=preview?{}:{
  onPointerMove:move,onPointerUp:e=>done(e,false),onPointerCancel:e=>done(e,true),
  onKeyDown:e=>{if(e.key==='Escape'&&drag.current){e.stopPropagation();done(e,true)}}
 }
 return <div className={aim?"stage aiming":"stage"} ref={box} {...interactions}>
 {!preview&&!fallback&&<div className="orbit" style={{bottom:'auto',height:2.1*radius,width:span*1.14,left:(w-span*1.14)/2,top:base-1.973*radius}}>
 <svg viewBox="0 0 1000 380" preserveAspectRatio="none" aria-hidden="true">
 <ellipse cx="500" cy="176" rx="482" ry="181" stroke="currentColor" fill="none" vectorEffect="non-scaling-stroke"/>
 {Array.from({length:72},(_,i)=>{let a=i*Math.PI/36,r=i%6===0?13:6;return <line key={i} x1={500+477*Math.cos(a)} y1={176+178*Math.sin(a)} x2={500+(477+r)*Math.cos(a)} y2={176+(178+r)*Math.sin(a)} stroke="currentColor" vectorEffect="non-scaling-stroke"/>})}
 </svg>
 
 </div>}
 <canvas style={{cursor:aim?"crosshair":undefined}} tabIndex={preview?undefined:-1} ref={ref} aria-label={rooms[scene.room][1]+' lighting preview'} onPointerDown={preview?undefined:e=>down(e)}/>
 {fallback&&<div className="fallback" style={{backgroundImage:'url(/'+rooms[scene.room][2]+'.webp)'}}>3D preview unavailable. Enable WebGL and reload.</div>}
 {!preview&&<>
 <svg className="dimensions" aria-hidden="true" width="100%" height="100%">
 {angle>24&&angle<64&&corners.slice(0,2).map(([x,y],i)=>{
 const [x2,y2]=corners[i+1],dx=x2-x,dy=y2-y,deg=Math.atan2(dy,dx)*180/Math.PI,len=Math.hypot(dx,dy)
 return <g key={i} transform={'translate('+x+' '+y+') rotate('+deg+')'}><path d={'M6 9v10m0 -5H'+(len-6)+'m0 -5v10'} fill="none" stroke="currentColor"/><text x={len/2} y="29" textAnchor="middle">{i?'5.08':'4.36'} m</text></g>
 })}
 {mount&&<path d={'M'+mount.map(p=>p.join(' ')).join(' L')} stroke="#f0e2c5" strokeOpacity=".47" strokeDasharray="3 4" strokeWidth="1" fill="none"/>}
 {chosen&&target&&aim&&<g className="beam" transform={'translate('+chosen[1]+' '+chosen[2]+') rotate('+Math.atan2(target[1]-chosen[2],target[0]-chosen[1])*180/Math.PI+')'}>
 <Beam distance={Math.hypot(target[1]-chosen[2],target[0]-chosen[1])} lamp={fixture}/>
 </g>}
 {chosen&&<path className="tether" d={'M'+chosen[1]+' '+chosen[2]+' L'+Math.min(w,chosen[1]+w*.26)+' '+h*.17+' H'+(w/.972)} fill="none" stroke="#ff7900" strokeWidth="1.8"/>}
 </svg>
 {scene.lights.map((l,i)=>{
 let p=points.find(v=>v[0]===l.id),active=l.id===scene.selected
 if(!p||fallback)return null
 const above=points.some(q=>q!==p&&Math.abs(q[1]-p[1])<36&&q[2]>p[2]&&q[2]-p[2]<55)
 return <button key={l.id} className={'pin '+(active?'active':'')+(above?' above':'')} aria-pressed={active} aria-label={(aim?'Select ':'Move ')+products[l.p].name+' '+(i+1)} title={aim?'Select '+products[l.p].name:'Drag '+products[l.p].name+' or use arrow keys'} style={{left:p[1],top:p[2]}}
 onPointerDown={e=>down(e,l.id)} onClick={e=>{if(!e.detail)select(l.id)}} onKeyDown={e=>{
 if(e.key.startsWith('Arrow')){
 e.preventDefault();select(l.id)
 const n=e.shiftKey?.25:.05,dx=e.key==='ArrowRight'?n:e.key==='ArrowLeft'?-n:0,dy=e.key==='ArrowUp'?n:e.key==='ArrowDown'?-n:0
 if(aim){
 const step=e.shiftKey?5:1
 const a=clamp(l.a+Math.sign(dx||(l.p===4?dy:0))*step,-65,65)
 return change(l.p===4?{...l,a}:{...l,a,pitch:clamp((l.pitch||0)+Math.sign(dy)*step,-65,65)})
 }
 change(place(l,scene.room,l.p===4?{z:l.z+dx,y:l.y+dy}:{x:l.x+dx,z:l.z-dy}))
 }
 }}><span>{active&&<Move size={17}/>}</span></button>
 })}
 {!fallback&&<button className="rotator" title="Drag to orbit · Shift + ↑ or ↓ to tilt" aria-valuetext={Math.round(angle)+'° rotation, '+Math.round(tilt)+'° tilt. Shift and Up or Down to tilt.'} role="slider" aria-label="Orbit room" aria-valuenow={Math.round(angle)} aria-valuemin={2} aria-valuemax={86} style={{left:(50+(angle-40)*.55)+'%',top:base-radius*(1-Math.sqrt(Math.max(0,1-((angle-40)*.0055*w/(span*.55))**2)))}} onPointerDown={e=>down(e)} onKeyDown={orbitKeys} onClick={e=>{if(e.detail===0)spin(angle>72?-40:10)}}><span><Rotate3D size={17}/><strong className="deg">{Math.round(angle)}°</strong></span></button>}
 </>}
 </div>
}
function Beam({distance:d,lamp:l}){
 const r=Math.min(d*.21,70)
 return <>
 <defs><radialGradient id="wash"><stop stopColor={l.k<4000?'#ffbf57':'#fff9e4'} stopOpacity=".73"/><stop offset="1" stopColor={l.k<4000?'#ff8b07':'#c3d6ff'} stopOpacity="0"/></radialGradient></defs>
 <ellipse cx={d*.48} cy="0" rx={d*.59} ry={r} fill="url(#wash)" opacity={l.on?l.b/100:0}/>
 <path d={'M0 0 H'+d} stroke="white" strokeDasharray="3 4"/>
 <g className="target" transform={'translate('+d+' 0)'} stroke="white" fill="none" style={{filter:'drop-shadow(0 1px 2px #321)'}}>
 <circle r="14"/><circle r="11"/><circle r="4" fill="#ff7500"/>
 </g></>
}
