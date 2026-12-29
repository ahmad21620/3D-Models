import {createServer} from 'vite'
import {Box3,Frustum,Group,PerspectiveCamera,Vector3,Matrix4} from 'three'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {districtPosition} from '../src/obsidian/site.js'
import {outline,rise} from '../src/obsidian/plans.js'
import {roofHeight} from '../src/obsidian/access.js'
import {rainStop,tilt} from '../src/obsidian/rainShelter.js'

// Sample incoming rain at floor and ceiling heights along every exterior
// wall. The hit point must be upstream, including at the diagonal façade.
const stop=([x,y,z])=>rainStop(x-y*tilt,z)
for(let i=1;i<=6;i++){
 const points=outline(i)
 for(const [j,[x,z]] of points.entries()){
   const [u,v]=points[(j+1)%points.length]
   for(let k=0;k<=100;k++)for(const h of [.02,1.62,3.21]){
     const p=districtPosition(x+(u-x)*k/100,h,z+(v-z)*k/100,i)
     assert.ok(stop(p)>=p[1]-1e-6,'Rain entered floor '+i)
   }
 }
}
const top=rise[6]+roofHeight
assert.equal(stop(districtPosition(30,0,10)),districtPosition(30,top,10)[1])
assert.equal(stop(districtPosition(64,0,8)),districtPosition(64,rise[6]+.022,8)[1])
assert.equal(stop(districtPosition(30,0,-1)),0)

// Blade bounds, stable cell transitions and physical contacts of the
// furnishings. Does not require a GL context or GPU timing support.
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>server.ssrLoadModule('/src/obsidian/'+name+'.js')
 const {lawnCapacity,lawnRecords,lawnStream}=await load('lawn')
 const {clearance}=await load('soil')
 const {data:bytes,info}=await sharp('public/finishes/habitat.jpg').ensureAlpha().raw().toBuffer({resolveWithObject:true})
 function collect(x,z){
   const out=new Float32Array(lawnCapacity*4)
   const n=lawnRecords(out,x,z,{w:info.width,h:info.height,bytes})
   assert.ok(n<=lawnCapacity)
   const rows=[]
   for(let i=0;i<4*n;i+=4){
     const [u,v,h,seed]=out.subarray(i,i+4)
     assert.ok(clearance(u,v)>.126)
     assert.ok(h>0&&h<.104&&seed>=0&&seed<=1)
     rows.push([u,v,h,seed])
   }
   return rows
 }
 let tested=0
 for(const [x,z] of [[16,22],[22,-18],[-34,24],[24,-3],[51,36],[-54,1],[9,9]]){
   const a=collect(x,z)
   for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
     const b=collect(x+dx,z+dz)
     // At a boundary, every tuft within the four-unit fade radius must
     // retain its exact transform, phase and ordering.
     const edge=([u,v])=>Math.hypot(u-x-.5-.5*dx,v-z-.5-.5*dz)<4
     assert.deepEqual(a.filter(edge),b.filter(edge))
     tested+=a.filter(edge).length
   }
 }
 assert.ok(tested>10000)
 // Verify that a turn retains every potentially visible root, in order.
 // Use smaller, per-root bounds rather than the renderer's cell test.
 const packed=new Float32Array(lawnCapacity*4)
 const select=lawnStream(packed,{w:info.width,h:info.height,bytes})
 const camera=new PerspectiveCamera(73,16/9,.02,180)
 const frustum=new Frustum(),vp=new Matrix4(),box=new Box3()
 let submitted=0,available=0
 for(const [x,z] of [[16,22],[22,-18],[-34,24],[24,-3],[51,36],[-54,1],[9,9]]){
   const rows=collect(x,z)
   const eye=camera.position.set(x+.91,.72,z+.05)
   let count=select(eye,null)
   assert.equal(count,rows.length)
   for(let j=0;j<16;j++){
     camera.rotation.set(-.31,j*Math.PI/8,0,'YXZ')
     camera.updateMatrixWorld()
     frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
     const next=select(eye,frustum)
     if(next>=0)count=next
     assert.equal(select(eye,frustum),-1,'Submitted an unchanged grass stream')
     let kept=0
     for(const [u,v,h,seed] of rows){
       if(kept<count&&packed[4*kept]===u&&packed[4*kept+1]===v){
         assert.equal(packed[4*kept+2],h)
         assert.equal(packed[4*kept+3],seed)
         kept++
         continue
       }
       if(Math.hypot(u-eye.x,eye.y,v-eye.z)>4)continue
       box.min.set(u-.09,-.005,v-.09)
       box.max.set(u+.09,h,v+.09)
       assert.ok(!frustum.intersectsBox(box),'Visible grass removed')
     }
     assert.equal(kept,count)
     submitted+=kept
     available+=rows.length
   }
   const restored=select(eye,null)
   assert.equal(restored<0?count:restored,rows.length)
   assert.deepEqual(packed.slice(0,rows.length*4),new Float32Array(rows.flat()))
 }
 assert.ok(submitted>0&&submitted<available*.65)
 const {object,finishedY,inventory}=await load('objects')
 const {kit}=await load('model')
 const {presets}=await load('project')
 const {splitLeaf}=await load('leafBlade')
 const geometry=splitLeaf()
 assert.ok(new Vector3().fromBufferAttribute(geometry.attributes.position,1).equals(new Vector3(0,-.5,0)))
 for(let i=0;i<geometry.attributes.normal.count;i++){
   assert.ok(Math.abs(new Vector3().fromBufferAttribute(geometry.attributes.normal,i).length()-1)<1e-5)
 }
 function bounds(o,occupied=false){
   const root=new Group(),batch=kit(root,true)
   object(batch,o,0,occupied)
   batch.finish()
   const box=new Box3(),matrix=new Matrix4(),p=new Vector3()
   for(const mesh of root.children){
     const a=mesh.geometry.attributes.position
     for(let i=0;i<mesh.count;i++){
       assert.equal(mesh.userData.ids[i],o.id)
       mesh.getMatrixAt(i,matrix)
       for(let j=0;j<a.count;j++){
         box.expandByPoint(p.fromBufferAttribute(a,j).applyMatrix4(matrix))
         if(o.growth)assert.ok(Math.hypot(p.x-o.x,p.z-o.z)<inventory[o.t][1]/2,o.id+' beyond planting envelope')
       }
     }
   }
   assert.ok(Math.abs(box.min.y-finishedY)<.002)
   return box
 }
 const plants=presets['2-10'].items.filter(o=>o.growth)
 assert.equal(plants.length,18)
 for(const o of plants)assert.ok(bounds(o).max.y<2.55)
 const tables=presets['1-0'].items.filter(o=>o.t==='round')
 assert.equal(tables.length,4)
 for(const t of tables){
   assert.ok(bounds(t).max.y>finishedY+.8)
   assert.ok(Math.abs(bounds(t,true).max.y-finishedY-.75)<.001)
 }
 console.log({tested,submitted,available,plants:plants.length,tables:tables.length})
}finally{await server.close()}
