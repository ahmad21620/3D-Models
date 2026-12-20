import fs from 'node:fs'
import {chromium} from 'playwright'
const run=process.argv[2],d='evidence/presentation/'+run
fs.mkdirSync(d,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:120000})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
const snap=async n=>{await p.waitForTimeout(420);await p.screenshot({path:d+'/'+n+'.png'})}
const btn=n=>p.getByRole('button',{name:n,exact:true})
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:90000})
await snap('laptop')
if(run==='before')fs.writeFileSync('design/presentation/objects.json',JSON.stringify(await p.evaluate(()=>Object.fromEntries(['.technical','.productHeader','.shelfTitle','.tray','.roomLabel','.time'].map(s=>[s,document.querySelector(s).outerHTML])))))
await p.evaluate(()=>{
 const a=document.querySelector('.inspector')
 window.data=[]
 function sample(){
 const r=document.querySelector('.rails')
 window.data.push([performance.now(),a.clientWidth,a.scrollHeight-a.clientHeight,r.getBoundingClientRect().width,getComputedStyle(r).translate,document.querySelector('.modeSwitch [aria-pressed=true]').textContent])
 window.f=requestAnimationFrame(sample)
 }
 sample()
})
for(const n of ['Position','Aim','Light settings','Aim','Position','Light settings']){await btn(n).click();await p.waitForTimeout(190)}
const data=await p.evaluate(()=>{cancelAnimationFrame(window.f);return window.data})
console.log('client widths',Array.from(new Set(data.map(s=>s[1]))),'overflow',Array.from(new Set(data.map(s=>s[2]))))
fs.writeFileSync(d+'/frames.json',JSON.stringify(data))
await btn('Position').click();await snap('position')
await btn('Aim').click();await snap('aim')
await btn('Light settings').click();await p.locator('.roomLabel').click()
await p.locator('.roomOption img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
await snap('rooms')
await p.goBack();await p.locator('dialog').waitFor({state:'hidden'})
for(const [width,height,k] of [[1586,992,'desktop'],[920,746,'small'],[864,960,'tablet'],[390,844,'mobile'],[320,700,'narrow']]){
 await p.setViewportSize({width,height});await snap(k)
}
}finally{await b.close()}
