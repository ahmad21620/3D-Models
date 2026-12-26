// Compare the whole garage preview to the view through the retaining
// walls, including left and right lane edges and the storey handoff.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{
   transform(src){
     const result=src.replace(/function rampRooms\([^)]*\)\s*\{/,'$& if(window.allParking)return;')
     assert.ok(src!==result)
     return result
   },
   script:`
    window.lane=({x,z,a,pitch})=>{
      const outside=x>=ramp.head
      const y=outside?(x>=69?-1/3:0):ramp.drop*(x-ramp.foot)/(ramp.head-ramp.foot)
      Object.assign(pos,{x,z,a,pitch,y,i:outside?1:0,roof:false,outside,flight:null})
      function capture(all){
        window.allParking=all
        renderer.info.autoReset=false
        renderer.info.reset()
        render()
        return {png:renderer.domElement.toDataURL(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
      }
      capture(true)
      const ref=capture(true),test=capture(false)
      return {delta:ref.triangles-test.triangles,saved:ref.calls-test.calls,same:ref.png===test.png,
        png:ref.png===test.png?null:test.png,original:ref.png===test.png?null:ref.png}
    }`
 })
 const stats=[]
 for(const x of [70,66,64.81,64.79,61,57,51,48,47.8]){
   for(const dz of [0,-1.4,1.4]){
     for(const [a,pitch] of [[1.57,-.18],[1.98,-.32],[1.04,-.35],[-1.59,.23]]){
       const pose={x,z:8.83+dz,a,pitch}
       const {png,original,...info}=await page.evaluate(p=>window.lane(p),pose)
       if(!info.same){
         const prefix=out+'/'+stats.length
         await writeFile(prefix+'.png',Buffer.from(png.split(',')[1],'base64'))
         await writeFile(prefix+'-ref.png',Buffer.from(original.split(',')[1],'base64'))
       }
       stats.push({...pose,...info})
     }
   }
 }
 await writeFile(out+'/stats.json',JSON.stringify(stats,null,2))
 console.log(stats.length,'views',stats.filter(s=>!s.same).length,'different',Math.max(...stats.map(s=>s.delta)),'triangles saved')
 assert.deepEqual(errors,[])
 assert.ok(stats.some(s=>s.delta>0))
 assert.ok(stats.every(s=>s.same))
}finally{await b.close()}
