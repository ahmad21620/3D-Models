import {useState,useRef,useEffect} from 'react'
import {plans,furnishing} from './plans'
import {inventory} from './objects'
import {uid,clamp,products,money,sum,maxLights} from '../model'
const db='vesper.obsidian.1'
export const all=plans.flat()
const tableHeight=o=>inventory[o.t][3]
export const size=({t,a=0})=>{
 const [,w,d]=inventory[t],s=Math.abs(Math.sin(a*Math.PI/180)),c=Math.abs(Math.cos(a*Math.PI/180))
 return [(w*c+d*s)/2,(w*s+d*c)/2]
}
export const presets=Object.fromEntries(all.map(q=>{
 const items=furnishing(q)
 const count=Math.ceil(q.w/6.5)
 const lights=Array.from({length:count},(_,i)=>({id:q.key+'l'+i,p:q.type==='cafe'?2:q.type==='garage'?1:0,x:((i+.5)/count-.5)*q.w,z:0,y:2.12,b:75,k:2700,a:0,on:true}))
 return [q.key,{items,lights,selected:lights[0].id}]
}))
export const preset={book:{},time:2,budget:265000}
export function whole(project){
 const lights=all.flatMap(q=>(project.book[q.key]||presets[q.key]).lights)
 return {...project,lights,room:0}
}
export const at=(s,q)=>({...s.book[q.key]||presets[q.key],time:s.time,room:q,book:s.book,budget:s.budget})
export function limits(q,l){
 const X=q.w/2-.36,Z=q.d/2-.36
 if(l.p===4)return {z:[-Z,Z],y:[1.18,2.9]}
 return {x:[-X,X],z:[-Z,Z],...l.p<3?{y:[1.35,2.9]}:{}}
}
function shelf(l,items){
 return items.find(o=>{
 if(!tableHeight(o))return false
 if(o.t==='round')return Math.hypot(l.x-o.x,l.z-o.z)<=.34+1e-8
 const [x,z]=size(o)
 return Math.abs(l.x-o.x)<=x-.16+1e-8&&Math.abs(l.z-o.z)<=z-.16+1e-8
 })
}
// Prefer clear desk edges and look across the full width of a rotated
// surface. A 38 cm offset is smaller than the spacing between two Lumes.
function tableSpots(o){
 const [,w,d]=inventory[o.t],angle=o.a*Math.PI/180
 const c=Math.cos(angle),s=Math.sin(angle)
 const offsets=n=>Array.from({length:Math.floor((n/2-.16)/.21)},(_,i)=>(i+1)*.21).flatMap(x=>[x,-x])
 const across=[0,...offsets(w)]
 const spots=o.t==='desk'?[[o.x-.57*c-.16*s,o.z+.57*s-.16*c],[o.x+.59*c+.14*s,o.z-.59*s+.14*c]]:[]
 // Keep new lamps off the service lid. Existing user positions stay editable.
 if(o.id==='3-1f0'&&o.t==='table')for(const x of [.74,-.74])spots.push([o.x+x*c,o.z-x*s])
 for(const z of [0,...offsets(d)])for(const x of across)spots.push([o.x+x*c+z*s,o.z+z*c-x*s])
 return spots
}
const occupied=(o,x,z,w,d)=>{const [W,D]=size(o);return Math.abs(o.x-x)<w+W-.002&&Math.abs(o.z-z)<d+D-.002}
export function fits(q,obj,data){
 const [w,d]=size(obj),{x,z,id}=obj
 return Math.abs(x)+w<q.w/2-.04&&Math.abs(z)+d<q.d/2-.05&&
 !(Math.abs(x)<w+.8&&z+d>q.d/2-.99)&&
 !data.items.some(o=>o.id!==id&&occupied(o,x,z,w,d))&&
 !data.lights.some(l=>l.p===3&&occupied(obj,l.x-.27,l.z,.25,.25))
}
// Search the edges of actual free space. A fixed grid can miss narrow gaps
// or pick a spot that becomes invalid once rounded to centimeters.
export function placement(q,obj,data,replacing=false){
 if(replacing&&fits(q,obj,data))return obj
 const blockers=data.items.filter(o=>o.id!==obj.id).map(o=>[o.x,o.z,...size(o)])
 blockers.push([0,q.d/2,.8,.99])
 for(const l of data.lights)if(l.p===3)blockers.push([l.x-.27,l.z,.25,.25])
 const poses=replacing?[obj]:[obj,{...obj,a:90}]
 for(const gap of replacing?[0]:[.30,.15,.06,0]){
 for(const pose of poses){
 const [w,d]=size(pose)
 const X=Math.floor((q.w/2-w-.041-gap)*100),Z=Math.floor((q.d/2-d-.051-gap)*100)
 if(X<0||Z<0)continue
 const xs=new Set([-X,X,Math.round(obj.x*100)]),zs=new Set([-Z,Z,Math.round(obj.z*100)])
 for(const [x,z,W,D] of blockers){
 xs.add(Math.floor((x-W-w-gap)*100)).add(Math.ceil((x+W+w+gap)*100))
 zs.add(Math.floor((z-D-d-gap)*100)).add(Math.ceil((z+D+d+gap)*100))
 }
 let best,distance=Infinity
 for(const u of xs)for(const v of zs){
 if(Math.abs(u)>X||Math.abs(v)>Z)continue
 const x=u/100,z=v/100,dist=(x-obj.x)**2+(z-obj.z)**2
 if(dist>=distance||blockers.some(([a,b,W,D])=>Math.abs(a-x)<w+W+gap-1e-6&&Math.abs(b-z)<d+D+gap-1e-6))continue
 const candidate={...pose,x,z}
 if(fits(q,candidate,data)){best=candidate;distance=dist}
 }
 if(best)return best
 }
 }
}

