import React,{useEffect,useLayoutEffect,useState,useRef} from 'react'
import {Room} from './Room'
import {levels,plans} from './plans'
import {Link,Overlay,useRoute} from '../routes'
import {Icon,Inspector,Shelf} from '../Inspector'
import {Trash2,Undo2,Redo2,Maximize2,Minimize2,Menu,ShoppingBag,Crosshair,Plus} from '../icons'
import {products,times,money,sum} from '../model'
import {limits,whole,preset,at} from './project'
import {itemName,inventory,tones} from './objects'
import './editor.css'
function Furnish({studio,item,choose}){
 const {scene,q,furnish,addObject}=studio
 const o=scene.items.find(o=>o.id===item)
 const options=Object.entries(inventory).map(([id,[label]])=><option key={id} value={id}>{label}</option>)
 return <aside className="inspector decor" aria-label="Furniture controls">
 {!o?<p>Add an item below or select one in the room.</p>:<>
 <label>Selected item<select value={o.id} onChange={e=>choose(e.target.value)}>{scene.items.map((t,i)=><option key={t.id} value={t.id}>{i+1} · {itemName(t)}</option>)}</select></label>
 <div className="row"><label>Replace with<select value="" onChange={e=>addObject(e.target.value,o)}><option value="" disabled>Choose an item</option>{options}</select></label>
 <Icon title="Remove furniture" onClick={()=>{if(furnish(o,true))choose(scene.items.find(v=>v!==o)?.id)}}><Trash2/></Icon></div>
 <div className="row"><button className="outline" onClick={()=>furnish({...o,a:(o.a+270)%360})}>↶ Rotate left</button><button className="outline" onClick={()=>furnish({...o,a:(o.a+90)%360})}>Rotate right ↷</button></div>
 {['x','z'].map((f,i)=>{
 const half=(i?q.d:q.w)/2
 return <label className="rail" key={f}>{i?'Depth':'Across'}<output>{o[f].toFixed(2)} m</output><input type="range" aria-label={i?'Depth':'Across'} min={-half} max={half} step=".05" value={o[f]} onPointerDown={studio.start} onPointerUp={studio.end} onLostPointerCapture={studio.end} onPointerCancel={studio.cancel} onBlur={studio.end} onChange={e=>furnish({...o,[f]:+e.target.value})} style={{'--progress':(o[f]+half)*50/half+'%'}}/></label>
 })}
 {['sofa','chair','arm','bench','car','art','pod','bike'].includes(o.t)&&<div className="row">{tones.map((c,i)=><button className="tone" key={i} style={{background:c}} aria-label={['Forest','Clay','Sand','Graphite','Olive','Slate'][i]} aria-pressed={(o.color||0)===i} onClick={()=>furnish({...o,color:i})}/>)}</div>}
 </>}
 </aside>
}
function Compare({studio,r}){
 const [angle,turn]=useState(35),[pair,set]=useState(['draft',studio.saved[0]?.id||'night'])
 const opts=[{id:'draft',name:'Current building',scene:studio.draft},...studio.saved,{id:'preset',name:'Original building',scene:preset},{id:'night',name:studio.time===3?'Day preview':'Night preview',scene:{...studio.draft,time:studio.time===3?1:3}}]
 return <>
 <label className="common">Orbit both rooms<input type="range" value={angle} min="3" max="83" onChange={e=>turn(+e.target.value)}/></label>
 <div className="pairs">{pair.map((id,i)=>{
 const d=opts.find(o=>o.id===id)||opts[0],s=at(d.scene,studio.q)
 return <div key={i} className="column" style={{'--row-count':5}}>
 <select value={d.id} aria-label={'Building '+(i+1)} onChange={e=>set(pair.map((n,j)=>j===i?e.target.value:n))}>{opts.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>
 <div className="compareScene"><Room data={s} camera={angle}/></div>
 <b>{studio.q.name} · {times[s.time]}</b>
 <span>{s.lights.length} lights · {s.items.length} furnishings</span>
 <button className="outline" onClick={()=>{studio.update(d.scene);r.exit()}}>Open building · {money(sum(whole(d.scene)))}</button>
 </div>
 })}</div></>
}
export function Editor({path,go,studio}){
 const route=useRoute(),{open}=route
 const {scene,q,bill,undo,redo}=studio
 const [item,choose]=useState(scene.items[0]?.id),[mode,modeTo]=useState(0),[furniture,furnishing]=useState(false),[big,expand]=useState(false)
 const canvas=useRef(),reset=useRef(),[photo,setPhoto]=useState('')
 const total=sum(bill)
 const current=scene.items.find(o=>o.id===item)||scene.items[0]
 const up=()=>go({page:'plan',level:q.i},'up')
 useEffect(()=>{
 if(route.page!=='save')return
 const out=document.createElement('canvas'),c=canvas.current
 if(!c){setPhoto('');return}
 out.width=400;out.height=Math.round(400*c.height/c.width)
 out.getContext('2d').drawImage(c,0,0,out.width,out.height);setPhoto(out.toDataURL('image/webp',.78))
 },[route.page])
 useEffect(()=>{
 function key(e){
 if(route.page||e.defaultPrevented||e.target.matches('input,select,textarea'))return
 if(e.key==='Escape'){if(big)expand(false);else up()}
 if(e.ctrlKey||e.metaKey){
 if(['z','y'].includes(e.key.toLowerCase())){e.preventDefault();e.shiftKey||e.key.toLowerCase()==='y'?redo():undo()}
 if(e.key==='s'){e.preventDefault();open('save')}
 }
 }
 window.addEventListener('keydown',key);return ()=>removeEventListener('keydown',key)
 })
 const api={...studio,limits,whole,comparison:r=><Compare studio={studio} r={r}/>}
 const tray=useRef(),anchor=useRef(),workspace=useRef()
 // Keep the tapped tile under the finger when material controls appear or
 // disappear above the mobile catalog. The room itself stays sticky.
 useLayoutEffect(()=>{
 if(anchor.current!=null&&tray.current){
 window.scrollBy(0,tray.current.getBoundingClientRect().top-anchor.current)
 anchor.current=null
 }
 },[current?.id])
 function add(t){
 const id=studio.addObject(t)
 if(!id)return
 if(getComputedStyle(workspace.current).position==='sticky'){
 anchor.current=tray.current.getBoundingClientRect().top
 }
 choose(id)
 }
 return <div className={'app office'+(big?' big':'')}>
 <header>
 <Icon title="Menu" className="mobileOnly icon" onClick={()=>open('menu')}><Menu/></Icon>
 <a href="/" title="Return to village" className="logo">VESPER</a>
 <nav><Link to="designs" open={open}>My designs</Link><Link to="compare" open={open}>Compare</Link><Link to="save" open={open}>Save design</Link></nav>
 <div className="spend"><Link to="bag" open={open} aria-label={'Building fixtures, '+money(total)} className="bag"><ShoppingBag size={18}/>{money(total)}{total>studio.budget&&<strong aria-label="Over budget">!</strong>}<span>{total>studio.budget?money(total-studio.budget)+' over':'of '+money(studio.budget)}</span></Link></div>
 </header>
 <main>
 <section ref={workspace} className="workspace">
 <div className="officeTop">
 <button className="backArea" onClick={up}>← {levels[q.i]}</button>
 <b title={q.name}>{q.name}</b>
 <button onClick={()=>go({...path,page:'walk'})}>Walk ↗</button>
 <select aria-label="Time of day" value={scene.time} onChange={e=>studio.update({...scene,time:+e.target.value})}>{times.map((n,i)=><option key={n} value={i}>{n}</option>)}</select>
 <div className="actions"><Icon title="Undo" disabled={!studio.canUndo} onClick={undo}><Undo2/></Icon><Icon title="Redo" disabled={!studio.canRedo} onClick={redo}><Redo2/></Icon><Icon title="Reset camera" onClick={()=>reset.current?.()}><Crosshair/></Icon><Icon title={big?'Exit expanded view':'Expand view'} onClick={()=>expand(!big)}>{big?<Minimize2/>:<Maximize2/>}</Icon></div>
 </div>
 <Room data={scene} studio={studio} furniture={furniture} item={current?.id} choose={choose} mode={mode} canvasRef={canvas} resetRef={reset}/>
 <div className="officeHint">{furniture?'Select an item · Drag its handle to move':mode===2?'Select a surface to aim':'Drag a light to move · Drag the room to orbit'}</div>
 <div className="officeNotice" role="status">{studio.warning||studio.notice}</div>
 </section>
 {!big&&(furniture?<Furnish studio={studio} item={current?.id} choose={choose}/>:<Inspector studio={api} position={mode} setPosition={modeTo}/>)}
 </main>
 {!big&&<div className="lower"><div className="switchShelf"><button aria-pressed={!furniture} onClick={()=>furnishing(false)}>Lighting</button><button aria-pressed={furniture} onClick={()=>furnishing(true)}>Furniture</button></div>
 {furniture?<footer ref={tray} className="catalog"><div className="tray">{Object.entries(inventory).map(([id,[label]])=><button key={id} onClick={()=>add(id)} aria-label={'Add '+label}>{label}<Plus size={17}/></button>)}</div></footer>:<Shelf studio={api} open={open}/>}</div>}
 <Overlay route={route} studio={api} photo={photo}/>
 </div>
}