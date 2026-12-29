import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2],layout=JSON.parse(await readFile('evidence/realism/10/layout.json'))
await mkdir(out,{recursive:true})
const poses={...{"streetbed":{"i":1,"outside":true,"x":73.94117647058823,"z":26.549019607843135,"a":-2.6142676429446836,"pitch":-0.28,"y":-0.34549019607843157},"base":{"i":1,"outside":true,"x":75.80392156862746,"z":30.019607843137255,"a":-2.5535900500422253,"pitch":-0.81,"y":-0.5294117647058825},"low":{"i":1,"outside":true,"x":75.33333333333333,"z":28.627450980392155,"a":-2.499646753496002,"pitch":-0.065,"y":-1.85921568627451},"along":{"i":1,"outside":true,"x":75.88235294117646,"z":25.45098039215686,"a":-3.080131697707027,"pitch":-0.25,"y":-0.5294117647058825},"edge":{"i":1,"outside":true,"x":73.90196078431373,"z":29.490196078431374,"a":-1.8224862985530836,"pitch":-0.23,"y":-1.4043137254901963},"forest":{"i":1,"outside":true,"x":60.11764705882353,"z":81.88235294117646,"a":2.8375917142496485,"pitch":-0.31,"y":-0.5294117647058825},"meadow":{"i":1,"outside":true,"x":42.82352941176471,"z":-12.392156862745097,"a":0.4311387407187823,"pitch":-0.45,"y":-0.5294117647058825},"path":{"i":1,"outside":true,"x":30.07843137254902,"z":63.68627450980392,"a":3.141592653589793,"pitch":-0.52,"y":-0.5294117647058825},"glance":{"i":3,"x":5.5,"z":0.51,"outside":false,"y":0,"a":0.35,"pitch":-0.58}},high:{i:5,x:59.50795,z:18.45137,y:0,a:-2.165,pitch:-.66,outside:false},street:shots.street,conference:shots.conference,cafe:{"i":1,"x":4,"z":5.5,"outside":false,"y":0,"a":0,"pitch":-0.13},planter:shots.planter}
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const results=[]
 for(const time of process.argv.includes('--still')?[1]:[1,2]){
   const {page,errors}=await loadWalk(b,time,undefined,async p=>{
     // Always recompute for this test, even when reusing an identical
     // camera for the uncropped reference and a subsequent static check.
     await p.route(/\/src\/obsidian\/landscape\.js(?:\?.*)?$/,async route=>{
       const response=await route.fetch(),src=await response.text()
       const body=src.replace('if(capture||wasCropped','if(beds.length||capture||wasCropped')
         .replace('if(bed.visible)bed.userData.selectPlants(frustum)',
           'if(window.fullField)bed.visible=true; if(bed.visible)bed.userData.selectPlants(window.fullField?null:frustum)')
       assert.ok(body.includes('window.fullField')&&body.includes('if(beds.length||capture'))
       await route.fulfill({response,body})
     })
     p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(-800))})
   },{script:`
   window.testField=({pose,seconds=0,moving=false})=>{
     const status=window.shotCamera({pose,seconds,moving})
     const stats=[0,0,0,0,0]
     const shapes=[],batches=[]
     district.scene.traverse(m=>{
       if(m.name!=='sward')return
       stats[m.userData.kind]+=m.geometry.attributes.record.count
       shapes.push(m.geometry.uuid)
       batches.push(m)
     })
     const buffers=new Set()
     for(const m of batches){
       const g=m.geometry
       for(const a of [g.index,...Object.values(g.attributes)])buffers.add(a.data||a)
       if(g.instanceCount>g.attributes.record.count)throw Error('Invalid plant count')
     }
     const png=renderer.domElement.toDataURL()
     const old=batches.map(m=>m.visible)
     const drawn=batches.reduce((n,m)=>n+(m.visible?m.geometry.instanceCount:0),0)
     window.fullField=true
     for(const m of batches)m.frustumCulled=false
     window.shotCamera({pose,seconds,moving})
     if(!batches.every(m=>m.visible&&m.geometry.instanceCount===m.geometry.attributes.record.count))throw Error('Incomplete uncull')
     if(png!==renderer.domElement.toDataURL())throw Error('Different pixels with culling disabled at '+JSON.stringify(pose))
     window.fullField=false
     batches.forEach((m,i)=>{m.visible=old[i];m.frustumCulled=true})
     return {status,stats,drawn,buffers:buffers.size,trees:district.trees,shapes,png:png.split(',')[1]}
   }`})
   let shapes,storage
   const submitted={}
   const frame=async (name,pose,seconds,moving)=>{
     const {status,png,stats,drawn,buffers,trees,shapes:ids}=await page.evaluate(opts=>window.testField(opts),{pose,seconds,moving})
     assert.equal(buffers,ids.length+20)
     storage=buffers
     if(name)submitted[name]=drawn
     assert.deepEqual(stats,layout.counts)
     assert.deepEqual(trees,layout.trees)
     assert.match(status.gpu,/HD Graphics 630/)
     assert.equal(status.samples,4)
     assert.deepEqual(status.buffer,[1366,768])
     if(shapes)assert.deepEqual(ids,shapes)
     else shapes=ids
     const bytes=Buffer.from(png,'base64')
     if(name)await writeFile(out+'/'+time+'-'+name+'.png',bytes)
     return bytes
   }
   for(const [name,pose] of Object.entries(poses)){
     const first=await frame(name,pose,0)
     if(['low','streetbed','glance','path','forest'].includes(name)){
       const again=await frame(null,pose,0)
       assert.ok(first.equals(again),'Static change at '+name)
     }
     console.log(time,name)
   }
   const a=await frame('still',poses.low,0),bent=await frame('bent',poses.low,1.67)
   assert.ok(!a.equals(bent))
   const left=await sharp(a).raw().toBuffer(),right=await sharp(bent).raw().toBuffer()
   let changed=0
   for(let j=0;j<left.length;j+=4)changed+=Math.abs(left[j]-right[j])>5
   assert.ok(submitted.low<layout.counts.reduce((a,b)=>a+b))
   results.push({time,submitted,buffers:storage,counts:layout.counts,batches:shapes.length,changed})
   assert.deepEqual(errors,[])
   await page.close()
 }
 await writeFile(out+'/review.json',JSON.stringify(results,null,2))
 console.log(results)
}finally{await b.close()}
