import {Box3,DynamicDrawUsage,Matrix4,Vector3} from 'three'
import {floorBounds} from './site.js'
import {behindSlab} from './slabVisibility.js'

// The crown has four linked attributes. Wood has a single index stream.
// Both are stored in branch order, so consecutive records bound a small
// piece of the tree. Never change the vertex data of a shared GLB.
export function treeRanges(mesh){
 const g=mesh.geometry,crown=mesh.userData.crown
 const {position,thinning}=g.attributes
 const streams=crown?[mesh.instanceMatrix,mesh.instanceColor,g.attributes.crown,thinning]:[g.index]
 const records=streams.map(attribute=>{
   attribute.setUsage(DynamicDrawUsage)
   return {attribute,source:attribute.array.slice()}
 })
 const limit=crown?crown.count:g.index.count
 const runs=[],point=new Vector3(),matrix=new Matrix4(),box=new Box3()
 if(crown&&!g.boundingBox)g.computeBoundingBox()
 // Keep the density cutoff on a run boundary. The last part of the array
 // can then be omitted at long range without touching the remaining data.
 for(let a=0;a<limit;){
   const b=crown?Math.min(a+12,a<crown.full?crown.full:limit):Math.min(a+48*3,limit)
   const bounds=new Box3()
   for(let j=a;j<b;j++){
     if(crown){
       mesh.getMatrixAt(j,matrix)
       bounds.union(box.copy(g.boundingBox).applyMatrix4(matrix))
     }else bounds.expandByPoint(point.fromBufferAttribute(position,g.index.getX(j)))
   }
   // The gust moves a tip by <0.13 site units. At the smallest apparent
   // size retained sprays expand by 15.3% about the supporting branch.
   bounds.expandByScalar(.15+(crown?crown.size*.20:0))
   runs.push({a,b,bounds,floor:floorBounds(bounds),visible:true})
   a=b
 }
 let count=limit
 function copy(a,b){
   for(const {attribute,source} of records){
     const size=attribute.itemSize
     attribute.array.set(source.subarray(a*size,b*size),count*size)
   }
   count+=b-a
   if(crown&&a<crown.full)crown.visibleFull+=Math.min(b,crown.full)-a
 }
 return function select(frustum,eye,level){
   const end=crown?crown.limit:limit
   let dirty=false
   for(const r of runs){
     const visible=r.a<end&&(!frustum||frustum.intersectsBox(r.bounds)&&
       (!eye||!behindSlab(r.floor,0,eye,level)))
     if(visible!==r.visible){r.visible=visible;dirty=true}
   }
   if(dirty){
     count=0
     if(crown)crown.visibleFull=0
     // Combine neighbouring runs into one upload span per channel.
     let first=-1
     for(const {a,visible} of runs){
       if(visible){
         if(first<0)first=a
       }else if(first>=0){
         copy(first,a)
         first=-1
       }
     }
     if(first>=0)copy(first,limit)
     if(count)for(const {attribute} of records){
       attribute.clearUpdateRanges()
       attribute.addUpdateRange(0,count*attribute.itemSize)
       attribute.needsUpdate=true
     }
   }
   if(crown)mesh.count=count
   else g.setDrawRange(0,count)
 }
}
