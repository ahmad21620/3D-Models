// Run from the repository root with node tests/travel-world.mjs
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {outdoorSpawn,step,outdoorWalkable,villagePosition,spawn}=await vite.ssrLoadModule('/src/obsidian/travel.js')
 const fromVillage=(X,Z)=>[34+(X-3)/.51,18+(Z+10)/.51]
 const free=(X,Z)=>outdoorWalkable(...fromVillage(X,Z))
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,`${a} vs ${b}`)
 const {kit}=await vite.ssrLoadModule('/src/obsidian/model.js')
 const p=outdoorSpawn()
 const {landscape}=await vite.ssrLoadModule('/src/obsidian/scenery.js')
 let limbs=0
 const site={userData:{},add(mesh){
   if(!mesh.isInstancedMesh)return
   limbs+=mesh.count
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),'Non-finite landscape transform')
 }}
 landscape(site,{},kit(site))
 assert.ok(limbs>0,'Missing tree branch geometry')
 p.trees=site.userData.trees
 assert.ok(p.trees.length>0)
 for(let x=42;x<=60;x+=.05)assert.ok(outdoorWalkable(x,22.6,p.trees),`blocked drive x=${x}`)
 assert.ok(!outdoorWalkable(...fromVillage(9.6,-10),p.trees))
 for(const [x,z] of [[63,11],[63,16]])assert.ok(!outdoorWalkable(x,z,p.trees))
 for(let x=58;x<73;x+=.05)assert.ok(outdoorWalkable(x,22.6,p.trees))
 near(p.a,Math.PI/2)
 step(p,-18,0,{})
 assert.equal(p.outside,false)
 near(p.x,40)
 step(p,18,0,{})
 near(p.x,58)
 assert.equal(p.outside,true)
 near(p.y,0)
 near(p.a,Math.PI/2)
 // Follow the open corridor past both staircases, then turn east through the portal.
 const start=spawn(1,undefined,{})
 step(start,30.85,0,{})
 near(start.x,39.4)
 step(start,0,2.95,{})
 near(start.z,22.6)
 step(start,18.6,0,{})
 near(start.x,58)
 assert.equal(start.outside,true)
 step(start,-18.6,0,{})
 step(start,0,-2.95,{})
 step(start,-30.85,0,{})
 near(start.x,8.55)
 near(start.z,19.65)
 for(const z of [20.9,24.3]){
  const wall={...outdoorSpawn(),z}
  step(wall,-20,0,{})
  assert.ok(wall.outside&&wall.x>=42.2)
 }
 for(const [x,z] of [[-54,0],[54,25],[30,38],[-33,34],[-43,28],[37,4],[33,-5],[6,25],[-37,10],[3,-10]])assert.ok(!free(x,z),`blocked ${x},${z}`)
 for(const [x,z] of [[-32.5,31],[-32.5,24],[22,9],[30,9],[-19,-28],[12,-9],[16,-6]])assert.ok(free(x,z),`clear ${x},${z}`)
 const tree={...outdoorSpawn(),trees:[[...villagePosition(61,22.6),.24]]}
 step(tree,8,0,{})
 assert.ok(tree.x>60&&tree.x<61)
 step(tree,0,2,{})
 step(tree,8,0,{})
 assert.ok(tree.x>68)
 const pier={...outdoorSpawn()}
 ;[pier.x,pier.z]=fromVillage(-32.5,24)
 step(pier,0,18,{})
 const [,z]=villagePosition(pier.x,pier.z)
 assert.ok(z>31.8&&z<32)
 assert.ok(pier.y<0)
 for(const cx of [9.7,39.4])for(let i=0;i<6;i++){
  const stairs={i,x:cx-1.1,z:19.2}
  const traverse=dx=>{
   for(const [x,z,n] of [[0,-.05,190],[dx,0,44],[0,.05,190]])for(let k=0;k<n;k++)step(stairs,x,z,{})
  }
  traverse(.05)
  assert.equal(stairs.i,i+1)
  traverse(-.05)
  assert.equal(stairs.i,i)
 }
 console.log('Ground route, two-way portal, wall clearance, outdoor boundaries, garden, pier and obstacles passed.')
}finally{await vite.close()}
