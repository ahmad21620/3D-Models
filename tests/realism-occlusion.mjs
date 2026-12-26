// No browser needed. Verify length scales, upright and rotated contacts,
// undo, shared texture lifetimes and the runtime asset manifest.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import sharp from 'sharp'
import * as T from 'three'
const vite=await createServer({server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {roomVolume}=await vite.ssrLoadModule('/src/obsidian/roomVolume.js')
 const {plans}=await vite.ssrLoadModule('/src/obsidian/plans.js')
 const {rearLimit}=await vite.ssrLoadModule('/src/obsidian/enclosure.js')
 let total=0
 for(const q of plans.flat()){
   const volume=roomVolume(q)
   const {image}=volume.field
   assert.equal(volume.origin.z,rearLimit(q))
   assert.ok(Math.max(image.width,image.height,image.depth)<=172)
   assert.ok(image.width>=8&&image.depth>=8&&image.height===34)
   total+=image.data.length
   volume.dispose()
 }
 assert.ok(total<32*1024*1024,total)
 const field=roomVolume(plans[3][0])
 const root=new T.Group()
 const block=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),2)
 block.userData.ids=['desk','desk']
 root.add(block)
 function layout(x,yaw){
   const pose=new T.Object3D()
   pose.position.set(x,.77,0);pose.scale.set(1.64,.058,.8);pose.rotation.y=yaw;pose.updateMatrix()
   block.setMatrixAt(0,pose.matrix)
   pose.position.y=.811;pose.scale.set(.45,.024,.149);pose.updateMatrix()
   block.setMatrixAt(1,pose.matrix)
   field.update(root)
   return [field.field.image.data.slice(),field.desktop.image.data.slice()]
 }
 const [a,b]=layout(-1,0),[m,n]=layout(1,Math.PI*.5)
 assert.ok(a.some(x=>x>0)&&b.some(x=>x>0))
 assert.ok(!a.some((x,i)=>x&&m[i]),'old voxel shadow remained')
 assert.ok(!b.some((x,i)=>x&&n[i]),'old desktop shadow remained')
 const [c,d]=layout(-1,0)
 assert.deepEqual(a,c)
 assert.deepEqual(b,d)
 root.clear()
 field.update(root)
 assert.ok(!field.field.image.data.some(Boolean)&&!field.desktop.image.data.some(Boolean))
 const {daylight}=await vite.ssrLoadModule('/src/obsidian/daylight.js')
 // When the editor replaces a mesh, old materials must not release
 // either of the two textures shared by the remaining scene groups.
 let released=0
 for(const map of [field.field,field.desktop])map.addEventListener('dispose',()=>{released++})
 root.add(block)
 daylight(root,plans[3][0],1,false,[],true,0,field)
 const shader={...T.ShaderLib.standard,uniforms:{}}
 block.material.onBeforeCompile(shader)
 assert.equal(shader.uniforms.solids.value,field.field)
 assert.equal(shader.uniforms.desktopShade.value,field.desktop)
 block.material.dispose()
 assert.equal(released,0)
 field.dispose()
 assert.equal(released,2)
 block.geometry.dispose()
 block.dispose()
 console.log(plans.flat().length,'rooms, R8 base levels',total,'bytes, movement, undo and removal passed')
}finally{await vite.close()}
for(const [name,w,h] of [
 ['architecture.jpg',1024,3072],['montorfano.webp',4096,2048],['deck.jpg',1024,1024],
 ['reflections/streets.webp',1280,1280],
 ...['arrival','cafe','foyer','reception'].map(n=>['reflections/'+n+'.webp',1024,512])
]){
 const bitmap=sharp('public/finishes/'+name)
 const {width,height}=await bitmap.metadata()
 assert.deepEqual([width,height],[w,h],name)
 assert.ok((await bitmap.stats()).channels[0].stdev>4,name)
}
console.log('Eight architectural textures passed')
