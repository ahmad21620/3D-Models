import {plate,roomRay} from './roomReflection'
import * as T from 'three'
import {plans} from './plans'
import {cafeScreen,receptionScreen,transom} from './enclosure'

// A single sheet behind the four real metal frames. Keep the two glass
// layers in the same transparent queue so they sort in either direction.
export function receptionGlass(local=false,time=1){
 const q=plans[1].find(receptionScreen)
 const {half,bottom,top,inset}=transom
 const pane=new T.Mesh(new T.PlaneGeometry(half*2,top-bottom),
   new T.ShaderMaterial({
     transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
     vertexShader:`
       varying vec3 viewRay;
       varying vec3 axis;
       void main(){
         vec4 p=modelViewMatrix*vec4(position,1.);
         viewRay=-p.xyz;
         axis=normalMatrix*normal;
         gl_Position=projectionMatrix*p;
       }`,
     fragmentShader:roomRay+`
       uniform float returnGain;
       varying vec3 viewRay;
       varying vec3 axis;
       void main(){
         vec3 dir=normalize(viewRay),n=normalize(axis);
         float fres=dielectricReturn(dot(n,dir));
         vec3 ray=reflect(-dir,n)*mat3(viewMatrix);
         vec3 p=cameraPosition-viewRay*mat3(viewMatrix);
         ${local?'ray=vec3(ray.z,ray.y,-ray.x);p=vec3(p.z+3.,p.y,16.-p.x);':''}
         vec3 office=interiorLight(p,ray,vec3(6.06,1.62,16.),vec3(0.),vec3(10.,3.24,21.88),1.08);
         // Front and back surfaces of a clear pane, including the
         // repeated internal reflections between the two interfaces.
         float reflectance=2.*fres/(1.+fres);
         gl_FragColor=vec4(vec3(.016,.029,.031)+office*returnGain,reflectance);
         #include <colorspace_fragment>
       }`
   }))
 pane.material.uniforms={captureRoom:plate('reception',pane.material),returnGain:{value:[.9,1.28,1.,.51][time]}}
 pane.name='Reception glass'
 pane.rotation.y=Math.PI/2
 pane.position.set(q.w/2-inset,(top+bottom)*.5,0)
 if(!local){
   pane.position.applyAxisAngle(new T.Vector3(0,1,0),q.a).add(new T.Vector3(q.x,0,q.z))
   pane.rotation.y+=q.a
 }
 return pane
}

// The open centre remains the only passage. Mark the fixed side panes with
// a pair of overlapping rounded decals and a band of etched diagonal lines.
export function cafeGlazing(time){
 const q=plans[1].find(cafeScreen)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
   uniforms:{exposure:{value:[.84,1,.91,.52][time]}},
   vertexShader:`
    varying vec2 sheet; varying vec3 observer;
    void main(){
      vec4 v=instanceMatrix*vec4(position,1.);
      sheet=v.xy;
      observer=cameraPosition-(modelMatrix*v).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*v;
    }`,
   fragmentShader:roomRay+`
     varying vec2 sheet; varying vec3 observer;
     uniform float exposure;
     float decal(vec2 p,vec2 size,float r){
       vec2 q=abs(p)-size+r;
       float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
       float aa=max(.0004,fwidth(d));
       return 1.-smoothstep(-aa,aa,d);
     }
     void main(){
       vec2 p=sheet;
       float peak=abs(fract((p.x+.18)/2.86)-.5)*1.46;
       float h=p.y-peak;
       float aa=max(.0004,fwidth(h));
       float stripe=abs(fract(h/.038)-.5)*.038;
       float etch=clamp(.5+(.006-stripe)/aa,0.,1.)*min(.012/aa,1.)
         *smoothstep(.24,.26,h)*(1.-smoothstep(.74,.76,h));
       vec2 a=p-vec2(-1.75,1.63);
       float copper=decal(a,vec2(.322,.825),.171);
       float rust=decal(a+vec2(.202,-.081),vec2(.403,.499),.29);
       float graphic=max(copper,rust);
       vec3 viewDir=normalize(observer);
       float fres=dielectricReturn(viewDir.z);
       vec3 pos=vec3(p.x+4.,p.y,6.);
       vec3 ray=vec3(-viewDir.xy,viewDir.z);
       vec3 room=interiorLight(pos,ray,vec3(4.,1.62,6.),vec3(0.),vec3(8.,3.24,11.44),.92);
       float reflectance=2.*fres/(1.+fres);
       vec3 dye=mix(vec3(.5,.152,.036),vec3(.292,.061,.021),rust);
       vec3 tint=mix(.034+room*1.14,dye+room*.144,graphic);
       gl_FragColor=vec4(mix(tint,vec3(.88,.812,.724),etch*.81)*exposure,
         mix(mix(reflectance,.93,graphic),.97,.64*etch));
       #include <colorspace_fragment>
     }`
 })
 mat.uniforms.captureRoom=plate('cafe',mat)
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,2)
 const w=q.w/2-.138-.908
 for(let j=0;j<2;j++)mesh.setMatrixAt(j,new T.Matrix4().makeScale(w,2.77,1)
   .setPosition((j?1:-1)*(.908+w/2),1.473,0))
 mesh.name='cafe-glass'
 mesh.position.set(q.x,0,q.z+q.d/2)
 mesh.computeBoundingSphere()
 return mesh
}
