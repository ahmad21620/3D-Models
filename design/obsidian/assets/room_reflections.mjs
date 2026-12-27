// With Vite running, capture the empty architecture for general layouts.
// --cafe includes the preset furniture for the two local reflection maps.
import {chromium} from 'playwright'
import {loadWalk} from '../../../tests/realism-camera.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const furnished=process.argv.includes('--cafe')
const n=384, h=512, w=h*2, dest='public/finishes/reflections/'
await mkdir(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:false,args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(browser,1,{width:n,height:n},null,{script:`
   window.bakePane=function([x,z,a,pitch]){
     if(current!==1)switchFloor(1)
     camera.fov=90
     camera.updateProjectionMatrix()
     Object.assign(pos,{i:1,y:0,flight:null,roof:false,outside:false,x,z,a,pitch})
     cafeGlass.visible=reception.visible=false
     world.userData.prime=()=>{}
     world.traverse(o=>{
       const m=o.material
       if(!${furnished}&&o.userData.interiorContents||m?.transparent&&m.polygonOffset||m?.polygonOffset&&!m.colorWrite)m.visible=false
       if(m)m.userData.baking=true
     })
     elapsed=0
     render()
     return renderer.domElement.toDataURL().split(',')[1]
   }`})
 await page.evaluate(async()=>{
    await Promise.all(['cafe-oak.jpg','cafe-marble.jpg','cafe-walnut.jpg','cafe-light.png','transport.png'].map(file=>{
      const img=new Image()
      img.src='/finishes/'+file
      return img.decode()
    }))
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
 const plates=[]
 const half=Math.PI*.5
 for(const [name,x,z] of furnished?[['cafe-interior',4,3],['cafe-glass',4,6]]:[['cafe',4,6],['reception',6.06,16],['arrival',33,22.6],['foyer',25,13]]){
   const faces=[]
   for(const [a,p] of [[0,0],[-half,0],[Math.PI,0],[half,0],[0,half],[0,-half]]){
     const png=await page.evaluate(args=>window.bakePane(args),[x,z,a,p])
     const pixels=await sharp(Buffer.from(png,'base64')).removeAlpha().raw().toBuffer()
     assert.equal(pixels.length,n*n*3)
     faces.push(pixels)
   }
   assert.deepEqual(errors,[])
   const rgb=Buffer.alloc(w*h*3)
   const clamp=u=>Math.min(n-1,Math.max(0,Math.floor((u+1)*n*.5)))
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const a=((i+.5)/w-.5)*Math.PI*2,b=(.5-(j+.5)/h)*Math.PI
     const X=Math.sin(a)*Math.cos(b),Y=Math.sin(b),Z=-Math.cos(a)*Math.cos(b)
     const m=Math.max(Math.abs(X),Math.abs(Y),Math.abs(Z))
     const [face,u,v]=m===Y?[4,X,Z]:m===-Y?[5,X,-Z]:m===X?[1,Z,Y]:m===-X?[3,-Z,Y]:m===Z?[2,-X,Y]:[0,X,Y]
     const from=(clamp(u/m)+n*clamp(-v/m))*3
     faces[face].copy(rgb,(i+j*w)*3,from,from+3)
   }
   plates.push([name,rgb])
 }
 for(const [name,rgb] of plates){
   await sharp(rgb,{raw:{width:w,height:h,channels:3}}).webp({quality:91}).toFile(dest+name+'.webp')
   console.log(name)
 }
}finally{await browser.close()}
