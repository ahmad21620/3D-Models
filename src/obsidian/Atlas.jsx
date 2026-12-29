import {surveyGarden} from './roof'
import {foothills} from './foothills'
import {roadside,moorings} from './promenade'
import {attachDepth,hardwareSun} from './hardwareSun'
import {outlook} from './outlook'
import React,{useEffect,useLayoutEffect,useState,useRef} from 'react'
import * as T from 'three'
import {setup,tower,village,V,slab} from './model'
import {levelArt} from './spatial'
import {plans,levels,names,outline,local} from './plans'
import {clamp} from '../model'
import './atlas.css'
import {facade,landscape} from './landscape'

export function dispose(root){
 root?.traverse(o=>{if(!o.geometry?.userData.sharedModel){o.geometry?.dispose();o.material?.map?.dispose()}
   o.material?.dispose();o.dispose?.()})
}
export const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches
export function point(cam,x,y,z){
 const p=new V(x,y,z).project(cam)
 return [50*(1+p.x),50*(1-p.y)]
}
export function ray(e,cam,box=e.currentTarget.getBoundingClientRect()){
 const r=new T.Raycaster()
 r.setFromCamera({x:(e.clientX-box.left)*2/box.width-1,y:1-(e.clientY-box.top)*2/box.height},cam)
 return r
}
export function ground(e,cam,y=0){
 return ray(e,cam).ray.intersectPlane(new T.Plane(new V(0,1,0),-y),new V())
}
function Arrow(){
 return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 14 14 2M4 2h10v10"/></svg>
}
export function Atlas({path,go,book,leave}){
 const {page,level}=path,v=page==='village',t=page==='tower',list=plans[level]
 const [fallback,fail]=useState(false),[active,mark]=useState(-1)
 const [station,setStation]=useState(0)
 const [weather,setWeather]=useState(0),[paused,setPaused]=useState(false),[still,setStill]=useState(reduced)
 const canvas=useRef(),box=useRef(),state=useRef(),latest=useRef()
 const open=i=>go(i===0?{page:'tower',level}:{page:'home',home:i-1})
 const pick=i=>go({page:'tower',level:i},true)
 const enter=i=>go({page:'studio',level,area:i})
 latest.current={open,pick,enter,level}
 useLayoutEffect(()=>{
 const el=canvas.current
 let surface
 try{surface=setup(el,false,v)}catch{fail(true);return}
 const {scene,cam,frame,renderer}=surface
 let drag,raf,angle=Number(history.state?.angle??(v?.4:t?.55:0)),start=performance.now(),progress=t&&!reduced()?0:1,sel=level,previous=new Map(),layers=[],root,positions=[],dead=false
 const labels=box.current.querySelectorAll('.location')
 const env={time:{value:0},cloud:{value:0},rain:{value:0}}
 if(v){
   env.valley=true
   env.surveyRoof=(floor,deck)=>surveyGarden(floor,deck,env.time)
   env.canopyShadow=surface.sun.shadow
   attachDepth(surface.sun.shadow)
   const place=village(env)
   root=place.root;layers=place.sites
   renderer.toneMapping=T.NeutralToneMapping
   renderer.toneMappingExposure=1.19
 }
 else if(t){root=tower();layers=[...root.children]}
 else{root=levelArt(level,false,book);root.position.set(level===1||level===2?-21:-34,0,-23)}
 scene.add(root)
 const releaseFacade=t?facade(root,env):null
 const world=v?landscape(surface,root,env):null
 if(v){
   roadside(root)
   foothills(scene,env)
   moorings(scene)
   hardwareSun(root,surface.sun)
 }
 const street=v?outlook(surface,world,env):null
 let overviewAngle=angle
 // Several finishes can complete within a single frame. Their
 // callbacks share the next redraw, including in reduced-motion mode.
 const redraw=()=>{
   if(!v){paint();return}
   cancelAnimationFrame(raf)
   raf=requestAnimationFrame(paint)
 }
 window.addEventListener('vesper:finish-ready',redraw)
 let stopped=reduced(),mode=0,fromCloud=0,fromRain=0,changed=-1000,last=0,loop
 const preference=matchMedia('(prefers-reduced-motion: reduce)')
 const handleMotion=()=>setStill(preference.matches)
 function animate(now){
   if(dead||stopped||document.hidden)return
   loop=requestAnimationFrame(animate)
   const elapsed=last?now-last:0
   if(last&&elapsed<31)return
   last=now
   env.time.value+=Math.min(.1,elapsed/1000)
   paint(now,elapsed)
 }
 function restart(){
   cancelAnimationFrame(loop)
   last=0
   if(!stopped&&!document.hidden)loop=requestAnimationFrame(animate)
 }
 if(v){
   preference.addEventListener('change',handleMotion)
   document.addEventListener('visibilitychange',restart)
 }
 function reveal(i){
 const g=levelArt(i,false,book)
 const edge=slab(g,outline(i),-.94,.57,'#ff6300')
 root.add(g);const item={g,edge,x:0,from:0}
 previous.set(i,item);return item
 }
 if(t)reveal(sel)
 let begin=start,amt=0,closing
 function paint(now=performance.now(),dt=0){
 if(dead)return
 cancelAnimationFrame(raf)
 const W=el.clientWidth,H=el.clientHeight,ratio=W/H,small=W<850||H<570
 if(!W||!H)return
 if(t){
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 const f=reduced()?1:ease((now-start)/(closing?384:480))
 progress=closing?amt*(1-f):amt+(1-amt)*f
 const trans=reduced()?1:ease((now-begin)/330)
 layers.forEach((g,i)=>{g.position.y=(i-3)*(3.71+progress*5.29);g.visible=true})
 previous.forEach((obj,i)=>{
 obj.edge.material.color.set(i===sel?'#ff6300':'#b2a898');obj.x=obj.from+((i===sel?1:0)-obj.from)*trans
 const x=obj.x*progress
 layers[i].visible=x<.055
 obj.g.visible=!layers[i].visible
 obj.g.position.set(-34,layers[i].position.y,-18+15*x)
 if(!obj.g.visible&&i!==sel&&trans===1){root.remove(obj.g);dispose(obj.g);previous.delete(i)}
 })
 if(f<1||trans<1)raf=requestAnimationFrame(paint)
 else if(closing){const done=closing;closing=null;done()}
 }
 if(v){
    const blend=stopped?1:T.MathUtils.smoothstep(now-changed,0,800)
    env.cloud.value=T.MathUtils.lerp(fromCloud,mode===0?0:1,blend)
    env.rain.value=T.MathUtils.lerp(fromRain,mode===2?1:0,blend)
 }
 if(street?.active){
   street.draw(angle,W,H,dt)
   return
 }
 const span=v?Math.max(small?139:146,(small?103:82)*ratio):t?Math.max(small?119:145,(small?145:103)*ratio):Math.max(small?76:103,(small?55:64)*ratio)
 const partial=level===1||level===2
 frame(span,angle,v?T.MathUtils.lerp(.628,.926,T.MathUtils.smoothstep(H/W,.62,1.14)):t?.29:1.43,new V(0,t?2:0,0),!t&&!v&&!small?(partial?.06:.036):0,world?.prepare(angle,W,H,dt))
 if(dt>0&&!drag?.orbit)return
 if(drag)drag.orbit=false
 if(v||!t){
 positions=[]
 labels.forEach((label,i)=>{
 const l=v?layers[i].position:list[i]
 const [x,y]=v?point(cam,l.x,i?6:11,l.z):point(cam,l.x+root.position.x,1,l.z-23)
 label.style.left=x+'%';label.style.top=y+'%'
 positions.push([x*W/100,y*H/100])
 })
 if(v)box.current.classList.toggle('keyed',positions.some(([x,y],i)=>x<85||x>W-85||y<115||x<310&&y<295||positions.slice(i+1).some(([u,v])=>Math.abs(x-u)<165&&Math.abs(y-v)<75)))
 }
 }
 function hit(e){
 if(!t&&!v){
 const p=ground(e,cam)
 return p?list.findIndex(q=>{const [x,z]=local(q,p.x-root.position.x,p.z+23);return Math.abs(x)<q.w/2&&Math.abs(z)<q.d/2}):-1
 }
 const targets=t?[...layers,...Array.from(previous.values(),p=>p.g)]:layers
 const first=ray(e,street?.active?street.camera:cam).intersectObjects(targets.filter(x=>x.visible))[0]?.object
 if(!first)return -1
 let item=first;while(item.parent!==root&&item.parent)item=item.parent
 return v?layers.indexOf(item):item===previous.get(sel)?.g?sel:layers.indexOf(item)
 }
 const down=e=>{
 if(e.button!==0)return
 el.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,a:angle,pitch:street?.pitch,id:hit(e),moved:false,level:sel}
 }
 const move=e=>{
 if(!drag){const h=hit(e);mark(h);el.style.cursor=h>=0?'pointer':v||t?'grab':'default';return}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)>5)drag.moved=true
 if(!drag.moved||(!v&&!t))return
 if(t&&Math.abs(dy)>Math.abs(dx)&&drag.id>=0){
 const target=clamp(drag.id-Math.round(dy/Math.max(32,el.clientHeight*.078)),0,6)
 if(sel!==target)latest.current.pick(target)
 }else {angle=drag.a-dx*.006;if(street?.active)street.tilt(drag.pitch-dy*.004);if(v&&!stopped){drag.orbit=true}else paint()}
 }
 const up=e=>{
 const d=drag;drag=null
 if(d?.orbit)paint()
 if(!d)return
 if(!street?.active)history.replaceState({...history.state,angle},'')
 if(d.moved||d.id<0)return
 if(v)latest.current.open(d.id)
 else if(t){if(sel===d.id)go({page:'plan',level:sel});else latest.current.pick(d.id)}
 else latest.current.enter(d.id)
 }
 const reset=()=>{drag=null;mark(-1)}
 if(t)leave.current=done=>{if(closing){closing=done;return}closing=done;amt=progress;start=performance.now();paint()}
 state.current={station(n){
   if(!street||street.active===n)return
   if(!street.active)overviewAngle=angle
   angle=street.station(n)??overviewAngle
   mark(-1)
   paint()
 },climate(next,freeze){
   if(!v)return
   if(mode!==next){
     fromCloud=env.cloud.value;fromRain=env.rain.value
     changed=performance.now();mode=next
   }
   stopped=freeze
   paint();restart()
 },select(i){
 if(!t||sel===i)return
 if(!previous.has(i))reveal(i)
 previous.forEach(obj=>obj.from=obj.x);sel=i;begin=performance.now();paint()
 },pitch(by){if(street?.active){street.tilt(street.pitch+by);paint()}},rotate(by){angle+=by;paint();if(!street?.active)history.replaceState({...history.state,angle},'')}}
 const ro=new ResizeObserver(()=>paint());ro.observe(el)
 el.onpointerdown=down;el.onpointermove=move;el.onpointerup=up;el.onpointercancel=reset;el.onpointerleave=()=>{if(!drag)mark(-1)}
 start=begin=performance.now();paint();if(t&&!reduced()){start=begin=performance.now()+70}
 return ()=>{leave.current=null;dead=true;cancelAnimationFrame(loop)
 preference.removeEventListener('change',handleMotion)
 document.removeEventListener('visibilitychange',restart)
 window.removeEventListener('vesper:finish-ready',redraw)
 state.current=null;releaseFacade?.();street?.dispose();world?.dispose();cancelAnimationFrame(raf);ro.disconnect();dispose(scene);surface.release();el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=el.onpointerleave=null}
 },[page,t?0:level])
 useLayoutEffect(()=>state.current?.station(station),[station])
 useLayoutEffect(()=>state.current?.climate(weather,paused||still),[weather,paused,still,page])
 useLayoutEffect(()=>state.current?.select(level),[level])
 return <div ref={box} className={'atlas '+page+(station?' closeup keyed':'')+(fallback?' plain':'')}>
 <header><b className="logo">VESPER</b><span>Lighting Studio</span></header>
 {v&&!fallback&&<button className="walkVillage" onClick={()=>go({page:'walk',level:1,outside:1,weather,paused:+paused})}>Walk village <Arrow/></button>}
 <div className="viewport" role="img" aria-keyshortcuts={station?"ArrowLeft ArrowRight ArrowUp ArrowDown":v||t?"ArrowLeft ArrowRight":undefined} ref={canvas} aria-label={v?'Village model':t?'Obsidian floor model':'Floor plan'} tabIndex={v||t?0:-1} onKeyDown={e=>{
   if(station&&['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault();state.current?.pitch(e.key==='ArrowUp'?.09:-.09)
   }else if((v||t)&&['ArrowLeft','ArrowRight'].includes(e.key)){
     e.preventDefault();state.current?.rotate(e.key==='ArrowRight'?.2:-.2)
   }
 }}/>
 <div className="lead">
 {!v&&<button onClick={()=>go({page:t?'village':'tower',level},'up')}>← {t?'Village':'Obsidian'}</button>}
 <h1>{v?'Choose a building':t?'Obsidian':levels[level]}</h1>
 {!v&&<p>{t?'Choose a floor':'Choose an area'}</p>}
 {fallback&&<p>3D unavailable · Use the list</p>}</div>
 {v?<div className="villages">{names.map((n,i)=><div className="location" key={n}><button className={(active<0?i===0:active===i)?'lit':''} onClick={()=>open(i)}>{n}<Arrow/></button></div>)}</div>
 :t?<div className="levelList">{levels.map((n,i)=><button key={i} aria-pressed={i===level} className={i===level?'lit':i===active?'hovered':''} onClick={()=>pick(i)}>{n}</button>).reverse()}</div>
 :<div className="markers">{list.map((q,i)=><button className={'location'+(active===i?' lit':'')} key={i} aria-label={(i+1)+' · '+q.name} title={q.name} onClick={()=>enter(i)}>{i+1}<span>{q.name} ↗</span></button>)}</div>}
 {page==='plan'&&<div className="areaKey">{list.map((q,i)=><button key={i} onClick={()=>enter(i)}><small>{i+1}</small>{q.name}</button>)}</div>}
 <div className="bottom">{v?!fallback&&<>
 <span>{station?'Drag to look':'↔　Drag to orbit'}</span>
 <select aria-label="Viewpoint" value={station} onChange={e=>setStation(Number(e.target.value))}>
 <option value="0">Map</option><option value="1">Avenue</option><option value="2">Lakeside</option>
 <option value="3">Obsidian plaza</option><option value="4">North road</option>
 </select>
 <select aria-label="Weather" value={weather} onChange={e=>setWeather(Number(e.target.value))}>
 <option value="0">Golden hour</option><option value="1">Overcast</option><option value="2">Rain</option>
 </select>
 {!still&&<button data-paused={paused} aria-label={paused?"Resume animation":"Pause animation"} onClick={()=>setPaused(x=>!x)}>{paused?'Resume':'Pause'} animation</button>}
 </>:t?<><select aria-label="Select floor" value={level} onChange={e=>pick(+e.target.value)}>{levels.map((n,i)=><option value={i} key={i}>{n}</option>).reverse()}</select><button className="lit" onClick={()=>go({page:'plan',level})}>Open {levels[level]} ↗</button></>:<>
 <select aria-label="Choose an area" value="" onChange={e=>enter(+e.target.value)}><option disabled value="">Area index</option>{list.map((q,i)=><option key={i} value={i}>{i+1} · {q.name}</option>)}</select>
 <button className="lit" onClick={()=>go({page:'walk',level})}>Walk floor ↗</button></>}</div>
 </div>
}