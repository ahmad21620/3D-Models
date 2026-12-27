// Compare identical cameras with and without the upper-storey rejection.
// Include the guard bands, both sides of the entrance and elevated views.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.argv[2]||'evidence/realism/overhang'
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,{width:640,height:360},null,{
   transform:s=>{
     const needle='screenUpperFloors(shell, camera.position, pos.outside)'
     assert.ok(s.includes(needle))
     return s.replace(needle,'!window.allLevels && '+needle)
   },script:`
   window.checkShell=([x,z,a,pitch,outside])=>{
     Object.assign(pos,{i:1,x,z,a,pitch,outside,y:outside?-.33:0,flight:null,roof:false})
     function shot(full){
       window.allLevels=full
       renderer.info.autoReset=false
       renderer.info.reset()
       render()
       const {calls,triangles}=renderer.info.render
       renderer.info.autoReset=true
       return {calls,triangles,png:renderer.domElement.toDataURL()}
     }
     const a0=shot(true),a1=shot(false)
     return {saved:a0.triangles-a1.triangles,calls:a0.calls-a1.calls,
       ...(a0.png!==a1.png?{before:a0.png,after:a1.png}:{})}
   }
   `})
 const data=[]
 for(const [x,z] of [[10.8,19.65],[13,19.65],[25,19.65],[26.5,20.1],[27.5,21],[29,20],[34,19],[44.1,8.83],[51,8.83],[65,8.83],[67,8.83],[66.95,2.1],[66.95,12.41],[67.15,8.83]]){
   const outside=x>42
   for(const a of outside?[0,1.57,3.14,-1.57]:[-2.2,-1.88,-1.57,-1.28]){
     for(const pitch of [-.14,.28,.91]){
       const pose=[x,z,a,pitch,outside]
       const {before,after,...result}=await page.evaluate(p=>window.checkShell(p),pose)
       if(before){
         for(const [key,png] of [['before',before],['after',after]])await writeFile(out+'/'+data.length+key+'.png',Buffer.from(png.split(',')[1],'base64'))
       }
       data.push({pose,...result,same:!before})
     }
   }
 }
 await writeFile(out+'/rows.json',JSON.stringify(data))
 console.log(data.length,'views, identical',data.filter(v=>v.same).length,'largest savings',Math.max(...data.map(v=>v.saved)),'triangles',Math.max(...data.map(v=>v.calls)),'draws')
 assert.ok(data.some(v=>v.saved>0))
 assert.deepEqual(errors,[])
 assert.deepEqual(data.filter(v=>!v.same).slice(0,5),[])
}finally{await b.close()}
