import * as T from 'three'

// Screen-space contact shading and lens response for perspective views.
// Work in linear light. Read the depth of the visible surface, not the HUD.
export function makeLens(renderer,interior=false){
 const target=new T.WebGLRenderTarget(1,1,{
   depthTexture:new T.DepthTexture(1,1),samples:interior?0:2,
   type:!interior&&renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 })
 const uniforms={colorMap:{value:target.texture},depthMap:{value:target.depthTexture},
   sunUV:{value:new T.Vector2()},sunPower:{value:0},pixel:{value:new T.Vector2()},clip:{value:new T.Vector2()},indoor:{value:0}}
 const pass=new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
    varying vec2 coord;
    uniform sampler2D colorMap,depthMap;
    uniform vec2 pixel,clip;
    uniform float indoor,sunPower;
    uniform vec2 sunUV;
    float distanceAt(vec2 uv){
      float z=texture2D(depthMap,uv).x;
      return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
    }
    void main(){
      vec3 base=texture2D(colorMap,coord).rgb;
      float d=distanceAt(coord);
      vec2 ray=vec2(.707,.707);
      float shade=0.;
      vec3 glow=vec3(0.);
      float radius=clamp(.055/(d*pixel.y),2.,24.);
      // Paired samples cancel the depth slope on flat walls.
      for(int i=0;i<6;i++){
        float f=(float(i)+1.)/6.;
        vec2 delta=pixel*ray*f*radius;
        float a=d-distanceAt(coord+delta), b=d-distanceAt(coord-delta);
        float edge=max(a,b);
        float local=1.-smoothstep(.14,.55,edge);
        shade+=smoothstep(.002,.055,max(a+b,0.))*local;
        vec2 stepUV=ray*f*f*.036*vec2(pixel.x/pixel.y,1.);
        vec3 light=texture2D(colorMap,coord+stepUV).rgb+texture2D(colorMap,coord-stepUV).rgb;
        glow+=max(light-vec3(1.38),vec3(0.))*(1.-f*.72);
        ray=mat2(-.737,.676,-.676,-.737)*ray;
      }
      if(indoor>.5){
        // Smooth high-contrast one-pixel edges after the single-sample pass.
        vec3 sideA=texture2D(colorMap,coord+pixel*vec2(.55,.0)).rgb;
        vec3 sideB=texture2D(colorMap,coord-pixel*vec2(.55,.0)).rgb;
        vec3 sideC=texture2D(colorMap,coord+pixel*vec2(.0,.55)).rgb;
        vec3 sideD=texture2D(colorMap,coord-pixel*vec2(.0,.55)).rgb;
        vec3 diff=abs(sideA-sideB)+abs(sideC-sideD);
        base=mix(base,(sideA+sideB+sideC+sideD)*.25,.67*smoothstep(.04,.31,max(diff.r,max(diff.g,diff.b))));
      }
      base*=1.-shade*.092;
      // Integrate light through gaps in the canopy along the projected sun ray.
      if(sunPower>.001){
        vec2 line=sunUV-coord;
        float halo=exp(-dot(line,line)*5.5);
        float scatter=0.;
        float jitter=fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984)));
        for(int i=0;i<12;i++){
          vec2 uv=coord+line*((float(i)+jitter)*.08333);
          scatter+=smoothstep(80.,160.,distanceAt(uv));
        }
        base+=vec3(1.,.62,.29)*sunPower*halo*scatter*.028;
      }
      base+=min(glow*.027,vec3(.29));
      vec2 v=coord-.5;
      base*=1.08-.72*dot(v,v);
      // Soft shoulder retains gradients in luminous shades and sunlit surfaces.
      base=max(vec3(0.),base*mix(1.13,1.22,indoor)-.003);
      vec3 excess=max(base-.57,0.);
      base=min(base,.57)+excess/(1.+excess*2.35);
      gl_FragColor=vec4(base,1.);
      #include <colorspace_fragment>
    }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass)
 quad.frustumCulled=false
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 return {
   draw(scene,camera,inside=false,power=0,background){
     camera.updateMatrixWorld()
     const sun=new T.Vector3(-37,34,-74).transformDirection(camera.matrixWorldInverse)
     const forward=-sun.z
     sun.applyMatrix4(camera.projectionMatrix)
     uniforms.sunUV.value.set(.5+.5*sun.x,.5+.5*sun.y)
     uniforms.sunPower.value=power*T.MathUtils.smoothstep(forward,.75,.93)
     const {width:w,height:h}=renderer.domElement
     target.setSize(w,h)
     uniforms.pixel.value.set(1/w,1/h)
     uniforms.clip.value.set(camera.near,camera.far)
     uniforms.indoor.value=+inside
     renderer.setRenderTarget(target)
     try{renderer.render(scene,camera);background?.(target)}finally{renderer.setRenderTarget(null)}
     renderer.render(quad,screen)
   },
   dispose(){target.dispose();quad.geometry.dispose();pass.dispose()}
 }
}
