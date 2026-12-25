import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {installCamera,shots} from './realism-camera.mjs'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const file=x=>join(out,x)
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const issues=[],checks=[]
try{
 const page=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',hasTouch:true})
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 const btn=name=>page.getByRole('button',{name,exact:true})
 const pin=page.locator('.workPin.chosen')
 const select=page.getByLabel('Selected item')
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 await page.route(/\/src\/obsidian\/Room\.jsx(?:\?.*)?$/,async route=>{
   const response=await route.fetch(),code=await response.text()
   const marker='const dots = box.current.querySelectorAll("[data-object]");'
   assert.ok(code.includes(marker))
   await route.fulfill({response,body:code.replace(marker,marker+'window.inspect={data,contents,fixtures,cam,T};')})
 })
 const inspect=async()=>{
   await settle()
   return page.evaluate(()=>{
     const {data,contents}=window.inspect
     const plate=contents.children.filter(m=>m.userData.ids?.includes('3-1f0'))
     return {items:data.items,lights:data.lights,glass:plate.filter(m=>m.material.isShaderMaterial).reduce((a,c)=>a+c.count,0)}
   })
 }
 await page.goto((process.env.VESPER_URL||'http://127.0.0.1:4174/')+'?view=studio&level=3&area=1',{waitUntil:'domcontentloaded',timeout:40000})
 await page.waitForFunction(()=>window.inspect?.contents)
 await page.evaluate(()=>document.fonts.ready)
 console.log('Room rendered')
 const initial=await inspect()
 assert.equal(initial.glass,4)
 await btn('Furniture').click()
 const seats=initial.items.filter(o=>o.t==='chair')
 assert.equal(seats.length,6)
 for(const width of [1366,390,320]){
   await page.setViewportSize({width,height:width===320?690:width===390?844:768})
   await settle()
   for(const o of seats){
     await select.selectOption(o.id)
     await settle()
     assert.equal(await pin.getAttribute('data-object'),o.id)
     await pin.press(o.x<0?'ArrowLeft':'ArrowRight')
     const moved=await inspect()
     assert.ok(Math.abs(moved.items.find(p=>p.id===o.id).x-o.x)>.09)
     assert.ok(await pin.evaluate(el=>document.activeElement===el))
     await page.getByRole('button',{name:/Rotate right/}).click()
     const rotated=await inspect()
     assert.equal(rotated.items.find(p=>p.id===o.id).a,(o.a+90)%360)
     await btn('Undo').click()
     assert.deepEqual((await inspect()).items,moved.items)
     await btn('Undo').click()
     assert.deepEqual((await inspect()).items,initial.items)
     checks.push({width,id:o.id})
   }
   await select.selectOption('3-1f2')
   await pin.focus()
   await settle()
   await page.screenshot({path:file('chair-'+width+'.png')})
   console.log(width,'six chairs selected, moved, rotated and undone')
 }
 await page.setViewportSize({width:1366,height:768})
 await btn('Lighting').click()
 await btn('Add Lume').click()
 const lamp=await inspect()
 assert.equal(lamp.glass,0)
 const l=lamp.lights.find(l=>l.p===5)
 assert.equal(l.support,'3-1f0')
 assert.ok(Math.abs(l.z)>.5)
 await page.screenshot({path:file('lamp.png')})
 await btn('Undo').click()
 assert.deepEqual(await inspect(),initial)
 await btn('Redo').click()
 assert.deepEqual(await inspect(),lamp)
 await page.reload({waitUntil:'domcontentloaded',timeout:40000})
 await page.waitForFunction(()=>window.inspect?.contents)
 await page.evaluate(()=>document.fonts.ready)
 assert.deepEqual(await inspect(),lamp)
 await installCamera(page,{script:`
   window.conferenceLamp=()=>{
     const r=world.userData.rooms.find(r=>r.q.key==='3-1')
     const glass=r.contents.filter(m=>m.material.isShaderMaterial&&m.userData.ids?.includes('3-1f0')).reduce((n,m)=>n+m.count,0)
     const lamp=studio.book['3-1'].lights.find(l=>l.p===5)
     let pieces=0
     r.group.traverse(o=>{if(o.userData.ids?.includes(lamp.id))pieces++})
     return {glass,pieces,lamp}
   }
 `})
 await page.goto((process.env.VESPER_URL||'http://127.0.0.1:4174/')+'?view=walk&level=3&area=1&paused=1',{waitUntil:'domcontentloaded',timeout:40000})
 await page.waitForFunction(()=>!!window.shotCamera)
 const inspection=await page.evaluate(pose=>{
   window.shotCamera({pose,seconds:0})
   return window.conferenceLamp()
 },shots.conference)
 assert.equal(inspection.glass,0)
 assert.ok(inspection.pieces>0)
 assert.deepEqual(inspection.lamp,l)
 await page.screenshot({path:file('walk-lamp.png')})
 assert.deepEqual(issues,[])
 await writeFile(file('verified.json'),JSON.stringify({checks,initial,lamp,inspection,issues},null,2))
 console.log('Room and lamp restored after undo/redo and reload')
}finally{await b.close()}
