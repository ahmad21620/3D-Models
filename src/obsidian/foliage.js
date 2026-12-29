import * as T from 'three'

// One set of live uniforms per district. The editor vista and water reflection
// are single-sample, even on a multisampled Walk canvas.
const districts=new WeakMap()
export function uniforms(env){
 if(!districts.has(env))districts.set(env,{
   leafSun:{value:new T.Vector3()},leafBeam:{value:new T.Color()},
   leafSky:{value:new T.Color()},leafEarth:{value:new T.Color()},
   plantEye:{value:null},crownFocal:{value:0},leafMSAA:{value:false},windClock:env.time
 })
 return districts.get(env)
}
export function foliageLight({scene,renderer,sky,sun},env){
 const input=uniforms(env)
 const gl=renderer.getContext()
 const samples=gl.getParameter(gl.SAMPLES)
 const previous=scene.onBeforeRender
 scene.onBeforeRender=function(...args){
   previous.apply(this,args)
   const target=renderer.getRenderTarget()
   input.leafMSAA.value=(target?target.samples:samples)>1
   input.leafSun.value.subVectors(sun.position,sun.target.position).normalize()
   input.leafBeam.value.copy(sun.color).multiplyScalar(sun.intensity/Math.PI)
   input.leafSky.value.copy(sky.color).multiplyScalar(sky.intensity/Math.PI)
   input.leafEarth.value.copy(sky.groundColor).multiplyScalar(sky.intensity/Math.PI)
 }
 return ()=>{scene.onBeforeRender=previous}
}

// Gusts travel across the site. Evaluate the same bend field in district
// space for wood and sprays on either side of a joint. The second, faster
// flex only affects the tips. Small grasses flex from UV zero.
export const wind=`
 uniform float windClock;
 vec3 gust(vec3 p,float tip,float blade){
   float t=windClock;
   float phase=dot(p,vec3(.69,.24,.47));
   // The long front travels along the same axis as the wind ripples.
   // Shorter eddies lag the main bend and fall away during a lull.
   float envelope=.64+.36*sin(dot(p.xz,vec2(.34,.19))-.74*t);
   float swing=sin(phase-1.54*t)+.31*sin(phase*1.47-2.19*t);
   float flutter=sin(3.42*t-dot(p,vec3(3.84,.93,2.1)))+.38*sin(6.7*t-4.9*phase);
   float flex=.38*swing+flutter*(.46+.47*envelope);
   float stem=smoothstep(.72,5.91,p.y)*(1.-blade);
   vec2 drift=vec2(.056,.03)*stem*swing+vec2(.017,.007)*tip*flex;
   drift.y-=.009*tip*flutter;
   return vec3(drift.x,-.0035*tip*flex,drift.y)*envelope*smoothstep(0.,.75,t);
 }
`
const shared=`
 uniform vec3 leafSun,leafBeam,leafSky,leafEarth;
`

// Keep the photographed bark fissures. Desaturate the yellow lichen
// and darken the foot where soil and the root flare shade one another.
function bark(s){
 const link='varying float stemLight;\n'
 s.vertexShader=link+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   #ifdef USE_INSTANCING
     vec3 rootP=(instanceMatrix*vec4(position,1.)).xyz;
   #else
     vec3 rootP=(modelMatrix*vec4(position,1.)).xyz;
   #endif
   stemLight=.48+.52*smoothstep(-.02,.37,rootP.y);
 `)
 s.fragmentShader=link+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float barkY=dot(diffuseColor.rgb,vec3(.23,.66,.11));
   vec3 greyWood=barkY*vec3(1.06,.987,.922);
   diffuseColor.rgb=mix(diffuseColor.rgb,greyWood,.62)*stemLight*(.59+.58*barkY);
 `)
}

// The canvas is shared with transparent plan previews. Alpha-to-coverage
// selects the MSAA samples, but must not punch a second hole in each
// covered sample when Chrome composites the canvas onto the page. Keep
// its RGB unweighted and accumulate opacity over the existing surface.
export function cutout(mesh,env){
 const mat=mesh.material
 mesh.renderOrder=1
 // Coverage still selects all four samples in hardware. Only the alpha
 // accumulation for transparent browser compositing can be omitted.
 if(env?.opaqueCanvas){
   mat.blending=T.NoBlending
   return
 }
 mat.blending=T.CustomBlending
 mat.blendSrc=T.OneFactor
 mat.blendDst=T.ZeroFactor
 mat.blendSrcAlpha=T.OneFactor
 mat.blendDstAlpha=T.OneMinusSrcAlphaFactor
}

