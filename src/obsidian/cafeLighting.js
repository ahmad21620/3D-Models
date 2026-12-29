import * as T from 'three'
import layout from './cafeLayout.json'
import {plate,roomRay} from './roomReflection'

// The floor lightmap and the reflection capture have the same validity
// domain. Any user edits to the furniture use the live contact and
// irradiance volumes plus the empty-room capture instead.
export function asBuilt(items){
 return items?.length===layout.length&&layout.every((o,i)=>
   Object.keys(o).every(k=>items[i][k]===o[k]))
}
const ready=()=>window.dispatchEvent(new Event('vesper:finish-ready'))
export function floorLight(material){
 if(typeof document==='undefined')return {value:null}
 const map=new T.TextureLoader().load('/finishes/cafe-light.png',ready)
 map.flipY=false
 material.addEventListener('dispose',()=>map.dispose())
 return {value:map}
}
export function localCapture(material,furnished){
 return plate(furnished?'cafe-interior':'cafe',material)
}

// Preintegrated room-scale transport, with live weather, sun, lamps,
// roughness and parallax. Do not incur the volume taps on the floor.
export const cafeFloor=`
 vec3 N=normal*mat3(viewMatrix);
 vec2 floorUV=localPos.xz/roomSpan+.5;
 float depth=localPos.z+3.;
 vec4 baked=texture2D(cafeTransfer,floorUV);
 vec3 weights=baked.rgb;
 weights*=weights;
 vec3 coeff=weights;
 float vis=smoothstep(.001,.12,weights.b+weights.g);
 float ao=(.26+.74*vis)*baked.a*mix(.49,1.,baked.a);
 float outsideWall=0.;
 vec3 roomUV=(localPos-fieldOrigin)*fieldScale;
 vec3 offsetN=vec3(0.,fieldScale.y,0.);
 vec3 irr=skyRadiance*(weights.r*.49)+skyReturn*vec3(1.02,.92,.78)*weights.g*.61
   +vec3(1.,.945,.873)*weights.b*1.08+roomFill*.39*ao;
`
export const cafeCommon=roomRay+`
 uniform sampler2D cafeTransfer;
 uniform float captureGain;
 uniform vec3 captureEye;
`
export const cafeBounce=`
 // Wide-angle diffuse spill from the continuous bar diffuser and the
 // lit ceiling grid. The polished floor warms downward-facing surfaces.
 float edgeBar=max(0.,abs(localPos.z)-2.84);
 vec3 toBar=vec3(3.54-localPos.x,2.88-localPos.y,edgeBar);
 float barFalloff=max(0.,dot(N,normalize(toBar)))/(1.+dot(toBar,toBar)*1.48);
 vec3 spill=vec3(.69,.46,.255)*barFalloff;
 float upper=smoothstep(2.57,3.16,localPos.y);
 vec3 grid=vec3(.219,.2,.17)*(.74+.47*N.y);
 grid+=upper*vec3(.08,.09,.105);
 vec3 backlight=skyRadiance*(.058+.054*max(0.,N.z))*(.72+upper*.19);
 irr+=(grid+spill+backlight)*mix(.25,1.,ao);
 #ifdef WALK_LIGHT
   // The three picture lights on the west wall are fixed to the frame.
   float wallGap=localPos.x+3.831;
   if(wallGap>=0.&&wallGap<.48&&N.x>0.){
     float along=localPos.z+.05;
     float height=2.584-localPos.y;
     float center=1.27*clamp(floor(along/1.27+.5),-1.,1.);
     float d=max(.0,abs(along-center)-.264);
     float falloff=smoothstep(-.04,.17,height)/(1.+2.8*height*height+24.*d*d);
     irr+=vec3(1.,.73,.46)*(.93*falloff+.27/(1.+18.*abs(2.828-localPos.y)))*
       (1.-smoothstep(.17,.48,wallGap))*N.x;
   }
 #endif
`
export const cafeSpec=`
 // Offset the reflected ray to the wall it actually intersects. The
 // source is prefiltered by the mip chain and decoded in linear light.
 if(captureGain>0.&&finishRough<.72){
   vec3 reflected=interiorLight(localPos,R,captureEye,vec3(-3.87,0.,-2.95),
     vec3(3.87,3.16,2.98),1.64+alpha*10.+finishMetal*1.17);
   vec3 sceneReturn=reflected*(1.14+reflected*reflected*1.27)*captureGain;
   float gloss=1.-smoothstep(.42,.72,finishRough);
   spec=mix(spec,sceneReturn,gloss);
   if(finishMetal>.5)spec+=skyRadiance*.068;
 }
`

