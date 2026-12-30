import * as T from 'three'
import {rearLimit} from './enclosure'

// The volume samples are too coarse for cutlery, keyboards and monitor
// feet. Only allocate the thin secondary receiver when the room has a
// work surface. Blur grows with caster separation above the worktop.
function desktop(q,origin,depth){
 const cafe=q.key==='1-0'
 // A single mask also serves the low tables. These tops occupy
 // separate footprints and never require a second screen-space pass.
 const low=!cafe&&['lounge','gallery','foyer','reception','garden'].includes(q.type)
 const w=Math.min(896,Math.ceil(q.w*61)),d=Math.min(640,Math.ceil(depth*61))
 const sx=w/q.w,sz=d/depth
 let bytes
 const mask=new T.DataTexture(new Uint8Array(1),1,1,T.RedFormat)
 mask.minFilter=T.LinearMipmapLinearFilter;mask.magFilter=T.LinearFilter
 mask.generateMipmaps=true
 const center=new T.Vector3(),clip=new T.Box3()
 function stamp(geometry,pose,width,span){
   clip.copy(geometry.boundingBox).applyMatrix4(pose)
   const top=cafe?.789:low&&clip.min.y<.793?(clip.min.y<.56?.439:.5645):.799
   const gap=clip.min.y-top
   if(top<.78&&gap>.09)return
   if(gap<-.004||gap>.28||clip.max.y<top+.004||width*span>.52||width*span<.0017)return
   if(!bytes){
     bytes=new Uint8Array(w*d)
     mask.dispose()
     mask.image={data:bytes,width:w,height:d}
   }
   const m=pose.elements,dir=Math.hypot(m[0],m[2])
   if(dir<.00001)return
   const c=m[0]/dir,s=m[2]/dir
   clip.getCenter(center)
   const blur=(cafe?.013:top<.78?.016:.024)+gap*.75
   const x0=Math.max(0,Math.floor((clip.min.x-origin.x-blur*2)*sx)),x1=Math.min(w,Math.ceil((clip.max.x-origin.x+blur*2)*sx))
   const z0=Math.max(0,Math.floor((clip.min.z-origin.z-blur*2)*sz)),z1=Math.min(d,Math.ceil((clip.max.z-origin.z+blur*2)*sz))
   const alpha=(cafe?192:geometry.type==='CylinderGeometry'?118:147)/(1+14*Math.max(gap,0))
   for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
     const a=origin.x+(x+.5)/sx-center.x,b=origin.z+(z+.5)/sz-center.z
     const X=Math.max(0,Math.abs(a*c+b*s)-width*.5)
     const Z=Math.max(0,Math.abs(b*c-a*s)-span*.5)
     const opacity=alpha/(1.+(X*X+Z*Z)/(blur*blur))
     bytes[z*w+x]=Math.max(bytes[z*w+x],opacity)
   }
 }
 return {mask,stamp,low,reset(){bytes?.fill(0)}}
}

