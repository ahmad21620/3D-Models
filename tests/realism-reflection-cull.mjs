import {chromium} from 'playwright'
import {loadWalk,shots,approach} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch(process.env.VESPER_CHROMIUM?{executablePath:process.env.VESPER_CHROMIUM}:{channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,async p=>{
   await p.route(/\/src\/obsidian\/landscape\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/if\s*\(capture\s*\|\|/,'if(window.fullWater||capture||')
       .replace(/mirror\.capture\(camera,\s*waterMask\(camera,\s*r,\s*target\),\s*gather\)/,
         'window.water=window.fullWater?3:waterMask(camera,r,target);mirror.capture(camera,window.water,gather)')
     assert.ok(body.includes('window.water=window.fullWater'))
     await r.fulfill({response,body})
   })
 },{script:`
 window.reflectionCheck=p=>{
    const draw=()=>{window.water=0;window.shotCamera({pose:p,seconds:0});return renderer.domElement.toDataURL()}
    window.fullWater=false
    const a=draw(),normal=window.water
    window.fullWater=true
    const b=draw()
    return {normal,full:window.water,same:a===b}
 }`})
 const stats=[]
 for(const pose of [...Object.values(shots),...approach(1).map(({pose:p})=>({...p,outside:p.x>=42,y:p.x<60?0:p.y}))]){
   const row=await page.evaluate(p=>window.reflectionCheck(p),pose)
   stats.push({...row,pose})
 }
 console.log(stats.length,'frames',stats.filter(s=>s.full>s.normal).length,'skips',stats.filter(s=>!s.same).length,'changed')
 await writeFile(out+'/lake-check.json',JSON.stringify(stats,null,2))
 assert.deepEqual(errors,[])
 assert.ok(stats.some(s=>s.full>s.normal)&&stats.every(s=>s.same))
}finally{await b.close()}
