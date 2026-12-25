import {steel,veneer,powder,concrete} from './finishLibrary'
// Stair openings and steps use the same end planes on every floor.
// Fourteen equal rises connect the platform to each finished landing.
// The collision ramp interpolates the same endpoints for a steady eye.
export const stair={rear:8.25,landing:11.2,front:17.9,openingEnd:17.91,halfWidth:2.27,treads:13}
export const treadTop=(H,s,j)=>(s<0?0:2*H)-s*(j+1)*H/(stair.treads+1)

export function balusters(b,H){
 const run=stair.front-stair.landing
 for(const s of [-1,1]){
   const y=H*(s<0?.5:1.5)+.95
   b(steel('#bb8956'),s*.09,y,(stair.front+stair.landing)*.5,.088,.07,Math.hypot(run,H),0,-s*Math.atan(H/run))
   for(let j=0;j<stair.treads;j++){
     const f=(j+.5)/stair.treads
     const foot=treadTop(H,s,j)
     const rail=H*(s<0?f:2-f)+.95
     const z=stair.front-run*f
     b(powder('#292a2a'),s*.09,(rail+foot)*.5,z,.044,rail-foot,.045)
     b(steel('#8d6c48'),s*.09,foot+.014,z,.082,.028,.089)
   }
 }
}

export function flightGeometry(b,H){
 const {rear,landing,front,openingEnd,halfWidth,treads}=stair
 const depth=(front-landing)/treads,rise=H/(treads+1)
 b(concrete('#b7aa93'),0,H-.1,(rear+landing)/2,halfWidth*2,.2,landing-rear)
 for(const s of [-1,1]){
   for(let j=0;j<treads;j++){
     const z1=j?front-j*depth:openingEnd,z0=front-(j+1)*depth
     const y=treadTop(H,s,j)
     const x=s*halfWidth/2
     // Adjacent risers meet on the horizontal edge. A thin underside
     // flange stops short of the adjoining rise instead of overlapping it.
     const h=rise
     // A rebated nosing replaces the leading strip, so it cannot flicker.
     const edge=s<0?z1-.023:z0+.023
     b(veneer('#775039'),x,y-h-.035,(z0+z1)/2,halfWidth-.012,.07,z1-z0-.012)
     b(veneer('#a67a52'),x,y-(h+.018)/2,(z0+z1)/2,halfWidth,h-.018,z1-z0)
     b(veneer('#a67a52'),x,y-.009,(z0+z1)/2+s*.023,halfWidth,.018,z1-z0-.046)
     b(steel('#dab991'),x,y-.009,edge,halfWidth,.018,.046)
   }
 }
 // The last riser closes the return at the upper floor.
 b(veneer('#8c684f'),halfWidth/2,2*H-rise*.5,openingEnd-.014,halfWidth,rise,.028)
}
