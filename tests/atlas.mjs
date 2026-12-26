import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/obsidian/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:120000})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const snap=async n=>{await p.waitForTimeout(620);await p.screenshot({path:dir+'/'+n+'.png'})}
const btn=n=>p.getByRole('button',{name:n,exact:true})
await p.goto('http://127.0.0.1:4174/',{waitUntil:'networkidle'})
await snap('village')
const session=await p.context().newCDPSession(p),frames=[]
session.on('Page.screencastFrame',async m=>{frames.push([m.metadata.timestamp,m.data]);await session.send('Page.screencastFrameAck',{sessionId:m.sessionId}).catch(()=>{})})
await session.send('Page.startScreencast',{format:'jpeg',quality:76,everyNthFrame:1})
await p.mouse.move(800,495);await p.mouse.down();await p.mouse.move(760,495,{steps:5});await p.mouse.move(800,495,{steps:6});await p.mouse.up()
await p.locator('.villages button').first().click()
await snap('tower')
await btn('Level 03').click();await p.waitForTimeout(95);await btn('Level 02').click()
await snap('reversal')
await p.locator('.bottom button').click()
await snap('plan')
await p.locator('.markers button').nth(1).click()
await p.locator('.workModel').waitFor()
await snap('studio')
await p.locator('.officeTop').getByText('Walk').click()
await p.locator('.walking canvas').waitFor({timeout:30000})
await snap('walk')
await p.keyboard.down('ArrowLeft');await p.waitForTimeout(280);await p.keyboard.up('ArrowLeft')
await p.keyboard.press('Escape')
await p.locator('.workModel').waitFor()
await p.waitForTimeout(480)
await p.goBack();await p.locator('.markers').waitFor()
await p.goBack();await p.locator('.levelList').waitFor()
await p.waitForTimeout(550)
await p.locator('.lead button').click()
await p.locator('.village').waitFor()
await p.waitForTimeout(440)
await session.send('Page.stopScreencast')
frames.sort((a,b)=>a[0]-b[0])
fs.writeFileSync(dir+'/motion.html','<button onclick="location.reload()">Replay</button><img style="display:block;max-width:100%"><script>const f='+JSON.stringify(frames)+';const start=performance.now();let i=0;function play(){document.querySelector("img").src="data:image/jpeg;base64,"+f[i][1];if(++i<f.length)setTimeout(play,(f[i][0]-f[0][0])*1000+start-performance.now())}play()</script>')
await p.setViewportSize({width:390,height:844});await snap('phonevillage')
await p.locator('.villages button').first().tap({timeout:1500}).catch(()=>p.locator('.villages button').first().click())
await snap('phonetower')
await p.setViewportSize({width:320,height:700})
await snap('tiny')
for(const i of [1,2]){await p.locator('.bottom select').selectOption(String(i));await snap('tiny'+i)}
console.log('Frame count',frames.length,errors)
fs.writeFileSync(dir+'/time.json',JSON.stringify(frames.map(f=>Math.round((f[0]-frames[0][0])*1000))))
assert.deepEqual(errors,[])
}finally{await b.close()}