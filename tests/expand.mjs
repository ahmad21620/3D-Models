import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'

const dest='evidence/expand'
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'msedge',timeout:120000})
const page=await browser.newPage({hasTouch:true,viewport:{width:1440,height:900}})
const errors=[],checks=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const btn=name=>page.getByRole('button',{name,exact:true})
const camera=page.getByRole('slider',{name:'Orbit room'})
const angle=()=>camera.getAttribute('aria-valuetext')
const settle=()=>page.waitForTimeout(330)
const snap=async name=>{await settle();return page.screenshot({path:dest+'/'+name+'.png'})}
const state=()=>page.evaluate(()=>localStorage.getItem('vesper.local.1'))
async function inspect(name){
 const shot=await snap(name)
 const {width,height}=page.viewportSize()
 const info=await page.evaluate(()=>{
  const rect=s=>document.querySelector(s).getBoundingClientRect()
  const canvas=document.querySelector('.workspace canvas')
  const box=canvas.getBoundingClientRect()
  const selectors=['[title="Exit expanded view"]','[title="Reset camera"]','.rotator','.roomLabel','.time button:last-child']
  const problems=selectors.filter(s=>{
   const r=rect(s),el=document.querySelector(s)
   return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  })
  return {height:rect('.workspace').height,box:box.toJSON(),pixels:[canvas.width,canvas.height],problems,overflow:document.documentElement.scrollHeight-innerHeight}
 })
 assert.equal(info.height,height)
 assert.equal(info.overflow,0)
 assert.deepEqual(info.problems,[],name+' controls')
 const r=info.box
 assert(r.width>Math.min(width,height)*.58&&r.height>height*.55,name+' canvas size')
 assert(Math.abs(info.pixels[0]/info.pixels[1]-r.width/r.height)<.02,name+' canvas proportions')
 // Measure rendered pixels, so a blank canvas with floating pins fails too.
 const size=Math.floor(Math.min(r.width,r.height)*.48)
 const pixels=await sharp(shot).extract({left:Math.floor(r.x+(r.width-size)/2),top:Math.floor(r.y+(r.height-size)/2),width:size,height:size}).greyscale().raw().toBuffer()
 const dark=pixels.filter(x=>x<155).length/pixels.length
 assert(dark>.32,name+' missing room')
 const result={name,width,height,canvas:info.pixels,sceneCoverage:dark}
 checks.push(result);console.log(result)
}
try{
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
 await snap('normal')
 await btn('Expand view').click()
 await inspect('desktop')
 await btn('Night').click();await camera.press('ArrowRight');await camera.press('Shift+ArrowUp')
 await inspect('night')
 await btn('Undo').click()
 const pose=await angle(),draft=await state()
 await btn('Exit expanded view').click()
 await snap('returned')
 assert.equal(await angle(),pose);assert.equal(await state(),draft)
 await btn('Reset camera').click();await settle()
 await btn('Aim').click()
 await btn('Expand view').click()
 await inspect('aim')
 assert(await page.locator('.target').isVisible())
 await page.keyboard.press('Escape')
 assert.equal(await btn('Aim').getAttribute('aria-pressed'),'true')
 await btn('Light settings').click()
 for(const [width,height] of [[920,900],[901,620],[1280,720],[2560,720],[1024,580],[844,390],[568,320],[390,844],[320,568],[864,960]]){
  await page.setViewportSize({width,height})
  await settle()
  const scroll=await page.evaluate(()=>window.scrollY)
  const pose=await angle(),draft=await state()
  await btn('Expand view').tap()
  await inspect('expanded'+width)
  await btn('Exit expanded view').tap()
  await settle()
  assert.equal(await state(),draft);assert.equal(await angle(),pose)
  assert(await page.locator('.inspector').isVisible())
  assert.equal(await page.evaluate(()=>window.scrollY),scroll)
 }
 await page.setViewportSize({width:390,height:844})
 await page.evaluate(()=>scrollTo(0,170))
 await settle()
 const scroll=await page.evaluate(()=>window.scrollY)
 assert(scroll>0)
 await btn('Expand view').tap()
 await inspect('scrolled')
 await btn('Exit expanded view').tap()
 await settle()
 assert.equal(await page.evaluate(()=>window.scrollY),scroll)
 await btn('Expand view').tap()
 await page.setViewportSize({width:1440,height:900})
 await inspect('resized')
 await btn('Change room, Lake House').click()
 await page.locator('.roomOption').nth(1).click()
 await page.locator('dialog').waitFor({state:'hidden'})
 await inspect('dining')
 await btn('Change room, Casa Terra').click()
 await page.locator('.roomOption').nth(2).click()
 await page.locator('dialog').waitFor({state:'hidden'})
 await inspect('bedroom')
 await page.keyboard.press('Escape')
 assert(await btn('Expand view').isVisible())
 assert.deepEqual(errors,[])
 fs.writeFileSync(dest+'/checks.json',JSON.stringify(checks,null,2))
 console.log('Passed expanded view checks.')
}catch(e){console.error(e,errors);await snap('failure');process.exitCode=1}
finally{await browser.close()}
