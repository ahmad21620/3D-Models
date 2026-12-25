// Move an existing conference chair across the flush carpet edge. Exercise
// keyboard selection, undo, local persistence and the mobile cutaway.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const output=process.argv[2]
await mkdir(output,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const page=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 const name='3-1f2'
 const button=n=>page.getByRole('button',{name:n,exact:true})
 const pin=page.locator('.workPin[data-object="'+name+'"]')
 const chair=()=>page.evaluate(id=>JSON.parse(localStorage['vesper.obsidian.1']).draft.book['3-1'].items.find(x=>x.id===id),name)
 const snap=async label=>{
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   await page.screenshot({path:join(output,label+'.png')})
 }
 const select=async()=>{
   await button('Furniture').click()
   await page.getByLabel('Selected item').selectOption({value:name})
   await pin.waitFor()
 }
 await page.goto((process.env.VESPER_URL||'http://127.0.0.1:4174/')+'?view=studio&level=3&area=1',{waitUntil:'networkidle',timeout:90000})
 await select()
 await snap('rug')
 for(let j=0;j<5;j++)await pin.press('ArrowLeft')
 for(let j=0;j<16;j++)await pin.press('ArrowDown')
 const moved=await chair()
 assert.ok(moved.z>2.45&&moved.x< -1.3,JSON.stringify(moved))
 assert.ok(await pin.evaluate(el=>document.activeElement===el&&el.matches(':focus-visible')))
 await snap('wood')
 await page.getByRole('button',{name:/Rotate right/}).click()
 const rotated=await chair()
 assert.equal(rotated.a,(moved.a+90)%360)
 await button('Undo').click()
 assert.deepEqual(await chair(),moved)
 await button('Redo').click()
 assert.deepEqual(await chair(),rotated)
 await snap('rotated')
 await page.reload({waitUntil:'networkidle',timeout:90000})
 assert.deepEqual(await chair(),rotated)
 await page.setViewportSize({width:390,height:844})
 await select()
 await snap('reopened')
 assert.deepEqual(issues,[])
 await writeFile(join(output,'results.json'),JSON.stringify({moved,rotated,reopened:await chair(),issues},null,2))
 console.log('Keyboard focus, carpet to wood, rotation, undo, redo, reload and mobile selection passed')
}finally{await b.close()}
