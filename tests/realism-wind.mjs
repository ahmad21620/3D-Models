// Sample the exact GLSL the WebGL renderer injects into leaves and wood.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

function review(){
 window.probe=()=>{
   const scene=district.scene,tree=scene.getObjectByName('east-verge-03')
   const materials=tree.children.map(m=>m.material)
   materials.push(scene.getObjectByName('sprays').material,scene.getObjectByName('verge').material)
   const common=materials.map(m=>{
     const template=m.isMeshBasicMaterial?T.ShaderLib.basic:m.isMeshLambertMaterial?T.ShaderLib.lambert:T.ShaderLib.standard
     const s={vertexShader:template.vertexShader,fragmentShader:template.fragmentShader,uniforms:{}}
     m.onBeforeCompile(s,renderer)
     return s.vertexShader.match(/uniform float windClock;[^}]+}/)?.[0]
   })
   if(!common[0]||!common.every(s=>s===common[0]))throw Error('Different wind fields')
   const blades=scene.getObjectByName('sward')?.material.vertexShader
   if(!blades||!blades.includes(common[0])||!blades.includes('gust(p,flex,1.)'))throw Error('Ground cover must use the shared rooted gust')
   const lab=new T.Scene()
   const geo=new T.PlaneGeometry(2,2)
   const mat=new T.ShaderMaterial({
     uniforms:{windClock:{value:0}},
     vertexShader:'void main(){gl_Position=vec4(position,1.);}',
     fragmentShader:common[0]+`
       void main(){
         float i=floor(gl_FragCoord.x);
         vec3 p=vec3(24.86,0.,-3.15);
         if(i>1.)p.y=4.8;
         if(i==4.)p.x+=4.;
         if(i==5.)p.z-=3.;
         float blade=i==1.?1.:0.;
         vec3 d=gust(p,i==3.?1.:0.,blade);
         gl_FragColor=vec4(d*4.+.5,1.);
       }`
   })
   const target=new T.WebGLRenderTarget(6,1)
   const cam=new T.Camera()
   lab.add(new T.Mesh(geo,mat))
   renderer.setRenderTarget(target)
   const dt=1/10
   const rows=[]
   for(let i=0;i<101;i++){
     mat.uniforms.windClock.value=i*dt
     renderer.render(lab,cam)
     const raw=new Uint8Array(24)
     renderer.readRenderTargetPixels(target,0,0,6,1,raw)
     rows.push(Array.from({length:6},(_,j)=>raw[4*j]-128))
   }
   renderer.setRenderTarget(null)
   geo.dispose();mat.dispose();target.dispose()
   return rows
 }
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(browser,1,undefined,undefined,{script:';('+review.toString()+')();'})
 const motion=await page.evaluate(()=>window.probe())
 const peak=values=>Math.max(...values.map(Math.abs))
 const mm=x=>Math.round(x/1020/.51*1000)
 const branch=peak(motion.map(r=>r[2]))
 const leaf=peak(motion.map(r=>r[3]-r[2]))
 const against=motion.filter(r=>r[2]*r[4]<0||r[2]*r[5]<0).length
 assert.ok(motion.every(([a,b])=>!a&&!b),'moving root')
 assert.ok(motion[0].every(a=>a===0))
 assert.ok(branch>23&&leaf>7&&leaf<branch&&against>32)
 assert.deepEqual(errors,[])
 const summary={atRest:true,fixedRoots:true,peakBranchXmm:mm(branch),peakFlutterXmm:mm(leaf),opposite:against,samples:motion.length}
 await writeFile(process.argv[2],JSON.stringify({summary,motion},null,2))
 console.log(summary)
}finally{await browser.close()}
