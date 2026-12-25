import {loadWalk} from './realism-camera.mjs'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{
 transform:src=>src.replace('const hiddenExit =','const hiddenExit = !window.unrestricted &&'),
 script:`
 window.stepView=({cx,z,side,a,pitch})=>{
   const base=2
   Object.assign(pos,{x:cx+side,z,a,pitch,outside:false,i:base,flight:{cx,base},y:0})
   step(pos,0,0,studio.book)
   elapsed=0
   function draw(test){
     window.unrestricted=test
     render()
     return {png:renderer.domElement.toDataURL(),rooms:world.userData.rooms.filter(r=>r.group.visible).length}
   }
   render()
   const ref=draw(true),check=draw(false)
   return {full:ref.rooms,visible:check.rooms,same:ref.png===check.png,png:check.png.split(',')[1]}
 }`})
 const stats=[]
 for(const cx of [9.7,39.4])for(const side of [-1.12,1.12])for(const [z,a,pitch] of [[17.1,0,0],[13,.17,-.37],[10.9,-.15,.54],[10.4,1.57,0],[12,3,.1],[17.7,3.14,-.5]]){
   const pose={cx,side,z,a,pitch}
   const {png,...row}=await page.evaluate(p=>window.stepView(p),pose)
   await writeFile(out+'/'+stats.length+'.png',Buffer.from(png,'base64'))
   stats.push({...pose,...row})
 }
 await writeFile(out+'/stats.json',JSON.stringify(stats,null,2))
 console.log(stats.filter(s=>!s.same),stats.filter(s=>s.full>s.visible).length,'culled')
 assert.deepEqual(errors,[])
 assert.ok(stats.every(s=>s.same))
 assert.ok(stats.some(s=>s.full>s.visible))
}finally{await b.close()}
