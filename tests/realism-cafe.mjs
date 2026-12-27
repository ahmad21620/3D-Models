// Capture the real Walk renderer at eye level, without moving through furniture.
import {loadWalk} from './realism-camera.mjs'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=process.argv[2]
assert.ok(out)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:false,args:['--enable-gpu']})
try{
 for(const mode of process.argv.slice(3).length?process.argv.slice(3):['1']){
   const mobile=mode==='mobile'
   const {page,errors}=await loadWalk(browser,mobile?1:Number(mode),mobile?{width:390,height:844}:{width:1920,height:1080})
   await page.evaluate(async()=>{
     await Promise.all(['cafe-oak.jpg','cafe-marble.jpg','cafe-walnut.jpg','cafe-light.png','transport.png'].map(file=>{
       const img=new Image()
       img.src='/finishes/'+file
       return img.decode()
     }))
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   })
   const metadata={}
   for(const [name,x,z,a,pitch] of [
     ['cafe',4.48,1.52,3.14,-.24],['reference',2.91,.39,3.32,-.241],['seating',4.48,1.52,2.38,-.37],
     ['bar',4.48,2.1,4.52,-.17],['window',4.08,5.1,.19,-.15],
     ['hall',4.08,8.35,0,-.12],['tables',4.48,4.12,.88,-.36]
   ]){
     const result=await page.evaluate(pose=>{
       const info=window.shotCamera({pose,seconds:0})
       return {info,image:document.querySelector('canvas').toDataURL().split(',')[1]}
     },{i:1,outside:false,x,z,a,pitch,y:0})
     metadata[name]=result.info
     assert.equal(result.info.samples,4)
     assert.deepEqual(result.info.buffer,mobile?[390,844]:[1920,1080])
     await writeFile(out+'/'+mode+'-'+name+'.png',Buffer.from(result.image,'base64'))
   }
   assert.deepEqual(errors,[])
   await writeFile(out+'/'+mode+'.json',JSON.stringify(metadata,null,2))
   console.log(mode,metadata.cafe.gpu)
   await page.close()
 }
}finally{await browser.close()}
