import {apertureCull,spatialBatches} from './spatialBatches'
import {air} from './air'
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
 env.opaqueCanvas=renderer.getContext().getContextAttributes()?.alpha===false
 // The cached depth field is available before the first colour pass.
 // Share it with the procedural foliage, including in reflected views.
 env.canopyShadow=sun.shadow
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
 const light=illuminate(renderer,sun,sky,time,0,weather)
 env.sunDir.value.copy(light.dir)
 env.beamStrength.value=light.direct/3.25
 env.lightLevel.value=light.level
 env.dayGain.value=light.gain
 env.hazeColor.value.set(light.haze)
 env.sunTint.value.copy(light.sunlight)
 env.preset=light
 scene.fog=new T.Fog(light.haze,light.near*scale,light.far*scale)
 if(!includeTower)curtainWall(scene,env,districtPosition,scale)
 const skyMesh=horizon(scene,env)
 skyMesh.visible=true
 if(onReady)window.addEventListener('vesper:finish-ready',onReady)
 const gather=!includeTower&&spatialBatches(root,true)
 const projection=new T.Matrix4(),clip=apertureCull(root)
 let first=true
 // Register both direct-light variants before shader compilation. The
 // local shadow is filled only once, immediately before the first use.
 const local=!includeTower&&light.direct?approachShadow(renderer,scene,root,sun,light.dir):null
 attachDepth(sun.shadow)
 hardwareSun(root,sun)
 if(!includeTower)air(scene,env,root.userData.trees)
 function render(view,target,keepDepth=false,elapsed=0){
   const old=renderer.getRenderTarget(),clear=renderer.autoClear,pending=renderer.shadowMap.needsUpdate
   env.time.value=elapsed
   const frame=world.prepare(0,target.width,target.height,0,view,target)
   let restore
   try{
     if(first){
       local?.bake()
       // A reflected draw can be the first consumer of directDepth.
       // Populate it before any material samples the comparison texture.
       // The light sees all casters, the scratch camera sees no district.
       const away=new T.PerspectiveCamera(30,1,.1,1)
       away.position.set(0,300,0)
       const scratch=new T.WebGLRenderTarget(1,1)
       try{
         renderer.setRenderTarget(scratch)
         renderer.shadowMap.needsUpdate=true
         renderer.render(scene,away)
       }finally{
         renderer.setRenderTarget(old)
         scratch.dispose()
       }
     }
     renderer.shadowMap.needsUpdate=false
     renderer.autoClear=true
     frame.beforeRender(gather||null)
     renderer.setRenderTarget(target.canvasPass?null:target)
     if(target.canvasPass&&target.scissorTest){
       const ratio=renderer.getPixelRatio()
       const {x,y,z,w}=target.scissor
       renderer.setScissor(x/ratio,y/ratio,z/ratio,w/ratio)
       renderer.setScissorTest(true)
     }
     if(gather){
       projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
       if(!first)restore=clip(projection,target)
       gather(projection,first,target.walkEye,target.level)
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
 // The first distant water view can otherwise allocate a mirror, upload
 // its survey tower and link the reflection programs on a stair turn.
 // Visit both sheets and all site cells in Walk's initialization viewport.
 function prime(){
   const {width,height}=renderer.domElement
   camera.position.set(0,104,0)
   camera.rotation.set(-Math.PI/2,0,0)
   camera.aspect=1.6
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   render(camera,{width,height,canvasPass:true})
 }
 function behind(eye,level,target,elapsed){
   camera.copy(eye)
   camera.position.set(...districtPosition(eye.position.x,eye.position.y,eye.position.z,level))
   camera.near=eye.near*scale
   camera.far=eye.far*scale
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   target.walkEye=level>0?eye.position:null
   target.level=level
   try{render(camera,target,true,elapsed)}
   finally{target.walkEye=null}
 }
 return {scene,camera,render,behind,prime,trees:root.userData.trees,dispose(){
   if(onReady)window.removeEventListener('vesper:finish-ready',onReady)
   local?.dispose()
   world.dispose()
   scene.traverse(m=>{
     if(!m.geometry?.userData.sharedModel){m.material?.map?.dispose();m.geometry?.dispose()}
     m.material?.dispose();m.dispose?.()
   })
 }}
}
