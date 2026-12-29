import {cutout,sprayMaterial} from './foliage'
import * as T from 'three'
import {modelParts} from './models'

// Generate a branch silhouette once. The same cutout is shared by the tree crowns.
export function sprite(grass,rand,family){
 const canvas=document.createElement('canvas')
 const N=grass?256:512
 canvas.width=canvas.height=N
 const ctx=canvas.getContext('2d')
 ctx.scale(N/256,N/256)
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
   const narrow=family==='willow'||family==='olive'
   ctx.rotate(narrow?angle*.66:angle)
   if(narrow){length*=1.24;width*=.57}
   else if(family==='fruit'){length*=.94;width*=1.39}
   else if(family==='oak')width*=1.23
   ctx.beginPath()
   ctx.moveTo(0,0)
   if(family==='oak'){
    // Rounded basal and terminal lobes, one asymmetric pair of sinuses.
    ctx.moveTo(0,0)
    for(const side of [1,-1]){
     ctx.moveTo(0,0)
     ctx.bezierCurveTo(width*side*.75,-length*.13,width*side*.97,-length*.36,width*side*.47,-length*.39)
     ctx.bezierCurveTo(width*side*.96,-length*.52,width*side*.65,-length*.76,width*side*.31,-length*.69)
     ctx.quadraticCurveTo(width*side*.39,-length*.96,0,-length)
    }
   }else{
    ctx.bezierCurveTo(width*.8,-length*.2,width,-length*.5,0,-length)
    ctx.bezierCurveTo(-width*.94,-length*.54,-width*.95,-length*.27,0,0)
   }
   ctx.fillStyle=tint
   ctx.fill()
   // The shaded half tapers back to the midrib. Preserve the cutout
   // silhouette, random stream and calibrated coverage of each species.
   ctx.globalCompositeOperation='source-atop'
   ctx.beginPath()
   ctx.moveTo(0,0)
   ctx.bezierCurveTo(width*.8,-length*.2,width,-length*.5,0,-length)
   ctx.fillStyle='rgba(53,61,44,.3)'
   ctx.fill()
   ctx.beginPath()
   ctx.moveTo(0,0)
   ctx.quadraticCurveTo(.12*width,-length*.45,0,-length*.91)
   ctx.lineWidth=.48
   ctx.strokeStyle='rgba(245,237,170,.60)'
   ctx.stroke()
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
    // Keep the seed stream while leaving air between neighbouring fans.
    const sparse=(k+3*j)%5===0
    for(let i=0;i<5;i++){
     const t=(i+1)/5
     const X=u+(endX-u)*t,Y=v+(endY-v)*t
     if(X<21||X>235||Y<21||Y>233)continue
     const turn=a+(i%2?-.72:.72)+rand()*.45
     const length=7+rand()*8,width=2.4+rand()*2.8,tint=palette[Math.floor(rand()*palette.length)]
     if(sparse&&i!==3)continue
     const taper=1.07-.27*t*t
     leaf(X,Y,turn,length*taper,width*taper,tint)
    }
   }
  }
 }
 // Extend leaf colour through transparent texels. Otherwise bilinear
 // filtering and mip generation create dark ink-like outlines on the cards.
 const bytes=ctx.getImageData(0,0,N,N).data
 for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]===0){
   bytes[i]=183;bytes[i+1]=188;bytes[i+2]=164
 }
 const map=new T.DataTexture(new Uint8Array(bytes.buffer),N,N)
 map.flipY=true
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 map.colorSpace=T.SRGBColorSpace
 return map
}

