import {build} from 'esbuild'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const result=await build({stdin:{contents:`
 export {depthShell} from './src/obsidian/depthShell'
 export {covered} from './src/obsidian/visibleRooms'
`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,logLevel:'silent'})
const lib={}
new Function('module','require',result.outputFiles[0].text)(lib,createRequire(import.meta.url))
const {covered,depthShell}=lib.exports
let seed=2371
const rand=n=>(seed=seed*16807%2147483647)/2147483647*n
assert.equal(covered([[1,-1,1,1]],{x:0,z:0},2,-1,2,1),true)
assert.equal(covered([[1,-1,1,.05],[1,.051,1,1]],{x:0,z:0},2,-1,2,1),false)
assert.equal(covered([[2,-2,2,2]],{x:0,z:0},1,-1,1,1),false)
let rays=0,rejected=0
for(let level=0;level<7;level++){
 const walls=depthShell(level).userData.walls
 for(let j=0;j<1200;j++){
   const eye={x:rand(90)-10,z:rand(67)-10}
   const x=rand(69),z=rand(47),dx=rand(8)-4,dz=rand(8)-4
   if(!covered(walls,eye,x,z,x+dx,z+dz))continue
   rejected++
   for(let i=0;i<=40;i++){
     const a=x+i/40*dx-eye.x,b=z+i/40*dz-eye.z
     const hit=walls.some(([u,v,p,r])=>{
       const f=p-u,g=r-v,den=a*g-b*f
       if(!den)return false
       const t=((u-eye.x)*g-(v-eye.z)*f)/den
       const s=((u-eye.x)*b-(v-eye.z)*a)/den
       return t>0&&t<1&&s>=0&&s<=1
     })
     assert.ok(hit,'Rejected a visible ray')
     rays++
   }
 }
}
assert.ok(rays>10000)
await writeFile(process.argv[2],JSON.stringify({rays,rejected}))
console.log(rejected,'covered targets',rays,'checked rays')
