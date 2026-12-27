// Run from the repository root. The cache may only follow an unchanged
// preset. A lamp edit must still be able to relight the floor.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import sharp from 'sharp'

const vite=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>vite.ssrLoadModule('/src/obsidian/'+name+'.js')
 const {presets,fits,all}=await load('project')
 const {spawn,walkable}=await load('travel')
 const {asBuilt}=await load('cafeLighting')
 const q=all.find(q=>q.key==='1-0'),data=presets[q.key],{items}=data
 assert.ok(items.every(o=>fits(q,o,data)))
 assert.equal(items.filter(o=>o.role==='bistro'&&o.t==='chair').length,12)
 assert.equal(items.filter(o=>o.role==='bistro'&&o.t==='round').length,4)
 assert.ok(asBuilt(structuredClone(items)))
 const custom=structuredClone(data)
 custom.lights[0].b=13
 assert.ok(asBuilt(custom.items))
 for(const change of [{x:2},{a:93},{color:4},{role:'work'}]){
   const edited=structuredClone(items)
   Object.assign(edited[4],change)
   assert.ok(!asBuilt(edited))
 }
 assert.ok(!asBuilt(items.slice(1)))
 assert.ok(!asBuilt([...items,items[0]]))
 const start=spawn(1,0,{})
 assert.ok(walkable(1,start.x,start.z,{}))
 const route=[[start.x,start.z],[4.48,start.z],[4.48,1.52],[4.48,4.12],[4.08,5.1],[4.08,8.35]]
 for(let j=1;j<route.length;j++){
   const [x,z]=route[j-1],[u,v]=route[j]
   for(let i=0;i<=150;i++)assert.ok(walkable(1,x+(u-x)*i/150,z+(v-z)*i/150,{}),'cafe aisle segment '+j)
 }
 const {data:map,info}=await sharp('public/finishes/cafe-light.png').raw().toBuffer({resolveWithObject:true})
 assert.deepEqual([info.width,info.height,info.channels],[1024,768,4])
 const visibility=(x,z)=>map[4*(Math.floor((x+4)*128)+1024*Math.floor((z+3)*128))+3]
 for(const table of items.filter(o=>o.t==='round'))assert.ok(visibility(table.x,table.z)<85)
 assert.ok(visibility(.46,.51)>185)
 for(const name of ['oak','walnut','marble']){
   const map=sharp('public/finishes/cafe-'+name+'.jpg')
   const m=await map.metadata()
   assert.deepEqual([m.width,m.height],[1024,1024])
   assert.ok((await map.stats()).channels[0].stdev>4)
 }
 for(const name of ['cafe-glass','cafe-interior']){
   const m=await sharp('public/finishes/reflections/'+name+'.webp').metadata()
   assert.deepEqual([m.width,m.height],[1024,512])
 }
 console.log('Cafe layout, aisle, edit fallback, floor contacts, finish and reflection maps passed')
}finally{await vite.close()}
