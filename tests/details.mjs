import fs from 'node:fs'
import {chromium} from 'playwright'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const dir='evidence/review/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:300000})
try{
const p=await b.newPage({viewport:{width:1586,height:992}})
const snap=async n=>{await p.waitForTimeout(475);await p.screenshot({path:dir+'/'+n+'.png'})}
const btn=n=>p.getByRole('button',{name:n,exact:true}).click()
const slider=n=>p.getByRole('slider',{name:n,exact:true})
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
await slider('Brightness').press('Home')
for(let i=0;i<2;i++)await slider('Brightness').press('PageUp')
for(let i=0;i<5;i++)await slider('Brightness').press('ArrowUp')
assert.equal(await slider('Brightness').inputValue(),'25')
await btn('Aim')
for(let i=0;i<5;i++)await p.locator('.pin.active').press('Shift+ArrowRight')
assert.equal(await slider('Direction').inputValue(),'25')
await btn('Position')
for(let i=0;i<4;i++)await p.locator('.pin.active').press('Shift+ArrowLeft')
await snap('moved')
await p.getByLabel('Selected light',{exact:true}).selectOption({index:2})
await btn('Aim')
await slider('Direction').press('End')
await snap('sconce')
await btn('Undo')
assert.equal(await slider('Direction').inputValue(),'0')
await p.getByLabel('Selected light',{exact:true}).selectOption({index:1})
await btn('Aim')
await slider('Depth angle').press('Home')
await snap('floor')
await p.setViewportSize({width:320,height:760})
await btn('Light settings')
await p.evaluate(()=>scrollTo(0,0))
const problems=[]
await p.locator('.roomLabel').focus()
for(let i=0;i<34;i++){
 await p.keyboard.press('Tab')
 await p.waitForTimeout(50)
 const problem=await p.evaluate(()=>{
 const el=document.activeElement,rect=el.getBoundingClientRect()
 const top=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
 if(!el.contains(top)&&!top?.contains(el))return [el.getAttribute('aria-label')||el.tagName,rect.y,top?.className]
 })
 if(problem)problems.push(problem)
}
console.log('Tab obstructions',problems);fs.writeFileSync(dir+'/tab.json',JSON.stringify(problems))
await snap('focus')
assert.equal(problems.length,0)
for(const height of [568,812]){
 const page=await b.newPage({viewport:{width:320,height},hasTouch:true})
 const session=await page.context().newCDPSession(page)
 const tap=async n=>page.getByRole('button',{name:n,exact:true}).tap()
 const angle=page.getByLabel('Direction',{exact:true})
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
 await tap('Aim')
 for(let i=0;i<2;i++)await angle.press('ArrowRight')
 assert.equal(await angle.inputValue(),'2')
 await page.evaluate(()=>scrollTo(0,0))
 const target=await page.locator('.target').boundingBox()
 const x=target.x+target.width/2,y=target.y+target.height/2
 const before=await page.locator('.pin.active').boundingBox()
 const event=async(type,n)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+n*5.7,y:y+n,id:1}]})
 const shot=async n=>{await page.waitForTimeout(330);await page.screenshot({path:dir+'/small'+height+n+'.png'})}
 await shot('start')
 await event('touchStart',0)
 for(let i=1;i<=10;i++)await event('touchMove',i)
 await event('touchEnd',10)
 await shot('aim')
 console.log({height,x,y,angle:await angle.inputValue()})
 assert(+await angle.inputValue()>10)
 assert.deepEqual(before,await page.locator('.pin.active').boundingBox())
 await tap('Undo');assert.equal(await angle.inputValue(),'2')
 await shot('undo')
 await page.close()
}
for(let k of ['beam2','studio']){
 for(const [name,left,top,width,height] of [['upholstery',744,407,308,265],['pendant',585,241,222,206],['controls',1164,410,414,425]]){
 for(let v of ['ref','app'])await sharp(v==='ref'?'design/review/'+(k==='studio'?'picked':k)+'.png':'evidence/review/release/'+k+'.png').extract({left,top,width,height}).toFile(dir+'/'+k+'-'+name+'-'+v+'.png')
 }
}
}finally{await b.close()}