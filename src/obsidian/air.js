import * as T from 'three'
import {scale} from './site'

// Linear display RGB after the neutral shoulder, before the sRGB transfer.
// Keep the neutral axis near mid grey and preserve the black and white points.
const grade=`
 #include <tonemapping_fragment>
 #ifdef TONE_MAPPING
   vec3 rgbGrade=gl_FragColor.rgb;
   float keyGrade=dot(rgbGrade,vec3(.2126,.7152,.0722));
   vec3 biasGrade=mix(vec3(-.052,-.014,.063),vec3(.039,.011,-.051),min(1.,keyGrade*1.52));
   // Gentle toe for graphite, and cooler skylight in indirect shadows.
   vec3 grainCurve=rgbGrade*(1.-rgbGrade);
   vec3 response=rgbGrade+grainCurve*(biasGrade*.77+.296*(rgbGrade-.34));
   gl_FragColor.rgb=.002+.997*mix(response,vec3(keyGrade),.098);
 #endif
`

// Integrate an exponential density along the visible ray. The symmetric
// limit avoids division at the horizon. Distances are in site coordinates.
const heightFog=`
 #ifdef USE_FOG
   if(vFogDepth>fogNear*.33){
     float fall=clamp(-dot(viewMatrix[1].xyz,vViewPosition),-45.,45.)*.18;
     float density=exp2(-.18*max(-1.,cameraPosition.y));
     float integral=abs(fall)<.015?1.-.34657*fall:(1.-exp2(-fall))/(.693147*fall);
     float pathFog=max(0.,length(vViewPosition)-fogNear);
     float haze=smoothstep(fogNear,fogFar,vFogDepth);
     haze+=(1.-haze)*(1.-exp2(-pathFog*min(1.2,density*integral)*mistDensity));
     // Mie scattering near the light is strongly directional. Keep the
     // forward term independent of surface normals and local bounce.
     float mu=max(0.,dot(normalize(-vViewPosition),mat3(viewMatrix)*airSource));
     float lobe=1./max(.045,1.055-mu);
     vec3 shaft=airTint*lobe*min(.13,pathFog*.0037)*min(1.2,density*integral);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze)+shaft;
   }
 #endif
`

// Chain the existing finish, transport and PCF hooks. Only opaque colour
// draws need the grade. Three disables TONE_MAPPING in linear mirror targets.
const treated=new WeakSet()
export function optics(root,h){
 root.traverse(o=>{
   const m=o.material
   if(!m||treated.has(m)||!m.colorWrite||m.transparent||!m.toneMapped)return
   // Canopy shaders resolve colour in their own optical-depth basis.
   if(o.userData.vegetation)return
   if(!m.isMeshStandardMaterial&&!m.isShaderMaterial)return
   treated.add(m)
   const fog=!!h&&m.isMeshStandardMaterial&&m.fog
   const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+(fog?'-site-air':'-walk-grade')
   m.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     if(fog){
       s.uniforms.mistDensity={value:1.04/(scale*h.far)}
       s.uniforms.airSource={value:h.dir}
       s.uniforms.airTint={value:h.sunlight.clone().multiplyScalar(h.direct*(h.dir.y<.4?.034:.02))}
       s.fragmentShader='uniform vec3 airTint,airSource; uniform float mistDensity;\n'+s.fragmentShader.replace('#include <fog_fragment>',heightFog)
     }
     s.fragmentShader=s.fragmentShader.replace('#include <tonemapping_fragment>',grade)
   }
 })
}

// Integrate a quadratic density over a chord through an ellipsoid.
// The lake volumes sit outside the pedestrian boundary. Front faces are
// depth tested against the actual shore, piles, foliage and building.
function lakeMist(scene,env){
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{time:env.time,grain:env.grain,lightLevel:env.lightLevel,
     hazeColor:env.hazeColor,cloud:env.cloud},
   vertexShader:`
    varying vec3 entry,localRay,site;
    void main(){
      entry=position;
      site=(modelMatrix*vec4(position,1.)).xyz;
      localRay=(site-cameraPosition)/vec3(modelMatrix[0].x,modelMatrix[1].y,modelMatrix[2].z);
      gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
    }`,
   fragmentShader:`
    varying vec3 entry,localRay,site;
    uniform sampler2D grain;
    uniform float time,lightLevel,cloud;
    uniform vec3 hazeColor;
    void main(){
      vec3 d=normalize(localRay);
      float chord=max(0.,-dot(d,normalize(entry)));
      vec2 uv=site.xz*vec2(.032,.068)+vec2(-.003,.001)*time;
      float w=texture2D(grain,uv).g;
      float path=length(site-cameraPosition)/max(.0001,length(localRay));
      float a=chord*chord*chord*min(3.,path)*(.035+.088*w)*(.7+cloud*.43);
      gl_FragColor=vec4(hazeColor*(.68+.21*lightLevel),a);
      #include <colorspace_fragment>
    }`
 })
 const shape=new T.SphereGeometry(1,24,12)
 for(const [x,z,w,d,y] of [[-42,35.8,9.3,1.9,.81],[-25,34.8,8.7,2.4,1.04],[-52,13,1.8,15,.93]]){
   const bank=new T.Mesh(shape,material)
   bank.name='Inlet mist'
   bank.position.set(x,-.56,z)
   bank.scale.set(w,y,d)
   bank.userData.skipMirror=true
   scene.add(bank)
 }
}

