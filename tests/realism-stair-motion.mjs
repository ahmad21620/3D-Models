// Run against the dev server. Keep each exposure on the actual Walk path.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,{width:480,height:270},null,{
 transform:src=>{
   const s=src.replace(/if\s*\(shaft\s*&&\s*pos.z\s*<\s*17.6\s*&&\s*!renderer/,'if(!window.full && shaft && pos.z < 17.6 && !renderer')
     .replace(/const hiddenExit\s*=/,'const hiddenExit = !window.full && ')
   assert.ok(s.includes('!window.full && shaft'))
   return s
 },
 script:`
 const gl=renderer.getContext()
 const bytes=gl.drawingBufferWidth*gl.drawingBufferHeight*4
 const rgb=new Uint8Array(bytes),ref=new Uint8Array(bytes)
 window.scan=([base,cx,x,z,a,pitch,reset])=>{
   const absX=cx+x
   if(reset)Object.assign(pos,{i:base,x:absX,z,y:0,flight:{base,cx},roof:false,outside:false})
   let n=Math.max(1,Math.ceil(Math.hypot(absX-pos.x,z-pos.z)/.06))
   while(n>0){step(pos,(absX-pos.x)/n,(z-pos.z)/n,studio.book);n--}
   if(Math.hypot(absX-pos.x,z-pos.z)>.001)throw Error('route '+JSON.stringify(pos))
   pos.a=a;pos.pitch=pitch;elapsed=0
   function draw(all,buf){
     window.full=all
     render()
     gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buf)
   }
   draw(true,ref)
   draw(false,rgb)
   let dark=0,sum=0,different=0
   for(let j=0;j<bytes;j+=4){
     const value=rgb[j]+rgb[j+1]+rgb[j+2]
     if(value<16)dark++
     sum+=value
     if(Math.abs(value-ref[j]-ref[j+1]-ref[j+2])>30)different++
   }
   const first=base===2&&cx===9.7||different>15||4*dark/bytes>.08?renderer.domElement.toDataURL().split(',')[1]:null
   return {first,dark:dark*4/bytes,mean:sum*4/(3*bytes),different,floor:current,h:rise[current]+camera.position.y}
 }
 `})
 const data=[],bad=[]
 for(const base of [2,0,1,3,4,5,6])for(const cx of [9.7,39.4]){
  const path=[]
  for(const s of [-1,1]){
    for(const z of [17.96,17.74,17.56,16.3,14,12,11,9.7])path.push([s*1.1,z,-.11*s,-.23*s])
    for(const x of [1.1,.51,.08,.001,-.001,-.08,-.51,-1.1])path.push([s*x,9.7,s*(Math.PI/2-x*.93),.17*s])
    for(const z of [11,12.7,14.4,16,17.5,17.65,17.91])path.push([-s*1.1,z,Math.PI+.17,.26*s])
  }
  for(const [k,p] of path.entries()){
   const pose=[base,cx,...p,k===0]
   const {first,...info}=await page.evaluate(p=>window.scan(p),pose)
   const row={n:data.length,pose,...info}
   const error=row.different>15||row.dark>.08
   if(error)bad.push(row)
   if(first&&bad.length<24)await writeFile(out+'/'+row.n+'.png',Buffer.from(first,'base64'))
   data.push(row)
  }
  console.log(base,cx,'frames',data.length,'anomalies',bad.length,Math.max(...data.map(x=>x.dark)),Math.max(...data.map(x=>x.different)))
  await writeFile(out+'/rows.json',JSON.stringify(data))
  assert.deepEqual(errors,[])
 }
 assert.equal(bad.length,0,JSON.stringify(bad.slice(0,2)))
}finally{await b.close()}