// The same live volume supports custom placements. The broad sky field
// is already integrated in the transport atlas. For the shorter indoor
// paths, combine the near and medium cones, then sample the projected
// room capture once for the glossy lobe.
export const cafeInterior=`
 vec3 N=normal*mat3(viewMatrix);
 vec2 floorUV=localPos.xz/roomSpan+.5;
 float depth=localPos.z+3.;
 vec3 roomUV=(localPos-fieldOrigin)*fieldScale;
 vec3 offsetN=(nonPerturbedNormal*mat3(viewMatrix))*fieldScale;
 float corner=textureLod(solids,roomUV+.145*offsetN,1.).r;
 float broad=textureLod(solids,roomUV+.397*offsetN,2.).r;
 float ao=1./(1.+2.6*corner+2.35*broad);
 float outsideWall=smoothstep(2.94,3.06,localPos.z)*max(0.,N.z);
 #ifdef MOVEABLE
   if(kind==1.&&abs(localPos.y-.789)<.004&&N.y>.72){
     ao*=1.-texture2D(desktopShade,roomUV.xz).r;
   }
 #endif
 #ifdef MOVEABLE
   float layer=clamp((localPos.y-.27)*.8,0.,1.999);
   vec3 coeff=mix(probe(6.+floor(layer),floorUV),probe(7.+floor(layer),floorUV),fract(layer));
   coeff*=coeff;
   coeff.r*=clamp(1.-N.z+.48*N.y,.16,1.9);
 #else
   vec3 coeff=texture2D(transferAtlas,uvShell).rgb;
   coeff*=coeff;
 #endif
 vec3 irr=roomFill*coeff.b*(.85+.22*N.y)+skyReturn*coeff.g+skyRadiance*coeff.r;
 irr*=ao;
 irr+=skyRadiance*vec3(.079,.058,.043)*smoothstep(0.,2.2,depth)*(.86-.46*N.y)*(1.-smoothstep(.25,3.25,localPos.y));
`

// The front, sides and underside of each bent-metal cell are distinct
// surfaces. Integrate their smooth responses at the vertices. Only the
// narrow aperture sample and the depth fog vary within a cell.
export function gridLight(material,u){
 material.customProgramCacheKey=()=> 'cafe-grid'
 material.onBeforeCompile=s=>{
   s.uniforms.skyRadiance=u.skyRadiance
   s.uniforms.lampBounce=u.lampBounce
   s.vertexShader='uniform vec3 skyRadiance; uniform sampler2D lampBounce;\n'+
     s.vertexShader.replace('#include <color_vertex>',`
       #include <color_vertex>
       vec3 local=(instanceMatrix*vec4(position,1.)).xyz;
       vec3 n=normalize(mat3(instanceMatrix)*normal);
       float facing=.55-.47*n.y-.15*n.z+.09*n.x;
       float reveal=smoothstep(3.156,3.21,local.y);
       vec3 light=vec3(.39,.375,.36)+skyRadiance*(.26-.029*local.z);
       vec3 lamps=texture2D(lampBounce,local.xz/vec2(8.,6.)+.5).rgb;
       vColor.rgb*=(light+lamps*.68)*facing*(1.-reveal*.81);
     `)
 }
}
