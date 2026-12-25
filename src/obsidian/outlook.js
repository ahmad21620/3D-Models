import {skyGLSL} from './atmosphere'
import * as T from 'three'
import {makeLens} from './lens'

// Survey positions stay on the existing island. Each stores the eye, bearing
// and pitch independently of the overhead camera used to pick buildings.
const stations=[
 null,
 [22,1.58,31,0,.025],
 [-44,1.35,34,-.88,-.012],
 [-6,1.68,9.2,-.63,.19],
 [-19,1.67,-28,-1.57,.008]
]

export function outlook(surface,world,env){
 const {scene,renderer}=surface
 const camera=new T.PerspectiveCamera(64,1,.075,550)
 const lens=makeLens(renderer)
 const dome=horizon(scene,env)
 let current=0,pitch=0
 function station(n){
   current=n
   dome.visible=!!n
   if(!n)return
   const [x,y,z,yaw,up]=stations[n]
   camera.position.set(x,y,z)
   pitch=up
   return yaw
 }
 function draw(angle,w,h,dt){
   const {ratio,beforeRender}=world.prepare(angle,w,h,dt,camera)
   camera.aspect=w/h
   camera.fov=w<h?78:62
   camera.updateProjectionMatrix()
   camera.rotation.set(pitch,angle,0,'YXZ')
   const res=ratio
   if(renderer.getPixelRatio()!==res)renderer.setPixelRatio(res)
   if(renderer.domElement.width!==Math.floor(w*res)||renderer.domElement.height!==Math.floor(h*res))renderer.setSize(w,h,false)
   beforeRender()
   lens.draw(scene,camera,false,1-env.cloud.value)
 }
 return {get active(){return current},get pitch(){return pitch},tilt(value){pitch=T.MathUtils.clamp(value,-.8,1.)},
   camera,station,draw,dispose(){lens.dispose()}}
}

export function horizon(scene,env){
 const mountains=env.horizon.value
 mountains.colorSpace=T.SRGBColorSpace
 const haze=new T.ShaderMaterial({
   depthWrite:false,side:T.BackSide,
   uniforms:{sunDir:{value:new T.Vector3(-37,34,-74).normalize()},beamStrength:{value:1},lightLevel:{value:1},...env,vista:{value:mountains}},
   vertexShader:`
    varying vec3 direction;
    void main(){
      direction=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
    }`,
   fragmentShader:`
    varying vec3 direction;
    ${skyGLSL}
    void main(){
      gl_FragColor=vec4(skyRadiance(normalize(direction)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 const dome=new T.Mesh(new T.SphereGeometry(405,40,22),haze)
 dome.renderOrder=99
 dome.frustumCulled=false
 dome.visible=false
 dome.userData.skipMirror=true
 scene.add(dome)
 return dome
}
