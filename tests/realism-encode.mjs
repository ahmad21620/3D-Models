// Install meshoptimizer and basis_universal in the ignored tools directory.
import {MeshoptEncoder} from '../evidence/realism/23/tools/node_modules/meshoptimizer/index.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const dir='evidence/realism/23/codecs/'
mkdirSync(dir,{recursive:true})
const basis=process.env.BASISU||'evidence/realism/23/tools/node_modules/basis_universal/bin/basisu.exe'
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const ext='EXT_meshopt_compression',ktx='KHR_texture_basisu'
function write(name,g,chunks){
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
  const body=Buffer.concat(chunks)
  g.buffers[0].byteLength=body.length
  const json=Buffer.from(JSON.stringify(g)),pad=Buffer.alloc((-json.length)&3,32)
  const head=Buffer.concat([json,pad])
  const file=Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+head.length+body.length),u32(head.length),Buffer.from('JSON'),head,u32(body.length),u32(0x004e4942),body])
  console.log(name,file.length)
  writeFileSync(dir+name+'.glb',file)
}
for(const key of ['task-chair','field-maple']){
 const data=readFileSync('public/models/obsidian/'+key+'.glb')
 const end=20+data.readUInt32LE(12)
 const input=JSON.parse(data.toString('utf8',20,end))
 // Reconstruct plain views from the shipped model for repeatable A/B.
 const raw=[],pieces=[]
 let length=0
 for(const v of input.bufferViews){
   const e=v.extensions?.[ext],a=e||v,start=end+8+(a.byteOffset||0)
   let bytes=data.subarray(start,start+a.byteLength)
   if(e){
     const result=Buffer.alloc(v.byteLength)
     MeshoptDecoder.decodeGltfBuffer(result,e.count,e.byteStride,bytes,e.mode)
     bytes=result
     delete v.extensions
   }
   raw.push(bytes)
   v.buffer=0;v.byteOffset=length
   pieces.push(bytes,Buffer.alloc((-bytes.length)&3))
   length+=(bytes.length+3)&~3
 }
 input.buffers.length=1
 for(const field of ['extensionsRequired','extensionsUsed'])if(input[field]){
   input[field]=input[field].filter(x=>x!==ext)
   if(!input[field].length)delete input[field]
 }
 write('source-'+key,input,pieces)
 for(const textures of process.argv.includes('--geometry')||key==='task-chair'?[false]:[false,true]){
   const g=structuredClone(input),chunks=[]
   const add=k=>{
     for(const field of ['extensionsRequired','extensionsUsed'])(g[field]??=[]).push(k)
   }
   add(ext)
   if(textures){
     add(ktx)
     for(const t of g.textures){t.extensions={[ktx]:{source:t.source}};delete t.source}
   }
   let cursor=0,logical=0
   for(const [i,v] of g.bufferViews.entries()){
     let part=raw[i]
     const a=g.accessors.find(a=>a.bufferView===i)
     const im=g.images?.find(m=>m.bufferView===i)
     if(a){
       const count=a.count,byteStride=v.byteLength/count
       const mode=g.meshes.some(m=>m.primitives.some(p=>g.accessors[p.indices]===a))?'INDICES':'ATTRIBUTES'
       const coded=MeshoptEncoder.encodeGltfBuffer(part,count,byteStride,mode,0)
       const check=Buffer.alloc(part.length)
       MeshoptDecoder.decodeGltfBuffer(check,count,byteStride,coded,mode)
       assert.ok(check.equals(part),'decoded attribute drift')
       v.buffer=1;v.byteOffset=logical
       logical+=(part.length+3)&~3
       v.extensions={[ext]:{buffer:0,byteOffset:cursor,byteLength:coded.length,byteStride,count,mode}}
       part=coded
     }else{
       if(im&&textures){
         const name=dir+im.name
         const color=/color|cut/.test(im.name)
         await sharp(part).png().toFile(name+'.png')
         const opts=color?['-q','190']:['-uastc','-uastc_level','2','-linear','-mip_linear']
         try{execFileSync(basis,['-ktx2','-mipmap','-max_threads','4',...opts,'-file',name+'.png','-output_file',name+'.ktx2'],{stdio:'pipe'})}
         catch(e){console.error(e.stdout?.toString().slice(-500),e.stderr?.toString().slice(-260));throw e}
         part=readFileSync(name+'.ktx2')
         console.log(im.name,v.byteLength,part.length)
         im.mimeType='image/ktx2'
       }
       v.byteLength=part.length;v.byteOffset=cursor
     }
     chunks.push(part,Buffer.alloc((-part.length)&3))
     cursor+=(part.length+3)&~3
   }
   g.buffers.push({byteLength:logical,extensions:{[ext]:{fallback:true}}})
   write((textures?'ktx-':'lossless-')+key,g,chunks)
 }
}
