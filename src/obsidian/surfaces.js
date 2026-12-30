import {colorArray,linearArray} from './colorArray.js'
import * as T from 'three'
import {mapped,tileSize} from './finishLibrary'

// Three WebGL2 texture arrays keep adjacent materials out of each other's
// mip chains. Array layers are registered once per page and shared by every
// room. The source bytes survive floor and renderer changes.
const n=tileSize,depth=mapped.length
function layer(data,colour){
 const w=data?n:1
 if(!data){
   data=new Uint8Array(depth*4)
   for(let i=0;i<depth;i++)data.set(colour?[208,208,208,255]:[128,128,Math.round(255*mapped[i].rough),255],i*4)
 }
 const map=colour?colorArray(data,w,w,depth):linearArray(data,w,w,depth)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=colour?4:1
 return map
}
const base={value:layer(null,true)},detail={value:layer(null,false)}
// An independent linear, mipmapped scan array for large surfaces. R is
// the deviation from mean reflectance. G/B are tangent-space slopes.
function architectural(bytes){
 const n=bytes?1024:1
 const a=linearArray(bytes||new Uint8Array(24).fill(128),n,n,6)
 a.wrapS=a.wrapT=T.RepeatWrapping
 a.anisotropy=4
 return a
}
const relief={value:architectural()}
let pending,refs=0
async function decode(file,n=tileSize,depth=mapped.length){
 const img=new Image()
 img.src='/finishes/'+file+'.jpg'
 await img.decode()
 if(img.naturalWidth!==n||img.naturalHeight!==n*depth)throw Error('Incorrect finish dimensions')
 const c=document.createElement('canvas')
 c.width=n;c.height=n*depth
 // These pixels immediately return to the CPU before the WebGL array
 // upload. Keep the staging surface off the GPU during a cold load.
 const ctx=c.getContext('2d',{willReadFrequently:true})
 for(let i=0;i<depth;i++){
   ctx.setTransform(1,0,0,-1,0,(2*i+1)*n)
   ctx.drawImage(img,0,i*n,n,n,0,i*n,n,n)
 }
 const pixels=new Uint8Array(ctx.getImageData(0,0,c.width,c.height).data.buffer)
 // The source is opaque JPEG. Never install a lost canvas as black wood.
 for(let i=0;i<depth;i++)if(!pixels[i*n*n*4+3])throw Error('Empty finish layer '+file+' '+i)
 return pixels
}
async function scans(){
 const bank=new Uint8Array(6*1024*1024*4)
 const raw=await decode('architecture',1024,3)
 bank.set(raw)
 await Promise.all(['oak','walnut','marble'].map(async(name,i)=>{
   const data=await decode('cafe-'+name,1024,1).catch(()=>raw.subarray((i===2?2:1)*4194304,(i===2?3:2)*4194304))
   bank.set(data,(3+i)*4194304)
 }))
 return bank
}
// The binding and decorative yarn are mutually exclusive. Share their
// existing fragment sampler, leaving the WebGL 2 texture budget unchanged.
const cloth={value:null}
async function loadCloth(){
 const image=new Image()
 image.src='/finishes/loom.webp'
 await image.decode()
 if(image.naturalWidth!==2048||image.naturalHeight!==1024)return
 const atlas=new T.Texture(image)
 atlas.colorSpace=T.SRGBColorSpace
 atlas.flipY=false
 atlas.anisotropy=4
 atlas.needsUpdate=true
 cloth.value=atlas
}
export function prepareSurfaces(){
 if(!pending)pending=Promise.all([decode('albedo'),decode('normal-roughness'),
   scans().catch(()=>null),loadCloth().catch(()=>null)]).then(([rgb,nr,arch])=>{
   if(arch){relief.value.dispose();relief.value=architectural(arch)}
   base.value.dispose();detail.value.dispose()
   base.value=layer(rgb,true);detail.value=layer(nr,false)
   window.dispatchEvent(new Event('vesper:finish-ready'))
   return true
 }).catch(()=>false)
 return pending
}
export function finishPixels(id){
 if(!mapped[id-1]||base.value.image.width!==n)throw Error('Missing finish data for ID '+id)
 const stride=n*n*4
 const slice=ref=>(ref.value.mipmaps[0]?.data??ref.value.image.data).subarray((id-1)*stride,id*stride)
 return {rgb:slice(base),nr:slice(detail),n}
}
function retain(material){
 if(typeof Image!=='undefined')prepareSurfaces()
 refs++
 function release(){
   material.removeEventListener('dispose',release)
   // During a level change the next room is built in this very task.
   // Defer retirement so that it reuses the full-resolution GPU allocation.
   if(!--refs)queueMicrotask(()=>{
     if(!refs){base.value.dispose();detail.value.dispose();relief.value.dispose();stitch.value.dispose();cloth.value?.dispose()}
   })
 }
 material.addEventListener('dispose',release)
}

