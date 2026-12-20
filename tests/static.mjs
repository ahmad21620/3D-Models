import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'})
const page=await b.newPage({viewport:{width:1250,height:940}})
page.on('pageerror',console.log);page.on('console',m=>console.log(m.text().slice(0,2000)))
await page.goto('http://127.0.0.1:4173/',{timeout:240000})
await page.waitForTimeout(2900)
const snap=async k=>page.screenshot({path:'evidence/'+k+'.png'})
await snap('first')
const pin=page.locator('.pin.active')
if(await pin.count()){
const {x,y}=await pin.boundingBox()
await page.mouse.move(x+22,y+22);await page.mouse.down()
await page.mouse.move(x+242,y+56,{steps:10});await page.mouse.up()
await snap('first-move')
await page.mouse.move(400,540);await page.mouse.down()
await page.mouse.move(600,540,{steps:10});await page.mouse.up()
await snap('first-turn')
await page.getByText('Reset',{exact:true}).click();await page.getByText('Restore',{exact:true}).click()
await page.setViewportSize({width:320,height:590});await page.waitForTimeout(250);await snap('first-small')
}
await b.close()

