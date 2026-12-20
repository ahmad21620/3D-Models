import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({channel:'msedge',timeout:300000})
const p=await b.newPage({viewport:{width:1280,height:800}})
p.setDefaultTimeout(30000)
const output='evidence/'+process.argv[2]
fs.mkdirSync(output,{recursive:true})
const url='http://127.0.0.1:4173/'
const log={}
try{
 await p.goto(url,{timeout:120000})
 await p.waitForLoadState('networkidle');await p.locator('.pin.active').waitFor()
 const capture=async name=>p.screenshot({path:output+'/'+name+'.png'})
 await capture('initial');await (await import('./record.mjs')).demonstration(p,output)
 const read=()=>p.evaluate(()=>[document.querySelector('.pin.active').offsetLeft,document.querySelector('.rotator').getAttribute('aria-valuenow')])
 const {x,y}=await p.locator('.pin.active').boundingBox()
 log.poses=[await read()]
 await p.mouse.move(x+22,y+22);await p.mouse.down()
 for(const dx of [54,114,80,164]){
 await p.mouse.move(x+22+dx,y+22+dx*.17,{steps:5})
 log.poses.push(await read())
 await capture('drag'+dx)
 }
 await p.mouse.up()
 assert(log.poses[2][0]>log.poses[3][0])
 await p.locator('canvas').first().hover()
 await p.mouse.down()
 await p.mouse.move(650,390,{steps:14});await p.mouse.up()
 await capture('angled')
 await p.locator('[title="Reset camera"]').click()
 await p.waitForTimeout(360)
 await p.locator('[title=Undo]').click()
 assert.deepEqual(await read(),log.poses[0])
 log.sheet=await p.evaluate(async()=>{
 const sheet=document.querySelector('.sheet'),samples=[],time=performance.now()
 document.querySelector('.bag').click()
 let closing=false
 for(;;){
 await new Promise(requestAnimationFrame)
 const t=performance.now()-time
 samples.push([Math.round(t),Math.round(sheet.getBoundingClientRect().left)])
 if(t>360&&!closing){closing=true;history.back()}
 if(t>720)break
 }
 return samples
 })
 assert(log.sheet.some(([,x])=>x>800&&x<1280))
 await p.locator('dialog').waitFor({state:'hidden'})
 await p.locator('header .bag').click()
 await p.keyboard.press('Escape')
 await p.locator('dialog').waitFor({state:'hidden'})
 await p.locator('header .bag').click()
 await p.locator('dialog').waitFor({state:'visible'})
 await p.keyboard.press('Escape')
 await p.locator('dialog').waitFor({state:'hidden'})
 log.focus=await p.evaluate(()=>document.activeElement.className)
 await p.setViewportSize({width:1024,height:740})
 await p.addStyleTag({content:'html{font-size:20px!important}'})
 await capture('enlarged')
 await p.setViewportSize({width:320,height:760})
 await capture('enlarged-small')
 const noGL=await b.newPage()
 await noGL.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null})
 await noGL.goto(url)
 await noGL.locator('.fallback').waitFor()
 await noGL.getByRole('slider',{name:'Brightness',exact:true}).press('Home')
 await noGL.screenshot({path:output+'/fallback.png'})
 log.webglFallback=true
}catch(e){console.error(e);process.exitCode=1}
finally{console.log(log);fs.writeFileSync(output+'/motion.json',JSON.stringify(log));await b.close()}

