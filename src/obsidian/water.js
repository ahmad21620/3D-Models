import * as T from 'three'
import {surfaceMaterial,rippleMap} from './waterSurface'
import {portalScissor} from './portalScissor'
import {apertureCull} from './spatialBatches'

// Inside the survey the L-shaped inlet is the only exposed water.
// Beyond the headlands it opens into the valley. Keep the two sets
// separate to cull reflections of the local streets independently.
export const inlet=[[-54,-3,-48,38],[-48,25,-16,38]]
export const lakeExtension=[[-178,-23,-54,158],[-54,38,31,158]]
export const distantMirror=8

// Reflect both the view and its basis about y=height. A second flip in
// view space keeps the camera right handed, including a rolled camera.
// Replace row 3 by the water plane in clip space. The opposite far corner
// fixes its scale for perspective, view offsets and orthographic lenses.
const flip=new T.Matrix4().makeScale(1,-1,1)
export function reflectedView(source,mirror,height){
  source.updateMatrixWorld()
  mirror.copy(source,false)
  mirror.matrix.copy(flip).setPosition(0,2*height,0).multiply(source.matrixWorld).multiply(flip)
  mirror.matrix.decompose(mirror.position,mirror.quaternion,mirror.scale)
  mirror.updateMatrixWorld(true)
  const p=mirror.projectionMatrix
  p.premultiply(flip).multiply(flip)
  const plane=new T.Vector4(0,1,0,-height).applyMatrix4(mirror.matrixWorld.clone().transpose())
  const corner=new T.Vector4(Math.sign(plane.x)||1,Math.sign(plane.y)||1,1,1)
    .applyMatrix4(mirror.projectionMatrixInverse.copy(p).invert())
  const d=plane.dot(corner)
  if(d<=1e-7)return false
  plane.multiplyScalar(2/d)
  for(let i=0;i<4;i++)p.elements[i*4+2]=plane.getComponent(i)-p.elements[i*4+3]
  mirror.projectionMatrixInverse.copy(p).invert()
  return true
}

export function reflections(scene,camera,renderer,env){
  const sheets=[],hidden=[],crop=portalScissor(),clip=apertureCull(scene)
  function sheet(level,name){
    const target=new T.WebGLRenderTarget(1,1)
    const matrix={value:new T.Matrix4()},reflect={value:target.texture},view={value:new T.Vector3()}
    const layer={level,name,target,matrix,reflect,view,mirror:camera.clone(),bounds:[]}
    target.texture.name=name+'-mirror'
    sheets.push(layer)
    return layer
  }
  const lake=sheet(-.74,'lake'),pool=sheet(.604,'pool'),road=sheet(.10,'road')
  const ripples=rippleMap()
  function plane(layer,w,h,x,z){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),layer.material??=surfaceMaterial(layer,env,ripples))
    m.name=layer.name+'-water'
    m.userData.skipMirror=true
    m.rotation.x=-Math.PI/2
    m.position.set(x,layer.level,z)
    layer.bounds.push(new T.Box3().setFromObject(m))
    scene.add(m)
  }
  for(const [x,z,u,v] of env.valley?[...inlet,...lakeExtension]:inlet)
    plane(lake,u-x,v-z,(x+u)/2,(z+v)/2)
  plane(pool,15.96,2.96,37,4)

  function capture(active,mask,gather){
    if(!mask)return
    const old=renderer.getRenderTarget(),pending=renderer.shadowMap.needsUpdate
    const {width,height}=renderer.domElement
    const scale=Math.min(.5,800/width)
    const tower=scene.getObjectByName('reflected-obsidian')
    if(tower)tower.visible=true
    scene.traverse(m=>{
      if(m.visible&&m.userData.skipMirror)hidden.push(m)
    })
    for(const m of hidden)m.visible=false
    renderer.shadowMap.needsUpdate=false
    try{
      for(let j=0;j<sheets.length;j++){
        if(!(mask&(1<<j)))continue
        const s=sheets[j],{matrix,target,level,bounds}=s
        if(s.mirror.type!==active.type)s.mirror=active.clone()
        if(!reflectedView(active,s.mirror,level))continue
        const distant=s===lake&&(mask&distantMirror)
        if(distant)s.mirror.layers.set(1)
        target.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)))
        matrix.value.multiplyMatrices(s.mirror.projectionMatrix,s.mirror.matrixWorldInverse)
        active.getWorldDirection(s.view.value).negate()
        target.scissorTest=false
        // Each mirror needs its own visibility set. Crop only the copy,
        // keeping the lookup projection and the main camera unchanged.
        const projection=matrix.value.clone()
        let restore
        if(bounds.length){
          // Use the ordinary mirrored projection to crop the water footprint.
          // Its exact surface sits on the oblique near plane.
          const vp=active.projectionMatrix.clone().premultiply(flip).multiply(flip).multiply(s.mirror.matrixWorldInverse)
          if(!crop(target,vp,...bounds))continue
          const v=target.scissor
          v.set(v.x-12,v.y-12,v.z+24,v.w+24)
          if(!distant)restore=clip(projection,target)
        }
        try{
          if(!distant)gather?.(projection)
          renderer.setRenderTarget(target)
          renderer.render(scene,s.mirror)
        }finally{restore?.()}
      }
    }finally{
      renderer.setRenderTarget(old)
      renderer.shadowMap.needsUpdate=pending
      for(const m of hidden)m.visible=true
      hidden.length=0
      if(tower)tower.visible=false
    }
  }
  return {capture,reflect:road.reflect,matrix:road.matrix,dispose(){ripples.dispose();sheets.forEach(s=>s.target.dispose())}}
}
