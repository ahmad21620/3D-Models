import {plans,outline,world,local,rise} from './plans'
import {cores} from './spatial'
import {presets,size} from './project'
import {clamp} from '../model'
export const atRoom=(i,x,z)=>plans[i].find(q=>{const [u,v]=local(q,x,z);return Math.abs(u)<=q.w/2&&Math.abs(v)<=q.d/2})
export function walkable(i,x,z,book){
 const R=.205
 const points=outline(i)
 for(let j=0;j<points.length;j++){
 const [X,Z]=points[j],[a,b]=points[(j+1)%points.length]
 if(((a-X)*(z-Z)-(b-Z)*(x-X))/Math.hypot(a-X,b-Z)<R)return false
 }
 for(const cx of cores){
 if(z>7.93&&z<18.17&&Math.abs(x-cx)<2.68){
 if(z<8.5||Math.abs(x-cx)>2.04||z>10.9&&Math.abs(x-cx)<.25)return false
 if(z>10.9&&(i===6&&x<cx||i===0&&x>cx))return false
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
 if(q.type==='meeting'){
 const [x,z]=world(q,-1.28,q.d/2-.48)
 if(walkable(i,x,z,book))return {i,x,z,a:q.a-.405,pitch:-.135}
 }
 for(let d=0;d<q.d;d+=.22)for(const u of [0,.38,-.38,1,-1,1.8,-1.8]){
 const [x,z]=world(q,u,q.d/2-.49-d)
 if(walkable(i,x,z,book))return {i,x,z,a:q.a,pitch:-.13}
 }
 }
 return {i,x:8.55,z:19.65,a:0,pitch:-.1}
}
export const halfStair=(base)=>((rise[base+1]??rise[base]+3.75)-rise[base])/2
export const stride=(z)=>clamp((17.9-z)/6.7,0,1)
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
 p.i=base+(p.x>cx?1:0);p.flight=null;p.y=0
 }
 return
 }
 if(walkable(i,p.x+dx,p.z,book))p.x+=dx
 if(walkable(i,p.x,p.z+dz,book))p.z+=dz
 for(const cx of cores)if(Math.abs(p.x-cx)<2.1&&p.z>=8.3&&p.z<18.1){
 const base=p.x<cx?i:i-1
 if(base>=0&&base<6)p.flight={cx,base}
 }
}