import * as T from 'three'

// For a closed room, bound all possible sight lines through the door and
// window in clip space. Intersect each edge with the near plane before the
// perspective divide, including when the viewer stands in the doorway.
export function portalScissor(){
 const corners=Array.from({length:8},()=>new T.Vector4())
 const point=new T.Vector4()
 let left,right,bottom,top
 function include(p){
   if(p.w<=0)return
   const x=p.x/p.w,y=p.y/p.w
   left=Math.min(left,x);right=Math.max(right,x)
   bottom=Math.min(bottom,y);top=Math.max(top,y)
 }
 function opening(box,vp){
   const {min,max}=box
   for(let i=0;i<8;i++){
     const v=corners[i].set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z,1).applyMatrix4(vp)
     if(v.z>=-v.w)include(v)
   }
   for(let i=0;i<8;i++)for(let bit=1;bit<8;bit*=2){
     if(i&bit)continue
     const a=corners[i],b=corners[i|bit],u=a.z+a.w,v=b.z+b.w
     if((u<0)!==(v<0))include(point.lerpVectors(a,b,u/(u-v)))
   }
 }
 return (target,vp,door,windowBox)=>{
   left=bottom=1;right=top=-1
   if(door)opening(door,vp)
   if(windowBox)opening(windowBox,vp)
   const {width:w,height:h}=target
   const x=Math.max(0,Math.floor((left+1)*w*.5)-3)
   const y=Math.max(0,Math.floor((bottom+1)*h*.5)-3)
   const r=Math.min(w,Math.ceil((right+1)*w*.5)+3)
   const t=Math.min(h,Math.ceil((top+1)*h*.5)+3)
   if(r<=x||t<=y)return false
   target.scissor.set(x,y,r-x,t-y)
   target.scissorTest=true
   return true
 }
}
