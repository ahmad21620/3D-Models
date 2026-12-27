// Run from the repository root with node tests/realism-contacts.mjs
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {Group,Matrix4,Vector3} from 'three'

// Screen artwork uses a canvas. Only its plane geometry matters in this test.
const noop=()=>{}
const paint={fillRect:noop,fillText:noop,save:noop,restore:noop,translate:noop,rotate:noop,strokeRect:noop}
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>server.ssrLoadModule('/src/obsidian/'+name+'.js')
 const {object,fixture,inventory,finishedY}=await load('objects')
 const {kit}=await load('model')
 const {plans}=await load('plans')
 const {supportedLights}=await load('support')
 const {roomFloor}=await load('spatial')
 const {rearLimit}=await load('enclosure')
 globalThis.document={createElement:()=>({getContext:()=>paint})}
 const eps=.002
 let worst=0,poses=0,tops=0
 function near(x,y,context){
   worst=Math.max(worst,Math.abs(x-y))
   assert.ok(Math.abs(x-y)<=eps,context+' '+x+' vs '+y)
 }
 function surfaces(build,walk){
   const group=new Group(),batch=kit(group,walk)
   build(batch)
   batch.finish()
   const p=new Vector3(),m=new Matrix4(),parts=[]
   for(const mesh of group.children){
     const attr=mesh.geometry.attributes.position
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,m)
       let low=Infinity,high=-Infinity
       for(let j=0;j<attr.count;j++){
         p.fromBufferAttribute(attr,j).applyMatrix4(m)
         low=Math.min(low,p.y);high=Math.max(high,p.y)
       }
       parts.push({low,high,id:mesh.userData.ids[i]})
     }
     mesh.geometry.dispose();mesh.material.dispose()
   }
   return parts
 }
 // Check tile footprints, per-face heights, and no doubled top planes.
 for(const room of plans.flat()){
   const rects=[]
   roomFloor({rnd:()=>.5,box:(color,x,y,z,w,h,d)=>{
     near(y+h/2,finishedY,room.key+' finish')
     assert.ok(w>0&&d>0)
     for(const r of rects)assert.ok(Math.abs(x-r.x)>=(w+r.w)/2-1e-6||Math.abs(z-r.z)>=(d+r.d)/2-1e-6,room.key+' overlap')
     rects.push({x,z,w,d})
   }},room,true)
   const area=rects.reduce((sum,r)=>sum+r.w*r.d,0)
   // A closed room terminates inside its wall cores. Check the
   // finished footprint and the wall overlap as well as total area.
   const trim=room.open?0:.058,back=rearLimit(room)+(room.open?0:.042)
   const half=room.w/2-trim
   for(const {x,z,w,d} of rects){
     assert.ok(Math.abs(x)+w/2<=half+1e-6&&z-d/2>=back-1e-6&&z+d/2<=room.d/2+1e-6,room.key+' escapes room')
   }
   assert.ok(Math.abs(area-2*half*(room.d/2-back))<1e-5,room.key+' incomplete floor')
 }
 // Use a large unobstructed specimen so every type, even the car, fits
 // entirely on each side of the textile edge after a quarter turn.
 const suite={...plans[3][0],key:'contact-specimen',w:26,d:26}
 const pieces=[]
 roomFloor({rnd:()=>.5,box:(color,x,y,z,w,h,d)=>pieces.push({color,x,z,w,d,top:y+h/2})},suite,true)
 const floors=[0,suite.d*.425].map(z=>pieces.find(r=>Math.abs(r.x)<=r.w/2&&Math.abs(z-r.z)<=r.d/2))
 assert.equal(floors[0].color,'#85817a')
 assert.notEqual(floors[0].color,floors[1].color)
 for(const [walk,lod] of [[false,0],[true,0],[true,1]]){
  for(const [t,desc] of Object.entries(inventory)){
   for(const [index,floor] of floors.entries()){
    const item=Object.freeze({id:'sample-'+t,t,x:0,z:index?suite.d*.425:0,a:index?90:0})
    const parts=surfaces(k=>object(k,item,lod),walk)
    assert.ok(parts.every(r=>r.id===item.id),t+' lost identity')
    near(Math.min(...parts.map(r=>r.low)),floor.top,t+' feet lod '+lod)
    poses++
    if(!desc[3])continue
    const saved=Object.freeze({id:'lamp',support:item.id,p:5,x:0,z:item.z,y:desc[3]+.02})
    const [lamp]=supportedLights([saved],[item])
    const tableTop=floor.top+desc[3]
    assert.ok(parts.some(r=>Math.abs(r.high-tableTop)<eps&&r.high-r.low>.025),t+' missing support surface')
    const base=surfaces(k=>fixture(k,lamp),walk)
    near(Math.min(...base.map(r=>r.low)),tableTop,t+' lamp')
    tops++
   }
  }
  // Translate one chair through the rug boundary without changing its id.
  for(let n=-5;n<=5;n++){
   const chair={t:'chair',id:'moving-chair',x:0,z:suite.d*.355+n*.09,a:0}
   const moved=surfaces(k=>object(k,chair,lod),walk)
   near(Math.min(...moved.map(part=>part.low)),finishedY,'moving across rug')
  }
  const [stand]=supportedLights([{id:'floor',x:0,z:0,p:3,y:1.56}],[])
  near(Math.min(...surfaces(k=>fixture(k,stand),walk).map(r=>r.low)),finishedY,'standing lamp')
 }
 console.log({rooms:plans.flat().length,poses,tops,worstMillimetres:worst*1000})
}finally{
 delete globalThis.document
 await server.close()
}
