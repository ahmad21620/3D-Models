import {roofHeight,roofWalkable,ramp,rampHeight,rampLane,rampBarrier} from './access'
import {streetHeight} from './streets'
import {plots} from './model'
import {plans,outline,world,local,rise} from './plans'
import {cores} from './spatial'
import {presets,size} from './project'
import {clamp} from '../model'
import {stair} from './stairs'
import {entry} from './enclosure'
import {apron,scale,villagePosition,floorHeight} from './site'
export {villagePosition}
const clearance=.205,edge=clearance*scale
const door=z=>Math.abs(z-entry.centre)<=entry.width/2-clearance
export const outdoorSpawn=()=>({i:1,x:58,z:entry.centre,y:0,a:Math.PI/2,pitch:-.08,outside:true})
export const garageSpawn=()=>({...outdoorSpawn(),x:69,z:ramp.z,y:elevation(69,ramp.z),pitch:-.19})
const ground=outline(1)
const homes=plots.slice(1)
const pier=(x,z)=>x>=-35.7&&x<=-29.3&&z>=24.7&&z<=32-edge
export function outdoorWalkable(x,z,trees=[]){
 // Only the east end of the sunken lane opens onto the street.
 if(rampBarrier(x,z)||x>ramp.foot-clearance&&x<ramp.head&&Math.abs(z-ramp.z)<ramp.half+clearance)return false
 // Use the smaller ground footprint, leaving the plaza under the cantilever open.
 if(!(x>=entry.x&&door(z))&&ground.every(([a,b],j)=>{
  const [u,v]=ground[(j+1)%ground.length]
  return (u-a)*(z-b)-(v-b)*(x-a)>-clearance*Math.hypot(u-a,v-b)
 }))return false
 const [X,Z]=villagePosition(x,z)
 if(Math.abs(X)>54-edge||Math.abs(Z)>38-edge)return false
 if(!pier(X,Z)&&((X< -48+edge&&Z> -3-edge)||(X< -16+edge&&Z>25-edge)))return false
 for(const [u,v] of homes){
  // The two wings are staggered. Keep the terraces and rear paths accessible.
  if(Math.abs(X-u+4)<4.3&&Math.abs(Z-v+2)<4.9)return false
  if(Math.abs(X-u-4)<4.3&&Math.abs(Z-v-1)<4.9)return false
 }
 if(Math.abs(X-37)<8.6&&Math.abs(Z-4)<1.99)return false
 if([3,11,16].some(pillar=>Math.hypot(x-63,z-pillar)<.38+clearance))return false
 for(const [u,v,r] of trees)if((X-u)**2+(Z-v)**2<(r+edge)**2)return false
 return true
}
function elevation(x,z){
 const [X,Z]=villagePosition(x,z)
 // A stride rolls over the east kerb instead of applying two vertical
 // jumps at the pavement boundaries. Keep the actual grade at both ends.
 if(Math.abs(Z+10)<14&&X>=apron.east-.28&&X<=20.79){
   const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
   return floorHeight(.27-.089*smooth((X-apron.east+.28)/.56)-.081*smooth((X-20.5+.28)/.56))
 }
 if(X>apron.west&&X<apron.east&&Math.abs(Z+10)<14)return 0
 const yard=homes.some(([u,v])=>Math.abs(X-u)<11.5&&Math.abs(Z-v)<8.5)
 const height=pier(X,Z)?-.065:yard?.22:streetHeight(X,Z)
 return floorHeight(height)
}
function moveGround(p,x,z,book){
 // Crossing the head of the lane changes level at exactly the same
 // world-space eye height, even when the walker backs up across it.
 if(p.outside&&p.x>=ramp.head&&x<ramp.head&&rampLane(x,z)){
   p.i=0;p.outside=false;p.x=x;p.z=z;p.y=rampHeight(x)
   return
 }
 // Crossing the east plane is the only way to switch sides. Walking around
 // the north, south or west face must never teleport the player indoors.
 let outside=!!p.outside
 if((p.x>=entry.x)!==(x>=entry.x)&&door(z))outside=x>=entry.x
 if(outside){
  if(!outdoorWalkable(x,z,p.trees))return
 }else if(!walkable(1,x,z,book))return
 p.x=x;p.z=z;p.outside=outside;p.y=outside?elevation(x,z):0
}
function moveParking(p,x,z,book){
 if(x>=ramp.head&&rampLane(p.x,p.z)&&p.x<ramp.head){
   if(!outdoorWalkable(x,z,p.trees))return
   p.i=1;p.outside=true;p.y=0
 }else{
   if(!walkable(0,x,z,book))return
   p.y=rampLane(x,z)?rampHeight(x):0
 }
 p.x=x;p.z=z
}
export const atRoom=(i,x,z)=>plans[i].find(q=>{const [u,v]=local(q,x,z);return Math.abs(u)<=q.w/2&&Math.abs(v)<=q.d/2})
export function walkable(i,x,z,book){
 const R=clearance
 if(!i){
   if(rampBarrier(x,z,R))return false
   if(x>ramp.foot&&x<ramp.head+R&&Math.abs(z-ramp.z)<ramp.half+R)return rampLane(x,z,R)
 }
 if(i===1&&x>=entry.x-R&&x<entry.x&&door(z))return true
 const points=outline(i)
 for(let j=0;j<points.length;j++){
 const [X,Z]=points[j],[a,b]=points[(j+1)%points.length]
 if(((a-X)*(z-Z)-(b-Z)*(x-X))/Math.hypot(a-X,b-Z)<R)return false
 }
 for(const cx of cores){
 if(z>7.93&&z<18.17&&Math.abs(x-cx)<2.68){
 if(z<8.5||Math.abs(x-cx)>2.04||z>10.9&&Math.abs(x-cx)<.25)return false
 if(z>10.9&&(i===0&&x>cx))return false
 }
 }
 for(const q of plans[i]){
 const [u,v]=local(q,x,z)
 const w=q.w/2,d=q.d/2
 if(Math.abs(u)>w+.3||Math.abs(v)>d+.3)continue
 if(!q.open){
 if(Math.abs(Math.abs(u)-w)<.255||Math.abs(v+d)<.255)return false
 if(q.type!=='garage'&&Math.abs(v-d)<.26&&Math.abs(u)>.61)return false
 }
 const data=book[q.key]||presets[q.key]
 for(const o of data.items){
 const [W,D]=size(o)
 if(Math.abs(u-o.x)<W+.15&&Math.abs(v-o.z)<D+.15)return false
 }
 for(const o of data.lights)if(o.p===3&&Math.hypot(u-o.x+.27,v-o.z)<.34)return false
 }
 return true
}
export function spawn(i,area,book){
 const q=plans[i][area]
 if(q){
 if(q.key==='1-0'&&!book[q.key])return {i,x:2.91,z:.39,a:3.32,pitch:-.241}
 if(q.type==='meeting'){
 const [x,z]=world(q,-1.28,q.d/2-.48)
 if(walkable(i,x,z,book))return {i,x,z,a:q.a-.405,pitch:-.135}
 }
 for(let d=0;d<q.d;d+=.22)for(const u of [0,.38,-.38,1,-1,1.8,-1.8]){
 const [x,z]=world(q,u,q.d/2-.49-d)
 if(walkable(i,x,z,book))return {i,x,z,a:q.a,pitch:-.13}
 }
 }
 return {i,x:8.55,z:19.65,a:i===0?-2.25:0,pitch:-.1}
}
export const halfStair=(base)=>((rise[base+1]??rise[base]+roofHeight)-rise[base])/2
export const stride=(z)=>clamp((stair.front-z)/(stair.front-stair.landing),0,1)
export function step(p,dx,dz,book){
 const {i}=p
 if(p.flight){
 const {cx,base}=p.flight
 const valid=(x,z)=>Math.abs(x-cx)<=2.06&&z>=8.56&&(z<10.92||Math.abs(x-cx)>.235)
 if(valid(p.x+dx,p.z))p.x+=dx
 if(valid(p.x,p.z+dz))p.z+=dz
 const half=halfStair(base),u=stride(p.z)
 p.y=(base===i?0:-half*2)+(p.x<cx?u:2-u)*half
 if(p.z>=18.18){
 const dest=base+(p.x>cx?1:0)
 p.i=Math.min(dest,6);p.flight=null;p.roof=dest===7;p.y=p.roof?roofHeight:0
 }
 return
 }
 if(p.roof){
   const valid=(x,z)=>roofWalkable(x,z)&&cores.every(cx=>
     Math.abs(x-cx)>=2.79||z<7.7||z>=18.38||x>cx+.24&&x<cx+2.01&&z>17.7)
   if(valid(p.x+dx,p.z))p.x+=dx
   if(valid(p.x,p.z+dz))p.z+=dz
   for(const cx of cores)if(p.x>cx+.24&&p.x<cx+2.01&&p.z>=17.7&&p.z<18.1)p.flight={cx,base:6}
   return
 }
 if(i<=1){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.1))
  for(let k=0;k<n;k++){
   if(dx)(p.i===1?moveGround:moveParking)(p,p.x+dx/n,p.z,book)
   if(dz)(p.i===1?moveGround:moveParking)(p,p.x,p.z+dz/n,book)
  }
  if(p.outside)return
 }else{
 if(walkable(i,p.x+dx,p.z,book))p.x+=dx
 if(walkable(i,p.x,p.z+dz,book))p.z+=dz
 }
 for(const cx of cores)if(Math.abs(p.x-cx)<2.1&&p.z>=8.3&&p.z<18.1){
 const base=p.x<cx?i:i-1
 if(base>=0&&base<=6)p.flight={cx,base}
 }
}