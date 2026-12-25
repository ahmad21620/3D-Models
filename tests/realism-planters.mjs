import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const code=(await build({stdin:{contents:`
 import {kit} from './src/obsidian/model'
 import {inventory,object} from './src/obsidian/objects'
 import * as T from 'three'
 export function measure(t,lod){
   const g=new T.Group(),k=kit(g,true)
   object(k,{t,x:0,z:0,id:'plant'},lod)
   k.finish()
   let max=0,vertices=0
   for(const mesh of g.children){
     const m=new T.Matrix4(),v=new T.Vector3(),p=mesh.geometry.attributes.position
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,m)
       for(let j=0;j<p.count;j++){
         v.fromBufferAttribute(p,j).applyMatrix4(m)
         max=Math.max(max,Math.hypot(v.x,v.z))
         vertices++
       }
     }
   }
   return {t,lod,max,radius:inventory[t][1]/2,vertices}
 }
`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,logLevel:'silent'})).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,createRequire(import.meta.url))
const stats=['tree','palm'].flatMap(t=>[0,1].map(lod=>lib.exports.measure(t,lod)))
console.table(stats)
assert.ok(stats.every(s=>s.max<s.radius))
await writeFile(process.argv[2],JSON.stringify(stats,null,2))
