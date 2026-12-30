// Run without a browser. Use the actual moulds and the transforms that
// Walk submits to WebGL, including the slight angle on the south facade.
import {createServer} from 'vite'
import {Box3,Group,Matrix4,Vector3} from 'three'
import {stat} from 'node:fs/promises'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>server.ssrLoadModule('/src/obsidian/'+name+'.js')
 const {all,presets}=await load('project')
 const {hasWindow,rearPlane}=await load('enclosure')
 const {materialStudy}=await load('editions')
 const {dressWindow,sconces}=await load('salon')
 const {kit}=await load('model')
 const {object,finishedY,fixture}=await load('objects')
 const {roomVolume}=await load('roomVolume')
 const {rugFor}=await load('surfaces')
 const path='public/finishes/loom.webp'
 const atlas=await sharp(path).metadata()
 assert.deepEqual([atlas.width,atlas.height,atlas.channels],[2048,1024,3])
 const bytes=(await stat(path)).size
 assert.ok(bytes<1024*1024)
 const point=new Vector3(),pose=new Matrix4()
 function group(build){
   const root=new Group(),k=kit(root,true)
   build(k)
   k.finish()
   return root
 }
 function vertices(mesh,visit){
   const pos=mesh.geometry.attributes.position
   for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,pose)
     for(let j=0;j<pos.count;j++)visit(point.fromBufferAttribute(pos,j).applyMatrix4(pose))
   }
 }
 const counts={curtainPairs:0,blindSets:0,studies:0,shelves:0,bindings:0}
 for(const q of all){
   const w=group(k=>dressWindow(k,q))
   if(w.children.length){
     const pane=rearPlane(q)
     assert.ok(hasWindow(q)&&pane,q.key)
     const pair=w.children.find(m=>m.material.defines?.WINDOW_LINEN)
     if(pair){
       assert.equal(pair.count,2)
       assert.ok(pair.material.vertexColors)
       vertices(pair,p=>{
         assert.ok(Math.abs(p.x)<q.w*.5-.16&&Math.abs(p.x)>q.w*.23,q.key+' curtain span')
         assert.ok(p.y>.05&&p.y<3.02,q.key+' curtain drop')
         assert.ok(p.z-pane.at(p.x)>.106,q.key+' crossed the glazing')
       })
       counts.curtainPairs++
     }else{
       for(const m of w.children)vertices(m,p=>assert.ok(p.y>2.42,q.key+' blind'))
       counts.blindSets++
     }
   }
   const study=group(k=>materialStudy(k,q))
   if(study.children.length){
     counts.studies++
     for(const m of study.children)vertices(m,p=>{
       assert.ok(Math.abs(p.x)>1.21&&Math.abs(p.x)<q.w*.5-.17,q.key+' return')
       assert.ok(p.z<=q.d*.5-.09&&p.z>=q.d*.5-.25,q.key+' panel')
     })
   }
   for(const o of presets[q.key].items)if(o.t==='shelf'&&!o.role){
     const shelf=group(k=>object(k,{...o,x:0,z:0,a:0}))
     const books=shelf.children.find(m=>m.material.userData.textile==='y')
     assert.ok(books.count>=60&&books.count<=80)
     for(let i=0;i<books.count;i++){
       books.getMatrixAt(i,pose)
       const m=pose.elements
       const row=(m[13]-m[5]/2-finishedY-.097)/.38
       assert.ok(Math.abs(row-Math.round(row))<.00001,o.id+' unsupported book')
     }
     const box=new Box3()
     for(const m of shelf.children)vertices(m,p=>box.expandByPoint(p))
     assert.ok(box.min.x>-.741&&box.max.x<.741&&box.min.z>-.186&&box.max.z<.186,o.id)
     counts.shelves++
     counts.bindings+=books.count
   }
 }
 for(const v of Object.values(counts))assert.ok(v>0)
 const lounge=all.find(q=>q.key==='3-10')
 assert.equal(rugFor(lounge),1)
 assert.equal(rugFor(all.find(q=>q.key==='1-3')),2)
 assert.equal(rugFor(all.find(q=>q.key==='3-0')),0)
 const field=roomVolume(lounge)
 for(const t of ['coffee','occasional']){
   const table=x=>group(k=>object(k,{t,id:'check',x,z:0,a:90}))
   field.update(table(1))
   const mask=field.desktop.image.data.slice()
   assert.ok(mask.some(v=>v>0),t)
   field.update(table(-1))
   assert.ok(!field.desktop.image.data.some((v,i)=>v&&mask[i]),t+' stale contact')
   field.update(new Group())
   assert.ok(!field.desktop.image.data.some(Boolean))
 }
 field.dispose()
 const lights=group(k=>sconces(k,0,0))
 const tubes=lights.children.find(m=>m.material.isMeshBasicMaterial)
 assert.equal(tubes.count,2)
 vertices(tubes,p=>assert.ok(Math.abs(p.x)>1.3&&p.z>.12))
 for(const on of [true,false]){
   const f={id:'p0',x:0,z:0,y:2.55,on,b:1,k:3000,p:0}
   const bulb=group(k=>fixture(k,f)).children.find(m=>m.userData.opal)
   assert.equal(!!bulb.material.isMeshBasicMaterial,on)
   assert.deepEqual(bulb.userData.ids,['p0'])
 }
 console.log(all.length,'rooms checked',counts,bytes,'bytes')
}finally{await server.close()}