// Keep free movement exact. Against a constraint, advance each axis as far
// as it can go so the handle slides along an edge instead of freezing.
function slide(from,to,axes,valid){
 let pos=from
 for(const key of axes){
 const delta=to[key]-from[key]
 if(!delta)continue
 const direct={...pos,[key]:to[key]}
 if(valid(direct)){pos=direct;continue}
 const at=n=>({...pos,[key]:+(from[key]+Math.sign(delta)*n/100).toFixed(6)})
 let lo=0,hi=Math.floor(Math.abs(delta)*100)
 while(lo<hi){
 const mid=Math.ceil((lo+hi)/2)
 if(valid(at(mid)))lo=mid
 else hi=mid-1
 }
 if(lo)pos=at(lo)
 }
 return pos
}
const same=(a,b)=>a===b||Object.keys(b).every(k=>a[k]===b[k]||typeof b[k]==='number'&&Math.abs(a[k]-b[k])<1e-8)
function lightPlace(q,l,data){
 const pos={...l}
 for(const [field,[min,max]] of Object.entries(limits(q,l)))pos[field]=clamp(l[field],min,max)
 if(l.p===4)pos.x=q.w/2-.205
 if(l.p===5){
 const o=shelf(pos,data.items)
 if(!o)return
 pos.y=tableHeight(o)+.02;pos.support=o.id
 }
 if(l.p===3){
 pos.y=1.56
 if(pos.x<.49-q.w/2||data.items.some(o=>occupied(o,pos.x-.27,pos.z,.25,.25))||(Math.abs(pos.x-.27)<1&&pos.z>q.d/2-1.2))return
 }
 if(data.lights.some(t=>t.id!==l.id&&Math.abs(pos.y-t.y)<.49&&Math.hypot(pos.x-t.x,pos.z-t.z)<(products[l.p].width+products[t.p].width)/2000+.06))return
 return pos
}
// A named design can omit every untouched room. Materialise the old
// Conference 1 layout for those designs once, without rewriting storage
// at launch. Existing item poses, colours, lamp supports and IDs win.
export function restoreLayouts(store){
 if(store.layoutVersion)return store
 const q=plans[3][1]
 const original={...presets[q.key],items:furnishing(q,true)}
 const restoreScene=s=>!s?.book||s.book[q.key]?s:
   {...s,book:{...s.book,[q.key]:original}}
 return {...store,layoutVersion:1,draft:restoreScene(store.draft),
   saved:(store.saved||[]).map(d=>({...d,scene:restoreScene(d.scene)}))}
}
// Preserve implicitly saved rooms in earlier named designs. A sparse
// draft receives new defaults only where the user has made no edits.
export function restoreDesigns(raw){
 const store=restoreLayouts(raw)
 if(store.layoutVersion>=3)return store
 const legacy={}
 for(const q of all){
   // The lift hall and Conference 1 already had their special layouts
   // before version 2. They must retain those even in a sparse design.
   const original=store.layoutVersion<2&&q.key!=='3-1'&&q.key!=='1-13'
   const items=furnishing(q,original,false)
   if(JSON.stringify(items)!==JSON.stringify(presets[q.key].items))legacy[q.key]={...presets[q.key],items}
 }
 const saved=(store.saved||[]).map(d=>!d.scene?.book?d:
   {...d,scene:{...d.scene,book:{...legacy,...d.scene.book}}})
 return {...store,layoutVersion:3,saved}
}
function restore(){
 try{const x=JSON.parse(localStorage.getItem(db));if(x?.draft?.book)return restoreDesigns(x)}catch{}
 return {draft:preset,saved:[],orders:[],layoutVersion:3}
}
// A viewing session can change the sun without starting an edit or writing a draft.
export function useBuildingView(q){
 const [draft]=useState(()=>restore().draft)
 const [time,setTime]=useState(draft.time)
 return {q,book:draft.book,time,setTime,scene:at({...draft,time},q)}
}

