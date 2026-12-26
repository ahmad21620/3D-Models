import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,stat,writeFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'

const out=resolve(process.argv[2]||'evidence/Obsidian.glb')
const base=process.env.VESPER_URL||'http://127.0.0.1:4174'
await mkdir(dirname(out),{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,320))})
  page.on('pageerror',console.error)
  await page.goto(new URL('/?view=plan&level=1',base).href,{waitUntil:'networkidle'})
  const [download,stats]=await Promise.all([
    page.waitForEvent('download',{timeout:300000}),
    page.evaluate(async()=>{const {archive}=await import('/tests/obsidian-portable.js');return archive()})
  ])
  await download.saveAs(out)
  assert.equal((await stat(out)).size,stats.bytes)
  await writeFile(resolve(dirname(out),'export.json'),JSON.stringify(stats,null,2))
  console.log(out,stats)
}finally{await browser.close()}
