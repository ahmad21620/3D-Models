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
 const [x,z]=size(o)
 return Math.abs(l.x-o.x)<=x-.16&&Math.abs(l.z-o.z)<=z-.16
 })
}
const occupied=(o,x,z,w,d)=>{const [W,D]=size(o);return Math.abs(o.x-x)<w+W-.002&&Math.abs(o.z-z)<d+D-.002}
export function fits(q,obj,data){
 const [w,d]=size(obj),{x,z,id}=obj
 return Math.abs(x)+w<q.w/2-.04&&Math.abs(z)+d<q.d/2-.05&&
 !(Math.abs(x)<w+.8&&z+d>q.d/2-.99)&&
 !data.items.some(o=>o.id!==id&&occupied(o,x,z,w,d))&&
 !data.lights.some(l=>l.p===3&&occupied(obj,l.x-.27,l.z,.25,.25))
}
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
 if(pos.x<.49-q.w/2||data.items.some(o=>occupied(o,pos.x-.27,pos.z,.22,.22))||(Math.abs(pos.x-.27)<1&&pos.z>q.d/2-1.2))return
 }
 if(data.lights.some(t=>t.id!==l.id&&Math.abs(pos.y-t.y)<.49&&Math.hypot(pos.x-t.x,pos.z-t.z)<(products[l.p].width+products[t.p].width)/2000+.06))return
 return pos
}
function restore(){
 try{const x=JSON.parse(localStorage.getItem(db));if(x?.draft?.book)return x}catch{}
 return {draft:preset,saved:[],orders:[]}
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
 function start(){group.current??=ref.current.draft}
 function end(){
 if(!group.current)return
 if(group.current!==ref.current.draft)remember(group.current)
 group.current=null;write({})
 }
 function cancel(){if(group.current)write({draft:group.current});group.current=null}
 function travel(back){
 cancel()
 const from=back?past:future,to=back?future:past
 if(from.current.length){to.current.push(ref.current.draft);write({draft:from.current.pop()});notify(back?'Edit undone':'Edit restored')}
 }
 function change(l){
 const data=current(),pos=lightPlace(q,l,data)
 if(!pos){notify(l.p===5?'Place Lume on an open tabletop.':'Choose an unoccupied position.');return}
 patch({lights:data.lights.map(t=>t.id===l.id?pos:t),selected:l.id})
 }
 const select=id=>patch({selected:id},false)
 function insert(p){
 const data=current()
 if(data.lights.length>=maxLights){notify('Area limit reached');return false}
 const l={id:uid(),p,x:0,z:0,y:p===4?1.88:2.12,b:75,k:2700,on:true,a:0}
 const spots=p===5?data.items.filter(tableHeight).flatMap(o=>[[o.x,o.z],[o.x+.38,o.z],[o.x-.38,o.z]]):[[0,0],[-1.02,0],[1.02,0]]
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
 if(!remove&&!fits(q,obj,data)){notify('Keep furniture clear of walls, doors and other items.');return false}
 let items=remove?data.items.filter(t=>t.id!==obj.id):prev?data.items.map(o=>o.id===obj.id?obj:o):[...data.items,obj]
 let lights=data.lights.map(l=>l.support===obj.id?{...l,x:l.x+obj.x-prev.x,z:l.z+obj.z-prev.z,y:tableHeight(obj)+.02}:l)
 if(lights.some(l=>l.support===obj.id&&(remove||!tableHeight(obj)||!shelf(l,[obj])))){notify('Move the tabletop lamp first.');return false}
 patch({items,lights});return true
 }
 function addObject(t,old){
 const data=current(),obj={id:old?.id||uid(),t,x:old?.x||0,z:old?.z||0,a:old?.a||0,color:old?.color||0}
 if(!fits(q,obj,data)){
 let closest=Infinity,best
 for(let x=-q.w/2+.24;x<=q.w/2;x+=.19)for(let z=-q.d/2+.24;z<=q.d/2;z+=.19){
 const dist=Math.hypot(x-obj.x,z-obj.z)
 if(dist<closest&&fits(q,{...obj,x,z},data)){best={x:+x.toFixed(2),z:+z.toFixed(2)};closest=dist}
 }
 if(!best){notify('No space. Move or remove another item first.');return}
 Object.assign(obj,best)
 }
 if(furnish(obj))return obj.id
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
