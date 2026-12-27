import * as T from 'three'
import {plans} from './plans'
import {presets} from './project'
import {rearLimit} from './enclosure'
import {modelParts} from './models'

const rooms=plans.flat()
const slots=new Map(rooms.map((q,j)=>[q.key,j]))
const cols=9
let pending,field,captures,centers
// Each room needs its own edge clamping and mip pyramid. Unpack one
// row at a time to keep the staging surface small on integrated GPUs.
async function layers(name,w,h,reflection){
 const image=new Image()
 image.src='/finishes/building-'+name+'.webp'
 await image.decode()
 const width=cols*w,depth=rooms.length
 if(image.naturalWidth!==width||image.naturalHeight!==h*Math.ceil(depth/cols))throw Error('Incorrect '+name+' dimensions')
 const c=document.createElement('canvas')
 c.width=width;c.height=h
 const ctx=c.getContext('2d',{willReadFrequently:true})
 const pixels=new Uint8Array(w*h*depth*4)
 for(let row=0;row*cols<depth;row++){
   ctx.drawImage(image,0,row*h,width,h,0,0,width,h)
   const {data}=ctx.getImageData(0,0,width,h)
   for(let j=0;j<cols&&row*cols+j<depth;j++)for(let y=0;y<h;y++){
     const a=(y*width+j*w)*4
     pixels.set(data.subarray(a,a+w*4),((row*cols+j)*h+y)*w*4)
   }
 }
 const map=new T.DataArrayTexture(pixels,w,h,depth)
 map.generateMipmaps=true
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 if(reflection){map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace}
 map.needsUpdate=true
 return map
}
export function prepareBuildingLight(withProbes=true){
 return pending??=(async()=>{
   const occlusion=layers('occlusion',320,224,false).catch(()=>null)
   if(withProbes){
     const lookup=fetch('/finishes/building-radiance.json').then(r=>r.json()).catch(()=>null)
     captures=await layers('radiance',256,128,true).catch(()=>null)
     centers=await lookup
   }
   field=await occlusion
 })()
}
const match=(a,b)=>a===b||a?.length===b.length&&b.every((v,i)=>Object.keys(v).every(k=>v[k]===a[i]?.[k]))
export function fittedLayout(q,items,lights){
 if(!field||q.key==='1-0'||!presets[q.key])return false
 const p=presets[q.key]
 if(!match(items,p.items)||!match(lights,p.lights))return false
 return !items.some(o=>o.role==='work'||/^3-1f[1-6]$/.test(o.id))||!!modelParts('task-chair')
}
// Retain the decoded source between visits, but drop the WebGL handles
// when Walk's renderer goes away.
export function releaseBuildingLight(){
 field?.dispose()
 captures?.dispose()
}
export function fittedUniforms(q,u,time){
 const rear=rearLimit(q)
 u.floorMask={value:field}
 u.floorDomain={value:new T.Vector3(slots.get(q.key),rear,1/(q.d*.5-rear))}
 if(!captures||!centers?.[q.key])return false
 const [x,z]=centers[q.key]
 u.localProbes={value:captures}
 u.probeSource={value:new T.Vector3(x,z,[.81,1,.84,q.i===0?.81:.34][time])}
 return true
}

export const fittedShader=`
 #ifdef FITTED
   uniform highp sampler2DArray floorMask;
   uniform vec3 floorDomain;
 #endif
 #ifdef ROOM_CAPTURE
   uniform highp sampler2DArray localProbes;
   uniform vec3 probeSource;
   vec3 roomReturn(vec3 r,float rough){
     vec3 box=vec3(roomSpan.x*.5,1.62,roomSpan.y*.5);
     vec3 p=localPos-vec3(0.,1.62,0.);
     vec3 hit=max(vec3(.006),box-sign(r)*p)/max(abs(r),vec3(.0001));
     vec3 d=p+r*min(min(hit.x,hit.y),hit.z);
     d.xz-=probeSource.xy;
     vec2 st=vec2(atan(d.x,-d.z)*.15915494,asin(clamp(normalize(d).y,-1.,1.))*.31830989)+.5;
     vec3 env=textureLod(localProbes,vec3(st,floorDomain.x),clamp(.24+rough*rough*10.,.45,5.)).rgb;
     return env*(1.12+env*1.29)*probeSource.z;
   }
 #endif
`
