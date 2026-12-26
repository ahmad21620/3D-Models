// node design/obsidian/assets/architectural.mjs [download directory]
// Rebuild the runtime layers from CC0 Poly Haven files. Fetch and check
// missing originals only when running this offline asset preparation step.
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'

const dir=process.argv[2]||'evidence/realism/photographic/source'
await mkdir(dir,{recursive:true})
const headers={'User-Agent':'Vesper offline asset preparation/1.0'}
async function files(id,names){
 const manifest=await fetch('https://api.polyhaven.com/files/'+id,{headers})
 if(!manifest.ok)throw Error(id+' manifest '+manifest.status)
 const data=await manifest.json()
 return Promise.all(names.map(async name=>{
   const info=name==='tonemapped'?data[name]:data[name]['1k'].jpg
   const dest=path.join(dir,id+'-'+name+'.jpg')
   let bytes
   try{bytes=await readFile(dest)}catch(e){
     if(e.code!=='ENOENT')throw e
     const download=await fetch(info.url,{headers})
     if(!download.ok)throw Error(info.url+' '+download.status)
     bytes=Buffer.from(await download.arrayBuffer())
   }
   if(createHash('md5').update(bytes).digest('hex')!==info.md5)throw Error('Incorrect source '+dest)
   await writeFile(dest,bytes)
   return bytes
 }))
}
const [lake]=await files('montorfano',['tonemapped'])
await sharp(lake).resize(4096,2048).webp({quality:91}).toFile('public/finishes/montorfano.webp')
const size=1024,tiles=['plastered_wall_04','wood_table_001','concrete_floor_02']
const result=Buffer.alloc(3*size*size*tiles.length)
const byte=x=>Math.round(Math.max(0,Math.min(x,255)))
for(const [i,tile] of tiles.entries()){
 const [color,normal,rough]=await Promise.all((await files(tile,['Diffuse','nor_gl','Rough'])).map(
   b=>sharp(b).resize(size,size).toColourspace('srgb').raw().toBuffer()))
 const avg=a=>a.reduce((s,n,j)=>s+(j%3===1?n:0),0)*3/a.length
 const mean=avg(color),gloss=avg(rough)
 // Preserve high-frequency luminance and the two tangent slopes. Store
 // roughness covariation with the pores in R to save a fourth channel.
 for(let j=0;j<size*size*3;j+=3){
   const dst=i*size*size*3+j
   const relief=(color[j+1]-mean)*[3.5,2.4,1.15][i]-.25*(rough[j]-gloss)
   result[dst]=byte(128+relief)
   for(let c=0;c<2;c++)result[dst+1+c]=byte(128+(normal[j+c]-128)*[1.4,2.,1.4][i])
 }
}
await sharp(result,{raw:{width:size,height:size*tiles.length,channels:3}})
 .jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('public/finishes/architecture.jpg')

// Preserve all five board widths, prevent colour subsampling across slopes.
const deck=await files('wood_planks_grey',['Diffuse','nor_gl','Rough'])
const [base,slope,grain]=await Promise.all(deck.map(b=>sharp(b).resize(size,size).toColourspace('srgb').raw().toBuffer()))
const board=Buffer.alloc(size*size*3)
for(let j=0;j<board.length;j+=3){
 board[j]=byte(base[j+1]*1.3+.12*(128-grain[j]))
 board[j+1]=slope[j]
 board[j+2]=slope[j+1]
}
await sharp(board,{raw:{width:size,height:size,channels:3}})
 .jpeg({quality:93,chromaSubsampling:'4:4:4'}).toFile('public/finishes/deck.jpg')
