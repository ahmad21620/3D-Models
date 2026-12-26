import {loadWalk} from './realism-camera.mjs'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,async p=>{
   await p.route(/\/src\/obsidian\/spatialBatches\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/function update\([^)]*\)\s*\{/,'$& if(globalThis.unrestricted)all=true;')
       .replace(/function aperture\([^)]*\)\s*\{/,'$& if(globalThis.unrestricted)return restore;')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
   await p.route(/\/src\/obsidian\/slabVisibility\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/function behindSlab\([^)]*\)\s*\{/,'$& if(globalThis.unrestricted)return false;')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
   await p.route(/\/src\/obsidian\/visibleRooms\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/function throughFlight\([^)]*\)\s*\{/,'$& if(globalThis.unrestricted)return true;')
       .replace(/const clip\s*=/,'const clip = !globalThis.unrestricted && ')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
 },{
 transform:src=>{
   const body=src.replace(/const hiddenExit\s*=/,'const hiddenExit = !window.unrestricted &&')
     .replace(/if\s*\(shaft\s*&&\s*pos.z\s*<\s*17.6\s*&&\s*!renderer/,'if(!window.unrestricted && shaft && pos.z < 17.6 && !renderer')
   assert.ok(body.includes('!window.unrestricted && shaft'))
   return body
 },
 script:`
 window.stepView=({base,cx,z,side,a,pitch})=>{
   Object.assign(pos,{x:cx+side,z,a,pitch,outside:false,i:base,flight:{cx,base},y:0})
   step(pos,0,0,studio.book)
   elapsed=0
   function draw(test){
     window.unrestricted=test
     world.getObjectByName('solid-wall-depth').visible=!test
     renderer.info.autoReset=false
     renderer.info.reset()
     render()
     return {png:renderer.domElement.toDataURL(),triangles:renderer.info.render.triangles,rooms:world.userData.rooms.filter(r=>r.group.visible).length}
   }
   render()
   const ref=draw(true),check=draw(false)
   return {original:ref.triangles,rendered:check.triangles,full:ref.rooms,visible:check.rooms,same:ref.png===check.png,refPng:ref.png===check.png?null:ref.png.split(',')[1],png:check.png.split(',')[1]}
 }`})
 const stats=[]
 for(const base of [0,1,2,3,4,5,6])for(const cx of [9.7,39.4])for(const side of [-1.12,1.12])for(const [z,a,pitch] of [[17.1,0,0],[13,.17,-.37],[10.9,-.15,.54],[10.4,1.57,0],[12,3,.1],[17.7,3.14,-.5],[10.75,-8.93,-.31],[11.3,-9.04,-.31],[14.5,3.06,-.3],[15.4,2.52,.42]]){
   const pose={base,cx,side,z,a,pitch}
   if(process.argv.includes('--focus')&&!(base===2&&cx===9.7||base===0&&cx===9.7||base===1&&cx===39.4))continue
   const {png,refPng,...row}=await page.evaluate(p=>window.stepView(p),pose)
   await writeFile(out+'/'+stats.length+'.png',Buffer.from(png,'base64'))
   if(refPng)await writeFile(out+'/'+stats.length+'-ref.png',Buffer.from(refPng,'base64'))
   stats.push({...pose,...row})
 }
 await writeFile(out+'/stats.json',JSON.stringify(stats,null,2))
 console.log(stats.length,'views',stats.filter(s=>!s.same).length,'different',stats.filter(s=>s.full>s.visible).length,'culled')
 assert.deepEqual(errors,[])
 assert.ok(stats.every(s=>s.same))
 assert.ok(stats.some(s=>s.full>s.visible))
}finally{await b.close()}
