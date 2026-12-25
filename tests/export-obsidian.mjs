// Run against the local Vite server. A new browser context always uses the
// default building, without reading or mutating the designer's saved project.
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.goto(new URL('/',process.env.VESPER_URL||'http://127.0.0.1:4174/').href)
 const download=page.waitForEvent('download',{timeout:180000})
 download.catch(()=>{})
 const model=await page.evaluate(async()=>{
   const {hallway}=await import('/src/obsidian/Walk.jsx')
   const {curtainWall}=await import('/src/obsidian/curtainWall.js')
   const {levels,rise,plans}=await import('/src/obsidian/plans.js')
   const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
   const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
   const T=await import('/node_modules/three/build/three.module.js')
   const scene=new T.Scene()
   scene.name='Obsidian'
   const materials=new Map(),geometries=new Map()
   const matrix=new T.Matrix4(),color=new T.Color()
   const glass=new T.MeshStandardMaterial({color:0x9dc4d3,transparent:true,opacity:.22,roughness:.14,side:T.DoubleSide})
   const maps={}
   for(const name of ['walnut','stone','linen','wool']){
     const image=new Image()
     image.src='/'+name+'.webp'
     await image.decode()
     const c=document.createElement('canvas');c.width=c.height=512
     const ctx=c.getContext('2d')
     ctx.drawImage(image,0,0,512,512)
     const frame=ctx.getImageData(0,0,512,512),d=frame.data
     let mean=0
     for(let i=0;i<d.length;i+=4)mean+=d[i+1]/262144
     for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=221+(d[i+1]-mean)*1.3
     ctx.putImageData(frame,0,0)
     maps[name]=new T.CanvasTexture(c)
     maps[name].colorSpace=T.SRGBColorSpace
   }
   let parts=0
   function material(c,lit,leaf){
     const key=c.getHexString()+':'+lit+':'+leaf
     if(!materials.has(key)){
       const metal=['bb8956','ba9975','292a2a','625f59'].includes(c.getHexString())
       const m=new T.MeshStandardMaterial({color:c.clone(),metalness:metal?.67:0,roughness:metal?.32:.71,side:leaf?T.DoubleSide:T.FrontSide})
       const id=c.getHexString()
       if(['5c3b28','ae7346','97643d','623a24','b68559','c4966e','cb9f78','bf9069','a67a52','814f33','805536'].includes(id))m.map=maps.walnut
       if(['b3aa99','bdad94','b7aa93','a59176','827c71'].includes(id))m.map=maps.stone
       if(['395751','ae5a39','bca789','393639','7b8862','6c8191'].includes(id))m.map=maps.linen
       if(['958571','b2a390'].includes(id))m.map=maps.wool
       if(lit){m.emissive.copy(c);m.emissiveIntensity=.9}
       materials.set(key,m)
     }
     return materials.get(key)
   }
   for(let i=0;i<levels.length;i++){
     const storey=hallway(i,scene,{},2,true)
     storey.position.y=rise[i]
     storey.name=levels[i]
     for(const {group,q} of storey.userData.rooms)group.name=q.key+' '+q.name
     const batches=[]
     storey.traverse(o=>{
       o.userData={}
       if(o.isPoints||o.isMesh&&o.material.transparent&&!o.isInstancedMesh)o.visible=false
       if(o.isInstancedMesh)batches.push(o)
     })
     for(const mesh of batches){
       const g=mesh.geometry
       const key=g.name+g.type+'-'+JSON.stringify(g.parameters)+'-'+g.attributes.position.count+'-'+g.attributes.position.getZ(0)
       g.deleteAttribute('finishIndex')
       if(!geometries.has(key))geometries.set(key,g)
       const bins=new Map()
       for(let j=0;j<mesh.count;j++){
         mesh.getColorAt(j,color)
         const mat=mesh.material.isShaderMaterial?glass:
           mesh.material.map?mesh.material:material(color,mesh.material.isMeshBasicMaterial,mesh.material.side===T.DoubleSide)
         if(!bins.has(mat))bins.set(mat,[])
         bins.get(mat).push(j)
       }
       for(const [mat,indices] of bins){
         const m=new T.InstancedMesh(geometries.get(key),mat,indices.length)
         indices.forEach((j,k)=>{
           mesh.getMatrixAt(j,matrix)
           if(!matrix.elements.every(Number.isFinite))throw Error('Non-finite part')
           m.setMatrixAt(k,matrix)
         })
         mesh.parent.add(m)
         parts+=indices.length
       }
       mesh.removeFromParent()
     }
   }
   const panes=new T.Group()
   curtainWall(panes,{horizon:{value:null},cloud:{value:0}},(x,y,z,i)=>[x,y+rise[i],z],1,2)
   panes.children[0].material=glass
   panes.name='Curtain wall'
   scene.add(panes)
   const file=await new GLTFExporter().parseAsync(scene,{binary:true,trs:true,onlyVisible:true})
   const opened=await new GLTFLoader().parseAsync(file,'')
   let instances=0
   opened.scene.traverse(m=>{if(m.isInstancedMesh)instances+=m.count})
   if(instances<parts)throw Error('Missing instances after GLB reload')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([file],{type:'model/gltf-binary'}))
   a.download='Obsidian.glb'
   a.click()
   return {levels:levels.length,rooms:plans.flat().length,parts,instances,bytes:file.byteLength}
 })
 const out='evidence/Obsidian.glb'
 fs.mkdirSync('evidence',{recursive:true})
 await (await download).saveAs(out)
 assert.equal(fs.statSync(out).size,model.bytes)
 console.log(model)
}finally{await browser.close()}
