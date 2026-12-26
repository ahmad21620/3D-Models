import * as T from 'three'

// Static, opaque batches only. Unchanged instance order keeps coplanar
// tie-breaking stable. Never repack shaders that derive UVs from instance ID.
// Each run is a contiguous slice, usually the parts of one piece of joinery.
export function spatialBatches(group,site=false){
 const batches=[]
 const m=new T.Matrix4(),tmp=new T.Box3()
 group.traverse(o=>{
   if(site&&!o.userData.siteBatch)return
   if(!o.isInstancedMesh||o.count<48||!o.instanceColor||!o.material.isMeshStandardMaterial||
     o.material.transparent||o.geometry.attributes.finishIndex||o.name||o.material.userData.finishID!=null)return
   const matrices=o.instanceMatrix,colors=o.instanceColor
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   if(!o.boundingSphere)o.computeBoundingSphere()
   const count=o.count,runs=[]
   const size=o.geometry.index?.count>100?8:20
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
     slots.push({matrix,color})
   }
   batches.push({o,runs,slots,activeSlot:0,pose:matrices.array.slice(),tint:colors.array.slice()})
 })
 const vp=new T.Matrix4(),f=new T.Frustum()
 return function update(projection,all=false){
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
       const visible=all||f.intersectsBox(r.bounds)
       if(r.active!==visible){r.active=visible;dirty=true}
     }
     if(!dirty)continue
     batch.activeSlot=(batch.activeSlot+1)%slots.length
     const {matrix:m,color:c}=slots[batch.activeSlot]
     o.instanceMatrix=m
     o.instanceColor=c
     let n=0
     for(const {a,b,active} of runs)if(active){
       m.array.set(pose.subarray(a*16,b*16),n*16)
       c.array.set(tint.subarray(a*3,b*3),n*3)
       n+=b-a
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
 const restore=()=>{for(const o of removed)o.visible=true;removed.length=0}
 return function aperture(vp,target){
   if(!target.scissorTest)return restore
   cropProjection(vp,target)
   frustum.setFromProjectionMatrix(vp)
   root.traverseVisible(o=>{
     if(o.isMesh&&o.frustumCulled&&!frustum.intersectsObject(o)){
       removed.push(o)
       o.visible=false
     }
   })
   return restore
 }
}
