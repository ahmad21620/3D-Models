import * as T from 'three'
import {skyGLSL} from './atmosphere'

// Local daylight probes contain surrounding geometry only. The transparent
// sky region falls through to the live horizon, including cloud and night.
// The glass never samples a photograph of the room behind it.
export function siteGlass(env,site,x,z){
 const origin=new T.Vector3(x,site?2.16:3.72,z)
 const box=site?new T.Vector3(19,12,17):new T.Vector3(26,16,24)
 const ready={value:0}
 const map=typeof document==='undefined'?new T.CubeTexture():new T.CubeTextureLoader().load(Array.from({length:6},(_,j)=>'/finishes/reflections/'+site+'-'+j+'.webp'),()=>{
   ready.value=1
   window.dispatchEvent(new Event('vesper:finish-ready'))
 })
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 const mat=new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
   uniforms:{...env,vista:env.horizon,light:env.dayGain||{value:1},
     center:{value:origin},halfSize:{value:box},probe:{value:map},weight:ready},
   vertexShader:`
    varying vec3 p,n,panel;
    ${site?'':'attribute float divisions;'}
    void main(){
      panel=vec3(uv*vec2(${site?'1.':'divisions'},1.),
                 fract(dot(instanceMatrix[3].xyz,vec3(.317,.73,.291))));
      p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      n=normalize(mat3(modelMatrix)*instanceMatrix[2].xyz);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 p,n,panel;
    ${skyGLSL}
    uniform samplerCube probe;
    uniform vec3 center,halfSize;
    uniform float light,weight;
    void main(){
      vec3 eye=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-p);
      float cosine=dot(eye,n);
      // Sealed panes bow slightly between mullions. Derive a continuous
      // slope in each bay and use the flat normal for transmission.
      vec2 at=vec2(fract(panel.x),panel.y);
      float unit=fract(panel.z+floor(panel.x)*.381966);
      vec2 slope=(at-.5)*(.008+.015*unit);
      vec3 bent=normalize(n+vec3(n.z*slope.x,slope.y,-n.x*slope.x));
      vec3 ray=reflect(-eye,bent);
      // The pane is inside its proxy. Intersect the outgoing reflected
      // ray with the nearest box face and sample relative to the probe.
      vec3 h=p-center;
      vec3 t=(halfSize-h*sign(ray))/max(abs(ray),vec3(.00001));
      vec3 local=h+ray*min(t.x,min(t.y,t.z));
      vec4 capture=textureCube(probe,local);
      // The outside of a sealed unit returns light from multiple interfaces.
      float gain=light*(1.-cloud*.42);
      float c=1.-clamp(abs(cosine),0.,1.);
      float grazing=c*c*c*c*c;
      float exterior=step(0.,cosine*${site?'1.':'-1.'});
      float cover=weight*capture.a*exterior;
      vec3 col=capture.rgb*gain;
      {
        vec3 horizon=mix(vec3(.045,.087,.105)*gain,skyRadiance(ray),smoothstep(-.28,.19,ray.y));
        col=mix(horizon,col,cover);
      }
      float angle=.042+.958*grazing;
      float pair=2.*angle/(1.+angle);
      // The low-iron coating is neutral in transmission. Cool only
      // the reflected field and keep the actual interior in view.
      float reveal=smoothstep(.86,1.,at.y);
      col*=mix(vec3(1.),vec3(.736,.895,1.01),exterior)*(1.-.28*reveal);
      float coated=.294+.113*unit+.065*reveal;
      float opacity=mix(.018+.21*angle,coated+(.94-coated)*pair,exterior);
      ${site?'':`
      // Daylight roller screens in the upper offices. Follow actual bay
      // divisions; do not occlude the ground-floor entrances or outlook.
      float blur=max(.004,fwidth(panel.y));
      if(exterior>.5&&p.y>3.){
        float group=fract(panel.z*4.73+floor(panel.x*.5)*.618);
        float descent=.08+.59*smoothstep(.49,.97,group)+.074*unit;
        float seam=min(at.x,1.-at.x);
        float edge=at.y-1.+descent;
        float cloth=smoothstep(-blur,blur,edge)*smoothstep(.0,.049,seam);
        float rail=1.-smoothstep(.005,.005+blur,abs(edge));
        vec3 fabric=mix(vec3(.145,.147,.13),vec3(.34,.32,.282),unit)*gain;
        fabric*=.96-.34*rail-.6*reveal;
        float total=opacity+(1.-opacity)*cloth*.94;
        col=mix(fabric,col,opacity/total);
        opacity=total;
      }
      `}
      gl_FragColor=vec4(col,opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 mat.addEventListener('dispose',()=>map.dispose())
 return mat
}
