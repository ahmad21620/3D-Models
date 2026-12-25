import * as T from 'three'

// Generate a branch silhouette once. The same cutout is shared by the tree crowns.
function sprite(grass,rand){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const ctx=canvas.getContext('2d')
 if(grass){
  for(let i=0;i<80;i++){
   const x=45+rand()*164,y=rand()*180
   ctx.fillStyle=rand()<.5?'#b8b287':'#ffffff'
   ctx.beginPath()
   ctx.moveTo(x,256)
   ctx.quadraticCurveTo(x,y+47,x+(rand()-.5)*92,y)
   ctx.lineTo(x+3+rand()*4,256)
   ctx.fill()
  }
 }else{
  ctx.strokeStyle='#59442a'
  ctx.lineWidth=1.5
  for(let j=0;j<21;j++){
   const y=240-j*10.4,u=128+Math.sin(j)*8
   const x=128+(j%2?1:-1)*(51+rand()*57)
   ctx.beginPath()
   ctx.moveTo(128,y+26)
   ctx.lineTo(u,y)
   ctx.lineTo(x,y-38)
   ctx.stroke()
   for(let i=0;i<47;i++){
    const t=rand(),a=t*4+i
    ctx.beginPath()
    ctx.ellipse(u+(x-u)*t+Math.cos(a)*12,y-t*38+Math.sin(a)*16,1.45+rand()*1.45,3.8+rand()*3.6,a,0,Math.PI*2)
    ctx.fillStyle=['#fff','#c8caba','#89977a','#ece2b2'][Math.floor(rand()*4)]
    ctx.fill()
   }
  }
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 return map
}

// Keep visible tree detail constant. Group nearby instances for Three's
// frustum rejection, padding bounds for the maximum wind displacement.
export function plantCells(rows,position){
 const cells=new Map()
 for(const row of rows){
   const [x,z]=position(row)
   const key=Math.floor((x+54)/22)+Math.floor((z+38)/20)*10
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(row)
 }
 return cells.values()
}

export function leafyEdges(root,parts,env){
 if(typeof document==='undefined')return
 let seed=547
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 const matrix=new T.Object3D()
 function batch(grass,instances){
  const mat=new T.MeshLambertMaterial({map:sprite(grass,rnd),side:T.DoubleSide,alphaTest:.245})
  mat.onBeforeCompile=s=>{
   s.uniforms.swayTime=env.time
   s.uniforms.storm=env.rain
   s.vertexShader='uniform float swayTime,storm;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 center=instanceMatrix[3].xyz;
     transformed.x+=sin(swayTime*1.52+dot(center.xz,vec2(.34,.18)))*uv.y*(.019+.036*storm);`)
  }
  const geometry=new T.PlaneGeometry()
  for(const cell of plantCells(instances,([x,,z])=>[x,z])){
  const mesh=new T.InstancedMesh(geometry,mat,cell.length)
  mesh.receiveShadow=true
  cell.forEach(([x,y,z,w,h,color],i)=>{
   matrix.position.set(x,y,z)
   matrix.rotation.set(grass?.11:rnd()*1.7-.85,rnd()*6.28,grass?.07:rnd()*1.8-.9)
   matrix.scale.set(w,h,1)
   matrix.updateMatrix()
   mesh.setMatrixAt(i,matrix.matrix)
   mesh.setColorAt(i,color)
  })
  mesh.name=grass?'verge':'sprays'
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius+=.35
  root.add(mesh)
  }
 }
 const branches=[],verge=[]
 for(const [m,color] of parts){
  const p=new T.Vector3().setFromMatrixPosition(m),size=new T.Vector3().setFromMatrixScale(m)
  const count=size.y<.53?9:17
  for(let i=0;i<count;i++){
   const a=i*2.4+p.x
   const y=(i+.5)/count-.5
   const radius=Math.sqrt(.25-y*y)*(.6+rnd()*.33)
   const scale=.57+rnd()*.29
   branches.push([p.x+Math.cos(a)*size.x*radius,p.y+size.y*y*.91,p.z+Math.sin(a)*size.z*radius,size.x*scale,size.y*scale,color.clone().multiplyScalar(1.05+y*.8)])
  }
 }
 for(const [x,z,len,across] of [[-13,5.75,31,true],[-14,12.25,67,true],[-51,-31,101,true],[-51,-26,101,true],[17,-24,30,false],[18,-24,30,false],[24,-24,30,false],[24,12,25,false],[19,12,25,false],[18,12,25,false],[25,13,24,false],[-22,-24,24,false],[19,-24,30,false]]){
  for(let t=0;t<len;t+=.079){
   const X=x+(across?t:rnd()),Z=z+(across?rnd():t)
   if(Math.abs(X-22)<2.5||Math.abs(X+19)<2.5||Math.abs(Z+28)<2.46||Math.abs(Z-9)<2.92)continue
   if(Math.abs(X-3)<18.35&&Math.abs(Z+10)<14.4)continue
   if([[-33,12],[2,24],[37,-3]].some(([u,v])=>Math.abs(X-u)<11.88&&Math.abs(Z-v)<8.88))continue
   const h=.09+rnd()**2*.42
   verge.push([X,h*.43,Z,.63,h,new T.Color(['#74793b','#7b8d44','#939551','#b2a25c'][Math.floor(rnd()*4)]).multiplyScalar(.56+rnd()*.75)])
  }
 }
 for(const [x,z,dx,dz,len] of [[-48,-3,0,1,28],[-48,25,1,0,32],[-16,25,0,1,13]]){
   for(let i=0;i<len;i+=.062){
     if(dx&&x+i>-36.3&&x+i<-28.7)continue
     const h=.34+rnd()*.98,r=.63+rnd()*.47
     verge.push([x+i*dx-r*dz,-.76+h*.42,z+i*dz+r*dx,.48,h,new T.Color('#89994c').multiplyScalar(.4+rnd()*.75)])
   }
 }

 // Small hummocks, rather than a straight uniform hedge beside the asphalt.
 for(const [x,z,len,across] of [[-47,-30.75,97,true],[19.25,12,24,false],[24.8,13,22,false]]){
  for(let i=0;i<len;i+=.57){
   const X=x+(across?i:0),Z=z+(across?0:i)
   if(Math.abs(X-22)<2.8||Math.abs(X+19)<2.8)continue
   const c=new T.Color(rnd()<.6?'#5c712e':'#bf9c5e')
   const h=.14+.25*rnd()
   for(let j=0;j<4;j++){
    const t=h*(.68+rnd()*.79)
    verge.push([X+rnd()*.44-.22,t*.44,Z+rnd()*.44-.22,.34,t,c])
   }
  }
 }
 batch(false,branches)
 batch(true,verge)
}
