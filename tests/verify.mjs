import {chromium} from 'playwright'
import fs from 'node:fs'
import sharp from 'sharp'
const b=await chromium.launch({channel:'msedge',timeout:300000})
const p=await b.newPage()
const dir='evidence/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const shot=async n=>{await p.waitForTimeout(320);await p.screenshot({path:dir+'/'+n+'.png'})}
await p.goto('http://127.0.0.1:4173/',{timeout:120000})
await p.waitForLoadState('networkidle')
for(const width of [320,390,920,1280]){
 await p.setViewportSize({width,height:width===320?760:width===390?844:720})
 await shot('size'+width)
 if(width<400){await p.getByRole('switch').click();await shot('off'+width);await p.getByRole('switch').click()}
 if(width===920){
 const {x,y}=await p.locator('.pin.active').boundingBox()
 await p.mouse.move(x+22,y+22);await p.mouse.down();await p.mouse.move(x+104,y+43,{steps:10});await p.mouse.up()
 await shot('move920');await p.locator('[title=Undo]').click()
 }
}
const sheets=[]
for(const [i,name] of ['Sola 60','Sola 80','Vela','Arco','Teca','Lume'].entries()){
 await p.getByRole('button',{name:'View '+name,exact:true}).click()
 await p.waitForTimeout(330)
 const input=await p.locator('.sheet .drawing').screenshot()
 sheets.push({input,top:Math.floor(i/2)*165,left:(i%2)*445})
 await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'})
}
await sharp({create:{width:890,height:495,channels:3,background:'#efeeeb'}}).composite(sheets).png().toFile(dir+'/drawings.png')
await b.close()