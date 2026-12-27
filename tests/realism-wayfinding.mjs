// The same Walk, with real positions at the entrance, setback and roof.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2]||'evidence/realism/wayfinding'
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,2,{width:1366,height:768},null,{script:`
 window.place=({i,x,z,a,pitch,outside=false,y=0,roof=false})=>{
   Object.assign(pos,{i,x,z,a,pitch,outside,y,flight:null,roof})
   elapsed=0;render()
   return renderer.domElement.toDataURL().split(',')[1]
 }
 `})
 const front={i:1,x:61,z:41,a:.51,pitch:.445,outside:true,y:-.33}
 const cafe={i:1,x:4,z:3.88,a:-.14,pitch:-.16}
 const poses={village:front,cafe,parking:{i:0,x:24,z:13,a:0,pitch:-.15},office:{i:3,x:2,z:3.8,a:-1.05,pitch:-.13},
   top:{i:6,x:59,z:.91,a:-.91,pitch:-.55},roof:{i:6,x:19,z:14,a:1,pitch:-.09,roof:true,y:3.78}}
 const place=async v=>Buffer.from(await page.evaluate(p=>window.place(p),v),'base64')
 const btn=page.locator('.mapInset button[aria-expanded]')
 const snap=async id=>{
   await page.waitForTimeout(250)
   await page.screenshot({path:out+'/'+id+'.png'})
   const rect=await page.locator('.mapInset').boundingBox()
   const {width,height}=page.viewportSize()
   assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+.5&&rect.y+rect.height<=height+.5,JSON.stringify(rect))
   assert.equal(await page.locator('.editHere').count(),0)
   assert.deepEqual(errors,[])
 }
 const before=await place(front)
 for(const [width,height] of [[1366,768],[390,844],[320,640],[844,390]]){
   await page.setViewportSize({width,height})
   await page.emulateMedia({reducedMotion:width>900?'no-preference':'reduce'})
   for(const [name,v] of Object.entries(poses)){
     if((width===320||height===390)&&!['village','cafe'].includes(name))continue
     await place(v)
     const id=width+'-'+name
     await snap(id)
     if(width>900)await btn.press('Enter')
     else await btn.click()
     assert.equal(await btn.getAttribute('aria-expanded'),'true')
     await snap(id+'-large')
     const index=page.locator('.mapKey')
     if(await index.count()){
       await index.press('End')
       await page.waitForFunction(()=>{const e=document.querySelector('.mapKey')
         return e.scrollHeight-e.scrollTop-e.clientHeight<2})
     }
     await page.keyboard.press('Escape')
     assert.equal(await btn.getAttribute('aria-expanded'),'false')
     assert.equal(await page.locator('.walking').count(),1)
   }
   console.log(width,'views checked')
 }
 await page.setViewportSize({width:1366,height:768})
 await page.waitForTimeout(280)
 const after=await place(front)
 for(const [id,png] of [['before',before],['after',after]])await writeFile(out+'/'+id+'.png',png)
 const raw=p=>sharp(p).removeAlpha().raw().toBuffer()
 const [a,last]=await Promise.all([raw(before),raw(after)])
 assert.equal(a.length,last.length)
 let changed=0
 for(let i=0;i<a.length;i+=3)if(Math.abs(a[i]-last[i])+Math.abs(a[i+1]-last[i+1])+Math.abs(a[i+2]-last[i+2])>75)changed++
 console.log('plaza fraction changed after all floors:',3*changed/a.length)
 assert.ok(changed<a.length/300)
}finally{await b.close()}
