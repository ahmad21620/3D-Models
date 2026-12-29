import assert from 'node:assert/strict'
import * as T from 'three'
import {plantVisibility} from '../src/obsidian/plantVisibility.js'
import {wallOcclusion} from '../src/obsidian/wallOcclusion.js'
import {leafBlade} from '../src/obsidian/leafBlade.js'

const V=T.Vector3,box=(x,z,r=.1,y=1)=>new T.Box3(new V(x-r,y,z-r),new V(x+r,y+.5,z+r))
const origin=new V(0,1.62,0)
const closed=wallOcclusion([[-3,-1,-3,1],[3,1,3,-1]])
closed.prepare(origin)
for(const x of [-7,7]){
  assert(closed.hides(box(x,0)))
  assert(!closed.hides(box(x,0,.1,3)))
  assert(!closed.hides(box(x,0,.1,0)))
  assert(!closed.hides(box(x,2.4,.4)))
  assert(!closed.hides(box(x/3,0)))
}
for(const eye of [null,new V(0,3.8,0),new V(0,-.3,0),new V(-2.87,1,0)]){
  closed.prepare(eye)
  assert(!closed.hides(box(-7,0)))
}
// A narrow opening, even one smaller than a depth cell, is never sealed.
const gap=wallOcclusion([[3,-2,3,.008],[3,.01,3,2]])
gap.prepare(origin)
assert(!gap.hides(box(7,0)))
assert(gap.hides(box(7,1)))

let seed=514733
const rand=()=> (seed=seed*16807%2147483647)/2147483647
let hidden=0
for(let j=0;j<90;j++){
  const theta=rand()*2*Math.PI,c=Math.cos(theta),s=Math.sin(theta)
  const distance=1+3*rand(),width=1+rand()
  const wall=wallOcclusion([[distance*c-width*s,distance*s+width*c,distance*c+width*s,distance*s-width*c]])
  wall.prepare(origin)
  for(let k=0;k<200;k++){
    const b=box(rand()*20-10,rand()*20-10,rand()*.65)
    if(!wall.hides(b))continue
    hidden++
    for(const {x} of [b.min,b.max])for(const {z} of [b.min,b.max]){
      const along=x*c+z*s
      assert(along>distance)
      assert(Math.abs((z*c-x*s)*distance/along)<width)
    }
  }
}
assert(hidden>1000)
console.log(hidden,'occluded boxes checked against analytic intersections')

const records=new Float32Array(500*12),bounds=new T.Box3()
const plants=[]
for(let j=0;j<records.length;j+=12){
  records.set([20*rand()-10,20*rand()-10,.04+.42*rand()],j)
  for(let k=3;k<12;k++)records[j+k]=rand()
  const size=records[j+2]
  const b=box(records[j],records[j+1],1.06*size+.04,-.03)
  b.max.y=size*1.66+.012
  bounds.union(b)
  plants.push(b)
}
const stream=new T.InstancedInterleavedBuffer(records.slice(),12)
const select=plantVisibility(bounds,records,stream)
const camera=new T.PerspectiveCamera(73,16/9,.025,520)
const clip=new T.Frustum(),vp=new T.Matrix4(),gpu=stream.array.slice()
for(let i=0;i<180;i++){
  camera.position.set(rand()*22-11,rand()*4,rand()*22-11)
  camera.rotation.set(-rand(),6.28*rand(),0,'YXZ')
  camera.updateMatrixWorld()
  clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const f=i%13===0?null:clip
  const n=select(f),version=stream.version
  assert.equal(select(f),n)
  assert.equal(version,stream.version)
  assert(stream.updateRanges.length<=1)
  if(i%4===0)continue // skipped draw, preserve the unconsumed update
  for(const {start,count} of stream.updateRanges)gpu.set(stream.array.subarray(start,start+count),start)
  stream.clearUpdateRanges()
  let at=0
  for(let j=0;j<plants.length;j++){
    if(f&&!f.intersectsBox(plants[j]))continue
    for(let k=0;k<12;k++)assert.equal(gpu[at++],records[j*12+k])
  }
  assert.equal(at,n*12)
}
assert.equal(select(null),plants.length)
assert.deepEqual(stream.array,records)
console.log('180 plant views, skipped uploads, record order and full restore passed')
const blade=leafBlade()
assert(new V().fromBufferAttribute(blade.attributes.position,1).equals(new V(0,-.5,0)))
for(let i=0;i<blade.attributes.normal.count;i++){
  assert(Math.abs(new V().fromBufferAttribute(blade.attributes.normal,i).length()-1)<1e-5)
}
console.log('Leaf heel and finite unit normals passed')
