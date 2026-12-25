import * as T from 'three'
import {createServer} from 'vite'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {reflectedView}=await server.ssrLoadModule('/src/obsidian/water.js')
 const report=[]
 for(const [x,h,z] of [[-36,-.74,27],[37,.604,4]]){
   for(const lens of [new T.PerspectiveCamera(73,1.77,.035,550),new T.OrthographicCamera(-15,15,9,-9,.1,550)]){
     for(const offset of [0,.19]){
       if(offset)lens.setViewOffset(1366,768,92,-16,1150,713)
       for(let j=0;j<20;j++){
         lens.position.set(x+4*Math.sin(j*.13),h+1+j*.21,z+6)
         lens.lookAt(x,h,z)
         lens.rotateZ(offset)
         const mirror=lens.clone()
         assert.ok(reflectedView(lens,mirror,h))
         const at=new T.Vector3(x,h,z).project(mirror)
         const below=new T.Vector3(x,h-.16,z).project(mirror)
         const pole=new T.Vector3(x,h+1.23,z).project(mirror)
         assert.ok(Math.abs(at.z+1)<1e-8&&below.z< -1&&pole.z> -1&&pole.z<=1)
         const expected=new T.Vector3(x,h-1.23,z).project(lens)
         const err=Math.hypot((pole.x-expected.x)*960,(pole.y+expected.y)*540)
         assert.ok(err<1e-6)
         report.push({x,h,j,lens:lens.type,offset,err})
       }
     }
   }
 }
 await mkdir(dir,{recursive:true})
 await writeFile(dir+'/poles.json',JSON.stringify(report))
 console.log(report.length,'frames, max projected error',Math.max(...report.map(r=>r.err)))
}finally{await server.close()}
