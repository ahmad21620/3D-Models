// Run against the local Vite application. All six faces come from the
// actual district. The capture camera stays out of Walk.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir} from 'node:fs/promises'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const dir='public/finishes/reflections'
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{script:`
   window.capture=async()=>{
     const {makeDistrict}=await import('/src/obsidian/districtWorld.js')
     const {plots}=await import('/src/obsidian/model.js')
     const local=makeDistrict(renderer,1,undefined,0,true)
     await Promise.all(['finishes/montorfano.webp','finishes/deck.jpg','finishes/reflections/streets.webp','stone.webp'].map(url=>{const img=new Image();img.src='/'+url;return img.decode()}))
     const scene=local.scene
     const root=scene.children[0]
     const sites=root.children.filter(c=>c.userData.site!==undefined)
     const size=256
     const target=new T.WebGLCubeRenderTarget(size,{colorSpace:T.SRGBColorSpace})
     const cube=new T.CubeCamera(.05,450,target)
     // Do not feed probes, translucent glass or distant sky into each other.
     // The live shader supplies sky and water outside the baked geometry.
     scene.traverse(m=>{
       if(m.material?.transparent||m.name==='sward'||m.renderOrder===99||m.isPoints||
          m.material?.uniforms?.reflectTex&&m.name!=='asphalt')m.visible=false
     })
     const old=renderer.autoClear,pending=renderer.shadowMap.needsUpdate
     renderer.autoClear=true
     renderer.setClearColor(0,0)
     const out=[]
     for(let i=0;i<plots.length;i++){
       const [x,z]=plots[i]
       for(const s of sites)s.visible=s.userData.site!==i
       cube.position.set(x,i?2.16:3.72,z)
       renderer.shadowMap.needsUpdate=true
       cube.update(renderer,scene)
       for(let face=0;face<6;face++){
         const raw=new Uint8Array(size*size*4)
         renderer.readRenderTargetPixels(target,0,0,size,size,raw,face)
         let s=''
         for(let n=0;n<raw.length;n+=8192)s+=String.fromCharCode(...raw.subarray(n,n+8192))
         out.push([i,face,btoa(s)])
       }
     }
     renderer.shadowMap.needsUpdate=pending
     renderer.autoClear=old
     target.dispose()
     local.dispose()
     return out
   }`})
 const faces=await page.evaluate(()=>window.capture())
 assert.deepEqual(errors,[])
 assert.equal(faces.length,24)
 for(const [id,face,url] of faces){
   const data=Buffer.from(url,'base64')
   if(face<2||face>=4)assert.ok(data.some((x,i)=>i%4===3&&x>0))
   await sharp(data,{raw:{width:256,height:256,channels:4}}).webp({quality:89,alphaQuality:96}).toFile(dir+'/'+id+'-'+face+'.webp')
 }
 console.log('Captured',faces.length,'local faces')
}finally{await b.close()}
