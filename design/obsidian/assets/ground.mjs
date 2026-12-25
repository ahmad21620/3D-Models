// Deterministic field, outside the browser's scene construction path.
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import sharp from 'sharp'
import {writeFileSync,mkdirSync} from 'node:fs'
import {clearance,footpath,fieldWidth as W,fieldHeight as H,clamp,tile} from '../../../src/obsidian/soil.js'
const out='public/finishes/',base='design/obsidian/assets/ground/'
const source=['Grass005','sparse_grass','forrest_ground_01']
for(const detail of [false,true]){
 // The litter is a colour overlay over the underlying grass/soil relief.
 const channels=detail?source.slice(0,2):source
 const sheet=Buffer.alloc(tile*tile*3*channels.length)
 for(const [j,key] of channels.entries()){
   const read=p=>sharp(base+key+'/'+p+'.jpg').resize(tile,tile).removeAlpha().toColourspace('srgb').raw().toBuffer()
   const rgb=await read(detail?'nor_gl':'Diffuse')
   const rough=detail?await read('Rough'):null
   if(detail)for(let k=2;k<rgb.length;k+=3)rgb[k]=rough[k]
   rgb.copy(sheet,tile*tile*3*j)
 }
 await sharp(sheet,{raw:{width:tile,height:channels.length*tile,channels:3}})
  .jpeg({quality:detail?87:92,chromaSubsampling:'4:4:4'}).toFile(out+(detail?'turf-detail':'turf')+'.jpg')
}
const code=(await build({stdin:{contents:`
 import {village} from './src/obsidian/model'
 export const trees=village(undefined,true).root.userData.trees
`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,logLevel:'silent'})).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,createRequire(import.meta.url))
const {trees}=lib.exports
let seed=270719
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const cell=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*100
const trunks=new Map()
for(const tree of trees){
 const [x,z,r]=tree
 if(r>.4)continue
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const k=cell(x+4*i,z+4*j)
   if(!trunks.has(k))trunks.set(k,[])
   trunks.get(k).push(tree)
 }
}
function sample(x,z){
 const dist=clearance(x,z),edge=clamp(1.05-dist*3)
 const sway=Math.sin(2.8*x+1.6*z+.73*Math.sin(5.1*z))*.24+Math.cos(1.72*z-3.85*x)*.15
 const variation=.5+sway+.09*Math.sin(12.1*x-9.14*z)+.09*Math.cos(17.2*x+11.71*z)
 let collar=9
 for(const [u,v,r] of trunks.get(cell(x,z))||[])collar=Math.min(collar,Math.sqrt((u-x)**2+(v-z)**2)-r*.76)
 const path=footpath(x,z)
 const bare=clamp((.59+.14*sway-path)*3.1)
 const shade=clamp((1.66+.48*sway-collar)*.67)
 const roots=clamp((.57+.32*sway-collar)*2.1)
 const soil=clamp(Math.max(bare,roots*.95,edge*(.44+.4*variation))+.15*variation)
 const wild=clamp(.25+.47*Math.sin(.53*x+Math.sin(z*1.35))+.4*Math.sin(z*.75-1.6*x)+.38*variation)
 const duff=clamp(shade*.79+.09*wild+.19*variation)
 const density=clamp((.26+.84*variation)*(.41+.49*wild+.21*shade)*(1-.98*bare))
 return {dist,collar,soil,duff,shade,density,wild,bare}
}
const w=W*10,h=H*10,weights=Buffer.alloc(w*h*3)
for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++){
 const {soil,duff,shade}=sample((k+.5)/10-W/2,(j+.5)/10-H/2)
 weights[i++]=Math.round(255*soil);weights[i++]=Math.round(255*duff);weights[i++]=Math.round(255*shade)
}
await sharp(weights,{raw:{width:w,height:h,channels:3}}).jpeg({quality:90,chromaSubsampling:'4:4:4'}).toFile(out+'habitat.jpg')
// One record per plant. Quantize at most 1.65 mm per district unit.
// 0 bent tuft, 1 flowering stalk, 2 broadleaf, 3 fallen leaf, 4 trimmed clump.
const candidates=[]
function scatter(x,z,focus){
 const edge=clearance(x,z)
 if(edge<.05)return
 const {collar,soil,shade,density,wild,bare}=sample(x,z)
 const bed=edge<1.46||shade>.08||focus
 if(collar<-.012||bare>.95&&rand()<.978)return
 if(rand()>(.24+.95*density)*(bed?1:.42))return
 const t=rand()
 let type=t<.022+.24*shade?3:t<.053+.292*shade?2:t<.063+.292*shade?1:
   rand()<(focus?.57:bed?.046:.008)?0:4
 const m=(.54+rand()*.68)*(.68+wild*.46)*(1-.59*bare)*(focus?1:.86)
 const curb=x>24&&x<25.5&&z>-24.1&&z<5.2
 if(curb&&type===4)type=0
 let size=[curb?.196:.143,.233,.091,.067,.155][type]*m
 if(edge<size*.93+.026){
   if(edge<.064)return
   size=(edge-.026)/.93
 }
 if(size<.039||type!==3&&collar<.018)return
 const dry=rand()<.036+.125*soil+wild*.05
 const light=clamp((.41+rand()*.54)*(1-.24*shade))
 candidates.push({x,z,type,size,angle:rand(),dry,light})
}
// The small path intersections and narrow roadside beds receive extra
// silhouettes. This distribution is a property of the site, never the camera.
for(let i=0;i<58200;i++)scatter((rand()-.5)*W,(rand()-.5)*H,false)
for(const [x,z,w,d,n] of [[24.025,-24,1.475,28.98,9700],[17.31,12,2.63,24,840],
 [-15.6,-25.97,69,1.92,1780],[-46,-32,94,1.95,1780],[-10,11.53,22,3.8,1300],
 [12,-25.83,6.8,1.8,800],[18,11.54,8.5,2.75,750]]){
 for(let j=0;j<n;j++)scatter(x+rand()*w,z+rand()*d,true)
}
for(const [x,z,r] of trees){
 if(r>.4)continue
 for(let i=0;i<54;i++){
   const a=rand()*6.2832,d=r*.7+rand()**1.8*.98
   scatter(x+Math.cos(a)*d,z+Math.sin(a)*d,true)
 }
}
// Small blades break the hard border along either side of the main verge.
for(let j=0;j<2700;j++){
 const x=(j%2?24.026:25.5)+(j%2?1:-1)*(.069+rand()**1.5*.28)
 const z=-24+rand()*29
 if(clearance(x,z)>.064&&rand()<.6+.32*Math.sin(z*1.62))scatter(x,z,true)
}
// Tufts seed a small patch of volunteers. Keep the metalled paths,
// trunk collars and worn trails open even on the expanding side of a patch.
// Leave mown lawn in between, instead of spacing all the clumps evenly.
const records=[]
for(const seedling of candidates){
 if(seedling.type!==4){records.push(seedling);continue}
 const {x,z,light,size,angle}=seedling
 const {shade,wild,bare}=sample(x,z)
 if(rand()>(.024+.095*shade+.083*wild)*(1-bare))continue
 const n=7+Math.floor(rand()*16)
 const a=angle*2*Math.PI,c=Math.cos(a),s=Math.sin(a)
 for(let i=0;i<n;i++){
   const t=i===0?0:rand()-.5
   const u=t*(.33+n*.036),v=(rand()-.5)*.37+.074*Math.sin(6.7*t)
   const X=x+u*c-v*s,Z=z+u*s+v*c
   const reach=clearance(X,Z)
   if(reach<.075||X>24&&X<25.5&&Z>-24.1&&Z<5.2)continue
   const patch=sample(X,Z)
   if(patch.collar<.025||patch.bare>.53)continue
   const h=Math.min((reach-.031)/.96,size*(.72+rand()*.63)*(1-.83*Math.abs(t)))
   if(h<.053)continue
   records.push({...seedling,x:X,z:Z,size:h,angle:rand(),light:clamp(light+(rand()-.5)*.37)})
 }
}
const counts=[0,0,0,0,0]
for(const plant of records)counts[plant.type]++
const bytes=Buffer.alloc(records.length*8)
records.forEach(({x,z,type,size,angle,dry,light},i)=>{
 const j=i*8
 bytes.writeUInt16LE(Math.round((x/W+.5)*65535),j)
 bytes.writeUInt16LE(Math.round((z/H+.5)*65535),j+2)
 bytes[j+4]=type
 bytes[j+5]=Math.round(size*512)
 bytes[j+6]=Math.floor(angle*256)
 bytes[j+7]=(dry?128:0)|Math.round(light*127)
})
// Lossless RGB data strip. Pad the final scanline. First three bytes store the count.
const rows=Math.ceil((bytes.length+3)/1536)
const strip=Buffer.alloc(1536*rows)
strip.writeUIntLE(records.length,0,3)
bytes.copy(strip,3)
await sharp(strip,{raw:{width:512,height:rows,channels:3}}).png().toFile(out+'verge-layout.png')
// Small contact shadow under each rooted cluster, independent of sun
// direction. The broader directional canopy shadow still comes from Three.
const mw=w*2,mh=h*2,occl=Buffer.alloc(mw*mh,255)
for(const {x,z,type,size} of records){
 const r=20*size*(type===1?.56:type===2?1.08:.87)
 const a=(x+W/2)*20,b=(z+H/2)*20
 for(let y=Math.max(0,Math.floor(b-r));y<Math.min(mh,b+r);y++){
   for(let k=Math.max(0,Math.floor(a-r));k<Math.min(mw,a+r);k++){
     const dist=((k+.5-a)**2+(y+.5-b)**2)/(r*r)
     if(dist<1)occl[y*mw+k]*=1-(type===3?.46:.62)*(1-dist)**3
   }
 }
}
await sharp(occl,{raw:{width:mw,height:mh,channels:1}}).jpeg({quality:82}).toFile(out+'roots.jpg')
// Build four straight-alpha layers from actual blade photographs. Place
// their cutouts individually in a shared 4-column strip. Bend at the base,
// narrow towards the tip, preserve the source colour through mip edges.
seed=90573
const sw=1280,sh=512,unit=sw/4
const pixels=Buffer.alloc(sw*sh*4)
const src=[]
for(const key of ['grass_medium_02','grass_bermuda_01']){
 const read=channel=>sharp(base+key+'/'+channel+'.jpg').resize(1024,1024).removeAlpha().toColourspace('srgb').raw().toBuffer()
 src.push([await read('Diffuse'),await read('Alpha')])
}
// Rectangles normalized to a 310-unit preview. Last coordinate is the root.
const blades=[[7,5,55,299,14],[43,45,95,306,74],[106,63,131,227,116],[135,10,193,241,144],[203,43,246,280,213],[262,3,308,307,292]]
const leaves=[[8,46,99,93,51],[106,6,149,98,123],[164,7,209,73,186],[209,31,297,76,250],
 [10,127,61,169,32],[85,122,146,169,110],[163,109,225,172,198],[243,98,300,172,275]]
