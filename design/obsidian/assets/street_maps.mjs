// Pack surface value (linear), normal XY and roughness into one filtered fetch.
// Convert each scan at its surveyed sample density. The colour is chosen in
// the shader. Full-resolution source JPGs stay outside the deployed bundle.
import sharp from 'sharp'
for(const [id,key,n] of [['kerb','rough_concrete',512],['flags','concrete_pavement_02',768],['mix','asphalt_02',1024]]){
 const read=name=>sharp('design/obsidian/assets/streets/'+key+'/'+name+'.jpg')
   .removeAlpha().toColourspace('srgb').resize(n,n).raw().toBuffer()
 const [albedo,normal,rough]=await Promise.all(['Diffuse','nor_gl','Rough'].map(read))
 const out=Buffer.alloc(n*n*4)
 const mean=albedo.reduce((acc,v)=>acc+v,0)/albedo.length
 for(let i=0;i<n*n;i++){
   const j=3*i,p=4*i
   const value=(albedo[j]*.28+albedo[j+1]*.6+albedo[j+2]*.12)/mean
   out[p]=Math.round(128*Math.min(1.988,Math.max(.09,value**(id==='mix'?1.39:1.75))))
   out[p+1]=normal[j];out[p+2]=normal[j+1]
   out[p+3]=Math.min(255,Math.max(58,Math.round(rough[j]/4)*4))
 }
 const result=await sharp(out,{raw:{width:n,height:n,channels:4}}).webp({quality:96,alphaQuality:94,smartSubsample:true}).toFile('public/finishes/'+id+'.webp')
 console.log(key,mean,result.size)
}
