import {useEffect,useRef,useState} from 'react'
import {initial,add,canPlace,remove,maxLights,uid,sum,money,products} from './model'
const home=Math.max(0,Math.min(2,Number(new URLSearchParams(location.search).get('home'))||0))
const key='vesper.local.1'
export function readHome(){
 try{const data=JSON.parse(localStorage.getItem(key));if(data?.scene?.lights){
 if(data.scene.room!==home){data.homes={...data.homes,[data.scene.room]:data.scene};data.scene=data.homes[home]||initial(home)}
 const s=data.scene
 if(!s.lights.some(l=>l.id===s.selected))s.selected=s.lights[0]?.id??null
 return data
 }}catch{}
 return {scene:initial(home),saved:[],orders:[],budget:3000}
}
export function useStudio(){
 const [store,setStore]=useState(readHome),{scene}=store
 const [warning,warn]=useState(''),[notice,say]=useState('')
 const source=useRef(store),past=useRef([]),future=useRef([]),before=useRef(null),timer=useRef()
 const notify=msg=>{clearTimeout(timer.current);say(msg);timer.current=setTimeout(()=>say(''),2100)}
 function write(change,persist=true){
 const next={...source.current,...change}
 if(change.scene&&change.scene.room!==source.current.scene.room)next.homes={...source.current.homes,[source.current.scene.room]:source.current.scene}
 if(persist){
 try{localStorage.setItem(key,JSON.stringify(next));warn('')}
 catch{
 if(change.saved||change.orders){
 warn('Storage unavailable. Nothing was saved. Free browser storage and try again.')
 return false
 }
 warn('Browser storage unavailable. Changes are only in this tab.')
 }
 }
 source.current=next;setStore(next)
 return true
 }
 function push(s){past.current=[...past.current.slice(-79),s];future.current=[]}
 function update(s){
 const old=source.current.scene
 if(old===s)return
 if(!before.current)push(old)
 write({scene:s},!before.current)
 }
 function select(id){
 const s=source.current.scene
 if(s.selected!==id&&s.lights.some(l=>l.id===id))write({scene:{...s,selected:id}})
 }
 const change=l=>{
 const s=source.current.scene
 const old=s.lights.find(q=>q.id===l.id)
 if(!old||Object.keys(l).every(k=>(old[k]??0)===l[k]))return
 if((l.x!==old.x||l.z!==old.z||l.y!==old.y)&&!canPlace(l,s)){
 notify('That space is occupied. Choose another spot.');return
 }
 update({...s,lights:s.lights.map(q=>q.id===l.id?l:q),selected:l.id})
 }
 const start=()=>{before.current??=source.current.scene}
 function end(){
 if(!before.current)return
 if(JSON.stringify(before.current)!==JSON.stringify(source.current.scene))push(before.current)
 before.current=null;write({})
 }
 function cancel(){if(before.current)write({scene:before.current});before.current=null}
 function travel(back=true){
 say('')
 if(before.current)cancel()
 const from=back?past:future,to=back?future:past
 if(!from.current.length)return
 to.current.push(source.current.scene)
 write({scene:from.current.pop()})
 }
 function insert(p){
 const s=source.current.scene
 if(s.lights.length>=maxLights){notify('Room limit reached. Remove a light to add another.');return}
 const next=add(s,p)
 if(s===next){notify('No space for this fixture. Move or remove a light first.');return false}
 const over=sum(next)-source.current.budget
 update(next);notify(products[p].name+' added'+(over>0?' · '+money(over)+' over budget':''));return true
 }
 function drop(id){update(remove(source.current.scene,id));notify('Light removed')}
 function save(name,id,photo){
 const saved=store.saved.filter(s=>s.id!==id)
 const record={id:id||uid(),name,scene,photo}
 if(!write({saved:[record,...saved]}))return false
 notify('Design saved');return true
 }
 function rename(id,name){
 return write({saved:source.current.saved.map(s=>s.id===id?{...s,name}:s)})
 }
 function order(){
 const item={id:uid().slice(0,8).toUpperCase(),scene,total:sum(scene),date:new Date().toLocaleDateString()}
 if(!write({orders:[item,...store.orders]}))return false
 return true
 }
 return {...store,notify,notice,warning,write,save,rename,order,update,select,insert,drop,change,start,end,cancel,undo:()=>travel(),redo:()=>travel(false),canUndo:!!past.current.length,canRedo:!!future.current.length}
}