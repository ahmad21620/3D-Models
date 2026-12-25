import * as T from 'three'
import {world} from './plans'
import {makeDistrict,scale,districtPosition} from './districtWorld'

// partition() already supplies a solid rear wall for galleries and lounges.
// Open areas have no rear wall or glazing. Basement bays have no outside view.
export function editorVista(scene,renderer,q,time,invalidate){
  if(q.open||['gallery','foyer','forum'].includes(q.type)||q.name==='Lounge')return null
  const solid=q.i===0||q.type==='garage'
  const pane=new T.Mesh(new T.PlaneGeometry(q.w,3.1),
    solid?new T.MeshStandardMaterial({color:'#b5ac9f',roughness:.92}):new T.MeshBasicMaterial())
  pane.position.set(0,1.57,-q.d/2+.043)
  pane.castShadow=pane.receiveShadow=solid
  scene.add(pane)

  let dirty=true,disposed=false,lastYaw,lastPitch
  const {autoUpdate}=renderer.shadowMap
  const district=solid?null:makeDistrict(renderer,time,()=>{
    if(!disposed){dirty=true;invalidate()}
  })
  renderer.shadowMap.autoUpdate=autoUpdate
  const target=solid?null:new T.WebGLRenderTarget(1,1)
  if(target)pane.material.map=target.texture
  const eye=new T.PerspectiveCamera()
  const distance=Math.min(q.d*.84,Math.max(2.4,q.w*.75))

  function render(yaw,pitch,pixelsPerUnit){
    if(!district)return
    const density=Math.min(900/q.w,440/3.1,Math.max(36,pixelsPerUnit*1.35))
    const width=Math.ceil(density*q.w),height=Math.ceil(density*3.1)
    if(!dirty&&yaw===lastYaw&&pitch===lastPitch&&width===target.width&&height===target.height)return
    target.setSize(width,height)
    // An asymmetric frustum maps the four window corners onto the render
    // target. Sliding the eye with the cutaway changes the view through each
    // mullion without changing the model, camera or editor hit targets.
    const x=Math.sin(yaw)*q.w*.46
    const y=1.62+Math.sin(pitch-.54)*1.3
    const [X,Z]=world(q,x,pane.position.z+distance)
    eye.position.set(...districtPosition(X,y,Z,q.i))
    eye.rotation.y=q.a
    eye.near=distance*scale
    eye.far=550
    eye.fov=T.MathUtils.radToDeg(2*Math.atan(1.55/distance))
    eye.setViewOffset(q.w,3.1,-x,y-pane.position.y,q.w,3.1)
    eye.updateMatrixWorld()
    try{
      renderer.shadowMap.autoUpdate=false
      district.render(eye,target)
    }finally{
      renderer.shadowMap.autoUpdate=autoUpdate
    }
    lastYaw=yaw;lastPitch=pitch;dirty=false
  }
  return {render,dispose(){
    disposed=true
    scene.remove(pane)
    pane.geometry.dispose()
    pane.material.dispose()
    target?.dispose()
    district?.dispose()
  }}
}
