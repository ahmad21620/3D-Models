import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {plans,world} from '../src/obsidian/plans.js'
import assert from 'node:assert/strict'
const out=process.argv[2],run=Number(process.argv[3]),time=Number(process.argv[4]||1)
const views={
 17:[
 ['studio','3-0',0,2.51,.055,-.225],['workstation','3-0',0,-1.08,0,-.334,-.34],
 ['huddle','3-17',0,2.12,-.17,-.18],['board','5-4',.05,2.61,.192,-.219],
 ['library','2-1',0,2.53,-.16,-.17],['cycle','0-1',0,2.51,-.14,-.27],
 ['utility','0-6',0,2.57,.108,-.14],['garage','0-10',0,2.13,-.78,-.18]
 ],
 16:[
 ['west','2-10',-8.28,-4.21,-2.19,-.08],
 ['east','2-10',8.65,-4.18,2.23,-.111],
 ['seat','2-10',3.64,-1.68,Math.PI+.34,-.16,-.423],
 ['reading','2-10',-5.19,.8,-.81,-.24,-.41],
 ['sofa','2-10',3.93,1.75,.025,-.169],
 ['pot','2-10',-.95,.02,1.92,-.697,-.49],
 ['centre','2-10',0,3.01,.04,-.118]
 ],
 15:[
 ['cafe','1-0',0,2.52,.07,-.195],
 ['coffee','1-0',-.59,1.14,-1.13,-.11],
 ['from-seat','1-0',-1.6,-1.55,2.32,-.17,-.41],
 ['reception','1-5',0,2.75,.01,-.092],
 ['checkin','1-5',1.33,.79,.69,-.21,-.415],
 ['staff','1-5',-.69,-1.58,Math.PI,-.13,-.36],
 ['forum','1-7',0,3.37,.04,-.08],
 ['back-row','1-7',3.92,2.23,-.04,.02,-.39],
 ['foyer','1-5',0,3.64,0,-.08],
 ['portal','1-0',0,3.7,0,-.09]
 ]
}
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,time,undefined,undefined,{
  // Seat-eye studies place the camera over an occupied seat. No production collision bypass.
  transform:s=>s,script:'window.framing=(p)=>{Object.assign(pos,p,{flight:null});elapsed=0;render();return [camera.position.toArray(),renderer.info.render.triangles]}'
 })
 const stats=[]
 for(const [name,key,u,v,angle,pitch,y=0] of views[run]){
   const [i,j]=key.split('-').map(Number),q=plans[i][j],[x,z]=world(q,u,v)
   const pose={x,z,i,key,outside:false,y,a:q.a+angle,pitch}
   const [data,eye,tri]=await page.evaluate(p=>{
     if(!p.y)window.shotCamera({pose:p,seconds:0})
     const [eye,tri]=window.framing(p)
     return [document.querySelector('.walking canvas').toDataURL().split(',')[1],eye,tri]
   },pose)
   assert.ok(Math.abs(eye[1]-1.62-y)<.001)
   await writeFile(out+'/'+name+'.png',Buffer.from(data,'base64'))
   stats.push({name,pose,eye,tri})
 }
 assert.deepEqual(errors,[])
 console.log(stats.length,'viewpoints checked')
 await writeFile(out+'/frames.json',JSON.stringify(stats,null,2))
}finally{await b.close()}
