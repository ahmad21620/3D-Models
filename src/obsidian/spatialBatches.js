import {treeRanges} from './treeVisibility.js'
import {wallOcclusion} from './wallOcclusion.js'
import * as T from 'three'
import {rise} from './plans.js'
import {floorBounds} from './site.js'
import {behindSlab} from './slabVisibility.js'

// Static, opaque batches only. Unchanged instance order keeps coplanar
// tie-breaking stable. Textured joinery retains the original instance ID
// used by its material. Each run is a contiguous slice of the input.
export function spatialBatches(group,site=false,indoor=false){
 const batches=[],beds=[],trees=[]
 const walls=indoor&&group.userData.walls&&wallOcclusion(group.userData.walls)
 if(site||walls)group.updateWorldMatrix(true,true)
 const m=new T.Matrix4(),tmp=new T.Box3()
 group.traverse(o=>{
   if(site&&o.userData.branchRuns)trees.push({mesh:o,select:treeRanges(o)})
   if(o.userData.bedBounds)beds.push(o)
   if(site&&!o.userData.siteBatch)return
   if(!o.isInstancedMesh||o.material.transparent||o.material.userData.finishID!=null)return
   // Only opt in uncoloured streams whose shaders have a stable source
   // index (paving) or use the transform itself for UV phase (bark).
   const siteRun=site&&o.userData.siteRun
   if(!siteRun&&(o.count<(indoor?8:48)||!o.instanceColor||!o.material.isMeshStandardMaterial||o.name))return
   // Leave small indoor batches alone. The extra upload can cost more
   // than drawing every instance when the whole batch is under 3k triangles.
   if(indoor&&o.count*(o.geometry.index?.count||o.geometry.attributes.position.count)<=9000)return
   const finishes=o.geometry.attributes.finishIndex
   if(finishes&&!indoor&&o.parent.name!=='Roof terrace')return
   // The wall depth estimate is derived from the same partitions that
   // support the room's panels. Keep those boxes in the hardware depth
   // test. At a grazing angle a slat behind a return can still cover
   // individual MSAA samples. Frustum rejection remains valid.
   const wallLining=indoor&&o.parent.userData.finishRoom&&!o.userData.interiorContents&&o.geometry.type==='BoxGeometry'
   const matrices=o.instanceMatrix
   // A single-colour batch can keep its original attribute permanently
   // bound. Only differing tints need matching dynamic buffers.
   const colors=o.instanceColor?.array.some((v,i,a)=>v!==a[i%3])?o.instanceColor:null
   // Carry the original instance number through compaction. The high
   // bits select the grain origin, the low four bits are the finish.
   let packed
   if(finishes){
     // WebGL converts unnormalized shorts exactly to floats. Keep
     // the wider representation when the packed finish and grain ID
     // would exceed 16 bits.
     const IDs=finishes.count<=4096?Uint16Array:Float32Array
     packed=IDs.from(finishes.array,(id,j)=>j*16+id)
     o.material.defines={...o.material.defines,KEEP_GRAIN:1}
   }
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   if(!o.boundingSphere)o.computeBoundingSphere()
   const count=o.count,runs=[]
   const cost=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
   const size=siteRun||(indoor?(o.count<48||cost>=80?2:4):cost>=80?4:cost>33?8:20)
   for(let a=0;a<count;a+=size){
     const b=Math.min(count,a+size),bounds=new T.Box3()
     for(let i=a;i<b;i++){
       o.getMatrixAt(i,m)
       bounds.union(tmp.copy(o.geometry.boundingBox).applyMatrix4(m))
     }
     // Both wind axes and the vertical tip offset are smaller than
     // this margin at maximum gust. Do not clip the animated tips.
     if(siteRun&&o.userData.vegetation)bounds.expandByScalar(.24)
     const floor=site?floorBounds(tmp.copy(bounds).applyMatrix4(o.matrixWorld)):
       walls?bounds.clone().applyMatrix4(o.matrixWorld):bounds
     runs.push({a,b,bounds,floor,active:true})
   }
   matrices.setUsage(T.DynamicDrawUsage)
   colors?.setUsage(T.DynamicDrawUsage)
   // A previous draw may still be reading its instance data on the GPU.
   // Cycle four pairs only when the visible set changes. Keep each pair
   // on the owning geometry so Three uploads it during warm-up and frees
   // it on disposal, even if it is not the mesh's last active pair.
   const attribute=finishes?'finishIndex':'segmentID'
   if(!finishes)packed=o.geometry.attributes.segmentID?.array
   const slots=[]
   for(let i=0;i<4;i++){
     const matrix=i?matrices.clone():matrices,color=i?colors?.clone():colors
     const key='batch'+o.id+'_'+i
     o.geometry.setAttribute(key+'Matrix',matrix)
     if(color)o.geometry.setAttribute(key+'Color',color)
     const finish=packed&&new T.InstancedBufferAttribute(packed.slice(),1).setUsage(T.DynamicDrawUsage)
     if(finish){
       o.geometry.setAttribute(key+'Finish',finish)
       if(!i)o.geometry.setAttribute(attribute,finish)
     }
     slots.push({matrix,color,finish,mask:site?new Uint8Array(runs.length).fill(1):null,count})
   }
   batches.push({o,packed,attribute,wallLining,base:site?0:o.parent.userData.slabBase,runs,slots,lastWrite:0,pose:matrices.array.slice(),tint:colors?.array.slice()})
 })
 const vp=new T.Matrix4(),f=new T.Frustum()
 // At grazing angles a clipped facade can leave partial samples
 // along the viewport edge. Keep these runs in the depth test.
 const corner=new T.Vector3()
 function crossesSide(bounds){
   for(let j=0;j<2;j++){
     const plane=f.planes[j],{x,y,z}=plane.normal,{min,max}=bounds
     corner.set(x<0?max.x:min.x,y<0?max.y:min.y,z<0?max.z:min.z)
     if(plane.distanceToPoint(corner)<.04)return true
   }
   return false
 }
 // The projecting floor above the mezzanine is only 34 mm thick.
 // From far outside, grazing samples can see slivers through its seams.
 // Keep low furniture behind this cap for the hardware depth test when
 // the ray to any part of the run rises less than one metre in eight.
 function grazingCap(box,eye){
   if(box.min.y>.36)return false
   const x=Math.max(Math.abs(box.min.x-eye.x),Math.abs(box.max.x-eye.x))
   const z=Math.max(Math.abs(box.min.z-eye.z),Math.abs(box.max.z-eye.z))
   const range=8*(rise[3]-eye.y)
   return x*x+z*z>range*range
 }
 return function update(projection,all=false,eye,level,closed=false){
   if(walls)walls.prepare(all?null:eye)
   if(trees.length){
     // All procedural wood and shoots are in absolute district units.
     if(!all)f.setFromProjectionMatrix(projection)
     for(const {mesh,select} of trees)if(all||mesh.visible)select(all?null:f,eye,level)
   }
   for(const tree of beds){
     const {bedBounds,slabBase}=tree.userData
     if(!all)f.setFromProjectionMatrix(vp.multiplyMatrices(projection,tree.matrixWorld))
     tree.visible=all||(!closed&&f.intersectsBox(bedBounds)&&!behindSlab(bedBounds,slabBase,eye,level))
   }
   for(const batch of batches){
     const {o,runs,pose,tint,slots,attribute}=batch
     if(!all){
       let parent=o
       while(parent&&parent.visible)parent=parent.parent
       if(parent)continue
       f.setFromProjectionMatrix(vp.multiplyMatrices(projection,o.matrixWorld))
     }
     // The projecting floors meet the mezzanine ceiling with only
     // 40 mm of clearance. Keep the upper interior for grazing MSAA
     // samples when the overhang is in view. Frustum tests still apply.
     const overhang=!site&&level===2&&batch.base>rise[level]
     const slab=eye&&batch.base!=null&&!overhang
     const thinCap=slab&&!site&&level===1&&batch.base===rise[3]
     let dirty=false
     for(const r of runs){
       const visible=all||f.intersectsBox(r.bounds)&&
         (!slab||!behindSlab(r.floor,batch.base,eye,level)||!site&&crossesSide(r.bounds)||thinCap&&grazingCap(r.floor,eye))&&(!walls||batch.wallLining||!walls.hides(r.floor))
       if(r.active!==visible){r.active=visible;dirty=true}
     }
     if(!dirty)continue
     // The main and reflected cameras alternate within a frame. Rebind
     // a matching immutable stream instead of uploading both every time.
     // Compare all runs so a mask collision cannot change the image.
     const cached=site&&slots.find(s=>runs.every((r,i)=>+r.active===s.mask[i]))
     if(!cached)batch.lastWrite=(batch.lastWrite+1)%slots.length
     const slot=cached||slots[batch.lastWrite]
     const {matrix:m,color:c,finish}=slot
     o.instanceMatrix=m
     if(c)o.instanceColor=c
     if(finish)o.geometry.setAttribute(attribute,finish)
     if(cached){o.count=slot.count;continue}
     if(site)for(let i=0;i<runs.length;i++)slot.mask[i]=+runs[i].active
     let n=0
     for(const {a,b,active} of runs)if(active){
       m.array.set(pose.subarray(a*16,b*16),n*16)
       if(c)c.array.set(tint.subarray(a*3,b*3),n*3)
       if(finish)finish.array.set(batch.packed.subarray(a,b),n)
       n+=b-a
     }
     o.count=slot.count=n
     if(n){
       if(finish){
         finish.clearUpdateRanges();finish.addUpdateRange(0,n)
         finish.needsUpdate=true
       }
       m.clearUpdateRanges();m.addUpdateRange(0,n*16)
       m.needsUpdate=true
       if(c){
         c.clearUpdateRanges();c.addUpdateRange(0,n*3)
         c.needsUpdate=true
       }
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
