import * as T from 'three'
import {products,unit} from '../model'

// Relative photographic units. Beam half-angles are estimated from the
// shade geometry and diffuser type, not manufacturer IES measurements.
const angles=[73,75,43,52,39,78]
const color=k=>new T.Color('#ff9e50').lerp(new T.Color('#fff5eb'),Math.min(1,(k-2000)/2500))
  .lerp(new T.Color('#d3e6ff'),Math.max(0,(k-4500)/2000))
export function sources(lights){
 const out=[]
 for(const l of lights){
   if(!l.on||!l.b)continue
   const {lm,width,height}=products[l.p],wall=l.p===4
   const theta=angles[l.p]*Math.PI/180
   const lo=Math.cos(theta),hi=Math.cos(theta*.55)
   const area=2*Math.PI*(1-(lo+hi)*.5)
   const radius=width*.0005
   const intensity=lm*(l.b/100)/(area*(wall?2:1))
   const spread=wall?height*.0005+.06:[.12,.1425,.131,.105,0,.065][l.p]
   for(const sign of wall?[-1,1]:[-1]){
     const t=Math.tan(l.a*Math.PI/180)
     const dir=wall?new T.Vector3(.078,sign,sign*t):new T.Vector3(t,-1,Math.tan((l.pitch||0)*Math.PI/180))
     out.push({id:l.id,flux:lm*l.b/(wall?200:100),intensity,lo,hi,radius,
       pos:new T.Vector3(l.x,unit(l)+sign*spread,l.z),dir:dir.normalize(),rgb:color(l.k)})
   }
 }
 return out
}
export function contribution(a,x,y,z,nx,ny,nz){
 const u=x-a.pos.x,v=y-a.pos.y,w=z-a.pos.z
 const d2=u*u+v*v+w*w,inv=1/Math.sqrt(Math.max(.00001,d2))
 const cos=(u*a.dir.x+v*a.dir.y+w*a.dir.z)*inv
 const t=Math.min(1,Math.max(0,(cos-a.lo)/(a.hi-a.lo)))
 return Math.max(0,-(u*nx+v*ny+w*nz)*inv)*a.intensity*t*t*(3-2*t)/(d2+a.radius*a.radius)
}

// Scatter from actual first-hit receivers into an 8x8 field, recomputed
// only after edits. Keep luminaires and contents out of the offline data.
export function bounce(q,emitters,previous){
 const n=8,map=previous||new T.DataTexture(new Uint8Array(4*n*n),n,n)
 const data=map.image.data
 const W=q.w/2,D=q.d/2,patches=[]
 for(const a of emitters){
   const {dir:d,pos:p}=a
   const dx=d.x?((d.x>0?W-.134:-W+.134)-p.x)/d.x:Infinity
   const dy=((d.y>0?3.24:.039)-p.y)/d.y
   const dz=d.z?((d.z>0?D:-D)-p.z)/d.z:Infinity
   const t=Math.max(0,Math.min(dx,dy,dz))
   const rho=t===dy&&d.y<0?[.49,.34,.21]:[.63,.57,.46]
   patches.push([p.x+d.x*t,p.z+d.z*t,...rho.map((r,j)=>r*a.flux*a.rgb[['r','g','b'][j]])])
 }
 for(let z=0,j=0;z<n;z++)for(let x=0;x<n;x++){
   let R=0,G=0,B=0
   for(const [u,v,r,g,b] of patches){
     const d=4+(q.w*((x+.5)/n-.5)-u)**2+(q.d*((z+.5)/n-.5)-v)**2
     const f=4/(Math.PI*d*d*245)
     R+=f*r;G+=f*g;B+=f*b
   }
   for(const c of [R,G,B])data[j++]=Math.min(255,Math.round(c*255))
   data[j++]=255
 }
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
