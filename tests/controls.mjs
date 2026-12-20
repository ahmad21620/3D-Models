import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/'+(process.argv[2]||'review/controls')
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:300000})
try{
for(const reduced of [false,true]){
 const mode=reduced?'reduced':'full'
 const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:reduced?'reduce':'no-preference'})
 await p.goto('http://127.0.0.1:4173/',{timeout:120000})
 await p.waitForLoadState('networkidle')
 await p.locator('.pin.active').waitFor()
 const frames=[],session=await p.context().newCDPSession(p)
 session.on('Page.screencastFrame',async m=>{
 frames.push({time:m.metadata.timestamp,jpg:m.data})
 await session.send('Page.screencastFrameAck',{sessionId:m.sessionId}).catch(()=>{})
 })
 await p.evaluate(()=>{
 const first=performance.now()
 window.trace=[]
 function sample(){
 const sw=document.querySelector('[role=switch]'),primary=document.querySelector('.modeSwitch button:last-child'),content=document.querySelector('dialog .content'),panel=document.querySelector('dialog .sheet')
 const seq=[Math.round(performance.now()-first),sw.getAttribute('aria-checked'),+(sw.firstChild.getBoundingClientRect().x-sw.getBoundingClientRect().x).toFixed(2),+primary.getBoundingClientRect().width.toFixed(2),content?.querySelector('h2')?.textContent||'',content?+getComputedStyle(content).opacity:null,Math.round(panel.getBoundingClientRect().left)]
 if(seq.slice(1).join()!==window.trace.at(-1)?.slice(1).join())window.trace.push(seq)
 requestAnimationFrame(sample)
 }
 sample()
 })
 await session.send('Page.startScreencast',{format:'jpeg',quality:81,maxWidth:1100,maxHeight:688,everyNthFrame:1})
 const delay=ms=>p.waitForTimeout(ms)
 const power=p.getByRole('switch')
 await power.click();await delay(320);await power.click();await delay(400)
 const add=p.locator('.modeSwitch button:last-child')
 await add.hover();await p.mouse.down();await delay(225);await p.mouse.up()
 await delay(400);await p.keyboard.press('Escape')
 await p.locator('dialog').waitFor({state:'hidden'})
 await p.locator('header .bag').click();await delay(330)
 await p.getByRole('button',{name:'Checkout'}).click();await delay(210)
 for(const [name,value] of Object.entries({name:'Sam Chen',email:'sam@example.test',street:'20 Elm Street',city:'Boston',zip:'02108'}))await p.locator('input[name='+name+']').fill(value)
 await p.getByRole('button',{name:'Place simulated order'}).click()
 await p.getByText('Order confirmed').waitFor()
 await delay(410)
 await p.getByRole('button',{name:'Return to studio'}).click()
 await p.locator('dialog').waitFor({state:'hidden'})
 await delay(150);await session.send('Page.stopScreencast')
 const samples=await p.evaluate(()=>window.trace)
 fs.writeFileSync(dir+'/'+mode+'.json',JSON.stringify({columns:['ms','power','thumb offset px','aim button width px','dialog','content opacity','sheet x px'],samples},null,1))
 const frozen=frames.map(({time,jpg})=>[Math.round(1000*(time-frames[0].time)),jpg])
 fs.writeFileSync(dir+'/'+mode+'.html','<!doctype html><meta charset="utf-8"><title>Control check / '+mode+'</title><style>body{background:#eee;font:16px sans-serif}img{display:block;width:min(100%,1100px)}</style><button onclick="play()">Replay</button> <output></output><img><script>const f='+JSON.stringify(frozen)+';let timer;function play(){clearTimeout(timer);const t=performance.now();let i=0;function step(){document.querySelector("img").src="data:image/jpeg;base64,"+f[i][1];document.querySelector("output").value=f[i][0]+" ms";i++;if(i<f.length)timer=setTimeout(step,Math.max(0,f[i][0]+t-performance.now()))}step()} play()</script>')
 const sw=samples.some(r=>r[2]>3&&r[2]<20)
 const width=new Set(samples.map(r=>r[3])).size
 const receipt=samples.filter(r=>r[4]==='Order confirmed')
 const transition=receipt.some(r=>r[5]>0&&r[5]<1)
 console.log({mode,frames:frames.length,sw,width,receipt})
 assert(receipt.some(r=>r[5]===1));assert.equal(sw,!reduced);assert.equal(width>1,!reduced);assert.equal(transition,!reduced)
 await p.close()
}
}finally{await b.close()}