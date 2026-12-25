import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {floorPosition,floorHeight} from '../src/obsidian/site.js'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,p=>p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))}),{script:`
   const glazing=[]
   district.scene.traverse(m=>{if(m.material?.uniforms?.probe)glazing.push(m)})
   window.probesReady=()=>glazing.length===4&&glazing.every(g=>g.material.uniforms.weight.value===1)
   window.glassTest=(pose,mode)=>{
     for(const g of glazing){
       g.visible=mode!=='clear'
       g.material.uniforms.weight.value=+(mode!=='sky')
     }
     cafeGlass.visible=mode!=='clear'
     const state=window.shotCamera({pose,seconds:0})
     return {state,glass:glazing.map(g=>g.count),pic:renderer.domElement.toDataURL().split(',')[1]}
   }`})
 await page.waitForFunction(()=>window.probesReady(),null,{timeout:10000})
 const lot=(x,z,a,pitch=.12,height=.22)=>{
   const [u,v]=floorPosition(x,z)
   return {i:1,outside:true,x:u,z:v,a,pitch,y:floorHeight(height)}
 }
 const inside=(x,z,a,pitch=-.11)=>({i:1,x,z,a,pitch,outside:false,y:0})
 const views={
   lake:lot(-29,20,0,.24),terra:lot(6,32.2,0,.21),rosa:lot(41,6.83,0,.067,0),
   side:lot(47.7,-.85,Math.PI*.5,.23),dining:lot(-37.5,20.18,-.19,.17),
   rear:lot(-37,3.8,Math.PI,.28),tower:{...shots.entrance,x:66,pitch:.186},
   fromHall:inside(4.44,8.48,.016),cafe:inside(4,5.5,0,-.13),
   screen:inside(4.65,1.08,Math.PI-.28),office:shots.studio,upper:shots.diagonal
 }
 const stats=[]
 for(const [name,pose] of Object.entries(views)){
   const raw=[]
   for(const mode of ['clear','sky','live']){
     const {state,glass,pic}=await page.evaluate(([p,m])=>window.glassTest(p,m),[pose,mode])
     assert.equal(state.samples,4)
     assert.match(state.gpu,/HD Graphics 630/)
     assert.equal(glass.filter(n=>n===6).length,3)
     const img=Buffer.from(pic,'base64')
     await writeFile(out+'/'+name+(mode==='live'?'':'-'+mode)+'.png',img)
     raw.push(await sharp(img).removeAlpha().raw().toBuffer())
   }
   function compare(a,b){
     let pixels=0
     for(let i=0;i<a.length;i+=3)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])pixels++
     return pixels
   }
   const glazing=compare(raw[0],raw[2]),local=compare(raw[1],raw[2])
   console.log(name,glazing,local)
   const step={...pose}
   // Stay on the same pavement or inside the same room while stepping
   // along the image plane. Frozen time isolates parallax from gusts.
   const stride=pose.outside?.46:name==='office'?-.26:.26
   step.x+=Math.cos(pose.a)*stride
   step.z-=Math.sin(pose.a)*stride
   const other=await page.evaluate(p=>window.glassTest(p,'live'),step)
   assert.equal(other.state.samples,4)
   const image=Buffer.from(other.pic,'base64')
   const parallax=compare(raw[2],await sharp(image).removeAlpha().raw().toBuffer())
   assert.ok(parallax>50000,name+' static camera image')
   await writeFile(out+'/'+name+'-step.png',image)
   stats.push({name,glazing,local,pose,step,parallax})
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/checks.json',JSON.stringify(stats,null,2))
 for(const row of stats.slice(0,7))assert.ok(row.local>75&&row.glazing>200,row.name)
 for(const row of stats.slice(7,10))assert.ok(row.glazing>15000,row.name)
}finally{await b.close()}
