import {colorArray,linearArray} from './colorArray.js'
import * as T from 'three'
import {scale} from './site'
import {tile,fieldWidth as W,fieldHeight as H,clusterSize} from './soil'

// Same orientation for the ground and the CPU samples at the base of each
// plant. World Z increases towards the bottom of both source images.
const layer=(bytes,n,albedo)=>{
 const t=albedo?colorArray(bytes,n,n,3):linearArray(bytes,n,n,2)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=albedo?4:1
 return t
}
const base=layer(new Uint8Array([117,133,61,255,86,67,48,255,89,94,58,255]),1,true)
const micro=layer(new Uint8Array(2*4).fill(128),1,false)
const empty=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
empty.needsUpdate=true
const fields={sward:{value:base},relief:{value:micro},habitat:{value:empty},rootAO:{value:empty}}
let pending,ready,refs=0
async function image(name,read=true){
 const img=new Image()
 img.src='/finishes/'+name
 await img.decode()
 if(!read)return img
 const canvas=document.createElement('canvas')
 const w=canvas.width=img.naturalWidth,h=canvas.height=img.naturalHeight
 const ctx=canvas.getContext('2d')
 ctx.drawImage(img,0,0)
 return {bytes:new Uint8Array(ctx.getImageData(0,0,w,h).data.buffer),w,h}
}
function groundData([rgb,nr,mask,sprite,strip,occlusion]){
 const count=strip.bytes[0]+256*strip.bytes[1]+65536*strip.bytes[2]
 if(!count||count*8>strip.w*strip.h*3-3)throw Error('Missing ground cover')
 const packed=new Uint8Array(count*8)
 for(let i=0;i<packed.length;i++)packed[i]=strip.bytes[4+Math.floor(i/3)*4+i%3]
 const buffer=packed.buffer
 if(rgb.w!==tile||nr.w!==tile||rgb.h!==tile*3||nr.h!==tile*2||buffer.byteLength%8)throw Error('Incorrect verge layout')
 for(const v of Object.values(fields))v.value.dispose()
 fields.sward.value=layer(rgb.bytes,tile,true)
 fields.relief.value=layer(nr.bytes,tile,false)
 const m=fields.habitat.value=new T.DataTexture(mask.bytes,mask.w,mask.h)
 m.minFilter=T.LinearMipmapLinearFilter
 m.magFilter=T.LinearFilter
 m.generateMipmaps=true
 m.needsUpdate=true
 const ao=fields.rootAO.value=new T.Texture(occlusion)
 ao.flipY=false
 ao.needsUpdate=true
 const stems=new T.Texture(sprite)
 stems.flipY=false
 stems.needsUpdate=true
 const cells=new Map(),data=new DataView(buffer)
 const toLinear=Float32Array.from({length:256},(_,i)=>T.ColorManagement.colorSpaceToWorking(new T.Color(i/255,0,0),T.SRGBColorSpace).r)
 const pix=(x,z,span,layer)=>((layer*tile+Math.floor((z/span-Math.floor(z/span))*tile))*tile+Math.floor((x/span-Math.floor(x/span))*tile))*4
 for(let j=0;j<data.byteLength;j+=8){
   const u=data.getUint16(j,true)/65535,v=data.getUint16(j+2,true)/65535
   const x=(u-.5)*W,z=(v-.5)*H,id=data.getUint8(j+4)
   const size=data.getUint8(j+5)/512,angle=data.getUint8(j+6)/256*2*Math.PI,tint=data.getUint8(j+7)
   const cx=Math.floor(u*W/clusterSize),cz=Math.floor(v*H/clusterSize)
   if(id>4||!size)throw Error('Incorrect ground cover record')
   // The narrow planted verge carries most of the individual blades.
   // Split it lengthwise so we can reject the portions behind the viewer.
   const bank=id===0&&x>24&&x<25.5&&z>-24.1&&z<5.2
   const key=bank?1000+Math.floor((z+25)/4):id*100+cz*10+cx
   if(!cells.has(key))cells.set(key,{id,records:[],bounds:new T.Box3()})
   const batch=cells.get(key)
   // Include the longest rotated blade, curl and full gust displacement.
   const {min,max}=batch.bounds,span=1.06*size+.04
   min.set(Math.min(min.x,x-span),-.03,Math.min(min.z,z-span))
   max.set(Math.max(max.x,x+span),Math.max(max.y,size*1.66+.012),Math.max(max.z,z+span))
   const p=(Math.min(mask.h-1,Math.floor(v*mask.h))*mask.w+Math.min(mask.w-1,Math.floor(u*mask.w)))*4
   const dirt=mask.bytes[p]/255,litter=mask.bytes[p+1]/255*(1-dirt),shade=mask.bytes[p+2]/255
   const a=pix(x,z,2*scale,0),b=pix(.8*x+.6*z,.8*z-.6*x,2*scale,1),c=pix(z,-x,2*scale,2)
   // Static trig and colour lookup are per plant, independent of frame and view.
   batch.records.push(x,z,size,Math.cos(angle),(tint&127)/127,tint>>7,shade,(j>>3)%4)
   for(let k=0;k<3;k++){
     const sample=toLinear[rgb.bytes[a+k]]*(1-dirt-litter)*[.79,.663,1.12][k]+
       toLinear[rgb.bytes[b+k]]*1.91*dirt+toLinear[rgb.bytes[c+k]]*.79*litter
     batch.records.push(sample)
   }
   batch.records.push(Math.sin(angle))
 }
 for(const batch of cells.values())batch.records=new Float32Array(batch.records)
 ready={stems,cells,mask}
 window.dispatchEvent(new Event('vesper:finish-ready'))
 return true
}
export function prepareGround(){
 return pending??=Promise.all([image('turf.jpg'),image('turf-detail.jpg'),image('habitat.jpg'),image('stems.png',false),
   image('verge-layout.png'),image('roots.jpg',false)])
  .then(groundData).catch(error=>{console.warn('Ground detail unavailable',error);return false})
}
export function retainGround(root,env,plant){
 let alive=true
 refs++
 const install=()=>{if(alive&&ready)plant(root,env,ready)}
 if(ready)install()
 else prepareGround().then(install)
 return ()=>{
   alive=false
   if(--refs===0){
     for(const v of Object.values(fields))v.value.dispose()
     ready?.stems.dispose()
   }
 }
}

