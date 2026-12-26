import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const rows=[]
try{
 for(let time=0;time<4;time++){
   const {page,errors}=await loadWalk(b,time,undefined,p=>p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-460))}),{script:`
   window.climate=(pose)=>{
     if(pose){
       window.shotCamera({pose,seconds:0})
     }else{
       Object.assign(pos,{x:8.58,z:10.75,a:-8.93,pitch:-.31,outside:false,i:0,flight:{cx:9.7,base:0},y:0})
       step(pos,0,0,studio.book)
       elapsed=0
       render()
     }
     const dir=s=>s.position.clone().sub(s.target.position).normalize()
     const light=district.scene.children.find(m=>m.isDirectionalLight)
     const layer=district.scene.getObjectByName('pool-water').material.uniforms
     return {png:renderer.domElement.toDataURL().split(',')[1],exposure:renderer.toneMappingExposure,
       error:Math.max(dir(sun).distanceTo(dir(light)),dir(sun).distanceTo(layer.sunDir.value)),
       direct:sun.intensity,out:light.intensity,sky:layer.lightLevel.value,
       haze:+!scene.fog.color.equals(district.scene.fog.color),
       far:scene.fog.far,mini:district.scene.fog.far,paused:path.paused}
   }
   window.clockState=()=>elapsed`})
   let previous,ev
   for(const [name,pose] of Object.entries({
     street:shots.street,lamps:{...shots.street,a:Math.PI-.46,pitch:-.02},water:shots.pier,window:shots.diagonal,
     cafe:{i:1,x:4.44,z:8.48,a:.016,pitch:-.11,outside:false,y:0},
     landing:null,enter:{...shots.entrance,x:42.01},inside:{...shots.entrance,x:41.99,outside:false},leave:{...shots.entrance,x:42.01}
   })){
     const {png,...row}=await page.evaluate(p=>window.climate(p),pose)
     const image=Buffer.from(png,'base64')
     await writeFile(out+'/'+time+'-'+name+'.png',image)
     const pixels=await sharp(image).removeAlpha().raw().toBuffer()
     let delta=0,sum=0,bright=0,dim=0
     for(let i=0;i<pixels.length;i+=3){
       const l=(pixels[i]+pixels[i+1]*2+pixels[i+2])/4
       sum+=l
       bright+=+(l>252)
       dim+=+(l<5)
       if(previous)delta+=Math.abs(previous[i+1]-pixels[i+1])
     }
     const n=pixels.length/3,mean=sum/n
     rows.push({...row,time,name,mean,bright:bright/n,dim:dim/n,delta:previous?delta/n:null})
     if(name==='enter')previous=pixels
     ev??=row.exposure
     assert.ok(row.paused&&row.haze===0&&row.error<1e-6&&Math.abs(row.far*.51-row.mini)<1e-5)
     assert.equal(row.direct,row.out)
     assert.equal(row.exposure,ev)
     assert.ok(mean>5&&bright/n<.15&&dim/n<.7&&delta/n<10,JSON.stringify(rows.at(-1)))
   }
   await page.waitForTimeout(140)
   assert.equal(await page.evaluate(()=>window.clockState()),0)
   await page.emulateMedia({reducedMotion:'reduce'})
   await page.goto(page.url().replace('paused=1','paused=0'))
   await page.waitForFunction(()=>window.clockState!==undefined,null,{timeout:45000})
   await page.waitForTimeout(220)
   assert.equal(await page.evaluate(()=>window.clockState()),0)
   await page.emulateMedia({reducedMotion:'no-preference'})
   await page.waitForFunction(()=>window.clockState()>0)
   assert.deepEqual(errors,[])
   console.log(time,rows.slice(-9).map(r=>[r.name,Math.round(r.mean),r.delta?.toFixed(2)]))
   await page.close()
 }
}finally{
 await writeFile(out+'/lighting.json',JSON.stringify(rows,null,2))
 await b.close()
}
