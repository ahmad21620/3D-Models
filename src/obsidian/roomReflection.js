import * as T from 'three'

// A static capture of the named layout. Use the same optical centre across
// opposite sides of the glass, with a different wall hit for each ray.
// All transmission is still drawn directly from the live world.
export function plate(name,material){
 if(typeof document==='undefined')return {value:null}
 const map=new T.TextureLoader().load('/finishes/reflections/'+name+'.webp',()=>{
   window.dispatchEvent(new Event('vesper:finish-ready'))
 })
 map.wrapS=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace
 material.addEventListener('dispose',()=>map.dispose())
 return {value:map}
}
export const roomRay=`
 uniform sampler2D captureRoom;
 // Normal-incidence reflectance for soda-lime glass (IOR 1.51).
 float dielectricReturn(float NoV){
   float a=1.-clamp(abs(NoV),0.,1.);
   float a2=a*a;
   return .0413+.9587*a2*a2*a;
 }
 vec3 interiorLight(vec3 p,vec3 r,vec3 origin,vec3 low,vec3 high,float lod){
   vec3 gap=mix(p-low,high-p,step(vec3(0.),r));
   vec3 hit=max(gap,vec3(.01))/max(abs(r),vec3(.0001));
   vec3 q=p-origin+r*min(min(hit.x,hit.y),hit.z);
   vec2 uv=vec2(atan(q.x,-q.z)*.15915494,asin(clamp(normalize(q).y,-1.,1.))*.31830989)+.5;
   return textureLod(captureRoom,uv,lod).rgb;
 }
`

// A filtered return on polished stone. Limit it to the capture bounds,
// and keep the eye-dependent correction out of structural depth passes.
export function stoneReturn(mesh,name,time){
 const mat=mesh.material
 const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 const capture=plate(name,mat)
 const isEntry=name==='arrival'
 mat.customProgramCacheKey=()=>key+'-polished-'+name
 mat.onBeforeCompile=function(s,r){
   prior.call(this,s,r)
   s.uniforms.captureRoom=capture
   s.uniforms.sheenGain={get value(){return mat.userData.baking?0:[.82,1,.86,.54][time]}}
   s.fragmentShader=roomRay+'uniform float sheenGain;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     if(kind==6.){
       vec3 pt=cameraPosition-vViewPosition*mat3(viewMatrix);
       vec3 diagN=normal*mat3(viewMatrix);
       if(diagN.y>.91&&pt.y<.09){
         vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
         float fres=dielectricReturn(dot(normal,normalize(vViewPosition)));
         vec3 anchor=${isEntry?'vec3(33.,1.62,22.6)':'vec3(25.,1.62,13.)'};
         vec3 side=${isEntry?'vec3(9.,1.62,4.6)':'vec3(9.3,1.62,4.4)'};
         vec2 edge=side.xz-abs(pt.xz-anchor.xz);
         float w=smoothstep(.02,1.25,min(edge.x,edge.y))*sheenGain;
         if(w>0.){
           float rough=finishRough*finishRough;
           vec3 light=interiorLight(pt,ray,anchor,anchor-side,anchor+side,1.11+rough*7.7);
           float weight=w*fres*(1.-rough)*.74;
           outgoingLight=mix(outgoingLight,light*(1.36+light*.69),weight);
         }
       }
     }
     #include <opaque_fragment>`)
 }
}
