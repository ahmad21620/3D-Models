import {chromium} from 'playwright'
import {loadWalk,shots,approach} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,async p=>{
   await p.route(/\/src\/obsidian\/spatialBatches\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/function update\([^)]*\)\s*\{/,'$& if(globalThis.noClip)all=true;')
       .replace(/function aperture\([^)]*\)\s*\{/,'$& if(globalThis.noClip)return restore;')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
   await p.route(/\/src\/obsidian\/slabVisibility\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/function behindSlab\([^)]*\)\s*\{/,'$& if(globalThis.noClip)return false;')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
   await p.route(/\/src\/obsidian\/visibility\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/function seeSite\([^)]*\)\s*\{/,'$& if(globalThis.noClip)return true;')
       .replace(/function seesOverhang\([^)]*\)\s*\{/,'$& if(globalThis.noClip)return true;')
       .replace(/part.visible\s*=/,'part.visible = globalThis.noClip||')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
   await p.route(/\/src\/obsidian\/visibleRooms\.js(?:\?.*)?$/,async r=>{
     const response=await r.fetch(),src=await response.text()
     const body=src.replace(/const clip\s*=/,'const clip = !globalThis.noClip && ')
     assert.notEqual(body,src)
     await r.fulfill({response,body})
   })
 },{
 script:`
 window.occlusion=(pose,depth)=>{
   pos.roof=false
   window.shotCamera({pose,seconds:0})
   const wall=world.getObjectByName('solid-wall-depth')
   wall.visible=depth
   window.noClip=!depth
   let info
   if(pose.terrace){
     Object.assign(pos,pose.terrace,{i:6,roof:true,y:3.75,flight:null,outside:false})
     render()
   }else info=window.shotCamera({pose,seconds:0})
   return {count:world.userData.rooms.reduce((n,r)=>n+(r.group.visible?r.contents.filter(m=>m.visible).length:0),0),png:renderer.domElement.toDataURL().split(',')[1],info}
 }`})
 const stats=[]
 const lobby=[[2.91,.39],[4.48,1.52],[4.48,3.8],[4.08,5.1],[4.08,8.35],[.52,7.3],[6.58,7.29]]
 const returnViews=[[8.55,19.65],[13.7,6.7],[10.72,19.65]]
 const mezzanine=returnViews.flatMap(([x,z])=>[0,.62,1.57,2.1,3.14,3.88,4.71,5.51].map((a,j)=>({
   i:2,x,z,a,pitch:[.3,-.25,.04,.57,-.19,.41,.38,-.1][j],outside:false,y:0
 })))
 const poses=[...mezzanine,...lobby.flatMap(([x,z])=>[0,1.4,2.77,3.78,4.52,5.93].map((a,j)=>({
     i:1,x,z,a,pitch:[.71,-.25,.04,.57,-.19,.41][j],outside:false,y:0
   }))),...approach(2).filter((v,i)=>i%4===0&&v.pose.x>42.2).map(v=>v.pose),...Array.from({length:6},(_,i)=>({...shots.studio,x:13.7,z:6.7+i*2.35,a:.32,pitch:-.11})),...Object.values(shots),
   ...[0,1.57,-1.57,3.14,-2.09,.47].map(a=>({...shots.mullions,terrace:{x:10.85,z:20.1,a,pitch:-.39}}))]
 for(const pose of poses){
   const counts=[]
   const render=async d=>{
     const {count,png}=await page.evaluate(([p,d])=>window.occlusion(p,d),[pose,d])
     counts.push(count)
     return Buffer.from(png,'base64')
   }
   const plain=await render(false),depth=await render(true)
   const png=out+'/'+stats.length
   let delta=0,peak=0
   if(!plain.equals(depth)){
     const pixels=buf=>sharp(buf).raw().toBuffer()
     const a=await pixels(plain),b=await pixels(depth)
     for(let i=0;i<a.length;i++)if(a[i]!==b[i]){delta++;peak=Math.max(peak,Math.abs(a[i]-b[i]))}
     await writeFile(png+'-before.png',plain)
     await writeFile(png+'-after.png',depth)
   }
   stats.push({pose,delta,peak,counts})
 }
 await writeFile(out+'/checks.json',JSON.stringify(stats,null,2))
 console.log(stats.length,stats.map(x=>[x.delta,...x.counts]))
 assert.deepEqual(errors,[])
 assert.ok(stats.some(s=>s.counts[0]>s.counts[1]),'Both sides of the comparison used the same visibility path')
 assert.ok(stats.every(s=>s.delta===0))
}finally{await b.close()}
