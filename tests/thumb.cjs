const sharp=require('sharp');
(async()=>{
for(let file of process.argv.slice(2)){
const src='evidence/review/'+file+'.png'
await sharp(src).resize({width:700,withoutEnlargement:true}).jpeg({quality:87}).toFile(src+'.jpg')
}
})()