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
    varying vec3 p,n;
    void main(){
      p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      n=mat3(modelMatrix)*instanceMatrix[2].xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 p,n;
    ${skyGLSL}
    uniform samplerCube probe;
    uniform vec3 center,halfSize;
    uniform float light,weight;
    void main(){
      vec3 eye=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-p);
      float cosine=dot(eye,n);
      vec3 ray=reflect(-eye,n);
      // The pane is inside its proxy. Intersect the outgoing reflected
      // ray with the nearest box face and sample relative to the probe.
      vec3 h=p-center;
      vec3 t=(halfSize-h*sign(ray))/max(abs(ray),vec3(.00001));
      vec3 local=h+ray*min(t.x,min(t.y,t.z));
      vec4 capture=textureCube(probe,local);
      vec3 sky=skyRadiance(ray);
      float gain=light*(1.-cloud*.42);
      float c=1.-clamp(abs(cosine),0.,1.);
      float grazing=c*c*c*c*c;
      vec3 col=mix(vec3(.045,.087,.105)*gain,sky,smoothstep(-.28,.19,ray.y));
      float exterior=step(0.,cosine*${site?'1.':'-1.'});
      col=mix(col,capture.rgb*gain,weight*capture.a*exterior);
      float opacity=mix(.026+.17*grazing,.138+.58*grazing,exterior);
      gl_FragColor=vec4(col,opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 mat.addEventListener('dispose',()=>map.dispose())
 return mat
}
