import * as T from 'three'
import {cutout,mapleMaterial} from './foliage'
import {finish as surface} from './finishLibrary'
import {scale} from './site'

// The first furnished room and one street specimen use these imports.
// Geometry is shared for the life of the page. A late download cannot
// replace a selected object, interrupt an edit or change a saved project.
export const placement={chair:'3-1f2',tree:'east-verge-03',x:24.86,z:-3.15,radius:.21}
const assets=new Map()
const catalog=[
  ['task-chair',['fabric','polymer','satin','graphite']],
  ['field-maple',['maple-bark','maple-shoot','maple-leaf']]
]
export const modelParts=name=>assets.get(name)
export async function prepareModels(){
  if(new URLSearchParams(location.search).get('models')==='legacy')return
  const stop=new AbortController()
  let timer
  const cutoff=new Promise(resolve=>{
    timer=setTimeout(()=>{stop.abort();resolve(null)},6500)
  })
  const fetchAll=async()=>{
    const modules=Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/libs/meshopt_decoder.module.js')])
    // A slow street tree must not discard a chair that has already
    // decoded. Install each complete model before the common deadline
    // and keep the built-in version for any missing or invalid one.
    return Promise.allSettled(catalog.map(async([key,slots])=>{
      const [response,[{GLTFLoader},{MeshoptDecoder}]]=await Promise.all([
        fetch('/models/obsidian/'+key+'.glb',{signal:stop.signal}),modules
      ])
      const loader=new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      if(!response.ok)throw Error(key+' unavailable')
      const {scene}=await loader.parseAsync(await response.arrayBuffer(),'')
      const parts=[]
      scene.updateMatrixWorld(true)
      scene.traverse(m=>{
        if(!m.isMesh)return
        const {geometry:g,material}=m
        if(!g.attributes.normal||!g.attributes.uv||!slots.includes(material.name))throw Error(key+' invalid primitive')
        if(key==='field-maple'&&material.name!=='maple-bark'&&
           !['_lightpos','_lightneg','_bend'].every(a=>g.attributes[a]))throw Error('Missing canopy data')
        g.applyMatrix4(m.matrixWorld)
        g.name=key+'-'+material.name
        g.userData.sharedModel=true
        g.computeBoundingBox()
        g.computeBoundingSphere()
        parts.push({geometry:g,material})
      })
      if(slots.some(s=>!parts.some(m=>m.material.name===s)))throw Error(key+' missing finish')
      if(!stop.signal.aborted)assets.set(key,parts)
    }))
  }
  try{
    await Promise.race([cutoff,fetchAll()])
  }finally{clearTimeout(timer)}
}

// Accept the same object ids used by Room's per-instance hit testing.
// Matrices in the editable batch are local to the individual piece.
export function addChair(batch,item,base,tint){
  if((item.role!=='work'&&!/^3-1f[1-6]$/.test(item.id))||!assets.has('task-chair')||!batch.chair)return false
  batch.chair(item,base,tint)
  return true
}
export function chairBatch(root){
  const rows=[]
  function chair({id,x,z,a=0},base,tint){
    const pose=new T.Matrix4().makeRotationY(a*Math.PI/180).setPosition(x,base,z)
    rows.push({pose,id,tint})
  }
  function finish(){
    if(!rows.length)return
    for(const {geometry,material} of assets.get('task-chair')){
      const mat=material.clone()
      mat.userData.finishID=mat.name==='fabric'?surface.linen:mat.name==='satin'?surface.steel:surface.powder
      const mesh=new T.InstancedMesh(geometry,mat,rows.length)
      mesh.name=geometry.name
      mesh.userData.ids=rows.map(o=>o.id)
      mesh.userData.model='task-chair'
      rows.forEach(({pose,tint},index)=>{
        mesh.setMatrixAt(index,pose)
        mesh.setColorAt(index,mat.name==='fabric'?new T.Color(tint):mat.color)
      })
      mat.color.set(0xffffff)
      mesh.castShadow=mesh.receiveShadow=true
      root.add(mesh)
    }
    rows.length=0
  }
  return {chair,finish}
}

export function streetTree(root,env,x,z){
  const parts=assets.get('field-maple')
  if(!parts||x!==placement.x||z!==placement.z)return false
  const tree=new T.Group()
  tree.name=placement.tree
  tree.position.set(x,0,z)
  tree.scale.setScalar(scale)
  for(const {geometry,material} of parts){
    const mat=material.clone()
    if(geometry.attributes._collar){
      mat.defines={...mat.defines,USE_UV1:1}
      mat.onBeforeCompile=s=>{
        const link='varying vec3 barkSocket;\n'
        s.vertexShader=link+'attribute float _collar;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          barkSocket=vec3(uv1,_collar);
        `)
        // Keep the grain sharp on both surfaces. Interpolating a single UV
        // between two cylinders stretches the fissures at the fork.
        s.fragmentShader=link+s.fragmentShader.replace('#include <map_fragment>',`
          vec4 bark=texture2D(map,vMapUv);
          if(barkSocket.z>0.)bark=mix(bark,texture2D(map,barkSocket.xy),barkSocket.z);
          diffuseColor*=bark;
        `)
      }
    }
    mapleMaterial(mat,env)
    const mesh=new T.Mesh(geometry,mat)
    mesh.castShadow=mesh.receiveShadow=true
    if(mat.alphaToCoverage)cutout(mesh,env)
    mesh.userData.vegetation=true
    mesh.name=geometry.name
    tree.add(mesh)
  }
  root.add(tree)
  return true
}
