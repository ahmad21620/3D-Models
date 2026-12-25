import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const script=`
 const diagnostic={value:0},seen=new WeakSet()
 const submit=renderer.render.bind(renderer)
 renderer.render=(s,c)=>{
   s.traverse(mesh=>{
     const m=mesh.material
     if(!m||m.transparent||!m.colorWrite||seen.has(m)||!m.isMeshStandardMaterial&&!m.isMeshBasicMaterial&&!m.isMeshLambertMaterial)return
     seen.add(m)
     const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
     m.customProgramCacheKey=()=>key+'-edge-inspection'
     m.onBeforeCompile=function(shader,r){
       previous.call(this,shader,r)
       shader.uniforms.testEdgePass=diagnostic
       const f=shader.fragmentShader
       shader.fragmentShader='uniform float testEdgePass;\\n'+f.slice(0,f.lastIndexOf('}'))+
       'if(testEdgePass>0.5){float k=testEdgePass<1.5?.09:1.-exp(-.065/gl_FragCoord.w);gl_FragColor.rgb=vec3(k); } }'
     }
   })
   submit(s,c)
 }
 window.edgeView=({pose,mode})=>{
   diagnostic.value=mode
   const grab=()=>renderer.domElement.toDataURL().split(',')[1]
   const state=window.shotCamera({pose,seconds:0,moving:false})
   const image=grab()
   const walk=window.shotCamera({pose,seconds:0,moving:true})
   return {state,walk,image,same:image===grab()}
 }`
const poses={street:shots.street,planter:shots.planter,entry:shots.entrance,waiting:{i:1,x:31.5,z:16.5,a:1.05,pitch:-.19,y:0,outside:false},rails:{i:2,x:8.55,z:18.66,a:-.23,pitch:.16,y:0,outside:false},mullions:shots.mullions,conference:shots.conference}
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,p=>p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))}),{script})
 const rows=[]
 const extent=process.argv.includes('--short')?1:4
 for(const [name,view] of Object.entries(poses)){
   for(const mode of [1,2,0])for(let i=-extent;i<=extent;i++){
     const pose={...view,a:view.a+i*.006}
     const {image,...row}=await page.evaluate(opts=>window.edgeView(opts),{pose,mode})
     const id=name+'-'+mode+'-'+(i+extent)
     await writeFile(dir+'/'+id+'.png',Buffer.from(image,'base64'))
     for(const state of [row.state,row.walk]){
       assert.deepEqual(state.buffer,[1366,768])
       assert.equal(state.samples,4)
       assert.match(state.gpu,/HD Graphics 630/)
     }
     rows.push({id,...row})
     if(!row.same)console.log(id,'motion difference')
   }
   console.log(name)
 }
 await writeFile(dir+'/edges.json',JSON.stringify(rows,null,2))
 assert.deepEqual(errors,[])
 assert.ok(rows.every(r=>r.same))
}finally{await b.close()}
