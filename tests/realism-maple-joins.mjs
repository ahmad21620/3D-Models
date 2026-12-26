// Measure attachment points on the shipped mesh, including the first
// visible texel of each cutout. No renderer or Blender state required.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {Ray,Triangle,Vector3 as V} from 'three'
import {join} from 'node:path'
import sharp from 'sharp'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
const out=process.argv[2]
const data=await readFile('public/models/obsidian/field-maple.glb')
const end=20+data.readUInt32LE(12)
const gltf=JSON.parse(data.toString('utf8',20,end))
const bytes=index=>{
 const v=gltf.bufferViews[index]
 const e=v.extensions?.EXT_meshopt_compression
 if(e){
   const result=Buffer.alloc(v.byteLength),start=end+8+(e.byteOffset||0)
   MeshoptDecoder.decodeGltfBuffer(result,e.count,e.byteStride,data.subarray(start,start+e.byteLength),e.mode)
   return result
 }
 const p=end+8+(v.byteOffset||0)
 return data.subarray(p,p+v.byteLength)
}
function attrib(index){
 const {bufferView,componentType,byteOffset=0}=gltf.accessors[index]
 const file=bytes(bufferView)
 const View={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[componentType]
 return new View(file.buffer,file.byteOffset+byteOffset,(file.length-byteOffset)/View.BYTES_PER_ELEMENT)
}
const parts=Object.fromEntries(gltf.meshes.map(m=>{
 const {material,indices,attributes:a}=m.primitives[0]
 const point=attrib(a.POSITION),vertices=[]
 for(let i=0;i<point.length;i+=3)vertices.push(new V().fromArray(point,i))
 return [gltf.materials[material].name,{vertices,index:attrib(indices),uv:attrib(a.TEXCOORD_0),bend:a._BEND!=null?attrib(a._BEND):null}]
}))
const bark=parts['maple-bark']
const surface=[]
for(let j=0;j<bark.index.length;j+=3){
 const [a,b,c]=Array.from(bark.index.slice(j,j+3),i=>bark.vertices[i])
 const tri=new Triangle(a,b,c)
 const min=new V().copy(a).min(b).min(c).addScalar(-.02)
 const max=new V().copy(a).max(b).max(c).addScalar(.02)
 surface.push({tri,min,max})
}
const tmp=new V()
const metreView=new V(-1.405,1.62,-.35)
const trunkDistance=Math.min(...surface.map(({tri})=>tri.closestPointToPoint(metreView,tmp).distanceTo(metreView)))
assert.ok(Math.abs(trunkDistance-1)<.06,'One metre detail camera drifted by '+(trunkDistance-1))
const dirs=[new V(1,.082,.135),new V(-1,.02,.15),new V(.11,1,.04),new V(-.1,-1,.01),new V(-.1,.17,1),new V(.1,.11,-1)].map(d=>d.normalize())
const ray=new Ray(),normal=new V()
let interiors=0
function distance(p){
 let d=Infinity
 const nearby=[]
 for(const {tri,min,max} of surface){
   if(p.x<min.x||p.x>max.x||p.y<min.y||p.y>max.y||p.z<min.z||p.z>max.z)continue
   nearby.push(tri)
   tri.closestPointToPoint(p,tmp)
   d=Math.min(d,tmp.distanceTo(p))
 }
 // A twig socket may lie on a closed tip or inside the wood.
 // For interior sockets, at least four of six short rays must leave
 // through the outward side of the nearest piece of bark.
 if(d<.0005)return d*1000
 const exits=dirs.filter(dir=>{
   ray.set(p,dir)
   let closest=.022,outward=false
   for(const t of nearby){
     if(!ray.intersectTriangle(t.a,t.b,t.c,false,tmp))continue
     const z=p.distanceTo(tmp)
     if(z>=closest)continue
     closest=z
     outward=t.getNormal(normal).dot(dir)>0
   }
   return outward
 })
 if(exits.length>=4)interiors++
 return d*1000
}
const {vertices,uv,bend,index}=parts['maple-shoot']
const starts=[],blades=[]
for(const [i,p] of vertices.entries()){
 // Each atlas tile runs from V 0.5 or 1.0 at the stem towards V 0 or 0.5.
 const u=uv[2*i],v=uv[2*i+1]
 if(bend[i]!==0||(u!==.25&&u!==.75)||(v!==1&&v!==.5))continue
 const j=Array.from(index.slice(Math.floor(i/15)*48,Math.floor(i/15)*48+48)).find(j=>uv[2*j]===u&&Math.abs(uv[2*j+1]-v+.09)<1e-5)
 assert.ok(j!=null&&bend[j]===0)
 starts.push(distance(p.clone().lerp(vertices[j],.02/.18)))
}
const leaf=parts['maple-leaf']
leaf.vertices.forEach((v,i)=>{if(leaf.bend[i]===0)blades.push(distance(v))})
const stats=JSON.parse(await readFile(join(out,'specimen.json')))
const measure=d=>({n:d.length,maxMm:Math.max(...d),meanMm:d.reduce((a,b)=>a+b)/d.length})
const m=gltf.materials.find(m=>m.name==='maple-shoot')
const t=gltf.textures[m.pbrMetallicRoughness.metallicRoughnessTexture.index]
const channels=await sharp(bytes(gltf.images[t.source].bufferView)).stats()
const caps=starts.filter(d=>d<.5).length
const summary={trunkDistance,interiors,caps,shoots:measure(starts),blades:measure(blades),transmission:channels.channels[0].stdev}
assert.equal(starts.length,stats.shoots)
assert.equal(blades.length,stats.blades)
console.log(summary)
assert.equal(caps+interiors,starts.length)
assert.ok(summary.shoots.maxMm<10&&summary.blades.maxMm<2)
assert.ok(summary.transmission>20)
await writeFile(join(out,'attachments.json'),JSON.stringify(summary,null,2))
