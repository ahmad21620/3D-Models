import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {floorPosition,floorHeight} from '../src/obsidian/site.js'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,p=>p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))}),{transform:s=>s,script:`
   window.forest=(pose,full)=>{
     const plants=[],habitat=[]
     district.scene.traverse(m=>{
       if(m.userData.habitat)habitat.push(...m.userData.habitat)
       if(m.userData.crown)plants.push(m)
     })
     const scene=district.scene
     for(const m of plants)m.userData.forceFull=full
     const state=window.shotCamera({pose,seconds:0})
     const tree=scene.getObjectByName('east-verge-03')
     const matrix=tree.matrixWorld.toArray()
     const point=new T.Vector3(24.86,3,-3.15).project(district.camera)
     return {state,habitat,matrix,point:point.toArray(),plants:plants.map(m=>({...m.userData.crown,draw:m.count})),pic:renderer.domElement.toDataURL().split(',')[1]}
   }`})
 const stats=[]
 const street=(x,z,a,pitch=.26)=>{
   const [u,v]=floorPosition(x,z)
   return {i:1,outside:true,x:u,z:v,a,pitch,y:floorHeight(.1)}
 }
 const look=z=>street(22.7,z,Math.atan2(22.7-24.86,z+3.15),Math.atan2(2.07,Math.hypot(2.16,z+3.15)))
 const views={approach:look(-13),near:look(-6),passing:look(-3.15),back:look(2.3),
  upper:{i:5,x:59.50795,z:18.45137,y:0,a:-2.165,pitch:-.66,outside:false},pier:shots.pier,street:shots.street,bed:shots.planter,
  forest:{i:1,x:60.11764705882353,z:81.88235294117646,y:-.52941176,a:.431,pitch:-.16,outside:true},
  junction:street(22,9,-.94,.09)}
 for(const [name,pose] of Object.entries(views)){
   const pairs=[]
   for(const full of [true,false]){
     const {pic,...info}=await page.evaluate(([p,f])=>window.forest(p,f),[pose,full])
     assert.equal(info.state.samples,4)
     assert.match(info.state.gpu,/HD Graphics 630/)
     assert.ok(info.plants.some(p=>p.visibleFull>0))
     for(const p of info.plants){
       // Non-tree plant batches are always submitted as a complete prefix.
       const retained=p.visibleFull??p.full
       assert.ok(p.full>0&&retained>=0&&retained<=p.full)
       assert.ok(p.draw>=retained&&p.draw<=p.limit&&p.limit<=p.count)
     }
     const img=Buffer.from(pic,'base64')
     await writeFile(out+'/'+name+(full?'-full':'')+'.png',img)
     pairs.push({raw:await sharp(img).removeAlpha().raw().toBuffer(),info})
   }
   const [{raw:a,info:base},{raw:b,info}]=pairs
   if(stats.length)assert.deepEqual(stats[0].matrix,info.matrix)
   let difference=0,large=0
   for(let j=0;j<a.length;j++){
     const delta=Math.abs(a[j]-b[j])
     difference+=delta
     large+=+(delta>32)
   }
   if(name==='forest'){
     // In this fixed view the road passes through three orchard crowns.
     // A full/optimized image pair alone cannot catch both losing a batch.
     let green=0
     for(let y=61;y<241;y++)for(let x=310;x<850;x++){
       const i=(y*info.state.buffer[0]+x)*3
       if(b[i+1]>b[i+2]+24&&b[i+1]>b[i])green++
     }
     assert.ok(green>12000,'Missing orchard silhouette: '+green)
   }
   const changed=large/a.length
   assert.ok(changed<.025)
   stats.push({name,point:info.point,matrix:info.matrix,mean:difference/a.length,changed})
   console.log(name,info.point.map(n=>n.toFixed(2)),(difference/a.length).toFixed(3))
   if(name==='street'){
     const families=Object.groupBy(info.habitat,t=>t.species)
     console.log(Object.fromEntries(Object.entries(families).map(([k,v])=>[k,v.length])))
     assert.ok(Object.keys(families).length>=4)
     await writeFile(out+'/trees.json',JSON.stringify(info))
   }
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/stats.json',JSON.stringify(stats,null,2))
}finally{await b.close()}
