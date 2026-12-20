import fs from 'node:fs'
import {chromium} from 'playwright'
const dir='evidence/review/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:300000})
try{
const p=await b.newPage({viewport:{width:1586,height:992}})
p.on('pageerror',console.error)
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,1200))})
const snap=async k=>{await p.waitForTimeout(495);await p.screenshot({path:dir+'/'+k+'.png'});console.log(k)}
const btn=n=>p.getByRole('button',{name:n,exact:true}).click()
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:90000})
await snap('studio')
await btn('Aim')
await snap('beam0')
const frames=[],session=await p.context().newCDPSession(p)
session.on('Page.screencastFrame',async m=>{
 frames.push({time:m.metadata.timestamp,jpg:m.data})
 await session.send('Page.screencastFrameAck',{sessionId:m.sessionId}).catch(()=>{})
})
await session.send('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:1320,maxHeight:830,everyNthFrame:1})
const t=await p.locator('.target').boundingBox()
const x=t.x+t.width/2,y=t.y+t.height/2
console.log(x,y)
await p.mouse.move(x,y);await p.mouse.down()
const dest=[+(process.argv[3]||876),+(process.argv[4]||530)]
await p.mouse.move(...dest,{steps:13})
await p.mouse.up()
await snap('beam2')
await btn('Undo');await p.waitForTimeout(310);await snap('undo');await p.locator('.pin.active').waitFor()
await btn('Redo');await p.waitForTimeout(250)
await btn('Light settings')
await snap('lit')
const rot=p.locator('.rotator')
await rot.hover();await p.mouse.down()
const rect=await rot.boundingBox()
await p.mouse.move(rect.x+150,rect.y+18,{steps:10})
await p.mouse.up()
await snap('orbit')
await btn('Reset camera');await p.waitForTimeout(650)
await btn('Night');await snap('night')
await session.send('Page.stopScreencast')
const frozen=frames.map(({time,jpg})=>[Math.round(1000*(time-frames[0].time)),jpg])
fs.writeFileSync(dir+'-motion.html','<!doctype html><meta charset="utf-8"><style>img{width:min(100%,1320px);display:block}</style><button onclick="play()">Replay</button> <output></output><img><script>const f='+JSON.stringify(frozen)+';let timer;function play(){clearTimeout(timer);const t=performance.now();let i=0;function step(){document.querySelector("img").src="data:image/jpeg;base64,"+f[i][1];document.querySelector("output").value=f[i][0]+" ms";i++;if(i<f.length)timer=setTimeout(step,Math.max(0,f[i][0]+t-performance.now()))}step()} play()</script>')
await btn('Day');await snap('day')
await btn('Sunset');await btn('Position');await snap('move')
for(const width of [320,864,920]){
 await p.setViewportSize({width,height:width===320?812:960})
 await btn('Light settings');await snap('compact'+width+'-0')
 await btn('Aim');await snap('compact'+width+'-1')
}
}finally{await b.close()}