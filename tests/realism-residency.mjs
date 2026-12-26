import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
function counters(){
 const gl=WebGL2RenderingContext.prototype
 window.traffic={compile:0,textureUploads:0,vertexBytes:0,submissions:0,allocations:0,storage:0}
 const counts=window.traffic
 for(const name of ['compileShader','bufferData','bufferSubData','texStorage2D','texStorage3D','texSubImage2D','texSubImage3D','compressedTexSubImage2D']){
   const fn=gl[name]
   gl[name]=function(...p){
     if(name==='compileShader')counts.compile++
     else if(name.startsWith('buffer')){
       counts.submissions++
       const data=p[name==='bufferData'?1:2]
       counts.vertexBytes+=typeof data==='number'?data:p[4]?p[4]*data.BYTES_PER_ELEMENT:data.byteLength
     }else if(name.startsWith('texStorage')){
       const [target,levels,format,width,height,depth=1]=p
       const size=({[this.R8]:1,[this.RG8]:2,[this.RGBA16F]:8,[this.RGBA32F]:16,[this.RGB8]:3,[this.DEPTH_COMPONENT16]:2})[format]||4
       counts.allocations++
       for(let n=0;n<levels;n++)counts.storage+=Math.max(1,width>>n)*Math.max(1,height>>n)*size*depth*(target===this.TEXTURE_CUBE_MAP?6:1)
     }else counts.textureUploads++
     return fn.apply(this,p)
   }
 }
}
try{
 const {page,errors}=await loadWalk(b,1,undefined,p=>p.addInitScript(counters),{script:`
   window.track=p=>{
     renderer.info.autoReset=false
     renderer.info.reset()
     const s=window.shotCamera({pose:p,seconds:0})
     return {level:current,world:world.uuid,shadow:sun.shadow.map.texture.uuid,programs:renderer.info.programs.length,...renderer.info.memory,
       ...renderer.info.render,...window.traffic,buffer:s.buffer,gpu:s.gpu}
   }
   // Add one count per rasterized fragment, before alpha and depth rejection.
   // Preserve the production vertex deformation, instance ranges and culling.
   window.overlap=p=>{
     window.shotCamera({pose:p,seconds:0})
     const {width:w,height:h}=renderer.domElement
     const buf=new T.WebGLRenderTarget(w,h,{depthBuffer:false})
     const pixels=new Uint8Array(w*h*4),fn=renderer.renderBufferDirect
     const materials=new Map()
     renderer.renderBufferDirect=function(c,s,g,m,o){
       if(!o.userData.vegetation&&!['sprays','verge'].includes(o.name))return
       if(!materials.has(m)){
         const overlay=m.clone()
         overlay.defines={...m.defines}
         overlay.transparent=true;overlay.depthTest=false;overlay.alphaToCoverage=false
         overlay.blending=T.AdditiveBlending;overlay.forceSinglePass=true
         overlay.customProgramCacheKey=()=>m.customProgramCacheKey()+'-layers-'+o.name
         const prior=m.onBeforeCompile
         overlay.onBeforeCompile=(shader,r)=>{
           prior.call(m,shader,r)
           shader.fragmentShader='void main(){gl_FragColor=vec4(1./255.,0.,0.,1.);}'
         }
         materials.set(m,overlay)
       }
       fn.call(this,c,s,g,materials.get(m),o,null)
     }
     renderer.setRenderTarget(buf)
     renderer.setClearColor(0,0)
     renderer.render(district.scene,district.camera)
     renderer.readRenderTargetPixels(buf,0,0,w,h,pixels)
     renderer.setRenderTarget(null)
     renderer.renderBufferDirect=fn
     buf.dispose()
     for(const m of materials.values())m.dispose()
     let any=0,sum=0,peak=0
     for(let i=0;i<pixels.length;i+=4){const x=pixels[i];any+=+(x>0);sum+=x;peak=Math.max(x,peak)}
     return {any,sum,peak,layers:sum/any}
   }`})
 const data=[]
 for(let j=0;j<3;j++)for(const p of [shots.street,shots.entrance,shots.conference,shots.garden,shots.diagonal,shots.studio]){
   const row=await page.evaluate(p=>window.track(p),p)
   assert.match(row.gpu,/HD Graphics 630/)
   data.push(row)
 }
 const overlap=[]
 for(const p of [shots.street,shots.planter])overlap.push(await page.evaluate(p=>window.overlap(p),p))
 await writeFile(dir+'/traffic.json',JSON.stringify({data,overlap},null,2))
 console.log(overlap,data[11],data.at(-1))
 assert.ok(overlap.every(r=>r.any&&r.layers>=1))
 for(const [j,row] of data.slice(12).entries()){
   const prev=data[j+6]
   for(const k of ['world','shadow','programs','geometries','textures','compile','textureUploads','storage'])assert.equal(row[k],prev[k],k)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
