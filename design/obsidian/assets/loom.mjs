// Original woolwork for Obsidian. A rug occupies one symmetric quarter
// of its design. The long and short borders have independent repeats.
import {Resvg} from '@resvg/resvg-js'
import sharp from 'sharp'

let state=531043
const noise=()=> (state=state*16807%2147483647)/2147483647
const panels=[]
const inks=[
 ['#a95338','#e4c49a','#303e47','#6e2d24','#b88546','#61746c','#d0a479'],
 ['#36615e','#dec39e','#1e3843','#b76542','#cf934e','#658882','#aac1ac'],
 ['#cfb699','#efe2c6','#554434','#9e5e3b','#b09568','#8b8b73','#ddd1b9'],
 ['#939083','#c5bca4','#505959','#856456','#a89378','#7f8980','#afac97']
]
let svg=''
const pos=n=>Number(n.toFixed(2))
function polygon(list,col){
 svg+='<polygon points="'+list.map(([x,y])=>pos(x)+','+pos(y)).join(' ')+'" fill="'+col+'"/>'
}
function block(x,y,w,h,c){svg+='<rect x="'+pos(x)+'" y="'+pos(y)+'" width="'+pos(w)+'" height="'+pos(h)+'" fill="'+c+'"/>'}
function rhomb(x,y,w,h,c){polygon([[x-w,y],[x,y-h],[x+w,y],[x,y+h]],c)}
function turn(x,y,a,f){
 svg+='<g transform="translate('+pos(x)+' '+pos(y)+') rotate('+a+')">'
 f()
 svg+='</g>'
}
function blossom(x,y,r,c,ground,ink){
 const points=[]
 for(let i=0;i<16;i++){
   const a=i*Math.PI/8,d=r*(i%2?.54:1)
   points.push([x+d*Math.cos(a),y+d*Math.sin(a)])
 }
 polygon(points,c)
 rhomb(x,y,r*.44,r*.44,ground)
 rhomb(x,y,r*.22,r*.22,ink)
}
// A stepped hooked lozenge with four curled horns and a cut centre.
function hook(x,y,r,c,d,e){
 rhomb(x,y,r,r*.79,c)
 rhomb(x,y,r*.81,r*.639,d)
 for(const sx of [-1,1])for(const sy of [-1,1]){
   const half=[[-.05,.26],[.18,.39],[.21,.56],[.46,.75],[.69,.75],[.69,.5],[.45,.5],[.45,.6],[.56,.6],[.56,.65],[.49,.65],[.32,.52],[.3,.32],[.1,.19]]
   polygon(half.map(([a,b])=>[x+a*r*sx,y+b*r*sy]),c)
 }
 blossom(x,y,r*.47,e,c,d)
}
async function bake(x,y,w,h,loom){
 const stamp=new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="'+(w*2)+'" height="'+(h*2)+'" viewBox="0 0 '+w+' '+h+'">'+svg+'</svg>',{font:{defaultFontFamily:'DejaVu Sans'}})
 const raw=await sharp(stamp.render().asPng()).resize(w,h).removeAlpha().raw().toBuffer()
 if(loom){
   // Slight dye changes across a course plus irregular pile and faded
   // traffic down the middle. Preserve a clear line at the binding.
   const copy=Buffer.from(raw)
   for(let j=0;j<h;j++){
     const line=(noise()-.5)*12+3*Math.sin(j*.83)+5*Math.cos(j*.069)
     for(let i=0;i<w;i++){
       const p=(j*w+i)*3
       const wear=Math.max(0,Math.sin(i*.031+j*.017)+Math.cos(j*.045-.015*i)+Math.sin(i*.083+j*.057))
       const uneven=Math.sin(i*.013+j*.017)*.9+Math.cos(j*.062+i*.02)*.45
       const sx=Math.max(0,Math.min(w-1,Math.round(i+uneven+(noise()-.5)*1.3)))
       const sy=Math.max(0,Math.min(h-1,Math.round(j+.5*Math.cos(i*.064)+noise()-.5)))
       const n=(noise()+noise()-1)*21+line+3*Math.sin(i*2.7+j*.55)
       const fade=wear*.073+noise()*.058
       for(let ch=0;ch<3;ch++){
         const v=copy[(sy*w+sx)*3+ch]
         raw[p+ch]=Math.max(0,Math.min(255,v*(1-fade)+[213,193,157][ch]*fade+n))
       }
     }
   }
 }
 panels.push({input:raw,raw:{width:w,height:h,channels:3},left:x,top:y})
 svg=''
}
for(let id=0;id<4;id++){
 const [a,b,c,d,e,f,g]=inks[id]
 const rich=id<2
 block(0,0,768,512,c)
 // The hem occupies eight pixels beyond the inner sampling window.
 for(const [x,col] of [[11,a],[16,b],[20,d],[28,b],[32,c],[39,rich?b:g],[81,c],[87,e],[90,d],[98,b],[102,c],[105,a]])block(x,x,780,520,col)
 for(const vertical of [false,true]){
   const L=vertical?512:768
   const corner=(u,v,fn)=>vertical?turn(v,u,90,fn):turn(u,v,0,fn)
   for(const t of [24,94]){
     const count=vertical?30:48
     for(let j=0;j<count;j++)corner(t+(L-t)*j/count,t,()=>rhomb(0,0,6,3.8,e))
   }
   for(let j=0;j<(vertical?8:13);j++){
     const u=60+(L-60)*j/(vertical?8:13)
     corner(u,60,()=>{
       if(rich){
         rhomb(0,0,26,19.5,j%2?d:c)
         blossom(0,0,15,j%2?g:e,b,c)
         rhomb(26,-9,5,7,f)
         rhomb(26,9,5,7,d)
       }else{
         rhomb(0,0,29,18,c);rhomb(0,0,24,14,a)
         rhomb(0,0,15,7,id===3?g:d)
       }
     })
   }
 }
 if(rich){
   for(let j=0;j<14;j++)for(let i=0;i<18;i++){
     const x=125+i*38+(j%2?19:0),y=126+j*31
     if((i+j)%3)blossom(x,y,7,[e,b,f][(i+j*7)%3],a,d)
     else rhomb(x,y,5,7,d)
   }
   // Scalloped spandrels frame a stepped medallion.
   for(const [r,col] of [[206,c],[198,b],[186,d],[175,f],[164,c]]){
     const path=[[106,106]]
     for(let i=0;i<=12;i++)path.push([106+r*(12-i)/12,106+r*i/12+(i%2?9:0)])
     polygon(path,col)
   }
   hook(161,157,49,b,d,e)
   for(const [r,col] of [[262,c],[253,b],[245,d],[232,c],[219,b],[210,id?f:a],[184,c],[145,d],[136,b],[131,c]]){
     const path=[]
     for(let j=0;j<48;j++){
       const t=j*Math.PI/24,k=j%6===0?1:j%2?.82:.87
       path.push([768+1.23*r*Math.cos(t)*k,512+r*Math.sin(t)*k])
     }
     polygon(path,col)
   }
   for(let j=0;j<9;j++){
     const t=j*Math.PI/16
     blossom(768-205*Math.cos(t),512-167*Math.sin(t),14,b,d,e)
   }
   for(const [x,y,r] of [[768,512,117],[346,512,88],[456,250,64],[245,327,68],[768,192,60],[604,170,41]]){
     hook(x,y,r,b,c,e)
     blossom(x,y,r*.29,d,b,f)
   }
 }else{
   for(let j=0;j<6;j++)for(let i=0;i<9;i++){
     const x=151+i*72+(j%2?36:0),y=150+j*72
     if(id===2)hook(x,y,27,j%2?d:f,b,c)
     else{
       rhomb(x,y,37,35,f);rhomb(x,y,34,32,a)
       rhomb(x,y,14,12,g);rhomb(x,y,11,9,a)
     }
   }
 }
 await bake(id%2*768,Math.floor(id/2)*512,768,512,true)
}
// Two cushion faces and a blanket panel. Use a neutral warp so that
// the fabric colour chosen in the editor remains visible underneath.
for(let id=0;id<2;id++){
 const [a,b,c,d,e,f]=inks[id]
 block(0,0,512,512,b)
 for(let j=-1;j<8;j++){
   const x=j*80+14
   for(const [shift,width,col] of [[0,42,id?f:d],[44,6,e],[57,8,c],[70,2,e]])block(x+shift,0,width,512,col)
   for(let k=0;k<11;k++){
     const y=k*52+(j%2)*26
     rhomb(x+21,y,17,25,c);rhomb(x+21,y,12,17,b);rhomb(x+21,y,7,9,id?a:d)
   }
 }
 if(!id)for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=128)hook(x+64,y+64,61,b,d,c)
 await bake(1536,id*320,512,512,true)
 const swatch=panels.at(-1)
 swatch.input=await sharp(swatch.input,{raw:swatch.raw}).resize(512,320,{fit:'fill'}).raw().toBuffer()
 swatch.raw.height=320
}
// Thirty-two foil masks on the remaining strip. Titles face along
// the spine and leave a printer's mark and headbands at the ends.
const titles=[
 'TERRAIN','MODERN FORM','CITIES','ARCHIVE','HAUS','LIGHT','ON TIMBER','COLOUR',
 'NORD','THE LAKE','STILL LIFE','WOVEN','OBSERVATORY','STUDIO','SHELTER','STONE',
 'MATERIAL','FOLIO','FIELD NOTES','ROOFS','THE EAST','DUSK','RIVER','ATLAS',
 'LANDSCAPE','HABITAT','PLATEAU','BIRCH','MARGIN','ATELIER','GLASS','THE GARDEN'
]
block(0,0,512,384,'#050505')
for(const [i,title] of titles.entries()){
 const foil=['#f5cb85','#f3efe3','#b29d7d'][i%3]
 const x=(i%16)*32,y=Math.floor(i/16)*192
 const letter=(text,size,col)=>'<text font-family="DejaVu Sans" font-size="'+size+'" fill="'+col+'" text-anchor="middle" dominant-baseline="central">'+text+'</text>'
 turn(x+16,y,0,()=>{
   if(i%4===0)for(const y of [11,16,146,151])block(-12,y,24,1.8,foil)
   if(i%4===1)block(-11,15,22,10,foil)
   if(i%4===2)for(let k=0;k<4;k++)block(-11,136+k*4,22,2,foil)
   turn(0,81,90,()=>{svg+=letter(title,Math.min(16,143/title.length),foil)})
   if(i%2)turn(0,165,0,()=>{svg+=letter(String(i+1).padStart(2,'0'),10,foil)})
   else rhomb(0,168,5,6,foil)
 })
}
await bake(1536,640,512,384,false)
await sharp({create:{width:2048,height:1024,channels:3,background:'#948673'}}).composite(panels).webp({quality:79,effort:5}).toFile('public/finishes/loom.webp')
