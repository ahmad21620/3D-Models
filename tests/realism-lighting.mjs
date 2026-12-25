// Diagnostic for the exterior only. The built-in Day and Sunset exterior sun
// directions currently agree. Change only the directional light before its
// cached shadow is built, in a Playwright response, never in the app.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {shots,loadWalk} from './realism-camera.mjs'

const root=process.argv[2]
const baseline=JSON.parse(fs.readFileSync(root+'/capture.json','utf8'))
assert.ok(baseline.passed)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const poses=['street','planter','entrance','pier','pool']
 const runs=[]
 for(const light of [{name:'neutral',degrees:50},{name:'grazing',degrees:7}]){
   const y=Math.hypot(37,74)*Math.tan(light.degrees*Math.PI/180)
   const result={...light,position:[-37,y,-74],pairs:[]}
   for(let pass=1;pass<=2;pass++){
     const {page,errors}=await loadWalk(browser,1,undefined,async page=>{
       await page.route(/\/src\/obsidian\/landscape\.js(?:\?.*)?$/,async route=>{
         const response=await route.fetch()
         const source=await response.text()
         const body=source.replace(/sun\.position\.set\(-37,\s*34,\s*-74\)/,'sun.position.set(-37,'+y+',-74)')
            .replace(/sun\.color\.copy\(warm\)\.lerp\(cool,\s*c\)/,'sun.color.set(0xffffff)')
         assert.notEqual(source,body)
         await route.fulfill({response,body})
       })
     })
     for(const name of poses){
       const {state,image}=await page.evaluate(pose=>{
         const state=window.shotCamera({pose,seconds:0})
         return {state,image:document.querySelector('.walking canvas').toDataURL().split(',')[1]}
       },shots[name])
       assert.ok(state.gpu.includes(process.env.VESPER_GPU||'HD Graphics 630'))
       assert.ok(Math.abs(state.sun[1]-y)<1e-6)
       assert.equal(state.sunColor,0xffffff)
       const png=Buffer.from(image,'base64')
       const dest=root+'/'+light.name+'-'+pass
       fs.mkdirSync(dest,{recursive:true})
       fs.writeFileSync(dest+'/'+name+'.png',png)
       if(pass===2){
         assert.ok(png.equals(fs.readFileSync(root+'/'+light.name+'-1/'+name+'.png')))
         if(light.name==='grazing')assert.ok(!png.equals(fs.readFileSync(root+'/neutral-1/'+name+'.png')))
         result.pairs.push({name,state})
       }
     }
     assert.deepEqual(errors,[])
     await page.close()
   }
   console.log(light.name,light.degrees,result.pairs.length,'identical pairs')
   runs.push(result)
 }
 fs.writeFileSync(root+'/lighting.json',JSON.stringify(runs,null,2))
}finally{await browser.close()}
