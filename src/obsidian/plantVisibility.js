// Full clump height in drawing-buffer pixels at the end of the fade.
// Fine stalks have a much smaller projected width than the leafy cards.
export const plantPixels=[4.75,4.75,2.4,1.9,1.65]

// Retain the immutable plant records and the exact artist-specified draw order.
// A bed often straddles the camera or a narrow window. Reject the whole bed
// first, then test individual wind envelopes against just the crossing planes.
// The same 12-float GPU buffer serves every view, including a full restore.
export function plantVisibility(bounds,records,stream){
 const count=records.length/12
 const indices=Uint32Array.from({length:count},(_,i)=>i)
 const planes=new Float64Array(6*4)
 let length=count
 return function select(frustum,eye,range=Infinity){
   let end=0
   if(frustum)for(const {normal:{x,y,z},constant} of frustum.planes){
     const {min,max}=bounds
     const nearest=x*(x<0?max.x:min.x)+y*(y<0?max.y:min.y)+z*(z<0?max.z:min.z)+constant
     if(nearest>=0)continue
     // Bound the stem, curled blade, widest rotated card and gust. The
     // vertical extent is asymmetric because the root stays at ground.
     const reach=Math.abs(x)+Math.abs(z)
     planes[end++]=x
     planes[end++]=z
     planes[end++]=constant+.04*reach+(y<0?-.03*y:.012*y)
     planes[end++]=1.06*reach+Math.max(0,1.66*y)
   }
   const restrict=frustum&&eye&&Number.isFinite(range)
   if(!end&&!restrict&&length===count)return count
   let n=0,first=count
   plants:for(let i=0;i<count;i++){
     const a=i*12
     for(let j=0;j<end;j+=4){
       if(planes[j]*records[a]+planes[j+1]*records[a+1]+planes[j+2]+planes[j+3]*records[a+2]<0)continue plants
     }
     // The vertex shader collapses the entire clump about its root below
     // this size. Keep a margin against CPU/GPU rounding at the endpoint.
     if(restrict){
       const x=records[a]-eye.x,z=records[a+1]-eye.z,limit=range*records[a+2]+.01
       if(x*x+z*z+eye.y*eye.y>limit*limit)continue
     }
     if(indices[n]!==i){
       indices[n]=i
       if(n<first)first=n
       for(let j=0;j<12;j++)stream.array[n*12+j]=records[a+j]
     }
     n++
   }
   // A previous selection may not yet have been drawn (scissor, empty
   // count, or a hidden parent). Preserve pending ranges until upload.
   if(first<n){
     const prior=stream.updateRanges[0]
     const start=prior?Math.min(first*12,prior.start):first*12
     const stop=prior?Math.max(n*12,prior.start+prior.count):n*12
     stream.clearUpdateRanges()
     stream.addUpdateRange(start,stop-start)
     stream.needsUpdate=true
   }
   length=n
   return n
 }
}
