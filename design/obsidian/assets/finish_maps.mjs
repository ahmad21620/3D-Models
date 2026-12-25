// node design/obsidian/assets/finish_maps.mjs
// Each layer retains its own RGB, tangent normals and roughness samples.
// Re-centre the scan to accept a dye or stain chosen by the designer.
import {mapped,tileSize as n} from '../../../src/obsidian/finishLibrary.js'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'

const here=fileURLToPath(new URL('./',import.meta.url))
const out='public/finishes/'
await mkdir(out,{recursive:true})
const raw={width:n,height:n*mapped.length,channels:3}
const base=Buffer.alloc(n*raw.height*3),surface=Buffer.alloc(base.length)
let seed=1383
const rand=()=>((seed=seed*16807%2147483647)/2147483647)-.5
const byte=f=>Math.max(0,Math.min(255,Math.round(f*255)))
const average=(a,c=0)=>a.reduce((s,v,i)=>i%3===c?s+v:s,0)*3/(a.length*255)
for(const [layer,recipe] of mapped.entries()){
 const {scan,rough}=recipe
 const dir=here+(scan==='tree_bark_03'?'bark':'finishes/'+scan)+'/'
 const read=channel=>sharp(dir+channel+'.jpg').resize(n,n,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer()
 const [color,normal,grain]=scan?await Promise.all(['Diffuse','nor_gl','Rough'].map(read)):[]
 const mean=scan?[0,1,2].map(c=>average(color,c)):null
 const avg=scan?average(grain):0
 const steel=recipe.metal===1
 const fibre=scan==='wool_boucle'
 const dyeGain=[2.15,.52,2.4,1,1,1.05,1.32,1.16][layer]
 // A short abrasive stroke runs along V. Wrap strokes before filtering.
 const scratch=Float32Array.from({length:n*n},rand)
 const get=(x,y)=>scratch[((y+n)%n)*n+(x+n)%n]
 const relief=new Float32Array(n*n)
 if(!scan)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let value=0
   if(steel){
     for(let i=-26;i<=26;i++)value+=get(x,y+i)/9
   }else{
     for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)value+=get(x+a,y+b)/5
   }
   relief[y*n+x]=value
 }
 const h=(x,y)=>relief[((y+n)%n)*n+(x+n)%n]
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const j=y*n+x,p=j*3,i=layer*n*n*3+p
   const u=h(x,y)
   let r=rough
   if(scan)r+=(grain[p]/255-avg)*(fibre?.18:.61)
   else r+=u*(steel?.24:.21)
   const nx=scan?normal[p]/255-.5:(h(x-1,y)-h(x+1,y))*.092
   const ny=scan?normal[p+1]/255-.5:(h(x,y-1)-h(x,y+1))*.092
   const normalGain=[1.05,.75,1.49,.95,.93,.79,.78,.85][layer]
   surface[i]=byte(.5+nx*normalGain)
   surface[i+1]=byte(.5+ny*normalGain)
   surface[i+2]=byte(Math.max(.12,r))
   for(let c=0;c<3;c++){
     let contrast=scan?color[p+c]/255-mean[c]:u*(steel?.11:.055)
     if(fibre)contrast=(color[p+1]/255-mean[1])*.34+rand()*.32
     base[i+c]=byte(.817+contrast*dyeGain)
   }
 }
 console.log(layer+1,recipe.name,recipe.width,recipe.height)
}
// Use full chroma resolution so normal components are not subsampled.
await sharp(base,{raw}).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile(out+'albedo.jpg')
await sharp(surface,{raw}).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(out+'normal-roughness.jpg')
