import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {products,rooms} from '../src/model.js'
const dir='evidence/presentation/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:180000})
const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true})
const log=[],errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const loc=s=>p.locator(s),btn=n=>p.getByRole('button',{name:n,exact:true})
const slide=n=>p.getByRole('slider',{name:n,exact:true})
const snap=async n=>{await p.waitForTimeout(340);await p.screenshot({path:dir+'/'+n+'.png'})}
const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vesper.local.1')).scene)
const mark=s=>{log.push(s);console.log(s)}
try{
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:100000})
 await loc('.roomLabel').focus();await snap('roomFocus')
 await p.keyboard.press('Enter');await p.locator('.roomOption').nth(1).hover()
 await snap('roomHover');await p.keyboard.press('Escape')
 await loc('dialog').waitFor({state:'hidden'})
 assert(await loc('.roomLabel').evaluate(el=>document.activeElement===el))
 for(const [i,room] of rooms.entries()){
 await loc('.roomLabel').click()
 await loc('.roomOption').nth(i).click()
 await loc('dialog').waitFor({state:'hidden'})
 await snap('room'+i)
 assert.equal(await loc('h1').innerText().then(s=>s.replace(/\s+/g,' ')),room[0].toUpperCase())
 if(i===1){
 await loc('.fixturePicker select').press('ArrowDown')
 await snap('secondVela')
 assert((await loc('.fixturePicker small').innerText()).includes('2'))
 }
 }
 mark('Three rooms, focus return, native duplicate picker by keyboard')
 await loc('.roomLabel').click()
 await loc('.roomOption').first().click();await loc('dialog').waitFor({state:'hidden'})
 for(const product of products){
 await btn('Add '+product.name).click()
 const id=(await state()).selected
 const item=async()=> (await state()).lights.find(l=>l.id===id)
 assert.equal((await item()).p,product.id)
 await btn('Light settings').click()
 assert.equal(await loc('.rails[aria-hidden=false] input').count(),2)
 await slide('Brightness').press('ArrowLeft')
 await slide('Temperature').press('ArrowUp')
 assert.equal((await item()).b,74);assert.equal((await item()).k,2750)
 await p.getByRole('switch').click();assert(!(await item()).on);await p.getByRole('switch').click()
 await btn('Position').click()
 const controls=loc('.rails[aria-hidden=false] input')
 assert.equal(await controls.count(),product.id<3?3:2)
 const value=await controls.first().inputValue()
 await controls.first().press('ArrowRight')
 if(await controls.first().inputValue()===value)await controls.first().press('ArrowLeft')
 assert.notEqual(await controls.first().inputValue(),value)
 await btn('Aim').click()
 await slide('Direction').press('ArrowRight')
 assert.equal((await item()).a,1)
 if(product.id!==4){await slide('Depth angle').press('ArrowRight');assert.equal((await item()).pitch,1)}
 await snap('aim'+product.id)
 await btn('Technical Details').press('Space')
 await snap('spec'+product.id)
 assert((await loc('.technical').innerText()).includes(product.material))
 assert((await loc('.measure').innerText()).includes(product.height))
 await btn('Technical Details').press('Enter')
 await p.waitForTimeout(320)
 await btn('Remove light').click()
 assert(!await item())
 mark(product.name+' addition, light, power, position, aim, specifications, removal')
 }
 await p.setViewportSize({width:320,height:700})
 await btn('Add Vela').tap()
 await snap('over')
 await loc('.roomLabel').tap();await snap('compactRooms')
 await loc('.roomOption').nth(2).tap();await loc('dialog').waitFor({state:'hidden'})
 await p.evaluate(()=>scrollTo(0,0))
 await snap('compactBed')
 await loc('.fixturePicker select').selectOption({index:2})
 await snap('compactLume')
 assert.deepEqual(errors,[])
 mark('Touch add and budget, previews, compact selection, no console errors')
}catch(e){console.error(e,errors);await snap('error');process.exitCode=1}
finally{fs.writeFileSync(dir+'/fixtures.txt',log.join('\n'));await b.close()}