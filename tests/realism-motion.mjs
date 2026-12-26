import {loadWalk,shots} from './realism-camera.mjs'
import {movie} from './realism-film.mjs'
import {chromium} from 'playwright'
import {mkdir,writeFile,stat} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1)
 const fps=24,clip=movie(dir+'/walk.webm',fps)
 const camera={...shots.entrance,i:2,x:8.55,z:19.65,outside:false,a:0,pitch:.12}
 const shotsByName={...shots,cafe:{...camera,i:1,x:4.44,z:8.48,a:.016,pitch:-.11},
   screen:{...camera,i:1,x:4.65,z:1.08,a:Math.PI-.28,pitch:-.11}}
 const frames=[]
 async function capture(pose,seconds,moving,still){
   const {image,state}=await page.evaluate(opts=>{
     const state=window.shotCamera(opts)
     return {state,image:document.querySelector('.walking canvas').toDataURL(opts.still?'image/png':'image/jpeg',.98).split(',')[1]}
   },{pose,seconds,moving,still})
   assert.equal(state.samples,4)
   assert.deepEqual(state.buffer,[1366,768])
   const bytes=Buffer.from(image,'base64')
   if(still)await writeFile(dir+'/'+still+'.png',bytes)
   else{await clip.add(bytes);frames.push(state)}
 }
 try{
   for(const [name,pose] of Object.entries(shotsByName))await capture(pose,0,false,name)
   let prev=camera
   for(const [n,x,z,a,pitch] of [[85,8.55,9.6,-.65,.14],[38,10.72,9.6,-2.36,-.24],[85,10.72,19.65,-2.86,-.22]]){
     const next={...camera,x,z,a,pitch}
     for(let i=0;i<n;i++){
       const pose={...camera},t=i/n
       for(const key of ['x','z','a','pitch'])pose[key]=prev[key]+(next[key]-prev[key])*t
       await capture(pose,frames.length/fps,frames.length>0)
     }
     prev=next
   }
   assert.equal(frames.at(-1).i,3)
 }finally{await clip.close()}
 await writeFile(dir+'/poses.json',JSON.stringify({fps,frames}))
 assert.deepEqual(errors,[])
 assert.ok((await stat(dir+'/walk.webm')).size>100000)
 console.log(frames.length,'frames including stairs and landing')
}finally{await b.close()}
