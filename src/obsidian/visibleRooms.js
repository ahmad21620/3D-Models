import {local} from './plans'

// Reject only boxes wholly outside the two vertical planes through the
// viewer and the jambs. No range test. A viewer crossing the jamb sees both sides.
export function throughDoor(eye,q,box){
 const [x,z]=local(q,eye.x,eye.z)
 const distance=q.d/2-z
 if(distance<.22)return true
 const c=Math.cos(q.a),s=Math.sin(q.a)
 let left=false,right=false,front=false
 for(const X of [box.min.x,box.max.x])for(const Z of [box.min.z,box.max.z]){
   const u=(X-eye.x)*c-(Z-eye.z)*s
   const v=(X-eye.x)*s+(Z-eye.z)*c
   if(v>distance-.22)front=true
   if(u*distance>=(-1.04-x)*v)left=true
   if(u*distance<=(1.04-x)*v)right=true
 }
 return front&&left&&right
}

export function visibleRooms(world,eye,frustum,occupied,room,seesHall,shadow){
 for(const entry of world.userData.rooms){
   const {q,group,bounds,door,window,contents}=entry
   const own=q===occupied
   const visible=shadow||own||(seesHall&&frustum.intersectsBox(bounds)&&
     (!room||throughDoor(eye,occupied,bounds)))
   group.visible=visible
   if(!visible)continue
   group.children[0].renderOrder=own?-1:0
   if(!contents.length)continue
   const all=shadow||own||q.open||q.type==='garage'||eye.outside||eye.flight
   // Other closed rooms on the same convex floor face out through their
   // rear windows. Inside the building we see them through their door.
   const show=all||(frustum.intersectsBox(door)&&(!room||throughDoor(eye,occupied,door)))||
     (frustum.intersectsBox(window)&&local(q,eye.x,eye.z)[1]<-q.d*.5)
   for(const mesh of contents)mesh.visible=!!show
 }
}
