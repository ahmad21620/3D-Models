import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

if(process.argv.includes('--dry'))await import('./realism-performance.mjs')
else await villageSmoke()

async function villageSmoke(){
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu'],timeout:180000})
try{
  const fullHD=process.argv.includes('--1080p')
  const viewport=fullHD?{width:1920,height:1080}:{width:1366,height:768}
  const page=await browser.newPage({viewport})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
    // Count main framebuffer color clears, excluding shadow and reflection passes.
    const proto=WebGL2RenderingContext.prototype
    const bind=proto.bindFramebuffer,clear=proto.clear
    const targets=new WeakMap()
    window.drawTimes=[]
    window.sizes=new Set()
    const viewport=proto.viewport
    let size=''
    proto.viewport=function(x,y,w,h){
      size=w+'x'+h
      return viewport.apply(this,arguments)
    }
    proto.bindFramebuffer=function(type,fb){
      if(type!==this.READ_FRAMEBUFFER)targets.set(this,fb)
      return bind.apply(this,arguments)
    }
    proto.clear=function(mask){
      if(mask&this.COLOR_BUFFER_BIT){
        if(!targets.get(this)){
          window.drawTimes.push(performance.now())
          window.sizes.add(this.drawingBufferWidth+'x'+this.drawingBufferHeight)
        }else if(size===innerWidth+'x'+innerHeight)window.sawFullTarget=true
      }
      return clear.apply(this,arguments)
    }
  })
  await page.goto(process.env.VESPER_URL||'http://127.0.0.1:4174/',{waitUntil:'networkidle',timeout:180000})
  const gl=await page.locator('canvas').evaluate(canvas=>{
    const ctx=canvas.getContext('webgl2')
    return ctx.getParameter(ctx.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  console.log(gl)
  if(process.env.VESPER_GPU)assert.ok(gl.includes(process.env.VESPER_GPU))
  const results=[]
  const msaa=await page.locator('canvas').evaluate(canvas=>{
    const gl=canvas.getContext('webgl2')
    return gl.getParameter(gl.SAMPLES)
  })
  console.log('Default framebuffer MSAA',msaa)
  async function sample(name,orbit=false){
    await page.waitForTimeout(2200)
    await page.evaluate(()=>{window.sizes.clear();window.sawFullTarget=false})
    const result=await page.evaluate(async orbit=>{
      const view=document.querySelector('.viewport'),canvas=view.querySelector('canvas')
      let id
      if(orbit){
        // Exercise the same camera path as dragging, at one input per display frame.
        const start=performance.now()
        const move=now=>{
          view.dispatchEvent(new PointerEvent('pointermove',{clientX:100+330*Math.sin((now-start)*.0015),clientY:395,pointerId:1}))
          id=requestAnimationFrame(move)
        }
        id=requestAnimationFrame(move)
      }
      window.drawTimes=[]
      const start=performance.now()
      await new Promise(resolve=>setTimeout(resolve,5000))
      if(id)cancelAnimationFrame(id)
      const times=window.drawTimes,elapsed=performance.now()-start
      const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      return {sizes:[...window.sizes],offscreenFullSize:!!window.sawFullTarget,viewport:[innerWidth,innerHeight],buffer:[canvas.width,canvas.height],draws:times.length,
        fps:+(times.length*1000/elapsed).toFixed(1),p95:Math.round(gaps[Math.floor(gaps.length*.95)]||0)}
    },orbit)
    console.log(name,result)
    assert.deepEqual(result.sizes,[viewport.width+'x'+viewport.height],name+' resized the drawing buffer')
    if(['Avenue rain','Avenue rain pan','Lakeside'].includes(name))assert.ok(result.offscreenFullSize,name+' never drew a full resolution scene')
    results.push({name,...result})
  }
  await sample('Golden hour')
  await page.getByLabel('Weather').selectOption('2')
  await sample('Rain')
  await page.mouse.move(100,395)
  await page.mouse.down()
  await sample('Rain orbit',true)
  await page.mouse.up()
  assert.ok(Math.abs(await page.evaluate(()=>history.state.angle)-.4)>.01,'Orbit did not move the camera')
  await page.getByText('Pause animation',{exact:true}).click()
  await page.waitForTimeout(250)
  const count=()=>page.evaluate(()=>window.drawTimes.length)
  const paused=await count()
  await page.waitForTimeout(500)
  assert.equal(await count(),paused)
  await page.getByText('Resume animation',{exact:true}).click()
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.getByLabel('Weather').selectOption('1')
  await page.waitForTimeout(300)
  const frozen=await count()
  await page.waitForTimeout(500)
  assert.equal(await count(),frozen)
  assert.equal(await page.locator('.villages button').count(),4)
  await page.emulateMedia({reducedMotion:'no-preference'})
  const viewpoints=page.getByLabel('Viewpoint')
  await viewpoints.selectOption('1')
  await page.locator('.viewport').press('ArrowUp')
  await page.locator('.viewport').press('ArrowDown')
  await sample('Avenue rain')
  await page.mouse.move(110,360)
  await page.mouse.down()
  await sample('Avenue rain pan',true)
  await page.mouse.up()
  await viewpoints.selectOption('2')
  await page.getByLabel('Weather').selectOption('0')
  await sample('Lakeside')
  await viewpoints.selectOption('0')
  const base=process.env.VESPER_URL||'http://127.0.0.1:4174/'
  for(const [name,path] of [['Outdoor','walk&level=1&outside=1'],['Conference walk','walk&level=3&area=1'],['Stairwell','walk&level=3']]){
    await page.goto(base+'?view='+path,{waitUntil:'networkidle'})
    if(name==='Outdoor'){
      for(const [key,label] of [['w','Ground floor'],['s','Village']]){
        await page.keyboard.down(key)
        try{await page.getByRole('status').filter({hasText:label}).waitFor({timeout:30000})}
        finally{await page.keyboard.up(key)}
      }
    }
    const size=()=>page.locator('canvas').evaluate(c=>[c.width,c.height])
    const rest=await size()
    await page.keyboard.down('ArrowLeft')
    await sample(name)
    await page.keyboard.up('ArrowLeft')
    await page.waitForTimeout(500)
    assert.deepEqual(results.at(-1).buffer,rest)
    assert.deepEqual(await size(),rest)
  }
  for(const sample of results)assert.ok(sample.draws>0,sample.name)
  assert.deepEqual(errors,[])
  fs.mkdirSync('evidence',{recursive:true})
  fs.writeFileSync(fullHD?'evidence/village-1080.json':'evidence/village-performance.json',JSON.stringify({gl,msaa,results},null,2))
}finally{await browser.close()}
}
