import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',timeout:120000})
try{
 const page=await b.newPage({viewport:{width:1280,height:720},hasTouch:true})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 const url='http://127.0.0.1:4174/?view=studio&level=3&area=1'
 await page.goto(url,{waitUntil:'networkidle'})
 // Exercise Escape during the first yield, then reopen in the recycled context.
 await page.evaluate(()=>{
   const obs=new MutationObserver(()=>{
     if(document.querySelector('.walking canvas')){
       obs.disconnect()
       setTimeout(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})),0)
     }
   })
   obs.observe(document.body,{childList:true,subtree:true})
 })
 const walk=page.locator('.officeTop').getByText('Walk')
 await walk.click({timeout:30000})
 await page.waitForFunction(()=>location.search.includes('studio')&&!document.querySelector('.districtPending')&&document.querySelector('.workModel'))
 await page.waitForTimeout(500)
 await page.evaluate(()=>{
   const info=window.timing={frames:[],before:performance.now()}
   addEventListener('click',()=>info.click=performance.now(),{capture:true,once:true})
   const check=()=>{
     const c=document.querySelector('.walking canvas')
     if(c&&!info.begin)info.begin=performance.now()
     if(c&&c.style.visibility!=='hidden'){
       const g=c.getContext('webgl2')
       info.gpu=g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
       info.done=performance.now()
     }else{
       info.frames.push(performance.now())
       requestAnimationFrame(check)
     }
   }
   check()
 })
 const start=performance.now()
 await walk.click({timeout:30000})
 const click=performance.now()-start
 await page.waitForFunction(()=>window.timing.done)
 const t=await page.evaluate(()=>window.timing)
 console.log('Walk startup',click,t.click-t.before,t.begin-t.click,t.done-t.click,t.frames.length,t.gpu)
 assert.equal(await page.locator('.walking canvas').count(),1)
 await page.keyboard.press('Escape')
 await page.locator('.workModel').waitFor()
 await writeFile(process.argv[2],JSON.stringify({t,click,issues},null,2))
 assert.deepEqual(issues,[])
}finally{await b.close()}
