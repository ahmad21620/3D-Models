import * as T from 'three'
import {behindSlab} from '../src/obsidian/slabVisibility.js'
import {cores,ramp,roofHeight} from '../src/obsidian/access.js'
import {rise} from '../src/obsidian/plans.js'
import assert from 'node:assert/strict'
import {spatialBatches} from '../src/obsidian/spatialBatches.js'

// The pose and its colour must follow the same stable index through
// partial views, full reflections, an empty frame and slot wraparound.
const root=new T.Group()
function field(){
  const o=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),93)
  for(let i=0;i<o.count;i++){
    o.setMatrixAt(i,new T.Matrix4().makeTranslation(i-46,0,0))
    o.setColorAt(i,new T.Color(i/93,1,0))
  }
  root.add(o)
  return o
}
const source=field(),mapped=field()
mapped.geometry.setAttribute('finishIndex',new T.InstancedBufferAttribute(new Uint8Array(93),1))
root.updateMatrixWorld(true)
const update=spatialBatches(root)
const projection=new T.Matrix4(),slots=new Set()
function verify(x,first,count,all=false){
  projection.makeOrthographic(x-1,x+1,1,-1,-1,1)
  update(projection,all)
  assert.equal(mapped.count,93)
  assert.equal(source.count,count)
  const {instanceMatrix:m,instanceColor:c}=source
  const attributes=Object.values(source.geometry.attributes)
  assert(attributes.includes(m)&&attributes.includes(c))
  const version=m.version
  update(projection,all)
  assert.equal(source.instanceMatrix,m)
  assert.equal(source.instanceColor,c)
  assert.equal(m.version,version)
  for(let i=0;i<count;i++){
    assert.equal(m.array[16*i+12],first+i-46)
    assert.equal(c.array[3*i],Math.fround((first+i)/93))
  }
  slots.add(m)
}
for(let j=0;j<3;j++){
  verify(-42,0,20)
  verify(45,80,13)
  verify(100,0,0)
  verify(0,0,93,true)
  verify(0,40,20)
  verify(-26,0,40)
}
assert.equal(slots.size,4)
const extent=(x,z)=>new T.Box3(new T.Vector3(x-.3,.2,z-.3),new T.Vector3(x+.3,1.4,z+.3))
const above=rise[6]+roofHeight
const eye=new T.Vector3(22,1.62,23)
assert(behindSlab(extent(22,23),above,eye,1))
assert(!behindSlab(extent(22,23),0,eye,1))
assert(behindSlab(extent(22,23),0,new T.Vector3(22,roofHeight+1.62,23),6))
assert(!behindSlab(extent(65,13),above,new T.Vector3(86,1.62,27),1))
assert(!behindSlab(extent(ramp.head,ramp.z),0,new T.Vector3(ramp.foot,1.62,ramp.z),0))
for(const x of cores){
  // The actual reverse view over the top landing exposed a thin strip
  // of foliage in the opening. A flat cap test cannot reject this ray.
  assert(!behindSlab(extent(x+5.7,23),above,new T.Vector3(x-1.12,2.58,14.5),6))
  // From outside the shaft, a sight line through its hole also stays open.
  assert(!behindSlab(extent(x,15),above,new T.Vector3(x,1.62,20),6))
}
console.log('Slabs, ramp clearance and both roof landing apertures passed')
console.log('Stable instance order, four slot reuse, empty, partial and full views passed')

// Grain phase, material and transform must continue to refer to the same
// original piece when a view removes the first several groups of furniture.
for(const indoor of [false,true]){
  const group=new T.Group()
  if(!indoor)group.name='Roof terrace'
  const n=296
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),n)
  const ids=Uint8Array.from({length:n},(_,i)=>i%11)
  mesh.geometry.setAttribute('finishIndex',new T.InstancedBufferAttribute(ids,1))
  for(let i=0;i<n;i++){
    mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0))
    mesh.setColorAt(i,new T.Color(i/n,.3,.2))
  }
  group.add(mesh)
  group.updateMatrixWorld(true)
  const select=spatialBatches(group,false,indoor)
  const streams=new Set()
  for(const x of [241,32,104,-55,211,89,0,54,143]){
    projection.makeOrthographic(x-1,x+1,1,-1,-1,1)
    select(projection)
    const tag=mesh.geometry.attributes.finishIndex
    streams.add(tag)
    assert.equal(x<0,mesh.count===0)
    assert(mesh.count<n)
    for(let i=0;i<mesh.count;i++){
      const index=mesh.instanceMatrix.array[i*16+12]
      assert.equal(tag.getX(i),index*16+ids[index])
      assert.equal(mesh.instanceColor.getX(i),Math.fround(index/n))
    }
  }
  assert.equal(streams.size,4)
  select(null,true)
  assert.equal(mesh.count,n)
  for(let i=0;i<n;i++)assert.equal(mesh.geometry.attributes.finishIndex.getX(i),16*i+ids[i])
}
console.log('Indoor and rooftop finishes retain their original grain after compaction')
