import * as T from 'three'
import {clearance,footpath} from './soil.js'

// Drifts along the masonry, beneath the deciduous row and around the
// retaining wall. Reuse the crossed clump geometry and wind stream.
export function perennialBed(){
 let seed=4738
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const records=[],bounds=new T.Box3()
 function drift(x,z,dx,dz,length,depth,pitch,scale){
   for(let i=0;i<length;i+=pitch){
     const wave=Math.sin(i*1.53+x)+.52*Math.cos(2.42*i+z)
     const rows=(.75+.39*wave)*depth/pitch
     if(rows<.3)continue
     const bloom=Math.sin(i*.922-z)
     for(let j=0;j<rows;j++){
       const t=i+pitch*random(),lateral=(j+random())*pitch
       const u=x+t*dx-lateral*dz,v=z+t*dz+lateral*dx
       const h=scale*(.48+.61*random())*(1+.16*wave)
       const r=h*.95+.048
       if(clearance(u,v)<r||footpath(u,v)<.26+r)continue
       const id=random()<.46?0:bloom>.46?2:bloom<-.5?3:1
       const a=random()*Math.PI*2
       records.push(u,v,h,Math.cos(a),random(),0,.07,id,.08,.096,.029,Math.sin(a))
       bounds.min.set(Math.min(bounds.min.x,u-r),-.03,Math.min(bounds.min.z,v-r))
       bounds.max.set(Math.max(bounds.max.x,u+r),Math.max(bounds.max.y,h+.03),Math.max(bounds.max.z,v+r))
     }
   }
 }
 drift(14.03,32,0,-1,16,1.34,.19,.61)
 drift(19.51,12,0,1,25,1.68,.22,.59)
 drift(24.47,5,0,-1,30,1.11,.16,.5)
 drift(25.98,6.04,1,0,23,.43,.089,.2)
 drift(25.14,-11.99,1,0,23,.97,.19,.56)
 drift(-47,-30.38,1,0,97,1.03,.22,.58)
 drift(49,-30.43,-1,0,96,1.86,.24,.62)
 drift(-43.8,20.78,1,0,23,1,.21,.51)
 drift(-47.5,23.41,1,0,30,1.47,.24,.56)
 return {records:new Float32Array(records),id:4,bounds}
}

export function plantShade(cover,records){
 // Blue is shared with the plaza planter footprints. These two types
 // of contact occur on disjoint surfaces, with no additional fetch.
 const ctx=cover.image.getContext('2d')
 ctx.save()
 ctx.setTransform(8,0,0,8,432,304)
 ctx.globalCompositeOperation='lighter'
 for(let i=0;i<records.length;i+=12){
   const x=records[i],z=records[i+1],r=.73*records[i+2]
   const gradient=ctx.createRadialGradient(x,z,0,x,z,r)
   gradient.addColorStop(0,'rgba(0,0,255,.62)')
   gradient.addColorStop(1,'rgba(0,0,255,0)')
   ctx.fillStyle=gradient
   ctx.fillRect(x-r,z-r,2*r,2*r)
 }
 ctx.restore()
 cover.needsUpdate=true
}
