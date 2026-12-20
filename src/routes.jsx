import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {X,ArrowLeft,ArrowRight,Plus,Minus,Check,Trash2,Pencil,TriangleAlert} from './icons'
import {initial,products,rooms,times,money,sum,maxLights} from './model'
import Stage from './Stage'
import Product from './Product'
import {Details,Icon} from './Inspector'
import {preload} from 'react-dom'

const previewURL=key=>'/'+key+'-preview.webp'

function route(){
 const key=location.hash.slice(1)
 return /^(bag|checkout|receipt|designs|save|compare|rooms|menu|collection|fixture-[0-5])$/.test(key)?key:''
}
export function useRoute(){
 useEffect(()=>{
   for(const [,,key] of rooms)preload(previewURL(key),{as:'image',fetchPriority:'low'})
 },[])
 const [page,set]=useState(route)
 const refs=useRef([]),root=useRef(null)
 useEffect(()=>{
 const read=()=>set(route())
 window.addEventListener('popstate',read);window.addEventListener('hashchange',read)
 return ()=>{window.removeEventListener('popstate',read);window.removeEventListener('hashchange',read)}
 },[])
 const open=(dest,replace=false)=>{
 const current=route()
 if(current===dest)return
 const depth=history.state?.level||0
 if(!replace){
 const el=document.activeElement
 refs.current[depth]={el,index:[...document.querySelectorAll('dialog .content :is(a,button,input,select)')].indexOf(el),top:document.querySelector('dialog .sheet')?.scrollTop||0}
 if(!current)root.current=document.activeElement
 }
 history[replace?'replaceState':'pushState']({parent:replace?history.state?.parent:current,level:depth+(replace?0:1)},'',dest?'#'+dest:location.pathname+location.search)
 set(dest)
 }
 const close=()=>{if(history.state?.level)history.back();else open('',true)}
 const exit=()=>{if(history.state?.level)history.go(-history.state.level);else open('',true)}
 return {page,open,exit,close,root,refs}
}
export function Link({to,open,children,...rest}){
 return <a href={'#'+to} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();open(to)}}} {...rest}>{children}</a>
}
const title={menu:'Studio',rooms:'Choose a room',bag:'Your bag',checkout:'Checkout',receipt:'Order confirmed',save:'Save design',designs:'My designs',collection:'Add light',compare:'Compare designs'}
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
export function Overlay({route:r,studio,photo}){
 const ref=useRef(),[shown,show]=useState(r.page),[fields,edit]=useState({}),[naming,name]=useState(''),[pair,choose]=useState(['',''])
 const previous=useRef(0),a=useRef()
 useLayoutEffect(()=>{
 const dialog=ref.current
 const sheet=dialog.querySelector('.sheet')
 const depth=history.state?.level||0
 const reverse=previous.current>depth
 previous.current=depth
 if(r.page){
 const fresh=!dialog.open
 show(r.page)
 if(fresh)dialog.showModal()
 if(fresh||a.current?.effect?.getTiming().direction==='reverse'){
 const from=fresh?'translateX(100%)':getComputedStyle(sheet).transform
 a.current?.cancel()
 a.current=sheet.animate([{transform:from},{transform:'translateX(0)'}],{duration:reduce()?0:240,easing:'cubic-bezier(.2,0,.2,1)'})
 }
 const frame=requestAnimationFrame(()=>{
 sheet.scrollTop=reverse?r.refs.current[depth]?.top||0:0
 const record=r.refs.current[depth]
 const old=record?.el?.isConnected?record.el:sheet.querySelectorAll('.content :is(a,button,input,select)')[record?.index]
 const focus=reverse&&old?.isConnected?old:sheet.querySelector('[data-first]')||sheet.querySelector('h2')
 focus?.focus({preventScroll:true})
 })
 return ()=>cancelAnimationFrame(frame)
 }
 if(!dialog.open)return
 const from=getComputedStyle(sheet).transform
 a.current?.cancel()
 const anim=sheet.animate([{transform:'translateX(100%)'},{transform:from}],{duration:reduce()?0:180,direction:'reverse',easing:'ease-out'})
 a.current=anim
 anim.onfinish=()=>{
 if(a.current!==anim)return
 dialog.close();show('');r.root.current?.focus({preventScroll:true})
 }
 return ()=>{anim.onfinish=null}
 },[r.page])
 const page=r.page||shown,p=page.startsWith('fixture-')?products[+page.at(-1)]:null
 const args={r,studio}
 const {scene}=studio
 return <dialog ref={ref} aria-labelledby="modalHeading" className={page==='compare'?'compare':''} onCancel={e=>{e.preventDefault();r.close()}} onClick={e=>{if(e.target===ref.current)r.close()}}>
 <div className="sheet" inert={!r.page}>
 {page&&<div key={page} className="content">
 <div className="modalHeader"><h2 tabIndex="-1" id="modalHeading">{page==='receipt'&&!studio.orders.length?'Receipt':p?.name||title[page]}</h2><Icon title="Close" onClick={r.close}><X/></Icon></div>
 {studio.warning&&<p role="alert" className="over warning">{studio.warning}</p>}
 {studio.notice&&/space|limit|occupied/i.test(studio.notice)&&<p role="status" className="over warning">{studio.notice}</p>}
 {page==='menu'&&<div className="menu">{['designs','save','compare'].map(t=><Link key={t} open={d=>r.open(d,true)} to={t}>{title[t]} <ArrowRight/></Link>)}</div>}
 {page==='rooms'&&rooms.map(([location,type,key],i)=><button className="roomOption" aria-pressed={i===scene.room} key={key} onClick={()=>{if(scene.room!==i){studio.update(initial(i));studio.notify('Room changed · Undo to return')}r.exit()}}><img src={previewURL(key)} alt=""/><span><small>{type}</small>{location}</span>{scene.room===i?<Check size={22}/>:<ArrowRight size={20}/>}</button>)}
 {page==='rooms'&&<p>Each room starts with its own lighting. Save the current design to keep a copy.</p>}
 {page==='collection'&&<div className="collection">{products.map(q=><button key={q.id} onClick={()=>r.open('fixture-'+q.id)}><Product id={q.id}/><b>{q.name}</b>{q.type} · {money(q.price)}</button>)}</div>}
 {p&&<><div className="row"><small>{p.type} — Ø {p.width} mm</small><b>{money(p.price)}</b></div><Details p={p}/>
 <p>{['A shallow oval of opaline glass. A broad wash of light softens the edges of a seating area.','An expansive glass shade for a generous pool of light above a large dining table.','A tapered steel pendant with a focused beam for reading and task lighting.','A slender curved stem holds a warm bronze shade above a lounge chair.','Twin beams graze the wall above and below a machined brass cylinder.','A compact frosted dome for a soft glow at the bedside or across a low table.'][p.id]}</p>
 <p>Dim to 0% · 2,000–6,500 K · Adjustable beam</p><div className="push"/>
 {history.state?.parent!=='collection'&&<button className="outline" onClick={()=>r.open('collection',true)}>View collection</button>}
 <button className="primary" disabled={scene.lights.length>=maxLights} onClick={()=>{if(studio.insert(p.id))r.exit()}}><Plus/>{scene.lights.length>=maxLights?'Room full':'Add to room'}</button></>}
 {page==='bag'&&<Bag {...args}/>}
 {page==='checkout'&&<Checkout {...args} fields={fields} edit={edit} reset={()=>edit({})}/>}
 {page==='receipt'&&<Receipt {...args}/>}
 {page==='save'&&<SaveForm {...args} photo={photo} value={naming} set={name}/>}
 {page==='designs'&&<Designs {...args}/>}
 {page==='compare'&&(studio.comparison?studio.comparison(r):<Compare {...args} pair={pair} choose={choose}/>)}
 </div>}
 </div></dialog>
}