// Remap each mip at sampling time. These endpoints are calibrated against
// a 4x linear supersample in tests/realism-coverage.mjs. Narrow the ramp
// in the distance or the same MSAA samples drop out on successive layers.
function coverage(shader,large,reed=false){
 shader.fragmentShader='uniform bool leafMSAA;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
   float alpha=diffuseColor.a;
   vec2 px=vMapUv*vec2(textureSize(map,0));
   vec2 dx=dFdx(px),dy=dFdy(px);
   float lod=.5*log2(max(1.,max(dot(dx,dx),dot(dy,dy))))-${large||reed?'0.':'1.'};
   float distant=smoothstep(4.,7.,lod);
   float cutoff=mix(${large?'.498':'.40'},${large?'.39':'.31'},distant);
   if(leafMSAA){
     float halfWidth=mix(${large?'.25':'.207'},.105,distant);
     diffuseColor.a=clamp(.5+(alpha-cutoff)/(2.*halfWidth),0.,1.);
     if(diffuseColor.a<.08)discard;
   }else{
     if(alpha<cutoff)discard;
     diffuseColor.a=1.;
   }
 `)
}

// Use the six baked optical depths for directional self-shade and the
// gradient of openness to turn normals outwards, away from dense wood.
// Keep vein normals and roughness from the original glTF material.
export function mapleMaterial(mat,env){
 const wood=mat.name==='maple-bark',shoot=mat.name==='maple-shoot'
 const prior=mat.onBeforeCompile
 if(shoot)mat.map.anisotropy=4
 mat.alphaToCoverage=shoot
 mat.customProgramCacheKey=()=>mat.name+'-canopy'
 mat.onBeforeCompile=(s,r)=>{
   prior.call(mat,s,r)
   Object.assign(s.uniforms,uniforms(env))
   s.vertexShader=wind+'\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 fieldPoint=(modelMatrix*vec4(position,1.)).xyz;
     vec3 offset=gust(fieldPoint,${wood?'0.':'_bend'},0.);
     // Uniform scale and arbitrary rotation. Use transpose to go back to local axes.
     transformed+=offset*mat3(modelMatrix)/dot(modelMatrix[0].xyz,modelMatrix[0].xyz);
   `)
   if(wood){bark(s);return}
   if(shoot)coverage(s,true)
   // The six captured optical depths already integrate self-shadow
   // along the sun vector. Resolve this and the sky term in the vertex
   // stage, leaving the full-resolution lamina, normal and gloss here.
   const link='varying vec3 skyBend,canopyLight; varying float sunPath;\n'
   s.vertexShader=shared+link+`
     attribute vec3 _lightpos,_lightneg;
     attribute float _bend;
   `+s.vertexShader.replace('#include <project_vertex>',`
     vec3 beam=normalize(leafSun*mat3(modelMatrix));
     vec3 access=mix(_lightneg,_lightpos,step(vec3(0.),beam));
     sunPath=.095+.905*dot(access,beam*beam);
     vec3 slope=_lightpos-_lightneg;
     vec3 n=normalize(mat3(modelMatrix)*slope/length(modelMatrix[0].xyz)+vec3(0.,.21,0.));
     float openness=.5*_lightpos.y+.125*(_lightpos.x+_lightneg.x+_lightpos.z+_lightneg.z);
     canopyLight=mix(leafEarth,leafSky,.7+.29*n.y)*(.49+.76*openness);
     // A cool, low-saturation understorey below the younger warm shoots.
     canopyLight*=mix(vec3(.86,.95,1.14),vec3(1.09,1.,.88),openness);
     skyBend=mat3(viewMatrix)*n;
     #include <project_vertex>
   `)
   // One distant source and a dielectric wax layer. Use a normalized
   // roughness-dependent lobe for this material only. Preserve the real
   // texture derivatives, two-sided normals and multisample coverage.
   const start=s.fragmentShader.indexOf('#include <lights_physical_fragment>')
   const end=s.fragmentShader.indexOf('#include <opaque_fragment>',start)
   if(start<0||end<0)throw Error('Leaf material chunks changed')
   s.fragmentShader=shared+link+s.fragmentShader.slice(0,start)+`
     vec3 ray=mat3(viewMatrix)*leafSun;
     vec3 V=normalize(vViewPosition);
     float back=max(0.,-dot(normal,ray));
     vec3 N=normalize(normal+.46*skyBend);
     float nl=max(0.,dot(N,ray));
     float through=max(0.,-dot(V,ray));
     float scatter=${shoot?'texelRoughness.r':'.865'};
     float rim=1.-abs(dot(N,V));
     vec3 transmitted=vec3(1.28,1.12,.65)*scatter*(.11+.58*back+through*through*(1.12+.62*rim*rim));
     float power=clamp(2./max(.012,roughnessFactor*roughnessFactor)-2.,2.,128.);
     vec3 H=normalize(V+ray);
     float spec=.005*(power+2.)*pow(max(0.,dot(N,H)),power);
     vec3 tissue=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.23,.66,.11))),.295);
     vec3 outgoingLight=tissue*canopyLight+leafBeam*sunPath*
       (tissue*(nl+transmitted)+spec*nl);
   `+s.fragmentShader.slice(end)
 }
}

