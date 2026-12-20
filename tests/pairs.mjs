import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import sharp from 'sharp'
const b=await chromium.launch({channel:'msedge',timeout:300000})
const p=await b.newPage({viewport:{width:1660,height:1140}})
const dir='evidence/'+process.argv[2]
for(const f of fs.readdirSync(dir).filter(n=>n.endsWith('.html')&&n!=='motion.html')){
 await p.goto(pathToFileURL(dir+'/'+f).href)
 await p.locator('label[for=size]').click()
 for(let id of ['a','b']){await p.locator('label[for='+id+']').click()
 const image=p.locator(id==='a'?'.accepted img':'.live img')
 if(!await image.isVisible())throw Error(f)
 }
 await p.locator('label[for=size]').click()
 await p.locator('label[for=both]').click()
 await sharp(await p.screenshot()).resize(870).toFile(dir+'/'+f+'.jpg')
 console.log(f)
}
await b.close()
