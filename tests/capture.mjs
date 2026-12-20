import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'msedge',timeout:300000})
const page=await browser.newPage()
page.on('pageerror',console.log);page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,800))})
for(const [width,height] of [[1586,992],[1265,720],[320,760],[390,844],[920,720]]){
await page.setViewportSize({width,height})
if(width===1586)await page.goto('http://127.0.0.1:4173/')
await page.waitForTimeout(width===1586?1250:220)
await page.screenshot({path:'evidence/studio-'+width+'.png'})
}
await browser.close()
