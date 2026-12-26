import assert from 'node:assert/strict'
import * as T from 'three'
import {portalScissor} from '../src/obsidian/portalScissor.js'

// A pixel whose ray crosses the window or door must survive the crop,
// including oblique angles and views right up against the window.
const crop=portalScissor()
const door=new T.Box3(new T.Vector3(-1,0,2.88),new T.Vector3(1,3.3,3.12))
const glass=new T.Box3(new T.Vector3(-2,0,-3.12),new T.Vector3(2,3.3,-2.88))
const side=new T.Box3(new T.Vector3(5.84,.29,-2.56),new T.Vector3(6,2.855,2.56))
const vp=new T.Matrix4(),ray=new T.Ray(),hit=new T.Vector3()
let checked=0,viaSide=0
for(const [width,height] of [[1366,768],[390,844]]){
 const camera=new T.PerspectiveCamera(73,width/height,.055,1000)
 const target={width,height,scissor:new T.Vector4()}
 for(const z of [-2.95,0,2.7,3])for(let i=0;i<32;i++){
   camera.position.set(.5,1.62,z)
   camera.rotation.set(.41*Math.sin(i),i*Math.PI/16,0,'YXZ')
   camera.updateMatrixWorld()
   vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   const visible=crop(target,vp,door,glass,side)
   const {x,y,z:w,w:h}=target.scissor
   for(let u=1;u<width;u+=43)for(let v=1;v<height;v+=41){
     ray.origin.set(2*u/width-1,2*v/height-1,-1).unproject(camera)
     ray.direction.subVectors(ray.origin,camera.position).normalize()
     if(!ray.intersectBox(door,hit)&&!ray.intersectBox(glass,hit)){
       if(!ray.intersectBox(side,hit))continue
       viaSide++
     }
     checked++
     assert.ok(visible&&u>=x&&u<=x+w&&v>=y&&v<=y+h)
   }
 }
}
assert.ok(checked-viaSide>1000&&viaSide>100)
console.log(checked,'visible rays retained during doorway and window turns')
