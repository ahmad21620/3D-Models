// Inspect real Walk buffers with the same eye and the same scene under a fixed clock.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {loadWalk,shots} from './realism-camera.mjs'
import sharp from 'sharp'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const name=f=>join(out,f)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
function setup(){
 const tree=district.scene.getObjectByName('east-verge-03')
 if(!tree){window.treeError='No imported specimen';return}
 window.specimen=()=>{
   const structure=tree.children.map(({geometry:g,material:m})=>{
     const weight=g.getAttribute('_bend')
     const arr=weight?.array
     return {name:m.name,normal:m.normalMap?.image.width,roughness:m.roughnessMap?.image.width,
       triangles:g.index.count/3,uv:g.attributes.uv.count,vertices:g.attributes.position.count,
       anchored:arr?.filter(w=>!w).length,bend:arr?.some(w=>w>0),valid:arr?.every(w=>w>=0&&w<=1)}
   })
   const p=tree.position.toArray()
   return {structure,p,scale:tree.scale.x}
 }
 window.clay=(kind,angle)=>{
   const scene=new T.Scene()
   const camera=new T.OrthographicCamera(-12.4,12.4,7,-7,.01,60)
   const focus=new T.Vector3(-1.35,5.25,.25)
   camera.position.copy(focus).add(new T.Vector3(22*Math.cos(angle),0,22*Math.sin(angle)))
   camera.lookAt(focus)
   const light=new T.DirectionalLight(0xfff9f2,1.88)
   light.position.set(-5,9,-4)
   scene.add(light,new T.HemisphereLight(0xfffdf7,0xb0a591,1.49))
   for(const {geometry,material} of tree.children){
     if(kind==='wood'&&material.name!=='maple-bark')continue
     const mat=new T.MeshStandardMaterial({color:0xbdb7aa,roughness:.92,side:material.side})
     if(material.alphaTest){
       // Retain the cutout boundary. Suppress every visible texture and tint.
       mat.map=material.map
       mat.alphaTest=material.alphaTest
       mat.onBeforeCompile=shader=>{
         shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.a *= texture2D(map, vMapUv).a;')
       }
     }
     scene.add(new T.Mesh(geometry,mat))
   }
   renderer.render(scene,camera)
   const image=renderer.domElement.toDataURL().split(',')[1]
   for(const obj of scene.children)obj.material?.dispose()
   return image
 }
}
function pose(x,z,target,pitch){
 return {x:34+(24.86-3)/.51+x,z:18+(-3.15+10)/.51+z,i:1,outside:true,y:-.27/.51,a:Math.atan2(x-target,z),pitch}
}
const coords={collar:pose(-1.52,0,-.31,.79),street:shots.street,trunk:pose(-1.405,-.35,-.19,.105),base:pose(-.88,-1.34,-.13,-.75),
 up:pose(-2.32,-1.09,-.96,1.045),fork:pose(.68,-1.88,-.9,.85),back:pose(-.34,1.22,-.23,-.04)}
try{
 const {page,errors,loadMs}=await loadWalk(browser,1,undefined,undefined,{script:';('+setup.toString()+')();'})
 const result=await page.evaluate(()=>window.specimen?.())
 assert.ok(result,'Imported maple missing')
 const {structure,p,scale}=result
 assert.deepEqual(p,[24.86,0,-3.15])
 assert.equal(scale,.51)
 assert.equal(structure.length,3)
 for(const part of structure){
   assert.equal(part.vertices,part.uv)
   if(part.name!=='maple-leaf')assert.ok(part.normal>=1024&&part.roughness>=512)
   if(part.name!=='maple-bark')assert.ok(part.anchored>0&&part.bend&&part.valid)
 }
 result.shots={}
 async function capture(label,pose,moving=false,seconds=0){
   const {hw,img}=await page.evaluate(({pose,moving,seconds})=>{
     const hw=window.shotCamera({pose,moving,seconds})
     return {hw,img:document.querySelector('.walking canvas').toDataURL().split(',')[1]}
   },{pose,moving,seconds})
   assert.match(hw.gpu,/HD Graphics 630/)
   assert.deepEqual(hw.buffer,[1366,768])
   assert.equal(hw.samples,4)
   const png=Buffer.from(img,'base64')
   if(label){
     result.shots[label]=hw
     await writeFile(name(label+'.png'),png)
   }
   return png
 }
 for(const [label,pose] of Object.entries(coords)){
   const a=await capture(label,pose),b=await capture(null,pose)
   assert.ok(a.equals(b),label)
 }
 const still=await capture('still',shots.street)
 assert.ok(!still.equals(await capture('bent',shots.street,false,.86)))
 assert.ok(still.equals(await capture(null,shots.street,false,0)))
 for(const kind of ['wood','clay']){
   const frames=[]
   for(let n=0;n<4;n++){
     const source=await page.evaluate(([mode,a])=>window.clay(mode,a),[kind,n*Math.PI/2])
     const original=Buffer.from(source,'base64')
     const input=await sharp(original).flatten({background:'#edece9'}).extract({left:299,top:0,width:768,height:768}).png().toBuffer()
     await writeFile(name(kind+n+'.png'),input)
     frames.push({input,left:(n%2)*768,top:Math.floor(n/2)*768})
   }
   await sharp({create:{width:1536,height:1536,channels:3,background:'#edece9'}}).composite(frames).png().toFile(name(kind+'.png'))
 }
 assert.deepEqual(errors,[])
 console.log('Eye-height views, 4 rotations, anchored weights, rest and sway',structure,loadMs)
 await writeFile(name('checks.json'),JSON.stringify({...result,errors,loadMs},null,2))
}finally{await browser.close()}
