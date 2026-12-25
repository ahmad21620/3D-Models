import {loadWalk,shots} from './realism-camera.mjs'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{script:`
 window.inspectFloor=pose=>{
   const start=performance.now()
   const state=window.shotCamera({pose,seconds:0})
   const ms=performance.now()-start
   return {state,ms,uuid:world.uuid,shadow:sun.shadow.map.uuid||sun.shadow.map.texture.uuid,
     floors:[...levelsInUse.keys()],...renderer.info.memory,
     image:renderer.domElement.toDataURL().split(',')[1]}
 }`})
 const data=[],seen={}
 for(const [j,key] of ['street','garden','conference','garden','street','conference','garden','street','conference','diagonal','street','garden','conference'].entries()){
   const {image,...row}=await page.evaluate(p=>window.inspectFloor(p),shots[key])
   const png=Buffer.from(image,'base64')
   row.key=key
   row.hash=createHash('sha256').update(png).digest('hex')
   assert.match(row.state.gpu,/HD Graphics 630/)
   assert.deepEqual(row.state.buffer,[1366,768])
   assert.equal(row.state.samples,4)
   assert.ok(row.floors.length<=3)
   assert.equal(row.floors.at(-1),shots[key].i)
   if(seen[key]){
     assert.equal(row.hash,seen[key].hash,key+' detail changed')
     if(j<9){
       assert.equal(row.uuid,seen[key].uuid)
       assert.equal(row.shadow,seen[key].shadow)
     }
   }else{
     seen[key]=row
     await writeFile(join(out,key+'.png'),png)
   }
   console.log(key,Math.round(row.ms),row.floors,row.geometries,row.textures)
   data.push(row)
 }
 assert.ok(data.at(-1).uuid!==seen.conference.uuid)
 assert.equal(data.at(-1).geometries,data[8].geometries)
 assert.equal(data.at(-1).textures,data[8].textures)
 assert.deepEqual(errors,[])
 await writeFile(join(out,'stats.json'),JSON.stringify(data,null,2))
}finally{await b.close()}
