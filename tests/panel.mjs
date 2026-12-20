import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/presentation/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:180000,ignoreDefaultArgs:['--hide-scrollbars'],args:['--disable-features=OverlayScrollbar,FluentOverlayScrollbar']})
const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const loc=s=>p.locator(s),tap=n=>p.getByRole('button',{name:n,exact:true}).click()
const delay=ms=>p.waitForTimeout(ms)
const snap=async name=>{await delay(400);await p.screenshot({path:dir+'/'+name+'.png'})}
const session=await p.context().newCDPSession(p),frames=[]
session.on('Page.screencastFrame',async m=>{
 frames.push([m.metadata.timestamp,m.data])
 await session.send('Page.screencastFrameAck',{sessionId:m.sessionId}).catch(()=>{})
})
async function start(){
 await p.evaluate(()=>{
 const a=document.querySelector('.inspector'),sw=a.querySelector('.modeSwitch'),f=a.querySelector('.fold')
 const start=performance.now()
 window.trace=[]
 function sample(){
 const r=a.querySelector('.rails[aria-hidden=false]')
 const rect=sw.getBoundingClientRect()
 window.trace.push([Math.round(performance.now()-start),sw.querySelector('[aria-pressed=true]').textContent,a.clientWidth,rect.x,rect.width,a.scrollHeight-a.clientHeight,a.scrollWidth-a.clientWidth,r.clientWidth,rect.y,a.scrollTop,Math.round(f.getBoundingClientRect().height),getComputedStyle(sw,'::before').transform,Number(getComputedStyle(r).opacity)])
 window.worker=requestAnimationFrame(sample)
 }
 sample()
 })
}
async function stop(name,stable=true){
 const rows=await p.evaluate(()=>{cancelAnimationFrame(window.worker);return window.trace})
 fs.writeFileSync(dir+'/'+name+'.json',JSON.stringify({columns:['time','mode','client width','mode left','mode width','extra height','extra width','group width','mode top','scroll top','fold height','highlight','opacity'],rows}))
 const vals=i=>[...new Set(rows.map(r=>r[i]))]
 console.log(name,rows.length,'frames',vals(2),'width',vals(5).slice(0,4),'extra height',vals(11).length,'indicator positions')
 for(const i of [2,3,4,7])assert.equal(vals(i).length,1,name+' shifted column '+i)
 if(stable){
 assert.equal(vals(5).length,1,name+' vertical overflow')
 assert.equal(vals(8).length,1,name+' vertical movement')
 if(name.includes('closed'))assert.equal(vals(5)[0],0,name)
 assert.equal(vals(1).length,3)
 }
 assert.deepEqual(vals(6),[0])
}
async function sweep(name){
 await start()
 await delay(65)
 for(const duration of [240,35])for(const mode of ['Position','Aim','Light settings','Aim','Position','Light settings']){
 await tap(mode);await delay(duration)
 }
 await delay(300);await stop(name)
}
try{
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
 await session.send('Page.startScreencast',{format:'jpeg',quality:80,everyNthFrame:1})
 await sweep('closed1280')
 await start()
 await tap('Technical Details');await snap('details')
 await stop('opening',false)
 await sweep('open1280')
 await start()
 await tap('Technical Details');await delay(65);await tap('Technical Details');await delay(85);await tap('Technical Details')
 await delay(400);await stop('reverse',false)
 await session.send('Page.stopScreencast')
 frames.sort((a,b)=>a[0]-b[0])
 if(frames.length>1&&frames[1][0]-frames[0][0]>.4)frames[0][0]=frames[1][0]-.2
 const stamps=frames.map(([x,data])=>[Math.round(1000*(x-frames[0][0])),data])
 fs.writeFileSync(dir+'-motion.html','<!doctype html><meta charset=utf-8><title>VESPER · Mode and disclosure capture</title><style>img{max-width:100%;display:block}</style><button onclick="play()">Replay</button> <output></output><img><script>const f='+JSON.stringify(stamps)+';let timer;function play(){clearTimeout(timer);const t=performance.now();let i=0;function step(){document.querySelector("img").src="data:image/jpeg;base64,"+f[i][1];document.querySelector("output").value=f[i][0]+" ms";i++;if(i<f.length)timer=setTimeout(step,Math.max(0,f[i][0]+t-performance.now()))}step()} play()</script>')
 assert.equal(await loc('.disclose').getAttribute('aria-expanded'),'false')
 assert.equal(await loc('.inspector').evaluate(e=>e.scrollTop),0)
 for(const [width,height] of [[1586,992],[920,720],[390,844],[320,700]]){
 await p.setViewportSize({width,height});await p.evaluate(()=>scrollTo(0,0));await delay(350)
 await sweep('closed'+width)
 if(width<450){await tap('Position');await snap('position'+width);await tap('Light settings')}
 await loc('.disclose').press('Enter');await snap('details'+width)
 await loc('.disclose').press('Space');await delay(350)
 }
 await p.setViewportSize({width:1280,height:720})
 await p.emulateMedia({reducedMotion:'reduce'})
 await sweep('closedReduced')
 await loc('.disclose').press('Space')
 await snap('reduced')
 assert(await loc('.disclose').evaluate(e=>e===document.activeElement))
 assert.deepEqual(errors,[])
}catch(e){console.error(e,errors);await snap('panelFailure');process.exitCode=1}
finally{await b.close()}