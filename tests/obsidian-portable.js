// Executed in a clean Vite document. Export the same default construction
// path as Walk, with real positions and portable materials in place of GLSL.
import * as T from 'three'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {cores} from '../src/obsidian/spatial'
import {hallway} from '../src/obsidian/Walk'
import {levels,rise} from '../src/obsidian/plans'
import {presets} from '../src/obsidian/project'
import {itemName} from '../src/obsidian/objects'
import {facades,glazing,receptionScreen} from '../src/obsidian/enclosure'
import {portableFinishes,projectFinish} from '../src/obsidian/portableFinishes'
import {prepareSurfaces} from '../src/obsidian/surfaces'
import {finish,finishes} from '../src/obsidian/finishLibrary'
import {prepareModels,modelParts} from '../src/obsidian/models'
import {cafeGlazing,receptionGlass} from '../src/obsidian/cafeGlazing'

function group(parent,name,role,extra={}){
  const g=new T.Group()
  g.name=name
  g.userData={role,...extra}
  parent.add(g)
  return g
}

function glass(name,opacity){
  const mat=new T.MeshStandardMaterial({color:0xc2d7de,roughness:finishes[finish.glass].rough,
    transparent:true,opacity,side:T.DoubleSide,depthWrite:false})
  mat.name=name
  mat.userData={finishID:finish.glass,ior:finishes[finish.glass].ior}
  return mat
}

// Keep each storey's panes under its visibility control. This is the
// same span recipe as curtainWall, in building metres and local elevation.
function windows(parent,i,material){
  const spans=[]
  for(const {spans:edges,yaw,at} of facades[i])for(const {lo,hi,kind} of edges){
    if(kind!=='glass')continue
    const [x,z]=at((lo+hi)/2)
    spans.push(new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(hi-lo,glazing.head-glazing.sill,1))
      .setPosition(x,(glazing.sill+glazing.head)/2,z))
  }
  if(spans.length){
    const panes=new T.InstancedMesh(new T.PlaneGeometry(),material,spans.length)
    spans.forEach((v,j)=>panes.setMatrixAt(j,v))
    panes.name='Curtain glazing '+i
    panes.userData={role:'windows',panes:spans.length}
    parent.add(panes)
  }
  return spans.length
}

// Bake the existing copper and frosted stripe shader once, face on.
// The two separate sides leave the actual central opening unobstructed.
function cafe(parent,q){
  const screen=cafeGlazing(1)
  screen.position.set(0,0,0)
  const stage=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,600)
  const gpu=new T.WebGLRenderer({alpha:true,premultipliedAlpha:false})
  gpu.setSize(768,1024)
  gpu.setClearColor(0,0)
  stage.add(screen)
  screen.material.blending=T.NoBlending
  for(let i=0;i<screen.count;i++){
    const m=new T.Matrix4(),v=new T.Vector3(),s=new T.Vector3()
    screen.getMatrixAt(i,m)
    m.decompose(v,new T.Quaternion(),s)
    lens.position.set(v.x,v.y,500)
    lens.left=-s.x/2;lens.right=s.x/2;lens.top=s.y/2;lens.bottom=-s.y/2
    lens.updateProjectionMatrix()
    gpu.render(stage,lens)
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=1024
    canvas.getContext('2d').drawImage(gpu.domElement,0,0)
    const mat=glass('Cafe film '+(i?'right':'left'),1)
    mat.color.set(0xffffff)
    mat.map=new T.CanvasTexture(canvas)
    mat.map.colorSpace=T.SRGBColorSpace
    const pane=new T.Mesh(new T.PlaneGeometry(s.x,s.y),mat)
    pane.position.copy(v);pane.position.z+=q.d/2
    pane.name=mat.name
    parent.add(pane)
  }
  screen.material.dispose();screen.geometry.dispose()
  gpu.dispose();gpu.forceContextLoss()
}

function sanitize(g,mapped){
  const {normal:n}=g.attributes
  const p=new T.Vector3(),t=new T.Vector3()
  for(let i=0;i<n.count;i++){
    p.fromBufferAttribute(n,i)
    if(p.lengthSq()<1e-10)p.set(0,1,0)
    p.normalize()
    n.setXYZ(i,p.x,p.y,p.z)
  }
  if(!mapped)return
  g.computeTangents()
  const a=g.attributes.tangent
  for(let i=0;i<a.count;i++){
    t.fromBufferAttribute(a,i)
    if(!(t.lengthSq()>1e-8)){
      p.fromBufferAttribute(n,i)
      t.set(0,Math.abs(p.y)<.9?1:0,Math.abs(p.y)<.9?0:1).cross(p)
    }
    t.normalize()
    a.setXYZW(i,t.x,t.y,t.z,a.getW(i)<0?-1:1)
  }
}

