import * as T from 'three'
import {makeDistrict} from './districtWorld'
import {plots} from './model'

// Each studio occupies the south-facing window bay of the eastern wing.
// Clip at the outer face of the glass so the house cannot obscure its own view.
// The existing studio shader applies time of day to this daylight render.
export function homeVista(renderer,refresh){
 let dirty=true,lastRoom,lastAz,lastEl
 const district=makeDistrict(renderer,1,()=>{dirty=true;refresh()},0,true)
 const target=new T.WebGLRenderTarget(1,1)
 const eye=new T.PerspectiveCamera()
 const width=4.09,height=2.69,distance=3.45
 function draw(room,az,el,density){
   const w=Math.min(708,Math.max(180,Math.ceil(width*density*1.25)))
   if(!dirty&&room===lastRoom&&az===lastAz&&el===lastEl&&w===target.width)return target.texture
   target.setSize(w,Math.ceil(w*height/width))
   const [x,z]=plots[room+1]
   const lateral=-Math.sin(az)*1.95
   const y=1.62+Math.sin(el-.54)*1.3
   eye.position.set(x+4-lateral,.26+y,z+5.68-distance)
   eye.rotation.y=Math.PI
   eye.near=distance
   eye.far=540
   eye.fov=T.MathUtils.radToDeg(2*Math.atan(height*.5/distance))
   eye.setViewOffset(width,height,-lateral,y-1.355,width,height)
   eye.updateMatrixWorld()
   district.render(eye,target)
   lastRoom=room;lastAz=az;lastEl=el;dirty=false
   return target.texture
 }
 return {draw,dispose(){target.dispose();district.dispose()}}
}
