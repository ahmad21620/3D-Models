import * as T from 'three'
import {facades,glazing} from './enclosure'

// Render the glass in the outdoor pass, after both scenes have written opaque
// depth. This leaves the view through every pane live, including from indoors.
export function curtainWall(scene,env,position,scale,time){
 const panes=[],pose=new T.Object3D()
 const {sill,head}=glazing
 for(const floor of facades)for(const {i,spans,yaw,at} of floor){
   for(const {lo,hi,kind} of spans){
     if(kind!=='glass')continue
     const [x,z]=at((lo+hi)*.5)
     pose.rotation.y=yaw
     pose.position.set(...position(x,(sill+head)*.5,z,i))
     pose.scale.set((hi-lo)*scale,(head-sill)*scale,1)
     pose.updateMatrix()
     panes.push(pose.matrix.clone())
   }
 }
 const mat=new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
   uniforms:{vista:env.horizon,cloud:env.cloud,light:{value:[.78,1,.87,.12][time]}},
   vertexShader:`
    varying vec3 p,n;
    void main(){
      p=(instanceMatrix*vec4(position,1.)).xyz;
      n=instanceMatrix[2].xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 p,n;
    uniform sampler2D vista;
    uniform float cloud,light;
    void main(){
      vec3 eye=normalize(cameraPosition-p);
      float incidence=dot(eye,n);
      vec3 ray=reflect(-eye,n);
      vec2 uv=vec2(.33+.65*abs(fract(atan(ray.z,ray.x)/3.141593+.56)*2.-1.),clamp(.337+ray.y*.92,.04,.82));
      vec3 sky=texture2D(vista,uv).rgb*.92+.09;
      float grazing=pow(1.-abs(incidence),3.);
      vec3 col=mix(vec3(.045,.087,.105),sky,smoothstep(-.28,.19,ray.y));
      float opacity=incidence<0.?.17+.46*grazing:.023+.14*grazing;
      gl_FragColor=vec4(col*light*(1.-cloud*.42),opacity);
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,panes.length)
 panes.forEach((m,i)=>mesh.setMatrixAt(i,m))
 mesh.name='curtain-glass'
 mesh.userData.skipMirror=true
 scene.add(mesh)
}
