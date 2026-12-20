import sharp from "sharp"
const {width}=await sharp('design/materials.png').metadata()
const n=width/2
for (const [i,k] of ['walnut','wool','stone','linen'].entries()) await sharp('design/materials.png').extract({left:(i%2)*n+10,top:Math.floor(i/2)*n+10,width:n-20,height:n-20}).resize(512).webp({quality:93}).toFile('public/'+k+'.webp')
for(const [k,src,left,top,w,h] of [['art','living',518,240,490,283],['print','dining',608,252,322,297]])await sharp('design/'+src+'.png').extract({left,top,width:w,height:h}).webp({quality:95}).toFile('public/'+k+'.webp')
await sharp('design/landscape.png').resize(1280).webp({quality:91}).toFile('public/lake.webp')
