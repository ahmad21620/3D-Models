// Reproject CC0 equirectangular photographs through the Walk lens.
// node tests/realism-references.mjs evidence/realism/01/baseline evidence/realism/01/sources [--fetch]
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import {settings,shots} from './realism-camera.mjs'

const [root,sources]=process.argv.slice(2)
assert.ok(sources,'Provide baseline and photo source directories')
const out=root+'/pairs'
fs.mkdirSync(out,{recursive:true})
fs.mkdirSync(sources,{recursive:true})
// Heading is the horizontal fraction of the panorama at screen centre.
// Pitch, film gate and perspective are shared with each Walk pose.
const target={
  street:['urban_street_01',.29,'Branch taper, canopy gaps, ground contact and curb scale'],
  planter:['palermo_sidewalk',.688,'Planting density, edge wear, rim depth and paving contact'],
  entrance:['modern_buildings_2',.77,'Glass, shade below the canopy and paving joint scale'],
  hall:['newman_lobby',.706,'Reflected light, vertical illumination and a legible route'],
  conference:['glasshouse_interior',.816,'Table edge, chair bases, wood highlights and daylight'],
  studio:['poly_haven_studio',.138,'Light across desks, glare, visual clutter and glazing'],
  garden:['wooden_lounge',.47,'Slatted ceiling, seating contact and bounced daylight'],
  diagonal:['church_meeting_room',.693,'Table and chair spacing, millwork and highlights on wood'],
  mullions:['glasshouse_interior',.59,'Continuity of glass frames and the view through them'],
  pier:['bell_park_pier',.267,'Plank scale and grain, anchoring and reflection direction'],
  pool:['modern_buildings',.468,'Grazing reflection and the coping along shallow water']
}

const {width:w,height:h}=settings.viewport
const f=h/(2*Math.tan(settings.fov*Math.PI/360))
async function perspective(id,heading,pitch){
 const jpg=sources+'/'+id+'.jpg'
 if(!fs.existsSync(jpg)){
   assert.ok(process.argv.includes('--fetch'),'Supply Poly Haven '+id+' or use --fetch')
   const response=await fetch('https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/'+id+'.jpg',{signal:AbortSignal.timeout(90000)})
   assert.ok(response.ok&&response.headers.get('content-type')==='image/jpeg')
   fs.writeFileSync(jpg,Buffer.from(await response.arrayBuffer()))
 }
 const {data,info:{width,height}}=await sharp(jpg).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true})
 assert.equal(width,2*height)
 const pixels=Buffer.alloc(w*h*3)
 const cos=Math.cos(pitch),sin=Math.sin(pitch)
 for(let row=0;row<h;row++){
   const y=(h/2-row-.5)/f,up=y*cos+sin,ahead=cos-y*sin
   for(let col=0;col<w;col++){
     const x=(col+.5-w/2)/f
     const u=((heading+Math.atan2(x,ahead)/(2*Math.PI)+1)%1)*width
     const v=Math.min(height-1.001,Math.max(0,(.5-Math.atan2(up,Math.hypot(x,ahead))/Math.PI)*height))
     const left=Math.floor(u),top=Math.floor(v),du=u-left,dv=v-top
     const p=3*(top*width+left),q=3*(top*width+(left+1)%width)
     for(let k=0;k<3;k++){
       const a=data[p+k]*(1-du)+data[q+k]*du
       const b=data[p+k+3*width]*(1-du)+data[q+k+3*width]*du
       pixels[(row*w+col)*3+k]=Math.round(a*(1-dv)+b*dv)
     }
   }
 }
 return sharp(pixels,{raw:{width:w,height:h,channels:3}})
}
assert.deepEqual(Object.keys(target),Object.keys(shots))
const md=['# Run 01 · Walk and photographic studies','',
 'Each row pairs the browser view on the left with a real environment photograph on the right. Open the full-size comparison for detail. The photographs show other locations. Compare the named material or feature. Lighting and architecture differ by site.','',
 'Both sides use a 73° vertical field of view and 1366 × 768 projection. The virtual eye is 1.62 m above the walking surface. Panorama heights were matched visually and are not surveyed. The dock faces back toward land in the photograph.','',
 'The operator separates render and result on the [Obsidian project page](https://bncb.ru/realized-projects/business-center-obsidian). Use its [café panorama](https://kuula.co/share/collection/7H7qK?audio=0&fs=1&info=-1&inst=0&logo=0&thumbs=-1&vr=0) for design intent only. It shows a ceiling grid, open shelving, mixed seating, planted dividers and glazed partitions. Its capture method is unverified. Only the [CC0 photographs](https://polyhaven.com/license) below are used for pixel pairs.','']
const tiles=[]
const scale=500,th=Math.round(scale*h/w)
let i=0
for(const [name,[id,heading,detail]] of Object.entries(target)){
 const photo=await perspective(id,heading,shots[name].pitch)
 const raw=await photo.png().toBuffer()
 const pair=await sharp({create:{width:w*2+8,height:h,channels:3,background:'#191b1d'}})
    .composite([{input:root+'/day-1/'+name+'.png',left:0,top:0},{input:raw,left:w+8,top:0}]).png().toBuffer()
 const thumb=await sharp(pair).resize(2*scale+4,th).jpeg({quality:92}).toBuffer()
 fs.writeFileSync(out+'/'+name+'.png',pair)
 const row=th+48,top=i++*row
 const label=Buffer.from('<svg width="1004" height="48"><text x="12" y="31" font-family="Segoe UI" font-size="18" fill="#ececec">Walk   /   '+name+'</text><text x="517" y="31" font-family="Segoe UI" font-size="18" fill="#ececec">Photograph   /   '+id.replaceAll('_',' ')+'</text></svg>')
 tiles.push({input:label,top,left:0},{input:thumb,top:top+48,left:0})
 md.push('## '+name,'',detail+'. [Photo source](https://polyhaven.com/a/'+id+') · [Sunset](../sunset-1/'+name+'.png)','', '!['+name+' pair]('+name+'.png)','')
}
fs.writeFileSync(out+'/README.md',md.join('\n'))
await sharp({create:{width:1004,height:i*(th+48),channels:3,background:'#191b1d'}}).composite(tiles).jpeg({quality:94}).toFile(out+'/all.jpg')
console.log(i+' photographic pairs')