// Fit a six-sided envelope around all opaque texels. Leave a filtering
// guard and retain a raised central vein to keep an edge-on silhouette.
function foldedBranch(map){
 const {data,width:n}=map.image
 let top=0,bottom=n,left=n,right=0
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(data[(y*n+x)*4+3]){
   top=Math.max(top,n-y)
   bottom=Math.min(bottom,n-1-y)
   left=Math.min(left,x)
   right=Math.max(right,x+1)
 }
 const lo=Math.max(0,bottom/n-.025),hi=Math.min(1,top/n+.025)
 const a=Math.max(0,left/n-.025),b=Math.min(1,right/n+.025)
 const uv=[a,lo,b,lo,b,.5,b,hi,a,hi,a,.5,.5,.5]
 const positions=[],faces=[]
 for(let i=0;i<7;i++){
   const x=uv[i*2]-.5,y=uv[i*2+1]-.5
   positions.push(x*(1.-Math.abs(y)*.415),y,(.5-Math.abs(x))*.37-.09*Math.abs(y)+.4*x*y)
   if(i<6)faces.push(i,(i+1)%6,6)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(faces)
 geometry.computeVertexNormals()
 return geometry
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

// Local +Y follows the twig. The midrib begins at its socket and rises
// above the curled edges. The atlas and procedural sprites have different
// stem origins, so both have a vertex exactly at the attachment.
export function twigShape(scan){
 const root=scan?.02:.109375
 const coords=[[.5,root],[.98,.32],[.99,.79],[.79,1],[.21,1],[.01,.79],[.02,.32],[.5,.57]]
 const vertices=[],faces=[]
 for(const [i,[x,y]] of coords.entries()){
   const u=x-.5,v=(y-root)/(1-root)
   const z=.152*Math.sin(v*Math.PI)-u*u*(.79-.38*v)+u*(.43*v-.19)-.095*v*v*v
   vertices.push(u+.056*v*v,v,z)
   if(i<7)faces.push(i,(i+1)%7,7)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(coords.flat(),2))
 g.setIndex(faces)
 g.computeVertexNormals()
 return g
}

// Derive the quadrant from the rest pose. Both the shadow pass and the
// colour pass must use the exact same silhouette, including after a turn.
function atlasUV(s){
 s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec2 tile=step(vec2(.5),fract(vec2(dot(instanceMatrix[1].xyz,vec3(3.21,5.47,2.83)),
                                      dot(instanceMatrix[0].xyz,vec3(4.09,2.27,5.93)))));
   vMapUv=.5*(tile+vec2(.01,.99)+vec2(.98,-.98)*uv);
 `)
}

function crownBatches(root,shoots,env){
 const atlas=modelParts('field-maple')?.find(p=>p.material.name==='maple-shoot')?.material.map
 // All deciduous trees share the same four shoot textures and one
 // material. Willow and olive have distinct narrow-leaved silhouettes.
 const rows=new Map()
 for(const s of shoots){
   const key=atlas&&s.family!=='olive'&&s.family!=='willow'?'broadleaf':s.family
   if(!rows.has(key))rows.set(key,[])
   rows.get(key).push(s)
 }
 const right=new T.Vector3(),face=new T.Vector3(),basis=new T.Matrix4(),scale=new T.Vector3()
 for(const [family,items] of rows){
   let seed=547
   const scan=family==='broadleaf'
   const map=scan?atlas:sprite(false,()=> (seed=seed*16807%2147483647)/2147483647,family)
   const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.39,alphaToCoverage:true})
   sprayMaterial(mat,env,false,scan)
   let depth
   if(scan){
     const shade=mat.onBeforeCompile
     mat.onBeforeCompile=s=>{shade(s);atlasUV(s)}
     depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.39,side:T.DoubleSide})
     depth.onBeforeCompile=atlasUV
     mat.addEventListener('dispose',()=>depth.dispose())
   }
   for(const cell of plantCells(items,s=>[s.p.x,s.p.z])){
     const g=twigShape(scan),count=cell.length
     const crown=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
     const thin=new T.InstancedBufferAttribute(new Uint8Array(count),1)
     g.setAttribute('crown',crown)
     g.setAttribute('thinning',thin)
     const mesh=new T.InstancedMesh(g,mat,count)
     mesh.name='sprays'
     if(depth)mesh.customDepthMaterial=depth
     cutout(mesh,env)
     mesh.castShadow=true
     let full=0,size=0
     cell.sort((a,b)=>a.thin-b.thin)
     for(const [i,s] of cell.entries()){
       const {p,dir,width,length,roll,tint,sky,normal}=s
       right.set(dir.z,0,-dir.x).normalize().applyAxisAngle(dir,roll)
       face.crossVectors(right,dir)
       basis.makeBasis(right,dir,face).scale(scale.set(width,length,width)).setPosition(p)
       mesh.setMatrixAt(i,basis)
       const dye=scan?new T.Color(.71,.71,.83).lerp(tint.clone().multiplyScalar(4.36),.56):tint
       mesh.setColorAt(i,dye)
       crown.setXYZW(i,normal.x,normal.y,normal.z,sky)
       thin.setX(i,+s.thin)
       if(!s.thin)full++
       size=Math.max(size,width,length)
     }
     mesh.computeBoundingSphere()
     mesh.boundingSphere.radius+=.23+size*.22
     mesh.userData.branchRuns=true
     mesh.userData.crown={family,full,count,size,limit:count,visibleFull:full}
     env.crowns.push(mesh)
     root.add(mesh)
   }
 }
}

export function leafyEdges(root,parts,env,shoots){
 if(typeof document==='undefined')return
 let seed=547
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 const matrix=new T.Object3D()
 function batch(grass,instances,family){
  let state=547
  const plantRandom=()=> (state=state*16807%2147483647)/2147483647
  const mat=new T.MeshBasicMaterial({map:sprite(grass,plantRandom,family),side:T.DoubleSide,alphaTest:.39,alphaToCoverage:true})
  sprayMaterial(mat,env,grass)
  const geometry=grass?new T.PlaneGeometry(1,1):foldedBranch(mat.map)
  for(const cell of plantCells(instances,([x,,z])=>[x,z])){
  const count=cell.filter(r=>!r[6]).length
  const local=grass?geometry:geometry.clone()
  const crown=grass?null:new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const thin=new T.InstancedBufferAttribute(new Float32Array(count),1)
  if(crown){local.setAttribute('crown',crown);local.setAttribute('thinning',thin)}
  const mesh=new T.InstancedMesh(local,mat,count)
  cutout(mesh,env)
  mesh.receiveShadow=false
  mesh.castShadow=!grass
  let i=0
  let full=0
  cell.sort((a,b)=>(a[8]||0)-(b[8]||0))
  cell.forEach(([x,y,z,w,h,color,omit,slope,remove])=>{
   matrix.position.set(x,y,z)
   matrix.rotation.set(grass?rnd()*.32-.16:rnd()*1.87-.93,rnd()*6.28,grass?rnd()*.46-.23:rnd()*1.5-.75)
   if(omit)return
   if(!remove)full++
   if(crown)thin.setX(i,remove)
   matrix.scale.set(w,h,grass?1:w)
   matrix.updateMatrix()
   mesh.setMatrixAt(i,matrix.matrix)
   if(crown)crown.setXYZW(i,...slope)
   mesh.setColorAt(i++,color)
  })
  if(!count)continue
  mesh.name=grass?'verge':'sprays'
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius+=.78
  if(!grass){
    mesh.userData.crown={family,full,count,size:Math.max(...cell.map(r=>Math.max(r[3],r[4])))}
    env.crowns.push(mesh)
  }
  root.add(mesh)
  }
 }
 env.crowns=[]
 crownBatches(root,shoots,env)
 const families=new Map(),verge=[]
 for(const [m,color,omit,family='grove'] of parts){
  if(omit)continue
  if(!families.has(family))families.set(family,[])
  const branches=families.get(family)
  const p=new T.Vector3().setFromMatrixPosition(m),size=new T.Vector3().setFromMatrixScale(m)
  const count=size.y<.53?6:size.y<1?8:10
  for(let i=0;i<count;i++){
   const a=i*2.4+p.x
   const y=(i+.5)/count-.5
   const radius=Math.sqrt(.25-y*y)*(.47+rnd()*.37)
   // Vary the reach of individual branches independently of their
   // position in the crown. The intervening sky breaks up the silhouette.
   const scale=.58+rnd()*.36
   branches.push([p.x+Math.cos(a)*size.x*radius,p.y+size.y*y*.91,p.z+Math.sin(a)*size.z*radius,size.x*scale,size.y*scale,color,omit,
     [Math.cos(a)*radius*2,y*2,Math.sin(a)*radius*2,.72+y*.45+radius*.53],+(i%3===1)])
  }
 }
 // Preserve the reed beds below the waterline. The land vegetation has
 // its own offline distribution independent of the canopy random stream.
 for(const [x,z,dx,dz,len] of [[-48,-3,0,1,28],[-48,25,1,0,32],[-16,25,0,1,13]]){
   for(let i=0;i<len;i+=.062){
     if(dx&&x+i>-36.3&&x+i<-28.7)continue
     const h=.34+rnd()*.98,r=.63+rnd()*.47
     verge.push([x+i*dx-r*dz,-.76+h*.42,z+i*dz+r*dx,.48,h,new T.Color('#89994c').multiplyScalar(.4+rnd()*.75)])
   }
 }

 // Original first branch seed. Keep orientations independent of reed count.
 seed=836801130
 for(const [family,branches] of families)batch(false,branches,family)
 batch(true,verge)
}
