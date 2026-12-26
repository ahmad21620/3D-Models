import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/obsidian/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:120000}),url='http://127.0.0.1:4174/'
const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true})
p.setDefaultTimeout(7500)
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const delay=t=>p.waitForTimeout(t),sel=s=>p.locator(s),btn=n=>p.getByRole('button',{name:n,exact:true}),click=n=>btn(n).click()
const snap=async n=>{await delay(460);await p.screenshot({path:dir+'/'+n+'.png'})}
const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vesper.obsidian.1')))
const enter=async path=>p.goto(url+'?view='+path,{waitUntil:'networkidle'})
const close=async()=>sel('dialog').waitFor({state:'hidden'})
try{
await enter('studio&level=3&area=1')
await snap('studio')
// Edge may wait for the first WebGL paint inside the click action.
 // Give the whole cold scene transition the same deadline as canvas setup.
const opening=performance.now()
await sel('.officeTop').getByText('Walk').click({timeout:30000})
const action=performance.now()-opening
await sel('.walking canvas').waitFor({timeout:Math.max(1,30000-action)})
console.log('First Walk action and visible canvas in ms',action,performance.now()-opening)
await snap('walk')
await click('← Exit walk')
await sel('.rail-b input').press('ArrowLeft')
await click('Position');await sel('.rail-x input').press('ArrowRight')
await click('Aim');await sel('.rail-a input').press('ArrowRight')
await click('Add Vela');await click('Technical Details')
await snap('details')
await click('Technical Details')
await click('Furniture');await snap('furnish')
await click('Add Kentia palm')
await click('Rotate right ↷')
await p.getByLabel('Replace with').selectOption('vase')
await snap('change')
let s=(await data()).draft.book['3-1']
assert.equal(s.lights.length,2)
assert.equal(s.items.at(-1).t,'vase')
assert.equal(s.items.at(-1).a,90)
await click('Remove furniture');await click('Undo');await click('Redo');await click('Undo')
await sel('.backArea').click();await sel('.markers button').first().click()
await click('Add Teca')
await snap('office')
await p.getByText('Save design',{exact:true}).first().click()
await p.getByLabel('Design name').fill('Evening')
await snap('save')
await p.getByRole('button',{name:'Save as new'}).click();await close()
const saved=(await data()).saved[0]
assert.equal(saved.scene.book['3-1'].items.at(-1).t,'vase')
assert.equal(saved.scene.book['3-0'].lights.at(-1).p,4)
await p.reload({waitUntil:'networkidle'})
await click('Add Vela');await sel('nav').getByText('Compare').click()
await snap('compare');await p.keyboard.press('Escape');await close()
await sel('.bag').click();await snap('bag')
await p.getByLabel('Fixture budget ($)').fill('800');await snap('budget')
await click('Checkout');await snap('checkout')
for(const [name,value] of Object.entries({name:'Test User',email:'user@example.org',street:'Sample Street',city:'Oslo',zip:'12345'}))await sel('input[name='+name+']').fill(value)
await click('Place simulated order');await snap('receipt')
await p.getByText('Return to studio',{exact:false}).first().click();await close()
await p.setViewportSize({width:390,height:844});await snap('mobile')
await click('Furniture');await snap('mobileFurniture')
await p.setViewportSize({width:320,height:700});await snap('tinyEdit')
await enter('walk&level=3');await sel('.walking canvas').waitFor({timeout:30000});await snap('walkPhone')
await p.setViewportSize({width:1280,height:720});await snap('stairs')
const travel=async(key,axis,sign,end)=>{
 await p.keyboard.down(key)
 await p.waitForFunction(([axis,sign,end])=>{
 const position=document.querySelector('.mapInset g').getAttribute('transform').slice(10,-1).split(' ')
 return sign*(+position[axis]-end)>=0
 },[axis,sign,end],{timeout:18000})
 await p.keyboard.up(key)
}
await travel('w',1,-1,14.2)
await snap('ascent')
await travel('w',1,-1,9.85)
await travel('d',0,1,10.72)
await travel('s',1,1,19.5)
await snap('arrive')
console.log('After stairs',p.url(),errors)
assert(p.url().includes('level=4'))
assert.deepEqual(errors,[])
} catch(e){await snap('error');console.error(e);process.exitCode=1}finally{await b.close()}