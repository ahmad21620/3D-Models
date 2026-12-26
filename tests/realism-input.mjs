import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'

const output=process.argv[2]
assert.ok(output,'Usage: node tests/realism-input.mjs <output-directory>')
await mkdir(output,{recursive:true})
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/'
const browser=await chromium.launch({channel:'chrome',timeout:45000})
const errors=[]
async function verify(width,height){
 const touch=width<600
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const viewport=page.locator('.walking .viewport')
 const exit=page.getByRole('button',{name:/Exit walk/})
 const marker=()=>page.locator('.mapInset circle').evaluate(c=>{
  const {e:x,f:z}=c.parentElement.transform.baseVal.getItem(0).matrix
  return {x,z,heading:c.nextElementSibling.style.transform}
 })
 const snap=name=>page.screenshot({path:join(output,'hud-'+width+'-'+name+'.png')})
 async function hud(outside){
  const label=outside?'Village':'Ground floor / Concourse'
  await page.locator('.walkTop').getByText(label,{exact:true}).waitFor()
  await page.getByRole('img',{name:outside?/^Village map/:/^Floor map/}).waitFor()
  assert.equal(await viewport.getAttribute('aria-label'),outside?'Walk through the village':'Walk through Obsidian')
  const pose=await marker()
  assert.ok(Number.isFinite(pose.x)&&Number.isFinite(pose.z)&&pose.heading)
  assert.equal(pose.x>=42,outside,'Marker and location must agree at the door')
  const boxes=[]
  for(const name of ['.walkTop','.pad','.mapInset','.walkTip']){
   const element=page.locator(name)
   const box=await element.boundingBox()
   if(!box&&name==='.walkTip')continue
   assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width+.5&&box.y+box.height<=height+.5,name+' clipped at '+width)
   for(const b of boxes){
    const overlap=Math.min(box.x+box.width,b.x+b.width)-Math.max(box.x,b.x)
    const depth=Math.min(box.y+box.height,b.y+b.height)-Math.max(box.y,b.y)
    assert.ok(overlap<1||depth<1,name+' overlaps '+b.name+' at '+width)
   }
   boxes.push({...box,name})
  }
  await snap(outside?'village':'concourse')
 }
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
  const launch=page.getByRole('button',{name:'Walk village'})
  // A cold navigation may keep the triggering action pending until
  // first paint. Bound action and canvas together, including setup.
  const start=performance.now()
  if(touch)await launch.tap({timeout:30000})
  else await launch.click({timeout:30000})
  await viewport.locator('canvas').waitFor({timeout:Math.max(1,30000-(performance.now()-start))})
  console.log('First Walk visible',width,Math.round(performance.now()-start),'ms')
  await page.locator('.districtPending').waitFor({state:'hidden'})
  await hud(true)
  if(touch){
   const session=await page.context().newCDPSession(page)
   const pad=await page.locator('.pad').boundingBox()
   const x=pad.x+pad.width/2,y=pad.y+pad.height/2
   const send=(type,dy)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:dy===undefined?[]:[{x,y:y+dy}]})
   const before=await marker()
   await send('touchStart',0)
   try{
    await send('touchMove',-34)
    await page.waitForFunction(prev=>document.querySelector('.mapInset circle').parentElement.transform.baseVal.getItem(0).matrix.e<prev-.25,before.x)
    await snap('joystick')
   }finally{await send('touchEnd')}
   const stopped=await marker()
   await page.waitForTimeout(300)
   assert.deepEqual(await marker(),stopped,'Joystick kept moving after release')
   await exit.tap()
  }else{
   // Use real tab focus and preserve it across both minimap replacements.
   if(!await exit.evaluate(el=>document.activeElement===el))await page.keyboard.press('Tab')
   const focused=()=>exit.evaluate(el=>document.activeElement===el)
   assert.ok(await focused(),'Tab should reach the exit')
   const initial=await marker()
   if(width===1366){
    await page.waitForLoadState('networkidle',{timeout:15000})
    const frame=()=>viewport.screenshot()
    const still=await frame()
    await page.waitForTimeout(550)
    assert.ok(still.equals(await frame()),'Reduced motion changed pixels while stationary')
   }
   for(const [key,outside] of [['w',false],['s',true]]){
    await page.keyboard.down('Shift')
    await page.keyboard.down(key)
    try{
     await page.getByRole('img',{name:outside?/^Village map/:/^Floor map/}).waitFor({timeout:25000})
    }finally{await page.keyboard.up(key);await page.keyboard.up('Shift')}
    await hud(outside)
    assert.ok(await focused(),'Threshold crossing lost keyboard focus')
    assert.equal((await marker()).heading,initial.heading,'Door forced a camera turn')
   }
   const before=await marker()
   await page.keyboard.down('ArrowLeft')
   try{
    await page.waitForFunction(old=>document.querySelector('.mapInset circle').nextElementSibling.style.transform!==old,before.heading)
   }finally{await page.keyboard.up('ArrowLeft')}
   const turned=await marker()
   const image=await viewport.screenshot()
   await page.mouse.move(width/2,height/2)
   await page.mouse.down()
   await page.mouse.move(width/2+105,height/2-24,{steps:7})
   await page.mouse.up()
   await page.waitForFunction(old=>document.querySelector('.mapInset circle').nextElementSibling.style.transform!==old,turned.heading)
   assert.ok(!image.equals(await viewport.screenshot()),'Drag did not change the view')
   await page.keyboard.press('Escape')
  }
  await launch.waitFor()
  await page.locator('.walking').waitFor({state:'detached'})
  console.log('Walk controls passed',width,height)
 }catch(e){await snap('failure').catch(()=>{});throw e}
 finally{await page.close()}
}
try{
 for(const [w,h] of [[1366,768],[1280,720],[390,844],[320,690]])await verify(w,h)
 assert.deepEqual(errors,[])
}finally{await browser.close()}