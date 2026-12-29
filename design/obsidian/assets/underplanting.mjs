// node design/obsidian/assets/underplanting.mjs
// Original leaf and inflorescence outlines, in four 256-square cells.
import {Resvg} from '@resvg/resvg-js'
import sharp from 'sharp'

let seed=83224
const r=()=>(seed=seed*16807%2147483647)/2147483647
const pick=palette=>palette[Math.floor(r()*palette.length)]
const sage=['#828845','#5c6927','#a09e48','#414d22','#596937','#95a454','#5e753f']
const straw=['#bf994d','#a98545','#ead191','#aa923d','#817335']
const violet=['#9286ae','#50537d','#74628f','#c6bdde','#7773a2']
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="512" viewBox="0 0 1024 256">'
function leaf(x,y,dx,dy,w,curve,color){
  svg+='<path d="M'+x+' '+y+'q'+(dx*.44+curve+w)+' '+(dy*.82)+' '+dx+' '+dy+'q'+(-dx*.56+curve-w)+' '+(-dy*.18)+' '+(-dx)+' '+(-dy)+'" fill="'+color+'"/>'
}
function bud(x,y,a,w,h,c){
 svg+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" transform="rotate('+a+' '+x+' '+y+')" fill="'+c+'"/>'
}
for(let id=0;id<4;id++){
 svg+='<g transform="translate('+id*256+' 0)">'
 for(let k=0;k<200;k++){
   const lean=2*r()-1,x=126+lean*59
   const dy=-(.41+.58*r())*(182-47*Math.abs(lean))
   const speed=lean*(12+26*r())+23*(r()-.5)
   leaf(x,259,speed,dy,1.3+r()*2.2,-speed*.69,pick(id===1&&r()<.59?straw:sage))
 }
 for(let k=0;k<(id<2?49:18);k++){
   const n=r()*2-1,x=126+43*n,y=254,dx=n*(17+31*r())+21*(r()-.5)
   const dy=-113-r()*87+42*Math.abs(n)
   const X=x+dx,Y=y+dy
   svg+='<path d="M'+x+' '+y+'q'+dx*.08+' '+dy*.64+' '+dx+' '+dy+'" stroke="'+pick(id===1?straw:sage)+'" stroke-width="'+(.91+r()*.9)+'" fill="none"/>'
   for(let j=1;j<=7;j++){
     const a=j*.115
     const u=x+dx*(.16*(1-a)*a+a*a),v=y+dy*(1.28*(1-a)*a+a*a)
     leaf(u,v,(j%2?1:-1)*(.5+r())*(27-j*2.7),-r()*28,id===1?1.72:2.4+r()*5,4*r()-2,pick(id===1?straw:sage))
   }
   if(id===1||id===2){
     const count=id===1?15:32
     for(let j=0;j<count;j++){
       const t=j/count
       const u=X+t*dx*.29+(j%2?1:-1)*(1-t*.57)*r()*6
       bud(u,Y-t*38,dx*.32+(j%2?32:-32),.86+r()*1.34,1.2+r()*2.5,pick(id===1?straw:violet))
     }
   }else if(id===3){
     const size=.47+r()*.75
     for(let j=0;j<12;j++){
       const a=Math.PI*j/6
       bud(X+Math.cos(a)*5*size,Y+Math.sin(a)*3*size,90+a*180/Math.PI,1.4*size,3.8*size,pick(['#e4dbc4','#fffae5','#d6d3c7']))
     }
     bud(X,Y,0,3*size,2.1*size,'#edae32')
   }
 }
 for(let j=0;j<118;j++){
   const s=r()*2-1
   leaf(128+53*s,258,s*(32+24*r()),-r()*96,2+r()*5.4,3-r()*6,pick(id===1?straw:sage))
 }
 svg+='</g>'
}
const image=new Resvg(svg+'</svg>').render().asPng()
await sharp(image).resize(1024).webp({quality:90,alphaQuality:94,effort:6}).toFile('public/finishes/perennials.webp')
