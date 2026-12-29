import {Color,Vector3} from 'three'

const V=Vector3,turn=2.39996323
const radial=a=>new V(Math.cos(a),0,Math.sin(a))
const mix=(p,q,t)=>p.clone().lerp(q,t)
const up=new V(0,1,0)

// The survey controls the roots. Branch growth has its own stream so adding
// a fork, losing a model download or pruning a tree cannot move a neighbour.
export function growTree({x,z,h,species,dx=0,dz=0,radius,bronze=false},sweep,sprout){
 let seed=(Math.imul(Math.round(1000*x),73856093)^Math.imul(Math.round(1000*z),19349663))>>>0
 const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const between=(a,b)=>a+(b-a)*rand()
 const street=species==='avenue',olive=species==='olive',willow=species==='willow'
 const column=species==='poplar',orchard=species==='fruit'
 const phase=between(0,6.28),sway=radial(phase)
 const width=street?h*between(.342,.428):olive?radius*.97:radius*between(.76,.97)
 const ground=olive?.586:-.036
 const trunk=olive?.086:street?between(.16,.209):h*between(.018,.024)
 const shift=street?new V(dx,0,dz).multiplyScalar(between(.62,1.25)):sway.clone().multiplyScalar(width*between(.04,.19))
 const origin=new V(x,ground,z)
 const fork=street?between(1.47,1.86)/h:olive?.21:column?.22:between(.26,.348)
 const baseColor=new Color(olive?(bronze?'#a45932':'#86946b'):willow?'#9ca466':column?'#788e49':orchard?'#7d9149':'#668249')
 baseColor.offsetHSL(between(-.038,.033),between(-.06,.04),between(-.05,.037))
 const boughs=street?9:olive?6:column?10:8
 const drift=between(.02,.057)*width
 const curl=radial(phase+1.57)
 function centre(t){
   const f=t/.86
   return origin.clone().addScaledVector(up,h*t).addScaledVector(shift,f*(1.46-.46*f))
     .addScaledVector(sway,drift*Math.sin(6*f)*Math.min(1,f*3))
     .addScaledVector(curl,drift*.69*Math.sin(11*f)*Math.min(1,f*2))
 }
 const spine=[origin,centre(fork*.18),centre(fork*.47),centre(fork*.78)]
 const radii=[trunk*1.52,trunk*1.05,trunk*.92,trunk*.84]
 // Leave a distinct collar at each insertion. Child paths start on a
 // parent ring centre, including the first branch below the main fork.
 for(let j=0;j<boughs;j++){
   const k=j/boughs
   spine.push(centre(fork+(.833-fork)*k**1.16))
   radii.push(trunk*(.83-.68*k)*between(.94,1.04))
 }
 spine.push(centre(.864))
 radii.push(.009)
 sweep(spine,radii,street?12:olive?8:7)
 if(!olive){
   const n=street?6:4
   for(let j=0;j<n;j++){
     const a=phase+6.28*(j+rand()*.45)/n,d=radial(a)
     const reach=trunk*between(1.65,street?2.54:2.26)
     const knee=origin.clone().addScaledVector(d,reach*.48)
     knee.y=.047
     const foot=origin.clone().addScaledVector(radial(a+.18),reach)
     foot.y=-.026
     sweep([spine[1],knee,foot],[trunk*.57,trunk*.38,.008],street?6:4)
   }
 }

 // A terminal twig carries a fan. Each leaf spray starts on the actual
 // centreline and fans outward around the parent's direction. Store the
 // surface normal of the crown separately from the folded shoot normal.
 function fan(p,angle,rise,length,n,outer){
   const d=radial(angle),axis=d.clone().addScaledVector(up,rise).normalize()
   const tangent=radial(angle+Math.PI*.5)
   const binormal=new V().crossVectors(tangent,axis)
   const t=(p.y-ground)/h,heart=centre(t),reach=p.distanceTo(heart)/width
   const age=between(.81,1.14),roll=between(0,6.28)
   for(let k=0;k<n;k++){
     const a=roll+k*turn
     const dir=axis.clone().addScaledVector(tangent,Math.cos(a)*between(.49,1.4))
       .addScaledVector(binormal,Math.sin(a)*between(.49,1.27)).normalize()
     if(willow)dir.addScaledVector(up,-1.69).normalize()
     if(column)dir.addScaledVector(up,.77).normalize()
     const len=length*between(.72,1.22)
     const radialNormal=p.clone().sub(heart).multiplyScalar(1/width).addScaledVector(dir,.41)
     radialNormal.y+=(t-.618)*2.8
     radialNormal.normalize()
     const sky=Math.min(1,Math.max(.09,.18+.52*reach+.91*(t-.51)+.15*dir.y+between(-.11,.1)))
     const tint=baseColor.clone().multiplyScalar(age*between(.87,1.12))
     const wide=column?.66:willow?.42:olive?.87:between(.79,1.06)
     sprout({p,dir,width:wide*len,length:len,roll:between(-1.48,1.48),tint,sky,normal:radialNormal,
       family:species,thin:!outer&&k%3===2})
   }
 }
 const fanSize=street?Math.min(1.02,h*.149):olive?.397:willow?h*.19:column?Math.min(h*.175,width*.88):Math.min(h*.186,width*.63)
 for(let j=0;j<boughs;j++){
   const k=j/boughs,a=phase+j*turn+between(-.27,.27),d=radial(a),v=radial(a+1.57)
   const tipY=column?.32+.56*k:olive?.52+.31*k:.49+.355*k
   const spread=width*(column?.64:willow?.84:.78)*(1-.39*k*k)*between(.8,1.15)
   const tip=centre(tipY+between(-.04,.045)).addScaledVector(d,spread)
   const joint=spine[j+4]
   const kick=between(-.23,.23)*spread
   const crook=mix(joint,tip,.45).addScaledVector(v,kick)
   crook.y+=willow?spread*.29:spread*between(-.105,.18)
   const knee=mix(crook,tip,.58).addScaledVector(v,between(-.17,.17)*spread)
   knee.y+=spread*between(-.1,.11)
   const r=radii[j+4]*between(.43,.64)
   if(street||olive){
     const throat=mix(joint,crook,.23).addScaledVector(up,.62*r)
     sweep([joint,throat,crook,knee,tip],[r*1.29,r,r*.69,r*.38,.006],street?7:4)
   }else sweep([joint,crook,knee,tip],[r*1.15,r*.69,r*.38,.006],4)
   const sideCount=street?4:olive?4:column?2:3
   for(let side=0;side<sideCount;side++){
     const sign=side%2?1:-1
     const start=side<2?crook:knee
     const yaw=a+sign*between(.53,1.52)
     const run=width*between(.26,.44)
     const end=start.clone().addScaledVector(radial(yaw),run)
     end.y+=run*(column?between(.84,1.63):between(-.14,.91))
     const bend=mix(start,end,.55).addScaledVector(v,.085*sign*run)
     bend.y+=run*between(-.17,.13)
     const size=r*(side<2?.37:.23)
     sweep([start,bend,end],[size,size*.6,.003],street?4:3)
     const slope=between(-.21,1.06)
     fan(end,yaw,slope,fanSize,street?4:olive?5:2,false)
     if(olive||street&&side<2)fan(bend,yaw+sign*1.7,.55,fanSize*.78,2,false)
   }
   fan(tip,a,between(.19,1.19),fanSize,street?5:olive?7:4,true)
   if(street||olive)fan(knee,a+1.6,between(-.3,1),fanSize*.81,2,false)
 }
 for(let j=0;j<4;j++)fan(spine.at(-1),phase+j*1.57,1.36,fanSize,3,true)
}
