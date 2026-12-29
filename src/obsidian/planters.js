import {uniforms} from './foliage'
import * as T from 'three'

// Six rolled-edge brass planters. Lengths are in district units. The
// machined top, powder-coated foot and the soil share one instance stream.
export function planters(root,plots,env){
 const profile=[[.81,.27],[.84,.278],[.84,.323],[.86,.331],[.942,.331],
   [.958,.339],[.961,.349],[.964,.6],[.968,.609],[.989,.609],
   [.998,.615],[1,.623],[1,.642],[.996,.651],[.988,.655],
   [.934,.655],[.925,.649],[.921,.64],[.921,.611],[.909,.602],[0,.602]]
 const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72)
 const m=new T.MeshStandardMaterial({roughness:.43})
 const mesh=new T.InstancedMesh(g,m,plots.length)
 mesh.name='Rolled brass planters'
 mesh.userData.siteRun=1
 mesh.castShadow=mesh.receiveShadow=true
 const t=new T.Matrix4()
 plots.forEach(([x,z,r],i)=>{
   mesh.setMatrixAt(i,t.makeScale(r,1,r).setPosition(x,0,z))
   mesh.setColorAt(i,new T.Color(i<2?'#9c7550':'#b18a62'))
 })
 m.customProgramCacheKey=()=> 'brushed-brass'
 m.onBeforeCompile=s=>{
   s.uniforms.brush=env.grain
   s.uniforms.viewSky=env.horizon
   s.uniforms.brightness=env.lightLevel
   s.vertexShader='varying vec3 stock;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nstock=position;')
   s.fragmentShader='varying vec3 stock; uniform sampler2D brush,viewSky; uniform float brightness;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
       #include <color_fragment>
       float radiusStock=length(stock.xz);
       float soil=1.-step(.92,radiusStock);
       float rim=step(.608,stock.y);
       vec3 stain=texture2D(brush,stock.xz*1.52).rgb;
       float groove=texture2D(brush,vec2(stock.x+.27*stock.z,stock.y*19.)).b;
       vec3 brass=diffuseColor.rgb*(.62+.51*groove+.17*stain.r);
       brass*=.21+.79*smoothstep(.32,.54,stock.y);
       brass*=.62+.38*smoothstep(.933,.999,radiusStock);
       vec3 mulch=mix(vec3(.019,.011,.006),vec3(.113,.067,.042),stain.b*stain.g*2.);
       mulch*=.34+.48*smoothstep(.2,.93,radiusStock);
       diffuseColor.rgb=mix(brass,mulch,soil);
    `)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.43-.16*rim+.12*(groove-.5),.94,soil);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=.87*(1.-soil);')
    .replace('#include <opaque_fragment>',`
       vec3 eye=normalize(vViewPosition);
       vec3 refl=reflect(-eye,normal)*mat3(viewMatrix);
       vec2 lookup=vec2(atan(refl.z,refl.x)*.15915494+.09,.505+abs(asin(clamp(refl.y,-1.,1.)))*.31831);
       vec3 surroundings=textureLod(viewSky,lookup,4.7+roughnessFactor*4.).rgb;
       surroundings=mix(vec3(.162,.143,.122),surroundings,smoothstep(-.17,.23,refl.y));
       // The soffit shades the upper half of the rim, the open side
       // picks up the cool sky. Preserve the highlight on the rolled lip.
       float shelter=smoothstep(-.65,.43,refl.x);
       float grazing=1.-clamp(dot(eye,normal),0.,1.);
       vec3 spec=mix(diffuseColor.rgb,vec3(.66),grazing*grazing*grazing);
       outgoingLight+=metalnessFactor*brightness*spec*(.085+surroundings*(.29+1.23*shelter));
       float wash=.24+.39*rim+.37*max(0.,refl.y);
       outgoingLight+=metalnessFactor*spec*vec3(.39,.212,.109)*wash*(1.-smoothstep(.15,.83,brightness));
       #include <opaque_fragment>`)
 }
 root.add(mesh)
}

// In front of the taller olive sprays, arch lanceolate leaves over the
// rim. Taper and curl vary independently. Use a single indexed stream
// with per-vertex irradiance and no alpha testing or texture fetch.
export function edging(root,plots,env){
 let seed=3819
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const xyz=[],rgb=[],flex=[],faces=[]
 const leaf=(x,z,a,l,h,w,c,hang)=>{
   const u=Math.cos(a),v=Math.sin(a),j=flex.length
   const bend=(rand()-.5)*.084, tilt=rand()-.5
   function point(t,s,tone){
     const y=.592+h*t-hang*t*t+s*tilt*w
     const m=s*w+bend*t*t
     xyz.push(x+l*t*u-v*m,y,z+l*t*v+u*m)
     flex.push(t*t)
     const f=tone*(.33+.67*t)
     rgb.push(c.r*f,c.g*f,c.b*f)
   }
   point(0,0,.49)
   point(.39,-.93,.89);point(.44,.9,1.)
   point(.79,-.56,.69);point(.75,.56,1.08)
   point(1,0,1.15)
   faces.push(j,j+1,j+2,j+2,j+1,j+3,j+3,j+2,j+4,j+4,j+3,j+5)
 }
 const colours=['#81965a','#4e7745','#526437','#759671','#a2af71','#566f48','#a3ac82'].map(s=>new T.Color(s))
 for(const [x,z,r] of plots){
   const start=rand()*6.28
   for(let j=0;j<21;j++){
     const a=start+j*.299+(rand()-.5)*.21
     const q=r*(.61+rand()*.19)
     const c=colours[Math.floor(rand()*colours.length)]
     const d=.12+rand()*.18
     for(let k=0;k<11;k++){
       const t=rand(),curl=t*(.96+rand()*.23)
       leaf(x+q*Math.cos(a),z+q*Math.sin(a),a+k*2.4,
         .047+t*.196,d*(1.13+rand()*.51),.007+rand()*.017,c,d*curl)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('curl',new T.Float32BufferAttribute(flex,1))
 g.setIndex(faces);g.computeVertexNormals()
 g.computeBoundingSphere();g.boundingSphere.radius+=.04
 const mat=new T.ShaderMaterial({
   side:T.DoubleSide,vertexColors:true,uniforms:{...uniforms(env)},
   vertexShader:`
    uniform vec3 leafBeam,leafSun,leafSky;
    uniform float windClock;
    attribute float curl;
    varying vec3 tissue;
    void main(){
      vec3 p=position;
      float breeze=sin(.34*p.x+.19*p.z-.74*windClock);
      p.xz+=curl*vec2(.017,.009)*(.6+.4*breeze)*sin(3.2*p.x-2.2*windClock)*smoothstep(0.,.75,windClock);
      float rim=abs(dot(leafSun,normal));
      tissue=color*(leafSky*(.44+.5*abs(normal.y))+leafBeam*(.18+.58*rim*rim)*(.26+.68*curl));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec3 tissue;
    void main(){
      gl_FragColor=vec4(tissue,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.Mesh(g,mat)
 mesh.userData.vegetation=true
 mesh.name='Planter rosettes'
 root.add(mesh)
}
