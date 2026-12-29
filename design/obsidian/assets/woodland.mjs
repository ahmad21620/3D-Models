// node design/obsidian/assets/woodland.mjs
// Project individual, seeded branch systems at 2x. Keep occlusion and
// bent normals in the atlas so the solar presets can move the key light.
import sharp from 'sharp'

const tile=512,size=tile*4,rgba=Buffer.alloc(size*size*4)
let seed=202609
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const signed=()=>rand()*2-1
const clamp=x=>Math.min(1,Math.max(0,x))
for(let species=0;species<16;species++){
 const depth=new Float32Array(tile*tile).fill(-2),tone=new Float32Array(tile*tile)
 function dab(x,y,z,r,c){
   const X=(x+.5)*tile,Y=(1-y)*tile,R=r*tile
   for(let j=Math.max(2,Math.floor(Y-R));j<=Math.min(tile-3,Y+R);j++)
    for(let i=Math.max(2,Math.floor(X-R));i<=Math.min(tile-3,X+R);i++){
      const d=R*R-(i-X)**2-(j-Y)**2,index=j*tile+i
      if(d<0)continue
      const h=z+Math.sqrt(d)/tile
      if(h>depth[index]){depth[index]=h;tone[index]=c}
    }
 }
 function stem(x,y,z,X,Y,Z,r){
   const n=Math.ceil(Math.hypot(X-x,Y-y)*tile)
   for(let i=0;i<=n;i++){
     const a=i/Math.max(1,n)
     dab(x+(X-x)*a,y+(Y-y)*a,z+(Z-z)*a,r*(1-.66*a),-.53)
   }
 }
 function tuft(x,y,z,r){
   const value=.64+.32*rand()
   for(let i=0;i<16;i++){
     const u=signed(),v=signed(),w=signed()
     if(u*u+v*v+w*w>1)continue
     const m=r*(.14+.32*rand())
     for(let j=0;j<39;j++){
       const a=signed(),b=signed(),c=signed()
       if(a*a+b*b+c*c>1)continue
       dab(x+r*u+m*a,y+(r*v+m*b)*.78,z+r*w+m*c,.0013+.004*rand(),value+.23*b+.19*signed())
     }
   }
 }
 const lean=signed()*.042
 stem(0,-.015,0,lean,.85,0,.014)
 if(species<8){
   // Whorls with sagging secondaries and a lifted terminal shoot.
   const width=species<4?.31:.155
   for(let i=0;i<142;i++){
     const y=.094+i*.0061,a=i*2.4+rand()*.63
     const reach=width*(.69+.48*rand())*Math.pow(1-y,species<4?.81:.34)
     const x=reach*Math.cos(a),z=reach*Math.sin(a)
     const slope=species<4?-.24:.84
     stem(y*lean,y,0,y*lean+x,y+slope*reach,z,.003)
     for(let j=0;j<8;j++){
       const t=.19+j*.115
       tuft(y*lean+t*x,y+reach*t*(slope-.41*(1-t))+.008*signed(),t*z,.013+.029*(1-y)*(.87+rand()*.55))
     }
   }
   for(let i=0;i<21;i++)tuft(lean,.85+i*.006,0,.009+.019*(1-i/21))
 }else{
   const width=species<12?.36:.29
   for(let i=0;i<43;i++){
     const a=i*2.4+rand(),k=rand(),h=.36+.51*k
     const reach=width*(.47+.54*rand())*Math.sqrt(1-((h-.58)/.32)**2)
     const x=reach*Math.cos(a),z=reach*Math.sin(a)
     const base=.185+k*.43
     stem(lean*base,base,0,.68*x,h-.154,.68*z,.007)
     stem(.68*x,h-.154,.68*z,x,h,z,.004)
     for(let j=0;j<29;j++){
       const r=.044+.035*rand()
       tuft(x+.073*signed(),h+.066*signed(),z+.073*signed(),r)
     }
   }
 }
 for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
   const j=y*tile+x,d=depth[j]
   if(d< -1)continue
   const k=4*((Math.floor(species/4)*tile+y)*size+species%4*tile+x)
   // Visibility cone from projected depth, sampled at four scales.
   let occ=0,nx=0,ny=0
   for(const r of [3,9,23,52])for(let i=0;i<12;i++){
     const a=i*Math.PI/6,u=Math.cos(a),v=Math.sin(a)
     const X=x+Math.round(r*u),Y=y-Math.round(r*v)
     const h=X<0||Y<0||X>=tile||Y>=tile?-2:depth[Y*tile+X]
     const slope=Math.max(-1,Math.min(1,(h-d)*tile/r))
     occ+=Math.max(0,slope)*(.55+.45*v)
     nx-=u*slope;ny-=v*slope
   }
   const wood=tone[j]<0
   rgba[k]=255*clamp((wood?.21:.73*tone[j])*(1-.029*occ))
   rgba[k+1]=255*clamp(.5+nx/36)
   rgba[k+2]=255*clamp(.5+ny/36)
   rgba[k+3]=255
 }
}
await sharp(rgba,{raw:{width:size,height:size,channels:4}}).resize(size/2).webp({quality:86,alphaQuality:94,effort:6})
 .toFile('public/finishes/woodland.webp')
