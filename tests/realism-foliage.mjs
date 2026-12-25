import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

// Diagnostic lighting only. Rotate the scene source, independently of camera.
// Render each frame with and without the maple to verify real glass sightlines.
function setup(){
 const tree=district.scene.getObjectByName('east-verge-03')
 const sky=district.scene.children.find(l=>l.isHemisphereLight)
 const source=district.scene.children.find(l=>l.isDirectionalLight)
 const glass=district.scene.getObjectByName('curtain-glass')
 window.pair=({pose,sun,solid=false,seconds=0})=>{
   source.position.fromArray(sun)
   source.shadow.needsUpdate=true
   // The district normally caches its shadow. For each new sun direction
   // make one shadow update through the renderer's real scene hook.
   const before=district.scene.onBeforeRender
   let dirty=true
   district.scene.onBeforeRender=function(...a){
     before.apply(this,a)
     if(dirty&&!renderer.getRenderTarget()){
       renderer.shadowMap.needsUpdate=true
       dirty=false
     }
   }
   function draw(visible,panes=true){
     tree.visible=visible
     glass.visible=panes
     const hw=window.shotCamera({pose,seconds})
     return {hw,png:renderer.domElement.toDataURL().split(',')[1]}
   }
   const frame=draw(true)
   const hidden=draw(false).png
   const noPane=solid?draw(true,false).png:null
   const repeat=draw(true).png
   district.scene.onBeforeRender=before
   return {...frame,hidden,noPane,match:repeat===frame.png,fill:sky.intensity}
 }
}
const views={"hall":{"i":2,"x":39,"z":22,"a":-1.92,"pitch":-0.04,"y":0,"outside":false},"east":{"i":3,"x":59.516,"z":18.469,"a":-2.25,"pitch":-0.115,"y":0,"outside":false},"desk":{"i":3,"x":58.1,"z":17.81,"a":-2.23,"pitch":-0.115,"y":0,"outside":false}}
const output=process.argv[2]
await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const tests=[]
try{
 for(const aa of [true,false]){
   const {page,errors}=await loadWalk(browser,1,undefined,async p=>{
     if(!aa)await p.addInitScript(()=>{
       const create=HTMLCanvasElement.prototype.getContext
       HTMLCanvasElement.prototype.getContext=function(type,opts){
         if(type==='webgl2')return create.call(this,type,{...opts,antialias:false})
         return create.call(this,type,opts)
       }
     })
   },{script:';('+setup.toString()+')();'})
   for(const [label,pose,sun,solid] of [
     ['front',shots.street,[-37,34,-74]],
     ['back',shots.street,[37,34,74]],
     ['edge',{...shots.street,a:3.49,pitch:.478},[78,13,-13]],
     ...Object.entries(views).map(([label,pose])=>[label,pose,[-37,34,-74],true])
   ]){
     const result=await page.evaluate(opts=>window.pair(opts),{pose,sun,solid})
     const {hw,match}=result
     assert.deepEqual(hw.sun,sun)
     assert.equal(hw.samples,aa?4:0)
     assert.deepEqual(hw.buffer,[1366,768])
     assert.match(hw.gpu,/HD Graphics 630/)
     assert.ok(match,label+' drift')
     const read=async s=>sharp(Buffer.from(s,'base64')).ensureAlpha().raw().toBuffer()
     const filename=label+(aa?'-4':'-1')
     await writeFile(join(output,filename+'.png'),Buffer.from(result.png,'base64'))
     const a=await read(result.png),b=await read(result.hidden),c=solid&&await read(result.noPane)
     let pixels=0,through=0,luma=0,holes=0
     for(let i=0;i<a.length;i+=4){
       if(a[i+3]<255)holes++
       if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])<=6)continue
       pixels++;luma+=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]
       if(c&&Math.abs(a[i]-c[i])+Math.abs(a[i+1]-c[i+1])+Math.abs(a[i+2]-c[i+2])>2)through++
     }
     console.log(filename,{pixels,holes,through,luma:luma/pixels})
     assert.equal(holes,0,'Canvas opacity leak in '+label)
     assert.ok(pixels>5000)
     if(solid)assert.ok(through>2000,'Glass sightline blocked')
     tests.push({filename,pixels,through,holes,luma:luma/pixels,hw,match})
   }
   const [front,back]=tests.slice(-6)
   assert.ok(back.luma-front.luma>5,'Missing transmission')
   assert.deepEqual(errors,[])
   await page.close()
 }
 await writeFile(join(output,'light.json'),JSON.stringify(tests,null,2))
}finally{await browser.close()}
