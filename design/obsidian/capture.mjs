import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const base='evidence/obsidian/',dest='design/obsidian/'
fs.writeFileSync(base+'sketch.html','<!doctype html><meta charset=utf-8><link href=sketch.css rel=stylesheet><body><script src=sketch.js></script>')
const b=await chromium.launch({channel:'msedge',timeout:120000})
try{
for(const k of process.argv.slice(2).length?process.argv.slice(2):['A','B','C']){
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',console.error)
 await p.goto(pathToFileURL(base+'sketch.html').href+'#'+k)
 await p.waitForFunction(()=>window.ready)
 const snap=async n=>{await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({path:dest+k+n+'.png'})}
 await snap(0)
 await p.mouse.move(770,535);await p.mouse.down();await p.mouse.move(698,535,{steps:5});await p.mouse.up()
 await snap(1)
 await p.locator(k==='C'?'#go':'button[data-i="0"]').click()
 await p.mouse.move(700,20);await snap(2)
 await p.locator(k==='C'?'#next':'button[data-i="4"]').click();await snap(3)
 await p.close()
}
}finally{await b.close()}