import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {editingEnabled} from './viewMode'
import {HomeViewer} from './Viewer'
import {createRoot} from 'react-dom/client'
import Stage from './Stage'
import {rooms,times,money,sum} from './model'
import {useStudio} from './useStudio'
import {useRoute,Link,Overlay} from './routes'
import {Icon,Inspector,Shelf} from './Inspector'
import {Menu,ShoppingBag,Sunrise,Sun,Sunset,Moon,Undo2,Redo2,Maximize2,Minimize2,Crosshair,ChevronDown,TriangleAlert} from './icons'
import '@fontsource-variable/dm-sans/index.css'
import './stage.css'
import './studio.css'
import './responsive.css'
import './sheets.css'
import './polish.css'
import './instruments.css'
import './rooms.css'

import {District} from './obsidian/District'
import {prepareStreets} from './obsidian/streets'
import {prepareGround} from './obsidian/turf'
import {prepareTransport} from './obsidian/daylight'
import {prepareSurfaces} from './obsidian/surfaces'
import {prepareModels} from './obsidian/models'
function App(){
 const studio=useStudio(),route=useRoute(),{scene,budget}=studio,{open}=route
 const [cam,move]=useState([40,20]),[big,expand]=useState(false),[position,mode]=useState(0),snap=useRef(),[photo,capture]=useState('')
 const selected=scene.lights.find(q=>q.id===scene.selected)
 const total=sum(scene),diff=budget-total
 const [name,type]=rooms[scene.room]
 const anim=useRef(),scrollBeforeExpand=useRef(null)
 useLayoutEffect(()=>{
 if(!big&&scrollBeforeExpand.current!==null){
 window.scrollTo({top:scrollBeforeExpand.current,behavior:'instant'})
 scrollBeforeExpand.current=null
 }
 },[big])
 function toggleView(){
 if(!big)scrollBeforeExpand.current=window.scrollY
 expand(!big)
 }
 const orbit=(a,t)=>{cancelAnimationFrame(anim.current);move([a,t])}
 const reset=()=>{
 cancelAnimationFrame(anim.current)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){move([40,20]);return}
 const start=performance.now()
 function frame(){
 const t=Math.min(1,(performance.now()-start)/300),rem=(1-t)**3
 move([40+(cam[0]-40)*rem,20+(cam[1]-20)*rem])
 if(t<1)anim.current=requestAnimationFrame(frame)
 }
 frame()
 }
 useEffect(()=>{
 if(route.page==='save'&&snap.current){
 let pending
 const img=snap.current,out=document.createElement('canvas')
 function take(){
 if(!img.width||!img.height)return
 out.width=480;out.height=Math.round(480*img.height/img.width)
 out.getContext('2d').drawImage(img,0,0,out.width,out.height)
 capture(out.toDataURL('image/webp',.84))
 }
 take();pending=setTimeout(take,440);return ()=>clearTimeout(pending)
 }
 },[route.page])
 useEffect(()=>{
 const key=e=>{
 if(e.defaultPrevented||route.page||e.target.matches('input:not([type=range]), textarea'))return
 if(e.key==='Escape'){if(big)expand(false);else mode(0)}
 if(e.ctrlKey||e.metaKey){
 if(['z','y'].includes(e.key.toLowerCase())){e.preventDefault();e.shiftKey||e.key.toLowerCase()==='y'?studio.redo():studio.undo()}
 if(e.key.toLowerCase()==='s'){e.preventDefault();open('save')}
 }
 }
 window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 useEffect(()=>{history.replaceState(history.state,'','?home='+scene.room+location.hash)},[scene.room])
 useEffect(()=>{mode(0)},[scene.room,!!scene.selected])
 return <div className={'app'+(big?' big':'')}>
 <header>
 <Icon title="Menu" className="mobileOnly icon" onClick={()=>open('menu')}><Menu/></Icon>
 <a href="/" title="Return to village" className="logo">VESPER</a>
 <nav><span aria-current="page">Studio</span>
 <Link to="designs" open={open}>My designs</Link><Link to="compare" open={open}>Compare</Link><Link to="save" open={open}>Save design</Link></nav>
 <div className="spend">
 <Link to="bag" open={open} aria-label={'Shopping bag, '+money(total)+(diff<0?', '+money(-diff)+' over budget':' of '+money(budget))} className="bag"><ShoppingBag size={20}/>{money(total)}<span>{diff<0?<><TriangleAlert size={16}/> {money(-diff)} over</>:'of '+money(budget)}</span></Link>
 </div>
 </header>
 <main>
 <section className="workspace" aria-label="Room studio">
 <Stage aim={position===2&&!!scene.selected} scene={scene} angle={cam[0]} tilt={cam[1]} orbit={orbit} select={studio.select} change={studio.change} start={studio.start} end={studio.end} cancel={studio.cancel} snapshot={snap}/>
 <div className="roomControl">
 <button className="roomLabel" aria-label={'Change room, '+name} aria-haspopup="dialog" aria-expanded={route.page==='rooms'} onClick={()=>open('rooms')}>
 <small>{type}</small><h1>{name.replace(' ','\n')}</h1>
 <span className="roomAction"><span>Change room</span><ChevronDown size={18}/></span>
 </button>
 <div className="time" aria-label="Time of day" role="group">{[Sunrise,Sun,Sunset,Moon].map((Symbol,i)=><button key={i} aria-pressed={i===scene.time} onClick={()=>{if(i!==scene.time)studio.update({...scene,time:i})}}><Symbol/>{times[i]}</button>)}</div>
 <p className="hint">{position===2&&selected?!selected.on||!selected.b?'Turn up the light to see the beam.':selected.p===4?'Drag the lower target.':'Tap a surface below the light to aim.':<>{selected&&<>Drag a light to move it.<br/></>}Drag the room to orbit.</>}</p>
 </div>
 <div className="tools">
 <Icon title="Undo" disabled={!studio.canUndo} onClick={studio.undo}><Undo2/></Icon>
 <Icon title="Redo" disabled={!studio.canRedo} onClick={studio.redo}><Redo2/></Icon>
 <Icon title={big?'Exit expanded view':'Expand view'} onClick={toggleView}>{big?<Minimize2/>:<Maximize2/>}</Icon>
 <Icon title="Reset camera" onClick={reset}><Crosshair/></Icon>
 </div>
 <div className="live" role="status">{!route.page&&(studio.warning||studio.notice)}</div>
 </section>
 <Inspector studio={studio} position={position} setPosition={mode}/>
 </main>
 <Shelf studio={studio} open={open}/>
 <Overlay route={route} studio={studio} photo={photo}/>
 </div>
}
const app=createRoot(document.getElementById('root'))
if(new URLSearchParams(location.search).has('home'))app.render(editingEnabled?<App/>:<HomeViewer/>)
else Promise.all([
 prepareModels(),
 Promise.race([Promise.all([prepareSurfaces(),prepareTransport(),prepareGround(),prepareStreets()]),new Promise(resolve=>setTimeout(resolve,2400))])
]).then(()=>app.render(<District/>))
