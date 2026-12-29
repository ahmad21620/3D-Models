// Display::FrameDisplayed timestamps are milliseconds from the start mark.
// Count half-open 1s intervals, including both ends of the route. Between
// presentations a sliding count can only fall as a frame exits on the left.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

export function frameBudget({present,duration}){
  assert.ok(Number.isFinite(duration)&&duration>=1000,'Need a full second of presentation data')
  assert.ok(Array.isArray(present)&&present.every((t,i)=>Number.isFinite(t)&&(!i||t>=present[i-1])),
    'Expected ordered numeric timestamps in milliseconds')
  const frames=[...new Set(present)]
  assert.ok(frames.length>1&&frames[0]>=0&&frames.at(-1)<=duration)
  const gaps=frames.slice(1).map((t,i)=>t-frames[i])
  assert.ok(gaps.every(g=>g>0),'Invalid presentation order')
  const worst=gaps.reduce((peak,t)=>Math.max(peak,t),0),worstAt=frames[gaps.indexOf(worst)]
  const stalls=gaps.filter(t=>t>100).length
  gaps.sort((a,b)=>a-b)
  const p95=gaps[Math.ceil(.95*gaps.length)-1]
  let end=0,when=0
  while(end<frames.length&&frames[end]<1000)end++
  let min=end
  // Examine the instant just after each frame leaves the window,
  // including ties at the far end. Also cover a stalled end of route.
  for(let i=0;i<frames.length;i++){
    const start=frames[i]
    if(start+1000>=duration)break
    while(end<frames.length&&frames[end]<=start+1000)end++
    if(end-i-1<min){min=end-i-1;when=start}
  }
  const fps=frames.length*1000/duration
  const meetsTarget=min>=30&&fps>=30&&p95<=40&&stalls<2
  return {fps,min,when,p95,worst,worstAt,stalls,meetsTarget}
}

// A timing calculation by itself cannot establish hardware provenance.
export function checkDevice(run,expectedGPU){
  assert.ok(expectedGPU?.trim(),'Specify a distinctive GPU renderer substring')
  assert.deepEqual(run.errors,[])
  for(const sample of [run.before,run.after]){
    assert.equal(typeof sample.gpu,'string')
    assert.doesNotMatch(sample.gpu,/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|lavapipe|software adapter/i)
    assert.ok(sample.gpu.toLowerCase().includes(expectedGPU.toLowerCase()),'Unexpected renderer '+sample.gpu)
    assert.equal(sample.gpu,run.before.gpu)
    assert.equal(sample.visible,'visible')
    assert.equal(sample.focus,true,'Focus changed during measurement')
    assert.ok(sample.buffer?.length===2&&sample.buffer.every(n=>Number.isSafeInteger(n)&&n>0))
    assert.deepEqual(sample.buffer,sample.viewport)
    assert.deepEqual(sample.buffer,run.before.buffer)
    assert.equal(sample.samples,4)
    assert.equal(sample.error,0)
  }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const args=process.argv.slice(2)
  const device=args.find(a=>a.startsWith('--gpu='))
  const files=args.filter(a=>!a.startsWith('--'))
  assert.ok(files.length&&files.length+Number(!!device)===args.length,
    'Usage: node frame-budget.mjs [--gpu="renderer substring"] trace.json ...')
  for(const file of files){
    const run=JSON.parse(await readFile(file,'utf8'))
    if(device)checkDevice(run,device.slice(6))
    const result=frameBudget(run.trace??run)
    console.log(JSON.stringify({file,deviceChecked:!!device,...result}))
    if(!result.meetsTarget)process.exitCode=1
  }
}
