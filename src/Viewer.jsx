import React,{useEffect,useRef,useState} from 'react'
import Stage from './Stage'
import {Room} from './obsidian/Room'
import {plans,levels} from './obsidian/plans'
import {readHome} from './useStudio'
import {rooms,times,clamp} from './model'
import {Crosshair} from './icons'
import './viewer.css'

const house={start:[40,20],max:86,low:14,high:52}
const office={start:[35,31],max:84,low:13,high:80}

function Orbit({scene,home,up}){
 const {start,max,low,high}=home?house:office
 const [[angle,tilt],set]=useState(start),drag=useRef(null)
 const move=(a,t)=>set([clamp(a,2,max),clamp(t,low,high)])
 const nudge=(x,y)=>move(angle+x,tilt+y)
 function begin(e){
  if(e.button!==0||!e.isPrimary||drag.current)return
  e.preventDefault()
  e.currentTarget.focus({preventScroll:true})
  e.currentTarget.setPointerCapture(e.pointerId)
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,angle,tilt}
 }
 function orbit(e){
  const d=drag.current
  if(d?.id===e.pointerId)move(d.angle-(e.clientX-d.x)*.25,d.tilt+(e.clientY-d.y)*.15)
 }
 function cancel(){
  const d=drag.current
  if(d)set([d.angle,d.tilt])
  drag.current=null
 }
 useEffect(()=>{
  function escape(e){
   if(e.key!=='Escape'||e.defaultPrevented||e.target.matches?.('select'))return
   if(drag.current)cancel()
   else up()
  }
  window.addEventListener('keydown',escape)
  window.addEventListener('blur',cancel)
  return ()=>{window.removeEventListener('keydown',escape);window.removeEventListener('blur',cancel)}
 },[up])
 function key(e){
  if(e.altKey||e.ctrlKey||e.metaKey||drag.current)return
  switch(e.key){
   case 'ArrowLeft': nudge(-5,0);break
   case 'ArrowRight': nudge(5,0);break
   case 'ArrowDown': nudge(0,-4);break
   case 'ArrowUp': nudge(0,4);break
   case 'Home': move(2,tilt);break
   case 'End': move(max,tilt);break
   default:return
  }
  e.preventDefault()
 }
 return <>
  <div className="viewerStage" tabIndex={0} role="slider" aria-label="Orbit room" aria-describedby="orbitHelp"
   aria-valuemin={2} aria-valuemax={max} aria-valuenow={Math.round(angle)} aria-valuetext={Math.round(angle)+'° rotation, '+Math.round(tilt)+'° tilt'}
   onPointerDown={begin} onPointerMove={orbit} onPointerUp={e=>{if(drag.current?.id===e.pointerId)drag.current=null}}
   onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)cancel()}} onKeyDown={key}>
   {home?<Stage preview scene={scene} angle={angle} tilt={tilt}/>:<Room data={scene} camera={angle} cameraTilt={tilt}/>}
  </div>
  <div className="viewerTools">
   <span id="orbitHelp">Drag or use arrow keys to orbit and tilt</span>
   <button aria-label="Orbit left" onClick={()=>nudge(-5,0)}>←</button>
   <button aria-label="Tilt up" onClick={()=>nudge(0,4)}>↑</button>
   <button aria-label="Tilt down" onClick={()=>nudge(0,-4)}>↓</button>
   <button aria-label="Orbit right" onClick={()=>nudge(5,0)}>→</button>
   <button aria-label="Reset camera" title="Reset camera" onClick={()=>set(start)}><Crosshair size={18}/>Reset</button>
  </div>
 </>
}

function Viewer({home,scene,up,choices,index,choose,setTime,walk,back}){
 return <div className="sceneViewer">
  <div className="viewerBar">
   <a className="logo" href="/" aria-label="Vesper village" title="Return to village">VESPER</a>
   <button onClick={up}>← {back}</button>
   <select className="viewerChoice" aria-label={home?'Home':'Room'} value={index} onChange={e=>choose(+e.target.value)}>
    {choices.map((name,i)=><option key={i} value={i}>{name}</option>)}
   </select>
   <select aria-label="Time of day" value={scene.time} onChange={e=>setTime(+e.target.value)}>
    {times.map((name,i)=><option key={i} value={i}>{name}</option>)}
   </select>
   {walk&&<button className="viewerWalk" onClick={walk}>Walk ↗</button>}
  </div>
  <Orbit key={home?index:scene.room.key} home={home} scene={scene} up={up}/>
 </div>
}

export function AreaViewer({studio,go,path}){
 return <Viewer scene={studio.scene} setTime={studio.setTime} index={path.area}
  choices={plans[path.level].map(q=>q.name)} choose={area=>go({...path,area},true)}
  back={levels[path.level]} up={()=>go({page:'plan',level:path.level},'up')}
  walk={()=>go({...path,page:'walk'})}/>
}

export function HomeViewer(){
 const [{scene}]=useState(readHome)
 const [time,setTime]=useState(scene.time)
 return <Viewer home scene={{...scene,time}} setTime={setTime} index={scene.room}
  choices={rooms.map(([home,name])=>home+' · '+name)} choose={n=>location.assign('?home='+n)}
  back="Village" up={()=>location.assign('/')}/>
}
