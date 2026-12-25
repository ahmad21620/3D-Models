import {apertureCull,spatialBatches} from './spatialBatches'
import {approachShadow} from './approachShadow'
import {attachDepth,hardwareSun} from './hardwareSun'
import * as T from 'three'
import {illuminate} from './solar'
import {village,tower} from './model'
import {landscape} from './landscape'
import {horizon} from './outlook'
import {curtainWall} from './curtainWall'
import {rise} from './plans'

import {scale,districtPosition} from './site'
export {scale,districtPosition}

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
 // Walk renders the tower in a separate metre-scale scene. Its exterior
 // survey model is needed only for rays returning from the water.
 if(!includeTower){
   const reflected=tower(true)
   reflected.name='reflected-obsidian'
   reflected.position.set(...districtPosition(34,0,18))
   reflected.scale.setScalar(scale)
   reflected.visible=false
   scene.add(reflected)
 }
 const world=landscape({renderer,scene,cam:camera,sky,sun},root,env)
 if(!includeTower)curtainWall(scene,env,districtPosition,scale,time)
 const light=illuminate(renderer,sun,sky,time,0,weather)
 env.sunDir.value.copy(light.dir)
 env.beamStrength.value=light.direct/3.25
 const skyMesh=horizon(scene,env)
 skyMesh.visible=true
 skyMesh.material.uniforms.lightLevel.value=light.level
 if(onReady)window.addEventListener('vesper:finish-ready',onReady)
 const gather=!includeTower&&spatialBatches(root,true)
 const projection=new T.Matrix4(),clip=apertureCull(root)
 let first=true,local
 function render(view,target,keepDepth=false,elapsed=0){
   const old=renderer.getRenderTarget(),clear=renderer.autoClear,pending=renderer.shadowMap.needsUpdate
   env.time.value=elapsed
   const frame=world.prepare(0,target.width,target.height,0,view)
   sun.intensity=light.direct
   sky.intensity=light.diffuse
   sun.color.copy(light.sunlight)
   scene.fog.color.set(weather&&time!==3?0x899eac:light.haze)
   let restore
   try{
     if(first&&!includeTower&&light.direct)local=approachShadow(renderer,scene,root,sun,light.dir)
     if(first){
       attachDepth(sun.shadow)
       hardwareSun(root,sun)
     }
     renderer.shadowMap.needsUpdate=first
     renderer.autoClear=true
     frame.beforeRender(gather?()=>gather(null,true):null)
     renderer.setRenderTarget(target.canvasPass?null:target)
     if(target.canvasPass&&target.scissorTest){
       const ratio=renderer.getPixelRatio()
       const {x,y,z,w}=target.scissor
       renderer.setScissor(x/ratio,y/ratio,z/ratio,w/ratio)
       renderer.setScissorTest(true)
     }
     if(gather){
       projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
       if(!first&&target.scissorTest)restore=clip(projection,target)
       gather(projection,first)
     }
     renderer.autoClear=!keepDepth
     renderer.render(scene,view)
     first=false
   }finally{
     restore?.()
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
   local?.dispose()
   world.dispose()
   scene.traverse(m=>{
     if(!m.geometry?.userData.sharedModel){m.material?.map?.dispose();m.geometry?.dispose()}
     m.material?.dispose();m.dispose?.()
   })
 }}
}
