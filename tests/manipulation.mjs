import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const url=process.argv[2]||'http://127.0.0.1:4174/'
const dir='evidence/obsidian/'+(process.argv[3]||'motion')
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'msedge',timeout:120000})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
 p.setDefaultTimeout(20000)
 p.on('pageerror',e=>errors.push(e.message))
 const selector=s=>p.locator(s),pin=selector('.workPin.chosen')
 const button=name=>p.getByRole('button',{name,exact:true})
 const click=name=>button(name).click()
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
 const state=()=>p.evaluate(()=>JSON.parse(localStorage['vesper.obsidian.1']||'{}').draft?.book)
 const read=async()=> (await state())?.['3-1']
 const snapshot=async name=>{await wait();await p.screenshot({path:dir+'/'+name+'.png'})}
 const enter=async area=>{
 await p.goto(url+'?view=studio&level=3&area='+area,{waitUntil:'networkidle',timeout:60000})
 await pin.waitFor();await wait()
 }
 async function center(handle=pin){
 const {x,y,width,height}=await handle.boundingBox()
 return [x+width/2,y+height/2]
 }
 function close(actual,expected,eps=.8){
 const error=Math.hypot(...actual.map((n,i)=>n-expected[i]))
 assert(error<eps,'expected '+expected+' got '+actual+' error '+error)
 }
 async function drag(steps,{handle=pin,abort='',tolerance=.8}={}){
 await wait()
 const [x,y]=await center(handle)
 await p.mouse.move(x+4,y-2);await p.mouse.down()
 let last
 for(const [dx,dy] of steps){
 await p.mouse.move(x+4+dx,y-2+dy)
 await wait()
 const pt=await center(handle)
 close(pt,[x+dx,y+dy],tolerance)
 last=pt
 }
 if(abort==='escape')await p.keyboard.press('Escape')
 if(abort==='blur')await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
 if(abort==='lost'){
 await handle.evaluate(el=>el.releasePointerCapture(1))
 await p.mouse.move(x+8,y)
 }
 await p.mouse.up()
 await wait()
 close(await center(handle),abort?[x,y]:last,.15)
 }
 await enter(1)
 const initial=await center()
 await drag([[5,0],[10,0],[15,0],[20,0],[20,0],[20,0]])
 const moved=await read()
 await click('Undo');await wait();close(await center(),initial)
 await click('Redo');await wait();assert.deepEqual(await read(),moved)
 for(const abort of ['blur','escape','lost']){
 await drag([[-6,-4],[-14,-8]],{abort})
 assert.deepEqual(await read(),moved)
 }
 const [sx,sy]=await center()
 await p.mouse.move(sx,sy);await p.mouse.down()
 await p.mouse.move(sx-68,sy+22,{steps:10})
 await p.mouse.move(sx,sy,{steps:6});await p.mouse.up()
 await wait();close(await center(),[sx,sy])
 await click('Undo');await wait();close(await center(),initial)
 await click('Redo');await wait();assert.deepEqual(await read(),moved)
 await click('Aim')
 await drag([[7,2],[13,-4]],{handle:selector('.landing'),tolerance:1.55})
 await click('Undo');await click('Light settings')
 console.log('Lamp tracking, beam target, undo/redo and three interrupted gestures passed')
 await click('Furniture')
 await click('Add Kentia palm')
 const added=await read()
 assert.equal(added.items.length,10)
 assert.equal(added.items.at(-1).id,await pin.getAttribute('data-object'))
 await drag([[5,0],[10,0],[15,0],[15,0]])
 const changed=await read()
 await click('Undo');assert.deepEqual(await read(),added)
 await click('Redo');assert.deepEqual(await read(),changed)
 const size=await selector('.workModel').boundingBox()
 await snapshot('palm')
 const [x,y]=await center()
 await p.mouse.move(x,y);await p.mouse.down()
 await p.mouse.move(2,2,{steps:4});await p.mouse.up()
 await wait()
 assert.deepEqual(await selector('.workModel').boundingBox(),size)
 const edge=(await read()).items.at(-1)
 assert(Math.abs(edge.x)<1.66&&Math.abs(edge.z)<2.65)
 await click('Undo');assert.deepEqual(await read(),changed)
 await p.reload({waitUntil:'networkidle'});assert.deepEqual(await read(),changed)
 console.log('Add, furniture movement, constraints, single undo, persistence passed')
 await p.setViewportSize({width:1550,height:940})
 await click('Expand view')
 await wait()
 const view=await selector('.workModel').boundingBox()
 await p.mouse.move(view.x+40,view.y+40);await p.mouse.down()
 await p.mouse.move(view.x+125,view.y+120,{steps:7});await p.mouse.up()
 await drag([[-11,14],[-27,17],[-32,18]],{tolerance:1.2})
 await click('Exit expanded view')
 await p.setViewportSize({width:1280,height:720})
 console.log('Expanded, orbited view tracks diagonal movement')
 await enter(0)
 for(const name of ['Sola 60','Sola 80','Vela','Arco','Teca','Lume']){
 await click('Add '+name)
 const scene=async()=>(await state())['3-0']
 const l=(await scene()).lights.at(-1)
 assert.equal((await scene()).lights.length,3,name)
 assert.equal(await pin.getAttribute('data-object'),l.id)
 await drag(name==='Teca'?[[0,5],[0,9]]:[[4,0],[7,0]])
 const after=(await scene()).lights.at(-1)
 assert(name==='Teca'?after.y<l.y:after.x>l.x,name)
 if(name==='Lume')assert.equal(after.support,l.support)
 await click('Remove light')
 console.log('Moved',name)
 }
 await click('Add Lume')
 await click('Add Lume')
 const office=async()=>(await state())['3-0']
 const lumes=(await office()).lights.filter(l=>l.p===5)
 assert.equal(lumes.length,2)
 assert.equal(lumes[0].support,lumes[1].support)
 await click('Furniture')
 assert.equal(await pin.getAttribute('data-object'),lumes[0].support)
 await pin.press('ArrowRight')
 const translated=(await office()).lights.filter(l=>l.p===5)
 for(let i=0;i<2;i++)close([translated[i].x],[lumes[i].x+.1],.001)
 await click('Remove furniture')
 assert.deepEqual((await office()).lights.filter(l=>l.p===5),translated)
 assert.equal(await pin.getAttribute('data-object'),lumes[0].support)
 console.log('Two lamps follow their desk and prevent accidental removal')
 await p.setViewportSize({width:390,height:844})
 await enter(1)
 const session=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 for(const kind of ['light','furniture']){
 if(kind==='furniture'){
 await button('Furniture').tap()
 await button('Add Sculpture').scrollIntoViewIfNeeded()
 const scroll=await p.evaluate(()=>scrollY)
 await button('Add Sculpture').tap()
 await wait()
 assert.equal(await p.evaluate(()=>scrollY),scroll)
 await snapshot('mobile')
 }
 const before=await read(),[x,y]=await center()
 const at=dx=>({x:x+dx,y,id:1})
 await touch('touchStart',at(0));await touch('touchMove',at(5))
 await touch('touchStart',at(5),{x:x-45,y,id:2})
 await touch('touchMove',at(7),{x:x-85,y:y+30,id:2})
 await wait();close(await center(),[x+7,y],1.2)
 await touch('touchCancel');await wait()
 close(await center(),[x,y])
 assert.deepEqual(await read(),before)
 await touch('touchStart',at(0));await touch('touchMove',at(6));await touch('touchEnd')
 await wait();close(await center(),[x+6,y],1.2)
 assert.notDeepEqual(await read(),before)
 console.log('Touch drag and cancellation passed',kind)
 }
 const tile=button('Add Task chair')
 await tile.scrollIntoViewIfNeeded()
 const [tx,ty]=await center(tile)
 const n=(await read()).items.length
 await p.touchscreen.tap(tx,ty);await wait()
 close(await center(tile),[tx,ty],1)
 await p.touchscreen.tap(tx,ty);await wait()
 const appended=(await read()).items.slice(n)
 assert.deepEqual(appended.map(o=>o.t),['chair','chair'])
 assert.notEqual(appended[0].id,appended[1].id)
 assert.notDeepEqual([appended[0].x,appended[0].z],[appended[1].x,appended[1].z])
 console.log('Repeated mobile adds stay under the finger')
 assert.deepEqual(errors,[])
}finally{await browser.close()}