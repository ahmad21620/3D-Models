// Matched anonymous pairs and geometry for a separate offline light study.
// Source captures remain lossless. The video clock is independent of GPU tests.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {randomInt} from 'node:crypto'
import sharp from 'sharp'
import {loadWalk,shots,approach} from './realism-camera.mjs'
import {movie} from './realism-film.mjs'
const out=process.argv[2],base='evidence/realism/01/baseline'
await mkdir(out,{recursive:true})
const old=JSON.parse(await readFile(base+'/capture.json'))
const script=`
 window.study=(pose,geometry)=>{
   const state=window.shotCamera({pose,seconds:0})
   const site=pose.outside,view=site?district.camera:camera
   const frame={state,eye:view.position.toArray(),exposure:renderer.toneMappingExposure,
     png:renderer.domElement.toDataURL().split(',')[1],groups:{}}
   if(!geometry)return frame
   const p=new T.Vector3(),m=new T.Matrix4(),c=new T.Color(),local=new T.Matrix4()
   function collect(o){
     if(!o.isMesh||o.material.transparent||!o.material.colorWrite||o.userData.model)return
     if(site&&!['kerb','asphalt','flags'].includes(o.name))return
     const g=o.geometry,v=g.attributes.position
     for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
       m.copy(o.matrixWorld)
       c.copy(o.material.color)
       if(o.isInstancedMesh){
         o.getMatrixAt(i,local);m.multiply(local)
         if(o.instanceColor)o.getColorAt(i,c)
       }
       if(site)c.set(o.name==='asphalt'?'#565657':'#bcad97')
       const key=c.getHexString()+(o.material.isMeshBasicMaterial?'light':'')
       const set=frame.groups[key]??={color:c.toArray(),points:[],faces:[]}
       const offset=set.points.length
       for(let j=0;j<v.count;j++)set.points.push(p.fromBufferAttribute(v,j).applyMatrix4(m).toArray())
       const ix=j=>offset+(g.index?g.index.getX(j):j)
       for(let j=0;j<(g.index?.count||v.count);j+=3)set.faces.push([ix(j),ix(j+1),ix(j+2)])
     }
   }
   if(site){
     district.scene.traverse(collect)
     frame.maple=district.scene.getObjectByName('east-verge-03').matrixWorld.toArray()
   }else{
     const room=world.userData.rooms.find(r=>r.q.key===pose.key)
     frame.room=room.q
     room.group.traverse(collect)
     frame.chairs=[]
     const a=room.group.getObjectByName('task-chair-fabric')
     for(let i=0;i<a.count;i++){
       a.getMatrixAt(i,local);a.getColorAt(i,c)
       frame.chairs.push({matrix:m.multiplyMatrices(a.matrixWorld,local).toArray(),color:c.toArray()})
     }
   }
   return frame
 }`
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const ledger={}
try{
 for(const [label,time] of [['day',1],['sunset',2]]){
   const {page,errors}=await loadWalk(b,time,undefined,undefined,{script})
   for(const name of ['conference','street','entrance','planter','hall','studio','mullions']){
     const pose=shots[name],key=label+'-'+name,geo=['street','conference'].includes(name)
     for(const k of ['x','z','y','a','pitch'])assert.equal(pose[k],old.shots[name][k])
     const {png,...frame}=await page.evaluate(([p,g])=>window.study(p,g),[pose,geo])
     assert.equal(frame.state.samples,4)
     assert.equal(frame.state.preset,time)
     assert.deepEqual(frame.state.buffer,[1366,768])
     const files=[base+'/'+label+'-1/'+name+'.png',out+'/'+key+'.png']
     await writeFile(files[1],Buffer.from(png,'base64'))
     if(geo)await writeFile(out+'/'+key+'.json',JSON.stringify(frame))
     const left=randomInt(2)
     ledger[key]={left:left?'replacement':'baseline',state:frame.state,exposure:frame.exposure}
     await sharp({create:{width:2732,height:768,channels:3,background:'black'}})
      .composite([left,1-left].map((j,i)=>({input:files[j],left:i*1366,top:0}))).png().toFile(out+'/'+key+'-pair.png')
   }
   console.log(label,'views')
   if(time===1){
     const video=movie(out+'/approach.webm',12)
     try{
       for(const [i,{pose,seconds}] of approach().entries()){
         const {image,state}=await page.evaluate(o=>{
           const state=window.shotCamera(o)
           return {state,image:document.querySelector('.walking canvas').toDataURL('image/jpeg',.97).split(',')[1]}
         },{pose,seconds,moving:i>0})
         assert.equal(state.samples,4)
         assert.deepEqual(state.buffer,[1366,768])
         assert.equal(state.key,pose.x>=42?'outside':'concourse')
         const jpg=Buffer.from(image,'base64')
         if(i%18===0)await writeFile(out+'/walk-'+i+'.jpg',jpg)
         await video.add(jpg)
       }
     }finally{await video.close()}
   }
   assert.deepEqual(errors,[])
   await page.close()
 }
 await writeFile(out+'/pairs.json',JSON.stringify(ledger,null,2))
}finally{await b.close()}
