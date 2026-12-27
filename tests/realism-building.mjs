// Run against the dev server. Exercise the real Walk spawn and full render
// path for every editable area, independent of the named benchmark cameras.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.argv[2]||'evidence/realism/whole/rooms'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:false,args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(browser,1,{width:960,height:540},null,{script:`
   window.roomSurvey=plans.map((level,i)=>level.map((q,j)=>({
     key:q.key,name:q.name,type:q.type,pose:{...spawn(i,j,studio.book),outside:false,y:0,roof:false}
   })))
   window.checkRelayout=()=>{
     const q=plans[3][0],ref=presets[q.key],lights=structuredClone(ref.lights)
     const items=structuredClone(ref.items)
     function probe(){
       const view=sample(q,items,true,lights)
       const fitted=!!view.userData.fitted
       const shadow=view.children.some(m=>m.material?.map?.isCanvasTexture&&m.material.polygonOffset)
       dispose(view)
       return [fitted,shadow]
     }
     const states=[probe()]
     items[0].x+=.14
     states.push(probe())
     items[0].x=ref.items[0].x
     lights[0].x+=.15
     states.push(probe())
     lights[0].x=ref.lights[0].x
     states.push(probe())
     return states
   }
   window.roomView=pose=>{
     const state=window.shotCamera({pose,seconds:0})
     const room=world.userData.rooms.find(e=>e.q.key===state.key)
     state.fitted=!!(room?.room.userData.fitted||room?.room.userData.furnished)
     state.probe=room?.room.children.some(m=>m.material?.customProgramCacheKey?.().includes('ROOM_CAPTURE'))
     return {state,frame:renderer.domElement.toDataURL().split(',')[1]}
   }
 `})
 const survey=await page.evaluate(()=>window.roomSurvey)
 const data=[]
 for(const [i,level] of survey.entries()){
   const thumbs=[]
   for(const [j,{key,name,type,pose}] of level.entries()){
     const {state,frame}=await page.evaluate(p=>window.roomView(p),pose)
     assert.deepEqual(errors,[])
     assert.deepEqual(state.buffer,[960,540])
     const png=Buffer.from(frame,'base64')
     const thumb=await sharp(png).resize(320).png().toBuffer()
     const stats=await sharp(thumb).stats()
     assert.ok(stats.entropy>2,'Empty frame '+key)
     data.push({key,name,type,pose,state,entropy:stats.entropy})
     await writeFile(out+'/'+key+'.png',png)
     thumbs.push({input:thumb,left:320*(j%4),top:180*Math.floor(j/4)})
   }
   await sharp({create:{width:1280,height:180*Math.ceil(level.length/4),channels:3,background:'#181818'}})
     .composite(thumbs).jpeg({quality:93}).toFile(out+'/level-'+i+'.jpg')
   console.log(i,level.length,'views rendered')
 }
 await writeFile(out+'/coverage.json',JSON.stringify(data,null,2))
 if(process.argv.includes('--fitted')){
   assert.deepEqual(await page.evaluate(()=>window.checkRelayout()),[[true,false],[false,true],[false,true],[true,false]])
   assert.deepEqual(data.filter(r=>!r.state.fitted||r.key!=='1-0'&&!r.state.probe).map(r=>r.key),[])
 }
 console.log(data[0].state.gpu,data.length,'views')
 assert.deepEqual(data.filter(r=>r.key!==r.state.key).map(r=>[r.key,r.state.key]),[])
}finally{await browser.close()}
