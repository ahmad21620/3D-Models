// Run with Vite serving this checkout, first --shadows, then --reflections.
// The camera hook and the offline render targets never ship with the app.
import {chromium} from 'playwright'
import {loadWalk} from '../../../tests/realism-camera.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {plans} from '../../../src/obsidian/plans.js'

function install(w,h,n){
 const target=new T.WebGLRenderTarget(w,h)
 const eye=new T.Camera()
 const mask=new T.ShaderMaterial({
   uniforms:{source:{value:new T.Vector3()},weight:{value:new T.Vector3()},domain:{value:new T.Vector4()}},
   vertexShader:`
    uniform vec3 source;
    uniform vec4 domain;
    void main(){
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      float t=max(0.,p.y-.039)/source.y;
      float w=1.-t;
      gl_Position=vec4((p.xz-source.xz*t-domain.xy*w)*domain.zw,0.,w);
    }`,
   fragmentShader:'uniform vec3 weight;void main(){gl_FragColor=vec4(weight,1.);}',
   side:T.DoubleSide,transparent:true,depthWrite:true,depthFunc:T.LessDepth,
   blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation
 })
 mask.forceSinglePass=true
 const encode=pixels=>{
   let text=''
   for(let j=0;j<pixels.length;j+=8192)text+=String.fromCharCode(...pixels.subarray(j,j+8192))
   return btoa(text)
 }
 window.floorMask=([i,j])=>{
   if(i!==current)switchFloor(i)
   if(!j)world.userData.floorBatches?.(null,true)
   const {q,room,contents,chairs}=world.userData.rooms[j]
   chairs?.(null,null,null,true)
   const scene=new T.Scene(),pixels=new Uint8Array(w*h*4)
   const emit=[],matrix=new T.Matrix4()
   for(const o of room.children){
     if(!o.isInstancedMesh)continue
     if(contents.includes(o)){
       const proxy=new T.InstancedMesh(o.geometry,mask,0)
       proxy.instanceMatrix=o.instanceMatrix
       proxy.count=o.count
       proxy.frustumCulled=false
       scene.add(proxy)
     }else if(o.material.isMeshBasicMaterial&&!o.material.transparent){
       for(let m=0;m<o.count;m++){
         o.getMatrixAt(m,matrix)
         const [x,y,z]=matrix.elements.slice(12,15)
         if(y>2.65&&y<3.26)emit.push([x,y,z])
       }
     }
   }
   const r=rearPlane(q),rear=r?Math.max(r.left,r.right):-q.d/2
   mask.uniforms.domain.value.set(0,(rear+q.d/2)/2,2/q.w,2/(q.d/2-rear))
   const auto=renderer.autoClear,color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
   const old=renderer.getRenderTarget()
   renderer.autoClear=false
   renderer.setRenderTarget(target)
   renderer.setClearColor(0,0)
   renderer.clear()
   // Each sample has a single depth. Overlapping triangles can contribute
   // only once because equality fails the strict LESS depth test.
   function cast(x,y,z,c,strength){
     mask.uniforms.source.value.set(x,y,z)
     mask.uniforms.weight.value.set(0,0,0).setComponent(c,strength/255)
     mask.uniformsNeedUpdate=true
     renderer.clearDepth()
     renderer.render(scene,eye)
   }
   for(let k=0;k<51;k++){
     const a=2.39996323*k,t=(k+.5)/51,d=1000*Math.sqrt(t)
     cast(d*Math.sin(a),1000*Math.sqrt(1-t),d*Math.cos(a),0,5)
   }
   for(let k=0;k<17;k++){
     const x=((k+.5)/17-.5)*(q.w-.25),t=(k*.618034+.3)%1
     if(hasWindow(q))cast(x,.4+2.58*t,r?r.at(x):rear,1,15)
     const point=emit[Math.floor(emit.length*(k+.5)/17)]
     if(point)cast(...point,2,15)
     else cast(x,3.04,q.d*(t-.5)*.81,2,15)
   }
   renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
   renderer.setRenderTarget(old)
   renderer.setClearColor(color,alpha)
   renderer.autoClear=auto
   return {count:scene.children.length,data:encode(pixels)}
 }
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 window.probeFaces=([i,j])=>{
   if(i!==current)switchFloor(i)
   camera.fov=90
   camera.updateProjectionMatrix()
   const q=plans[i][j]
   world.traverse(o=>{if(o.material)o.material.userData.baking=true})
   cafeGlass.visible=reception.visible=false
   const half=Math.PI*.5,faces=[]
   const toWorld=(u,v)=>[q.x+u*Math.cos(q.a)+v*Math.sin(q.a),q.z+v*Math.cos(q.a)-u*Math.sin(q.a)]
   let u=0,v=0
   // Find a clear optical centre, including in meeting rooms with a
   // central table. Keep the offset to correct parallax at runtime.
   outer:for(let r=0;r<q.w*.5;r+=.25)for(let k=0;k<16;k++){
      const a=k*Math.PI/8,x=r*Math.sin(a),z=r*Math.cos(a)
      if(Math.abs(z)<q.d*.5-.3&&walkable(i,...toWorld(x,z),studio.book)){u=x;v=z;break outer}
   }
   const [x,z]=toWorld(u,v)
   for(const [a,pitch] of [[0,0],[-half,0],[Math.PI,0],[half,0],[0,half],[0,-half]]){
     Object.assign(pos,{i,y:0,flight:null,roof:false,outside:false,x,z,a:a+q.a,pitch})
     elapsed=0
     render()
     ctx.drawImage(renderer.domElement,0,0)
     faces.push(ctx.getImageData(0,0,n,n).data)
   }
   const dst=new Uint8Array(w*h*3)
   const clamp=t=>Math.min(n-1,Math.max(0,Math.floor((t+1)*n*.5)))
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI
     const X=Math.sin(a)*Math.cos(b),Y=Math.sin(b),Z=-Math.cos(a)*Math.cos(b)
     const m=Math.max(Math.abs(X),Math.abs(Y),Math.abs(Z))
     const [face,U,V]=m===Y?[4,X,Z]:m===-Y?[5,X,-Z]:m===X?[1,Z,Y]:m===-X?[3,-Z,Y]:m===Z?[2,-X,Y]:[0,X,Y]
     const from=(clamp(U/m)+n*clamp(-V/m))*4
     dst.set(faces[face].subarray(from,from+3),3*(j*w+i))
   }
   return {data:encode(dst),offset:[u,v].map(x=>+x.toFixed(4))}
 }
}
const shadows=process.argv.includes('--shadows')
assert.ok(shadows!==process.argv.includes('--reflections'))
const name=shadows?'occlusion':'radiance'
const [w,h]=shadows?[320,224]:[256,128],n=144,cols=9,rows=Math.ceil(plans.flat().length/cols)
const browser=await chromium.launch({channel:'chrome',headless:false,args:['--enable-gpu']})
const plates=[],centers={}
try{
 const {page,errors}=await loadWalk(browser,1,{width:n,height:n},null,{
   script:';('+install.toString()+')('+[w,h,n]+');',
   transform(code){
     const marker='await prepareBuildingLight();'
     assert.ok(code.includes(marker),'Check Walk preparation before baking')
     return code.replace(marker,shadows?'':'await prepareBuildingLight(false);')
   }
 })
 for(const [i,level] of plans.entries()){
   for(const [j,q] of level.entries()){
     const k=plates.length
     const data=await page.evaluate(([i,j,mask])=>(mask?window.floorMask:window.probeFaces)([i,j]),[i,j,shadows])
     assert.deepEqual(errors,[])
     const bytes=Buffer.from(data.data,'base64')
     const raw={width:w,height:h,channels:shadows?4:3}
     assert.equal(bytes.length,w*h*raw.channels)
     if(shadows&&data.count)assert.ok(bytes.some((x,l)=>l%4===0&&x>0),q.key+' missing occlusion')
     if(!shadows)centers[q.key]=data.offset
     const chip=sharp(bytes,{raw})
     const input=await (shadows?chip.removeAlpha().blur(.72):chip).raw().toBuffer()
     plates.push({input,raw:{width:w,height:h,channels:3},left:k%cols*w,top:Math.floor(k/cols)*h})
   }
   console.log(name,i,plates.length)
 }
}finally{await browser.close()}
const file='public/finishes/building-'+name
await sharp({create:{width:w*cols,height:h*rows,channels:3,background:'#000'}}).composite(plates)
 .webp({quality:shadows?96:91,smartSubsample:true}).toFile(file+'.webp')
if(!shadows)await writeFile(file+'.json',JSON.stringify(centers)+'\n')
