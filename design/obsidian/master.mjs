import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const base='evidence/obsidian/',dest='design/obsidian/'
fs.writeFileSync(base+'sketch.html','<!doctype html><meta charset=utf-8><link href=sketch.css rel=stylesheet><body><script src=sketch.js></script>')
const b=await chromium.launch({channel:'msedge',timeout:120000})
try{
for(let mobile of [false,true]){
const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720}})
p.on('pageerror',console.error)
await p.goto(pathToFileURL(base+'sketch.html').href)
await p.waitForFunction(()=>window.ready)
for(let page of (mobile?['village','tower']:['village','closed','middle','tower','plan','studio','walk'])){
 await p.evaluate(k=>window.pose(...(k==='closed'?['tower',0]:k==='middle'?['tower',.5]:[k])),page)
 await p.evaluate(()=>document.fonts.ready)
 await p.screenshot({path:dest+(process.argv[2]||'v1')+(mobile?'phone':'')+page+'.png'})
}
await p.close()
}
}finally{await b.close()}