// Combine manufacturing parts by object and explicit finish. Keep colour
// per vertex so a family of tints only needs one set of PBR maps. Reuse an
// assembly only when its input geometry, local transforms and finishes agree.
function assembler(){
  const bank=portableFinishes(),cache=new Map(),types=new Map(),special=new Map()
  const known=new WeakMap()
  let serial=0,parts=0
  function shape(g){
    if(known.has(g))return known.get(g)
    const buffers=[g.attributes.position,g.attributes.normal,g.attributes.uv,g.index].map(a=>a?.array)
    const key=buffers.map(a=>a?.length).join('/')
    if(!types.has(key))types.set(key,[])
    const set=types.get(key)
    let match=set.find(e=>e.buffers.every((a,i)=>a===buffers[i]||a.every((v,j)=>v===buffers[i][j])))
    if(!match){match={id:++serial,buffers};set.push(match)}
    known.set(g,match.id)
    return match.id
  }
  function material(o,id,tint){
    const m=o.material
    if(m.isShaderMaterial){
      if(id!==finish.glass)throw Error('Unclassified shader '+o.name)
      if(!special.has('glass'))special.set('glass',glass('Drinking glass',.21))
      return special.get('glass')
    }
    if(m.map){
      const k=m.map.source.uuid+' '+m.map.offset.toArray()+' '+m.map.repeat.toArray()
      if(!special.has(k)){
        const sign=new T.MeshBasicMaterial({map:m.map})
        sign.name=(o.isInstancedMesh?'Display ':'Wayfinding ')+special.size
        special.set(k,sign)
      }
      return special.get(k)
    }
    if(m.isMeshBasicMaterial){
      const key='Diffuser '+tint.getHexString()
      if(!special.has(key)){
        const diffuser=new T.MeshStandardMaterial({color:tint,emissive:tint,emissiveIntensity:.9,roughness:.36})
        diffuser.name=key
        special.set(key,diffuser)
      }
      return special.get(key)
    }
    if(m.emissive?.getHex()&&!o.isInstancedMesh){
      const sign=m.clone()
      sign.name='Obsidian lettering'
      return sign
    }
    const mat=bank.get(id,0xffffff)
    mat.name=finishes[id].name
    mat.vertexColors=true
    if(m.side===T.DoubleSide)mat.side=T.DoubleSide
    if(mat.roughnessMap)mat.metalnessMap=mat.roughnessMap
    return mat
  }
  const pos=new T.Vector3(),nrm=new T.Vector3(),normalMatrix=new T.Matrix3()
  function bake(rows,mat){
    const key=rows.map(({type,pose,tint})=>type+' '+tint.getHexString()+' '+pose.elements.map(x=>Math.round(x*100000)).join(' ')).join('|')
    let byShape=cache.get(mat)
    if(!byShape)cache.set(mat,byShape=new Map())
    if(byShape.has(key))return byShape.get(key)
    let vertices=0,indices=0
    for(const {g} of rows){
      vertices+=g.attributes.position.count
      indices+=g.index?.count??g.attributes.position.count
    }
    const geom=new T.BufferGeometry()
    const position=new T.BufferAttribute(new Float32Array(vertices*3),3)
    const normal=new T.BufferAttribute(new Float32Array(vertices*3),3)
    const uv=mat.map&&new T.BufferAttribute(new Float32Array(vertices*2),2)
    const color=mat.vertexColors&&new T.BufferAttribute(new Uint8Array(vertices*4),4,true)
    const index=new T.BufferAttribute(vertices>65535?new Uint32Array(indices):new Uint16Array(indices),1)
    let offset=0,ix=0
    for(const {g,pose,id,tint} of rows){
      const shape=g.attributes,sz=new T.Vector3().setFromMatrixScale(pose)
      const projected=mat.normalMap?projectFinish(g,id,sz.toArray()):null
      const tex=projected?.attributes.uv??shape.uv
      const scale=mat.normalMap?1.58:1
      normalMatrix.getNormalMatrix(pose)
      for(let j=0;j<shape.position.count;j++){
        const k=offset+j
        pos.fromBufferAttribute(shape.position,j).applyMatrix4(pose)
        nrm.fromBufferAttribute(shape.normal,j).applyMatrix3(normalMatrix)
        position.setXYZ(k,pos.x,pos.y,pos.z);normal.setXYZ(k,nrm.x,nrm.y,nrm.z)
        if(uv)uv.setXY(k,tex.getX(j),tex.getY(j))
        if(color)color.setXYZW(k,Math.min(tint.r*scale,1),Math.min(tint.g*scale,1),Math.min(tint.b*scale,1),1)
      }
      const inverted=pose.determinant()<0
      for(let j=0;j<(g.index?.count??shape.position.count);j++){
        const k=inverted?j+2-2*(j%3):j
        index.array[ix++]=offset+(g.index?g.index.getX(k):k)
      }
      offset+=shape.position.count
      projected?.dispose()
    }
    geom.setAttribute('position',position);geom.setAttribute('normal',normal)
    if(color)geom.setAttribute('color',color)
    if(uv)geom.setAttribute('uv',uv)
    geom.setIndex(index)
    sanitize(geom,!!mat.normalMap)
    byShape.set(key,geom)
    return geom
  }
  function collect(root){
    const bins=new Map()
    function add(o,j,inverse){
      const g=o.geometry,pose=new T.Matrix4(),tint=new T.Color()
      if(o.isInstancedMesh){
        o.getMatrixAt(j,pose)
        if(o.instanceColor)o.getColorAt(j,tint)
        else if(o.material.color)tint.copy(o.material.color)
      }else if(o.material.color)tint.copy(o.material.color)
      pose.premultiply(o.matrixWorld).premultiply(inverse)
      if(!pose.elements.every(Number.isFinite))throw Error('Invalid pose')
      const id=o.userData.finishes?.[j]??o.material.userData.finishID??finish.plaster
      const mat=material(o,id,tint)
      if(!bins.has(mat))bins.set(mat,[])
      bins.get(mat).push({g,pose,tint,id,type:shape(g)})
      parts++
    }
    function finishBatch(){
      for(const [mat,rows] of bins){
        const m=new T.Mesh(bake(rows,mat),mat)
        m.name=root.name+' / '+mat.name
        m.userData={parts:rows.length}
        root.add(m)
      }
      bins.clear()
    }
    return {add,finish:finishBatch}
  }
  return {collect,get parts(){return parts},dispose:bank.dispose}
}


