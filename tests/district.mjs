import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/obsidian/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:120000}),url='http://127.0.0.1:4174/'
const p=await b.newPage({viewport:{width:1366,height:768},hasTouch:true})
p.setDefaultTimeout(9000)
const errors=[],checks=[]
const log=(...s)=>{checks.push(s.join(' '));console.log(...s)}
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const delay=t=>p.waitForTimeout(t),sel=s=>p.locator(s),btn=n=>p.getByRole('button',{name:n,exact:true}),click=n=>btn(n).click()
const snap=async n=>{await delay(400);await p.screenshot({path:dir+'/'+n+'.png'})}
const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vesper.obsidian.1')))
async function profile(name,action){
 await p.evaluate(()=>{let prev=0;window.framesMs=[];function go(t){if(prev)window.framesMs.push(t-prev);prev=t;window.anim=requestAnimationFrame(go)}go()})
 await action()
 const ms=await p.evaluate(()=>{cancelAnimationFrame(window.anim);return window.framesMs.sort((a,b)=>a-b)})
 log(name,'frames',ms.length,'median ms',Math.round(ms[Math.floor(ms.length*.5)]),'p95',Math.round(ms[Math.floor(ms.length*.95)]))
}
try{
await p.goto(url,{waitUntil:'networkidle'})
for(let i=1;i<=3;i++){
 await sel('.villages button').nth(i).click()
 await sel('.roomLabel').waitFor()
 await snap('home'+i)
 assert((await sel('.roomLabel').getAttribute('aria-label')).includes(['','Lake House','Casa Terra','Villa Rosa'][i]))
 await p.goBack();await sel('.village').waitFor()
}
log('Visited three residential studios and returned')
await p.emulateMedia({reducedMotion:'reduce'})
await sel('.villages button').first().press('Enter')
for(let i=0;i<7;i++){
 await sel('.levelList button').nth(6-i).press('Enter')
 await sel('.bottom button').press('Enter')
 await snap('level'+i)
 const n=await sel('.markers button').count()
 await sel('.markers button').nth(n-1).press('Enter')
 await click('Add Sola 60')
 await sel('.backArea').click()
 await sel('.plan .lead button').click()
 assert.equal(await sel('.levelList button').nth(6-i).getAttribute('aria-pressed'),'true')
 log(i,n,'areas')
}
assert.equal(Object.keys((await data()).draft.book).length,7)
await p.emulateMedia({reducedMotion:'no-preference'})
await p.goto(url+'?view=studio&level=3&area=1',{waitUntil:'networkidle'})
for(let name of ['Sola 60','Sola 80','Vela','Arco','Teca','Lume']){
 await click('Add '+name)
 assert.equal(await sel('.fixturePicker b').innerText(),name)
 await sel('.rail-k input').press('ArrowRight')
 await click('Aim');await sel('.rail-a input').press('ArrowRight')
 await click('Light settings')
 await click('Remove light')
}
log('All six lighting types')
await click('Furniture')
await click('Add Sculpture')
const id=(await data()).draft.book['3-1'].items.at(-1).id
await sel('.workPin').press('ArrowRight')
await click('Undo');await click('Redo')
await click('Lighting')
await click('Expand view');await snap('expanded');await p.keyboard.press('Escape')
await p.setViewportSize({width:390,height:844})
await p.goto(url+'?view=plan&level=3',{waitUntil:'networkidle'})
await snap('mobilePlan')
await sel('.areaKey button').nth(1).tap();await snap('mobileEdit')
await sel('.officeTop').getByText('Walk').tap()
await sel('.walking canvas').waitFor({timeout:30000})
await snap('mobileWalk')
await profile('390px walk turn',async()=>{await p.keyboard.down('ArrowLeft');await delay(1500);await p.keyboard.up('ArrowLeft')})
const pad=await sel('.pad').boundingBox()
const client=await p.context().newCDPSession(p)
const gesture=async(type,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:pad.x+44,y:pad.y+y}]:[]})
await gesture('touchStart',44);await gesture('touchMove',10);await delay(520);await gesture('touchEnd',0)
await snap('mobileSteer')
await p.setViewportSize({width:1280,height:720})
await profile('1280px walk turn',async()=>{await p.keyboard.down('ArrowRight');await delay(1500);await p.keyboard.up('ArrowRight')})
assert.deepEqual(errors,[])
log('No uncaught errors')
} catch(e){await snap('failure');console.error(e);process.exitCode=1}finally{fs.writeFileSync(dir+'/district.txt',checks.join('\n'));await b.close()}