import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Atlas,reduced} from './Atlas'
import {plans,levels} from './plans'
import {Walk} from './Walk'
import {Editor} from './Editor'
import {useProject,useBuildingView} from './project'
import {editingEnabled} from '../viewMode'
import {AreaViewer} from '../Viewer'
const useDistrict=editingEnabled?useProject:useBuildingView
function read(){
 const s=new URLSearchParams(location.search),page=s.get('view')
 const level=plans[+s.get('level')]&&s.has('level')?+s.get('level'):3
 const area=s.has('area')&&plans[level][+s.get('area')]?+s.get('area'):undefined
 const walk={}
 if(page==='walk'){
  if(s.get('garage')==='1'){walk.garage=1;walk.outside=1;walk.level=1;walk.area=undefined}
  else if(s.get('outside')==='1'){walk.outside=1;walk.level=1}
  else if(s.get('roof')==='1'){walk.roof=1;walk.level=6;walk.area=undefined}
  if(s.has('weather')&&['0','1','2'].includes(s.get('weather')))walk.weather=Number(s.get('weather'))
  if(s.has('paused'))walk.paused=Number(s.get('paused')==='1')
 }
 return {page:['tower','plan','walk','studio'].includes(page)?page==='studio'&&area===undefined?'plan':page:'village',level,area,...walk}
}
export function District(){
 const [path,set]=useState(read),wrap=useRef(),last=useRef(path.page)
 const [pending,wait]=useState(''),ticket=useRef(0),atlas=useRef()
 const studio=useDistrict(plans[path.level][path.area??0])
 useEffect(()=>{
 const pop=()=>{ticket.current++;wait('');set(read())};addEventListener('popstate',pop)
 return ()=>removeEventListener('popstate',pop)
 },[])
 function go(next,how){
 if(next.page==='home'){location.assign('?home='+next.home);return}
 if(next.page===path.page&&how===true){commit();return}
 const run=++ticket.current
 const proceed=()=>{
 if(run!==ticket.current)return
 wait(({plan:levels[next.level],walk:'Walk',studio:plans[next.level]?.[next.area]?.name,tower:'Obsidian',village:'Village'})[next.page]||'Studio')
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(run===ticket.current)commit()}))
 }
 if(path.page==='tower'&&next.page==='village'&&atlas.current&&!reduced())atlas.current(proceed)
 else proceed()
 function commit(){
 if(how==='up'&&history.state?.from===next.page){history.back();return}
 const {page,...rest}=next
 if(new URLSearchParams(location.search).get('models')==='legacy')rest.models='legacy'
 const url='?'+new URLSearchParams({view:page,...rest})
 const replace=how===true||how==='up'
 if(!replace){
 const active=document.activeElement
 const focus=[...wrap.current.querySelectorAll('button,select')].indexOf(active)
 history.replaceState({...history.state,focus},'')
 }
 history[replace?'replaceState':'pushState'](how===true?history.state:{from:replace?null:path.page},'',url)
 set(read())
 }
 }
 useLayoutEffect(()=>{
 if(path.page===last.current)return
 const returning=['village','tower','plan','studio','walk'].indexOf(path.page)<['village','tower','plan','studio','walk'].indexOf(last.current)
 last.current=path.page
 const el=wrap.current
 const frame=requestAnimationFrame(()=>{
 wait('')
 if(!reduced())el.animate([{opacity:.16},{opacity:1}],{duration:({tower:290,plan:290,studio:240,walk:230})[path.page]||300,easing:'ease-in-out'})
 })
 const focus=el.querySelectorAll('button,select')[history.state?.focus]
 if(returning&&focus)focus.focus({preventScroll:true})
 else{el.focus({preventScroll:true});window.scrollTo(0,0)}
 return ()=>cancelAnimationFrame(frame)
 },[path.page])
 useEffect(()=>{
 function esc(e){if(e.key==='Escape'&&!location.hash&&['tower','plan'].includes(path.page))go({page:path.page==='tower'?'village':'tower',level:path.level},'up')}
 addEventListener('keydown',esc)
 return ()=>removeEventListener('keydown',esc)
 },[path])
 const args={path,go,studio}
 return <div ref={wrap} tabIndex={-1} className="district">
 {path.page==='studio'?(editingEnabled?<Editor key={studio.q.key} {...args}/>:<AreaViewer {...args}/>):path.page==='walk'?<Walk {...args}/>:<Atlas leave={atlas} key={path.page} {...args} book={studio.book}/>}
 {pending&&<div className="districtPending" role="status">Opening {pending}...</div>}
 </div>
}