import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/review/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:300000})
const p=await b.newPage({viewport:{width:1586,height:992}})
const snap=async n=>{await p.waitForTimeout(540);await p.screenshot({path:dir+'/'+n+'.png'})}
const btn=n=>p.getByRole('button',{name:n,exact:true}).click()
const link=n=>p.getByRole('link',{name:n,exact:true}).click()
const closed=async()=>p.locator('dialog').waitFor({state:'hidden'})
const esc=async()=>{await p.keyboard.press('Escape');await closed()}
const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vesper.local.1')))
const save=async(name,update=false)=>{
 await link('Save design')
 await p.locator('[aria-label="Design name"]').fill(name)
 await p.waitForTimeout(440)
 if(update){
 await snap('save')
 await btn('Save as new')
 assert(await p.locator('dialog [role=alert]').isVisible())
 await btn('Update saved design')
 }else await btn('Save as new')
 await closed()
}
try{
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
await btn('Position');await snap('move')
await btn('Light settings')
await p.locator('.bag').click();await snap('bag');await esc()
await btn('Night')
await save('Reading')
await btn('Sunset')
await p.waitForTimeout(550)
await save('Evening in Como')
await save('Evening in Como',true)
const saved=(await data()).saved
assert.equal(saved.length,2)
assert.equal(saved[1].scene.time,3)
await link('My designs');await snap('designs')
await btn('Compare')
for (const [i,label] of ['Evening in Como','Reading'].entries())await p.getByLabel('Design '+(i+1)).selectOption({label})
await p.waitForLoadState('networkidle');await snap('compare')
await p.getByLabel('Orbit both rooms').press('Home');await snap('orbitCompare')
await p.setViewportSize({width:320,height:780})
await snap('phoneCompare')
await p.goBack();await snap('phoneDesigns');await esc()
await p.locator('.disclose').click()
await p.locator('.technical .specs').scrollIntoViewIfNeeded()
await snap('details')
await btn('View Sola 60');await snap('mobileFixture');await esc()
await p.setViewportSize({width:1586,height:992})
await btn('Sunrise');await snap('sunrise')
await btn('Sunset');await btn('Position')
await p.getByRole('slider',{name:'Left – right',exact:true}).press('End')
await p.getByLabel('Height',{exact:true}).press('End')
await snap('extreme')
await btn('Aim');await p.getByLabel('Direction',{exact:true}).press('End');await snap('extremeAim')
console.log('Duplicate save, explicit update, side-by-side times, orbit, route return, compact details and constrained position checked.')
}catch(e){console.error(e);await snap('debug');process.exitCode=1}
finally{await b.close()}