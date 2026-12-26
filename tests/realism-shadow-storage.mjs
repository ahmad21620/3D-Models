import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const data={}
try{
 for(const mode of ['rgba','red']){
   const {page,errors}=await loadWalk(b,1,undefined,p=>p.addInitScript(()=>{
       window.attachments=[]
       const gl=WebGL2RenderingContext.prototype,init=gl.texImage2D
       gl.texImage2D=function(...args){
         if(args.length===9&&args[3]===2048&&args[4]===2048&&args[8]===null)window.attachments.push(args[2])
         return init.apply(this,args)
       }
     }),{
     transform:src=>{
       if(mode==='red')return src
       const body=src.replace(/attachDepth\(sun\.shadow,\s*true\)/,'attachDepth(sun.shadow,false)')
       assert.notEqual(body,src)
       return body
     },
     script:`
      window.checkShadow=pose=>{
        window.shotCamera({pose,seconds:0})
        const maps=[...levelsInUse.values()].map(({shadow:{map}})=>[map.width,map.height,map.texture.format===T.RedFormat,map.depthTexture.type])
        return {maps,png:renderer.domElement.toDataURL().split(',')[1]}
      }`
   })
   await page.waitForTimeout(500)
   const results=data[mode]={}
   for(const [name,pose] of Object.entries({...shots,west:{...shots.studio,x:8.55,z:18.9,a:0},east:{...shots.studio,x:40.45,z:18.9,a:0}})){
     const {maps,png}=await page.evaluate(p=>window.checkShadow(p),pose)
     const file=Buffer.from(png,'base64')
     assert.equal(maps.length,7)
     assert.ok(maps.every(([w,h,r])=>w===2048&&h===w&&r===(mode==='red')))
     results[name]=createHash('sha256').update(file).digest('hex')
     await writeFile(dir+'/'+mode+'-'+name+'.png',file)
   }
   const storage=await page.evaluate(red=>{
     const gl=WebGL2RenderingContext
     return window.attachments.filter(id=>id===(red?gl.R8:gl.RGBA8)).length
   },mode==='red')
   assert.equal(storage,7)
   console.log(mode,storage,'targets',storage*2048*2048*(mode==='red'?1:4),'logical bytes')
   assert.deepEqual(errors,[])
   await page.close()
 }
 assert.deepEqual(data.rgba,data.red)
 console.log(Object.keys(data.red).length,'paired renders pixel-identical')
}finally{
 await writeFile(dir+'/pairs.json',JSON.stringify(data,null,2))
 await b.close()
}
