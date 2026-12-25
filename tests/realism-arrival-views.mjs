import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const poses={...shots,...{"approach":{"i":1,"x":50,"z":22.6,"a":1.571,"pitch":0.115,"outside":true,"y":0},"edge":{"i":1,"x":46.21,"z":25.27,"a":0.18,"pitch":0.521,"outside":true,"y":0},"soffit":{"i":1,"x":45.68,"z":22.6,"a":1.57,"pitch":0.63,"outside":true,"y":0},"threshold":{"i":1,"x":44,"z":22.6,"a":1.57,"pitch":-0.87,"outside":true,"y":0},"inside":{"i":1,"x":40.45,"z":22.6,"a":1.14,"pitch":-0.02,"outside":false,"y":0},"waiting":{"i":1,"x":31.5,"z":16.5,"a":1.05,"pitch":-0.05,"outside":false,"y":0},"reverse":{"i":1,"x":18.6,"z":14.5,"a":-1.6,"pitch":-0.05,"outside":false,"y":0}},west:{i:1,x:15.9,z:15.55,a:1.55,pitch:.11,y:0,outside:false}}
const results=[]
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
for(const time of process.argv.includes('--still')?[1]:[1,2]){
 const {page,errors}=await loadWalk(b,time)
 for(const name of ["entrance","planter","approach","edge","soffit","threshold","inside","waiting","reverse","hall","conference","street","west"]){
   const pose=poses[name]
   const {data,state}=await page.evaluate(pose=>{
     const state=window.shotCamera({pose,moving:false,seconds:0})
     return {state,data:document.querySelector('.walking canvas').toDataURL().split(',')[1]}
   },pose)
   await writeFile(dir+'/'+time+'-'+name+'.png',Buffer.from(data,'base64'))
   assert.deepEqual(state.buffer,[1366,768])
   assert.equal(state.samples,4)
   assert.match(state.gpu,/HD Graphics 630/)
   results.push({name,time,state})
   console.log(time,name,state.key)
 }
 assert.deepEqual(errors,[])
 await page.close()
}
await writeFile(dir+'/poses.json',JSON.stringify(results,null,2))
}finally{await b.close()}
