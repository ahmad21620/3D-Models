import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/review/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:300000})
try{
const results=[]
for(const width of [320,1280]){
 const page=await b.newPage({viewport:{width,height:width===320?812:800},hasTouch:true})
 const session=await page.context().newCDPSession(page)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
 const load=await page.evaluate(()=>({navigationMs:performance.getEntriesByType('navigation')[0].loadEventEnd,transferredBytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)}))
 const loc=s=>page.locator(s)
 const click=s=>page.getByRole('button',{name:s,exact:true}).click()
 const center=async sel=>{let r=await loc(sel).boundingBox();return [r.x+r.width/2,r.y+r.height/2]}
 const snap=async n=>page.screenshot({path:dir+'/'+n+width+'.png'})
 await click('Aim')
 await page.waitForTimeout(300)
 const [x,y]=await center('.target')
 const [px,py]=await center('.pin.active')
 const [tx,ty]=width===320?[221,236]:[704,422]
 const frames=[]
 session.on('Page.screencastFrame',async m=>{
 frames.push({time:m.metadata.timestamp,jpg:m.data})
 await session.send('Page.screencastFrameAck',{sessionId:m.sessionId}).catch(()=>{})
 })
 await page.evaluate(()=>{
 window.samples=[];window.zero=performance.now()
 let last=0
 function track(){
 const target=document.querySelector('.target')?.getBoundingClientRect()
 const stamp=performance.now()
 if(target)window.samples.push([Math.round(stamp-window.zero),Math.round(stamp-last),Math.round(target.x+target.width/2),Math.round(target.y+target.height/2),+document.querySelector('.rail-a input').value])
 last=stamp
 window.token=requestAnimationFrame(track)
 }
 track()
 })
 await session.send('Page.startScreencast',{format:'jpeg',quality:81,everyNthFrame:1})
 const at=async(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]})
 if(width===320)await at('touchStart',x,y)
 else{await page.mouse.move(x,y);await page.mouse.down()}
 for(let i of [1,2,3,4,5,6,7,8,7,6,5,4,3,4,5,6,7,8,9,10,11,12]){
 const xx=x+(tx-x)*i/12,yy=y+(ty-y)*i/12
 if(width===320)await at('touchMove',xx,yy)
 else await page.mouse.move(xx,yy)
 await page.waitForTimeout(16)
 }
 if(width===320)await at('touchEnd',0,0)
 else await page.mouse.up()
 await page.waitForTimeout(125)
 const samples=await page.evaluate(()=>{cancelAnimationFrame(window.token);return window.samples})
 const framesMs=samples.slice(1).map(s=>s[1]).sort((a,b)=>a-b)
 const stats={width,load,medianMs:framesMs[Math.floor(framesMs.length*.5)],p95Ms:framesMs[Math.floor(framesMs.length*.95)],maxMs:framesMs.at(-1),distinctAngles:new Set(samples.map(s=>s[4])).size}
 console.log(stats)
 assert.deepEqual([px,py],await center('.pin.active'))
 await snap('seat')
 await click('Undo');await page.waitForTimeout(240)
 await click('Redo');await page.waitForTimeout(240)
 await click('Light settings')
 await page.waitForTimeout(200)
 await session.send('Page.stopScreencast')
 frames.sort((a,b)=>a.time-b.time)
 const frozen=frames.map(({time,jpg})=>[Math.round(1000*(time-frames[0].time)),jpg])
 fs.writeFileSync(dir+'/gesture'+width+'.html','<!doctype html><meta charset="utf-8"><title>Vesper · Gesture capture</title><style>body{background:#eee;font:16px sans-serif}img{display:block;max-width:100%}</style><button onclick="play()">Replay</button> <output></output><img><script>const f='+JSON.stringify(frozen)+';let timer;function play(){clearTimeout(timer);const t=performance.now();let i=0;function step(){document.querySelector("img").src="data:image/jpeg;base64,"+f[i][1];document.querySelector("output").value=f[i][0]+" ms";i++;if(i<f.length)timer=setTimeout(step,Math.max(0,f[i][0]+t-performance.now()))}step()} play()</script>')
 results.push({...stats,samples,frameTimes:frozen.map(f=>f[0])})
 fs.writeFileSync(dir+'/response.json',JSON.stringify(results,null,1))
 assert(stats.distinctAngles>=5)
 await loc('.rail-b input').press('Home')
 for(let i=0;i<2;i++)await loc('.rail-b input').press('PageUp')
 for(let i=0;i<5;i++)await loc('.rail-b input').press('ArrowUp')
 await click('Aim')
 const a=loc('.rail-a input')
 while(+await a.inputValue()!==25)await a.press(+await a.inputValue()<25?'ArrowUp':'ArrowDown')
 await click('Position')
 await loc('.pin.active').press('Shift+ArrowLeft')
 await snap('precise')
 await click('Undo')
 await click('Reset camera')
 if(width===320){
 await page.locator('.disclose').click()
 await page.locator('.disclose').scrollIntoViewIfNeeded()
 await snap('details')
 }
 assert.deepEqual(errors,[])
 await page.close()
}
}finally{await b.close()}