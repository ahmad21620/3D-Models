import {ShaderChunk} from 'three'
import {rise} from './plans'
import {ramp,roofHeight} from './access'
import {hours} from './solar'

// Analytical fields around the tread lights, landing recesses and lift banks.
// Measured in building coordinates so the falloff follows the camera across floors.
const litFaces=ShaderChunk.lights_fragment_begin.replace(
 'directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap',
 'directLight.visible && receiveShadow && dot(geometryNormal,directLight.direction)>0. ) ? getShadow( directionalShadowMap')
// The concourse has one hemisphere and one directional light. Evaluate
// just those two lobes in Walk. Keep the hardware-filtered shadow map
// on sun-facing surfaces and the existing per-tread lighting below.
const hallResponse=`
 vec3 eyeDir=normalize(vViewPosition);
 float up=dot(normal,viewMatrix[1].xyz);
 vec3 ambient=vec3(.39,.357,.33);
 #if NUM_HEMI_LIGHTS > 0
   HemisphereLight H=hemisphereLights[0];
   ambient=mix(H.groundColor,H.skyColor,.5+.5*up)*RECIPROCAL_PI;
 #endif
 vec3 irradiance=ambient;
 vec3 glint=vec3(0.);
 #if NUM_DIR_LIGHTS > 0
   vec3 L=directionalLights[0].direction;
   float nDotL=dot(normal,L);
   if(nDotL>0.){
     float vis=1.;
     #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
       const int i=0;
       DirectionalLightShadow shadow=directionalLightShadows[0];
       if(receiveShadow)vis=getShadow( directionalShadowMap[ i ], shadow.shadowMapSize, shadow.shadowIntensity, shadow.shadowBias, shadow.shadowRadius, vDirectionalShadowCoord[0] );
     #endif
     vec3 sun=directionalLights[0].color*(nDotL*vis*RECIPROCAL_PI);
     irradiance+=sun;
     float a=finishRough*finishRough;
     float spread=max(.009,a*a);
     float nDotH=max(0.,dot(normal,normalize(L+eyeDir)));
     float denom=1.+(spread-1.)*nDotH*nDotH;
     glint=sun*(spread*.25/(denom*denom));
   }
 #endif
 float noV=clamp(dot(normal,eyeDir),0.,1.);
 float g=1.-noV;
 vec3 reflectance=mix(vec3(.04),diffuseColor.rgb,finishMetal);
 reflectance=mix(reflectance,vec3(1.),g*g*g*g*g*(1.-finishRough));
 vec3 outgoingLight=diffuseColor.rgb*irradiance*(1.-finishMetal)+reflectance*(glint+ambient*.34);
 #include <opaque_fragment>
`
function singleSun(s){
 const start=s.fragmentShader.indexOf('#include <lights_physical_fragment>')
 const end=s.fragmentShader.indexOf('#include <opaque_fragment>',start)
 if(start<0||end<0)throw Error('Concourse light path changed')
 s.fragmentShader=s.fragmentShader.slice(0,start)+hallResponse+s.fragmentShader.slice(end+'#include <opaque_fragment>'.length)
}
export function outdoorSun(root,skip){
 root.traverse(m=>{
   const mat=m.material
   if(m.parent===skip||!mat?.isMeshStandardMaterial)return
   const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+'-terrace-sun'
   mat.onBeforeCompile=function(s,r){prior.call(this,s,r);singleSun(s)}
 })
}
export function indirectHall(root,level,time,walk=false){
 root.traverse(mesh=>{
   const m=mesh.material
   if(!m?.isMeshStandardMaterial)return
   const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+(walk?'-walk-hall':'-concourse')+(level===1?'-entry':level===0?'-parking':'')
   m.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     if(walk)singleSun(s)
     s.uniforms.shaftRise={value:[rise[level]-rise[level-1]||3.6,rise[level+1]-rise[level]||roofHeight]}
     s.uniforms.hallDay={value:hours[time].level/hours[1].level}
     s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       #ifdef USE_INSTANCING
         site=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
       #else
         site=(modelMatrix*vec4(transformed,1.)).xyz;
       #endif`)
     s.fragmentShader='varying vec3 site; uniform vec2 shaftRise; uniform float hallDay;\n'+s.fragmentShader.replace('#include <lights_fragment_begin>',litFaces).replace('#include <opaque_fragment>',`
       float x=site.x-(site.x<24.55?9.7:39.4);
       float z=site.z;
       float a=abs(x);
       float wall=abs(a-2.27);
       vec3 warm=vec3(1.,.61,.3);
       vec3 tint=vec3(.16,.108,.073);
       if(a<2.32&&z>8.1&&z<18.02){
         float floorH=site.y<0.?shaftRise.x:shaftRise.y;
         float tread=clamp(13.*(17.9-z)/6.7,.5,12.5);
         float stepN=3.*floor((tread+1.)/3.)+.5;
         float h=floorH*(x<0.?stepN/26.:1.-stepN/26.)-(site.y<0.?floorH:0.);
         vec3 delta=vec3(wall,site.y-h-.385,z-17.9+stepN*6.7/13.);
         tint+=warm*(.34*exp(-wall*.81)+.62/(.22+dot(delta,delta)*6.));
         tint+=warm*.44*exp(-abs(z-8.28)*1.8);
       }else{
         float edge=abs(abs(z-13.)-1.95);
         float pool=exp(-abs(a-2.63)*1.36-max(0.,edge-1.)*2.);
         tint+=warm*(.58*pool+.39*exp(-abs(z-18.1)-a*.35));
         float windowDist=max(0.,min(min(z,site.x),47.-site.x*.471-z));
         tint+=vec3(.28,.44,.69)*hallDay*exp(-windowDist*.31);
         float lintel=exp(-abs(site.y-3.1)*2.1);
         tint+=warm*.26*lintel;
         ${level===1?`vec2 pier=vec2(site.x-41.8,abs(z-22.6)-1.77);
         tint+=vec3(.86,.64,.41)*exp(-dot(pier,pier)*.57);
         float lift=abs(abs(z-13.)-1.95);
         tint+=vec3(.66,.53,.38)*exp(-abs(a-2.72)*2.1-.79*lift*lift);
         tint+=vec3(.24,.27,.29)*exp(-abs(z-15.35)*.48);`:``}
       }
       ${level===0?`
       // Soft pools under the suspended work lights and daylight at the ramp.
       if(a>2.32 || z<8.1 || z>18.02){
         float lane=min(abs(z-18.86),abs(z-7.05));
         float spot=length(vec2(mod(site.x+.1,3.17)-1.585,lane));
         float drive=length(vec2(max(${ramp.foot}-site.x,0.),z-${ramp.z}));
         tint=vec3(.195,.215,.226)+vec3(.34,.38,.4)*exp(-spot*.82);
         tint+=vec3(.43,.5,.56)*hallDay*exp(-drive*.38);
         tint+=vec3(.38,.25,.12)*exp(-abs(z-18.1)-a*.27);
       }`:``}
       float seam=exp(-abs(site.y-.02)*8.)*(1.-abs(dot(normal,viewMatrix[1].xyz)));
       outgoingLight=outgoingLight*.56+diffuseColor.rgb*tint*.87;
       outgoingLight*=1.-.32*seam;
       #include <opaque_fragment>`)
   }
 })
}
