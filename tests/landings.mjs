import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/obsidian/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:120000}),url='http://127.0.0.1:4174/'
const p=await b.newPage({viewport:{width:320,height:640},hasTouch:true})
p.setDefaultTimeout(14000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const delay=t=>p.waitForTimeout(t),sel=s=>p.locator(s),btn=n=>p.getByRole('button',{name:n,exact:true})
const snap=async n=>{await delay(400);await p.screenshot({path:dir+'/'+n+'.png'})}
try{
await p.goto(url+'?view=studio&level=3&area=1',{waitUntil:'networkidle'})
await btn('Furniture').tap()
await btn('Add Conference screen').tap()
await snap('newScreen')
await sel('.rail input').last().scrollIntoViewIfNeeded()
await snap('moveScreen')
const rect=await sel('.workModel').boundingBox()
console.log('320 model',rect)
assert(rect.y>=-5)
await p.setViewportSize({width:1152,height:768})
await p.goto(url+'?view=plan&level=2',{waitUntil:'networkidle'})
await snap('mez')
for(const i of [2,3]){
 await p.goto(url+'?view=walk&level='+i,{waitUntil:'networkidle'})
 await sel('.walking canvas').waitFor({timeout:30000})
 const move=async(k,axis,sign,end)=>{
 await p.keyboard.down(k)
 await p.waitForFunction(([axis,sign,end])=>{
 const position=document.querySelector('.mapInset g').getAttribute('transform').slice(10,-1).split(' ')
 return sign*(+position[axis]-end)>=0
 },[axis,sign,end])
 await p.keyboard.up(k)
 }
 await snap('bottom'+i)
 await move('w',1,-1,14.2);await snap('half'+i)
 await move('w',1,-1,9.85);await snap('landing'+i)
 await move('d',0,1,10.72);await snap('return'+i)
 await move('s',1,1,19.5);await snap('upper'+i)
 assert(p.url().includes('level='+(i+1)))
 await move('w',1,-1,14.2);await snap('down'+i)
 await move('w',1,-1,9.85);await move('a',0,-1,8.68)
 await move('s',1,1,19.5);await snap('back'+i)
 assert(p.url().includes('level='+i))
 console.log('Ascent and return',i)
}
assert.deepEqual(errors,[])
} catch(e){await snap('landError');console.error(e);process.exitCode=1}finally{await b.close()}