// Small distant sprays and ground clumps use per-vertex irradiance so
// their overlapping transparent texels do not each run a lighting pass.
export function sprayMaterial(mat,env,grass,scan=false){
 const shadow=!grass&&env.canopyShadow
 mat.customProgramCacheKey=()=>(grass?'reed':shadow?'sprig-shadow':'sprig')+(scan?'-scan':'')
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms(env))
   coverage(s,false,grass)
   if(scan)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float summer=dot(diffuseColor.rgb,vec3(.23,.66,.11));
     diffuseColor.rgb=mix(diffuseColor.rgb,summer*vec3(1.,.985,.92),.365)*vec3(.92,.793,.899);
   `)
   if(shadow){
     s.uniforms.canopyVP={value:shadow.matrix}
     s.uniforms.canopyDepth={get value(){return shadow.map.depthTexture}}
     s.vertexShader='uniform mat4 canopyVP; uniform highp sampler2DShadow canopyDepth;\n'+s.vertexShader
   }
   s.vertexShader=wind+shared+(grass?'':'attribute vec4 crown; attribute float thinning; uniform float crownFocal;\n')+s.vertexShader.replace('#include <project_vertex>',`
     vec2 lamina=uv;
     vec3 p=(instanceMatrix*vec4(transformed,1.)).xyz;
     ${grass?`
     vec3 n=normalize(vec3(instanceMatrix[2].x,.87+lamina.y,instanceMatrix[2].z));
     float access=.22+.78*lamina.y;
     p+=gust(p,lamina.y,1.);
     `:`
     // Shrink selected inner sprays and compensate on the retained shell.
     // Each tuft always keeps its lower, centre and outer silhouette.
     vec3 origin=instanceMatrix[3].xyz;
     // Flushes of new growth share colour along neighbouring branch tips.
     // Use the rest pose so neither wind nor stream compaction changes it.
     float flush=.5+.5*sin(dot(origin,vec3(2.16,1.31,-1.69)));
     float young=smoothstep(.22,.96,crown.w)*lamina.y;
     vColor.rgb*=mix(vec3(.74,.87,1.12),vec3(1.16,1.01,.88),flush)
                 *mix(vec3(.85,.94,1.07),vec3(1.33,1.2,.92),young);
     ${shadow?`
     // Sample the rest pose so gusts cannot swim across a static shadow.
     // Bias toward the sun by roughly one texel to exclude the receiving
     // spray. A diffuse green return survives in the lower canopy.
     vec3 sunCoord=(canopyVP*vec4(p+.14*leafSun,1.)).xyz;
     float sunAccess=mix(.18,1.,textureLod(canopyDepth,sunCoord,0.));
     `:''}
     float depth=-(modelViewMatrix*vec4(origin,1.)).z;
     float pixels=crownFocal*max(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz))/max(depth,.05);
     float keep=smoothstep(9.,42.,pixels);
     float scale=thinning>.5?keep:1.+.153*(1.-keep);
     p=mix(origin,p,scale);
     vec3 radial=crown.xyz+normalize(instanceMatrix[0].xyz)*(lamina.x-.5)*.81;
     vec3 n=normalize(radial+vec3(.0,(lamina.y-.32)*.85,.0));
     float access=clamp(crown.w*(.57+.56*lamina.y),.08,1.08);
     p+=gust(p,smoothstep(.11,1.,lamina.y),0.);
     `}
     vec3 viewDir=normalize(cameraPosition-p);
     vec3 face=normalize(instanceMatrix[2].xyz);
     float sunlit=dot(n,leafSun);
     float back=max(0.,-dot(viewDir,leafSun));
     float wrap=max(0.,.24+.76*sunlit);
     float rim=1.-abs(dot(viewDir,face));
     float through=(.08+back*back*(.78+.54*rim))*(.26+.74*abs(dot(face,leafSun)));
     vec3 fill=mix(leafEarth,leafSky,.71+.29*n.y);
     float exposed=smoothstep(.164,.89,access);
     float openness=mix(.36,1.29,exposed);
     ${shadow?'openness*=sunAccess;':''}
     vec3 daylight=mix(vec3(.81,.91,1.05),vec3(1.04,1.,.87),exposed);
     // The underside picks up skylight scattered by neighbouring leaves.
     // A stronger, yellow-green transmission lobe follows backlighting.
     float thinTip=smoothstep(.35,.98,lamina.y);
     vec3 scattered=leafSky*vec3(.128,.152,.106)*(1.-exposed);
     vec3 transmitted=through*vec3(1.54,1.47,.74)*(.94+.77*thinTip);
     vColor.rgb*=fill*daylight*(.54+.86*access)+scattered+leafBeam*access*openness*(wrap+transmitted);
     // Suspend a neutral diffuse component in the thin leaves. Vegetation
     // retains its luminance in shade without pushing green into cyan.
     float luma=dot(vColor.rgb,vec3(.2126,.7152,.0722));
     vColor.rgb=mix(vColor.rgb,vec3(1.,.996,.906)*luma,.355);
     // A distant spray sees a longer, brighter column of air towards
     // the key. Compute per vertex to keep overlapped cutouts cheap.
     float column=smoothstep(3.,67.,length(cameraPosition-p));
     vColor.rgb+=leafBeam*column*(.045+.157*pow(back,9.));
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mvPosition;
   `)
 }
}

export function swayWood(mat,env){
 mat.onBeforeCompile=s=>{
   s.uniforms.windClock=env.time
   if(mat.userData.treeBark){
     // Radius and length vary independently. Wrap complete turns around
     // the seam, lock the phase to the joint and retain metre-scale grain.
     s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
       #include <uv_vertex>
       #ifdef USE_INSTANCING
       vec2 size=vec2(6.283185*length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)) / .51;
       vec2 phase=fract(instanceMatrix[3].xz*vec2(2.37,4.73));
       vMapUv=uv*vec2(max(1.,floor(.5+size.x)),max(.16,size.y))+phase;
       #endif
       vNormalMapUv=vMapUv;
     `)
     s.uniforms.leafSky=uniforms(env).leafSky
     bark(s)
     s.fragmentShader='uniform vec3 leafSky;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       // Diffuse sky return inside the canopy retains the sampled ridges.
       outgoingLight+=diffuseColor.rgb*leafSky*vec3(.37,.35,.34);
       #include <opaque_fragment>
     `)
   }
   s.vertexShader=wind+s.vertexShader.replace('#include <project_vertex>',`
    #ifdef USE_INSTANCING
     vec3 p=(instanceMatrix*vec4(transformed,1.)).xyz;
    #else
     vec3 p=transformed;
    #endif
    vec4 mvPosition=modelViewMatrix*vec4(p+gust(p,0.,0.),1.);
    gl_Position=projectionMatrix*mvPosition;
   `)
 }
}
