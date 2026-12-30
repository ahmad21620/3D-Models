import {build} from 'esbuild'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const code=(await build({stdin:{contents:`
 export * from './src/obsidian/plans'
 export * from './src/obsidian/travel'
 export * from './src/obsidian/project'
 export {inventory} from './src/obsidian/objects'
 export {products,sum} from './src/model'`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,logLevel:'silent'})).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,createRequire(import.meta.url))
const {plans,presets,all,whole,sum,preset,fits,restoreLayouts,furnishing,products,walkable,world,inventory}=lib.exports
const budget={lights:whole(preset).lights,products,sum:sum(whole(preset))}

const dir=process.argv[2]||'evidence/realism/17'
fs.mkdirSync(dir,{recursive:true})
const baseline=dir+'/before.json'
const before=fs.existsSync(baseline)?JSON.parse(fs.readFileSync(baseline,'utf8')):null
if(before){
 assert.deepEqual(JSON.parse(JSON.stringify(budget)),before.budget)
 assert.deepEqual(plans,before.plans)
}
assert.equal(budget.sum,246540)
assert.equal(budget.lights.length,253)
assert.deepEqual(products.map(p=>p.price),[980,1180,680,980,520,750])
const saved={book:before?.presets||presets,time:1,budget:211000}
for(const layoutVersion of [0,1]){
 const loaded=lib.exports.restoreDesigns({layoutVersion,draft:saved,saved:[{scene:saved}]})
 assert.deepEqual(loaded.saved[0].scene,saved)
 assert.deepEqual(loaded.draft,saved)
 assert.equal(sum(whole(loaded.draft)),budget.sum)
}
const sparse={book:{'3-1':saved.book['3-1']},budget:100000,time:1}
const savedV1=lib.exports.restoreDesigns({layoutVersion:1,draft:sparse,saved:[{scene:sparse}]})
assert.equal(lib.exports.restoreDesigns(savedV1),savedV1)
assert.equal(savedV1.draft,sparse)
for(const q of all){
 const room=savedV1.saved[0].scene.book[q.key]||presets[q.key]
 const original=['3-1','1-13'].includes(q.key)?furnishing(q,false,false):furnishing(q,true)
 assert.deepEqual(room.items,original)
}
let count=0
for(const q of all){
 const data=presets[q.key]
 for(const o of data.items){
   assert.ok(fits(q,o,data),q.key+' '+o.id)
   count++
 }
 if(q.open||q.type==='garage')continue
 for(const x of [-.42,0,.42])for(let d=-.39;d<=.84;d+=.05){
   const [u,v]=world(q,x,q.d*.5-d)
   assert.ok(walkable(q.i,u,v,{}),q.key+' doorway '+[x,d,u,v])
 }
}
const report={count,areas:all.length,lights:budget.lights.length,cost:budget.sum,prices:products.map(p=>p.price)}
console.log(report)
fs.writeFileSync(dir+'/validated.json',JSON.stringify(report))
