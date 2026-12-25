import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
function hook(){
 const orig=new Map()
 const gl=renderer.getContext()
 const dest=new Uint8Array(4)
 const sync=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,dest)
 window.probe=async (pose,mode)=>{
   const state=window.shotCamera({pose,seconds:0})
   world.traverse(m=>{
     const mat=m.material
     if(!mat?.isMeshStandardMaterial)return
     if(!orig.has(mat))orig.set(mat,[mat.onBeforeCompile,mat.customProgramCacheKey()])
     const [build,key]=orig.get(mat)
     mat.customProgramCacheKey=()=>key+'test'+mode
     mat.onBeforeCompile=function(s,r){
       build.call(this,s,r)
       if(mode==='swatch')s.fragmentShader=s.fragmentShader.replace(/texture\(finishBase,uvw\).rgb/g,'vec3(.62)').replace(/texture\(finishDetail,uvw\).rgb/g,'vec3(.5,.5,.5)')
       if(mode==='flat')s.fragmentShader=s.fragmentShader.replace(/void main\(\) \{[\s\S]+$/,'void main(){ gl_FragColor=vec4(0.5); }')
     }
     mat.needsUpdate=true
   })
   const frame=()=>{render();sync()}
   frame();frame()
   const times=[]
   for(let j=0;j<7;j++){
     await new Promise(resolve=>requestAnimationFrame(resolve))
     const t=performance.now()
     frame()
     times.push(+(performance.now()-t).toFixed(2))
   }
   return {times,state,err:gl.getError(),median:times.slice().sort((a,b)=>a-b)[3]}
 }
}
try{
 const {page,errors}=await loadWalk(browser,1,undefined,undefined,{script:';('+hook.toString()+')();'})
 const data=[]
 for(const key of ['conference','studio'])for(const m of ['full','swatch','flat','full']){
   const result=await page.evaluate(([pose,m])=>window.probe(pose,m),[shots[key],m])
   assert.match(result.state.gpu,/HD Graphics 630/)
   assert.deepEqual(errors,[])
   console.log(key,m,result.median)
   data.push({key,m,...result})
 }
 await writeFile(process.argv[2],JSON.stringify(data,null,2))
}finally{await browser.close()}