function Items({scene,studio}){
 return <div>{products.map(p=>{
 const group=scene.lights.filter(q=>q.p===p.id)
 if(!group.length)return null
 return <div className="item" key={p.id}><div><b>{p.name}</b><p>{p.type} · {money(p.price)}</p></div>
 <div className="quantity">{studio&&<Icon title={'Remove one '+p.name} onClick={()=>studio.drop(group.at(-1).id)}><Minus size={16}/></Icon>}{group.length}
 {studio&&<Icon title={'Add one '+p.name} disabled={scene.lights.length>=maxLights} onClick={()=>studio.insert(p.id)}><Plus size={16}/></Icon>}</div>
 <b>{money(group.length*p.price)}</b></div>
 })}</div>
}
function Bag({studio,r}){
 const {budget}=studio,scene=studio.bill||studio.scene,total=sum(scene),diff=budget-total
 const [value,set]=useState(String(budget))
 const valid=/^\d{1,8}$/.test(value)
 return <>
 {studio.bill&&<p>Obsidian · All seven floors. Adjust quantities in each area. Furniture is excluded.</p>}
 {scene.lights.length?<Items scene={scene} studio={studio.bill?null:studio}/>:<p>Your bag is empty. Add a fixture to the room to include it here.</p>}
 {studio.canUndo&&<button className="textBtn" onClick={studio.undo}>Undo last change</button>}
 <label className="field">Fixture budget ($)<input aria-label="Fixture budget ($)" aria-describedby={valid?undefined:'budgetError'} inputMode="numeric" aria-invalid={!valid} value={value} onChange={e=>{let s=e.target.value;set(s);if(/^\d{1,8}$/.test(s))studio.write({budget:+s})}}/>{!valid&&<span id="budgetError" className="over" role="alert">Enter a whole amount up to $99,999,999.</span>}</label>
 <div hidden={!valid} className="meter"><div style={{width:Math.min(100,total/(budget||1)*100)+'%',background:diff<0?'#ab360d':''}}/></div>
 <p hidden={!valid} className={diff<0?'over':''} role="status">{money(Math.abs(diff))}{diff<0?' over budget':' remaining'}</p>
 <div className="push"/>
 {!!studio.orders.length&&<button onClick={()=>r.open('receipt')} className="textBtn">View last receipt</button>}
 <div className="row total"><b>Total</b><b>{money(total)}</b></div>
 {total?<button className="primary" disabled={!valid} onClick={()=>r.open('checkout')}>Checkout <ArrowRight/></button>:<button className="primary" onClick={()=>r.open('collection')}>Add light <Plus/></button>}
 </>
}
const inputs=[['name','Full name','name'],['email','Email','email'],['street','Street address','street-address'],['city','City','address-level2'],['zip','Postal code','postal-code']]
function Checkout({studio,r,fields,edit,reset}){
 const [errors,set]=useState({}),[busy,lock]=useState(false)
 const total=sum(studio.bill||studio.scene)
 function submit(e){
 e.preventDefault()
 if(busy||!total)return
 const problems={}
 for(let [key,label] of inputs)if(!fields[key]?.trim())problems[key]='Enter your '+label.toLowerCase()+'.'
 if(!problems.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))problems.email='Enter a complete email address.'
 set(problems)
 if(Object.keys(problems).length){e.currentTarget.elements.namedItem(Object.keys(problems)[0]).focus();return}
 lock(true)
 if(studio.order()){reset();r.open('receipt',true)}else lock(false)
 }
 if(!total)return <button className="outline" onClick={r.exit}>Return to studio</button>
 return <form noValidate onSubmit={submit}><p>Simulated order · No charge or shipment. Use sample details.</p>
 {inputs.map(([key,label,auto])=><label key={key} className="field">{label}
 <input aria-label={label} type={key==='email'?'email':'text'} name={key} autoComplete={auto} maxLength="160" required value={fields[key]||''} aria-invalid={!!errors[key]} aria-describedby={errors[key]?key+'Error':undefined} onChange={e=>{edit({...fields,[key]:e.target.value});set({...errors,[key]:null})}}/>
 {errors[key]&&<span id={key+'Error'} className="over">{errors[key]}</span>}</label>)}
 {total>studio.budget&&<p className="over">{money(total-studio.budget)} over budget</p>}
 <div className="push"/><div className="row total">Delivery included <b>{money(total)}</b></div>
 <button className="primary" disabled={busy}>Place simulated order <ArrowRight/></button></form>
}
function Receipt({studio,r}){
 const o=studio.orders[0]
 return <>{o?<><p>Simulation complete. No payment taken.</p><h3>VESPER / VS-{o.id} · {o.date}</h3><Items scene={o.scene}/><div className="row total">Total <b>{money(o.total)}</b></div></>:<p>No order yet.</p>}<div className="push"/><button className="primary" onClick={r.exit}>Return to studio <ArrowRight/></button></>
}
function SaveForm({studio,r,photo,value,set}){
 const [error,warn]=useState(''),field=useRef()
 const matching=studio.saved.find(d=>d.name.toLowerCase()===value.trim().toLowerCase())
 function save(update){
 if(!value.trim()||matching&&!update){warn(matching?'Use a different name or update this design.':'Enter a design name.');field.current.focus();return}
 if(studio.save(value.trim(),matching?.id,photo)){set('');r.exit()}
 }
 return <form onSubmit={e=>{e.preventDefault();save(false)}}>
 {photo&&<img className="capture" src={photo} alt="Current lighting"/>}
 <label className="field">Design name<input aria-label="Design name" ref={field} data-first value={value} maxLength="48" aria-invalid={!!error} onChange={e=>{set(e.target.value);warn('')}} placeholder="Evening in Como"/>{error&&<span role="alert" className="over">{error}</span>}</label>
 <p>{studio.q?'Obsidian · All floors':rooms[studio.scene.room][0]} / {times[studio.scene.time]} / {money(sum(studio.bill||studio.scene))}</p><div className="push"/><button className="primary">Save as new <ArrowRight/></button>
 {matching&&<button type="button" className="outline" onClick={()=>save(true)}>Update saved design</button>}</form>
}
function Designs({studio,r}){
 const {saved}=studio
 const [editing,edit]=useState(''),[remove,ask]=useState(''),[value,set]=useState('')
 const invalid=!value.trim()||saved.some(d=>d.id!==editing&&d.name.toLowerCase()===value.trim().toLowerCase())
 return <>
 {!saved.length&&<><p>Save a lighting arrangement to revisit it or compare it with another.</p><button className="primary" onClick={()=>r.open('save')}>Save design <Plus/></button></>}
 {saved.map(d=><div key={d.id} className="designItem">
 <img src={d.photo||(studio.q?'/mark.svg':'/'+rooms[d.scene.room][2]+'.webp')} alt=""/>
 <div><h3>{d.name}</h3><p>{studio.q?'Obsidian':rooms[d.scene.room][0]} · {money(sum(studio.whole?.(d.scene)||d.scene))}</p>
 {editing===d.id?<form onSubmit={e=>{e.preventDefault();if(!invalid&&studio.rename(d.id,value.trim()))edit('')}}>
 <input aria-label="New design name" aria-invalid={invalid} autoFocus maxLength="48" value={value} onChange={e=>set(e.target.value)}/>{invalid&&<p role="alert" className="over">Enter a unique name.</p>}<div className="row"><button disabled={invalid}>Save</button><button type="button" onClick={()=>edit('')}>Cancel</button></div></form>:
 remove===d.id?<div className="row"><button className="over" onClick={()=>{if(studio.write({saved:saved.filter(q=>q.id!==d.id)}))ask('')}}>Delete design</button><button onClick={()=>ask('')}>Cancel</button></div>:
 <div className="row"><button className="textBtn" onClick={()=>{studio.update(d.scene);r.exit()}}>Open</button>
 <Icon title={'Rename '+d.name} onClick={()=>{edit(d.id);set(d.name);ask('')}}><Pencil size={18}/></Icon>
 <Icon title={'Delete '+d.name} onClick={()=>{ask(d.id);edit('')}}><Trash2 size={18}/></Icon></div>}
 </div></div>)}
 {!!saved.length&&<><div className="push"/><button className="primary" onClick={()=>r.open('compare')}>Compare <ArrowRight/></button></>}
 </>
}
function Compare({studio,r,pair,choose}){
 const options=[{id:'current',name:'Current design',scene:studio.scene},...studio.saved,{id:'original',name:'Room preset',scene:React.useMemo(()=>initial(studio.scene.room),[studio.scene.room])}]
 const fingerprint=s=>JSON.stringify([s.room,s.time,s.lights.map(({id,...l})=>({...l,pitch:l.pitch||0}))])
 const alt=options.find(o=>fingerprint(o.scene)!==fingerprint(studio.scene))
 if(!alt)options.push({id:'night',name:'Night preview',scene:{...studio.scene,time:3}})
 const selected=pair.map((id,i)=>options.find(o=>o.id===id)||(i?(alt||options.at(-1)):options[0]))
 const [angle,view]=useState(40)
 return <><label className="common">Orbit both rooms<input type="range" min="2" max="86" value={angle} onChange={e=>view(+e.target.value)}/></label><div className="pairs">{selected.map(({scene,id},i)=><div className="column" key={i} style={{'--row-count':4+Math.max(...selected.map(o=>o.scene.lights.length))}}>
 <select aria-label={'Design '+(i+1)} value={id} onChange={e=>choose(selected.map((o,j)=>j===i?e.target.value:o.id))}>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>
 <div className="compareScene"><Stage preview scene={scene} angle={angle} tilt={20}/></div>
 <div className="row"><h3>{rooms[scene.room][0]} / {times[scene.time]}</h3><b>{money(sum(scene))}</b></div>
 <button className="outline" onClick={()=>{studio.update(scene);r.exit()}}>Open in studio <ArrowRight size={18}/></button>
 {scene.lights.map(l=><div key={l.id} className="row line"><b>{products[l.p].name}</b><span>{l.on?l.b+'%':'Off'} · {l.k} K · {l.a}°{l.p!==4?' / '+(l.pitch||0)+'°':''}<br/><span className="coords">{l.p!==4?'X '+l.x.toFixed(2)+' · ':''}Z {l.z.toFixed(2)} · H {l.y.toFixed(2)} m</span></span></div>)}
 </div>)}</div>
 
 {!studio.saved.length&&<button className="textBtn" onClick={()=>r.open('save')}>Save your first design</button>}</>
}