export function meadowMaterial(env){
 const mat=new T.MeshStandardMaterial({roughness:.92})
 mat.customProgramCacheKey=()=> 'meadow-field'
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,fields,{cover:env.cover,grain:env.grain,lightLevel:env.lightLevel})
   s.vertexShader='varying vec3 siteGround;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    siteGround=(modelMatrix*vec4(transformed,1.)).xyz;`)
   s.fragmentShader=`
    varying vec3 siteGround;
    uniform highp sampler2DArray sward,relief;
    uniform sampler2D habitat,cover,grain,rootAO;
    uniform float lightLevel;
   `+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=siteGround.xz;
    vec2 district=p/vec2(108.,76.)+.5;
    vec3 channel=texture2D(habitat,district).rgb;
    vec3 groundLight=texture2D(cover,district).rgb;
    float canopy=groundLight.r;
    vec3 scatter=texture2D(grain,p*.057).rgb;
    // Use the measured root footprint to reveal broken pockets of
    // exposed soil, with a litter fringe where the canopy shelters it.
    float ao=texture2D(rootAO,district).r;
    float pocket=(1.-smoothstep(.41,.9,ao+.18*(scatter.b-.5)))*canopy;
    float soil=max(pocket,clamp(channel.r+.16*(scatter.b-.5),0.,1.));
    float duff=max(channel.g,.55*canopy*smoothstep(.2,.72,scatter.g))*(1.-soil);
    vec3 a=vec3(p/1.02,0.);
    vec3 b=vec3(mat2(.8,-.6,.6,.8)*p/1.02,1.);
    vec3 c=vec3(p.y,-p.x,2.);
    c.xy/=1.02;
    vec3 lawn=texture(sward,a).rgb*vec3(.65,.598,1.04);
    // Sheltered patches retain a cooler green. Break the transition
    // into dry straw at blade scale using the scan and the fine noise
    // channel already sampled for the edge of the soil.
    float dry=smoothstep(.43,.81,dot(scatter,vec3(.39,.36,.25))-.18*canopy+.14*channel.r);
    lawn*=mix(vec3(.71,.91,.89),vec3(1.34,.96,.78),dry);
    vec3 loam=texture(sward,b).rgb*1.91;
    vec3 debris=texture(sward,c).rgb*.79;
    vec3 surface=(lawn*(1.-soil-duff)+loam*soil+debris*duff)*(1.-.59*groundLight.b);
    vec3 small=mix(texture(relief,a).rgb,texture(relief,b).rgb,soil);
    float shadow=(1.-.21*channel.b)*(1.-.32*canopy)*(.28+.72*ao);
    diffuseColor.rgb=surface*shadow*(.48+.62*scatter.r+.33*scatter.g);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=.64+.34*small.b;
   `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 bump=small.rg-.5;
    normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,-bump.y)*1.44);`).replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*vec3(1.34,.77,.31)*groundLight.g*(1.-smoothstep(.15,.64,lightLevel));
    #include <opaque_fragment>`)
 }
 return mat
}
