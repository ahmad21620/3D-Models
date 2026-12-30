import * as T from 'three'
import {behindSlab} from '../src/obsidian/slabVisibility.js'
import {cores,ramp,roofHeight} from '../src/obsidian/access.js'
import {rise} from '../src/obsidian/plans.js'
import {districtPosition,scale} from '../src/obsidian/site.js'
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

// Both uncoloured streams participate in the main view and the water
// passes. Adjacent runs must retain the original stone phase, including
// after a mirror reveals a disjoint set and the camera returns.
{
  const district=new T.Group()
  const paving=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),64)
  const branches=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),64)
  paving.name='kerb'
  paving.geometry.setAttribute('segmentID',new T.InstancedBufferAttribute(Float32Array.from({length:64},(_,i)=>i),1))
  branches.userData.vegetation=true
  for(const mesh of [paving,branches]){
    mesh.userData.siteBatch=true
    mesh.userData.siteRun=8
    for(let i=0;i<64;i++)mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0))
    district.add(mesh)
  }
  district.updateMatrixWorld(true)
  const gather=spatialBatches(district,true)
  const view=x=>gather(projection.makeOrthographic(x-1,x+1,1,-1,-1,1))
  view(4)
  const buffer=paving.instanceMatrix,version=buffer.version
  view(52)
  view(4)
  assert.equal(paving.instanceMatrix,buffer)
  assert.equal(buffer.version,version,'Return to main view should not trigger another upload')
  for(const x of [4,52,19,100,60,4,null]){
    gather(projection.makeOrthographic(x-1,x+1,1,-1,-1,1),x===null)
    const n=x===null?64:x===100?0:8
    assert.equal(paving.count,n)
    assert.equal(branches.count,n)
    for(let i=0;i<n;i++){
      const id=Math.floor(x/8)*8+i
      assert.equal(paving.geometry.attributes.segmentID.getX(i),id)
      for(const mesh of [paving,branches]){
        assert.equal(mesh.instanceColor,null)
        assert.equal(mesh.instanceMatrix.array[16*i+12],id)
      }
    }
  }
  gather(projection.makeOrthographic(7.6,7.8,1,-1,-1,1))
  assert.equal(paving.count,8)
  assert.equal(branches.count,16,'Wind can move either side into view')
}
console.log('Uncoloured branches, wind margins and paving ids passed')

// A transformed district group has its own local instance coordinates.
// Only the view through the building should apply the floor test. The
// mirror looks up at the same group without a separating slab.
{
  const district=new T.Group(),house=new T.Group()
  district.add(house)
  house.position.set(...districtPosition(22,0,23,1))
  house.scale.setScalar(scale)
  house.rotation.y=.35
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1)
  mesh.userData.siteBatch=true
  mesh.userData.siteRun=1
  house.add(mesh)
  const gather=spatialBatches(district,true)
  const vp=new T.Matrix4().makeOrthographic(-40,40,40,-40,-40,40)
  gather(vp,false,eye,6)
  assert.equal(mesh.count,0)
  gather(vp)
  assert.equal(mesh.count,1)
  gather(vp,false,eye,6)
  assert.equal(mesh.count,0)
  gather(null,true)
  assert.equal(mesh.count,1)
}
console.log('District transforms, slab occlusion and independent mirror visibility passed')

// Constant tints never need to rotate. Source IDs must stay representable
// on either side of the largest batch addressable with a 16-bit attribute.
for(const n of [4096,4097]){
  const r=new T.Group()
  const o=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),n)
  const ids=new Uint8Array(n).fill(9)
  o.geometry.setAttribute('finishIndex',new T.InstancedBufferAttribute(ids,1))
  const tint=new T.Color(.14,.28,.19)
  for(let i=0;i<n;i++){
    o.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0))
    o.setColorAt(i,tint)
  }
  r.add(o)
  r.updateMatrixWorld(true)
  const fixed=o.instanceColor
  const filter=spatialBatches(r,false,true)
  for(const x of [3,0,n-1]){
    filter(projection.makeOrthographic(x-.45,x+.45,1,-1,-1,1))
    assert.equal(o.instanceColor,fixed)
    assert.equal(fixed.version,0)
    const attr=o.geometry.attributes.finishIndex
    assert.equal(attr.array.BYTES_PER_ELEMENT,n===4096?2:4)
    if(x===n-1)assert.equal(attr.getX(o.count-1),x*16+9)
  }
}
console.log('Shared solid tints and exact finish indices at the 16-bit boundary passed')

// Looking up through the trees from across the road, two samples on the
// thin projecting slab can expose low furniture. Exercise the transition
// back to the ordinary floor test as the viewer approaches the building.
{
  const floor=new T.Group()
  floor.userData.slabBase=rise[3]
  const mesh=new T.InstancedMesh(new T.BoxGeometry(.7,1,.68),new T.MeshStandardMaterial(),60)
  for(let i=0;i<60;i++){
    mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(55.48,i<20?.54:.94,5.47))
    mesh.setColorAt(i,new T.Color(.45,.32,.15))
  }
  floor.add(mesh)
  const gather=spatialBatches(floor)
  const vp=new T.Matrix4().makeOrthographic(0,69,4,-1,-50,0)
  const near=new T.Vector3(55.48,1.1,22)
  const orchard=new T.Vector3(60.12,1.09,81.88)
  assert(behindSlab(extent(55.48,5.47),rise[3],orchard,1))
  gather(vp,false,orchard,1)
  assert.equal(mesh.count,20)
  gather(vp,false,near,1)
  assert.equal(mesh.count,0)
  gather(vp,false,orchard,1)
  assert.equal(mesh.count,20)
  gather(null,true)
  assert.equal(mesh.count,60)
}
console.log('Shallow sight lines from the orchard and return to the kerb passed')

// A narrow strip of the library return was disappearing across the
// winter garden. Architectural panels still need the depth test, even
// when the room's movable contents can be rejected behind a solid wall.
{
  const room=new T.Group()
  room.userData.finishRoom={type:'lounge'}
  room.userData.walls=[[-2,-3,2,-3]]
  function make(contents){
    const o=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),260)
    o.userData.interiorContents=contents
    for(let i=0;i<o.count;i++){
      o.setMatrixAt(i,new T.Matrix4().makeScale(.02,2.4,.04).setPosition((i-130)*.003,1.6,-7))
      o.setColorAt(i,new T.Color(1,1,1))
    }
    room.add(o)
    return o
  }
  const panels=make(false),items=make(true)
  const filter=spatialBatches(room,false,true)
  const eye=new T.Vector3(0,1.62,0)
  filter(projection.makeOrthographic(-2,2,4,0,.1,10),false,eye)
  assert.equal(items.count,0)
  assert.equal(panels.count,260)
  filter(projection.makeOrthographic(3,5,4,0,.1,10),false,eye)
  assert.equal(panels.count,0)
  filter(projection,true,eye)
  assert.equal(panels.count,260)
  assert.equal(items.count,260)
}
console.log('Room panels retain depth coverage and independent furniture culling')
