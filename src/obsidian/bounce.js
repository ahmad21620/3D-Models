import * as T from 'three'

// Bake diffuse transfer from the illuminated floor into a coarse RGB field.
// Direct lamps remain in the room shader. This pass only accounts for light
// returning from the floor and the timber wall, at fixed cost per pixel.
export function bounce(q,lamps,bulbs,colors,time,glazed){
 const w=16,h=12,data=new Uint8Array(w*h*4)
 const sky=glazed?[.62,1,.69,.035][time]:0
 const reflectance=q.type==='garden'?[.48,.57,.45]:q.type==='garage'?[.36,.37,.38]:[.68,.46,.29]
 const sources=[]
 for(let j=0;j<6;j++)for(let i=0;i<8;i++){
   const x=q.w*((i+.5)/8-.5),z=q.d*((j+.5)/6-.5)
   const area=q.w*q.d/48
   const window=sky*Math.exp(-.53*(z+q.d/2))
   let r=.08+window*1.25,g=.065+window*1.12,b=.055+window*.94
   for(let k=0;k<lamps.length;k++){
     const l=bulbs[k],c=colors[k]
     const d2=(x-l.x)**2+(z-l.z)**2+l.y**2
     const flux=l.w*l.y/Math.max(.4,d2**1.5)
     r+=c.r*flux;g+=c.g*flux;b+=c.b*flux
   }
   sources.push([x,z,r*reflectance[0]*area,g*reflectance[1]*area,b*reflectance[2]*area])
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=q.w*((i+.5)/w-.5),z=q.d*((j+.5)/h-.5)
   let r=0,g=0,b=0
   for(const [u,v,R,G,B] of sources){
     const weight=2.25/(Math.PI*(2.25+(x-u)**2+(z-v)**2)**2)
     r+=R*weight;g+=G*weight;b+=B*weight
   }
   const index=4*(i+j*w)
   data[index]=Math.min(255,255*r)
   data[index+1]=Math.min(255,255*g)
   data[index+2]=Math.min(255,255*b)
   data[index+3]=255
 }
 const map=new T.DataTexture(data,w,h)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
