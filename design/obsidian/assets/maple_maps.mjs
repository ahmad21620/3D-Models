// Browser derivatives. Keep measured GL normals in linear space.
import './maple_sprays.mjs'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
const bark=fileURLToPath(new URL('./bark/',import.meta.url))
const dir='evidence/realism/05/'
async function jpeg(file,out,size=1024,quality=90){
 await sharp(file).resize(size).jpeg({quality,chromaSubsampling:'4:4:4'}).toFile(dir+out+'.jpg')
}
await jpeg(bark+'Diffuse.jpg','bark-color')
await jpeg(bark+'nor_gl.jpg','bark-normal')
await jpeg(dir+'maple-normal.png','crown-normal',1024)
const {data,info}=await sharp(dir+'maple-crown.png').resize(1280).raw().toBuffer({resolveWithObject:true})
// Keep padded RGB across cut edges as PNG optimisers otherwise zero it.
for(let i=3;i<data.length;i+=4)if(!data[i])data[i]=1
await sharp(data,{raw:info}).png({palette:true,colours:256,dither:0}).toFile(dir+'crown-cut.png')
async function channels(src,filename,bark){
 const raw=await sharp(src).resize(512).greyscale().raw().toBuffer()
 const packed=Buffer.alloc(raw.length*3)
 raw.forEach((value,i)=>{
   packed[i*3]=bark?255:value
   packed[i*3+1]=bark?value:Math.round(220-.22*value)
 })
 await sharp(packed,{raw:{width:512,height:512,channels:3}}).png().toFile(dir+filename+'-surface.png')
}
await channels(bark+'Rough.jpg','bark',true)
await channels(dir+'maple-transmission.png','crown',false)
