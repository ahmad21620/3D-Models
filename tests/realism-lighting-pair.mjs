// Check the pair together. Independent successful runs can accidentally
// repeat one preset, miss a camera or use different browser settings.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {shots,districtShots,treeShots} from './realism-camera.mjs'

const names=Object.keys(process.env.VESPER_TREES==='1'?treeShots:{...shots,...districtShots,gardenStep:1,crossing:1}).sort()
const [day,sunset]=await Promise.all(process.argv.slice(2,4).map(async (dir,i)=>{
  const rows=JSON.parse(await readFile(join(dir,'report.json'),'utf8'))
  assert.deepEqual(rows.map(row=>row.name).sort(),names)
  for(const row of rows){
    assert.equal(row.state.preset,i+1,dir+' has the wrong solar preset')
    assert.equal(row.changed,0,row.name)
    assert.equal(row.max,0,row.name)
    assert.ok(row.triangles<row.fullTriangles&&row.calls<=row.fullCalls,row.name)
  }
  return new Map(rows.map(row=>[row.name,row.state]))
}))
assert.ok(day&&sunset,'Specify the daylight and sunset run directories')
for(const name of names){
  const a=day.get(name),b=sunset.get(name)
  assert.notDeepEqual(a.sun,b.sun,name+' repeated a solar direction')
  for(const key of ['position','yaw','pitch','i','key','fov','gpu','samples','seconds','buffer','weather']){
    assert.deepEqual(a[key],b[key],name+' mismatched '+key)
  }
}
console.log(names.length+' matched cameras verified in daylight and at sunset')
