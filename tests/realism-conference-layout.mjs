// Verify circulation, actual seated sightlines and compatibility with
// explicit and implicit older room saves. Dimensions from the design sheet.
import {createServer} from 'vite'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const api=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=n=>api.ssrLoadModule('/src/obsidian/'+n+'.js')
 const {presets,restoreLayouts,fits,size}=await load('project')
 const {walkable,step,spawn}=await load('travel')
 const {plans,furnishing}=await load('plans')
 const q=plans[3][1],room=presets[q.key],prior=furnishing(q,true)
 assert.deepEqual([q.x,q.z,q.w,q.d,q.a],[15,3,4,6,0])
 assert.deepEqual(prior.map(o=>o.id),room.items.map(o=>o.id))
 const old={book:{},time:2,budget:211000}
 const edited={...old,book:{'3-1':{...room,items:prior.map((o,i)=>i===1?{...o,color:2,x:-.94}:o),
   lights:[...room.lights,{p:5,id:'local-lume',y:.78,support:'3-1f0',x:.3,z:-.2}]}}}
 const original=JSON.stringify(edited)
 const store=restoreLayouts({draft:old,saved:[{scene:edited},{scene:old}],orders:[]})
 assert.deepEqual(store.draft.book[q.key].items,prior)
 assert.deepEqual(store.saved[1].scene.book[q.key].items,prior)
 assert.equal(JSON.stringify(store.saved[0].scene),original)
 assert.equal(store,restoreLayouts(store))
 const seats=room.items.filter(o=>o.t==='chair')
 assert.equal(seats.length,6)
 const screen=room.items.find(o=>o.t==='display')
 const table=room.items.find(o=>o.t==='table')
 assert.equal(table.a,90)
 const views=[]
 for(const seat of seats){
   const side=Math.sign(seat.x),[w,d]=size(seat)
   const end=side<0?-1.745:1.797
   const gap=(end-seat.x)*side-w
   const pulled={...seat,x:seat.x+side*.35}
   assert.ok(gap>=.499&&fits(q,pulled,room))
   assert.ok(fits(q,{...seat,a:(seat.a+90)%360},room))
   assert.ok(fits(q,{...seat,a:(seat.a+270)%360},room))
   assert.ok(Math.abs(seat.x)-w-size(table)[0]>=.059)
   const swivel=Math.atan((seat.z-screen.z-.061)/Math.abs(seat.x))*180/Math.PI
   assert.ok(swivel>0&&swivel<80)
   // Below the primary sightline both the tabletop and backs stay clear.
   // Check centre and corners of a 1436 x 808 active image.
   let minClearance=Infinity
   for(const x of [-.718,0,.718])for(const y of [.946,1.35,1.754]){
     for(let j=0;j<=100;j++){
       const t=j/100,u=seat.x+(x-seat.x)*t,v=seat.z+(screen.z+.061-seat.z)*t,h=1.2+(y-1.2)*t
       if(Math.abs(u)<.575&&Math.abs(v)<1.4)assert.ok(h>.76)
       for(const other of seats)if(other!==seat&&Math.abs(v-other.z)<.295&&Math.abs(u-other.x)<.305){
         minClearance=Math.min(minClearance,h-1.001)
         assert.ok(h>1.001,seat.id+' blocked by '+other.id)
       }
     }
   }
   views.push({id:seat.id,gap,swivel,pullback:.35,clearanceOverOtherBacks:Number.isFinite(minClearance)?minClearance:null})
 }
 const p=spawn(3,1,{})
 assert.ok(walkable(3,p.x,p.z,{}))
 const paths=[]
 function walk(points){
   const [x,z]=points[0]
   const p={i:3,x:q.x+x,z:q.z+z,y:0,a:0,pitch:0}
   let samples=0
   for(const [u,v] of points){
     const x=q.x+u,z=q.z+v
     const n=Math.max(1,Math.ceil(Math.hypot(x-p.x,z-p.z)/.025))
     for(let j=n;j;j--){
       step(p,(x-p.x)/j,(z-p.z)/j,{})
       assert.ok(walkable(3,p.x,p.z,{}))
       samples++
     }
     assert.ok(Math.hypot(p.x-x,p.z-z)<1e-5,JSON.stringify({p,x,z}))
   }
   paths.push({points,samples})
 }
 const stops=[[0,3.54],[0,2.1],[-1.535,2.1],[-1.535,1],[-1.535,0],[-1.535,-1],[-1.535,-1.84],[0,-1.84],[1.535,-1.84],[1.535,-2.52],[1.535,-1],[1.535,0],[1.535,1],[1.535,2.1],[0,2.1],[0,3.54]]
 walk(stops)
 walk([...stops].reverse())
 const report={views,paths,earlier:prior,preset:room.items,chairCount:seats.length,unchangedIDs:true}
 await writeFile(join(out,'layout.json'),JSON.stringify(report,null,2))
 console.log(views,paths.map(p=>p.samples))
}finally{await api.close()}