// Room-local extinction volume in metres. Stamp the oriented bounds of
// solid components once, before visibility batching. Hardware mip levels
// approximate wider cones as a ray moves away from its receiver.
export function roomVolume(q){
 const minZ=rearLimit(q),depth=q.d*.5-minZ
 const w=Math.min(172,Math.ceil(q.w*10)),d=Math.min(112,Math.ceil(depth*10)),h=34
 const data=new Uint8Array(w*h*d)
 const field=new T.Data3DTexture(data,w,h,d)
 field.format=T.RedFormat
 field.magFilter=T.LinearFilter
 field.minFilter=T.LinearMipmapNearestFilter
 field.generateMipmaps=true
 field.unpackAlignment=1
 const origin=new T.Vector3(-q.w*.5,0,minZ)
 const scale=new T.Vector3(1/q.w,1/3.4,1/depth)
 const half=new T.Vector3(),extent=new T.Vector3(),center=new T.Vector3()
 const matrix=new T.Matrix4(),bounds=new T.Box3()
 const sx=q.w/w,sz=depth/d
 const desk=desktop(q,origin,depth)
 function stamp(mesh,i){
   mesh.getMatrixAt(i,matrix)
   const g=mesh.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   const m=matrix.elements
   const size=g.boundingBox.getSize(half)
   const u=Math.hypot(m[0],m[1],m[2]),v=Math.hypot(m[4],m[5],m[6]),t=Math.hypot(m[8],m[9],m[10])
   const width=u*size.x,height=v*size.y,span=t*size.z
   if(mesh.userData.ids?.[i]&&m[13]>=(desk.low?.435:q.key==='1-0'?.788:.79)&&m[13]<1.4)desk.stamp(g,matrix,width,span)
   // The existing horizon chart includes floor and ceiling. Thin rods
   // and tubes would inflate to the voxel pitch, so omit them here.
   if(width*span+height*(width+span)<.062||width*height*span<.00075)return
   bounds.copy(g.boundingBox).applyMatrix4(matrix)
   if(bounds.max.y<.075||bounds.min.y>3.18)return
   bounds.getCenter(center)
   const x0=Math.max(0,Math.floor((bounds.min.x-origin.x)/sx)),x1=Math.min(w,Math.ceil((bounds.max.x-origin.x)/sx))
   const z0=Math.max(0,Math.floor((bounds.min.z-minZ)/sz)),z1=Math.min(d,Math.ceil((bounds.max.z-minZ)/sz))
   const y0=Math.max(0,Math.floor(bounds.min.y*10)),y1=Math.min(h,Math.ceil(bounds.max.y*10))
   // A detailed chair already includes separate fabric, wheels, frame
   // and shell. A solid box around their union would fill the knee space.
   const density=mesh.userData.model?.startsWith('task-chair')?54:
     (g.type==='CylinderGeometry'?168:Math.min(255,97+1550*Math.min(width,height,span)))
   extent.set((width*.5+.047)*u,(height*.5+.047)*v,(span*.5+.047)*t)
   for(let z=z0;z<z1;z++){
     const c=minZ+(z+.5)*sz-center.z
     for(let y=y0;y<y1;y++){
       const b=(y+.5)*.1-center.y
       let j=(z*h+y)*w+x0
       for(let x=x0;x<x1;x++,j++){
         const a=origin.x+(x+.5)*sx-center.x
         if(Math.abs(m[0]*a+m[1]*b+m[2]*c)>extent.x||
           Math.abs(m[4]*a+m[5]*b+m[6]*c)>extent.y||
           Math.abs(m[8]*a+m[9]*b+m[10]*c)>extent.z)continue
         if(data[j]<density)data[j]=density
       }
     }
   }
 }
 // Shade positions come from the same absolute transforms as the
 // visible fittings. Preserve the uniform objects across drag and undo.
 const shades=[new T.Vector4(),new T.Vector4()]
 function update(...roots){
   let count=0
   for(const lamp of shades)lamp.set(0,0,0,0)
   data.fill(0);desk.reset()
   for(const root of roots)for(const mesh of root.children){
     if(mesh.userData.diffusers){
       for(let i=0;i<mesh.count&&count<shades.length;i++){
         mesh.getMatrixAt(i,matrix)
         const a=matrix.elements
         shades[count++].set(a[12],a[13]+.5*a[5],a[14],(a[5]/.298)**2)
       }
     }
     if(!mesh.isInstancedMesh||(!mesh.material.isMeshStandardMaterial&&!mesh.material.transparent)||mesh.material.side===T.DoubleSide)continue
     for(let i=0;i<mesh.count;i++)stamp(mesh,i)
   }
   field.needsUpdate=true;desk.mask.needsUpdate=true
 }
 return {field,scale,origin,update,shades,desktop:desk.mask,dispose(){field.dispose();desk.mask.dispose()}}
}