export function useProject(q){
 const [store,set]=useState(restore),ref=useRef(store),past=useRef([]),future=useRef([]),group=useRef(),timer=useRef()
 const [notice,say]=useState(''),[warning,warn]=useState('')
 useEffect(()=>()=>clearTimeout(timer.current),[])
 function notify(m){clearTimeout(timer.current);say(m);timer.current=setTimeout(()=>say(''),2400)}
 function write(change,persist=true){
 const next={...ref.current,...change}
 if(persist)try{localStorage.setItem(db,JSON.stringify(next));warn('')}catch{
 warn('Storage full or unavailable. Free browser storage to save.')
 if(change.saved||change.orders)return false
 }
 ref.current=next;set(next);return true
 }
 const draft=store.draft,scene=at(draft,q),bill=whole(draft)
 const current=()=>at(ref.current.draft,q)
 function remember(s){past.current=[...past.current.slice(-69),s];future.current=[]}
 function update(s){
 if(!group.current)remember(ref.current.draft)
 write({draft:{book:s.book,time:s.time,budget:s.budget}},!group.current)
 }
 function patch(ch,history=true){
 const d=ref.current.draft,{items,lights,selected}=current()
 const next={...d,book:{...d.book,[q.key]:{items,lights,selected,...ch}}}
 if(history)update(next);else write({draft:next})
 }
 function clearNotice(){clearTimeout(timer.current);say('')}
 function start(){group.current??=ref.current.draft;clearNotice()}
 function end(){
 if(!group.current)return
 const before=group.current,after=ref.current.draft
 group.current=null
 if(before===after)return
 const initial=at(before,q),final=at(after,q)
 const unchanged=(a,b)=>a.length===b.length&&a.every((o,i)=>same(o,b[i]))
 if(unchanged(initial.items,final.items)&&unchanged(initial.lights,final.lights)){
 write({draft:before},false);return
 }
 remember(before);write({})
 }
 function cancel(){
 if(!group.current)return
 write({draft:group.current},false)
 group.current=null
 clearNotice()
 }
 function travel(back){
 cancel()
 const from=back?past:future,to=back?future:past
 if(from.current.length){to.current.push(ref.current.draft);write({draft:from.current.pop()});notify(back?'Edit undone':'Edit restored')}
 }
 function change(l){
 const data=current(),prev=data.lights.find(t=>t.id===l.id)
 if(!prev)return
 // A saved fixture can predate today's placement rules. Power and light
 // settings must still work without displacing it.
 const moving=['x','y','z'].some(k=>l[k]!==prev[k])
 let pos=moving?lightPlace(q,l,data):l
 if(!pos&&group.current){
 const candidate=slide(prev,l,l.p===4?['y','z']:['x','z','y'],t=>lightPlace(q,t,data))
 if(candidate!==prev)pos=lightPlace(q,candidate,data)
 }
 if(!pos){notify(l.p===5?'Place Lume on an open tabletop.':'Choose an unoccupied position.');return}
 if(group.current&&notice)clearNotice()
 if(same(prev,pos))return
 patch({lights:data.lights.map(t=>t.id===l.id?pos:t),selected:l.id})
 }
 const select=id=>{if(id!==current().selected)patch({selected:id},false)}
 function insert(p){
 const data=current()
 if(data.lights.length>=maxLights){notify('Area limit reached');return false}
 const l={id:uid(),p,x:0,z:0,y:p===4?1.88:2.12,b:75,k:2700,on:true,a:0}
 const spots=p===5?data.items.filter(tableHeight).flatMap(tableSpots):[[0,0],[-1.02,0],[1.02,0]]
 if(p!==5)for(let i=0;i<150;i++)spots.push([(i*37%149/149-.5)*q.w,(i*57%149/149-.5)*q.d])
 for(const [x,z] of spots){
 const pos=lightPlace(q,{...l,x,z},data)
 if(!pos)continue
 patch({selected:l.id,lights:[...data.lights,pos]})
 const over=sum(bill)+products[p].price-draft.budget
 notify(products[p].name+' added'+(over>0?' · '+money(over)+' over budget':''));return true
 }
 notify(p===5?'No space for Lume. Add a table first.':'No space for this fixture.');return false
 }
 function drop(id){
 const data=current(),lights=data.lights.filter(l=>l.id!==id)
 patch({lights,selected:data.selected===id?lights.at(-1)?.id:data.selected})
 notify('Light removed')
 }
 function furnish(obj,remove=false){
 const data=current(),prev=data.items.find(t=>t.id===obj.id)
 if(!remove&&!fits(q,obj,data)){
 if(!prev||obj.a!==prev.a||obj.t!==prev.t){notify('Keep furniture clear of walls, doors and other items.');return false}
 obj=slide(prev,obj,['x','z'],o=>fits(q,o,data))
 if(same(prev,obj)){notify('Keep furniture clear of walls, doors and other items.');return false}
 }
 if(prev&&!remove&&same(prev,obj))return true
 const items=remove?data.items.filter(t=>t.id!==obj.id):prev?data.items.map(o=>o.id===obj.id?obj:o):[...data.items,obj]
 let lights=data.lights
 if(prev&&lights.some(l=>l.support===obj.id)){
 if(remove||!tableHeight(obj)){notify('Move the tabletop lamp first.');return false}
 const angle=(obj.a-prev.a)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 lights=lights.map(l=>{
 if(l.support!==obj.id)return l
 const x=l.x-prev.x,z=l.z-prev.z
 return {...l,x:obj.x+x*c+z*s,z:obj.z+z*c-x*s,y:tableHeight(obj)+.02}
 })
 for(const l of lights)if(l.support===obj.id){
 const placed=lightPlace(q,l,{items,lights})
 if(!placed||!same(l,placed)){notify('Move the tabletop lamp first.');return false}
 }
 }
 if(group.current&&notice)clearNotice()
 patch({items,lights});return true
 }
 function addObject(t,old){
 const obj={id:old?.id||uid(),t,x:old?.x||0,z:old?.z||0,a:old?.a||0,color:old?.color||0}
 const best=placement(q,obj,current(),!!old)
 if(!best){notify('No space. Move or remove another item first.');return}
 if(furnish(best)){
 notify(inventory[t][0]+(old?' selected':' added'))
 return best.id
 }
 }
 const api={...store,...draft,scene,bill,q,notice,warning,notify,start,end,cancel,select,change,insert,drop,update,furnish,addObject,
 canUndo:!!past.current.length,canRedo:!!future.current.length,undo:()=>travel(true),redo:()=>travel(false),
 write:ch=>'budget' in ch?write({draft:{...ref.current.draft,...ch}}):write(ch),
 save(name,id,photo){
 const saved=store.saved.filter(s=>s.id!==id)
 const record={id:id||uid(),name,scene:draft,photo}
 if(!write({saved:[record,...saved]}))return false
 notify('Building saved');return true
 },
 rename(id,name){return write({saved:store.saved.map(d=>d.id===id?{...d,name}:d)})},
 order(){const order={scene:{lights:bill.lights},date:new Date().toLocaleDateString(),total:sum(bill),id:uid().slice(0,8).toUpperCase()}
 return write({orders:[order,...store.orders]})}
 }
 return api
}
