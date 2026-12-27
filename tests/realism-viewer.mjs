// Exercise the public read-only paths through the real application.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join} from 'node:path'

const out=process.argv[2]||'evidence/realism/viewer'
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 await mkdir(out,{recursive:true})
 for(const [width,height] of [[1440,900],[390,844]]){
   const touch=width<600
   const p=await b.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'})
   const errors=[]
   p.setDefaultTimeout(60000)
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.addInitScript(()=>{
     localStorage.setItem('vesper.obsidian.1',JSON.stringify({layoutVersion:2,draft:{book:{},time:2,budget:913},saved:[],orders:[]}))
     window.original=JSON.stringify(localStorage)
     window.changes=[]
     const put=Storage.prototype.setItem
     Storage.prototype.setItem=function(k,v){
       if(this===localStorage)window.changes.push(k)
       return put.call(this,k,v)
     }
   })
   const stage=p.locator('.viewerStage')
   const time=p.getByLabel('Time of day')
   async function snapshot(id){
     await p.evaluate(()=>document.fonts.ready)
     await p.waitForTimeout(450)
     await p.screenshot({path:join(out,width+'-'+id+'.png')})
     assert.deepEqual(errors,[])
     const info=await p.evaluate(()=>({
       controls:[...document.querySelectorAll('button,a,input,select')].map(e=>e.getAttribute('aria-label')||e.innerText),
       overflow:document.documentElement.scrollWidth>innerWidth,
       saved:window.original===JSON.stringify(localStorage),
       writes:window.changes
     }))
     assert.equal(info.overflow,false)
     assert.equal(info.saved,true)
     assert.deepEqual(info.writes,[])
     assert.doesNotMatch(info.controls.join(' '),/\b(edit|save|undo|add light|fixture|furniture|budget|checkout|compare|light editor)\b/i)
     assert.equal(await p.locator('.editHere,dialog[open],input[type=range]').count(),0)
   }
   for(const [id,path] of [['cafe','?view=studio&level=1&area=0'],['home','?home=1'],['lake','?home=0'],['villa','?home=2']]){
     await p.goto(url+path)
     await stage.locator('canvas').waitFor()
     await p.waitForLoadState('networkidle')
     await snapshot(id)
     const heading=()=>stage.getAttribute('aria-valuenow')
     const start=await heading()
     await stage.press('ArrowRight')
     assert.equal(Number(await heading()),Number(start)+5)
     const box=await stage.boundingBox()
     const x=box.x+box.width*.5,y=box.y+box.height*.5
     if(touch){
       const session=await p.context().newCDPSession(p)
       for(const [type,dx] of [['touchStart',0],['touchMove',-60],['touchEnd',null]])
         await session.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[{x:x+dx,y}]})
       await session.detach()
     }else{
       await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-60,y,{steps:5});await p.mouse.up()
     }
     await p.waitForFunction(a=>Number(document.querySelector('.viewerStage').getAttribute('aria-valuenow'))>a+7,Number(start))
     await p.getByRole('button',{name:'Reset camera'}).click()
     assert.equal(await heading(),start)
     await time.selectOption('1')
     await stage.press('Delete')
     await stage.press('Control+z')
     if(id==='cafe'){
       await p.getByLabel('Room',{exact:true}).selectOption('1')
       await p.waitForURL(/area=1/)
       await snapshot('changed')
       await stage.press('Escape')
       await p.locator('.atlas.plan').waitFor()
       await snapshot('plan')
     }else await snapshot(id+'-day')
   }
   await p.goto(url)
   await p.locator('.walkVillage').waitFor()
   await p.getByLabel('Weather').selectOption('1')
   await p.getByLabel('Weather').selectOption('0')
   await snapshot('village')
   await p.close()
   console.log(width,'read-only views, orbit, reset, daylight, navigation and storage passed')
 }
}finally{await b.close()}
