import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {movie} from './realism-film.mjs'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const layout=JSON.parse(await readFile('evidence/realism/10/layout.json'))
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{script:`
 window.vergeMotion=options=>{
   const state=window.shotCamera(options)
   const ids=[]
   let n=0
   district.scene.traverse(m=>{if(m.name==='sward'){
     ids.push(m.uuid)
     if(m.geometry.instanceCount>m.geometry.attributes.record.count)throw Error('Invalid plant count')
     n+=m.geometry.attributes.record.count
   }})
   return {state,ids,n,jpg:renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]}
 }`})
 const video=movie(dir+'/walk.webm',12)
 const rows=[]
 let ids
 try{
   for(let j=0;j<=96;j++){
     const t=j/96,X=24.27+.11*Math.cos(4*Math.PI*t),Z=-6.33+6.48*t
     const pose={i:1,outside:true,x:34+(X-3)/.51,z:18+(Z+10)/.51,y:-.27/.51,
       a:-2.7+.38*Math.sin(t*2*Math.PI),pitch:-.32-.55*Math.sin(t*Math.PI)**2}
     const opts={pose,seconds:j/12,moving:j>0}
     const result=await page.evaluate(opts=>window.vergeMotion(opts),opts)
     if(!ids)ids=result.ids
     assert.deepEqual(result.ids,ids)
     assert.equal(result.n,layout.counts.reduce((a,b)=>a+b,0))
     assert.deepEqual(result.state.buffer,[1366,768])
     assert.equal(result.state.samples,4)
     assert.match(result.state.gpu,/HD Graphics 630/)
     assert.equal(result.state.key,'outside')
     const frame=Buffer.from(result.jpg,'base64')
     if(j%12===0)await writeFile(dir+'/'+j+'.jpg',frame)
     await video.add(frame)
     rows.push(result.state)
   }
 }finally{await video.close()}
 assert.deepEqual(errors,[])
 await writeFile(dir+'/motion.json',JSON.stringify(rows,null,2))
 console.log(rows.length,'moving frames retained all',ids.length,'batches')
}finally{await b.close()}
