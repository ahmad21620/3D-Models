import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react'
import {Trash2,ChevronDown,CirclePlus,Plus} from './icons'
import {products,money,bounds,place} from './model'
import Product from './Product'

export function Icon({title,children,...rest}){
 return <button aria-label={title} title={title} className="icon" {...rest}>{children}</button>
}
export function Rail({l,studio,field,title,range,format}){
 const labelId=useId()
 const value=l[field]??0,[min,max,step=.01]=range
 const update=e=>studio.change(studio.q?{...l,[field]:+e.target.value}:place(l,studio.scene.room,{[field]:+e.target.value}))
 return <label className={'rail rail-'+field}><span id={labelId}>{field==='x'?<><span className="longAxis">{title}</span><span className="shortAxis">Across</span></>:title}</span><output>{format(value)}</output>
 <input aria-labelledby={labelId} type="range" min={min} max={max} step={step} value={value} aria-valuetext={format(value)} onPointerDown={studio.start} onLostPointerCapture={studio.end} onPointerUp={studio.end} onPointerCancel={studio.cancel} onBlur={studio.end} onChange={update} style={{'--progress':100*(value-min)/(max-min)+'%'}}/></label>
}
export function Details({p,compact=false}){
 return <><div className="drawing">{!compact&&<Product id={p.id}/>}<Product id={p.id} line/></div><div className="specs">{[['Material',p.material],['Output',p.lm.toLocaleString('en-US')+' lm'],['Power',p.w+' W'],['CRI','≥ 90']].map(([title,value])=><div key={title}><small>{title}</small>{value}</div>)}</div></>
}
function TechnicalDetails({p}){
 const [open,setOpen]=useState(false),id=useId(),region=useRef(null)
 // Follow only the opening disclosure. Manual scrolling takes priority.
 useLayoutEffect(()=>{
 if(!open)return
 const content=region.current,panel=content.closest('.inspector')
 const reveal=()=>{
 const edge=content.getBoundingClientRect().bottom
 if(panel.scrollHeight>panel.clientHeight&&getComputedStyle(panel).overflowY==='auto'){
 panel.scrollTop+=Math.max(0,edge-panel.getBoundingClientRect().bottom)
 }else if(edge>innerHeight&&content.offsetHeight>0){
 const room=document.querySelector('.workspace')
 const safe=getComputedStyle(room).position==='sticky'?room.getBoundingClientRect().bottom:0
 const boundary=safe?panel.querySelector('.productHeader').getBoundingClientRect().height+safe+7:0
 const spare=content.previousElementSibling.getBoundingClientRect().top-boundary
 let shift=edge-innerHeight
 // Round the last bit of travel past any partly obscured row.
 if(safe&&content.offsetHeight>=content.firstChild.scrollHeight-1){
 for(const el of panel.querySelectorAll('.modeSwitch,.rails[aria-hidden=false] .rail')){
 const r=el.getBoundingClientRect()
 if(r.top<boundary+shift&&r.bottom>boundary+shift)shift=r.bottom-boundary+4
 }
 }
 if(spare>0)window.scrollBy(0,Math.min(spare,shift))
 }
 }
 const observer=new ResizeObserver(reveal)
 const stop=()=>observer.disconnect()
 observer.observe(content)
 const timer=setTimeout(stop,400)
 window.addEventListener('wheel',stop,{passive:true})
 window.addEventListener('touchstart',stop,{passive:true})
 return ()=>{stop();clearTimeout(timer);window.removeEventListener('wheel',stop);window.removeEventListener('touchstart',stop)}
 },[open])
 return <div className="technical">
 <button className="disclose" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}>Technical Details<Plus size={19}/></button>
 <div ref={region} className="fold" id={id} inert={!open} aria-hidden={!open}>
 <div><div className="sheetDrawing"><Details p={p} compact/><span className="measure">Ø {p.width} × H {p.height} mm</span></div></div>
 </div>
 </div>
}
const axes={x:'Left – right',z:'Depth',y:'Height'}
const degrees=v=>(v>0?'+':'')+v+'°'
export function Inspector({studio,position,setPosition}){
 const {scene}=studio
 const index=scene.lights.findIndex(q=>q.id===scene.selected),l=scene.lights[index]
 if(!l)return <aside className="inspector empty"><h2>Add a light</h2><p>Choose a fixture to see how it illuminates this room.</p></aside>
 const p=products[l.p], limits=studio.limits?.(studio.q,l)??bounds(l,scene.room)
 const mode=(i,body)=><div className="rails" aria-hidden={position!==i} inert={position!==i}>{body}</div>
 return <aside className="inspector" aria-label="Fixture controls">
 <div className="productHeader">
 <label className="fixturePicker">
 <Product id={l.p}/>
 <span><small>Fixture {index+1} of {scene.lights.length}</small><b>{p.name}</b></span>
 <ChevronDown size={21}/>
 <select aria-label="Selected light" title="Choose an installed fixture" value={l.id} onChange={e=>studio.select(e.target.value)}>
 {scene.lights.map((q,i)=><option key={q.id} value={q.id}>{i+1} · {products[q.p].name}{!q.on?' (off)':''}</option>)}
 </select>
 </label>
 <div className="fixtureMeta">
 <strong><span>{p.type} · </span>{money(p.price)}</strong>
 <button role="switch" aria-label="Power" title={l.on?'Turn light off':'Turn light on'} aria-checked={l.on} onClick={()=>studio.change({...l,on:!l.on})}><span/></button>
 <Icon title="Remove light" onClick={()=>studio.drop(l.id)}><Trash2 size={20}/></Icon>
 </div></div>
 <div className="modeSwitch" role="group" aria-label="Adjust fixture" style={{'--mode':position}}>{['Light','Position','Aim'].map((m,i)=><button key={m} aria-label={i?m:'Light settings'} aria-pressed={i===position} onClick={()=>setPosition(i)}>{m}</button>)}</div>
 <div className="instruments">
 {mode(0,<><Rail {...{l,studio}} field="b" title="Brightness" range={[0,100,1]} format={v=>v+'%'}/>
 <Rail {...{l,studio}} field="k" title="Temperature" range={[2000,6500,50]} format={v=>v+' K'}/></>)}
 {mode(1,Object.entries(limits).map(([field,range])=><Rail key={field} {...{l,studio,field,range}} title={axes[field]} format={v=>v.toFixed(2)+' m'}/>))}
 {mode(2,<><Rail {...{l,studio}} field="a" title="Direction" range={[-65,65,1]} format={degrees}/>
 {l.p!==4?<Rail {...{l,studio}} field="pitch" title="Depth angle" range={[-65,65,1]} format={degrees}/>:<p className="aimHint">The two beams turn in opposite directions along the wall.</p>}</>)}
 </div>
 <TechnicalDetails key={l.id} p={p}/>
 </aside>
}
export function Shelf({studio,open}){
 const current=studio.scene.lights.find(l=>l.id===studio.scene.selected)
 const tray=useRef(null)
 useEffect(()=>{
 const el=tray.current,tile=el.querySelector(".current")
 if(!tile)return
 const box=el.getBoundingClientRect(),r=tile.getBoundingClientRect()
 if(r.left<box.left||r.right>box.right)el.scrollBy({left:r.left<box.left?r.left-box.left:r.right-box.right,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})
 },[current?.id])
 return <footer><div className="shelfTitle"><h2>Fixtures</h2><small>Inspect or use + to add</small><button onClick={()=>open('collection')}>All fixtures →</button></div>
 <div className="tray" ref={tray} onFocus={e=>{
 if(e.target.matches(':focus-visible'))e.target.closest('.slot')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
 }}>{products.map(p=><div key={p.id} className={'slot '+(p.id===current?.p?'current':'')}>
 <button aria-label={'View '+p.name} onClick={()=>open('fixture-'+p.id)}><Product id={p.id}/><b>{p.name}</b><span>{money(p.price)}</span></button>
 <Icon title={'Add '+p.name} onClick={()=>studio.insert(p.id)}><CirclePlus size={21}/></Icon></div>)}</div></footer>
}
