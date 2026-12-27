// The HD 630 can report NO_ERROR while an sRGB array's mip tail is
// empty. Check the real uploads, including array boundaries and the
// rectangular reflection chain. Readbacks only occur in this test.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {colorArray} from '../src/obsidian/colorArray.js'

const fixture=new Uint8Array(4*2*2*4)
for(let i=0;i<16;i++){
 const value=i<8?(i%2)*255:32
 fixture.set([value,value,value,i<8?255:50],i*4)
}
const sample=colorArray(fixture,4,2,2)
assert.deepEqual(sample.mipmaps.map(m=>[m.width,m.height]),[[4,2],[2,1],[1,1]])
assert.deepEqual([...sample.mipmaps.at(-1).data],[188,188,188,255,32,32,32,50])
assert.equal(sample.generateMipmaps,false)
sample.dispose()

const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,page=>page.addInitScript(()=>{
   const proto=WebGL2RenderingContext.prototype,upload=proto.texSubImage3D
   const chains=new Map()
   proto.texSubImage3D=function(...args){
     const result=upload.apply(this,args)
     const [target,level,,,,w,h,d,,,pixels]=args
     if(target!==this.TEXTURE_2D_ARRAY||!pixels)return result
     const tex=this.getParameter(this.TEXTURE_BINDING_2D_ARRAY)
     if(!level&&(w===512&&d===8||w===1024&&d===3||w===256&&h===128&&d===126)){
       chains.set(tex,{gl:this,w,h,d,expected:[]})
     }
     const chain=chains.get(tex)
     if(chain)chain.expected[level]=[0,d>>1,d-1].map(layer=>({
       layer,pixel:[...pixels.subarray(layer*w*h*4,layer*w*h*4+4)]
     }))
     return result
   }
   window.validateMips=()=>{
     const results=[]
     for(const [tex,{gl,w,h,d,expected}] of chains){
       if(!gl.isTexture(tex))continue
       const count=Math.log2(Math.max(w,h))+1
       // The packed normal and roughness array is linear and uses
       // hardware filtering. Only color has an explicit upload chain.
       if(expected.length===1&&d===8)continue
       if(expected.length!==count)throw Error('Missing levels '+w+' x '+d)
       const old=gl.getParameter(gl.FRAMEBUFFER_BINDING)
       const f=gl.createFramebuffer()
       try{
         gl.bindFramebuffer(gl.FRAMEBUFFER,f)
         for(let level=0;level<count;level++)for(const {layer,pixel} of expected[level]){
           gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,level,layer)
           if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete array')
           const v=new Uint8Array(4)
           gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,v)
           if(v.some((x,i)=>Math.abs(x-pixel[i])>1))throw Error('Wrong texel '+[w,h,level,layer,pixel,v])
         }
         if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed')
       }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.deleteFramebuffer(f)}
       results.push([w,h,d,count])
     }
     return results.sort((a,b)=>a[0]-b[0])
   }
 }))
 const results=await page.evaluate(()=>window.validateMips())
 assert.deepEqual(errors,[])
 assert.deepEqual(results,[[256,128,126,9],[512,512,8,10],[1024,1024,3,11]])
 console.log(results,'all sampled GPU mip levels match the color arrays')
}finally{await b.close()}
