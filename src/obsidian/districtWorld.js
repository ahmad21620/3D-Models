import * as T from 'three'
import {village} from './model'
import {landscape} from './landscape'
import {horizon} from './outlook'
import {curtainWall} from './curtainWall'
import {rise} from './plans'

// Obsidian is modelled in metres. Only the village uses the original
// miniature scale. Transform the camera and its clip planes together so
// the two passes can share a depth buffer across the open entrance.
export const scale=.51
export function districtPosition(x,y,z,level=1){
 return [3+(x-34)*scale,.27+(rise[level]+y)*scale,-10+(z-18)*scale]
}

export function makeDistrict(renderer,time=2,onReady,weather=0,includeTower=false){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.025,520)
 const env={time:{value:0},cloud:{value:+(weather>0)},rain:{value:+(weather===2)}}
 const sky=new T.HemisphereLight(0xffffff,0x927c65,1.3),sun=new T.DirectionalLight()
 sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-72,right:72,top:72,bottom:-72,near:.5,far:195})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00015
 env.dayGain={value:[.78,1,.75,.115][time]}
 const {root}=village(env,!includeTower)
 scene.add(root,sky,sun,sun.target)
 const world=landscape({renderer,scene,cam:camera,sky,sun},root,env)
 if(!includeTower)curtainWall(scene,env,districtPosition,scale,time)
 const skyMesh=horizon(scene,env)
 skyMesh.visible=true
 skyMesh.material.uniforms.lightLevel.value=[.87,1.2,1,.075][time]
 if(onReady)window.addEventListener('vesper:finish-ready',onReady)
 let first=true
 function render(view,target,keepDepth=false,elapsed=0){
   const old=renderer.getRenderTarget(),clear=renderer.autoClear,pending=renderer.shadowMap.needsUpdate
   env.time.value=elapsed
   const frame=world.prepare(0,target.width,target.height,0,view)
   const light=[.86,1.14,1,.08][time]
   sun.intensity=light*(3.04-2.19*env.cloud.value-.38*env.rain.value)
   sky.intensity=light*(1.34+.31*env.cloud.value-.45*env.rain.value)
   scene.fog.color.set(time===3?0x18283a:weather?0x899eac:0xf2cab0)
   try{
     renderer.shadowMap.needsUpdate=first
     renderer.autoClear=true
     frame.beforeRender()
     renderer.setRenderTarget(target.canvasPass?null:target)
     if(target.canvasPass&&target.scissorTest){
       const ratio=renderer.getPixelRatio()
       const {x,y,z,w}=target.scissor
       renderer.setScissor(x/ratio,y/ratio,z/ratio,w/ratio)
       renderer.setScissorTest(true)
     }
     renderer.autoClear=!keepDepth
     renderer.render(scene,view)
     first=false
   }finally{
     if(target.canvasPass)renderer.setScissorTest(false)
     renderer.autoClear=clear
     renderer.setRenderTarget(old)
     renderer.shadowMap.needsUpdate=pending
   }
 }
 function behind(eye,level,target,elapsed){
   camera.copy(eye)
   camera.position.set(...districtPosition(eye.position.x,eye.position.y,eye.position.z,level))
   camera.near=eye.near*scale
   camera.far=eye.far*scale
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   render(camera,target,true,elapsed)
 }
 return {scene,camera,render,behind,trees:root.userData.trees,dispose(){
   if(onReady)window.removeEventListener('vesper:finish-ready',onReady)
   world.dispose()
   scene.traverse(m=>{
     m.material?.map?.dispose();m.material?.dispose();m.geometry?.dispose();m.dispose?.()
   })
 }}
}
