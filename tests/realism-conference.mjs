// Compare normal Walk views with eye-height and service inspections.
// Only the seated and sub-table views bypass the collision guard.
import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {movie} from './realism-film.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const out=process.argv[2]
const fast=process.argv.includes('--still')
await mkdir(out,{recursive:true})
const name=f=>join(out,f)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const view=(x,z,a,pitch,y=1.62,detail=false)=>({x:15+x,z:3+z,a,pitch,i:3,outside:false,y:y-1.62,detail})
const poses={
 entrance:view(0,2.88,0,-.165),
 door:shots.conference,
 window:view(1.34,-2.14,2.61,-.19),
 glazing:view(-1.48,-1.69,-.55,.07),
 tabletop:view(1.546,.31,1.22,-.63),
 papers:view(-1.542,1.57,-.61,-.7),
 under:view(-.45,.12,-Math.PI/2,.27,.39,true),
 caster:view(-1.52,1.44,-.91,-.165,.245,true),
 screen:view(1.29,-1.73,1.05,-.095),
 tray:view(.11,-1.55,Math.PI,.17,.355,true)
}
for(const x of [-.94,.94])for(const z of [-1,0,1]){
 const seat=(x<0?'left':'right')+(z+2)
 poses[seat]=view(x,z,Math.atan2(x,2.55+z),-.09,1.239,true)
}
function inject(){
 window.service=pose=>{
   Object.assign(pos,pose,{flight:null})
   elapsed=0
   render()
   return {key:atRoom(pos.i,pos.x,pos.z)?.key,position:camera.position.toArray(),
     samples:renderer.getContext().getParameter(renderer.getContext().SAMPLES),
     buffer:[renderer.domElement.width,renderer.domElement.height]}
 }
 window.assets=()=>{
   const r=world.userData.rooms.find(r=>r.q.key==='3-1')
   const seats=r.contents.filter(m=>m.userData.model==='task-chair')
   return {slots:seats.map(m=>m.material.name),chairs:seats.map(m=>m.userData.ids),draws:r.contents.length}
 }
}
const report=[]
try{
 for(const time of fast?[1]:[1,2]){
   const {page,errors}=await loadWalk(browser,time,undefined,undefined,{script:';('+inject.toString()+')();'})
   async function render(pose,moving=false,format='image/png'){
     const {state,image}=await page.evaluate(opts=>{
       const state=opts.pose.detail?window.service(opts.pose):window.shotCamera(opts)
       return {state,image:document.querySelector('.walking canvas').toDataURL(opts.format,.965).split(',')[1]}
     },{pose,seconds:0,moving,format})
     assert.deepEqual(state.buffer,[1366,768])
     assert.equal(state.samples,4)
     if(!pose.detail)assert.match(state.gpu,/HD Graphics 630/)
     assert.equal(state.key,'3-1')
     return Buffer.from(image,'base64')
   }
   for(const [label,pose] of Object.entries(poses)){
     const image=await render(pose)
     await writeFile(name(time+'-'+label+'.png'),image)
     assert.ok(image.equals(await render(pose)),label+' changed on repeat')
   }
   const assets=await page.evaluate(()=>window.assets())
   assert.equal(assets.chairs.length,4)
   for(const ids of assets.chairs)assert.equal(new Set(ids).size,6)
   if(!fast&&time===1){
     const points=[[0,2.88,0],[0,2.05,0],[-1.535,1.91,-.57],[-1.535,0,-1.4],[-1.535,-1.75,-1.92],
        [-.86,-1.85,-2.63],[.21,-1.85,-3.22],[1.535,-1.85,-3.76],[1.535,.12,-4.72],[1.535,1.91,-5.43],[0,2.05,-6.28],[0,2.88,-6.28]]
     const clip=movie(name('orbit.webm'),12)
     try{
       for(let i=0;i<points.length-1;i++){
         const [x,z,a]=points[i], [u,v,b]=points[i+1]
         const frames=Math.ceil(Math.max(8,Math.hypot(u-x,v-z)*7))
         if(!i)await render(view(x,z,a,-.24))
         for(let j=1;j<=frames;j++){
           const t=j/frames,p=view(x+(u-x)*t,z+(v-z)*t,a+(b-a)*t,-.24)
           await clip.add(await render(p,true,'image/jpeg'))
         }
       }
     }finally{await clip.close()}
   }
   assert.deepEqual(errors,[])
   report.push({time,poses,assets,errors})
   console.log(time,assets.slots,assets.draws,Object.keys(poses).length,'matched')
   await page.close()
 }
 await writeFile(name('cameras.json'),JSON.stringify(report,null,2))
}finally{await browser.close()}
