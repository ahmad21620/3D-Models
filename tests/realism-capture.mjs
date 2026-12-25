// npm run dev -- --host 127.0.0.1 --port 4174 --strictPort
// node tests/realism-capture.mjs evidence/realism/01/baseline
// Each pass has a fresh browser context, default book and fixed scene clock.
// Time-stepped video is for visual comparisons. Do not infer frame rate from it.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import {settings,shots,approach,loadWalk} from './realism-camera.mjs'

const root=process.argv[2]
assert.ok(root,'Supply a new capture directory')
const file=(...names)=>path.join(root,...names)
assert.ok(!fs.existsSync(root),'Use a new directory to preserve previous runs')
const {width,height}=settings.viewport
const fps=12
const frames=approach(fps)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu'],timeout:120000})
const report={settings,shots,fps,frames:[],comparison:[],runs:[],chrome:browser.version(),
  commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()}
const log=()=>fs.writeFileSync(file('capture.json'),JSON.stringify(report,null,2))
const expected=process.env.VESPER_GPU||'HD Graphics 630'

async function compare(a,b,name){
 const [x,y]=await Promise.all([a,b].map(p=>sharp(p).removeAlpha().raw().toBuffer()))
 assert.equal(x.length,width*height*3)
 assert.equal(y.length,x.length)
 let sum=0,large=0,max=0
 for(let i=0;i<x.length;i++){
   const d=Math.abs(x[i]-y[i])
   sum+=d
   if(d>8)large++
   if(d>max)max=d
 }
 const mae=sum/x.length,ratio=large/x.length
 report.comparison.push({name,mae,ratio,max})
 assert.ok(mae<.3&&ratio<.002,name+' diverged: '+JSON.stringify({mae,ratio,max}))
}
function movie(){
 const bin=process.env.FFMPEG||chromium.executablePath().replace(/chromium-\d+[\\/].*$/, 'ffmpeg-1013/ffmpeg-win64.exe')
 const ff=spawn(bin,['-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
  '-an','-vcodec','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','5M',file('approach.webm')],
  {stdio:['pipe','ignore','inherit'],windowsHide:true})
 const finished=once(ff,'close')
 finished.catch(()=>{})
 ff.stdin.on('error',e=>console.error('Video input failed',e.message))
 return {
   async add(bytes){if(!ff.stdin.write(bytes))await Promise.race([once(ff.stdin,'drain'),finished.then(()=>{throw Error('Encoder exited')})])},
   async close(){ff.stdin.end();assert.equal((await finished)[0],0,'VP9 encoder failed')}
 }
}

async function draw(page,pose,seconds,moving,format){
 const {state,image}=await page.evaluate(opts=>{
   const state=window.shotCamera(opts)
   const canvas=document.querySelector('.walking canvas')
   return {state,image:opts.format?canvas.toDataURL(opts.format,.95).split(',')[1]:null}
 },{pose,seconds,moving,format})
 assert.ok(state.gpu.includes(expected),state.gpu)
 assert.equal(state.fov,settings.fov)
 assert.deepEqual(state.buffer,[width,height])
 assert.ok(state.samples>=2)
 assert.ok(Math.abs(state.yaw-pose.a)<1e-6&&Math.abs(state.pitch-pose.pitch)<1e-6)
 if(!moving)assert.ok(Math.hypot(state.position[0]-pose.x,state.position[1]-pose.y-settings.eye,state.position[2]-pose.z)<1e-6)
 return {state,pixels:image&&Buffer.from(image,'base64')}
}
async function capture(time,pass){
 const label=time===1?'day':'sunset',dir=file(label+'-'+pass)
 fs.mkdirSync(dir,{recursive:true})
 const {page,errors,loadMs}=await loadWalk(browser,time)
 const record={label,pass,loadMs,views:{}}
 report.runs.push(record)
 const save=async(name,pixels)=>{
   const here=path.join(dir,name+'.png')
   fs.writeFileSync(here,pixels)
   if(pass===2)await compare(file(label+'-1',name+'.png'),here,label+' '+name)
   else{
     const channels=(await sharp(pixels).stats()).channels
     assert.ok(channels.slice(0,3).some(c=>c.stdev>12),name+' may be blank')
   }
 }
 try{
   for(const [name,pose] of Object.entries(shots)){
     await draw(page,pose,0,false,null)
     const {state,pixels}=await draw(page,pose,0,false,'image/png')
     assert.equal(state.preset,time)
     assert.equal(state.key,pose.key||'outside')
     record.views[name]=state
     await save(name,pixels)
   }
   console.log(label,pass,'static poses',Object.keys(record.views).length,record.views.street.gpu)
   const video=time===1&&pass===1?movie():null
   let prior='outside',crossings=0
   try{
     for(let i=0;i<frames.length;i++){
       const {pose,name,seconds,last}=frames[i]
       const moving=i>0
       const keep=last||i===0||frames[i+1]?.name!==name||i===fps||i===3*fps
       const {state,pixels}=await draw(page,pose,seconds,moving,video?'image/jpeg':null)
       assert.equal(state.key,pose.x>=42?'outside':'concourse')
       if(prior!==state.key)crossings++
       const changed=prior!==state.key
       prior=state.key
       if(video)await video.add(pixels)
       if(time===1&&pass===1)report.frames.push({name,seconds,xyz:state.position,yaw:state.yaw,pitch:state.pitch,key:state.key})
       if(keep||changed){
         const data=await page.evaluate(()=>document.querySelector('.walking canvas').toDataURL().split(',')[1])
         await save('move-'+i+'-'+name,Buffer.from(data,'base64'))
       }
     }
     assert.equal(crossings,2)
     record.crossings=crossings
   }finally{if(video)await video.close()}
   const returned=await draw(page,shots.entrance,0,true,'image/png')
   assert.equal(returned.state.key,'outside')
   await compare(path.join(dir,'entrance.png'),returned.pixels,label+' return '+pass)
   assert.deepEqual(errors,[])
   console.log(label,pass,'motion frames',frames.length,'crossings',crossings,'errors',errors.length)
 }finally{log();await page.close()}
}

try{
 for(const pass of [1,2])for(const time of [1,2])await capture(time,pass)
 const a=await sharp(file('day-1','conference.png')).raw().toBuffer()
 const b=await sharp(file('sunset-1','conference.png')).raw().toBuffer()
 assert.ok(!a.equals(b),'Lighting presets produced an identical room')
 assert.ok(fs.statSync(file('approach.webm')).size>100000)
 report.passed=true
 log()
 console.log('Passed comparisons',report.comparison.length,'worst mean error',Math.max(...report.comparison.map(c=>c.mae)))
}finally{await browser.close()}
