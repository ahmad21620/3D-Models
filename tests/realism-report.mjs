// Summarise every run, including warm-up and outliers. Without --partial,
// fail on missing routes, incomplete walks or lost instrumentation.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2],partial=process.argv.includes('--partial')
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
const config=read(partial?'config':'complete')
const quantile=(a,q)=>a[Math.max(0,Math.ceil(q*a.length)-1)]
const round=x=>Math.round(x*100)/100
const stats=a=>{
  const v=a.filter(Number.isFinite).sort((a,b)=>a-b)
  return v.length?{n:v.length,avg:round(v.reduce((s,n)=>s+n,0)/v.length),
    p50:round(quantile(v,.5)),p95:round(quantile(v,.95)),max:round(v.at(-1))}:null
}
const files=readdirSync(dir).filter(f=>/^\d+-.+\.json$/.test(f)).map(f=>f.slice(0,-5))
const timings={},profiles={},estimates={}
const table=[]
for(const name of files){
  const run=read(name)
  const {before,after,trace,rows,seconds,repeat}=run
  assert.deepEqual(run.errors,[])
  assert.deepEqual(before.buffer,after.buffer)
  assert.equal(before.error+after.error,0)
  assert.equal(before.visible+after.visible,'visiblevisible')
  assert.ok(run.duration>=seconds*repeat*1000-1)
  assert.ok(rows.every(r=>r.calls&&r.triangles&&r.update>=0&&r.submit>=0))
  const transitions=rows.filter(r=>r.rebuild)
  if(/office|soak/.test(name)){
    assert.ok(rows.some(x=>x.side==='3-0'))
    assert.ok(transitions.length>=repeat*2&&transitions.every(x=>x.reused?x.build===0&&x.submit>0:x.build>0))
  }
  const metrics={viewport:before.buffer,msaa:before.samples,gpu:before.gpu,
    load:run.loadMs,seconds:round(run.duration/1000),
    frames:rows.length,interval:stats(rows.map(x=>x.interval)),
    update:stats(rows.map(x=>x.update)),submission:stats(rows.map(x=>x.submit)),
    regularSubmit:stats(rows.filter(x=>!x.rebuild).map(x=>x.submit)),
    calls:stats(rows.map(x=>x.calls)),triangles:stats(rows.map(x=>x.triangles)),
    geometries:stats(rows.map(x=>x.geometries)),textures:stats(rows.map(x=>x.textures)),
    over100:rows.filter(x=>x.interval>100).length,
    longTask:stats(run.longTasks.map(([,d])=>d)),build:stats(transitions.map(r=>r.build)),
    teardown:stats(transitions.map(r=>r.teardown)),firstDraw:stats(transitions.map(r=>r.drawMs)),regularDraw:stats(rows.filter(r=>!r.rebuild).map(r=>r.drawMs)),
    cacheHits:transitions.filter(t=>t.reused).length,
    transitions:transitions.map(t=>[round(t.ms),t.floor,round(t.build),round(t.submit)])}
  if(run.mode==='estimate'){
    const key=name.split('-').slice(0,3).join('-')
    ;((estimates[key]??={})[run.skip]??=[]).push(metrics.interval.avg)
    continue
  }
  if(run.mode==='query'){
    const valid=rows.filter(r=>!r.invalid)
    const groups=new Set(valid.flatMap(r=>Object.keys(r.count)))
    const passes={}
    for(const key of groups){
      const samples=valid.filter(r=>r.count[key])
      assert.ok(samples.every(r=>Number.isFinite(r.gpu[key])&&r.gpu[key]>=0))
      passes[key]={active:stats(samples.map(r=>r.gpu[key])),calls:stats(samples.map(r=>r.count[key])),
        amortized:stats(valid.map(r=>r.gpu[key]||0)).avg}
    }
    profiles[name]={...metrics,passes,discardedQueries:run.discarded,lostFrames:rows.length-valid.length}
    table.push({name,frames:valid.length,...Object.fromEntries(Object.entries(passes).map(([k,v])=>[k,v.active.p50]))})
    continue
  }
  const {draw,dropped,duration}=trace
  const present=[...new Set(trace.present)]
  assert.ok(present.length>2&&draw.length>2&&duration>0)
  assert.ok(Math.abs(duration-run.duration)<50)
  const intervals=present.slice(1).map((t,i)=>t-present[i])
  assert.ok(intervals.every(dt=>dt>=0))
  const fps=round(present.length*1000/duration),display=stats(intervals)
  const slowFrames=intervals.map((dt,i)=>[present[i],dt]).filter(([,dt])=>dt>100)
  const longest=intervals.indexOf(Math.max(...intervals))
  const gapStart=present[longest],near=rows.reduce((a,b)=>Math.abs(a.ms-gapStart)<Math.abs(b.ms-gapStart)?a:b)
  timings[name]={...metrics,presented:present.length,duplicateTimestamps:trace.present.length-present.length,fps,display,drawn:draw.length,
    droppedEvents:dropped.length,uniqueMissed:new Set(dropped.map(e=>e[1])).size,
    partialDrops:dropped.filter(e=>e[2]).length,slowFrames:slowFrames.map(x=>x.map(round)),
    nearWorstGap:[near.at,near.side,round(near.x),round(near.z),round(gapStart)],
    meetsTarget:fps>=30&&display.p95<=40&&slowFrames.length<2}
  table.push({name,frames:rows.length,fps,p95:display.p95,over100:slowFrames.length,max:display.max,
    cpu:metrics.regularSubmit.p50,build:metrics.build?.p50,drops:dropped.length})
}
if(!partial){
  for(const w of config.quick?[config.quickWidth??1366]:[1366,1920]){
    const all=[w+'-cold',w+'-first-office']
    for(const id of ['arrival','office']){
      all.push(w+'-'+id+'-warmup')
      for(let i=1;i<=(config.quick?1:3);i++){
        const key=w+'-'+id+'-'+i
        all.push(key)
        if(!config.quick)assert.ok(timings[key].seconds>=30)
      }
    }
    if(!config.quick&&w===1366){
      all.push('1366-soak')
      assert.ok(timings['1366-soak'].seconds>=300)
    }
    for(const key of all)assert.ok(timings[key],key)
    if(Object.keys(estimates).length===0){
      const passes=['arrival','office','pier'].map(id=>profiles[w+'-profile-'+id].passes)
      const ground=profiles[w+'-profile-ground']
      if(ground)assert.ok(ground.passes.grass?.active.max>0&&ground.passes.plant?.active.max>0)
      if(profiles[w+'-profile-shadow'])passes.push(profiles[w+'-profile-shadow'].passes)
      for(const type of ['room','plant','shadow','reflection'])assert.ok(passes.some(p=>p[type]?.active.max>0),type)
    }
  }
  for(const group of Object.values(estimates)){
    group.deltaMs=Object.fromEntries(['plant','room','shadow','reflection'].map(k=>{
      assert.equal(group[k].length,3)
      return [k,stats(group[k].map((t,i)=>group.none[i]-t))]
    }))
  }
  writeFileSync(join(dir,'summary.json'),JSON.stringify({
    notes:['Times in ms. FrameDisplayed is feedback from the isolated Chrome compositor, including any overlay updates. Duplicate presentation timestamps count once. The physical display is not measured.',
      'DroppedFrame entries can include partial updates. They are reported separately and never added to presented frames.',
      'Update covers collision, navigation and camera path. Submission is wall time in the synchronous render path, including any driver waits. Build is the floor construction subset.',
      'GPU values are elapsed time over contiguous groups of draw submissions during a separate replay, not an additive breakdown of the displayed intervals.',
      'Active excludes frames without that pass. Amortized includes zero when skipped. A/B estimates, if present, are changes in callback interval.'],
    config,timings,profiles,estimates},null,2))
}
console.table(table)
