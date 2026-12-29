// Run against the production viewer. Use the actual navigation controls,
// camera and canvas. Reduced motion keeps the wind phase stable on return.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import sharp from 'sharp'

const out=process.argv[2]
assert.ok(out,'Specify a fresh output directory')
await mkdir(out)
const executablePath=process.env.VESPER_CHROMIUM
const browser=await chromium.launch(executablePath?{executablePath}:{channel:'chrome'})
const page=await browser.newPage({viewport:{width:1200,height:720},reducedMotion:'reduce'})
page.setDefaultTimeout(240000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const select=page.getByLabel('Viewpoint')
const weather=page.getByLabel('Weather')
const viewport=page.getByLabel('Village model')
async function capture(name){
  await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  const image=await page.screenshot({path:join(out,name+'.png')})
  const state=await page.evaluate(()=>{
    const canvas=document.querySelector('.atlas canvas'),gl=canvas.getContext('webgl2')
    const buttons=[...document.querySelectorAll('.villages button')]
    return {
      buffer:[canvas.width,canvas.height],samples:gl.getParameter(gl.SAMPLES),error:gl.getError(),
      overflow:document.documentElement.scrollWidth>innerWidth,
      usable:buttons.every(el=>{
        const {x,y,width,height}=el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(x+width/2,y+height/2))
      })
    }
  })
  console.log(name,state)
  assert.equal(state.error,0)
  assert.equal(state.samples,4)
  assert.ok(state.usable&&!state.overflow)
  assert.deepEqual(errors,[])
  return sharp(image).removeAlpha().resize(240,144).raw().toBuffer()
}
function difference(a,b){
  return a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/a.length
}
try{
  const url=process.env.VESPER_URL||'http://127.0.0.1:4174/'
  await page.goto(url+'?view=village',{waitUntil:'networkidle'})
  await select.waitFor()
  const original=await capture('map')
  await viewport.press('ArrowRight')
  assert.ok(difference(original,await capture('orbit'))>4)
  await viewport.press('ArrowLeft')
  let plaza
  for(const [i,name] of [[1,'avenue'],[2,'lake'],[4,'north'],[3,'plaza']]){
    await select.selectOption(String(i))
    plaza=await capture(name)
    assert.ok(difference(original,plaza)>10)
  }
  await weather.selectOption('1')
  assert.ok(difference(plaza,await capture('overcast'))>3)
  await weather.selectOption('2')
  assert.ok(difference(plaza,await capture('rain'))>3)
  await select.selectOption('0')
  await weather.selectOption('0')
  assert.ok(difference(original,await capture('return'))<1,'Map did not recover after the weather change')
  await page.setViewportSize({width:390,height:844})
  await capture('mobile')
  await page.locator('.villages button').first().click()
  await page.getByLabel('Select floor').waitFor()
  assert.deepEqual(errors,[])
  console.log('Map orbit, street views, weather, return, mobile and tower selection passed')
}finally{await browser.close()}
