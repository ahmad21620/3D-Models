import * as T from 'three'
import {behindSlab} from './slabVisibility.js'

// Static, opaque batches only. Unchanged instance order keeps coplanar
// tie-breaking stable. Textured joinery retains the original instance ID
// used by its material. Each run is a contiguous slice of the input.
export function spatialBatches(group,site=false,indoor=false){
 const batches=[],beds=[]
 const m=new T.Matrix4(),tmp=new T.Box3()
 group.traverse(o=>{
   if(o.userData.bedBounds)beds.push(o)
   if(site&&!o.userData.siteBatch)return
   if(!o.isInstancedMesh||o.count<48||!o.instanceColor||!o.material.isMeshStandardMaterial||
      o.material.transparent||o.name||o.material.userData.finishID!=null)return
   // Leave small indoor batches alone. The extra upload can cost more
   // than drawing every instance when the whole batch is under 3k triangles.
   if(indoor&&o.count*(o.geometry.index?.count||o.geometry.attributes.position.count)<=9000)return
   const finishes=o.geometry.attributes.finishIndex
   if(finishes&&!indoor&&o.parent.name!=='Roof terrace')return
   const matrices=o.instanceMatrix,colors=o.instanceColor
   // Carry the original instance number through compaction. The high
   // bits select the grain origin, the low four bits are the finish.
   let packed
   if(finishes){
     packed=Float32Array.from(finishes.array,(id,j)=>j*16+id)
     o.material.defines={...o.material.defines,KEEP_GRAIN:1}
   }
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   if(!o.boundingSphere)o.computeBoundingSphere()
   const count=o.count,runs=[]
   const size=indoor?4:o.geometry.index?.count>100?8:20
   for(let a=0;a<count;a+=size){
     const b=Math.min(count,a+size),bounds=new T.Box3()
     for(let i=a;i<b;i++){
       o.getMatrixAt(i,m)
       bounds.union(tmp.copy(o.geometry.boundingBox).applyMatrix4(m))
     }
     runs.push({a,b,bounds,active:true})
   }
   matrices.setUsage(T.DynamicDrawUsage)
   colors.setUsage(T.DynamicDrawUsage)
   // A previous draw may still be reading its instance data on the GPU.
   // Cycle four pairs only when the visible set changes. Keep each pair
   // on the owning geometry so Three uploads it during warm-up and frees
   // it on disposal, even if it is not the mesh's last active pair.
   const slots=[]
   for(let i=0;i<4;i++){
     const matrix=i?matrices.clone():matrices,color=i?colors.clone():colors
     const key='batch'+o.id+'_'+i
     o.geometry.setAttribute(key+'Matrix',matrix)
     o.geometry.setAttribute(key+'Color',color)
     const finish=packed&&new T.InstancedBufferAttribute(packed.slice(),1).setUsage(T.DynamicDrawUsage)
     if(finish){
       o.geometry.setAttribute(key+'Finish',finish)
       if(!i)o.geometry.setAttribute('finishIndex',finish)
     }
     slots.push({matrix,color,finish})
   }
   batches.push({o,packed,base:o.parent.userData.slabBase,runs,slots,activeSlot:0,pose:matrices.array.slice(),tint:colors.array.slice()})
 })
 const vp=new T.Matrix4(),f=new T.Frustum()
 return function update(projection,all=false,eye,level,closed=false){
   for(const tree of beds){
     const {bedBounds,slabBase}=tree.userData
     if(!all)f.setFromProjectionMatrix(vp.multiplyMatrices(projection,tree.matrixWorld))
     tree.visible=all||(!closed&&f.intersectsBox(bedBounds)&&!behindSlab(bedBounds,slabBase,eye,level))
   }
   for(const batch of batches){
     const {o,runs,pose,tint,slots}=batch
     if(!all){
       let parent=o
       while(parent&&parent.visible)parent=parent.parent
       if(parent)continue
       f.setFromProjectionMatrix(vp.multiplyMatrices(projection,o.matrixWorld))
     }
     let dirty=false
     for(const r of runs){
       const visible=all||f.intersectsBox(r.bounds)&&
         (batch.base==null||!eye||!behindSlab(r.bounds,batch.base,eye,level))
       if(r.active!==visible){r.active=visible;dirty=true}
     }
     if(!dirty)continue
     batch.activeSlot=(batch.activeSlot+1)%slots.length
     const {matrix:m,color:c,finish}=slots[batch.activeSlot]
     o.instanceMatrix=m
     o.instanceColor=c
     let n=0
     for(const {a,b,active} of runs)if(active){
       m.array.set(pose.subarray(a*16,b*16),n*16)
       c.array.set(tint.subarray(a*3,b*3),n*3)
       if(finish)finish.array.set(batch.packed.subarray(a,b),n)
       n+=b-a
     }
     if(finish){
       o.geometry.setAttribute('finishIndex',finish)
       if(n){
         finish.clearUpdateRanges();finish.addUpdateRange(0,n)
         finish.needsUpdate=true
       }
     }
     o.count=n
     if(n){
       m.clearUpdateRanges();c.clearUpdateRanges()
       m.addUpdateRange(0,n*16);c.addUpdateRange(0,n*3)
       m.needsUpdate=c.needsUpdate=true
     }
   }
 }
}

// Restrict only submission, never the projection that shades the image.
// Transform the full clip rectangle to the exact same scissored pixels
// used by the colour pass. Keep two additional pixels on every edge.
const mask=new T.Matrix4()
export function cropProjection(vp,target){
   const {width:w,height:h,scissor:{x,y,z}}=target
   const height=target.scissor.w
   mask.set(w/(z+4),0,0,(w-2*x-z)/(z+4),
     0,h/(height+4),0,(h-2*y-height)/(height+4),
     0,0,1,0,0,0,0,1)
   vp.premultiply(mask)
}
export function apertureCull(root){
 const frustum=new T.Frustum(),removed=[]
 // A sphere around a roadside strip can reach across the entire street.
 // Use the full canopy before thinning, expanded for leaf growth and wind.
 const vegetation=[]
 root.updateMatrixWorld(true)
 root.traverse(o=>{
   if(o.name!=='sprays'&&o.name!=='verge'&&!o.userData.vegetation||o.name==='sward')return
   if(!o.isMesh)return
   const padding=o.userData.crown?.size*.22||0
   vegetation.push({o,bounds:new T.Box3().setFromObject(o).expandByScalar(.24+padding)})
 })
 const restore=()=>{for(const o of removed)o.visible=true;removed.length=0}
 return function aperture(vp,target){
   if(target.scissorTest)cropProjection(vp,target)
   frustum.setFromProjectionMatrix(vp)
   for(const {o,bounds} of vegetation){
     if(o.visible&&!frustum.intersectsBox(bounds)){
       removed.push(o)
       o.visible=false
     }
   }
   if(!target.scissorTest)return restore
   root.traverseVisible(o=>{
     if(o.isMesh&&o.frustumCulled&&!frustum.intersectsObject(o)){
       removed.push(o)
       o.visible=false
     }
   })
   return restore
 }
}
