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
  // A forked branch with alternating secondary stems and lanceolate leaves.
  // Leave the perimeter empty: even minified cutouts must have no square rim.
  const stem=(x,y,u,v,w)=>{
   ctx.strokeStyle='#524438'
   ctx.lineWidth=w
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  function leaf(x,y,angle,length,width,tint){
   ctx.save()
   ctx.translate(x,y)
   ctx.rotate(angle)
   ctx.beginPath()
   ctx.moveTo(0,0)
   ctx.bezierCurveTo(width*.8,-length*.2,width,-length*.5,0,-length)
   ctx.bezierCurveTo(-width*.94,-length*.54,-width*.95,-length*.27,0,0)
   ctx.fillStyle=tint
   ctx.fill()
   ctx.restore()
  }
  const palette=['#d0d5c6','#b0baa0','#e3e3d3','#a0ac8d','#fcf8de','#c5c6a6']
  let ax=128,ay=228
  for(let j=0;j<14;j++){
   const x=126+Math.sin(j*.52)*10, y=211-j*11
   stem(ax,ay,x,y,3.8-.21*j);ax=x;ay=y
   const dir=j%2?1:-1
   const reach=dir*(65+27*Math.sin(j*.27))*(.82+.18*rand())*(1-.027*j)
   const rise=24+rand()*22
   stem(x,y,x+reach,y-rise,1.5)
   for(let k=1;k<=8;k++){
    const u=x+reach*k/8,v=y-rise*k/8
    const a=dir*(.82+(k%2?-.68:.72)+.27*rand())
    const length=15+rand()*20
    const endX=u+Math.sin(a)*length,endY=v-Math.cos(a)*length
    stem(u,v,endX,endY,.94)
    for(let i=0;i<5;i++){
     const t=(i+1)/5
     const X=u+(endX-u)*t,Y=v+(endY-v)*t
     if(X<21||X>235||Y<21||Y>233)continue
     leaf(X,Y,a+(i%2?-.72:.72)+rand()*.45,7+rand()*8,2.4+rand()*2.8,palette[Math.floor(rand()*palette.length)])
    }
   }
  }
 }
 // Extend leaf colour through transparent texels. Otherwise bilinear
 // filtering and mip generation create dark ink-like outlines on the cards.
 const bytes=ctx.getImageData(0,0,256,256).data
 for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]===0){
   bytes[i]=183;bytes[i+1]=188;bytes[i+2]=164
 }
 const map=new T.DataTexture(new Uint8Array(bytes.buffer),256,256)
 map.flipY=true
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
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
  // Light the spray as one cluster: use the card's position in the crown
  // instead of its arbitrary facing. No normals or PCF per cutout fragment.
  const mat=new T.MeshBasicMaterial({map:sprite(grass,rnd),side:T.DoubleSide,alphaTest:.255,alphaToCoverage:true})
  mat.onBeforeCompile=s=>{
   s.uniforms.dayGain=env.dayGain||{value:1}
   s.uniforms.swayTime=env.time
   s.uniforms.storm=env.rain
   s.uniforms.cloudCover=env.cloud||{value:0}
   s.vertexShader='uniform float dayGain,swayTime,storm,cloudCover;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 center=instanceMatrix[3].xyz;
     float phase=dot(center.xz,vec2(.34,.18));
     transformed.x+=sin(swayTime*1.52+phase)*uv.y*(.019+.036*storm);
     float sun=.5+.5*sin(dot(center,vec3(2.85,4.7,1.9)));
     float exposure=mix(.59,1.12,sun)*(.68+.59*uv.y);
     vColor.rgb*=mix(vec3(1.045,.98,.89)*exposure,vec3(.69,.78,.85),cloudCover)*(1.-.24*storm)*dayGain;`)
   // Light bleeding through thin leaf edges without depth sorting.
   s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
     diffuseColor.rgb+=diffuseColor.rgb*(1.-diffuseColor.a)*vec3(.26,.22,.11);`)
  }
  // Bend the twig through two shallow facets, so an oblique view never
  // collapses every leaf on a stem to a single edge.
  const geometry=new T.PlaneGeometry(1,1,grass?1:2)
  if(!grass){
   const p=geometry.attributes.position
   p.setZ(1,.125);p.setZ(4,.075)
  }
  for(const cell of plantCells(instances,([x,,z])=>[x,z])){
  const count=cell.filter(r=>!r[6]).length
  const mesh=new T.InstancedMesh(geometry,mat,count)
  mesh.receiveShadow=false
  mesh.castShadow=!grass
  let i=0
  cell.forEach(([x,y,z,w,h,color,omit])=>{
   matrix.position.set(x,y,z)
   matrix.rotation.set(grass?rnd()*.32-.16:rnd()*1.87-.93,rnd()*6.28,grass?rnd()*.46-.23:rnd()*1.5-.75)
   if(omit)return
   matrix.scale.set(w,h,1)
   matrix.updateMatrix()
   mesh.setMatrixAt(i,matrix.matrix)
   mesh.setColorAt(i++,color)
  })
  if(!count)continue
  mesh.name=grass?'verge':'sprays'
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius+=.35
  root.add(mesh)
  }
 }
 const branches=[],verge=[]
 for(const [m,color,omit] of parts){
  const p=new T.Vector3().setFromMatrixPosition(m),size=new T.Vector3().setFromMatrixScale(m)
  const count=size.y<.53?6:size.y<1?8:10
  for(let i=0;i<count;i++){
   const a=i*2.4+p.x
   const y=(i+.5)/count-.5
   const radius=Math.sqrt(.25-y*y)*(.47+rnd()*.37)
   const scale=.72+rnd()*.24
   branches.push([p.x+Math.cos(a)*size.x*radius,p.y+size.y*y*.91,p.z+Math.sin(a)*size.z*radius,size.x*scale,size.y*scale,color.clone().multiplyScalar(1.12+y*.78-.23*Math.cos(a+.93)),omit])
  }
 }
 for(const [x,z,len,across] of [[-13,5.75,31,true],[-14,12.25,67,true],[-51,-31,101,true],[-51,-26,101,true],[17,-24,30,false],[18,-24,30,false],[24,-24,30,false],[24,12,25,false],[19,12,25,false],[18,12,25,false],[25,13,24,false],[-22,-24,24,false],[19,-24,30,false]]){
  for(let t=0;t<len;t+=.123){
   const X=x+(across?t:rnd()),Z=z+(across?rnd():t)
   if(Math.abs(X-22)<2.5||Math.abs(X+19)<2.5||Math.abs(Z+28)<2.46||Math.abs(Z-9)<2.92)continue
   if(Math.abs(X-3)<18.35&&Math.abs(Z+10)<14.4)continue
   if([[-33,12],[2,24],[37,-3]].some(([u,v])=>Math.abs(X-u)<11.88&&Math.abs(Z-v)<8.88))continue
   const h=.08+rnd()**2*(.22+.12*Math.sin(X+Z*.85))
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
   const h=.096+.2*rnd()
   for(let j=0;j<4;j++){
    const t=h*(.68+rnd()*.79)
    verge.push([X+rnd()*.44-.22,t*.44,Z+rnd()*.44-.22,.34,t,c])
   }
  }
 }
 batch(false,branches)
 batch(true,verge)
}