function partition(kit,input,fixed,targets=new Map()){
  const batches=new Map()
  input.traverse(o=>{
    if(!o.isMesh||(!o.isInstancedMesh&&o.material.transparent))return
    for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
      const tag=o.userData.ids?.[j]
      const dest=targets.get(tag)||fixed
      if(!batches.has(dest)){
        dest.updateWorldMatrix(true,false)
        batches.set(dest,{inverse:dest.matrixWorld.clone().invert(),batch:kit.collect(dest)})
      }
      const {inverse,batch}=batches.get(dest)
      batch.add(o,j,inverse)
    }
  })
  for(const {batch} of batches.values())batch.finish()
  for(const dest of targets.values())if(!dest.children.length)throw Error('Missing '+dest.name)
}

export async function archive(){
  const [ready]=await Promise.all([prepareSurfaces(),prepareModels()])
  if(!ready||modelParts('task-chair')?.length!==4)throw Error('Missing surfaces or editable chair')
  const scene=new T.Scene(),kit=assembler(),panes=glass('Curtain glass',.15)
  scene.name='Obsidian'
  const counts={levels:levels.length,areas:0,items:0,fixtures:0,windows:0,chairParts:0}
  for(const [i,name] of levels.entries()){
    const storey=hallway(i,new T.Scene(),{},1,true)
    storey.updateMatrixWorld(true)
    const floor=group(scene,'Floor '+i+' '+name,'floor',{index:i,elevation:rise[i]})
    const core=group(floor,'Building fabric '+i,'fabric')
    const areas=new Set()
    for(const {q,group:input} of storey.userData.rooms){
      areas.add(input)
      counts.areas++
      const area=group(floor,'Area '+q.key+' '+q.name,'area',{key:q.key})
      area.position.copy(input.position)
      area.rotation.copy(input.rotation)
      const built=group(area,'Fixed '+q.key,'fixed')
      const furniture=group(area,'Furnishings '+q.key,'furnishings')
      const lighting=group(area,'Lighting '+q.key,'lighting')
      const targets=new Map()
      for(const type of ['items','lights'])for(const e of presets[q.key][type]){
        const fixture=type==='lights'
        const item=group(fixture?lighting:furniture,e.id+' '+(fixture?'Luminaire':itemName(e)),
          fixture?'fixture':'item',{key:e.id})
        counts[fixture?'fixtures':'items']++
        item.position.set(e.x,fixture?e.y:0,e.z)
        item.rotation.y=(e.a||0)*Math.PI/180
        targets.set(e.id,item)
      }
      input.traverse(o=>{if(o.userData.model==='task-chair')counts.chairParts+=o.count})
      partition(kit,input,built,targets)
      if(q.key==='1-0')cafe(built,q)
      if(receptionScreen(q)){
        const pane=receptionGlass(true)
        pane.material.dispose()
        pane.material=glass(pane.name,.075)
        built.add(pane)
      }
    }
    const stairs=storey.children.filter(o=>o.isGroup&&cores.includes(o.position.x)&&!areas.has(o))
    if(stairs.length!==(i===levels.length-1?0:cores.length))throw Error('Stair count on '+i)
    const structure=group(core,'Structure '+i,'structure')
    partition(kit,storey.userData.shell,structure)
    storey.remove(storey.userData.shell,...stairs,...areas)
    for(const [j,g] of stairs.entries())partition(kit,g,group(core,'Stair '+i+'-'+j,'stair'))
    partition(kit,storey,core)
    counts.windows+=windows(core,i,panes)
    floor.position.y=rise[i]
    console.log('Built '+name+' '+kit.parts+' parts')
  }
  if(!counts.chairParts)throw Error('Unexpected legacy chairs')
  const bytes=await new GLTFExporter().parseAsync(scene,{binary:true,trs:true,onlyVisible:true})
  const link=document.createElement('a')
  link.download='Obsidian.glb'
  link.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}))
  link.click()
  kit.dispose()
  return {...counts,parts:kit.parts,bytes:bytes.byteLength}
}
