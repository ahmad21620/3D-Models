import assert from 'node:assert/strict'
import {createServer} from 'vite'
const vite=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {step,outdoorWalkable,walkable,halfStair,garageSpawn}=await vite.ssrLoadModule('/src/obsidian/travel.js')
 const {roofWalkable,roofHeight,ramp:r}=await vite.ssrLoadModule('/src/obsidian/access.js')
 const {rise}=await vite.ssrLoadModule('/src/obsidian/plans.js')
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' != '+b)
 const tests=[]
 function move(p,x,z){
   const n=Math.ceil(Math.hypot(p.x-x,p.z-z)/.067)
   for(let j=n;j>0;j--){
     const y=rise[p.i]+(p.y||0)
     step(p,(x-p.x)/j,(z-p.z)/j,{})
     const delta=Math.abs(rise[p.i]+(p.y||0)-y)
     assert.ok(delta<=.034,'Vertical step '+JSON.stringify(p)+' '+delta)
   }
   assert.ok(Math.hypot(p.x-x,p.z-z)<.001,JSON.stringify({p,x,z}))
 }
 for(const cx of [9.7,39.4]){
   const p={i:0,x:cx-1.1,z:19.65}
   const run=(a,b)=>{
     move(p,cx+a*1.1,19.65)
     move(p,cx+a*1.1,9.6)
     move(p,cx+b*1.1,9.6)
     move(p,cx+b*1.1,19.65)
     assert(!p.flight)
   }
   for(let i=0;i<7;i++){
     run(-1,1)
     assert.equal(p.i,Math.min(i+1,6))
     assert.equal(p.roof,i===6)
     near(p.y,i===6?roofHeight:0)
     near(halfStair(i)*2,(rise[i+1]??rise[6]+roofHeight)-rise[i])
   }
   move(p,cx+1.1,21.5)
   move(p,22,21.5)
   move(p,cx+1.1,21.5)
   for(let i=6;i>=0;i--){
     run(1,-1)
     assert.equal(p.i,i)
     assert.equal(p.roof,false)
     near(p.y,0)
   }
   tests.push('Garage to roof and back at '+cx)
 }
 const p=garageSpawn()
 for(let i=0;i<2;i++){
   move(p,43,r.z)
   assert.equal(p.i,0)
   assert(!p.outside)
   move(p,43,19.65)
   move(p,39.4,19.65)
   move(p,43,19.65)
   move(p,43,r.z)
   move(p,69,r.z)
   assert.equal(p.i,1)
   assert(p.outside)
   near(p.y,-1/3)
 }
 for(let x=r.foot+1;x<r.head;x+=.5){
   assert(!outdoorWalkable(x,r.z))
   for(const s of [-1,1])assert(!walkable(0,x,r.z+s*r.half,{}))
 }
 for(const [x,z] of [[.06,5],[21,27.75],[10.4,27.08],[46,5.3],[6.6,25.9],[15.4,23],[55,25]])assert(!roofWalkable(x,z))
 console.log(tests,'Two complete street ramp round trips, side guards and roof furniture passed')
}finally{await vite.close()}
