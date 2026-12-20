import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const dir='evidence/review/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'msedge',timeout:300000})
try{
const p=await b.newPage()
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:120000})
await p.addStyleTag({content:'html{font-size:24px!important}'})
for(const [i,name] of ['Lake House','Casa Terra','Villa Rosa'].entries()){
 if(i){
 await p.locator('.roomLabel').click()
 await p.locator('.roomOption').nth(i).click()
 await p.locator('dialog').waitFor({state:'hidden'})
 }
 for(let width of [320,425,768,920,1280,1586]){
 await p.setViewportSize({width,height:width<440?820:810})
 await p.waitForTimeout(300)
 await p.screenshot({path:dir+'/font'+width+(i?'-'+i:'')+'.png'})
const fit=await p.locator('.roomLabel').evaluate(el=>{
 const title=el.querySelector('h1'),r=el.getBoundingClientRect(),t=title.getBoundingClientRect(),tools=document.querySelector('.tools').getBoundingClientRect()
 return [title.textContent.replace(/\s+/g,' '),t.top>=r.top&&t.bottom<=r.bottom,t.right<=r.right&&t.left>=r.left,r.right<tools.left]
})
assert.deepEqual(fit,[name,true,true,true],name+' '+width)
 console.log(width,await p.evaluate(()=>{
 const get=s=>document.querySelector(s).getBoundingClientRect()
 return [get('header').right,get('.bag').right,get('.time').right,get('.roomLabel').right,get('.tools').left,get('[role=switch]').left,get('.fixturePicker').right,get('.productHeader strong').left]
 }))
}
}}finally{await b.close()}