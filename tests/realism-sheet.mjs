import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {plans,world} from '../src/obsidian/plans.js'
import {mkdir,writeFile} from 'node:fs/promises'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,{width:800,height:450})
 const layers=[]
 const w=308,h=198
 for(const [j,q] of plans.flat().entries()){
   const [x,z]=world(q,0,q.d*.5-(q.key==='1-11'?.804:.417))
   const {pic,state}=await page.evaluate(p=>{
     const state=window.shotCamera({pose:p,seconds:0})
     return {pic:document.querySelector('.walking canvas').toDataURL().split(',')[1],state}
   },{x,z,y:.656,i:q.i,a:q.a,pitch:-.36,outside:false})
   assert.equal(state.key,q.key)
   const data=Buffer.from(pic,'base64')
   await writeFile(dir+'/'+q.key+'.png',data)
   const left=j%6*w,top=Math.floor(j/6)*h
   const label='<svg width="308" height="23"><text x="5" y="16" font-family="Arial" font-size="13" fill="white">'+q.key+'   '+q.name+'</text></svg>'
   layers.push({input:await sharp(data).resize(w-2,173).png().toBuffer(),left,top},{input:Buffer.from(label),left,top:top+173})
 }
 assert.deepEqual(errors,[])
 await sharp({create:{width:w*6,height:h*21,channels:3,background:'#252521'}}).composite(layers).png().toFile(dir+'/all.png')
 for(let j=0;j<3;j++)await sharp(dir+'/all.png').extract({left:0,top:7*h*j,width:w*6,height:7*h}).png().toFile(dir+'/slice'+j+'.png')
 console.log(layers.length/2,'rooms')
}finally{await b.close()}
