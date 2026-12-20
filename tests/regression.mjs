import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {initial,sum,add,canPlace} from '../src/model.js'
const dir='evidence/review/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const mark=str=>{console.log(str);fs.appendFileSync(dir+'/regression.txt',str+'\n')}
const b=await chromium.launch({channel:'msedge',timeout:300000})
const p=await b.newPage({viewport:{width:1586,height:992},hasTouch:true})
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const loc=s=>p.locator(s),click=s=>p.getByRole('button',{name:s,exact:true}).click(),link=s=>p.getByRole('link',{name:s,exact:true}).click(),field=s=>p.getByLabel(s,{exact:true})
const close=async()=>{await p.keyboard.press('Escape');await closed()}
const closed=async()=>loc('dialog').waitFor({state:'hidden'})
const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vesper.local.1')))
const snap=async n=>{await p.waitForTimeout(360);await p.screenshot({path:dir+'/'+n+'.png'})}
const center=async sel=>{let r=await loc(sel).boundingBox();return [r.x+r.width/2,r.y+r.height/2]}
const url='http://127.0.0.1:4173/'
const open=()=>p.goto(url,{waitUntil:'networkidle',timeout:120000})
const block=async on=>p.evaluate(on=>{
 if(on){window.resumeSave=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('test quota')}}else Storage.prototype.setItem=window.resumeSave
},on)
try{
for(let r=0;r<3;r++)for(let product=0;product<6;product++){
 let scene=initial(r),next
 while((next=add(scene,product))!==scene){
 assert(canPlace(next.lights.at(-1),scene))
 assert(sum(next)>sum(scene));scene=next
 }
 assert(scene.lights.length<=16)
 if(product===5&&r===2)assert.equal(scene.lights.length,3)
}
mark('Repeated addition across 18 combinations stopped before collision or at 16.')
await open()
const pin=await center('.pin.active')
await click('Aim')
const point=await center('.target')
await p.mouse.move(...point);await p.mouse.down()
await p.mouse.move(876,530,{steps:10})
await p.mouse.up()
const [x,y]=await center('.target')
assert(Math.hypot(x-876,y-530)<8)
assert.deepEqual(pin,await center('.pin.active'))
const aimed=(await state()).scene
assert(aimed.lights[0].pitch>20)
await click('Undo')
assert.equal((await state()).scene.selected,aimed.selected)
await click('Redo');assert.deepEqual((await state()).scene,aimed)
await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(641,507,{steps:4})
await p.keyboard.press('Escape');await p.mouse.up()
assert.deepEqual((await state()).scene,aimed)
await field('Depth angle').press('ArrowUp')
assert.equal((await state()).scene.lights[0].pitch,aimed.lights[0].pitch+1)
await click('Undo');await click('Light settings')
const rot=loc('.rotator')
await rot.press('Shift+ArrowUp');assert.match(await rot.getAttribute('aria-valuetext'),/23° tilt/)
await rot.press('Shift+ArrowDown')
const [ox,oy]=await center('.rotator')
await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(ox+70,oy,{steps:4});await p.mouse.up()
assert(Math.abs((await center('.rotator'))[0]-ox-70)<3)
await click('Expand view')
assert((await loc('.workspace canvas').boundingBox()).height>p.viewportSize().height*.75)
await click('Exit expanded view');await click('Reset camera')
await p.waitForTimeout(450)
mark('Seat target within 8 px, pendant fixed, grouped undo, cancel, redo, precise pitch, keyboard tilt, handle under pointer, expand and reset.')
await link('Save design')
await field('Design name').fill('Seat')
await block(true);await click('Save as new')
await loc('dialog [role=alert]').waitFor()
assert.equal((await state()).saved.length,0)
await block(false);await click('Save as new');await closed()
const saved=(await state()).saved[0]
await click('Night');await click('Add Sola 80')
await link('My designs');await click('Rename Seat');await field('New design name').fill('Study');await click('Save')
await p.reload({waitUntil:'networkidle'})
assert.deepEqual((await state()).saved[0],{...saved,name:'Study'})
await click('Compare');await p.goBack();await p.waitForTimeout(240)
assert.equal(await loc(':focus').innerText(),'Compare')
await click('Open');await closed()
assert.deepEqual((await state()).scene,saved.scene)
mark('Blocked save and retry, inactive rename retained original thumbnail, scene and ID after reload, comparison return focus and open.')
await click('Change room, Lake House');await loc('.roomOption').last().click();await closed()
const bed=(await state()).scene
await click('Add Lume')
assert.deepEqual((await state()).scene,bed)
await loc('.bag').click();await click('Add one Lume');await snap('no-space')
assert.deepEqual((await state()).scene,bed)
await field('Fixture budget ($)').fill('bad');assert(await p.getByRole('button',{name:'Checkout'}).isDisabled())
await field('Fixture budget ($)').fill('0');await click('Checkout')
for(const [k,v] of Object.entries({name:'Sam',email:'sam@example.test',street:'Example St',city:'Boston',zip:'02108'}))await loc('input[name='+k+']').fill(v)
await block(true);await click('Place simulated order');await snap('storage-error')
assert.equal((await state()).orders.length,0);assert.equal(await loc('input[name=name]').inputValue(),'Sam')
await block(false);await click('Place simulated order');await click('Return to studio');await closed()
assert.equal((await state()).orders.length,1)
mark('Villa Rosa refused duplicates from shelf and bag, invalid and zero budgets, blocked simulated order, retained fields, one receipt after retry.')
await p.emulateMedia({reducedMotion:'reduce'})
await p.setViewportSize({width:320,height:812})
await click('All fixtures →')
await loc('.collection button').nth(3).click()
assert.equal(await p.getByText('View collection').count(),0)
await p.goBack();await p.waitForTimeout(180)
assert((await loc(':focus').innerText()).includes('Arco'))
await p.goBack();await closed()
await p.evaluate(()=>scrollTo(0,0))
await p.getByRole('button',{name:'Aim'}).tap()
assert(await loc('.target').isVisible())
await p.touchscreen.tap(130,236);await snap('phone-aim')
const changed=(await state()).scene
assert.notDeepEqual(changed,bed)
await click('Undo')
assert.deepEqual((await state()).scene,bed)
mark('Collection Back restored product focus, next Back closed it. Touch aim and undo at 320 with reduced motion.')
await loc('.bag').click();await field('Fixture budget ($)').fill('99999999');await close()
await click('Light settings')
for(const width of [320,375,390,575,705,864,901,920,1024,1135,1240,1440,1920]){
 await p.setViewportSize({width,height:width<500?760:width<1200?720:960})
 await p.waitForTimeout(160)
 const issues=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect()
 const hits=(s,t)=>{const a=r(s),b=r(t);return a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom}
 return [document.documentElement.scrollWidth>innerWidth,r('.bag').right>innerWidth,hits('.rotator','.time'),hits('.roomLabel','.tools'),hits('[role=switch]','.productHeader strong')].map((x,i)=>x?i:null).filter(x=>x!=null)
 })
 if(issues.length){await snap('issue'+width);throw Error('width '+width+' failed '+issues)}
}
mark('Checked 13 widths from 320 to 1920 against overflow and overlapping camera, time, budget and power controls.')
assert.deepEqual(errors,[])
}catch(e){console.error(e,errors);await snap('regression-failed');process.exitCode=1}
finally{await b.close()}
