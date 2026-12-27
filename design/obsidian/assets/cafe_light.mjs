// Bake directly from Walk's instanced meshes. No browser, camera or GPU required.
// node design/obsidian/assets/cafe_light.mjs
import {createServer} from 'vite'
import * as T from 'three'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'

const vite=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
const load=name=>vite.ssrLoadModule('/src/obsidian/'+name+'.js')
const {plans,furnishing}=await load('plans')
const {kit}=await load('model')
const {joinery}=await load('joinery')
const {object,finishedY}=await load('objects')
const {glazing,rearLimit}=await load('enclosure')
await vite.close()
const q=plans[1][0],items=furnishing(q),r=new T.Group(),k=kit(r,true)
assert.deepEqual([q.key,q.w,q.d],['1-0',8,6])
for(const o of items)object(k,o,0)
k.finish()
r.updateMatrixWorld(true)
const vertices=[],triangles=[]
for(const mesh of r.children){
 const {index,attributes:{position:p}}=mesh.geometry
 const trans=new T.Matrix4(),v=new T.Vector3()
 for(let j=0;j<mesh.count;j++){
   mesh.getMatrixAt(j,trans)
   trans.premultiply(mesh.matrixWorld)
   const start=vertices.length
   for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(trans)
     vertices.push([v.x,v.y-finishedY,v.z])
   }
   for(let i=0;i<(index?.count||p.count);i+=3){
     const key=a=>start+(index?index.getX(i+a):i+a)
     const a=key(0),b=key(1),c=key(2)
     if(Math.max(vertices[a][1],vertices[b][1],vertices[c][1])>.0001)triangles.push(a,b,c)
   }
 }
}
const density=128,W=q.w*density,H=q.d*density,n=W*H
const covered=new Uint8Array(n),sums=new Float32Array(3*n)
const projected=vertices.map(()=>[0,0])
// Scan convert the union of the silhouettes from one source. Using the
// union prevents a caster with many overlapping parts from going black.
function fill(a,b,c){
 if(a[1]>b[1])[a,b]=[b,a]
 if(b[1]>c[1])[b,c]=[c,b]
 if(a[1]>b[1])[a,b]=[b,a]
 const first=Math.max(0,Math.ceil(a[1])),end=Math.min(H,Math.ceil(c[1]))
 if(first>=end)return
 const slope=(c[0]-a[0])/(c[1]-a[1])
 for(let y=first;y<end;y++){
   const x0=a[0]+slope*(y-a[1])
   const u=y<b[1]?a:b,v=y<b[1]?b:c
   const x1=u[0]+(v[0]-u[0])*(y-u[1])/(v[1]-u[1])
   const lo=Math.max(0,Math.ceil(Math.min(x0,x1))),hi=Math.min(W,Math.ceil(Math.max(x0,x1)))
   if(hi>lo)covered.fill(1,y*W+lo,y*W+hi)
 }
}
function shadow(x,y,z){
 covered.fill(0)
 const top=y-.0002
 for(let j=0;j<vertices.length;j++){
   const v=vertices[j],p=projected[j],t=y/(y-Math.min(top,v[1]))
   p[0]=W*.5-.5+density*(x+(v[0]-x)*t)
   p[1]=H*.5-.5+density*(z+(v[2]-z)*t)
 }
 // Clip the few triangles crossing a low source before perspective divide.
 for(let j=0;j<triangles.length;j+=3){
   const a=triangles[j],b=triangles[j+1],c=triangles[j+2]
   const A=vertices[a],B=vertices[b],C=vertices[c]
   if(Math.min(A[1],B[1],C[1])>=top)continue
   if(Math.max(A[1],B[1],C[1])<top)fill(projected[a],projected[b],projected[c])
   else{
     const polygon=[]
     let u=C
     for(const i of [a,b,c]){
       const v=vertices[i]
       if((u[1]<top)!==(v[1]<top)){
         const t=(top-u[1])/(v[1]-u[1])
         const p=(j,o)=>o+(u[j]+(v[j]-u[j])*t-o)*y/(y-top)
         polygon.push([W*.5-.5+density*p(0,x),H*.5-.5+density*p(2,z)])
       }
       if(v[1]<top)polygon.push(projected[i])
       u=v
     }
     fill(...polygon)
     if(polygon.length===4)fill(polygon[0],polygon[2],polygon[3])
   }
 }
}
// Unit radiance patches, CIE diffuse form factor cos(A) cos(B) dA / (pi r^2).
const sky=[],led=[],bounce=[]
for(let i=0;i<16;i++)for(let j=0;j<6;j++){
 const h=glazing.head-glazing.sill
 sky.push([-3.84+(i+.5)*.48,glazing.sill+(j+.5)*h/6-finishedY,-3,0,0,1,.48*h/6])
}
joinery({box(color,x,y,z,w,h,d){
 if(color==='!#fbfdff')led.push([x,y-h*.5-finishedY,z,0,-1,0,.91])
 if(color==='!#fff0d9')for(let i=0;i<16;i++)
   led.push([x,y-h*.5-finishedY,z+d*((i+.5)/16-.5),0,-1,0,w*d*4/16])
}},q,true,rearLimit(q))
assert.ok(led.length>20)
// Integrate sky irradiance at diffuse wall and ceiling patches, then
// transport their reflected radiance to the floor through the furniture.
function patch(x,y,z,nx,ny,nz,area,albedo){
 let incoming=0
 for(const [u,v,w,,,,weight] of sky){
   const dx=u-x,dy=v-y,dz=w-z,d2=dx*dx+dy*dy+dz*dz
   incoming+=weight*Math.max(0,nx*dx+ny*dy+nz*dz)*(-dz)/(Math.PI*d2*d2)
 }
 bounce.push([x,y,z,nx,ny,nz,area*incoming*albedo])
}
for(let i=0;i<10;i++)for(let j=0;j<8;j++)patch(-3.6+.8*i,3.09,-2.625+.75*j,0,-1,0,.6,.66)
for(const s of [-1,1])for(let i=0;i<8;i++)for(let j=0;j<4;j++)
 patch(s*3.82,.4+.75*j,-2.625+.75*i,-s,0,0,.5625,s<0?.69:.36)
