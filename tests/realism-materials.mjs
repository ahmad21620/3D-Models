// A 1.5 m sample board illuminated face-on and across the grain. Use the
// production materials and lighting hooks, then test a binary glTF round trip.
import {chromium} from 'playwright'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {loadWalk,shots} from './realism-camera.mjs'

const out=process.argv[2]
await mkdir(out,{recursive:true})
const file=name=>join(out,name)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
async function run(){
 const {T,renderer}=window.sampleStage
 const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
 const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
 const {RoundedBoxGeometry}=await import('/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js')
 const {portableFinishes,projectFinish}=await import('/src/obsidian/portableFinishes.js')
 const {texture,prepareSurfaces,finishPixels}=await import('/src/obsidian/surfaces.js')
 const {finishes,finish}=await import('/src/obsidian/finishLibrary.js')
 const {glassware}=await import('/src/obsidian/instruments.js')
 const {daylight,prepareTransport}=await import('/src/obsidian/daylight.js')
 if(!await prepareTransport())throw Error('Missing daylight bake')
 const {plans}=await import('/src/obsidian/plans.js')
 const {kit}=await import('/src/obsidian/model.js')
 const {object}=await import('/src/obsidian/objects.js')
 if(!await prepareSurfaces())throw Error('Missing source surfaces')
 const samples=[
  ['bark','#816449',.007],['soil','#70543a',.003],['concrete','#bdb3a3',.002],['veneer','#a2734e',.0025],
  ['linen','#395751',.018],['powder','#474e52',.0018],['steel','#b3aba3',.001],['glass','#f5fbfb',.002]
 ]
 const bank=portableFinishes()
 const board=async mode=>{
   const live=new T.Group()
   for(const [index,[type,tint,bevel]] of samples.entries()){
     const id=finish[type]
     const plate=new RoundedBoxGeometry(.34,.295,type==='glass'?.008:.044,3,bevel)
     const mat=mode==='file'?bank.get(id,tint):type==='glass'?glassware():new T.MeshStandardMaterial({color:tint})
     let part
     if(mode==='file')part=new T.Mesh(projectFinish(plate,id),mat)
     else{
       mat.userData.finishID=id
       part=new T.InstancedMesh(plate,mat,1)
       part.setMatrixAt(0,new T.Matrix4())
     }
     part.position.set(((index%4)-1.5)*.381,.172-.344*Math.floor(index/4),0)
     part.name=type
     part.userData={bevel}
     live.add(part)
   }
   if(mode==='file'){
     const glb=await new GLTFExporter().parseAsync(live,{binary:true})
     const loaded=(await new GLTFLoader().parseAsync(glb,'')).scene
     const download=document.createElement('a')
     download.href=URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}))
     download.download='swatches.glb'
     download.click()
     return loaded
   }
   texture(live)
   if(mode==='walk'||mode==='editor')daylight(live,plans[3][1],1,mode==='walk',[])
   return live
 }
 const lab=new T.Scene(),eye=new T.PerspectiveCamera(36,1366/768,.02,15)
 lab.background=new T.Color(0xebe9e5)
 const lamp=new T.DirectionalLight('white',2.24)
 const sky=new T.HemisphereLight(0xfffdfa,0xd7d9de,1.63)
 lab.add(sky,lamp)
 const support=new T.Group()
 support.add(new T.Mesh(new T.BoxGeometry(1.59,.738,.024),new T.MeshStandardMaterial({color:0x9d9790})))
 for(let i=0;i<5;i++){
   const line=new T.Mesh(new T.BoxGeometry(.012,.354,.004),new T.MeshStandardMaterial({color:0x524b46}))
   line.position.set(.457+i*.053,-.171,.013)
   support.add(line)
 }
 lab.add(support)
 const inventory={}
 for(const mode of ['neutral','walk','editor','file'])inventory[mode]=await board(mode)
 const info=[]
 inventory.file.traverse(m=>{
   if(!m.isMesh)return
   const {map,normalMap,roughnessMap,metalness,roughness,userData,ior,transmission}=m.material
   const id=userData.finishID
   const width=map?.image?.width
   let ranges
   if(width){
     const {rgb,nr}=finishPixels(id)
     const range=(values,channel)=>{
       let low=255,high=0
       for(let i=channel;i<values.length;i+=4){low=Math.min(low,values[i]);high=Math.max(high,values[i])}
       return high-low
     }
     ranges=[range(rgb,1),range(nr,0),range(nr,1),range(nr,2)]
   }
   info.push({name:m.name,id,bevel:m.userData.bevel,physical:finishes[id],width,base:map?.colorSpace,norm:normalMap?.colorSpace,
     rough:roughnessMap?.colorSpace,metalness,roughness,ior,transmission,ranges})
 })
 const variants=[]
 for(const t of ['chair','car','bike','arm','sofa','pod']){
   for(let color=0;color<6;color++){
     const group=new T.Group(),batch=kit(group)
     object(batch,{t,x:0,z:0,id:'probe',color})
     batch.finish()
     const ids=group.children.flatMap(m=>Array.from(m.userData.finishes))
     variants.push({t,color,ids:[...new Set(ids)],signature:ids.join('')})
   }
 }
 window.renderBoard=(mode,grazing)=>{
   const board=inventory[mode]
   const x=mode==='walk'?15:0
   board.position.set(x,1.27,mode==='walk'?3:0)
   lab.add(board)
   support.position.copy(board.position)
   support.position.z-=.054
   lamp.position.set(...(grazing?[5,.19,.48]:[-.47,1,1.6]))
   eye.position.copy(board.position)
   eye.position.z+=1.38
   renderer.render(lab,eye)
   lab.remove(board)
   return renderer.domElement.toDataURL().split(',')[1]
 }
 return {info,variants}
}
try{
 const {page,errors}=await loadWalk(browser,1,undefined,undefined,{script:'window.sampleStage={T,renderer};'})
 const hw=await page.evaluate(pose=>window.shotCamera({pose,seconds:0}),shots.conference)
 assert.match(hw.gpu,/HD Graphics 630/)
 assert.equal(hw.samples,4)
 const download=page.waitForEvent('download',{timeout:75000}); download.catch(()=>{})
 const result=await page.evaluate(run)
 await (await download).saveAs(file('swatches.glb'))
 assert.equal(result.info.length,8)
 const contrast={}
 for(const mode of ['neutral','walk','editor','file'])for(const grazing of [false,true]){
   const id=mode+(grazing?'-edge':'')
   const png=Buffer.from(await page.evaluate(o=>window.renderBoard(...o),[mode,grazing]),'base64')
   await writeFile(file(id+'.png'),png)
   await sharp(png).greyscale().png().toFile(file(id+'-grey.png'))
   const variation=[]
   for(let j=0;j<8;j++){
     const x=Math.round(683+(j%4-1.5)*330),y=Math.round(384+((j>>2)-.5)*299)
     const raw=await sharp(png).extract({left:x-112,top:y-100,width:224,height:200}).greyscale().raw().toBuffer()
     const mean=raw.reduce((a,b)=>a+b,0)/raw.length
     const sd=Math.sqrt(raw.reduce((s,x)=>s+(x-mean)**2,0)/raw.length)
     variation.push([+mean.toFixed(2),+sd.toFixed(2)])
   }
   contrast[id]=variation
 }
 const {info,variants}=result
 for(const m of info){
   assert.ok(m.bevel>0)
   if(m.id===10){assert.equal(m.ior,1.51);assert.ok(m.transmission>.9);continue}
   assert.equal(m.width,512)
   assert.equal(m.base,'srgb')
   assert.equal(m.norm,'')
   assert.equal(m.rough,'')
   assert.ok(m.ranges.every(r=>r>1),JSON.stringify(m))
 }
 for(const v of variants){
   assert.equal(v.signature,variants.find(u=>u.t===v.t).signature)
   assert.ok(v.ids.includes(['bike','car'].includes(v.t)?5:3))
 }
 assert.deepEqual(errors,[])
 await writeFile(file('comparison.json'),JSON.stringify({hw,info,variants:variants.map(({signature,...v})=>v),contrast,errors},null,2))
 console.log('Verified GLB, maps and variants',info.map(m=>[m.name,m.ranges]),contrast.neutral)
}finally{await browser.close()}
