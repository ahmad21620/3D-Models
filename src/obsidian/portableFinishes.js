// Shared by the material comparison and portable exports. Projection
// follows the same local planes, metre density and grain direction as Walk.
import * as T from 'three'
import {finish,finishes} from './finishLibrary'
import {finishPixels} from './surfaces'

export function projectFinish(source,id,size=[1,1,1],offset=0){
 const recipe=finishes[id]
 const g=source.clone()
 g.deleteAttribute('finishIndex')
 if(!recipe.width)return g
 const {position,normal}=g.attributes
 const values=new Float32Array(position.count*2)
 for(let i=0;i<position.count;i++){
   const x=Math.abs(normal.getX(i)),y=Math.abs(normal.getY(i)),z=Math.abs(normal.getZ(i))
   let [u,v]=y>Math.max(x,z)?[0,2]:[x>z?2:0,1]
   if((id===finish.veneer||id===finish.steel)&&size[u]>=size[v])[u,v]=[v,u]
   values[i*2]=position.getComponent(i,u)*size[u]/recipe.width+1.21*offset
   values[i*2+1]=position.getComponent(i,v)*size[v]/recipe.height+.84*offset
 }
 g.setAttribute('uv',new T.BufferAttribute(values,2))
 return g
}

function image(pixels,n,name,albedo=false){
 const el=document.createElement('canvas')
 el.width=n;el.height=n
 const ctx=el.getContext('2d')
 ctx.putImageData(new ImageData(pixels,n,n),0,0)
 const map=new T.CanvasTexture(el)
 map.name=name
 map.flipY=false
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4
 if(albedo)map.colorSpace=T.SRGBColorSpace
 return map
}
function maps(id){
 const {rgb,nr,n}=finishPixels(id)
 const {name}=finishes[id]
 const albedo=new Uint8ClampedArray(rgb),normal=new Uint8ClampedArray(nr)
 const orm=new Uint8ClampedArray(nr.length)
 for(let i=0;i<nr.length;i+=4){
   const x=nr[i]/127.5-1,y=nr[i+1]/127.5-1
   normal[i+2]=127.5*(1+Math.sqrt(Math.max(.05,1-x*x-y*y)))
   orm[i]=orm[i+2]=orm[i+3]=255
   orm[i+1]=nr[i+2]
 }
 return {
   map:image(albedo,n,name+' base',true),
   normalMap:image(normal,n,name+' normal'),
   roughnessMap:image(orm,n,name+' roughness')
 }
}

export function portableFinishes(){
 const textures=new Map(),materials=new Map()
 function get(id,tint){
   const recipe=finishes[id]
   if(!recipe)throw Error('Unknown material slot '+id)
   const color=new T.Color(tint)
   const key=id+'-'+color.getHexString()
   if(materials.has(key))return materials.get(key)
   const glass=id===finish.glass
   const mat=glass?new T.MeshPhysicalMaterial({
     ior:recipe.ior,transmission:.94,thickness:.003,side:T.DoubleSide
   }):new T.MeshStandardMaterial({side:id===finish.leaf?T.DoubleSide:T.FrontSide})
   mat.color.copy(color)
   mat.roughness=recipe.rough
   mat.metalness=recipe.metal??0
   mat.name=recipe.name+' '+color.getHexString()
   mat.userData.finishID=id
   if(recipe.width){
     if(!textures.has(id))textures.set(id,maps(id))
     Object.assign(mat,textures.get(id))
     mat.roughness=1
     mat.color.multiplyScalar(1.58)
     for(const c of ['r','g','b'])mat.color[c]=Math.min(mat.color[c],1)
   }
   materials.set(key,mat)
   return mat
 }
 return {get,dispose(){
   for(const set of textures.values())for(const map of Object.values(set))map.dispose()
   for(const mat of materials.values())mat.dispose()
   textures.clear()
   materials.clear()
 }}
}
