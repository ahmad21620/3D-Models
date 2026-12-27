// A subpixel yaw should move a few antialiased edges, never whole patches of finish.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import sharp from 'sharp'
import {mkdir,writeFile} from 'node:fs/promises'
const dir=process.argv[2]||'evidence/realism/stability'
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{script:`
   window.jolt=({pose,offset})=>{
    Object.assign(pos,{roof:false,y:0,flight:null,outside:false},pose)
    pos.a+=offset
    elapsed=0
    render()
    return renderer.domElement.toDataURL().split(',')[1]
   }`})
 const views={}
 for(let i=0;i<7;i++)for(const [x,z,a,pitch,name] of [[8.55,19.65,0,.53,'stairs'],[13.8,19.3,-1.59,.32,'corridor'],[34,19.3,1.58,.23,'back'],[18,7.44,-1.54,.12,'wall'],[30,6.78,1.63,.32,'doors']]){
   views[name+i]={i,x,z,a,pitch}
 }
 Object.assign(views,{
   sill:{i:2,x:40.7,z:20.55,a:-2.34,pitch:-.58},
   sillTop:{i:6,x:59,z:.91,a:-.91,pitch:-.55},
   entranceGlass:{i:1,x:40,z:19,a:-2.35,pitch:-.56},
   roof:{i:6,x:10.85,z:20.1,a:-2.09,pitch:.1,roof:true,y:3.75},
   ramp:{i:0,x:55,z:8.83,a:Math.PI*.5,pitch:-.16,y:1.92},
   climb:{i:0,x:55,z:8.83,a:-Math.PI*.5,pitch:.16,y:1.92},
   lintel:{i:0,x:48.6,z:8.83,a:-1.22,pitch:.26,y:.823},
   entrance:{i:1,x:69,z:8.83,a:Math.PI*.5,pitch:-.19,y:-1/3,outside:true},
   parking:{i:0,x:12,z:19.65,a:-Math.PI*.87,pitch:.16},
   cafe:{i:1,x:4,z:2.8,a:3.1,pitch:.6},hall:shots.hall,garden:shots.garden,conference:{...shots.conference,pitch:.49},studio:{...shots.studio,pitch:.45}})
 const stats=[]
 for(const [name,pose] of Object.entries(views)){
   const grab=async offset=>Buffer.from(await page.evaluate(p=>window.jolt(p),{pose,offset}),'base64')
   const a=await grab(0),b=await grab(.000001)
   const [x,y]=await Promise.all([a,b].map(img=>sharp(img).removeAlpha().raw().toBuffer()))
   let n=0,peak=0
   const hot=new Map()
   for(let j=0;j<x.length;j+=3){
     const d=Math.max(Math.abs(x[j]-y[j]),Math.abs(x[j+1]-y[j+1]),Math.abs(x[j+2]-y[j+2]))
     if(d>24){
       const tile=Math.floor(j/3/1366/64)*100+Math.floor((j/3%1366)/64)
       hot.set(tile,(hot.get(tile)||0)+1)
       n++
       peak=Math.max(peak,hot.get(tile))
       x[j]=255;x[j+1]=0;x[j+2]=255
     }
   }
   stats.push({name,n,peak})
   if(peak>6)await sharp(x,{raw:{width:1366,height:768,channels:3}}).png().toFile(dir+'/'+name+'.png')
 }
 await writeFile(dir+'/data.json',JSON.stringify(stats))
 console.log(stats.sort((a,b)=>b.peak-a.peak).slice(0,12),errors)
 assert.deepEqual(errors,[])
 // The ceiling returns used to flip 500–770 samples per tile.
 // Also guard the vent cover and corridor skirtings independently.
 const limit=name=>/^(stairs|ramp|back[3-6]|conference)/.test(name)?15:48
 assert.deepEqual(stats.filter(r=>r.peak>limit(r.name)),[])
}finally{await b.close()}
