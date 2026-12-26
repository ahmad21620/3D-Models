// Rebuild the dry asphalt reflection field against the local Vite server.
// One 160 px upper hemisphere every 6 village units on each road.
// Map Y+ to the centre of an octahedral square. No cube seams or atlasing
// derivatives in the road shader. Leave a four-texel guard inside each cell.
import {chromium} from 'playwright'
import {loadWalk} from '../../../tests/realism-camera.mjs'
import {floorPosition,floorHeight,eyeHeight} from '../../../src/obsidian/site.js'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const n=128,tile=160,atlas=tile*8
const data=Buffer.alloc(atlas*atlas*3)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(browser,1,{width:n,height:n},null,{script:`
   window.bakeRoad=function([x,z,a,pitch,y]){
     if(current!==1)switchFloor(1)
     camera.fov=90
     camera.updateProjectionMatrix()
     Object.assign(pos,{i:1,y,flight:null,roof:false,outside:true,x,z,a,pitch})
     elapsed=0
     render()
     return renderer.domElement.toDataURL().split(',')[1]
   }`})
 await page.waitForLoadState('networkidle')
 const half=Math.PI*.5
 for(const [across,at,lo,hi,start] of [[true,9,-21,54,0],[true,-28,-54,54,14],[false,-19,-38,25,33],[false,22,-38,38,45]]){
   const count=Math.ceil((hi-lo)/6)
   for(let j=0;j<=count;j++){
     const mid=lo+(hi-lo)*j/count
     const [x,z]=floorPosition(across?mid:at,across?at:mid)
     const faces=[]
     for(const [a,p] of [[0,0],[-half,0],[Math.PI,0],[half,0],[0,half]]){
       const png=await page.evaluate(args=>window.bakeRoad(args),[x,z,a,p,floorHeight(.198)-eyeHeight])
       const pixels=await sharp(Buffer.from(png,'base64')).removeAlpha().raw().toBuffer()
       assert.equal(pixels.length,n*n*3)
       faces.push(pixels)
     }
     assert.deepEqual(errors,[])
     const clamp=u=>Math.min(n-1,Math.max(0,Math.floor((u+1)*n*.5)))
     const ox=((start+j)%8)*tile,oy=Math.floor((start+j)/8)*tile
     for(let v=0;v<tile;v++)for(let u=0;u<tile;u++){
       const a=(u+.5-tile*.5)/(tile-8),b=(v+.5-tile*.5)/(tile-8)
       const X=a+b,Z=b-a,Y=Math.abs(1-Math.abs(X)-Math.abs(Z))
       const m=Math.max(Math.abs(X),Y,Math.abs(Z))
       const [side,U,V]=m===Y?[4,X,Z]:m===X?[1,Z,Y]:m===-X?[3,-Z,Y]:m===Z?[2,-X,Y]:[0,X,Y]
       const from=(clamp(U/m)+n*clamp(-V/m))*3
       faces[side].copy(data,((oy+v)*atlas+ox+u)*3,from,from+3)
     }
   }
   console.log(at,count+1)
 }
 await sharp(data,{raw:{width:atlas,height:atlas,channels:3}}).blur(.59).webp({quality:89}).toFile('public/finishes/reflections/streets.webp')
}finally{await browser.close()}
