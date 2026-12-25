// Run from the repository root with node design/obsidian/assets/transport.mjs.
// Unit daylight response only. No presets, furniture or editable fixture data.
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const code=(await build({stdin:{contents:`
 export * from './src/obsidian/transport'
 export * from './src/obsidian/enclosure'
 export * from './src/obsidian/plans'
`,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false})).outputFiles[0].text
const lib={}
new Function('module','require',code)(lib,createRequire(import.meta.url))
const {plans,hasWindow,rearPlane,glazing,zones,start,width,height,chart,pad,pitch,index}=lib.exports
const data=Buffer.alloc(width*height*3),used=new Uint8Array(width*height)
const pi=Math.PI,H=3.24
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)}
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const norms=[[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]
function solve(q,zid){
 const W=q.w/2,D=q.d/2,f=rearPlane(q),glass=hasWindow(q)
 const back=x=>f?f.at(x):-D
 const bays=f?.bays||1
 const [ox,oy]=start(zid)
 // Receiver chart 0=floor, 1=soffit, 2/3=left/right, 4/5=rear/front.
 function at(face,u,v){
   const x=(u-.5)*q.w,side=face===2?-W:W,z=back(x)+(D-back(x))*v
   if(face<2)return [x,face?H:0,z]
   if(face<4)return [side,H*v,back(side)+(D-back(side))*u]
   if(face<6)return [x,H*v,face===4?back(x):D]
   return [x,[.27,1.52,2.77][face-6],z]
 }
 const pane=(x,y)=>glass&&y>glazing.sill+.024&&y<glazing.head&&Math.abs(y-glazing.transom)>.028&&
   Math.abs((x+W)-Math.round((x+W)*bays/q.w)*q.w/bays)>glazing.post/2
 const opening=(face,x,y)=>face===4&&pane(x,y)||face===5&&Math.abs(x)<.8175&&y<H*.88
 const window=[],patches=[]
 if(glass){
   const xs=8*bays,ys=12
   for(let j=0;j<ys;j++)for(let i=0;i<xs;i++){
     const x=q.w*((i+.5)/xs-.5),y=glazing.sill+(glazing.head-glazing.sill)*(j+.5)/ys
     if(pane(x,y))window.push([x,y,back(x),0,0,1,(q.w-bays*glazing.post)*(glazing.head-glazing.sill-.08)/(xs*ys)])
   }
 }
 // The aperture and six patches are planar. Integrate the cosine-weighted
 // solid angle of each source cell. Clamp near singularities by its area.
 function gather(p,n,sources){
   let E=0
   for(const a of sources){
     const x=a[0]-p[0],y=a[1]-p[1],z=a[2]-p[2]
     const inCos=n?Math.max(0,x*n[0]+y*n[1]+z*n[2]):Math.sqrt(x*x+y*y+z*z)*.53
     const outCos=-(x*a[3]+y*a[4]+z*a[5])
     if(outCos>0&&inCos>0){
       const d=x*x+y*y+z*z
       E+=inCos*outCos*a[6]/(pi*d*d+d*a[7])
     }
   }
   return Math.min(1,E)
 }
 for(const a of window)a.push(a[6])
 if(glass){
   // Diffuse reflectance by fixed face. Only the light transport operator
   // gets stored. Changing the sky or lamps doesn't load a second dataset.
   for(let face=0;face<6;face++){
     const area=[q.w*q.d,q.w*q.d,H*q.d,H*q.d,H*q.w,H*q.w][face]/32
     for(let v=0;v<4;v++)for(let u=0;u<8;u++){
       const p=at(face,(u+.5)/8,(v+.5)/4)
       if(opening(face,p[0],p[1]))continue
       const rho=[.38,.79,.53,.62,.48,.54][face]
       const E=gather(p,norms[face],window)
       patches.push([...p,...norms[face],area*rho*E,area,rho])
     }
   }
   const second=patches.map(a=>a[8]*a[7]*gather(a,a.slice(3,6),patches))
   patches.forEach((a,i)=>a[6]+=second[i])
 }
 // Trace from a local reflection probe in the shell. Encode window,
 // floor and soffit radiance separately for relighting by the active sky.
 function reflection(u,v,rough){
   let x=u*2-1,y=v*2-1,z=1-Math.abs(x)-Math.abs(y)
   if(z<0)[x,y]=[(1-Math.abs(y))*Math.sign(x),(1-Math.abs(x))*Math.sign(y)]
   const d=unit([x,y,z]),a=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0])),b=cross(d,a)
   const sum=[0,0,0],count=64
   for(let i=0;i<count;i++){
     const t=(i+.5)/count,r=rough**2*Math.sqrt(t/(1-t)),phi=2.39996323*i
     const dx=r*Math.cos(phi),dy=r*Math.sin(phi)
     const [X,Y,Z]=d.map((c,k)=>c+dx*a[k]+dy*b[k])
     const tx=W/Math.abs(X),ty=H*.5/Math.abs(Y),tz=Z<0?back(0)/(Z+Math.tan(f?.yaw||0)*X):D/Z
     const near=Math.min(tx,ty,tz)
     if(near===tz&&Z<0&&pane(X*near,H*.5+Y*near))sum[0]++
     else if(near===ty)sum[Y<0?1:2]++
   }
   return sum.map(x=>x/count)
 }
 for(let face=0;face<12;face++){
   const left=ox+face%4*pitch,top=oy+Math.floor(face/4)*pitch
   for(let v=0;v<chart;v++)for(let u=0;u<chart;u++){
     const a=(u+.5)/chart,b=(v+.5)/chart
     let rgb
     if(face<9){
       const p=at(face,a,b),n=norms[face]
       const direct=gather(p,n,window),bounce=gather(p,n,patches)
       const gap=Math.min(W-Math.abs(p[0]),D-p[2],p[2]-back(p[0]))
       const edges=[W-Math.abs(p[0]),Math.min(p[1],H-p[1]),Math.min(D-p[2],p[2]-back(p[0]))]
       const ambient=face<6?edges.sort((a,b)=>a-b)[1]:gap
       rgb=[direct,bounce*2,.55+.45*(1-Math.exp(-Math.max(ambient,0)*5))]
     }else rgb=reflection(a,b,[.13,.45,.82][face-9])
     const off=((top+v+pad)*width+left+u+pad)*3
     for(let j=0;j<3;j++)data[off+j]=Math.round(255*Math.min(1,Math.sqrt(rgb[j])))
   }
   for(let v=0;v<pitch;v++)for(let u=0;u<pitch;u++){
     const off=(top+v)*width+left+u
     assert.ok(!used[off]++)
     const cl=x=>Math.min(chart+pad-1,Math.max(pad,x))
     const src=(top+cl(v))*width+left+cl(u)
     if(src!==off)data.copy(data,off*3,src*3,src*3+3)
   }
 }
}
zones.forEach(solve)
assert.equal(used.reduce((s,v)=>s+v,0),zones.length*12*pitch*pitch)
assert.equal(Object.keys(index).length,plans.flat().length)
const file='public/finishes/transport.png'
const result=await sharp(data,{raw:{width,height,channels:3}}).png({compressionLevel:9}).toFile(file)
const report={zones:zones.length,charts:zones.length*12,pad,bytes:result.size,width,height,rooms:index}
if(process.argv[2]){
 mkdirSync(process.argv[2],{recursive:true})
 writeFileSync(process.argv[2]+'/bake.json',JSON.stringify(report,null,2))
}
console.log(zones.length,'zones',plans.flat().length,'rooms',report.charts,'padded charts',result.size,'bytes')
