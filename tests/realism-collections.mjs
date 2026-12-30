// Exercise the physical models and the saved-layout boundary without GL.
import {createServer} from 'vite'
import {Box3,Group,Vector3,Matrix4} from 'three'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {readFile} from 'node:fs/promises'

const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>server.ssrLoadModule('/src/obsidian/'+name+'.js')
 const {object,inventory,finishedY}=await load('objects')
 const {kit}=await load('model')
 const {roomVolume}=await load('roomVolume')
 const {furnishing,world,local,plans}=await load('plans')
 const {walkable,spawn}=await load('travel')
 const {additions,forms}=await load('furnishings')
 const {collection}=await load('editions')
 const {rearLimit}=await load('enclosure')
 const {all,presets,restoreDesigns,fits,size}=await load('project')
 // The small chair must survive independently when the large outdoor
 // mesh cannot be decoded. Load the project's actual compressed GLB.
 const {modelParts,prepareModels}=await load('models')
 const originalFetch=globalThis.fetch
 try{
   globalThis.location={search:''}
   globalThis.fetch=async url=>url.endsWith('field-maple.glb')?new Response('invalid'):
     new Response(await readFile('public'+url))
   await prepareModels()
   assert.equal(modelParts('task-chair')?.length,4)
   assert.equal(modelParts('field-maple'),undefined)
 }finally{
   globalThis.fetch=originalFetch
   delete globalThis.location
 }
 const keys=forms.k()
 assert.equal(keys.index.count,70*5*6)
 assert.equal(keys.attributes.position.count,70*5*4)
 assert.ok(keys.index.array.every(v=>v<keys.attributes.position.count))
 keys.dispose()
 const paint=new Proxy({},{get:(target,key)=>target[key]??(()=>{})})
 globalThis.document={createElement:()=>({getContext:()=>paint})}
 const meta=await sharp('public/finishes/editions.webp').metadata()
 assert.equal(meta.width,2048)
 assert.equal(meta.height,2048)
 const room=all.find(q=>q.key==='1-3')
 const custom={...presets[room.key],items:[{t:'cabinet',x:0,z:0,a:90,id:'my-cabinet'}]}
 const draft={book:{[room.key]:custom}}
 const sparse={book:{[room.key]:custom}}
 const loaded=restoreDesigns({layoutVersion:2,draft,saved:[{scene:sparse}]})
 assert.equal(loaded.draft,draft)
 assert.equal(loaded.saved[0].scene.book[room.key],custom)
 assert.equal(restoreDesigns(loaded),loaded)
 const counts={},bounds=new Box3(),pose=new Matrix4()
 let total=0,furnished=0,frames=0,walls=0
 function assemble(o,clear=false){
   const g=new Group(),batch=kit(g,true)
   object(batch,o,0,clear)
   batch.finish()
   return g
 }
 function verify(o){
   const group=assemble(o)
   bounds.makeEmpty()
   const p=new Vector3()
   for(const mesh of group.children){
     const attr=mesh.geometry.attributes.position
     const cell=mesh.geometry.attributes.editionCell
     if(cell)assert.ok(cell.count===mesh.count&&cell.array.every(x=>x<16))
     for(let i=0;i<mesh.count;i++){
       assert.equal(mesh.userData.ids[i],o.id)
       mesh.getMatrixAt(i,pose)
       for(let j=0;j<attr.count;j++)bounds.expandByPoint(p.fromBufferAttribute(attr,j).applyMatrix4(pose))
     }
   }
   const [w,d]=size(o)
   assert.ok(Math.abs(bounds.min.y-finishedY)<.00001,o.id+' detached from floor')
   for(const [a,limit] of [['x',w],['z',d]]){
     const over=Math.max(o[a]-bounds.min[a],bounds.max[a]-o[a])-limit
     assert.ok(over<.001,o.t+' '+o.id+' overhang on '+a+' by '+over)
   }
   return group
 }
 // Flood a 10 cm grid from the actual spawn, staying inside the room.
 // Reach every new footprint, even behind a table or in a narrow corner.
 function access(q,pieces){
   if(!pieces.length)return
   const p=spawn(q.i,plans[q.i].indexOf(q),{})
   const [u,v]=local(q,p.x,p.z)
   const W=Math.ceil(q.w*10),D=Math.ceil(q.d*10),stride=2*W+1
   const queue=[D*stride+W],seen=new Set(queue)
   const pending=new Map(pieces.map(o=>[o,size(o)]))
   for(const index of queue){
     const x=u+(index%stride-W)*.1,z=v+(Math.floor(index/stride)-D)*.1
     if(Math.abs(x)>q.w/2||Math.abs(z)>q.d/2||!walkable(q.i,...world(q,x,z),{}))continue
     for(const [o,[w,d]] of pending){
       const dx=Math.max(0,Math.abs(o.x-x)-w),dz=Math.max(0,Math.abs(o.z-z)-d)
       if(dx*dx+dz*dz<=.4**2)pending.delete(o)
     }
     if(!pending.size)return
     for(const next of [index-1,index+1,index-stride,index+stride]){
       if(!seen.has(next)){queue.push(next);seen.add(next)}
     }
   }
   assert.deepEqual([...pending.keys()].map(o=>o.id),[],q.key+' unreachable furniture')
 }
 // The right wall carries the user-mounted light. Remove its frame
 // instead of letting the shade or arm cut through the print.
 function exhibition(q,lights){
   const prints=[]
   collection({box(){},put(kind,p,x,y,z,w,h,d,yaw){
     assert.equal(kind,'a')
     assert.ok(w>0&&h>0&&p.plate>=0&&p.plate<16)
     if(Math.abs(Math.sin(yaw))<.01)assert.ok(Math.abs(x)-w/2>.91,q.key+' frame in doorway')
     prints.push({z,yaw,id:p.plate})
   }},q,rearLimit(q),lights)
   return prints
 }
 for(const q of all){
   const data=presets[q.key],prior=furnishing(q,false,false)
   assert.deepEqual(data.items.slice(0,prior.length),prior)
   if(q!==room)assert.deepEqual((loaded.saved[0].scene.book[q.key]||data).items,prior)
   const pieces=data.items.slice(prior.length)
   const prints=exhibition(q,data.lights)
   const ids=prints.map(p=>p.id)
   if(q.type==='gallery')for(const o of data.items.filter(o=>o.t==='art')){
     const frame=assemble(o).children.find(m=>m.geometry.attributes.editionCell)
     ids.push(frame.geometry.attributes.editionCell.getX(0))
   }
   assert.equal(new Set(ids).size,ids.length,q.key+' repeated print')
   const side=prints.find(p=>p.yaw===-Math.PI/2)
   if(side)assert.ok(exhibition(q,[{p:4,z:side.z}]).length<prints.length)
   if(prints.length)walls++
   frames+=prints.length
   if(pieces.length)furnished++
   access(q,pieces)
   for(const o of pieces){
     assert.ok(additions[o.t]&&inventory[o.t])
     assert.ok(fits(q,o,data),o.id)
     verify(o)
     counts[o.t]=(counts[o.t]||0)+1
     total++
   }
 }
 assert.equal(Object.keys(counts).length,Object.keys(additions).length)
 // Both editor transforms and the light field must follow a rotated stand.
 const lamp={t:'lampstand',x:1.75,z:1.7,a:90,id:'lamp'}
 const field=roomVolume(room)
 const lights=verify(lamp)
 field.update(lights)
 assert.deepEqual(field.shades[0].toArray().map(x=>+x.toFixed(2)),[1.75,1.52,1.7,1])
 field.update(new Group())
 assert.equal(field.shades[0].w,0)
 field.update(lights)
 assert.ok(Math.abs(field.shades[0].w-1)<1e-6)
 field.dispose()
 // All three round table arrangements, along with the original café
 // setting, must leave a clean surface under an editor-placed lamp.
 for(const [t,id='set',role] of [['coffee'],['cabinet'],['round','1-8f0'],['round','3-4f0','bistro'],['round','3-17f0'],['round','1-0f2','bistro']]){
   const o={t,x:0,z:0,a:0,id,role}
   const high=g=>new Box3().setFromObject(g).max.y-finishedY
   assert.ok(high(assemble(o))>inventory[t][3]+.05,id)
   assert.ok(Math.abs(high(assemble(o,true))-inventory[t][3])<.001,id)
 }
 console.log(total,'new pieces',counts,'in',furnished,'rooms.',frames,'framed works in',walls,'room layouts.')
 console.log(all.length,'rooms. Footprints, access, lamp movement and saved layouts passed.')
}finally{await server.close()}
