import * as T from 'three'
import {local} from './plans'
import {viewWidth} from './enclosure'

// Between the landing and the exit every ray to another room must pass
// between the two side returns. Widen the gate past both inner faces.
// Use the far side of the box so even a grazing ray can keep the batch.
export function throughFlight(eye,box){
 const flight=eye.flight
 if(!flight||eye.z>=17.6)return true
 const t=(box.max.z-eye.z)/(17.74-eye.z)
 const centre=flight.cx-eye.x
 return t>=1&&box.max.x>=eye.x+(centre-2.36)*t&&box.min.x<=eye.x+(centre+2.36)*t
}

// Reject only boxes wholly outside the two vertical planes through the
// viewer and the jambs. No range test. A viewer crossing the jamb sees both sides.
export function throughDoor(eye,q,box){
 const [x,z]=local(q,eye.x,eye.z)
 const distance=q.d/2-z,half=viewWidth(q)+.04
 if(distance<.22)return true
 const c=Math.cos(q.a),s=Math.sin(q.a)
 let left=false,right=false,front=false
 for(const X of [box.min.x,box.max.x])for(const Z of [box.min.z,box.max.z]){
   const u=(X-eye.x)*c-(Z-eye.z)*s
   const v=(X-eye.x)*s+(Z-eye.z)*c
   if(v>distance-.22)front=true
   if(u*distance>=(-half-x)*v)left=true
   if(u*distance<=(half-x)*v)right=true
 }
 return front&&left&&right
}

// Clip a target segment against the shadow wedge cast by each solid wall.
// The camera and portal are both contained in the wall height. Reject only
// when the union covers the full edge, including both endpoints.
export function covered(walls,eye,x,z,X,Z){
 const ax=x-eye.x,az=z-eye.z,bx=X-eye.x,bz=Z-eye.z
 const spans=[]
 let until=0
 for(const wall of walls){
   let u=wall[0]-eye.x,v=wall[1]-eye.z,p=wall[2]-eye.x,r=wall[3]-eye.z
   let c=u*r-v*p
   // Leave the near clip plane and viewers standing in a jamb alone.
   if(c*c<.09*((u-p)**2+(v-r)**2))continue
   if(c<0){const t=u,h=v;u=p;v=r;p=t;r=h;c=-c}
   let low=0,high=1
   // Three half-spaces. Shrink the region slightly to keep tangent rays.
   for(let j=0;j<3;j++){
     const nx=j===0?-v:j===1?r:r-v,nz=j===0?u:j===1?-p:u-p,k=(j===2?c:0)+.0001
     const a=ax*nx+az*nz-k,b=bx*nx+bz*nz-k
     if(a<0&&b<0){high=-1;break}
     if(a<0)low=Math.max(low,a/(a-b))
     if(b<0)high=Math.min(high,a/(a-b))
   }
   if(high<=low)continue
   if(low<=until)until=Math.max(until,high)
   else spans.push([low,high])
   if(until>=1)return true
 }
 if(!until)return false
 spans.sort((a,b)=>a[0]-b[0])
 for(const [lo,hi] of spans){
   if(lo>until)break
   until=Math.max(until,hi)
 }
 return until>=1
}

export function hidden(walls,eye,{min,max}){
 const x=eye.x<min.x?min.x:eye.x>max.x?max.x:null
 const z=eye.z<min.z?min.z:eye.z>max.z?max.z:null
 return (x!==null||z!==null)&&
   (x===null||covered(walls,eye,x,min.z,x,max.z))&&
   (z===null||covered(walls,eye,min.x,z,max.x,z))
}

export function canSee(walls,eye,q,door,window){
 const [x,z]=local(q,eye.x,eye.z)
 const d=q.d/2
 if(z<-d+.33)return !hidden(walls,eye,window)
 if(z<d-.18)return Math.abs(x)<q.w*.5+.2
 return !hidden(walls,eye,door)
}

// A row of chairs can straddle a jamb even when most individual seats
// are hidden. The four glTF material draws share one visibility decision.
// Keep original indices in storage so a turn or a shadow refresh restores
// exactly the same poses, fabrics and order.
export function chairVisibility(contents){
 const parts=contents.filter(m=>m.userData.model==='task-chair')
 if(!parts.length)return
 const count=parts[0].count,pose=new T.Matrix4(),local=new T.Box3()
 const streams=parts.map(m=>{
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
   local.union(m.geometry.boundingBox)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.instanceColor.setUsage(T.DynamicDrawUsage)
   return {m,matrices:m.instanceMatrix.array.slice(),colors:m.instanceColor.array.slice()}
 })
 const bounds=Array.from({length:count},(_,i)=>{
   parts[0].getMatrixAt(i,pose)
   return local.clone().applyMatrix4(pose.premultiply(parts[0].matrixWorld))
 })
 const active=new Uint8Array(count).fill(1)
 return function select(frustum,eye,walls,all){
   let changed=false
   for(let i=0;i<count;i++){
     const b=bounds[i]
     const show=all||frustum.intersectsBox(b)&&throughFlight(eye,b)&&(!walls||!hidden(walls,eye,b))
     if(active[i]!==+show){active[i]=+show;changed=true}
   }
   if(!changed)return
   for(const {m,matrices,colors} of streams){
     let n=0
     for(let i=0;i<count;i++)if(active[i]){
       m.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),n*16)
       m.instanceColor.array.set(colors.subarray(i*3,i*3+3),n*3)
       n++
     }
     m.count=n
     m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   }
 }
}

export function visibleRooms(world,eye,frustum,occupied,room,seesHall,shadow,height=1.62){
 for(const entry of world.userData.rooms){
   const {q,group,bounds,door,window,contents,sideWindow}=entry
   const own=q===occupied
   const clip=world.userData.walls&&!shadow&&!own&&(height>.08&&height<3.19||eye.flight&&eye.z<17.6)
   const visible=shadow||own||(seesHall&&frustum.intersectsBox(bounds)&&throughFlight(eye,bounds)&&
     (!room||throughDoor(eye,occupied,bounds))&&
     (!clip||!hidden(world.userData.walls,eye,bounds)))
   group.visible=visible
   if(!visible)continue
   const interior=entry.room||group.children[0]
   interior.renderOrder=own?-1:0
   if(!contents.length)continue
   const all=shadow||own||q.open||q.type==='garage'||eye.outside||eye.flight
   // Other closed rooms on the same convex floor face out through their
   // rear windows. Inside the building we see them through their door.
   const side=sideWindow&&frustum.intersectsBox(sideWindow)&&(!clip||!hidden(world.userData.walls,eye,sideWindow))
   const show=all||side||(frustum.intersectsBox(door)&&(!room||throughDoor(eye,occupied,door)))||
     (frustum.intersectsBox(window)&&local(q,eye.x,eye.z)[1]<-q.d*.5)
   const draw=!!show&&(!clip||side||q.open||q.type==='garage'||canSee(world.userData.walls,eye,q,door,window))
   if(draw&&entry.chairs)entry.chairs(frustum,eye,clip&&world.userData.walls,shadow)
   for(const mesh of contents){
     const box=mesh.userData.walkBounds
     mesh.visible=draw&&(shadow||!box||frustum.intersectsBox(box)&&
       throughFlight(eye,box)&&(!room||own||throughDoor(eye,occupied,box))&&(!clip||!hidden(world.userData.walls,eye,box)))
   }
 }
}
