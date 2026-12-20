import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dir='evidence/presentation'
const views={laptop:'Laptop',desktop:'Desktop',mobile:'Phone',rooms:'Rooms',position:'Position',aim:'Aim',tablet:'Tablet',small:'Small laptop',narrow:'Small phone'}
const panels=Object.entries(views).map(([key,title])=>{
 const figures=['before','result'].map((source,index)=>{
  const data=fs.readFileSync(dir+'/'+source+'/'+key+'.png')
  const label=index?'After':'Before'
  const pixels=data.readUInt32BE(16)+' × '+data.readUInt32BE(20)
  return `<figure><figcaption>${label} <small>${pixels}</small></figcaption><img alt="${title} / ${label}" src="data:image/png;base64,${data.toString('base64')}"></figure>`
 })
 return '<section>'+figures.join('')+'</section>'
})
const buttons=Object.values(views).map(t=>'<button>'+t+'</button>').join('')
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VESPER Lighting Studio · Before and after</title>
<style>
*{box-sizing:border-box}body{margin:2vw;background:#f6f5f2;color:#151413;font:16px Arial,sans-serif}
header,nav,section,div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header{margin-bottom:20px;justify-content:space-between}h1{font-size:clamp(24px,2.4vw,36px);letter-spacing:-.05em;margin:0}
button{color:inherit;background:transparent;border:1px solid #98948e;border-radius:4px;padding:10px 12px;min-height:40px;font:inherit;cursor:pointer}
button:hover{background:#eee9e3}button[aria-pressed=true]{background:#171615;color:#fff;border-color:#171615}
div button[aria-pressed=true]{background:#ff720c;color:#111;border-color:#ff720c}
section{margin-top:22px;gap:1.6vw;align-items:flex-start;justify-content:center}
[hidden]{display:none}figure{margin:0;flex:1;min-width:0;text-align:center}img{max-width:100%;height:auto}figcaption{font-weight:bold;margin-bottom:12px}small{color:#5d5851;padding-left:9px;font-weight:400}
@media(max-width:760px){section{display:block}figure{margin-bottom:18px}}
</style>
<header><h1>VESPER / Lighting Studio</h1><div aria-label="Comparison" role="group"><button>Before</button><button>After</button><button>Side by side</button></div></header>
<nav aria-label="View">${buttons}</nav><main>${panels.join('')}</main>
<script>
function choice(selector,targets,start){
 const controls=Array.from(document.querySelectorAll(selector))
 const select=i=>{
 controls.forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
 document.querySelectorAll(targets).forEach((el,j)=>el.hidden=i<controls.length-(targets==='figure'?1:0)&&j%(targets==='figure'?2:controls.length)!==i)
 }
 controls.forEach((button,i)=>button.onclick=()=>select(i))
 select(start)
}
choice('nav button','section',0)
choice('div button','figure',2)
</script></html>`
const file=dir+'/VESPER.html'
fs.writeFileSync(file,html)
const browser=await chromium.launch({channel:'msedge',timeout:180000})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 await page.goto(pathToFileURL(file).href)
 await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(el=>el.decode())))
 for(const button of await page.locator('nav button').all()){
 await button.click()
 assert.equal(await page.locator('figure:visible').count(),2)
 }
 for(const [name,n] of [['After',1],['Before',1],['Side by side',2]]){
 await page.getByRole('button',{name,exact:true}).click()
 assert.equal(await page.locator('figure:visible').count(),n)
 }
 await page.getByRole('button',{name:'Laptop',exact:true}).click()
 await page.screenshot({path:dir+'/comparison.png'})
 console.log('All 18 full-resolution images decoded. All nine comparisons and three display options working.')
}finally{await browser.close()}