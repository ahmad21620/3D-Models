import * as T from 'three'
import {cropProjection} from './spatialBatches.js'

// Bucket each triangle once. Tree positions are the centre of the stem,
// not the corner of the card. Include the horizontal offset at every yaw.
// A bucket can extend past its cell, so test its actual union, not the grid.
export function valleyStream(mesh,trees){
 const g=mesh.geometry,{position,detail}=g.attributes
 const index=g.index.setUsage(T.DynamicDrawUsage),out=index.array
 const grid=new Map()
 for(let i=0;i<out.length;i+=3){
   const id=out[i]
   const key=Math.floor(position.getX(id)/18)*32+Math.floor(position.getZ(id)/18)
   if(!grid.has(key))grid.set(key,{bounds:new T.Box3(),list:[],visible:false})
   const {bounds,list}=grid.get(key)
   for(let j=i;j<i+3;j++){
     const v=out[j],x=position.getX(v),y=position.getY(v),z=position.getZ(v)
     const r=trees?Math.abs(detail.getX(v)):0
     bounds.min.set(Math.min(bounds.min.x,x-r),Math.min(bounds.min.y,y),Math.min(bounds.min.z,z-r))
     bounds.max.set(Math.max(bounds.max.x,x+r),Math.max(bounds.max.y,y),Math.max(bounds.max.z,z+r))
     list.push(v)
   }
 }
 const cells=Array.from(grid.values())
 for(const c of cells){
   c.bounds.expandByScalar(.04)
   c.list=out.constructor.from(c.list)
 }
 return function select(frustum){
   let changed=false
   for(const c of cells){
     const visible=!frustum||frustum.intersectsBox(c.bounds)
     if(c.visible!==visible){c.visible=visible;changed=true}
   }
   if(changed){
     let size=0
     for(const c of cells)if(c.visible){
       out.set(c.list,size)
       size+=c.list.length
     }
     index.clearUpdateRanges()
     if(size){index.addUpdateRange(0,size);index.needsUpdate=true}
     g.setDrawRange(0,size)
   }
   mesh.visible=g.drawRange.count>0&&cells.some(c=>c.visible)
 }
}

// Each mirror has its own oblique camera and crop. Gather before Three
// updates the index buffers, including when a reflection opens the frame.
export function valleyViews(scene,streams){
 const previous=scene.onBeforeRender
 const vp=new T.Matrix4(),frustum=new T.Frustum()
 const canvas={scissor:new T.Vector4()}
 scene.onBeforeRender=function(renderer,scene,camera,target){
   previous.call(this,renderer,scene,camera,target)
   vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   if(target?.scissorTest)cropProjection(vp,target)
   else if(!target&&renderer.getScissorTest()){
     canvas.width=renderer.domElement.width
     canvas.height=renderer.domElement.height
     renderer.getScissor(canvas.scissor).multiplyScalar(renderer.getPixelRatio())
     cropProjection(vp,canvas)
   }
   frustum.setFromProjectionMatrix(vp)
   for(const select of streams)select(frustum)
 }
}
