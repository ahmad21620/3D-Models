import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'
import {growTree} from '../src/obsidian/arbor.js'
import {scale} from '../src/obsidian/site.js'
import {treeRanges} from '../src/obsidian/treeVisibility.js'

// Audit every attachment, including the procedural fallback at the
// imported tree position. No GL context or network requests required.
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {twigShape}=await server.ssrLoadModule('/src/obsidian/sprays.js')
 const {stemGeometry}=await server.ssrLoadModule('/src/obsidian/treeWood.js')
 const {village}=await server.ssrLoadModule('/src/obsidian/model.js')
 const {root}=village(undefined,true)
 const trees=root.userData.planting
 assert.deepEqual(trees.map(t=>[t.x,t.z]),root.userData.trees.map(([x,z])=>[x,z]))
 assert.equal(trees.length,129)
 let joins=0,shoots=0
 const families=new Set()
 const all=[],paths=[]
 for(const t of trees){
   const points=new Set()
   families.add(t.species)
   growTree(t,(path,radii,sides)=>{
     if(t.species==='avenue')paths.push({points:path,radii,sides})
     if(points.size)assert.ok(points.has(path[0]),'Disconnected limb')
     assert.equal(path.length,radii.length)
     path.forEach((v,i)=>{
       assert.ok(Number.isFinite(v.length())&&radii[i]>0)
       if(i)assert.ok(v.distanceTo(path[i-1])>.0001)
       points.add(v)
     })
     joins++
   },s=>{
     assert.ok(points.has(s.p),'Detached spray')
     assert.ok(Math.abs(s.dir.length()-1)<1e-6&&Math.abs(s.normal.length()-1)<1e-6)
     assert.ok(s.sky>0&&s.sky<=1&&s.length>0&&s.width>0)
     shoots++
     if(t.species==='avenue')all.push(s)
   })
 }
 assert.equal(families.size,6)
 assert.ok(shoots>10000)
 for(const scan of [true,false]){
   const {position,normal}=twigShape(scan).attributes
   assert.equal(new T.Vector3().fromBufferAttribute(position,0).length(),0)
   for(let j=0;j<position.count;j++)assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,j).length()-1)<1e-5)
 }
 console.log({trees:trees.length,joins,shoots})

 // Use a single batch spanning the district to exercise empty, partial
 // and full restores and check the four streams stay in lockstep.
 all.sort((a,b)=>a.thin-b.thin)
 const n=all.length,full=all.filter(s=>!s.thin).length
 const g=twigShape(true)
 const crown=new T.InstancedBufferAttribute(new Float32Array(4*n),4)
 const thin=new T.InstancedBufferAttribute(new Uint8Array(n),1)
 g.setAttribute('crown',crown)
 g.setAttribute('thinning',thin)
 const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial(),n)
 mesh.userData.crown={count:n,full,limit:n,size:2}
 const m=new T.Matrix4(),v=new T.Vector3(),right=new T.Vector3(),face=new T.Vector3()
 const {position}=g.attributes
 let lowest=Infinity
 for(const [i,s] of all.entries()){
   right.set(s.dir.z,0,-s.dir.x).normalize().applyAxisAngle(s.dir,s.roll)
   face.crossVectors(right,s.dir)
   m.makeBasis(right,s.dir,face).scale(v.set(s.width,s.length,s.width)).setPosition(s.p)
   mesh.setMatrixAt(i,m)
   for(let j=0;j<position.count;j++){
     const y=v.fromBufferAttribute(position,j).applyMatrix4(m).y
     lowest=Math.min(lowest,s.p.y+(y-s.p.y)*1.153)
   }
   mesh.setColorAt(i,s.tint)
   crown.setXYZW(i,s.normal.x,s.normal.y,s.normal.z,i)
   thin.setX(i,+s.thin)
 }
 // Check the underside after maximum growth, including the wind margin,
 // relative to the raised kerb at the project's district scale.
 assert.ok((lowest-.15-.1)/scale>2,'Foliage below walking clearance')
 const wood=new T.Mesh(stemGeometry(paths))
 const index=wood.geometry.index,original=index.array.slice()
 assert.ok(wood.geometry.attributes.normal.normalized&&wood.geometry.attributes.color.normalized)
 const clip=treeRanges(wood)
 let partial=false,empty=false
 const streams=[mesh.instanceMatrix,mesh.instanceColor,crown,thin]
 const backup=streams.map(a=>a.array.slice())
 const select=treeRanges(mesh),f=new T.Frustum(),vp=new T.Matrix4()
 for(let step=0;step<28;step++){
   const x=-68+5*step
   f.setFromProjectionMatrix(vp.makeOrthographic(x-4,x+4,10,-10,-42,42))
   mesh.userData.crown.limit=step%2?n:full
   clip(f)
   const {count}=wood.geometry.drawRange
   if(count===0)empty=true
   if(count>0&&count<original.length)partial=true
   const woodVersion=index.version
   clip(f)
   assert.equal(index.version,woodVersion)
   // The visible triangles must be an ordered subsequence of the source.
   let start=0
   for(let j=0;j<count;j+=3){
     while(start<original.length&&(original[start]!==index.getX(j)||
       original[start+1]!==index.getX(j+1)||original[start+2]!==index.getX(j+2)))start+=3
     assert.ok(start<original.length)
     start+=3
   }
   select(f)
   const version=crown.version
   select(f)
   assert.equal(crown.version,version)
   let j=0
   for(let i=0;i<mesh.userData.crown.limit;i++){
     if(j===mesh.count||crown.getW(j)!==i){
       assert.ok(Math.abs(all[i].p.x-x)>4.12,'Visible attachment dropped')
       continue
     }
     for(const [k,a] of streams.entries()){
       for(let u=0;u<a.itemSize;u++)assert.equal(a.array[j*a.itemSize+u],backup[k][i*a.itemSize+u])
     }
     j++
   }
   assert.equal(j,mesh.count)
 }
 assert.ok(partial&&empty)
 clip(null)
 assert.equal(wood.geometry.drawRange.count,original.length)
 assert.deepEqual(index.array,original)
 mesh.userData.crown.limit=n
 select(null)
 assert.equal(mesh.count,n)
 streams.forEach((a,i)=>assert.deepEqual(a.array,backup[i]))
 console.log('Tree streams, repeated views, wind margins and full restore passed')
}finally{await server.close()}
