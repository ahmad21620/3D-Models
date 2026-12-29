// A conservative horizontal depth buffer for eye-height walkthroughs. Each
// bin stores an upper bound on the distance to a wall across the *whole*
// angular interval. A small gap at a jamb must leave its bin uncovered.
const bins=512,units=bins/(2*Math.PI),mask=bins-1
export function wallOcclusion(walls){
 const depth=new Float64Array(bins)
 let x,z,active=false
 function prepare(eye){
   active=!!eye&&eye.y>.08&&eye.y<3.19
   if(!active)return
   // A turn or an animated frame leaves this full-circle field valid.
   if(x===eye.x&&z===eye.z)return
   x=eye.x;z=eye.z
   depth.fill(Infinity)
   for(const wall of walls){
     const u=wall[0]-x,v=wall[1]-z,p=wall[2]-x,r=wall[3]-z
     const cross=u*r-v*p
     // Exclude the near clip plane and any wall the eye might straddle.
     if(cross*cross<.09*((u-p)**2+(v-r)**2))continue
     const a=Math.atan2(v,u)*units,b=Math.atan2(r,p)*units
     const start=cross>0?a:b,end=cross>0?b:a
     const stop=Math.floor((end<start?end+bins:end)-.001)
     const far=Math.max(u*u+v*v,p*p+r*r)+.001
     for(let i=Math.ceil(start+.001);i<stop;i++){
       const k=i&mask
       if(far<depth[k])depth[k]=far
     }
   }
 }
 function hides({min,max}){
   if(!active||min.y<.015||max.y>3.22)return false
   // Enclose the box in a vertical cylinder. Test the entire tangent
   // interval and compare with its nearest possible point.
   const u=(min.x+max.x)*.5-x,v=(min.z+max.z)*.5-z
   const radius=.5*Math.sqrt((max.x-min.x)**2+(max.z-min.z)**2)+.012
   const dist=Math.sqrt(u*u+v*v)
   if(dist<=radius+.3)return false
   const centre=Math.atan2(v,u)*units,near=(dist-radius)**2
   if(depth[Math.floor(centre)&mask]>=near)return false
   const spread=Math.asin(radius/dist)*units+.001
   const stop=Math.floor(centre+spread)
   for(let i=Math.floor(centre-spread);i<=stop;i++)if(depth[i&mask]>=near)return false
   return true
 }
 return {prepare,hides}
}
