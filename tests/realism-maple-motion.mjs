// A slow pass on foot beside the maple, a reverse pass and live motion changes.
// Time-stepped video is for visual review. Use village-gpu.mjs for timings.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {loadWalk,shots} from './realism-camera.mjs'
import {movie} from './realism-film.mjs'
const output=process.argv[2]
await mkdir(output,{recursive:true})
const name=f=>join(output,f)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const issues=[],checks=[]
const watch=page=>{
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
}
try{
 const {page,errors}=await loadWalk(browser,1,undefined,watch,{script:"window.maple=()=>district.scene.getObjectByName('east-verge-03')?.uuid"})
 const uuid=await page.evaluate(()=>window.maple())
 assert.ok(uuid)
 const total=96
 const video=movie(name('pass.webm'),12)
 try{
   for(let i=0;i<=total;i++){
     const x=-1.52,z=-4.5+9*Math.sin(i/total*Math.PI)**2
     const pose={x:34+(24.86-3)/.51+x,z:18+(-3.15+10)/.51+z,i:1,outside:true,y:-.27/.51,
        a:Math.atan2(x+.31,z),pitch:.79-.53*Math.abs(z)/4.5}
     const result=await page.evaluate(({pose,i})=>{
       const state=window.shotCamera({pose,moving:i!==0,seconds:i/12})
       const canvas=document.querySelector('.walking canvas')
       return {state,uuid:window.maple(),data:canvas.toDataURL('image/jpeg',.965).split(',')[1]}
     },{pose,i})
     assert.equal(result.uuid,uuid)
     assert.equal(result.state.samples,4)
     assert.deepEqual(result.state.buffer,[1366,768])
     assert.ok(Math.abs(result.state.position[1]-1.62-pose.y)<.00001)
     assert.match(result.state.gpu,/HD Graphics 630/)
     const frame=Buffer.from(result.data,'base64')
     if(!(i%12))await writeFile(name(i+'.jpg'),frame)
     await video.add(frame)
     checks.push(result.state)
   }
 }finally{await video.close()}
 assert.deepEqual(errors,[])
 await page.close()
 for(const width of [390,320]){
   const {page,errors}=await loadWalk(browser,2,{width,height:width===390?844:690},watch,{script:"window.treeCount=district.scene.getObjectByName('east-verge-03')?.children.length"})
   const {state,count}=await page.evaluate(pose=>({state:window.shotCamera({pose,seconds:0}),count:window.treeCount}),shots.street)
   assert.ok(count>=3)
   assert.deepEqual(state.buffer,[width,width===390?844:690])
   await page.screenshot({path:name('street-'+width+'.png')})
   assert.deepEqual(errors,[])
   await page.close()
 }
 const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'})
 watch(p)
 await p.route(/\/src\/obsidian\/(Atlas|Walk)\.jsx(?:\?.*)?$/,async route=>{
   const response=await route.fetch(),code=await response.text()
   const map=route.request().url().includes('Atlas.jsx')
   const anchor=map?'scene.add(root);':'const ro = new ResizeObserver(resize);'
   assert.ok(code.includes(anchor))
   const hook=map?'window.elapsed=()=>env.time.value;':'window.elapsed=()=>elapsed;window.walkReady=true;'
   await route.fulfill({response,body:code.replace(anchor,anchor+hook)})
 })
 const clock=()=>p.evaluate(()=>window.elapsed())
 async function frozen(){
   await p.waitForTimeout(260)
   const start=await clock()
   await p.waitForTimeout(500)
   assert.equal(start,await clock())
   return start
 }
 const go=(name)=>p.getByRole('button',{name,exact:true}).click()
 await p.goto((process.env.VESPER_URL||'http://127.0.0.1:4174/')+'?view=village',{waitUntil:'networkidle',timeout:90000})
 await p.waitForFunction(()=>window.elapsed?.()>.06)
 await p.emulateMedia({reducedMotion:'reduce'})
 const start=await frozen()
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.waitForFunction(a=>window.elapsed()>a,start)
 await go('Pause animation')
 const pause=await frozen()
 await go('Resume animation')
 await p.waitForFunction(a=>window.elapsed()>a,pause)
 await go('Pause animation')
 await go('Walk village')
 await p.waitForFunction(()=>window.walkReady)
 assert.equal(await frozen(),0)
 await p.goto((process.env.VESPER_URL||'http://127.0.0.1:4174/')+'?view=walk&outside=1',{waitUntil:'networkidle',timeout:90000})
 await p.waitForFunction(()=>window.walkReady&&window.elapsed()>.06)
 await p.emulateMedia({reducedMotion:'reduce'})
 const walkPause=await frozen()
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.waitForFunction(a=>window.elapsed()>a,walkPause)
 assert.deepEqual(issues,[])
 await writeFile(name('motion.json'),JSON.stringify({start,pause,walkPause,checks,issues},null,2))
 console.log('Both directions, 97 4x MSAA frames, two phone widths, live reduced motion and map pause to Walk passed')
}finally{await browser.close()}