// Bake four overlock stitches across a 21 mm length of carpet binding.
// Red stores yarn value. Green and blue carry the change in height.
function binding(){
 const w=64,bytes=new Uint8Array(w*w*4)
 const profile=(x,y)=>{
   const u=2*Math.PI*(x*4+.24*Math.sin(y*3))
   const stitch=Math.pow(.5+.5*Math.cos(u),2)
   return .32*Math.sin(y*3.1)+.46*stitch*Math.sin(y*3.14)
 }
 for(let i=0;i<w*w;i++){
   const x=(i%w)/w,y=Math.floor(i/w)/w,h=profile(x,y)
   bytes.set([95+99*h,128+127*(h-profile(x+.025,y)),128+155*(h-profile(x,y+.05)),255],i*4)
 }
 const map=new T.DataTexture(bytes,w,w)
 map.wrapS=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
const stitch={value:binding()}
const varying=`
 varying vec4 finishUV;
 varying vec3 grainAxis;
 flat varying float surfaceID;
 flat varying vec2 rugHalf;
`
const vertex=varying+`
 const vec2 density[${depth}]=vec2[](
   ${mapped.map(f=>'vec2('+(1/f.width).toFixed(6)+','+(1/f.height).toFixed(6)+')').join(',\n   ')}
 );
 #if defined(USE_INSTANCING) && !defined(SLOT_FINISH)
 attribute float finishIndex;
 #else
 uniform float plainFinish;
 #endif
`
// Leaf age follows the stem even when a batch is compacted or restored.
const leafAge='fract(dot(instanceMatrix[3].xyz,vec3(3.47,7.63,2.77)))'

// Project in metres before rasterization. A piece keeps the same texture
// frame and brushing direction when rotated or dragged.
const project=`
 #include <project_vertex>
 mat3 axes=mat3(modelViewMatrix);
 float phase=0.;
 vec3 dims=vec3(1.);
 #if defined(USE_INSTANCING) && !defined(SLOT_FINISH)
   dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   axes*=mat3(instanceMatrix);
   #ifdef KEEP_GRAIN
     surfaceID=mod(finishIndex,16.);
     phase=fract(floor(finishIndex/16.)*.618034);
   #else
     surfaceID=finishIndex;
     phase=fract(float(gl_InstanceID)*.618034);
   #endif
 #else
   surfaceID=plainFinish;
   #ifdef USE_INSTANCING
     axes*=mat3(instanceMatrix);
   #endif
 #endif
 vec3 face=abs(normal);
 bool top=face.y>max(face.x,face.z);
 bool end=face.x>face.z;
 vec3 p=position*dims;
 vec2 plane=top?p.xz:(end?p.zy:p.xy);
 vec2 span=top?dims.xz:(end?dims.zy:dims.xy);
 bool along=(surfaceID==1.||surfaceID==4.)&&span.x>=span.y;
 vec3 U=top||!end?axes[0]:axes[2];
 vec3 V=top?axes[2]:axes[1];
 #ifdef WRAPPED_SEAT
   // Metric arc length on the bent ply. Crossing a diagonal must not
   // flip the veneer or project the backing grain through the cushion.
   plane=uv;
   if(!top){
     U=normalize(cross(axes[1],transformedNormal));
     V=axes[1];
   }
   along=surfaceID==1.;
 #endif
 grainAxis=normalize(along?V:U);
 float flip=sign(dot(cross(U,V),transformedNormal))*(along?-1.:1.);
 vec2 repeatScale=surfaceID==0.?vec2(.3125):density[clamp(int(surfaceID)-1,0,${depth-1})];
 vec2 uvSurface=(along?plane.yx:plane)*repeatScale+phase*vec2(1.21,.84);
 if(surfaceID==6.||surfaceID==2.)uvSurface=plane*repeatScale;
 if(surfaceID==9.)uvSurface=uv;
 finishUV=vec4(uvSurface,flip,top?1.:0.);
 rugHalf=dims.xz*.5;
 #ifdef USE_INSTANCING
   if(surfaceID==9.)finishUV.w=${leafAge};
 #endif
 if(surfaceID==2.&&top)finishUV.xy=plane*repeatScale;
`
const fragment=varying+`
 uniform sampler2D stitch;
 uniform highp sampler2DArray relief;
 uniform highp sampler2DArray finishBase;
 uniform highp sampler2DArray finishDetail;
`
const color=`
 #include <color_fragment>
 float kind=surfaceID;
 float finishRough=.81;
 float finishMetal=kind==4.?1.:0.;
 vec2 slope=vec2(0.);
 if(kind==0.){
   vec3 plaster=texture(relief,vec3(finishUV.xy,0.)).rgb-.5;
   diffuseColor.rgb*=1.+.87*plaster.r;
   slope=.56*plaster.gb;
   finishRough=.77-.18*plaster.r;
 }else if(kind>=1.&&kind<=${depth}.){
   vec3 uvw=vec3(finishUV.xy,kind-1.);
   vec3 grain=texture(finishBase,uvw).rgb;
   vec3 data=texture(finishDetail,uvw).rgb;
   diffuseColor.rgb*=grain*1.58;
   finishRough=data.b;
   slope=data.rg*2.-1.;
   if(kind==1.){
      // A second cut across the veneer resolves pores independently of
      // the broader walnut figure. Preserve the editable stain colour.
      vec3 wood=texture(relief,vec3(finishUV.xy*1.2,1.)).rgb-.5;
      diffuseColor.rgb*=vec3(.91,.935,.96)*(1.+1.47*wood.r);
      // The clear coat preserves the broad grain but fills deep pores.
      // Keep micro-normal variation stronger across the grain than along it.
      slope=(slope*.52+.77*wood.gb)*vec2(.94,.58);
      float pore=.5-grain.g;
      finishRough=clamp(.336+.62*(finishRough-.4)-.36*wood.r+.105*pore,.22,.57);
   }
   if(kind==6.){
      vec3 grit=texture(relief,vec3(finishUV.xy*1.04,2.)).rgb-.5;
      diffuseColor.rgb*=.94+.72*grit.r;
      slope=.52*slope+.46*grit.gb;
      finishRough=clamp(.39+.53*(finishRough-.66)-.28*grit.r,.24,.63);
   }
   if(kind==2.&&finishUV.w>.9){
      vec2 coord=finishUV.xy*vec2(.31478,.3901);
      vec2 rim=rugHalf-abs(coord);
      float inset=min(rim.x,rim.y);
      vec2 edgeUV=vec2(rim.x<rim.y?coord.y:coord.x,inset)/.021;
      vec2 threadDx=dFdx(edgeUV),threadDy=dFdy(edgeUV);
      if(inset<.021){
      vec3 thread=textureGrad(stitch,edgeUV,threadDx,threadDy).rgb;
      float amount=1.-smoothstep(.017,.021,inset);
      diffuseColor.rgb*=mix(1.,thread.r*1.35,amount);
      slope+=amount*(thread.gb-.5);
      }
   }
   if(kind==6.&&finishUV.w>.9){
      vec2 p=finishUV.xy*2.08/vec2(1.2,.6);
      vec2 edge=abs(fract(p)-.5);
      vec2 aa=max(vec2(.0001),fwidth(p));
      vec2 joint=clamp((edge-.5+vec2(.0022,.0044))/aa+.5,0.,1.)*min(vec2(1.),vec2(.0044,.0088)/aa);
      float grout=max(joint.x,joint.y);
      // A recessed, eased quarry-tile arris catches a grazing highlight.
      vec2 bevel=1.-smoothstep(vec2(.002),vec2(.009,.018),.5-edge);
      slope+=.13*sign(fract(p)-.5)*bevel*min(vec2(1.),vec2(.021,.042)/aa);
      float slab=fract(dot(floor(p),vec2(.371,.61)));
      slope+=.085*sign(fract(p)-.5)*joint;
      diffuseColor.rgb*=(.907+.167*slab)*(1.-.59*grout);
      finishRough+=.12*grout;
   }
 }else if(kind==9.){
    vec2 p=finishUV.xy;
    float rib=abs(p.x-.5);
    // Taper the midrib and conserve its coverage as the leaf recedes.
    // The lateral veins arc toward the tip and dissolve below a pixel.
    float width=mix(.022,.005,p.y);
    float pixel=max(.0001,fwidth(p.x));
    float mid=clamp(.5+(width-rib)/pixel,0.,1.)*min(1.,2.*width/pixel);
    float vein=(p.y-rib*(.29+.38*rib))*68.+5.*p.y*p.y;
    float fade=1.-smoothstep(.6,3.,fwidth(vein));
    float relief=sin(vein)*fade;
    float edge=smoothstep(.33,.51,rib)*smoothstep(.1,.77,p.y);
    diffuseColor.rgb*=vec3(.92,1.,1.)*(.54+.62*p.y+.09*relief)
      +vec3(.72,.49,.21)*mid+vec3(.29,.13,.025)*edge;
    float age=finishUV.w;
    diffuseColor.rgb*=mix(vec3(.77,.90,.96),vec3(1.31,1.09,.79),age);
    slope.x=.042*relief*sign(p.x-.5)*fade;
    finishRough=.38+.14*p.y+.06*relief+.09*mid+.08*age;
 }
`
const bump=`
 #include <normal_fragment_maps>
 vec3 across=cross(normal,grainAxis);
 normal=normalize(normal+slope.x*grainAxis+slope.y*finishUV.z*across);
 // Cap the variance term so a grazing normal cannot flatten the finish.
 vec3 dxN=dFdx(normal),dyN=dFdy(normal);
 float variance=min(.13,.25*(dot(dxN,dxN)+dot(dyN,dyN)));
 finishRough=sqrt(min(1.,finishRough*finishRough+variance));
 roughnessFactor=finishRough;
`
const sheen=`
 #include <opaque_fragment>
 vec3 sight=normalize(vViewPosition);
 float grazing=1.-clamp(dot(normal,sight),0.,1.);
 float g2=grazing*grazing;
 float edgeLight=g2*g2*grazing;
 vec3 bounceDir=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
 vec3 f0=mix(vec3(.04),diffuseColor.rgb,finishMetal);
 vec3 fresnel=mix(f0,vec3(1.),edgeLight);
 float skyFill=smoothstep(-.4,.74,bounceDir.y);
 float gloss=1.-finishRough*.72;
 gl_FragColor.rgb+=fresnel*mix(.035,.21,skyFill)*gloss*gloss;
 #if NUM_DIR_LIGHTS > 0
   if(kind==9.){
     vec3 L=directionalLights[0].direction;
     float back=max(0.,-dot(normal,L));
     float scatter=max(0.,-dot(sight,L));
     float thin=.5+.5*finishUV.y;
     gl_FragColor.rgb+=diffuseColor.rgb*vec3(.94,1.14,.55)*directionalLights[0].color*
       thin*(.042+.14*back+.13*scatter*scatter);
   }
 #endif
 if(kind==2.||kind==3.)gl_FragColor.rgb+=diffuseColor.rgb*.24*sqrt(edgeLight);
`


// The shared architecture array already holds the three café scans at
// their native resolution and with the same UV orientation and filtering.
const cafeLayer={oak:3,walnut:4,marble:5}
const scanned=`
 #include <color_fragment>
 float kind=surfaceID;
 float finishMetal=0.;
 float finishRough=.36;
 vec2 slope=vec2(0.);
 if(kind==1.||kind==6.){
   vec3 scan=texture(relief,vec3(finishUV.xy,SCAN_LAYER)).rgb-.502;
   diffuseColor.rgb*=1.+SCAN_CONTRAST*scan.r;
   slope=SCAN_NORMAL*scan.gb;
   finishRough=clamp(SCAN_ROUGH-.33*scan.r,.22,.52);
 }
`
const barShade=`
 // Accessory footprints are fixed in the island's own coordinates.
 // Short contact penumbrae travel with the counter when it is moved.
 if(finishUV.w>.9){
   vec2 tray=abs(rugHalf-vec2(.31,-.078))-vec2(.299,.147);
   vec2 till=abs(rugHalf-vec2(-.51,.031))-vec2(.085,.104);
   vec2 box=abs(rugHalf-vec2(.847,-.04))-vec2(.10,.076);
   float d=min(length(max(tray,0.)),min(length(max(till,0.)),length(max(box,0.))));
   diffuseColor.rgb*=1.-.60/(1.+1150.*d*d);
 }else diffuseColor.rgb*=.79;
`
function scanShader(name){
 const [contrast,slope,rough]=name==='marble'?['1.07','.13','.31']:
   name==='oak'?['1.94','.2','.36']:['1.85','.22','.304']
 return scanned.replace('SCAN_LAYER',cafeLayer[name]+'.').replace('SCAN_CONTRAST',contrast).replace('SCAN_NORMAL',slope).replace('SCAN_ROUGH',rough)
}


// In Walk the cafe's casework is immutable and batches contain only
// these five surface types. Use one scan for the wood and one for the
// stone, and keep the satin metal smooth at narrow viewing angles.
const joineryColor=`
 #include <color_fragment>
 float kind=surfaceID;
 float finishMetal=kind==4.?1.:0.;
 float finishRough=kind==4.?.27:kind==5.?.455:.63;
 vec2 slope=vec2(0.);
 if(kind==1.||kind==0.||kind==6.){
   float layer=kind==1.?1.:kind==0.?0.:2.;
   vec3 scan=texture(relief,vec3(finishUV.xy,layer)).rgb-.5;
   diffuseColor.rgb*=1.+(kind==1.?1.62:.77)*scan.r;
   slope=scan.gb*(kind==1.?.37:.23);
   finishRough=(kind==1.?.358:kind==6.?.423:.64)-.22*scan.r;
 }
`

// The long axis of the sawn oak and rotary-cut walnut scans is U.
// The stone scan includes its own staggered joints and honed edges.
const roomColor=`
 #include <color_fragment>
 float kind=surfaceID;
 float finishMetal=kind==4.?1.:0.;
 float finishRough=.75;
 vec2 slope=vec2(0.);
 if(kind==1.){
   vec3 scan=texture(relief,vec3(finishUV.yx*1.07,woodLayer)).rgb-.502;
   diffuseColor.rgb*=1.+1.97*scan.r;
   slope=scan.bg*vec2(.34,.21);
   finishRough=clamp(.346-.41*scan.r,.22,.52);
 }else if(kind==6.||kind==0.){
   bool honed=kind==6.&&stoneLayer>3.&&finishUV.w>.9;
   float layer=kind==0.?0.:honed?stoneLayer:2.;
   vec3 scan=texture(relief,vec3(finishUV.xy*(honed?.52:1.),layer)).rgb-.502;
   diffuseColor.rgb*=1.+(honed?1.26:1.04)*scan.r;
   slope=(honed?.2:.48)*scan.gb;
   finishRough=(kind==0.?.76:honed?.29:.46)-.22*scan.r;
 }else if(kind==4.||kind==5.){
   vec3 satin=texture(finishDetail,vec3(finishUV.xy,kind-1.)).rgb;
   slope=(satin.rg-.5)*vec2(.34,.16);
   finishRough=kind==4.?clamp(satin.b-.061,.155,.39):satin.b+.046;
   diffuseColor.rgb*=1.+.32*(satin.r-.5);
 }else if(kind==9.){
   float mid=abs(finishUV.x-.5);
   diffuseColor.rgb*=.71+.45*finishUV.y+.51*(1.-smoothstep(.004,.016+fwidth(mid),mid));
   finishRough=.44+.16*finishUV.y;
 }else{
   vec3 uvw=vec3(finishUV.xy,kind-1.);
   vec3 grain=texture(finishBase,uvw).rgb;
   vec3 data=texture(finishDetail,uvw).rgb;
   diffuseColor.rgb*=grain*1.58;
   finishRough=data.b;
   slope=data.rg*2.-1.;
   if(kind==3.){
     // Yarn relief for tightly woven upholstery. Use the filtered scan
     // itself so that no subpixel pattern aliases as the camera turns.
     diffuseColor.rgb*=clamp(vec3(1.)+1.18*(grain-vec3(.632)),vec3(.67),vec3(1.37));
     slope*=1.32;
   }
   if(kind==2.&&finishUV.w>.9){
     // Quarter-turn carpet tile nap, a half-metre repeat with a linear
     // broken stripe. Fade just the yarn pattern past its sampling limit.
     vec2 p=finishUV.xy*vec2(.31478,.3901);
     vec2 cell=floor(p*2.);
     float turn=mod(cell.x+cell.y,2.);
     float yarn=mix(p.x,p.y,turn);
     vec2 scale=fwidth(p);
     float crisp=1.-smoothstep(.002,.012,max(scale.x,scale.y));
     float streak=fract(yarn*76.5+dot(cell,vec2(.31,.17)));
     diffuseColor.rgb*=1.+.038*(turn-.5)+.072*(streak-.5)*crisp;
     vec2 rim=rugHalf-abs(p);
     float inset=min(rim.x,rim.y);
     if(woven>.5&&min(rugHalf.x,rugHalf.y)>.9){
       // The loom tile starts at the outer binding and ends at the
       // central rosette. Use the unfurled gradients across both folds.
       vec2 side=vec2(759.,503.)/vec2(2048.,1024.);
       vec2 origin=vec2(mod(woven-1.,2.)*.375,floor((woven-1.)*.5)*.5);
       vec2 q=origin+vec2(8.,8.)/vec2(2048.,1024.)+side*rim/rugHalf;
       vec2 local=side*p/rugHalf;
       vec3 fibre=textureGrad(stitch,q,dFdx(local),dFdy(local)).rgb;
       float edge=.71+.29*smoothstep(.002,.021,inset);
       float fleece=1.+.21*(grain.r-.63)+.11*(fract(p.y*11.7)-.5)*crisp;
       diffuseColor.rgb=mix(diffuseColor.rgb,fibre*grain*1.53, woven<3.5?.81:.47)*fleece*edge;
     }else if(inset<.021){
       vec2 edgeUV=vec2(rim.x<rim.y?p.y:p.x,inset)/.021;
       vec3 thread=texture2D(stitch,edgeUV).rgb;
       float amount=1.-smoothstep(.017,.021,inset);
       diffuseColor.rgb*=mix(1.,thread.r*1.35,amount);
       slope+=amount*(thread.gb-.5);
     }
   }
 }
`

export function rugFor(q){
 if(q.type==='lounge'){
   if(q.open)return 3
   return (q.i+Number(q.key.split('-')[1]))%2?1:2
 }
 if(q.type==='foyer')return 3
 if(q.type==='meeting'||q.type==='gallery')return 4
 return 0
}

const applied=new WeakSet()
export function texture(root){
 root.traverse(o=>{
   const m=o.material
   if(!m||applied.has(m))return
   if(m.isMeshBasicMaterial&&o.userData.opal){
     applied.add(m)
     m.customProgramCacheKey=()=> 'pressed-opal'
     m.onBeforeCompile=s=>{
       s.vertexShader='varying vec2 rib;\n'+s.vertexShader.replace('#include <project_vertex>',`
         #include <project_vertex>
         rib=vec2(uv.x*56.,position.y);
       `)
       s.fragmentShader='varying vec2 rib;\n'+s.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         float lower=1.-smoothstep(-.47,.31,rib.y);
         float ripple=cos(6.2831853*rib.x);
         float visible=1.-smoothstep(.15,.55,fwidth(rib.x));
         float flute=1.+visible*(.074*ripple-.029*cos(12.56637*rib.x));
         float rim=smoothstep(.04,.165,abs(rib.y-.045));
         diffuseColor.rgb*=flute*(.78+.22*rim)*(.55+lower*.82);
       `)
     }
     return
   }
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
     const surface=o.userData.finishes??new Uint8Array(o.count)
     o.geometry.setAttribute('finishIndex',new T.InstancedBufferAttribute(surface,1))
   }
   retain(m)
   // A blade batch always uses its lamina UV, never box projection,
   // textile edges or the scanned finish arrays. Specialize at link time.
   const blades=o.isInstancedMesh&&o.userData.finishes?.length&&o.userData.finishes.every(id=>id===9)
   // Immutable, single-finish Walk surfaces such as the two large
   // structural skins can drop every unrelated material branch.
   const bistro=o.userData.bistro
   const scan=o.userData.marble?'marble':bistro==='J'?'walnut':bistro==='O'||bistro==='B'?'oak':null
   const casework=o.userData.casework
   const carGlass=m.userData.windscreen
   const zone=root.userData.finishRoom
   const fitted=zone&&!blades&&!scan&&!bistro&&!casework
   const textile=m.userData.textile
   const rug=fitted&&!o.userData.interiorContents?rugFor(zone):0
   const editions=!!(m.map&&o.geometry.attributes.editionCell)
   const fixed=m.userData.finishID
   const staticKind=fixed===0||fixed===6?fixed:null
   m.customProgramCacheKey=()=> 'obsidian-surfaces-v9-'+(textile||'')+(editions?'print-':'')+(carGlass?'glass-':'')+(fitted?'suite-':'')+(bistro||scan||(casework?'casework':''))+'-'+(staticKind??'multi')+'-'+(blades?'blade':m.userData.finishID!=null?'slot':'batch')
   m.onBeforeCompile=s=>{
     s.uniforms.stitch=(textile||rug)&&cloth.value?cloth:stitch
     s.uniforms.relief=relief
     s.uniforms.finishBase=base
     s.uniforms.finishDetail=detail
     s.uniforms.plainFinish={value:m.userData.finishID??0}
     if(fitted){
       const oak=zone.type==='office'&&!/Directors|Quiet/.test(zone.name)||zone.type==='gallery'||zone.type==='cafe'
       s.uniforms.woven={value:cloth.value?rug:0}
       s.uniforms.woodLayer={value:oak?3:4}
       s.uniforms.stoneLayer={value:zone.i>0&&zone.type!=='service'?5:2}
     }
     const mapping=blades?`
       #include <project_vertex>
       surfaceID=9.;
       finishUV=vec4(uv,1.,${leafAge});
       grainAxis=normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);
       rugHalf=vec2(0.);
     `:scan?project+(
       scan==='walnut'?`
         finishUV.xy=uv+phase*vec2(.51,.89);
         grainAxis=normalize(axes[0]);
         finishUV.z=1.;
       `:bistro==='B'?`
         // Long-grain edging along the front and returns of the slab.
         finishUV.xy=plane;
         grainAxis=normalize(U);
         finishUV.z=sign(dot(cross(U,V),transformedNormal));
         rugHalf=position.xz;
       `:scan==='oak'?`
         finishUV.xy=position.xz+phase*vec2(.52,.61);
         grainAxis=normalize(axes[0]);
         finishUV.z=-1.;
       `:`
         finishUV.xy=p.xz*.25;
       `):project
     s.vertexShader=vertex+s.vertexShader.replace('#include <project_vertex>',mapping)
     if(textile==='y'&&cloth.value){
       // Use the pre-culling ID so a book keeps its title as the camera
       // moves. The two sides of the binding share its base cover colour.
       s.vertexShader='varying vec3 jacket;\n'+s.vertexShader.replace('#include <uv_vertex>',`
         #include <uv_vertex>
         #ifdef KEEP_GRAIN
           float book=floor(finishIndex/16.);
         #else
           float book=float(gl_InstanceID);
         #endif
         float cell=mod(book*7.,32.);
         vec2 corner=vec2(1536.+32.*mod(cell,16.),640.+192.*floor(cell/16.));
         jacket.xy=(corner+vec2(1.5,2.)+vec2(29.,188.)*vec2(uv.x,1.-uv.y))/vec2(2048.,1024.);
         jacket.z=normal.z>.8?1.:normal.y>.8?-1.:0.;
       `)
     }else if(textile&&cloth.value){
       // Use the physical UV of the sewn pattern. Choose the companion
       // fabric by the original item tint so moving a cushion cannot
       // change its pattern. The loose pillow's seam runs around Y=0.
       s.vertexShader='varying vec2 loomUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
         #include <uv_vertex>
         vec2 clothUV=${textile==='i'?'uv':'position.xz+vec2(.5)'};
         float row=${textile==='i'?'1.':'step(instanceColor.r,instanceColor.b+.26)'};
         loomUV=vec2(.753,.006+.3125*row)+vec2(.244,.3005)*clothUV;
       `)
     }
     if(editions)s.vertexShader='attribute float editionCell;\n'+s.vertexShader.replace('#include <uv_vertex>',`
       #include <uv_vertex>
       vec2 tile=vec2(mod(editionCell,4.),3.-floor(editionCell*.25));
       vMapUv=(tile+.024+.952*uv)*.25;
     `)
     s.fragmentShader=(fitted?'uniform float woodLayer,stoneLayer,woven;\n':'')+fragment+s.fragmentShader.replace('#include <color_fragment>',
       scan?scanShader(scan)+(bistro==='B'?barShade:''):bistro==='L'?
       '#include <color_fragment>\nconst float kind=4.,finishMetal=1.;float finishRough=.115;vec2 slope=vec2(0.);':
       casework?joineryColor:fitted?staticKind===null?roomColor:
       roomColor.replace('float kind=surfaceID;','const float kind='+staticKind+'.;'):blades||staticKind!==null?color.replace('float kind=surfaceID;','const float kind='+(blades?9:staticKind)+'.;'):color)
       .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=finishRough;')
       .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=finishMetal;')
       .replace('#include <normal_fragment_maps>',bump+(carGlass?`
         float rake=1.-abs(dot(normal,normalize(vViewPosition)));
         diffuseColor.a+=.63*rake*rake;
         finishRough=.146;
       `:''))
       .replace('#include <opaque_fragment>',sheen)
     if(textile==='y'&&cloth.value){
       s.fragmentShader='varying vec3 jacket;\n'+s.fragmentShader.replace('#include <alphamap_fragment>',`
          #include <alphamap_fragment>
          vec3 imprint=texture2D(stitch,jacket.xy).rgb;
          if(jacket.z>.5)diffuseColor.rgb+=imprint*.81;
          if(jacket.z<-.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.58,.41),.87);
       `)
     }else if(textile&&cloth.value){
       s.fragmentShader='varying vec2 loomUV;\n'+s.fragmentShader.replace('#include <alphamap_fragment>',`
          #include <alphamap_fragment>
          vec3 weave=texture2D(stitch,loomUV).rgb;
          diffuseColor.rgb=mix(diffuseColor.rgb,weave*(.57+.73*diffuseColor.rgb),${textile==='i'?'.65':'.79'});
       `)
     }
   }
 })
}
