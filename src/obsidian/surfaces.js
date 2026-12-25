import * as T from 'three'
import {tones,oak,gold,ink,black} from './objects'

// A single linearly sampled relief atlas. Each channel is one measured luminance
// field, normalized around 50% grey, preserving the editor's chosen dye colors.
let layers,decoded,atlas,references=0
async function pack(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const pixels=new Uint8Array(512*512*4)
 const images=await Promise.all(['walnut','wool','linen','stone'].map(async name=>{
   const image=new Image()
   image.src='/'+name+'.webp'
   await image.decode()
   return image
 }))
 images.forEach((image,channel)=>{
   ctx.drawImage(image,0,0,512,512)
   const {data}=ctx.getImageData(0,0,512,512)
   let mean=0
   for(let i=0;i<data.length;i+=4)mean+=data[i+1]
   mean/=512*512
   const contrast=[2.5,1.9,1.15,3.2][channel]
   for(let i=0;i<data.length;i+=4)pixels[i+channel]=T.MathUtils.clamp(128+(data[i+1]-mean)*contrast,0,255)
 })
 return pixels
}

function reliefMap(data){
 const n=data?512:1
 const map=new T.DataTexture(data||new Uint8Array([128,128,128,128]),n,n)
 map.wrapS=map.wrapT=T.MirroredRepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=true
 map.anisotropy=4
 map.needsUpdate=true
 return map
}
function retain(material){
 if(!atlas){
   // A floor change releases the final material mid-frame. Rebind the
   // already decoded bytes synchronously before drawing its replacement.
   const map=reliefMap(decoded)
   atlas={value:map}
   if(!decoded){
     layers??=pack().then(data=>{decoded=data;return data}).catch(()=>null)
     layers.then(data=>{
       if(!data||atlas?.value!==map)return
       atlas.value=reliefMap(data)
       map.dispose()
       window.dispatchEvent(new Event('vesper:finish-ready'))
     })
   }
 }
 references++
 function release(){
   material.removeEventListener('dispose',release)
   if(--references===0){atlas.value.dispose();atlas=null}
 }
 material.addEventListener('dispose',release)
 return atlas
}

// Material identity stays attached to each instance when a piece is moved.
// Three's kit batches many materials of the same shape into one draw call.
const palette=new Map()
function register(index,colors){
 for(const color of colors)palette.set(new T.Color(color).getHex(),index)
}
register(1,[oak,'#5c3b28','#b68559','#c4966e','#cb9f78','#bf9069','#97643d','#623a24','#a67a52','#a6845f','#814f33','#614631','#aa7953','#48372a','#c5ad8f','#e2c7a6'])
register(2,['#958571','#b2a390'])
register(3,tones)
register(4,[gold,'#ba9975','#dab991'])
register(5,[ink,black,'#364944','#625f59','#313d42'])
register(6,['#b7aa93','#b5a48c','#ae9880','#827c71','#bdad94','#d7cdbb','#77756d','#a59176','#b3aa99','#a58f78','#bea17f'])
register(7,['#456238','#71843c','#364e35','#6a8056'])

