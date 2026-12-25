import {createServer} from 'vite'
import {Box3,Vector3,Matrix4,Group} from 'three'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {object,finishedY,inventory}=await server.ssrLoadModule('/src/obsidian/objects.js')
 const {kit}=await server.ssrLoadModule('/src/obsidian/model.js')
 const paint=new Proxy({},{get:(target,key)=>target[key]??(()=>{})})
 globalThis.document={createElement:()=>({getContext:()=>paint})}
 const note=[]
 for(const [t,id] of [['table','3-1f0'],['display','3-1f7']])for(const a of [0,90,180,270]){
   const group=new Group(),batch=kit(group,true)
   object(batch,{t,id,x:0,z:0,a})
   batch.finish()
   const bounds=[]
   for(const mesh of group.children){
     const attr=mesh.geometry.attributes.position
     for(let i=0;i<mesh.count;i++){
       assert.equal(mesh.userData.ids[i],id)
       const m=new Matrix4(),p=new Vector3(),box=new Box3()
       mesh.getMatrixAt(i,m)
       for(let j=0;j<attr.count;j++){
         p.fromBufferAttribute(attr,j).applyMatrix4(m)
         p.y-=finishedY
         box.expandByPoint(p)
       }
       bounds.push(box)
     }
   }
   const [,w,d]=inventory[t],width=a%180?d:w,depth=a%180?w:d
   const extent=bounds.reduce((b,c)=>b.union(c),new Box3())
   assert.ok(extent.min.x>=-width/2-.0001&&extent.max.x<=width/2+.0001)
   assert.ok(extent.min.z>=-depth/2-.0001&&extent.max.z<=depth/2+.0001)
   assert.ok(Math.abs(extent.min.y)<.00001)
   // Broad-phase support graph. A gap over 0.5 mm on any axis rejects
   // the connection. Visual and sectional reviews cover hollow parts.
   const grounded=new Set(bounds.filter(b=>b.min.y<.0005))
   const bases=grounded.size
   let size
   do{
     size=grounded.size
     for(const b of bounds)if(!grounded.has(b)&&[...grounded].some(c=>c.clone().expandByScalar(.0005).intersectsBox(b)))grounded.add(b)
   }while(grounded.size!==size)
   assert.equal(grounded.size,bounds.length,JSON.stringify(bounds.filter(b=>!grounded.has(b))))
   assert.equal(bases,2)
   note.push({t,a,bases,parts:bounds.length,bounds:extent})
 }
 await writeFile(join(process.argv[2],'fittings.json'),JSON.stringify(note,null,2))
 console.log('Nominal footprints, 2 grounded feet and bounds connected through 4 orientations',note.map(r=>r.parts))
}finally{await server.close()}
