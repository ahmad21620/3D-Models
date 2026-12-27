// node design/obsidian/assets/cafe_finishes.mjs [local source folder]
// CC0 scans from Poly Haven, one linear texture lookup per finish.
// R stores variation from the mean and the response of exposed pores.
// GB store signed tangent-space slopes. Use the actual tint from Studio.
import sharp from 'sharp'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'

const dir=process.argv[2]||'evidence/realism/cafe/scans'
await mkdir(dir,{recursive:true})
async function source(file,url){
 const path=dir+'/'+file
 try{return await readFile(path)}catch(e){if(e.code!=='ENOENT')throw e}
 const response=await fetch(url,{headers:{'User-Agent':'Vesper asset preparation/1.0'}})
 if(!response.ok)throw Error(response.status+' '+url)
 const data=Buffer.from(await response.arrayBuffer())
 await writeFile(path,data)
 return data
}
const byte=n=>Math.max(0,Math.min(255,Math.round(n)))
for(const [id,name,contrast] of [['oak_veneer_02','oak',5.2],['american_walnut_veneer','walnut',4.6],['marble_01','marble',2.2]]){
 const meta=JSON.parse(await source(id+'.json','https://api.polyhaven.com/files/'+id))
 const [albedo,normal,rough]=await Promise.all(['Diffuse','nor_gl','Rough'].map(async key=>{
   const info=meta[key]['1k'].jpg
   const data=await source(id+'-'+key+'.jpg',info.url)
   if(createHash('md5').update(data).digest('hex')!==info.md5)throw Error('Source changed '+key)
   return sharp(data).resize(1024,1024).toColourspace('srgb').raw().toBuffer()
 }))
 const mean=buffer=>buffer.reduce((sum,n,i)=>sum+(i%3===1?n:0),0)*3/buffer.length
 const avg=mean(albedo),gloss=mean(rough),out=Buffer.alloc(1024*1024*3)
 for(let i=0;i<out.length;i+=3){
   out[i]=byte(128+(albedo[i+1]-avg)*contrast-.29*(rough[i+1]-gloss))
   for(let j=0;j<2;j++)out[i+j+1]=byte(128+(normal[i+j]-128)*2.5)
 }
 await sharp(out,{raw:{width:1024,height:1024,channels:3}})
   .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('public/finishes/cafe-'+name+'.jpg')
}
