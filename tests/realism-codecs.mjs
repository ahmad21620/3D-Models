import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const root='evidence/realism/23/codecs/'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const reference={},stats=[]
try{
 for(const mode of ['source','lossless','ktx']){
   const {page,errors,loadMs}=await loadWalk(b,1,undefined,async p=>{
     p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(-320))})
     await p.route('**/models/obsidian/*.glb',r=>{
       const key=r.request().url().split('/').pop()
       return r.fulfill({path:root+(mode==='source'?'source':key.includes('chair')?'lossless':mode)+'-'+key,contentType:'model/gltf-binary'})
     })
     if(mode!=='ktx')return
     await p.route(/\/src\/obsidian\/models\.js(?:\?.*)?$/,async r=>{
       const response=await r.fetch(),src=await response.text()
       const inject=`
         if('${mode}'==='ktx'&&key==='field-maple'){
            const {KTX2Loader}=await import('/node_modules/three/examples/jsm/loaders/KTX2Loader.js')
            const {WebGLRenderer}=await import('/node_modules/three/build/three.module.js')
            const gpu=new WebGLRenderer()
            const ktx=new KTX2Loader().setTranscoderPath('/node_modules/three/examples/jsm/libs/basis/').detectSupport(gpu)
            gpu.dispose();gpu.forceContextLoss()
            loader.setKTX2Loader(ktx)
         }`
       const body=src.replace(/loader\.setMeshoptDecoder\(MeshoptDecoder\);?/,'$&'+inject)
          .replace('2400','25000').replace(/catch\s*\{/,'catch(e){ console.error(String(e));')
       assert.ok(body.includes('loader.setKTX2Loader'))
       await r.fulfill({response,body})
     })
   },{script:`
   window.codecShot=pose=>{
     const state=window.shotCamera({pose,seconds:0})
     const leaf=district.scene.getObjectByName('field-maple-maple-shoot')
     const map=leaf?.material.map
     return {png:renderer.domElement.toDataURL().split(',')[1],format:map?.format,bytes:map?.isCompressedTexture?map.mipmaps.reduce((a,m)=>a+m.data.byteLength,0):map?.image.width*map?.image.height*4*4/3,state}
   }`})
   await page.waitForTimeout(500)
   for(const [name,pose] of Object.entries({tree:shots.street,leaf:{...shots.street,x:34+19.36/.51,z:18+6.85/.51,a:-1.55,pitch:.79},chair:shots.conference})){
     const {png,...row}=await page.evaluate(p=>window.codecShot(p),pose)
     assert.ok(row.format,mode+' missing imported tree')
     const image=Buffer.from(png,'base64')
     await writeFile(root+mode+'-'+name+'.png',image)
     const raw=await sharp(image).removeAlpha().raw().toBuffer()
     reference[name]??=raw
     let total=0,large=0,max=0
     for(let i=0;i<raw.length;i+=3){
       const d=Math.max(...[0,1,2].map(j=>Math.abs(raw[i+j]-reference[name][i+j])))
       total+=d;large+=+(d>16);max=Math.max(max,d)
     }
     console.log(mode,name,row.format,Math.round(row.bytes),max,large)
     stats.push({mode,name,...row,loadMs,max,large,mean:total*3/raw.length})
     if(mode==='lossless')assert.equal(max,0)
   }
   assert.deepEqual(errors,[])
   await page.close()
 }
}finally{await b.close();await writeFile(root+'comparison.json',JSON.stringify(stats,null,2))}
