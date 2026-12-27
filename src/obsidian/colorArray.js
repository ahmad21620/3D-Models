import * as T from 'three'

// Some HD 630 / ANGLE runs preserve the sRGB array's base image but
// return zeroes for all generated levels. Supply a complete chain once
// at load time. RGBAFormat uses Three's raw texSubImage3D path for
// explicit array levels. It retains native sRGB sampling and anisotropy.
const linear=new Uint16Array(256),encode=new Uint8Array(65536)
for(let i=0;i<256;i++){
 const c=i/255
 linear[i]=Math.round(65535*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4))
}
for(let i=0;i<65536;i++){
 const c=i/65535
 encode[i]=Math.round(255*(c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055))
}

// Filter each slice independently. At the narrow end of a rectangular
// chain only one dimension changes. Alpha is coverage, not sRGB.
export function colorArray(data,width,height,depth){
 if(!T.MathUtils.isPowerOfTwo(width)||!T.MathUtils.isPowerOfTwo(height)||data.length!==width*height*depth*4)
   throw Error('Invalid color array dimensions')
 const levels=[{data,width,height}]
 let w=width,h=height,src=data
 while(w>1||h>1){
   const u=Math.max(1,w>>1),v=Math.max(1,h>>1)
   const dst=new Uint8Array(u*v*depth*4)
   const dx=w===1?0:4,dy=h===1?0:w*4
   for(let layer=0,j=0;layer<depth;layer++)for(let y=0;y<v;y++){
     let a=((layer*h+2*y)*w)*4
     for(let x=0;x<u;x++,a+=8,j+=4){
       const b=a+dx,c=a+dy,d=b+dy
       for(let ch=0;ch<3;ch++){
         dst[j+ch]=encode[(linear[src[a+ch]]+linear[src[b+ch]]+linear[src[c+ch]]+linear[src[d+ch]]+2)>>2]
       }
       dst[j+3]=(src[a+3]+src[b+3]+src[c+3]+src[d+3]+2)>>2
     }
   }
   levels.push({data:dst,width:u,height:v})
   src=dst;w=u;h=v
 }
 const map=new T.CompressedArrayTexture(levels,width,height,depth,T.RGBAFormat,T.UnsignedByteType)
 map.colorSpace=T.SRGBColorSpace
 return mipFilter(map,false)
}

export function linearArray(data,width,height,depth){
 return mipFilter(new T.DataArrayTexture(data,width,height,depth),true)
}

function mipFilter(map,generate){
 map.generateMipmaps=generate
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
