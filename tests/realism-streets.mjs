import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {movie} from './realism-film.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,p=>p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))}))
 const poses={"road":{"i":1,"x":72.72549019607843,"z":21.92156862745098,"y":-0.33333333333333337,"outside":true,"a":3.141592653589793,"pitch":-0.47},"curb":{"i":1,"x":73.31372549019608,"z":25.84313725490196,"y":-0.33333333333333337,"outside":true,"a":-2.1,"pitch":-0.85},"edge":{"i":1,"x":73.58823529411765,"z":27.901960784313726,"y":-1.372549019607843,"outside":true,"a":-1.92,"pitch":-0.22},"close":{"i":1,"x":72.58823529411765,"z":23.88235294117647,"y":-0.33333333333333337,"outside":true,"a":-2.82,"pitch":-1.05},"cross":{"i":1,"x":71.90196078431373,"z":43.3921568627451,"y":-0.33333333333333337,"outside":true,"a":3.141592653589793,"pitch":-0.35},"plaza":{"i":1,"x":61.450980392156865,"z":23.88235294117647,"y":0,"outside":true,"a":1.5707963267948966,"pitch":-0.54},"paint":{"i":1,"x":71.8235294117647,"z":18,"y":-0.33333333333333337,"outside":true,"a":2.63,"pitch":-0.92},"path":{"i":1,"x":74.68627450980392,"z":29.764705882352942,"y":-0.17450980392156867,"outside":true,"a":3.141592653589793,"pitch":-0.53},"drain":{"i":1,"x":73.31372549019608,"z":34.33333333333333,"y":-0.33333333333333337,"outside":true,"a":-2.5,"pitch":-0.83}}
 const rows=[]
 async function frame(name,pose,moving,video){
   const {image,state}=await page.evaluate(opts=>{
     const state=window.shotCamera(opts)
     return {state,image:document.querySelector('.walking canvas').toDataURL(opts.jpg?'image/jpeg':'image/png',.97).split(',')[1]}
   },{pose,seconds:0,moving,jpg:!!video})
   assert.equal(state.key,'outside')
   assert.equal(state.samples,4)
   assert.match(state.gpu,/HD Graphics 630/)
   assert.deepEqual(state.buffer,[1366,768])
   const bytes=Buffer.from(image,'base64')
   if(name)await writeFile(dir+'/'+name+(video?'.jpg':'.png'),bytes)
   if(video){rows.push(state);await video.add(bytes)}
   return bytes
 }
 for(const [name,pose] of Object.entries(poses)){
   const a=await frame(name,pose)
   assert.ok(a.equals(await frame(null,pose)),'Unstable '+name)
   console.log(name)
 }
 if(!process.argv.includes('--still')){
   const video=movie(dir+'/walk.webm',12)
   try{
     for(let i=0;i<97;i++){
       const t=i/96,pose={...poses.curb,z:18+(-1.75+10.2*t)/.51,a:-2.88+.374*Math.sin(t*6.28),pitch:-.49-.31*Math.sin(Math.PI*t)**2}
       await frame(i%12===0?'step'+i:null,pose,i>0,video)
     }
   }finally{await video.close()}
   const metres=rows.at(-1).position[2]-rows[0].position[2]
   assert.ok(Math.abs(metres-20)<.001)
   for(const r of rows)assert.ok(Math.abs(r.position[1]-1.62+.17/.51)<.00001)
   console.log(metres,'m, fixed eye and buffer')
 }
 assert.deepEqual(errors,[])
 await writeFile(dir+'/road.json',JSON.stringify({poses,rows},null,2))
}finally{await b.close()}
