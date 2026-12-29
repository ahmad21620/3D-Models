import {build} from 'esbuild'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const code=(await build({stdin:{contents:`
 export * from './src/obsidian/soil.js'
 export {village} from './src/obsidian/model'
 export {plantShape} from './src/obsidian/sward'
 export {floorPosition} from './src/obsidian/site'
 export {outdoorWalkable,step} from './src/obsidian/travel'
`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,logLevel:'silent'})).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,createRequire(import.meta.url))
const {plantShape,clearance,footpath,village,fieldWidth,fieldHeight,step,floorPosition,outdoorWalkable}=lib.exports
const dir=process.argv[2]
const layout=JSON.parse(readFileSync(dir+'/layout.json'))
const trees=village(undefined,true).root.userData.trees
assert.equal(trees.length,129)
assert.deepEqual(trees,layout.trees)
const sharp=(await import('sharp')).default
const strip=await sharp('public/finishes/verge-layout.png').raw().toBuffer()
assert.equal(strip.readUIntLE(0,3)*8,layout.bytes)
const packed=strip.subarray(3,3+layout.bytes)
const shapes=[0,1,2,3,4].map(plantShape),counts=[0,0,0,0,0]
let min=Infinity,low=0,all=0,dry=0,hero=0,ring=0,trail=0
for(let j=0;j<packed.length;j+=8){
 const x=(packed.readUInt16LE(j)/65535-.5)*fieldWidth,z=(packed.readUInt16LE(j+2)/65535-.5)*fieldHeight
 const id=packed[j+4],size=packed[j+5]/512,turn=packed[j+6]*Math.PI/128
 counts[id]++
 if(packed[j+7]&128)dry++
 if(Math.abs(x-24.86)<.7&&Math.abs(z+3.15)<1)hero++
 if(Math.hypot(x-24.86,z+3.15)<.42)ring++
 if(footpath(x,z)<.31)trail++
 const {positions:p,samples:s}=shapes[id],c=Math.cos(turn),u=Math.sin(turn)
 for(let i=0,k=0;i<p.length;i+=3,k+=4){
   const height=p[i+1]*(.73+.59*(packed[j+7]&127)/127+.34*p[i]-.13*p[i+2])
   const X=x+(p[i]*c-p[i+2]*u+(id===0?.094*height*height:0))*size,Z=z+(p[i]*u+p[i+2]*c)*size
   const flex=s[k+2]
   // Analytic displacement maxima from gust(): 1.31 swing, 1.38
   // flutter and 1.782 flex. Check the actual shipped blade layout.
   const reach=1.06*size+.04,bend=flex*Math.min(1,size*5)
   const Y=(id===0?height:p[i+1])*size
   assert.ok(Math.abs(X-x)+.031*bend<reach&&Math.abs(Z-z)+.025*bend<reach)
   assert.ok(Y-.0063*bend>-.03&&Y+.0063*bend<1.66*size+.012)
   const d=clearance(X,Z)-.027*flex
   min=Math.min(min,d)
   if(p[i+1]<=0){low++;assert.equal(flex,0)}
   all++
 }
}
assert.deepEqual(counts,layout.counts)
assert.ok(min>=0&&ring>0&&dry>0&&low>0&&hero>10)
const walks=[]
for(const [x,z,u,v] of [[24.31,-18,24.31,5],[24.35,-7,26.8,-7],[1.84,11.49,1.3,15.48],[-4,-23.8,-3.3,-26.2]]){
 const [a,b]=floorPosition(x,z),[A,B]=floorPosition(u,v)
 const p={outside:true,x:a,z:b,y:0,i:1,trees}
 const n=Math.ceil(Math.hypot(A-a,B-b)/.024)
 for(let j=0;j<n;j++){
   step(p,(A-a)/n,(B-b)/n,{})
   assert.ok(p.outside&&outdoorWalkable(p.x,p.z,trees))
 }
 assert.ok(Math.hypot(A-p.x,B-p.z)<.001,JSON.stringify([x,z,u,v,p.x,p.z]))
 walks.push({x,z,u,v,n})
}
const report={counts,low,all,min,dry,hero,ring,trail,walks,trees:trees.length}
console.log(report)
writeFileSync(dir+'/verge.json',JSON.stringify(report,null,2))
