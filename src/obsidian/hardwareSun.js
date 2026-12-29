import * as T from 'three'

// WebGL2 can compare and interpolate four depths in one sample. The
// separable PCFSoft weights on each axis are [1-f, 1, 1, f] / 3.
// Factor them into two bilinear pairs without changing texel coverage.
const filter=`
 uniform highp sampler2DShadow directDepth;
 float softSun(highp sampler2DShadow depth,vec2 size,float intensity,float bias,float radius,vec4 coord){
   vec3 p=coord.xyz/coord.w;
   p.z+=bias;
   if(p.z>1.||any(greaterThan(abs(p.xy-.5),vec2(.5))))return 1.;
   vec2 f=fract(p.xy*size+.5);
   vec2 a=2.-f,b=1.+f;
   vec2 lo=p.xy+((f-1.)/a-f)/size;
   vec2 hi=p.xy+(1.+f/b-f)/size;
   float x=texture(depth,vec3(lo,p.z))*a.x+texture(depth,vec3(hi.x,lo.y,p.z))*b.x;
   float y=texture(depth,vec3(lo.x,hi.y,p.z))*a.x+texture(depth,vec3(hi,p.z))*b.x;
   return mix(1.,(x*a.y+y*b.y)/9.,intensity);
 }
`
export function attachDepth(shadow,depthOnly=false){
 if(shadow.map)return
 const {x,y}=shadow.mapSize
 const depthTexture=new T.DepthTexture(x,y,T.UnsignedIntType)
 depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
 depthTexture.compareFunction=T.LessEqualCompare
 // Indoor receivers compare the depth attachment directly. WebGL still
 // needs a colour attachment in this render path, but its RGB is unused.
 // District materials may read packed depth and keep the original format.
 shadow.map=new T.WebGLRenderTarget(x,y,{depthTexture,format:depthOnly?T.RedFormat:T.RGBAFormat,
   minFilter:T.NearestFilter,magFilter:T.NearestFilter})
}
const registered=new WeakSet()
export function hardwareSun(group,sun){
 const directDepth={get value(){return sun.shadow.map.depthTexture}}
 group.traverse(o=>{
   const m=o.material
   if(!m?.isMeshStandardMaterial||!o.receiveShadow||registered.has(m))return
   registered.add(m)
   const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'-linear-pcf'
   m.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     const src=s.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
     if(!src.includes('getShadow( directionalShadowMap[ i ]'))return
     s.uniforms.directDepth=directDepth
     s.fragmentShader=filter+src
       .replace('getShadow( directionalShadowMap[ i ]','softSun( directDepth')
       .replace('uniform sampler2D arrivalDepth','uniform highp sampler2DShadow arrivalDepth')
       .replace('getShadow(arrivalDepth','softSun(arrivalDepth')
   }
 })
}

export function primeShadow(renderer,scene){
 const old=renderer.getRenderTarget()
 // A reflected draw can be the first consumer of directDepth.
 // Populate it before any material samples the comparison texture.
 // The light sees all casters, the scratch camera sees no district.
 const away=new T.PerspectiveCamera(30,1,.1,1)
 away.position.set(0,300,0)
 const scratch=new T.WebGLRenderTarget(1,1)
 try{
   renderer.setRenderTarget(scratch)
   renderer.shadowMap.needsUpdate=true
   renderer.render(scene,away)
 }finally{
   renderer.setRenderTarget(old)
   scratch.dispose()
 }
}
