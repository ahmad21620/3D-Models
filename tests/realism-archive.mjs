import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {readFile,writeFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {plans,rise} from '../src/obsidian/plans.js'

const file=resolve(process.argv[2]||'evidence/Obsidian.glb')
const dir=dirname(file)
const modules=resolve('evidence/realism/25/tools/node_modules')
const validator=createRequire(import.meta.url)(resolve(modules,'gltf-validator'))
const data=await readFile(file)
const g=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
const report=await validator.validateBytes(data,{maxIssues:128})
await writeFile(resolve(dir,'validation.json'),JSON.stringify(report,null,2))
const {numErrors,numWarnings,messages}=report.issues
console.log('Khronos',numErrors,'errors',numWarnings,'warnings',messages.slice(0,3))
assert.equal(numErrors,0)
const nodes=role=>g.nodes.filter(n=>n.extras?.role===role)
assert.deepEqual(nodes('floor').map(n=>n.translation?.[1]||0),rise)
assert.deepEqual(nodes('area').map(n=>n.extras.key).sort(),plans.flat().map(q=>q.key).sort())
assert.equal(nodes('stair').length,14)
for(const [role,total] of [['item',1381],['fixture',253]]){
  assert.equal(new Set(nodes(role).map(n=>n.extras.key)).size,total)
  for(const n of nodes(role))assert(n.children?.length,n.name)
}
assert.equal(nodes('windows').reduce((n,o)=>{
  const attrs=o.extensions.EXT_mesh_gpu_instancing.attributes
  for(const id of Object.values(attrs))assert.equal(g.accessors[id].count,o.extras.panes)
  return n+o.extras.panes
},0),117)
assert.equal(g.materials.filter(m=>m.normalTexture&&m.pbrMetallicRoughness.baseColorTexture&&
  m.pbrMetallicRoughness.metallicRoughnessTexture).length,8)
for(const name of ['Cafe film left','Cafe film right','Reception glass','Curtain glass','Drinking glass']){
  assert(g.materials.some(m=>m.name===name&&m.alphaMode==='BLEND'),name)
}
const pane=g.nodes.find(n=>n.name==='Reception glass')
const fixed=g.nodes.find(n=>n.name==='Fixed 1-5')
assert(fixed.children.includes(g.nodes.indexOf(pane)))
assert.equal(g.materials[g.meshes[pane.mesh].primitives[0].material].name,'Reception glass')
for(const {primitives} of g.meshes)for(const p of primitives){
  if(g.materials[p.material].normalTexture)assert('TANGENT' in p.attributes)
}

// Independent WebGL reader, with only the local file and installed Babylon
// scripts available. Test the extension at runtime, including floor visibility.
const browser=await chromium.launch({channel:'chrome'})
const server=createServer((req,res)=>{
  if(req.url==='/Obsidian.glb'){
    res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':data.length})
    createReadStream(file).pipe(res)
  }else if(req.url==='/'){
    res.writeHead(200,{'Content-Type':'text/html'})
    res.end('<link rel="icon" href="data:,"><style>body{margin:0}canvas{width:100%;height:100%}</style><canvas></canvas>')
  }else res.writeHead(404).end()
})
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  page.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])})
  page.on('crash',()=>errors.push('Viewer process crashed'))
  await page.goto('http://127.0.0.1:'+server.address().port+'/')
  for(const name of ['babylonjs/babylon.js','babylonjs-loaders/babylonjs.loaders.min.js'])
    await page.addScriptTag({path:resolve(modules,name)})
  const result=await page.evaluate(async()=>{
    const B=window.BABYLON,V=B.Vector3
    const engine=new B.Engine(document.querySelector('canvas'),true,{preserveDrawingBuffer:true})
    const scene=new B.Scene(engine)
    scene.useRightHandedSystem=true
    scene.clearColor=new B.Color4(.86,.92,1,1)
    const camera=new B.FreeCamera('Observer',new V(4.44,1.62,8.48),scene)
    camera.minZ=.05
    camera.fov=1.19
    camera.setTarget(new V(4,1.26,2))
    const sky=new B.HemisphericLight('Sky',new V(.22,1,-.28),scene)
    sky.groundColor=new B.Color3(.63,.56,.52)
    sky.intensity=1.03
    const lamp=new B.PointLight('Cafe',new V(3.21,2.77,3.8),scene)
    lamp.intensity=3.25
    const asset=await B.SceneLoader.ImportMeshAsync('',location.href,'Obsidian.glb',scene)
    const all=[...new Set([...asset.transformNodes,...asset.meshes])]
    const floors=all.filter(n=>n.name.startsWith('Floor '))
    const windows=asset.meshes.filter(m=>m.material?.name==='Curtain glass')
    const thin=windows.map(m=>m.thinInstanceCount)
    const screens=asset.meshes.filter(m=>m.material?.name==='Reception glass')
    const tests=floors.map(f=>{
      f.setEnabled(false)
      const isolated=asset.meshes.every(m=>m.isEnabled()!==m.isDescendantOf(f))
      f.setEnabled(true)
      return isolated
    })
    for(const f of floors)f.setEnabled(f.name.startsWith('Floor 1 '))
    const seating=asset.meshes.filter(m=>m.name.startsWith('1-0f4 '))
    const result={version:B.Engine.Version,heights:floors.map(f=>f.position.y),
      areas:all.filter(n=>n.name.startsWith('Area ')).length,
      thin,tests,screens:screens.map(m=>m.parent?.name),chair:seating.map(m=>[m.material?.name,m.getTotalIndices()/3])}
    scene.render()
    await scene.whenReadyAsync()
    scene.render()
    return result
  })
  await page.screenshot({path:resolve(dir,'babylon.png')})
  console.log(result)
  await writeFile(resolve(dir,'babylon.json'),JSON.stringify(result,null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual(result.screens,['Fixed 1-5'])
  assert.deepEqual(result.heights,rise)
  assert.equal(result.areas,126)
  assert.equal(result.thin.reduce((sum,n)=>sum+n,0),117)
  assert(result.tests.every(Boolean))
  assert(result.chair.some(([name,n])=>name==='walnut veneer'&&n>500))
  assert(result.chair.some(([name,n])=>name==='brushed steel'&&n>500))
}finally{server.close();await browser.close()}
