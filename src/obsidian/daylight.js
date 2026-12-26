import * as T from 'three'
import {glazing,rearPlane} from './enclosure'
import {solar} from './solar'
import {bounce,sources} from './bounce'
import {start,index,width,height,pitch,pad,chart} from './transport'

let pending
const field={value:new T.DataTexture(new Uint8Array([75,91,225,255]),1,1)}
field.value.needsUpdate=true
export function prepareTransport(){
 return pending??=new Promise(resolve=>{
   const map=new T.TextureLoader().load('/finishes/transport.png',()=>{
     if(map.image.width!==width||map.image.height!==height){map.dispose();resolve(false);return}
     field.value.dispose()
     field.value=map
     window.dispatchEvent(new Event('vesper:finish-ready'))
     resolve(true)
   },undefined,()=>resolve(false))
   map.generateMipmaps=false
   map.minFilter=map.magFilter=T.LinearFilter
   map.flipY=false
 })
}

const common=`
 uniform mat2 roomTurn;
 uniform vec2 roomOrigin,roomSpan,opening,chartOrigin;
 varying vec3 localPos;
 varying vec2 uvShell;
 vec2 zoneUV(float face,vec2 p){
   vec2 offset=vec2(mod(face,4.),floor(face*.25))*${pitch}.;
   return (chartOrigin+offset+${pad}.+clamp(p,0.,1.)*${chart}.)/vec2(${width}.,${height}.);
 }
`
const vertex=`
 #include <project_vertex>
 #ifdef USE_INSTANCING
   vec3 worldP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #else
   vec3 worldP=(modelMatrix*vec4(transformed,1.)).xyz;
 #endif
 vec2 floorP=roomTurn*(worldP.xz-roomOrigin);
 localPos=vec3(floorP.x,worldP.y,floorP.y);
 #ifndef MOVEABLE
   vec3 n=inverseTransformDirection(transformedNormal,viewMatrix);
   n.xz=roomTurn*n.xz;
   vec3 an=abs(n);
   float rear=opening.x+opening.y*floorP.x;
   float u=floorP.x/roomSpan.x+.5;
   float v=(floorP.y-rear)/(.5*roomSpan.y-rear);
   float y=worldP.y/3.24;
   if(an.y>max(an.x,an.z))uvShell=zoneUV(n.y>0.?0.:1.,vec2(u,v));
   else if(an.x>an.z)uvShell=zoneUV(n.x>0.?2.:3.,vec2(v,y));
   else uvShell=zoneUV(n.z>0.?4.:5.,vec2(u,y));
 #endif
`
const frag=`
 uniform sampler2D transferAtlas,lampBounce;
 uniform vec3 localSun,throughGlass,skyRadiance,beamRadiance,roomFill,skyReturn;
 uniform vec2 bay;
 uniform vec4 cut;
 uniform float activeBeam;
 uniform vec4 bulbs[32],aim[32],tint[32];
 uniform int lampCount;
 vec3 probe(float f,vec2 uv){return texture2D(transferAtlas,zoneUV(f,uv)).rgb;}
 // The projection of a view segment onto the glazing along the sun
 // vector is affine. Intersect that segment with the clear opening.
 // A single integral replaces marching the air at screen resolution.
 float windowAir(vec3 p,float depth){
   vec3 eye=cameraPosition;
   eye.xz=roomTurn*(eye.xz-roomOrigin);
   float d=eye.z-opening.x-opening.y*eye.x;
   float inside=min(min(d,roomSpan.y*.5-eye.z),roomSpan.x*.5-abs(eye.x));
   if(inside<=0.||depth<0.||cut.w<=cut.z)return 0.;
   vec2 start=eye.xy+d*throughGlass.xy;
   vec2 span=p.xy+depth*throughGlass.xy-start;
   vec2 inv=1./(mix(vec2(-1.),vec2(1.),step(vec2(0.),span))*max(abs(span),vec2(.0001)));
   vec2 lo=(vec2(.134-roomSpan.x*.5,cut.z)-start)*inv;
   vec2 hi=(vec2(roomSpan.x*.5-.134,cut.w)-start)*inv;
   vec2 a=min(lo,hi),b=max(lo,hi);
   float path=max(0.,min(1.,min(b.x,b.y))-max(0.,max(a.x,a.y)));
   vec3 v=p-eye;
   float len=max(.01,length(v));
   float sun=max(0.,dot(localSun,v)/len);
   return smoothstep(.0,.37,inside)*path*min(6.,len)*(.0029+.0078*sun*sun);
 }
 vec3 specularZone(vec3 r,float rough){
   r.xz=roomTurn*r.xz;
   r/=dot(abs(r),vec3(1.));
   vec2 uv=.5+.5*(r.z<0.?(1.-abs(r.yx))*sign(r.xy):r.xy);
   float t=clamp(rough*2.85-.37,0.,1.999);
   float i=9.+floor(t);
   vec3 w=mix(probe(i,uv),probe(i+1.,uv),fract(t));
   w*=w;
   return w.r*skyRadiance*1.35+roomFill*(.57+w.b*.58+vec3(.31,.18,.09)*w.g);
 }
`
const lighting=`
 vec3 worldN=inverseTransformDirection(normal,viewMatrix);
 vec3 N=worldN;
 N.xz=roomTurn*N.xz;
 vec2 floorUV=localPos.xz/roomSpan+.5;
 float depth=localPos.z-opening.x-opening.y*localPos.x;
 #ifdef MOVEABLE
   float layer=clamp((localPos.y-.27)*.8,0.,1.999);
   float level=6.+floor(layer);
   vec3 coeff=mix(probe(level,floorUV),probe(level+1.,floorUV),fract(layer));
   coeff*=coeff;
   coeff.r*=clamp(1.-N.z+.48*N.y,.16,1.9);
 #else
   vec3 coeff=texture2D(transferAtlas,uvShell).rgb;
   coeff*=coeff;
 #endif
 vec3 irr=roomFill*coeff.b*(.85+.22*N.y)+skyRadiance*coeff.r+skyReturn*coeff.g;
 if(activeBeam>.5&&depth>=0.){
   vec2 hit=localPos.xy+throughGlass.xy*depth;
   float u=hit.x+roomSpan.x*.5;
   float gap=abs(fract(u*bay.y+.5)-.5)*bay.x-cut.x;
   float rail=abs(hit.y-${glazing.transom})-cut.y;
   float side=min(u,roomSpan.x-u)-.134;
   float sill=min(hit.y-cut.z,cut.w-hit.y);
   float aa=.005+.005*depth;
   float light=smoothstep(-aa,aa,min(min(gap,rail),min(side,sill)));
   irr+=beamRadiance*light*max(0.,dot(localSun,N));
 }
 irr+=texture2D(lampBounce,floorUV).rgb*(.62-.39*N.y);
 vec3 V=normalize(vViewPosition);
 float f=1.-clamp(dot(normal,V),0.,1.);
 float edge=f*f*f*f*f;
 vec3 F=mix(mix(vec3(.04),diffuseColor.rgb,finishMetal),vec3(1.),edge);
 #ifdef MOVEABLE
   // The static room atlas cannot see an editable lamp. Evaluate the
   // local reflection cone only for the furniture and fittings pass.
   vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
   R.xz=roomTurn*R.xz;
   vec3 highlights=vec3(0.);
   float alpha=finishRough*finishRough;
 #endif
 for(int i=0;i<lampCount;i++){
   vec3 delta=bulbs[i].xyz-localPos;
   float d2=dot(delta,delta);
   vec3 L=delta*inversesqrt(max(d2,.00001));
   float cone=smoothstep(aim[i].w,tint[i].w,dot(-L,aim[i].xyz));
   float inv=1./(d2+bulbs[i].w);
   vec3 flux=tint[i].rgb*(max(0.,dot(N,L))*cone*inv);
   irr+=flux;
   #ifdef MOVEABLE
     // Broaden the lobe by the apparent angular radius of the diffuser.
     float width=.009+alpha*alpha+bulbs[i].w*inv;
     float denom=width+max(0.,1.-dot(L,R));
     highlights+=flux*(width/(denom*denom));
   #endif
 }
 vec3 spec=specularZone(inverseTransformDirection(reflect(-V,normal),viewMatrix),finishRough);
 #ifdef MOVEABLE
   spec+=.21*(1.-alpha)*highlights;
 #endif
 vec3 outgoingLight=diffuseColor.rgb*irr*(1.-.91*finishMetal)+spec*F*(1.-.68*finishRough);
 if(activeBeam>.5){
   outgoingLight+=beamRadiance*windowAir(localPos,depth);
   if(kind==9.)outgoingLight+=diffuseColor.rgb*beamRadiance*(.09*max(0.,-dot(localSun,N)))*coeff.r;
 }
 if(kind==2.||kind==3.)outgoingLight+=diffuseColor.rgb*irr*.32*sqrt(edge);
`
function uniforms(q,time,walking,lights,weather,old){
 const {h,local,step,incidence,visible,slope,center}=solar(q,time,weather)
 const origin=walking?new T.Vector2(q.x,q.z):new T.Vector2()
 const cs=walking?Math.cos(q.a):1,sn=walking?Math.sin(q.a):0
 const span=q.w/(rearPlane(q)?.bays||1)
 const emit=sources(lights),bulbs=[],aim=[],tint=[]
 // The immutable Walk book needs space for only its actual emitters.
 // Keep the full editable budget for Studio and custom high-count rooms.
 const capacity=walking&&emit.length<=4?4:32
 for(let i=0;i<capacity;i++){
   const a=emit[i],v=()=>new T.Vector4()
   bulbs.push(a?v().set(...a.pos,a.radius*a.radius):v())
   aim.push(a?v().set(...a.dir,a.lo):v())
   tint.push(a?v().set(...a.rgb.clone().multiplyScalar(a.intensity/210),a.hi):v())
 }
 const glow=new T.Color(h.sky).multiplyScalar(h.diffuse)
 const beam=h.sunlight.clone().multiplyScalar(h.direct*.51)
 const roomFill=new T.Color(.165,.144,.123).add(glow.clone().multiplyScalar(q.i===0?0:q.open?.27:.157))
 // Strip lighting reflected by the concrete soffit of the below-grade rooms.
 if(q.i===0&&walking)roomFill.add(new T.Color(.438,.478,.525))
 const values={roomOrigin:origin,
   cut:new T.Vector4(glazing.post/2+.102*Math.abs(step.x),.028+.073*step.y,
     glazing.sill+.024+.096*step.y,glazing.head-.145*step.y),roomTurn:new T.Matrix2(cs,-sn,sn,cs),
   chartOrigin:new T.Vector2(...start(index[q.key])),roomSpan:new T.Vector2(q.w,q.d),
   bay:new T.Vector2(span,1/span),opening:new T.Vector2(center,slope),
   skyRadiance:glow.clone().multiplyScalar(1.45),beamRadiance:beam,localSun:local,throughGlass:step,
   skyReturn:glow.clone().multiplyScalar(.96).add(beam.clone().multiplyScalar(Math.max(0,incidence)*1.3)),
   roomFill,activeBeam:+visible,lampCount:emit.length,
   bulbs,aim,tint,lampBounce:bounce(q,emit,old?.lampBounce.value)}
 const out=old||{transferAtlas:field}
 for(const [k,v] of Object.entries(values)){
   if(old)out[k].value=v
   else out[k]={value:v}
 }
 return out
}
const states=new WeakMap()
export function daylight(root,q,time,walking=false,lights=[],moving=false,weather=0){
 const previous=states.get(root)
 if(previous&&previous.time===time&&previous.lights===lights&&previous.weather===weather)return
 const u=uniforms(q,time,walking,lights,weather,previous?.u)
 states.set(root,{u,time,lights,weather})
 if(previous)return
 let retained=0
 root.traverse(mesh=>{
   const mat=mesh.material
   if(!mat?.isMeshStandardMaterial)return
   const dynamic=moving||mesh.userData.interiorContents||mesh.parent?.userData.luminaires
   const capacity=u.bulbs.value.length
   retained++
   mat.addEventListener('dispose',()=>{if(!--retained)u.lampBounce.value.dispose()})
   const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+(dynamic?'-probe':'-chart')+capacity
   mat.userData.probe=!!dynamic
   mat.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     Object.assign(s.uniforms,u)
     const head=(dynamic?'#define MOVEABLE\n':'')+common
     s.vertexShader=head+s.vertexShader.replace('#include <project_vertex>',vertex)
     const first=s.fragmentShader.indexOf('#include <lights_physical_fragment>')
     const last=s.fragmentShader.indexOf('#include <tonemapping_fragment>',first)
     if(first<0||last<0)throw Error('Room lighting shader changed')
     s.fragmentShader=head+frag.replaceAll('[32]','['+capacity+']')+s.fragmentShader.slice(0,first)+lighting+'\n#include <opaque_fragment>\n'+s.fragmentShader.slice(last)
   }
   mat.needsUpdate=true
 })
 if(!retained)u.lampBounce.value.dispose()
}
