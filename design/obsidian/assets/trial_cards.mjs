// Original cutout artwork for the small import trial. Node + sharp only.
import sharp from 'sharp'
import {mkdir} from 'node:fs/promises'
const out='evidence/realism/04/'
await mkdir(out,{recursive:true})
let seed=48882
const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
const umber='#524130',parts=[]
function stem(x,y,u,v,r){
  const turn=Math.atan2(u-x,y-v)*180/Math.PI
  const w=Math.min(r*.85,2.4)
  parts.push('<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+umber+'" stroke-width="'+w+'" stroke-linecap="round"/>')
  return turn
}
function leaf(x,y,turn,size){
  const value=rnd()
  const color=['#36472c','#41582d','#586933','#788344','#7b8b4b','#8b9747','#697a39','#b4af50'][Math.floor(value*7.1)]
  const k=.66+rnd()*.44
  parts.push('<g transform="translate('+x+' '+y+') rotate('+turn+') scale('+size*k+' '+size+')">'+
    '<path fill="'+color+'" d="M0 0 Q-6 2 -8 -2 L-6 -3 -12 -6 -8 -7 -12 -13 -3 -10 -4 -16 -2 -15 0 -21 3 -14 5 -16 4 -9 12 -13 10 -8 13 -7 7 -4 9 -2 Q6 1 0 0"/>'+
    '<path fill="#f3ed98" opacity=".14" d="M0 0 L0 -19 3 -12 7 -10 1 -3Z"/>'+
    '<path fill="none" stroke="#cbc773" stroke-width=".58" opacity=".66" d="M0 3L0 -16M0 -3L8 -10M0 -4L-8 -10"/></g>')
}
for(let n=0;n<4;n++){
  parts.push('<g transform="translate('+(n%2)*320+' '+Math.floor(n/2)*320+')">')
  let x=161,y=310
  const sprigs=[]
  for(let i=0;i<8;i++){
    const u=x+(rnd()-.55)*26,v=y-27-rnd()*7
    stem(x,y,u,v,3.8-.31*i)
    for(const side of [-1,1]){
      const angle=side*(.67+rnd()*.65)
      const reach=(106+rnd()*40)*(.42+.51*Math.sin((i+1)*Math.PI/9))
      const A=Math.min(289,Math.max(31,u+Math.sin(angle)*reach))
      const B=Math.max(37,v-Math.cos(angle)*reach)
      sprigs.push([u,v,A,B])
    }
    x=u;y=v
  }
  sprigs.push([x,y,x+12,32])
  for(const [x,y,u,v] of sprigs){
    const t=stem(x,y,u,v,1.52)
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,f=.21+i*.24
      const a=t+side*(42+31*rnd())
      const X=x+(u-x)*f,Y=y+(v-y)*f
      const A=X+Math.sin(a*.01745)*14,B=Y-Math.cos(a*.01745)*14
      if(A<24||A>296||B<24)continue
      stem(X,Y,A,B,.95)
      leaf(A,B,a+18*rnd()-9,.67+rnd()*.78)
    }
    leaf(u,v,t,.84+rnd()*.53)
  }
  parts.push('</g>')
}
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640">'+parts.join('')+'</svg>'
await sharp(Buffer.from(svg)).png({palette:true,colours:160,dither:0}).toFile(out+'maple-spray.png')

// Offset the longitudinal bark furrows at several scales. The field is
// periodic in both directions. No baked sunlight in the colour texture.
const n=256,buf=Buffer.alloc(n*n*3)
const noise=Array.from({length:65536},rnd)
function cell(x,y,w,h){
  const u=Math.floor(x*w),v=Math.floor(y*h),f=x*w-u,g=y*h-v
  const sample=(a,b)=>noise[(((a%w)+w)%w)+256*(((b%h)+h)%h)]
  return (1-g)*((1-f)*sample(u,v)+f*sample(u+1,v))+g*((1-f)*sample(u,v+1)+f*sample(u+1,v+1))
}
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const y=j/n,x=i/n+.015*cell(i/n,y,8,7)+.008*cell(i/n,y,19,15)
  const grooves=Math.abs(cell(x,y,24,5)-.5)
  const v=cell(x,y,53,9)*26+cell(x,y,128,34)*23+rnd()*22+cell(x,y,8,3)*21-52*Math.exp(-grooves*34)
  buf.set([80+v,69+.93*v,56+.87*v],(i+n*j)*3)
}
await sharp(buf,{raw:{width:n,height:n,channels:3}}).png().toFile(out+'maple-bark.png')
