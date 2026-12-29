import * as T from 'three'
import {clearance} from './soil.js'
import {uniforms} from './foliage.js'

// Stable district cells. Regenerate the local field only at cell crossings.
// Never change the ordering of overlapping blades as the eye moves.
const radius=4,pitch=9
export const lawnCapacity=(2*radius+1)**2*pitch**2
export function lawnRecords(out,x,z,mask,cell){
 let n=0
 const {w,h,bytes}=mask
 for(let r=z-radius;r<=z+radius;r++)for(let c=x-radius;c<=x+radius;c++){
   // The clearance field is 1-Lipschitz. Reject paved blocks as a unit.
   if((c-x)**2+(r-z)**2>25)continue
   const d=clearance(c+.5,r+.5)
   if(d<-.71)continue
   const first=n
   let state=(Math.imul(c+87,73856093)^Math.imul(r+71,19349663))>>>0
   function random(){return (state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296}
   for(let j=0;j<pitch;j++)for(let i=0;i<pitch;i++){
     const X=c+(i+random())/pitch,Z=r+(j+random())/pitch
     const seed=random(),height=random()
     if(d<.86&&clearance(X,Z)<.13)continue
     const k=4*(Math.floor((Z/76+.5)*h)*w+Math.floor((X/108+.5)*w))
     const grass=1-Math.max(bytes[k],bytes[k+1])/255
     if(grass<.35)continue
     out[n++]=X
     out[n++]=Z
     out[n++]=(.043+.06*height)*grass
     out[n++]=seed
   }
   if(first!==n)cell?.(first,n,c,r)
 }
 return n/4
}

// Keep one draw. Bounds include the rotated 0.074 tip, the full wind
// excursion and the length of the tallest blade in the vertex shader.
export function lawnStream(out,mask){
 const all=new Float32Array(out.length)
 const cells=Array.from({length:(2*radius+1)**2},()=>({box:new T.Box3()}))
 let x,z,count
 function record(first,end,c,r){
   const cell=cells[count++]
   cell.first=first
   cell.end=end
   cell.box.min.set(c-.1,-.01,r-.1)
   cell.box.max.set(c+1.1,.11,r+1.1)
 }
 return (eye,frustum)=>{
   const c=Math.floor(eye.x),r=Math.floor(eye.z)
   let changed=x!==c||z!==r
   if(changed){
     x=c;z=r;count=0
     lawnRecords(all,x,z,mask,record)
   }
   for(let i=0;i<count;i++){
     const cell=cells[i]
     const visible=!frustum||(frustum.intersectsBox(cell.box)&&cell.box.distanceToPoint(eye)<4.01)
     if(visible!==cell.visible)changed=true
     cell.visible=visible
   }
   if(!changed)return -1
   let n=0
   for(let i=0;i<count;i++){
     const {visible,first,end}=cells[i]
     if(visible)for(let k=first;k<end;k++)out[n++]=all[k]
   }
   return n/4
 }
}

export function lawn(root,env,{mask}){
 const g=new T.InstancedBufferGeometry()
 // True silhouettes, including at the most oblique viewing angles.
 const positions=[]
 for(let j=0;j<7;j++){
   const a=j*2.39996,u=Math.cos(a),v=Math.sin(a)
   const r=.015+.004*j,w=.0045+.0011*(j%3)
   const end=r+.059-.005*j
   positions.push(r*u-w*v,0,r*v+w*u,r*u+w*v,0,r*v-w*u,end*u,.48+.084*j,end*v)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 const tuft=new T.InstancedBufferAttribute(new Float32Array(4*lawnCapacity),4).setUsage(T.DynamicDrawUsage)
 g.setAttribute('tuft',tuft)
 const sun=env.canopyShadow
 const m=new T.ShaderMaterial({
   side:T.DoubleSide,
   uniforms:{...uniforms(env),cover:env.cover,
     ...(sun?{sunVP:{value:sun.matrix},depthSun:{get value(){return sun.map.depthTexture}}}:{})},
   vertexShader:`
    attribute vec4 tuft;
    uniform vec3 leafSun,leafBeam,leafSky;
    uniform sampler2D cover;
    uniform float windClock;
    ${sun?'uniform mat4 sunVP; uniform highp sampler2DShadow depthSun;':''}
    varying vec3 tint;
    void main(){
      vec3 p=vec3(tuft.x,0.,tuft.y);
      vec3 eye=cameraPosition-p;
      float fade=1.-smoothstep(1.8,4.,length(eye));
      if(fade<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float a=tuft.w*6.283185;
      float tip=position.y;
      float breeze=sin(1.7*windClock-dot(tuft.xy,vec2(2.7,.83)));
      vec2 axis=vec2(cos(a),sin(a));
      p.xz+=mat2(axis,vec2(-axis.y,axis.x))*position.xz;
      p.x+=.014*tip*breeze;
      p.y=tuft.z*tip*fade-.005;
      float exposed=1.-.44*textureLod(cover,tuft.xy/vec2(108.,76.)+.5,0.).r;
      ${sun?`vec3 shadow=(sunVP*vec4(vec3(tuft.x,.058,tuft.y)+.11*leafSun,1.)).xyz;
      exposed*=.18+.82*textureLod(depthSun,shadow,0.);`:''}
      vec3 light=leafSky*.87+leafBeam*exposed*(.18+.68*leafSun.y);
      tint=light*mix(vec3(.057,.098,.021),vec3(.204,.179,.067),fract(tuft.w*17.));
      tint*=.57+1.49*tip;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 tint;
    void main(){
      gl_FragColor=vec4(tint,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.Mesh(g,m)
 mesh.name='Close grass'
 mesh.userData.skipMirror=true
 mesh.frustumCulled=false
 mesh.visible=false
 mesh.renderOrder=3
 root.add(mesh)
 const select=lawnStream(tuft.array,mask)
 return (camera,frustum)=>{
   const eye=camera.position
   mesh.visible=false
   if(!camera.isPerspectiveCamera||eye.y>4||eye.y<0||clearance(eye.x,eye.z)<-4)return
   const next=select(eye,frustum)
   if(next>=0){
     g.instanceCount=next
     if(next){
       tuft.clearUpdateRanges()
       tuft.addUpdateRange(0,4*next)
       tuft.needsUpdate=true
     }
   }
   mesh.visible=g.instanceCount>0
 }
}
