import {build} from 'esbuild'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const code=(await build({stdin:{contents:`
 export * from './src/obsidian/plans'
 export * from './src/obsidian/travel'
 export {presets,fits,restoreLayouts} from './src/obsidian/project'
 export {village} from './src/obsidian/model'`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,logLevel:'silent'})).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,createRequire(import.meta.url))
const {plans,presets,fits,restoreLayouts,furnishing,step,village,atRoom}=lib.exports
const q=plans[1][13],data=presets[q.key],old=furnishing(q,true)
assert.equal(q.name,'Lift hall')
for(const item of data.items)assert.ok(fits(q,item,data),JSON.stringify(item))
const stored={...data,items:old}
const draft={book:{[q.key]:stored}}
assert.deepEqual(restoreLayouts({draft}).draft.book[q.key],stored)
const trees=village(undefined,true).root.userData.trees
const route=[[58,22.6],[40,22.6],[35.4,19.65],[35.4,15.7],[13.46,15.7],[13.46,19.58],[6.88,19.58],[6.88,16],[3,16]]
const p={x:58,z:22.6,i:1,y:0,outside:true,trees}
let steps=0
for(const [x,z] of [...route,...route.slice().reverse()]){
 const n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.024)
 const dx=(x-p.x)/n,dz=(z-p.z)/n
 for(let j=0;j<n;j++){step(p,dx,dz,{});steps++}
 assert.ok(Math.hypot(x-p.x,z-p.z)<.001,JSON.stringify([x,z,p.x,p.z]))
 if(x===3)assert.equal(atRoom(1,p.x,p.z)?.name,'Reception')
 if(x===58)assert.equal(p.outside,true)
}
const out=process.argv[2]
mkdirSync(out,{recursive:true})
const report={steps,route,hall:data.items}
console.log(steps,'steps between plaza, lifts and reception. Both directions clear.')
writeFileSync(out+'/route.json',JSON.stringify(report,null,2))
