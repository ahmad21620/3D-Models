import * as T from 'three'
import {world} from './plans'
import {makeDistrict} from './districtWorld'
import {scale,districtPosition,eyeHeight} from './site'
import {hasWindow,rearPlane,glazing} from './enclosure'

// The cutaway sees the same aperture as Walk. Interior and basement
// back walls are already closed by the partition, with no second panel.
export function editorVista(scene,renderer,q,time,invalidate){
  if(!hasWindow(q))return null
  const {center,yaw,width:span}=rearPlane(q)
  const {sill,head}=glazing,H=head-sill
  const pane=new T.Mesh(new T.PlaneGeometry(span,H),new T.MeshBasicMaterial())
  pane.rotation.y=yaw
  pane.position.set(0,(sill+head)/2,center)
  scene.add(pane)

  let dirty=true,disposed=false,lastYaw,lastPitch
  const {autoUpdate}=renderer.shadowMap
  const district=makeDistrict(renderer,time,()=>{
    if(!disposed){dirty=true;invalidate()}
  })
  renderer.shadowMap.autoUpdate=autoUpdate
  const target=new T.WebGLRenderTarget(1,1)
  pane.material.map=target.texture
  const eye=new T.PerspectiveCamera()
  const distance=Math.min(q.d*.84,Math.max(2.4,q.w*.75))

  function render(turn,pitch,pixelsPerUnit){
    const density=Math.min(900/span,440/H,Math.max(36,pixelsPerUnit*1.35))
    const width=Math.ceil(density*span),height=Math.ceil(density*H)
    if(!dirty&&turn===lastYaw&&pitch===lastPitch&&width===target.width&&height===target.height)return
    target.setSize(width,height)
    const x=Math.sin(turn)*span*.46
    const y=eyeHeight+Math.sin(pitch-.54)*1.3
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const [X,Z]=world(q,x*c+distance*s,center+distance*c-x*s)
    eye.position.set(...districtPosition(X,y,Z,q.i))
    eye.rotation.y=q.a+yaw
    eye.near=(distance-.01)*scale
    eye.far=550
    eye.fov=T.MathUtils.radToDeg(2*Math.atan(H*.5/distance))
    eye.setViewOffset(span,H,-x,y-pane.position.y,span,H)
    eye.updateMatrixWorld()
    try{
      renderer.shadowMap.autoUpdate=false
      district.render(eye,target)
    }finally{
      renderer.shadowMap.autoUpdate=autoUpdate
    }
    lastYaw=turn;lastPitch=pitch;dirty=false
  }
  return {render,dispose(){
    disposed=true
    scene.remove(pane)
    pane.geometry.dispose()
    pane.material.dispose()
    target.dispose()
    district.dispose()
  }}
}
