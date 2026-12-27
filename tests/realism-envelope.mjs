// Validate the built shell, live glass, room openings and the six stair
// transitions in both cores. No data migration or browser flag is needed.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {Raycaster,Matrix4,Scene,Vector3,Box3,Shape,ShapeGeometry,Vector2} from 'three'
import {writeFile} from 'node:fs/promises'
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=key=>server.ssrLoadModule('/src/obsidian/'+key+'.js')
 const {facades,glazing,outerWalls,partition,rearPlane,rearLimit,hasWindow,partyWall,entry,receptionScreen,transom}=await load('enclosure')
 const {plans,world,outline,rise}=await load('plans')
 const {village}=await load('model')
 const {curtainWall}=await load('curtainWall')
 const {districtPosition,floorPosition,floorHeight,scale,eyeHeight,metres}=await load('site')
 const {stair,flightGeometry,balusters}=await load('stairs')
 const {step,halfStair,villagePosition}=await load('travel')
 const {cores,stairOpenings}=await load('spatial')
 const {portico}=await load('portico')
 const {kit,slab,joinSlabEdges}=await load('model')
 // Every boundary edge occurs once and every interior edge twice.
 // In particular, the cap must actually include both aligned hole edges.
 for(const level of [1,3,6]){
   const shape=new Shape(outline(level).map(([x,z])=>new Vector2(x,-z)))
   shape.holes.push(...stairOpenings())
   const skin=joinSlabEdges(new ShapeGeometry(shape))
   const body=slab(new Scene(),outline(level),0,.17,'#ffffff',stairOpenings()).geometry
   for(const g of [skin,body]){
     const p=g.attributes.position
     const cap=g.groups[0]?.count??g.index.count
     const edges=new Map()
     const point=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',')
     for(let i=0;i<cap;i+=3)for(let j=0;j<3;j++){
       const a=point(g.index.getX(i+j)),b=point(g.index.getX(i+(j+1)%3))
       const key=[a,b].sort().join('/')
       edges.set(key,(edges.get(key)??0)+1)
     }
     const copies=g===skin?1:2
     assert.equal(cap,14*3*copies)
     assert.equal([...edges.values()].filter(n=>n===1).length,12*copies)
     assert.ok([...edges.values()].every(n=>n===1||n===2))
     if(g===body){
       assert.equal(g.groups[1].start,cap)
       assert.equal(cap+g.groups[1].count,g.index.count)
     }
   }
 }
 const {sill,head}=glazing
 const close=(x,y,n=1e-5)=>assert.ok(Math.abs(x-y)<n,x+' != '+y)
 // The penthouse steps back. A ray through every sample in the exposed
 // footprint must meet the real, load-bearing roof, even with no interior.
 const {setbackRoof}=await load('structure')
 const roof=new Scene(),cap=setbackRoof(roof,kit(roof,true))
 roof.updateMatrixWorld(true)
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
 const inside=(p,x,z)=>p.every(([a,b],j)=>{
   const [u,v]=p[(j+1)%p.length]
   return (u-a)*(z-b)-(v-b)*(x-a)>0
 })
 let samples=0
 for(let x=.127;x<69;x+=.31)for(let z=.133;z<47;z+=.31){
   if(!inside(outline(5),x,z))continue
   ray.ray.origin.set(x,5,z)
   const hit=ray.intersectObject(cap)[0]
   if(inside(outline(6),x,z))assert.ok(!hit,'overlap with penthouse '+[x,z])
   else{
     assert.ok(hit,'roof gap '+[x,z])
     close(hit.point.y,rise[6]-rise[5]+.022)
     samples++
   }
 }
 assert.ok(samples>1000)
 const {stemGeometry}=await load('treeWood')
 const stem=stemGeometry([{points:[new Vector3(),new Vector3(.3,1.8,0),new Vector3(.9,3,.2)],radii:[.23,.17,.08],sides:12}])
 assert.equal(stem.index.count,2*12*6)
 const {position,normal,uv}=stem.attributes
 // Continuous bark and smooth shading across both bends and wrap seams.
 assert.equal(position.count,3*13)
 for(const i of [0,13,26]){
   for(const a of [position,normal]){
     const v=j=>new Vector3().fromBufferAttribute(a,j)
     close(v(i).distanceTo(v(i+12)),0)
   }
   const turns=uv.getX(i+12)-uv.getX(i)
   close(turns,Math.round(turns))
   if(i)assert.ok(uv.getY(i)>uv.getY(i-13))
 }
 console.log(samples,'setback roof samples, no penthouse overlap, continuous branch rings')
 const report={openings:0,roundTrips:0,partyWalls:0,panelPoints:0,diagonal:[],levelCounts:plans.map(rows=>rows.length),cores:[],dimensions:{}}
 const scene=new Scene()
 curtainWall(scene,{horizon:{}},districtPosition,scale,1)
 const glass=scene.getObjectByName('curtain-glass')
 const m=new Matrix4(),positions=new Set()
 let panes=0
 const dims=report.dimensions
 for(let i=0;i<plans.length;i++){
   const structure=[]
   outerWalls({box:(...b)=>structure.push(b)},i)
   if(i>0&&i<6){
     const height=rise[i+1]-rise[i]
     const heads=structure.filter(([c])=>c==='#313439')
     assert.ok(heads.length)
     for(const [,x,y,z,w,h,d] of heads){
       // A broad spandrel top may never coincide with the indoor floor.
       if(d>.22)assert.ok(y+h/2<=height-.025)
     }
   }
   const columns=structure.filter(([c])=>c==='#26292a')
   for(const [color,x,y,z,w,h,d] of columns){
     close(y-h/2,sill);close(y+h/2,head)
     const key=[i,x.toFixed(5),z.toFixed(5)].join('/')
     assert.ok(!positions.has(key),'Double post '+key)
     positions.add(key)
   }
   for(const edge of facades[i]){
     const {spans,length,at}=edge
     close(spans[0].lo,0)
     close(spans.at(-1).hi,length)
     for(const [index,s] of spans.entries()){
       if(index)close(s.lo,spans[index-1].hi)
       assert.ok(s.hi>s.lo)
       if(s.kind==='entry'){
         assert.equal(i,entry.level);assert.equal(edge.edge,entry.edge)
         close(s.hi-s.lo,entry.width)
         continue
       }
       if(s.kind!=='glass')continue
       glass.getMatrixAt(panes++,m)
       for(const dx of [-.5,.5])for(const dy of [-.5,.5]){
         const point=new Vector3(dx,dy,0).applyMatrix4(m)
         const [x,z]=floorPosition(point.x,point.z),target=at(dx<0?s.lo:s.hi)
         close(x,target[0]);close(z,target[1]);close(floorHeight(point.y)-rise[i],dy<0?sill:head)
         report.panelPoints++
       }
       for(let j=0;j<=s.bays;j++){
         const [x,z]=at(s.lo+(s.hi-s.lo)*j/s.bays)
         const posts=columns.filter(([,a,,b])=>Math.hypot(a-x,b-z)<1e-5)
         assert.equal(posts.length,1,'Expected single post at '+[i,x,z])
       }
     }
   }
   for(const q of plans[i]){
     const f=rearPlane(q)
     for(const s of [-1,1]){
       const next=partyWall(q,s)
       if(next){
         assert.equal(partyWall(next,-s),q)
         if(s>0)report.partyWalls++
       }
     }
     if(!hasWindow(q))continue
     const Q=q.w/2
     assert.ok(f,q.key)
     const editor=[],walk=[]
     partition({box:(...b)=>editor.push(b)},q,3.24,true,true)
     partition({box:(...b)=>walk.push(b)},q,3.24,false,true)
     assert.equal(walk.filter(([c])=>c==='#26292a').length,0)
     const bars=editor.filter(([c])=>c==='#26292a')
     assert.equal(bars.length,f.bays+1)
     for(const [j,[,x,,z]] of bars.entries()){
       close(x,-Q+q.w*j/f.bays)
       close(z,f.at(x))
       const [a,b]=world(q,x,z)
       assert.equal(columns.filter(([,u,,v])=>Math.hypot(u-a,v-b)<1e-5).length,1)
     }
     for(const s of [-1,1]){
       const x=Q*s
       close(f.axis.dist(world(q,x,f.at(x))),0)
       // Identify full-height side panels by their wall plane, not paint.
       const panels=walk.filter(([,u,,,w,h])=>Math.sign(u)===s&&Math.abs(Math.abs(u)-w*.5-Q+.134)<1e-5&&h===3.24)
       if(s===1&&receptionScreen(q)){
         assert.equal(panels.length,2)
         const [left,right]=panels
         for(const [,u,,,w,h] of panels){close(u-w*.5,Q-.134);close(h,3.24)}
         close(left[3]-left[6]/2,f.at(Q)-.001)
         close(left[3]+left[6]/2,-transom.half)
         close(right[3]-right[6]/2,transom.half)
         close(right[3]+right[6]/2,q.d/2-.0515)
         continue
       }
       assert.equal(panels.length,1,q.key)
       const [,u,,z,w,h,d]=panels[0]
       close(Math.abs(u)-w*.5,Q-.134)
       close(z+d/2,q.d/2-.0515)
       assert.ok(z-d/2-f.at(x)<.005)
       close(h,3.24)
       assert.ok(rearLimit(q)-f.at(x)<.078)
     }
     if(q.i===6&&q.a>Math.PI)report.diagonal.push({room:q.key,adjustment:[f.left+q.d/2,f.right+q.d/2]})
     report.openings++
   }
   for(const [x,z] of outline(i)){
     const [a,y,b]=districtPosition(x,eyeHeight,z,i)
     const [u,v]=floorPosition(a,b)
     close(u,x);close(v,z);close(floorHeight(y)-rise[i],eyeHeight)
     assert.deepEqual(villagePosition(x,z),[a,b])
     report.roundTrips++
   }
 }
 assert.equal(panes,glass.count)
 report.glass=panes
 report.posts=positions.size
 for(const x of cores){
   for(let i=0;i<6;i++){
     const H=halfStair(i),pieces=[]
     flightGeometry((...b)=>pieces.push(b),H)
     const posts=[]
     balusters((_,x,y,z,w,h,d)=>{if(w===.044)posts.push({x,y,z,h})},H)
     assert.equal(posts.length,26)
     for(const {x,y,z,h} of posts){
       const base=pieces.slice(1).filter(([c,X,,Z,,,d])=>Math.sign(X)===Math.sign(x)&&Math.abs(z-Z)<d/2)
       assert.ok(base.length)
       close(y-h*.5,Math.max(...base.map(([,,Y,,,height])=>Y+height/2)))
     }
     const landing=pieces[0]
     close(landing[2]+landing[5]/2,H)
     close(landing[3]+landing[6]/2,stair.landing)
     const p={i,x:x-1.1,z:19.2,y:0}
     let last=rise[i]+eyeHeight,maxChange=0
     for(const sign of [1,-1]){
       for(const [dx,dz,n] of [[0,-.05,190],[sign*.05,0,44],[0,.05,190]]){
         for(let j=0;j<n;j++){
           step(p,dx,dz,{})
           const h=rise[p.i]+p.y+eyeHeight
           maxChange=Math.max(maxChange,Math.abs(last-h))
           assert.ok((h-last)*sign>=-1e-6,'Reversed height progress')
           if(p.flight&&p.z>=stair.landing&&p.z<stair.front){
             const z=p.z
             const side=Math.sign(p.x-x)
             const tread=pieces.slice(1).filter(([c,X,,Z,,,d])=>Math.sign(X)===side&&Math.abs(z-Z)<=.5*d+1e-6)
             assert.ok(tread.length>0)
             const top=Math.max(...tread.map(([,,y,,,height])=>y+.5*height))
             assert.ok(Math.abs(top-(h-rise[i]-eyeHeight))<H/13+.002)
           }
           last=h
         }
       }
       assert.equal(p.i,sign>0?i+1:i)
     }
     assert.ok(maxChange<.018)
     report.cores.push({x,from:i,to:i+1,maxChange})
   }
 }
 // Read the mesh transforms, including the site's legacy miniature scale.
 const {root}=village(undefined,true)
 const instances=(parent,test)=>{
   const hits=[]
   for(const mesh of parent.children)if(mesh.isInstancedMesh){
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,m)
       const [x,y,z]=m.elements.slice(12,15)
       if(!test(x,y,z,mesh))continue
       hits.push(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(m))
     }
   }
   assert.ok(hits.length)
   return hits
 }
 const rim=instances(root,(x,y,z,mesh)=>mesh.name==='Rolled brass planters'&&Math.abs(x-9.6)<1e-4&&Math.abs(z+10)<1e-4)[0]
 dims.planterRim=floorHeight(rim.max.y)
 const [x,y,z]=root.userData.lamps
 dims.streetLight=metres(Math.max(...instances(root,(a,h,b)=>Math.hypot(a-x,b-z)<.1&&h>2.75).map(bb=>bb.max.y)))
 const curb=instances(root,(a,h,b,mesh)=>mesh.name==='kerb'&&Math.abs(h-.091)<1e-5&&Math.abs(b-11.046)<.0001)[0]
 dims.curbAboveStreet=metres(curb.max.y-.1)
 const entrance=new Scene()
 portico(entrance,kit,42,22.6)
 const pull=instances(entrance.children[0],(x,y,z)=>Math.abs(x-1.795)<1e-5&&Math.abs(z-.492)<1e-5)[0]
 dims.entryPull=[pull.min.y,pull.max.y]
 dims.eye=eyeHeight
 dims.districtEye=scale*eyeHeight
 close(dims.planterRim,(.655-.27)/scale)
 close(dims.curbAboveStreet,.081/.51)
 close(dims.entryPull[0],.92);close(dims.entryPull[1],1.85)
 assert.ok(dims.streetLight>6&&dims.streetLight<7)
 console.log(report.openings,'windows',panes,'panes',report.posts,'posts',report.partyWalls,'party walls',report.cores.length,'stair round trips',dims)
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2))
}finally{await server.close()}