// Sparse sunlit motes around the planted areas. No CPU particle updates,
// additional texture uploads, transparent sorting or unbounded simulation.
function motes(scene,env,trees){
 const stars=[],phases=[]
 let seed=12971
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 for(const [x,z] of trees){
   for(let j=0;j<7;j++){
     const a=rnd()*Math.PI*2,r=.28+rnd()*.98
     stars.push(x+r*Math.sin(a),.73+1.69*rnd(),z+r*Math.cos(a))
     phases.push(rnd()*6.283)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(stars,3))
 g.setAttribute('phase',new T.Float32BufferAttribute(phases,1))
 const m=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{time:env.time,beamStrength:env.beamStrength,sunDir:env.sunDir},
   vertexShader:`
    attribute float phase;
    uniform float time,beamStrength;
    uniform vec3 sunDir;
    varying float power;
    void main(){
      float t=time*.43+phase;
      vec3 p=position+vec3(.23*sin(t),.17*sin(t*1.41),.14*cos(t*.81));
      vec3 sight=p-cameraPosition;
      float dist=length(sight);
      float glow=max(.0,dot(sunDir,sight/max(.001,dist)));
      power=beamStrength*(.13+.38*glow*glow)*smoothstep(.1,.8,dist)*(1.-smoothstep(3.,8.,dist));
      gl_PointSize=clamp(5./max(.7,dist),1.25,4.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying float power;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      gl_FragColor=vec4(1.,.86,.52,power*max(0.,1.-dot(p,p)));
    }`
 })
 const points=new T.Points(g,m)
 points.userData.skipMirror=true
 points.name='Garden motes'
 scene.add(points)
}

export function air(scene,env,trees){
 lakeMist(scene,env)
 if(env.preset.direct>1&&!env.cloud.value)motes(scene,env,trees)
 optics(scene,env.preset)
}

// Use the actual powered diffuser centres. Draw a compact, depth-tested
// halo on their emitting side, after opaque rendering. One draw per floor.
export function diffuserGlow(floor){
 const positions=[],tints=[],radii=[]
 for(const {group} of floor.userData.rooms){
   const point=new T.Vector3(),matrix=new T.Matrix4(),tint=new T.Color()
   group.updateMatrixWorld(true)
   group.traverse(o=>{
     if(!o.isInstancedMesh||(!o.userData.opal&&o.geometry.type!=='SphereGeometry')||!o.material.isMeshBasicMaterial||!o.instanceColor)return
     for(let i=0;i<o.count;i++){
       o.getMatrixAt(i,matrix)
       point.setFromMatrixPosition(matrix).applyMatrix4(o.matrixWorld)
       const r=matrix.elements[0]*.5
       if(r<.1||point.y>3.18)continue
       positions.push(...point.toArray())
       o.getColorAt(i,tint)
       tints.push(...tint.toArray())
       radii.push(r)
     }
   })
 }
 if(!radii.length)return
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('haloTint',new T.Float32BufferAttribute(tints,3))
 g.setAttribute('radius',new T.Float32BufferAttribute(radii,1))
 const m=new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   uniforms:{focal:{value:1}},
   vertexShader:`
    uniform float focal;
    attribute float radius;
    attribute vec3 haloTint;
    varying vec4 tint;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      float distanceToLamp=-v.z;
      v.z+=radius*.89;
      gl_Position=projectionMatrix*v;
      float d=radius*focal/max(.1,distanceToLamp);
      gl_PointSize=clamp(5.2*d,1.,200.);
      tint=vec4(haloTint,.21*smoothstep(.35,2.4,d)*(1.-smoothstep(42.,95.,d)));
    }`,
   fragmentShader:`
    varying vec4 tint;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=dot(p,p);
      gl_FragColor=vec4(tint.rgb,tint.a*max(0.,1.-r)/(1.+5.*r));
    }`
 })
 const halo=new T.Points(g,m)
 halo.name='Diffuser halos'
 halo.onBeforeRender=(renderer,scene,camera)=>{
   m.uniforms.focal.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]
 }
 floor.add(halo)
}