function stamp(tile,kind,r,root,yBase,h,w,lean,gain){
 const [x0,y0,x1,y1,xRoot]=r,[rgb,alpha]=src[kind]
 for(let j=0;j<h;j++){
   const t=j/h,y=yBase-j
   if(y<0||y>=sh)continue
   const sy=Math.floor((y1-(y1-y0)*t)*1024/310)
   const left=root+lean*t*t-w*(xRoot-x0)/(x1-x0)
   for(let i=0;i<w;i++){
     const x=Math.floor(left+i)
     if(x<=2||x>=unit-3)continue
     const sx=Math.floor((x0+(x1-x0)*i/w)*1024/310)
     const k=(sy*1024+sx)*3,a=alpha[k]/255
     if(a<.14)continue
     const p=4*(y*sw+tile*unit+x),q=pixels[p+3]/255
     const op=a+q*(1-a)
     for(let c=0;c<3;c++){
       const L=Math.min(255,rgb[k+c]*gain*(.81+.4*t))
       pixels[p+c]=Math.min(255,(L*a+pixels[p+c]*q*(1-a))/op)
     }
     pixels[p+3]=255*op
   }
 }
}
for(let j=0;j<4;j++){
 const n=[26,32,21,29][j]
 for(let i=0;i<n;i++){
   const h=Math.round((.26+.69*rand())*sh*(j===2?.76:1))
   const root=unit*(.26+rand()*.48)
   const dry=rand()<(j===1?.26:.085)
   const b=dry?3:[0,1,2,4,5][Math.floor(rand()*5)]
   const w=(blades[b][2]-blades[b][0])*h/(blades[b][3]-blades[b][1])*(.45+.56*rand())
   stamp(j,0,blades[b],root,sh-1-Math.floor(rand()*18),h,w,(rand()-.5)*(j===3?136:93)+(root-unit*.5)*.28,.71+.54*rand())
 }
 for(let i=0;i<(j===2?8:4);i++){
   const r=leaves[Math.floor(rand()*leaves.length)],h=sh*(.19+rand()*.32)
   stamp(j,1,r,unit*(.24+rand()*.52),sh-1,h,Math.min(148,h*(r[2]-r[0])/(r[3]-r[1])),(rand()-.5)*68,1.08+rand()*.36)
 }
}
for(let k=0;k<pixels.length;k+=4)if(!pixels[k+3])pixels.set([97,98,53],k)
await sharp(pixels,{raw:{width:sw,height:sh,channels:4}}).png().toFile(out+'stems.png')
if(process.argv[2]){
 mkdirSync(process.argv[2],{recursive:true})
 writeFileSync(process.argv[2]+'/layout.json',JSON.stringify({seed,trees,counts,bytes:bytes.length}))
}
console.log(counts,records.length,bytes.length)
