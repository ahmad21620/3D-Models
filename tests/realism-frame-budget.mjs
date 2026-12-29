import assert from 'node:assert/strict'
import {frameBudget,checkDevice} from '../.agents/skills/photoreal-browser-world/scripts/frame-budget.mjs'

const regular=Array.from({length:120},(_,i)=>i*25)
const run=(present,duration=3000)=>frameBudget({present,duration})
assert.equal(run(regular).min,40)
assert.ok(run(regular).meetsTarget)
assert.equal(run(regular.flatMap(x=>[x,x])).fps,40)
assert.equal(run(regular,1000+1975).min,40)
assert.equal(run(regular.slice(0,40),1000).min,40)
assert.equal(run(regular.slice(0,40)).min,0)
assert.equal(run(regular.slice(40)).min,0)
const stall=run(regular.filter(t=>t<=525||t>950))
assert.ok(stall.fps>30&&!stall.meetsTarget)
assert.equal(stall.min,23)
assert.equal(stall.worst,450)
assert.equal(stall.worstAt,525)
assert.equal(stall.stalls,1)
const uneven=run(regular.map((x,i)=>x+(i%2?20:0)))
assert.equal(uneven.min,40)
assert.equal(uneven.p95,45)
assert.ok(!uneven.meetsTarget)
const repeated=run(regular.filter(t=>!(t>200&&t<=300||t>1700&&t<=1800)))
assert.equal(repeated.stalls,2)
assert.ok(repeated.min>=30&&repeated.p95<=40&&!repeated.meetsTarget)
assert.throws(()=>run([0,5,4]))
assert.throws(()=>run([]))
console.log('Frame windows, duplicate feedback, gaps and invalid traces passed')

assert.throws(()=>run([0,5,4,5]))
assert.throws(()=>run([0,'5']))
const sample={gpu:'Intel(R) Example',focus:true,visible:'visible',buffer:[1366,768],viewport:[1366,768],samples:4,error:0}
const verify=after=>checkDevice({before:sample,after:{...sample,...after},errors:[]},'Intel(R)')
verify({})
for(const change of [{gpu:'Intel(R) SwiftShader'},{gpu:'Intel(R) Other'},{focus:false},
  {visible:'hidden'},{buffer:[1000,600]},{samples:2},{error:1}]){
  assert.throws(()=>verify(change))
}
console.log('Adapter, focus, buffer size, MSAA and renderer error checks passed')

// For millisecond-aligned samples the count can change at integer
// boundaries or immediately after them. An independent half-ms scan
// also exercises ties, gaps at route ends and brief drops between ticks.
let seed=9107
const rand=()=> (seed=seed*16807%2147483647)/2147483647
for(let test=0;test<40;test++){
  const duration=1000+Math.floor(rand()*2400)
  const present=[]
  for(let t=Math.floor(rand()*57);t<=duration;t+=5+Math.floor(rand()*58))present.push(t)
  let min=Infinity
  for(let t=0;t<=duration-1000;t+=.5){
    let count=0
    for(const frame of present)if(frame>=t&&frame<t+1000)count++
    min=Math.min(min,count)
  }
  assert.equal(frameBudget({duration,present}).min,min)
}
console.log('Exact rolling minima agreed with 40 independent half-millisecond scans')