for(let i=0;i<10;i++)for(let j=0;j<4;j++)
 patch(-3.6+.8*i,.4+.75*j,2.96,0,0,-1,.6,.31)
const groups=[sky,bounce,led]
for(const [channel,lights] of groups.entries()){
 for(const [x,y,z,nx,ny,nz,power] of lights){
   shadow(x,y,z)
   const weight=y*power/Math.PI
   for(let j=0,h=channel*n;j<H;j++){
     const dz=(j+.5)/density-3-z,other=dz*dz+y*y,base=dz*nz-y*ny
     for(let i=0;i<W;i++,h++){
       if(covered[j*W+i])continue
       const dx=(i+.5)/density-4-x,d2=dx*dx+other
       sums[h]+=weight*Math.max(0,base+nx*dx)/(d2*d2)
     }
   }
 }
 console.log(lights.length,'sources',sums.subarray(channel*n,(channel+1)*n).reduce((a,b)=>Math.max(a,b)))
}
// Square-root encoding preserves contact detail in the shadows.
// Cosine-weighted hemisphere, independent of the window and luminaires.
// The receiver sees less reflected light near the feet and the plinth.
const visible=new Uint8Array(n),samples=96
for(let j=0;j<samples;j++){
 const t=(j+.5)/samples,angle=2.39996323*j,dist=1000*Math.sqrt(t)
 shadow(dist*Math.cos(angle),1000*Math.sqrt(1-t),dist*Math.sin(angle))
 for(let i=0;i<n;i++)visible[i]+=1-covered[i]
}
const rgb=Buffer.alloc(4*n)
for(let i=0;i<n;i++){
 for(let c=0;c<3;c++)
   rgb[4*i+c]=Math.min(255,Math.round(255*Math.sqrt(sums[c*n+i]*[1.9,6,1][c])))
 rgb[4*i+3]=Math.round(255*(.26+.74*visible[i]/samples))
}
await sharp(rgb,{raw:{width:W,height:H,channels:4}}).blur(.84).png({compressionLevel:9})
 .toFile('public/finishes/cafe-light.png')
await writeFile('src/obsidian/cafeLayout.json',JSON.stringify(items,null,1)+'\n')
console.log(triangles.length/3,'triangles',W,H)
