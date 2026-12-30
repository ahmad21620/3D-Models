// Run against Vite dev. The coordinates stay independent of the current
// items. A new piece obstructing an established view must fail the test.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const poses={
 gallery:[3,25.9,10.48,2.364644993258987,-0.09],
 lounge:[3,9.09,22.75,-2.4471769580270624,-0.175],
 club:[1,27.9,5.1,-0.7853981633974483,-0.175],
 reception:[1,5.25,13,2.3011320948186746,-0.175],
 desk:[3,7.35,2.69,0.46601167079056954,-0.37],
 studio:[3,2,3.8,-1.05,-0.13],
 conference:[3,13.72,5.52,-0.405,-0.135],
 cafe:[1,4.48,1.52,1.69,-0.21],
 bar:[1,4.1,5.24,-0.6463691697629036,-0.12],
 winter:[2,19.1,25.4,-0.956636899502886,-0.175],
 garden:[2,19,27.01,0,-0.13],
 hall:[1,25,9.49,2.601592653589793,-0.09],
 lobby:[1,31.64,15.620000000000001,0.8252990779279568,-0.075],
 couch:[1,31.1,4.4,0.19443523694038486,-0.26],
 board:[5,40.04,5.45,-0.9594434032401871,-0.175],
 work:[3,6.6,4.86,-1.2480116466034996,-0.13],
 exhibit:[2,1.1,4.1,-1.0379136147782762,-0.08],
 library:[2,13.74,5,-0.6985094713922699,-0.175],
 hall2:[3,32.5,9.5,3.993558980763065,-0.175],
 corridor:[3,12.5,7.52,1.4219063791853994,-0.035],
 foyer:[1,26.6,13.3,5.387129922608242,-0.175],
 meeting:[1,6.760376608628997,38.753145562731085,4.139372859012186,-0.175],
 forum:[3,24.759999999999998,24.56,0.9006126446884143,-0.175],
 auditorium:[1,20,22.19,2.6166550983024677,-0.102],
 diagonal:[6,32.026238568325105,26.918880928475982,3.1767841547444746,-0.135],
 entrance:[1,58,22.6,1.5707963267948966,-0.018],
}
const dir=process.argv[2]
assert.ok(dir,'Specify a fresh output directory')
await mkdir(dir,{recursive:false})
const time=Number(process.env.VESPER_TIME??1)
const weather=Number(process.env.VESPER_WEATHER??0)
const viewport={width:Number(process.env.WIDTH??1088),height:Number(process.env.HEIGHT??612)}
const exe=process.env.VESPER_CHROMIUM
const browser=await chromium.launch(exe?{executablePath:exe,args:['--enable-unsafe-swiftshader']}:{channel:'chrome'})
const script=`
 window.detailedModels=()=>!!district.scene.getObjectByName('field-maple-maple-shoot')&&
    !!levelsInUse.get(3)?.world.getObjectByName('task-chair-fabric')
 window.collect=(pose,full)=>{
   window.wholeFloor=full
   const info=renderer.info,previous=info.autoReset
   try{
     info.autoReset=false
     info.reset()
     const state=shotCamera({pose,seconds:0})
     state.totals={triangles:info.render.triangles,calls:info.render.calls}
     const error=renderer.getContext().getError()
     return {state,error,png:renderer.domElement.toDataURL().split(',')[1]}
   }finally{
     window.wholeFloor=false
     info.autoReset=previous
   }
 }`
try{
 const {page,errors,loadMs}=await loadWalk(browser,time,viewport,async page=>{
   page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-1100))})
   await page.route(/\/src\/obsidian\/spatialBatches\.js(?:\?.*)?$/,async route=>{
     const response=await route.fetch(),source=await response.text()
     const body=source.replace(/return function update\([^{]+\{/,s=>s+'if(indoor&&window.wholeFloor)all=true;')
     assert.notEqual(body,source)
     await route.fulfill({response,body})
   })
 },{weather,script})
 console.log('Walk ready in',loadMs,'ms')
 assert.ok(await page.evaluate(()=>window.detailedModels()),'Task chair or maple unavailable, refusing to compare fallback geometry')
 const images=new Map()
 const names=process.argv.length>3?process.argv.slice(3):Object.keys(poses)
 async function capture(name,full){
   const [i,x,z,a,pitch]=poses[name]
   const pose={i,x,z,a,pitch,outside:name==='entrance',y:0}
   const {state,png,error}=await page.evaluate(([p,b])=>window.collect(p,b),[pose,full])
   assert.equal(state.samples,4)
   assert.equal(state.preset,time)
   assert.deepEqual(state.buffer,[viewport.width,viewport.height])
   assert.equal(error,0)
   assert.deepEqual(errors,[])
   const image=Buffer.from(png,'base64')
   if(!full){
     images.set(name,image)
     await writeFile(join(dir,name+'.png'),image)
     await writeFile(join(dir,name+'.json'),JSON.stringify({state,error,errors}))
     console.log(name,state.key,state.totals.triangles,state.totals.calls)
   }else{
     const raw=bytes=>sharp(bytes).removeAlpha().raw().toBuffer()
     const [a,b]=await Promise.all([raw(image),raw(images.get(name))])
     if(!a.equals(b))await writeFile(join(dir,name+'-full.png'),image)
     assert.ok(a.equals(b),name+' changed when indoor compaction was disabled')
     console.log(name,'matched unfiltered indoor batches')
   }
 }
 for(const name of names)await capture(name,false)
 for(const name of ['lounge','gallery','studio','reception','garden','conference']){
   if(images.has(name))await capture(name,true)
 }
}finally{await browser.close()}
