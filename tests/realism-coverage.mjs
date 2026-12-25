// Compare the real crown at several projected sizes against supersampled
// cutouts. Run in Chrome on the test PC with the Vite server on port 4174.
import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

function review(){
 const source=district.scene.getObjectByName('east-verge-03')
 const gl=renderer.getContext()
 const cache=new Map()
 const photo=new T.PerspectiveCamera(42,1,.05,480)
 window.silhouette=({dist,angle,mode,size,msaa,offset=0})=>{
   if(!source)throw Error('Missing crown')
   const key=mode+'-'+size+'-'+msaa
   if(!cache.has(key)){
     const scene=new T.Scene()
     scene.background=new T.Color(0)
     scene.onBeforeRender=district.scene.onBeforeRender
     const target=new T.WebGLRenderTarget(size,size,{samples:msaa})
     for(const m of source.children){
       if(m.material.name==='maple-bark')continue
       const mat=m.material.clone()
       const preserve=mode==='preserve'||mode==='combined'
       const dither=mode==='a2c'||mode==='combined'
       mat.alphaToCoverage=!!mat.alphaTest&&dither
       mat.customProgramCacheKey=()=>key+mat.name
       mat.onBeforeCompile=(s,r)=>{
         if(preserve)m.material.onBeforeCompile(s,r)
         // Neutralise every lit colour without changing opacity or shape.
         s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.rgb=vec3(1.);')
       }
       scene.add(new T.Mesh(m.geometry,mat))
     }
     cache.set(key,{scene,target})
   }
   const {scene,target}=cache.get(key)
   photo.position.set(-1.35+dist*Math.sin(angle),2.25,dist*Math.cos(angle))
   photo.lookAt(-1.35,6.85,0)
   photo.setViewOffset(size,size,offset*size/512,0,size,size)
   renderer.setRenderTarget(target)
   renderer.render(scene,photo)
   const samples=gl.getParameter(gl.SAMPLES)
   const data=new Uint8Array(size*size*4)
   renderer.readRenderTargetPixels(target,0,0,size,size,data)
   renderer.setRenderTarget(null)
   const w=512,k=size/w
   const raw=new Uint8Array(w*w)
   for(let y=0;y<w;y++)for(let x=0;x<w;x++){
     let sum=0
     for(let j=0;j<k;j++)for(let i=0;i<k;i++)sum+=data[4*((size-1-y*k-j)*size+x*k+i)]
     raw[y*w+x]=Math.round(sum/(k*k))
   }
   const pieces=[]
   for(let i=0;i<raw.length;i+=4096)pieces.push(String.fromCharCode(...raw.subarray(i,i+4096)))
   return {samples,image:btoa(pieces.join(''))}
 }
}
const out=process.argv[2]
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const tests=[]
try{
 const {page,errors}=await loadWalk(browser,1,undefined,undefined,{script:';('+review.toString()+')();'})
 const hw=await page.evaluate(pose=>window.shotCamera({pose,seconds:0}),shots.street)
 assert.equal(hw.samples,4)
 assert.match(hw.gpu,/HD Graphics 630/)
 const area=p=>p.reduce((s,v)=>s+v/255,0)
 const abs=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i])/255,0)
 for(const [dist,angle] of [[15,0],[24,1.15],[49,2.4],[87,4.2]]){
   const capture=async (mode,msaa,size=512,offset=0)=>{
     const {samples,image}=await page.evaluate(o=>window.silhouette(o),{dist,angle,mode,size,msaa,offset})
     assert.equal(samples,msaa)
     const raw=Buffer.from(image,'base64')
     if(!offset)await sharp(raw,{raw:{width:512,height:512,channels:1}}).png().toFile(join(out,[dist,mode,msaa,size].join('-')+'.png'))
     return raw
   }
   const ideal=await capture('hard',0,2048)
   const shifted=await capture('hard',0,2048,.25)
   const target=area(ideal)
   assert.ok(target>1000)
   for(const [mode,msaa] of [['hard',0],['preserve',0],['hard',4],['a2c',4],['combined',4]]){
     const a=await capture(mode,msaa),b=await capture(mode,msaa,512,.25)
     const change=a.reduce((s,v,i)=>s+Math.abs((b[i]-v)-(shifted[i]-ideal[i]))/255,0)
     const pct=s=>Number((s*100/target).toFixed(2))
     tests.push({dist,angle,mode,msaa,area:Math.round(target),bias:pct(area(a)-target),error:pct(abs(a,ideal)),shiftError:pct(change)})
   }
 }
 assert.deepEqual(errors,[])
 for(const row of tests){
   if(row.mode==='preserve'||row.mode==='combined')assert.ok(Math.abs(row.bias)<2,row.dist+'m canopy area')
   if(row.mode!=='combined')continue
   for(const base of tests.filter(t=>t.dist===row.dist&&t.msaa===4&&t!==row)){
     assert.ok(row.error<base.error&&row.shiftError<base.shiftError,'Filter regressed against '+base.mode)
   }
 }
 console.table(tests)
 await writeFile(join(out,'coverage.json'),JSON.stringify({hw,tests,errors},null,2))
}finally{await browser.close()}