const vertex=`
 varying vec3 localSurface;
 varying vec3 localFacing;
 varying vec2 surfaceInfo;
 #if defined(USE_INSTANCING) && !defined(SLOT_FINISH)
 attribute float finishIndex;
 #else
 uniform float plainFinish;
 #endif
`
const project=`
 #include <project_vertex>
 localFacing=normal;
 #if defined(USE_INSTANCING) && !defined(SLOT_FINISH)
   vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   localSurface=position*size;
   surfaceInfo=vec2(finishIndex,fract(float(gl_InstanceID)*.618034));
 #else
   localSurface=position;
   surfaceInfo=vec2(plainFinish,0.);
 #endif
`
const fragment=`
 varying vec3 localSurface;
 varying vec3 localFacing;
 varying vec2 surfaceInfo;
 uniform sampler2D finishAtlas;
`
const color=`
 #include <color_fragment>
 float kind=floor(surfaceInfo.x+.5);
 vec3 facing=abs(localFacing);
 vec2 plane=facing.y>max(facing.x,facing.z)?localSurface.xz:
   (facing.x>facing.z?localSurface.zy:localSurface.xy);
 vec2 tile=plane*.53;
 float grainHeight;
 if(kind==1.)tile=facing.y>.7 ? plane.yx*vec2(1.48,.46):plane*vec2(1.24,.47);
 if(kind==2.)tile=plane*1.65;
 if(kind==3.)tile=plane*1.67;
 vec4 detail=texture2D(finishAtlas,tile+surfaceInfo.y*vec2(1.21,.84))-.5;
 float finishRough=.78;
 float finishMetal=0.;
 if(kind==1.){
   grainHeight=detail.r;
   diffuseColor.rgb*=vec3(.77,.74,.72)*(1.+grainHeight*.93);
   finishRough=.46-.16*grainHeight;
 }else if(kind==2.||kind==3.){
   grainHeight=kind==2.?detail.g*.75:detail.b;
   vec2 weave=plane*vec2(210.,248.);
   float fade=1.-smoothstep(.25,.65,max(fwidth(weave.x),fwidth(weave.y)));
   diffuseColor.rgb*=(1.+grainHeight*.81)*(1.+fade*.12*sin(weave.x*6.28)*sin(weave.y*6.28));
   finishRough=.91;
 }else if(kind==4.||kind==5.){
   grainHeight=detail.b*.09;
   finishMetal=kind==4.?.68:.33;
   finishRough=kind==4.?.26:.39;
 }else if(kind==6.){
   grainHeight=detail.a;
   diffuseColor.rgb*=.79+grainHeight*.67;
   if(facing.y>.9){
      vec2 p=plane/vec2(1.2,.6);
      vec2 edge=abs(fract(p)-.5);
      float aa=max(.002,max(fwidth(p.x),fwidth(p.y)));
      float grout=smoothstep(.494-aa*.5,.499+aa*.5,max(edge.x,edge.y))/(1.+aa*10.);
      float slab=fract(dot(floor(p),vec2(.371,.61)));
      diffuseColor.rgb*=(.87+.2*slab)*(1.-.48*grout);
      grainHeight-=grout*.45;
   }
   finishRough=.52;
 }else if(kind==7.){
   grainHeight=detail.r;
   diffuseColor.rgb*=.97+.6*detail.r+.27*localFacing.y;
   finishRough=.51;
 }else{
   grainHeight=detail.a*.22;
   diffuseColor.rgb*=1.+grainHeight*.43;
 }
`
const bump=`
 #include <normal_fragment_maps>
 // Surface gradients in screen space, filtered by the atlas mip chain.
 vec3 dxSurface=dFdx(-vViewPosition),dySurface=dFdy(-vViewPosition);
 vec3 uGrad=cross(dySurface,normal),vGrad=cross(normal,dxSurface);
 float denom=dot(dxSurface,uGrad);
 vec3 slope=uGrad*dFdx(grainHeight)+vGrad*dFdy(grainHeight);
 float relief=kind==2.?.0019:kind==6.?.00126:.00082;
 normal=normalize(normal-clamp(slope*(sign(denom)*relief/max(abs(denom),1.e-9)),vec3(-.25),vec3(.25)));
`
const sheen=`
 #include <opaque_fragment>
 float edgeLight=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float glint=max(0.,reflect(-normalize(vViewPosition),normal).y);
 float satin=finishMetal*(.05+.28*edgeLight+.18*pow(glint,6.));
 gl_FragColor.rgb+=mix(vec3(.79,.88,1.),diffuseColor.rgb,finishMetal)*satin;
 if(kind==3.)gl_FragColor.rgb+=diffuseColor.rgb*.24*edgeLight;
`

const applied=new WeakSet()
export function texture(root){
 root.traverse(o=>{
   const m=o.material
   if(!m||applied.has(m))return
   if(m.isMeshBasicMaterial&&o.geometry?.type==='SphereGeometry'){
     applied.add(m)
     m.customProgramCacheKey=()=> 'opal-diffuser'
     m.onBeforeCompile=s=>{
       s.vertexShader='varying vec3 lensNormal;\n'+s.vertexShader.replace('#include <project_vertex>',`
         #include <project_vertex>
         lensNormal=normal;
       `)
       s.fragmentShader='varying vec3 lensNormal;\n'+s.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         float frost=smoothstep(-.85,.88,-lensNormal.y);
         diffuseColor.rgb=mix(diffuseColor.rgb*.64,mix(diffuseColor.rgb,vec3(1.),.52),frost);
       `)
     }
     return
   }
   if(!m.isMeshStandardMaterial)return
   applied.add(m)
   if(m.userData.finishID!=null)m.defines={...m.defines,SLOT_FINISH:1}
   else if(o.isInstancedMesh){
     const surface=new Float32Array(o.count),c=new T.Color()
     for(let i=0;i<o.count;i++){
       if(o.instanceColor)o.getColorAt(i,c);else c.copy(m.color)
       surface[i]=palette.get(c.getHex())??0
     }
     o.geometry.setAttribute('finishIndex',new T.InstancedBufferAttribute(surface,1))
   }
   const map=retain(m)
   m.customProgramCacheKey=()=> 'obsidian-surfaces-v2'
   m.onBeforeCompile=s=>{
     s.uniforms.finishAtlas=map
     s.uniforms.plainFinish={value:m.userData.finishID??palette.get(m.color.getHex())??0}
     s.vertexShader=vertex+s.vertexShader.replace('#include <project_vertex>',project)
     s.fragmentShader=fragment+s.fragmentShader.replace('#include <color_fragment>',color)
       .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=finishRough;')
       .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=finishMetal;')
       .replace('#include <normal_fragment_maps>',bump)
       .replace('#include <opaque_fragment>',sheen)
   }
 })
}
