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
 const {page,errors}=await loadWalk(b,Number(process.argv[3]||1),undefined,p=>p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))}),{script:`
   window.wetView=(pose,seconds)=>{
     const draw=renderer.renderBufferDirect,mirrors={}
     renderer.renderBufferDirect=function(c,s,g,m,o){
       const name=renderer.getRenderTarget()?.texture.name
       if(name?.endsWith('-mirror')){
         const list=mirrors[name]??=[]
         let parent=o
         while(parent.parent&&parent.parent!==district.scene)parent=parent.parent
         list.push(parent.name||o.name||o.geometry.type)
       }
       return draw.apply(this,arguments)
     }
     const state=window.shotCamera({pose,seconds})
     renderer.renderBufferDirect=draw
     return {state,mirrors,pic:renderer.domElement.toDataURL().split(',')[1]}
   }`})
 const stats=[]
 const shore=(x,z,a,pitch,y)=>{const [u,v]=floorPosition(x,z);return {i:1,outside:true,x:u,z:v,a,pitch,y:floorHeight(y)}}
 const views={pier:shots.pier,pool:shots.pool,bank:shore(-29.45,31.42,-.98,-.19,-.065),
   posts:shore(-35.55,29.3,1.31,-.27,-.065),end:shore(45.75,4,1.57,-.18,.22),
   tiles:shore(45.65,3.8,1.57,-.52,.22),shallows:shore(-29.35,25.32,-1.92,-.96,-.065),street:shots.street}
 for(const [name,pose] of Object.entries(views)){
   let old
   for(const t of [0,1.31]){
     const {pic,state,mirrors}=await page.evaluate(([p,t])=>window.wetView(p,t),[pose,t])
     const image=Buffer.from(pic,'base64')
     assert.equal(state.samples,4)
     assert.match(state.gpu,/HD Graphics 630/)
     await writeFile(out+'/'+name+(t?'-motion':'')+'.png',image)
     const raw=await sharp(image).removeAlpha().raw().toBuffer()
     if(!t){
       old=raw
       console.log(name,Object.entries(mirrors).map(([k,v])=>k+' '+v.length).join(','))
       stats.push({name,pose,state,mirrors})
     }else{
       let sum=0,center=0
       for(let i=0;i<raw.length;i++){
         const delta=Math.abs(raw[i]-old[i])
         sum+=delta
         if(i>=raw.length*.40&&i<raw.length*.57)center+=delta
       }
       stats.at(-1).change=sum/raw.length
       stats.at(-1).center=center/(raw.length*.17)
     }
   }
 }
 await writeFile(out+'/water.json',JSON.stringify(stats,null,2))
 console.table(stats.map(({name,change,center})=>({name,change,center})))
 assert.ok(stats.filter(s=>['tiles','bank'].includes(s.name)).every(s=>s.center>.01&&s.center<25))
 assert.deepEqual(errors,[])
 assert.ok(stats[0].mirrors['lake-mirror']&&stats[1].mirrors['pool-mirror'])
}finally{await b.close()}
