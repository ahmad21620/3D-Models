import assert from 'node:assert/strict'
import * as T from 'three'
import sharp from 'sharp'
import {valleyGeometry} from '../src/obsidian/foothills.js'
import {valleyStream} from '../src/obsidian/valleyVisibility.js'
import {perennialBed} from '../src/obsidian/perennials.js'
import {plantVisibility,plantPixels} from '../src/obsidian/plantVisibility.js'
import {clearance,footpath} from '../src/obsidian/soil.js'

const {land,forest,map}=valleyGeometry(new T.Vector3(31,48,-71).normalize())
const {land:repeat,forest:repeatTrees}=valleyGeometry()
for(const [g,other] of [[land,repeat],[forest,repeatTrees]]){
  assert.deepEqual(g.index.array,other.index.array)
  const {position,detail}=g.attributes
  assert.deepEqual(position.array,other.attributes.position.array)
  assert.ok(position.array.every(Number.isFinite)&&detail.array.every(Number.isFinite))
  assert.ok(g.index.array.every(v=>v<position.count))
  assert.ok(g.index.count/3<24000)
}
assert.ok(Math.min(...map.image.data.slice(155000,161000))<255)
for(const [name,h] of [['woodland',1024],['perennials',256]]){
  const image=sharp('public/finishes/'+name+'.webp')
  const metadata=await image.metadata()
  assert.equal(metadata.width,1024)
  assert.equal(metadata.height,h)
  assert.ok(metadata.hasAlpha)
}
const {position,detail}=land.attributes
const exits=[]
for(let j=0;j<position.count;j++){
  if(detail.getX(j)===1&&detail.getZ(j)===0&&detail.getY(j)<0){
    const x=position.getX(j),z=position.getZ(j),w=detail.getW(j)
    assert.ok(Math.abs(position.getY(j)-.1)<1e-6)
    if(Math.abs(x)===54)exits.push([x,z+w])
    else exits.push([x+w,z])
  }
}
assert.deepEqual(exits,[[54,9],[54,-28],[-54,-28],[22,38],[22,-38],[-19,-38]])
for(let i=0;i<forest.attributes.position.count;i+=4){
  const x=forest.attributes.position.getX(i),z=forest.attributes.position.getZ(i)
  assert.ok(Math.abs(x)>54||Math.abs(z)>38)
}
const camera=new T.PerspectiveCamera(73,16/9,.05,510)
const f=new T.Frustum(),vp=new T.Matrix4(),point=new T.Vector3()
for(const geometry of [land,forest]){
  const mesh=new T.Mesh(geometry)
  const select=valleyStream(mesh,geometry===forest)
  select(null)
  const complete=geometry.index.array.slice()
  const {position,detail}=geometry.attributes
  for(let turn=0;turn<40;turn++){
    camera.position.set(turn%2?22:-34,turn%3?1:13,turn%2?-18:28)
    camera.rotation.set(-.6+turn*.04,turn*.7,0,'YXZ')
    const aerial=turn>=30
    if(aerial){
      const tilt=turn%2?.628:.926,yaw=turn*.61
      camera.fov=turn%2?18:34
      camera.position.setFromSphericalCoords(260,Math.PI/2-tilt,yaw)
      camera.lookAt(0,0,0)
    }else camera.fov=73
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    f.setFromProjectionMatrix(vp)
    select(f)
    const used=new Set(geometry.index.array.subarray(0,geometry.drawRange.count))
    const axis=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0)
    const forward=new T.Vector3(axis.z,0,-axis.x)
    for(const i of complete){
      point.fromBufferAttribute(position,i)
      if(geometry===forest){
        const r=detail.getX(i),reach=aerial?(detail.getZ(i)<8?.22:.51):0
        point.addScaledVector(axis,r*Math.sqrt(1-reach*reach))
        point.addScaledVector(forward,Math.abs(r)*reach*(2*detail.getY(i)-1))
      }
      if(f.containsPoint(point))assert.ok(used.has(i),'Missing visible terrain or tree vertex')
    }
    const version=geometry.index.version
    select(f)
    assert.equal(geometry.index.version,version)
  }
  select(null)
  assert.equal(geometry.drawRange.count,complete.length)
  assert.deepEqual(geometry.index.array,complete)
}
const {records,id,bounds}=perennialBed()
assert.deepEqual(records,perennialBed().records)
const stream=new T.InstancedInterleavedBuffer(records.slice(),12)
const select=plantVisibility(bounds,records,stream)
const eye=new T.Vector3(16,1,22)
for(const focal of [180,410,740]){
  const range=focal/plantPixels[id]
  const n=select(new T.Frustum(...Array.from({length:6},()=>new T.Plane(new T.Vector3(0,1,0),2))),eye,range)
  let kept=0
  for(let i=0;i<records.length;i+=12){
    const x=records[i],z=records[i+1],h=records[i+2]
    assert.ok(clearance(x,z)>.94*h+.04&&footpath(x,z)>.26)
    if(kept<n&&stream.array[12*kept]===x&&stream.array[12*kept+1]===z){kept++;continue}
    assert.ok(h*range<Math.hypot(x-eye.x,eye.y,z-eye.z))
  }
  assert.equal(kept,n)
}
assert.equal(select(null),records.length/12)
assert.deepEqual(stream.array,records)
console.log('Verified six road exits, two transparent atlases, 80 visibility selections and',records.length/12,'plant groups')
