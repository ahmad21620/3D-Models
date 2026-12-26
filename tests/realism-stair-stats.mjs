// Attribute distinct Chrome presentations to elapsed stair intervals.
// Trace events have no camera ID. A boundary can include a queued frame
// from the preceding room. Report the full-route measurements alongside.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]
const read=file=>JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'))
const {timings}=read('summary')
const stats={}
const round=n=>Number(n.toFixed(2))
for(const key of Object.keys(timings).filter(k=>/-(first-office|office-\d+|soak)$/.test(k))){
 const run=read(key)
 const {rows,trace,repeat}=run
 const times=[...new Set(trace.present)]
 const gaps=[],flights=[]
 // The first office pass and soak can switch to the starting floor at t=0.
 // Count only crossings during the actual flight.
 const changes=rows.filter((r,i)=>i>0&&r.rebuild)
 let start
 for(const r of rows){
   if(r.side==='stairs'){
     start??=r.ms
   }else if(start!==undefined){
     const end=r.ms
     const hits=times.filter(t=>t>=start&&t<end)
     const durations=hits.slice(1).map((t,i)=>t-hits[i])
     gaps.push(...durations)
     flights.push({start:round(start),end:round(end),presentations:hits.length,fps:round(hits.length*1000/(end-start)),worstGap:round(Math.max(...durations))})
     start=undefined
   }
 }
 assert.equal(flights.length,repeat*2)
 assert.equal(changes.length,repeat*2)
 assert.ok(changes.every(x=>x.side==='stairs'&&x.reused&&x.build===0))
 gaps.sort((a,b)=>a-b)
 const count=flights.reduce((s,f)=>s+f.presentations,0)
 const duration=flights.reduce((s,f)=>s+f.end-f.start,0)
 const report={fps:round(count*1000/duration),minFlight:Math.min(...flights.map(f=>f.fps)),
   p95:round(gaps[Math.ceil(.95*gaps.length)-1]),over100:gaps.filter(d=>d>100).length,
   max:round(gaps.at(-1)),switches:changes.length,rebuilds:0,maxHandoffSubmit:round(Math.max(...changes.map(x=>x.submit)))}
 stats[key]={...report,flights}
 console.log(key,JSON.stringify(report))
}
writeFileSync(join(dir,'stairs.json'),JSON.stringify(stats,null,2))
