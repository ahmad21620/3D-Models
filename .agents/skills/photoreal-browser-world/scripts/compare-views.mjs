// Sum complete frame submissions across exactly matched camera manifests.
// Input directories hold one JSON file per camera, as described in SKILL.md.
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const required=['position','yaw','pitch','fov','seconds','buffer','samples','gpu']
const optional=['key','i','sun','sunColor','preset','weather','seed']
const percent=(a,b)=>Math.round(10000*(1-b/a))/100
export function compareView(name,a,b){
  for(const sample of [a,b]){
    assert.equal(sample.error,0,name+' WebGL error')
    assert.deepEqual(sample.errors,[],name+' browser error')
    for(const k of required)assert.ok(sample.state[k]!=null,name+' missing '+k)
    for(const k of ['triangles','calls']){
      const n=sample.state.totals[k]
      assert.ok(Number.isSafeInteger(n)&&n>0,name+' invalid '+k)
    }
  }
  for(const key of [...required,...optional]){
    assert.deepEqual(a.state[key],b.state[key],name+' mismatched '+key)
  }
  const {triangles:before,calls:callsBefore}=a.state.totals
  const {triangles:after,calls:callsAfter}=b.state.totals
  return {name,before,after,percentSaved:percent(before,after),callsBefore,callsAfter}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [base,next,...names]=process.argv.slice(2)
  assert.ok(base&&next&&names.length,'Usage: node compare-views.mjs baselineDir candidateDir viewName ...')
  assert.equal(new Set(names).size,names.length,'Duplicate camera')
  const rows=[]
  for(const name of names){
    assert.match(name,/^[a-zA-Z0-9_-]+$/)
    const get=async dir=>JSON.parse(await readFile(join(dir,name+'.json'),'utf8'))
    rows.push(compareView(name,await get(base),await get(next)))
  }
  const sum=key=>rows.reduce((n,r)=>n+r[key],0)
  const before=sum('before'),after=sum('after')
  const total={before,after,percentSaved:percent(before,after),callsBefore:sum('callsBefore'),callsAfter:sum('callsAfter')}
  console.log(JSON.stringify({base,next,rows,total},null,2))
}
