// node tests/realism-performance.mjs --cafe --profile --1080p --output=evidence/realism/cafe/native
// New Chrome profile, no weather, native resolution, no user data.
// --access measures the east ramp and the two-way roof stair at both sizes.
// Use --quick to exercise routes and instrumentation before a long run.
// --integrated checks 30 presented FPS on six routes. Match VESPER_GPU
// to the actual adapter. Use --768p or --1080p for a single buffer size.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {access,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {frameBudget,checkDevice} from '../.agents/skills/photoreal-browser-world/scripts/frame-budget.mjs'
import {loadWalk,shots} from './realism-camera.mjs'

// --garage isolates the street ramp and a round trip via both stairs.
const integrated=process.argv.includes('--integrated')
const expectedGPU=process.argv.find(s=>s.startsWith('--gpu='))?.slice(6).trim()||
  process.env.VESPER_GPU?.trim()||'HD Graphics 630'
const budgets=[]
const garageRun=process.argv.includes('--garage')
const buildingRun=process.argv.includes('--building')
const cafeRun=process.argv.includes('--cafe')
const accessRun=process.argv.includes('--access')
const quick=process.argv.includes('--quick')
const fullHD=process.argv.includes('--1080p')
const primary=process.argv.includes('--768p')
assert.ok(!(primary&&fullHD),'Choose one resolution per run or omit both flags')
const quickWidth=fullHD?1920:1366
const sizes=fullHD?[[1920,1080]]:quick||primary?[[1366,768]]:[[1366,768],[1920,1080]]
const selected=integrated?['arrival','office','cafe','roof','ramp','pier']:
  garageRun?['ramp','garageStairs']:
  buildingRun?['office','cafe','ramp','roof']:
  cafeRun?['cafe']:
  accessRun?['ramp','roof','arrival','office']:null
const output=process.argv.find(s=>s.startsWith('--output='))?.slice(9)||
  (integrated?'evidence/realism/device-'+Date.now():null)
assert.ok(output,'Specify --output=... (use a new folder for each set)')
const save=(name,data)=>writeFile(join(output,name+'.json'),JSON.stringify(data))
const power=()=>process.platform!=='win32'?'unknown':execFileSync('powershell.exe',['-NoProfile','-Command',
  'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus.ToString(); powercfg.exe /GETACTIVESCHEME'
]).toString().trim()

// Seconds, x, z, heading, pitch, segment name. Pass every corner exactly
// even when a long frame spans several path segments. Each path closes.
const routes={
  cafe:{level:1,outside:false,points:[
    [0,4.08,8.35,0,-.12,'hall'],[2.2,4.08,5.1,.28,-.18,'door'],
    [3.2,4.48,4.12,.8,-.25,'tables'],[5.2,4.48,1.52,1.69,-.21,'chairs'],
    [7.6,4.48,1.52,3.14,-.24,'pan'],[10,4.48,2.1,4.52,-.25,'bar'],
    [12.7,4.48,4.1,3.41,-.09,'glass'],[13.8,4.08,5.1,3.14,-.02,'aisle'],
    [16.2,4.08,8.35,3.14,.04,'exit'],[18.4,4.08,8.35,Math.PI*2,-.12,'turn']
  ]},
  ramp:{level:1,outside:true,y:-1/3,points:[
    [0,69,8.83,Math.PI/2,-.18,'street'],[7,43,8.83,Math.PI/2,-.13,'down'],
    [8,43,8.83,Math.PI,-.08,'turn'],[11,43,18.9,Math.PI+.2,-.1,'parking'],
    [13,43,18.9,0,-.08,'turn'],[16,43,8.83,0,-.08,'parking'],
    [17,43,8.83,-Math.PI/2,.12,'turn'],[24,69,8.83,-Math.PI/2,.12,'up']
  ]},
  garageStairs:{level:1,outside:false,points:[
    [0,40.5,19.65,0,-.28,'east'],[3.1,40.5,9.6,.65,-.28,'down'],
    [4.1,38.3,9.6,2.36,-.28,'landing'],[7.2,38.3,19.65,2.8,-.19,'garage'],
    [8.2,38.3,19.65,Math.PI/2,-.08,'turn'],[17.2,8.6,19.65,Math.PI/2,-.08,'cross'],
    [18.2,8.6,19.65,0,.14,'west'],[21.3,8.6,9.6,-.65,.14,'up'],
    [22.3,10.8,9.6,-2.36,.14,'landing'],[25.4,10.8,19.65,-2.8,.07,'lobby'],
    [26.4,10.8,19.65,-Math.PI/2,-.08,'turn'],[35.4,40.5,19.65,-Math.PI/2,-.08,'cross'],
    [36.4,40.5,19.65,0,-.28,'east']
  ]},
  roof:{level:6,outside:false,points:[
    [0,8.55,19.65,0,.14,'start'],[3.1,8.55,9.6,-.65,.14,'up'],
    [4.1,10.72,9.6,-2.36,.14,'landing up'],[7.2,10.72,19.65,-2.8,.07,'upper'],
    [8.1,10.72,21.5,-1.57,-.1,'roof'],[11.1,20,21.5,-1.57,-.1,'walk'],
    [13.1,20,21.5,1.57,-.1,'turn'],[16.1,10.72,21.5,1.57,-.1,'walk'],
    [17,10.72,19.65,0,-.11,'core'],[20.1,10.72,9.6,-.65,-.31,'down'],
    [21.1,8.55,9.6,-2.36,-.31,'landing down'],[24.2,8.55,19.65,-2.86,-.19,'lower']
  ]},
  arrival:{level:1,outside:true,points:[
    [0,72.62745,22.6,3.18,.29,'street'],[2,73.97745,22.6,3.18,.29,'tree'],
    [4,73.97745,22.6,1.57,-.018,'turn'],[8,61,22.6,1.05,-.09,'planting'],
    [10,55,22.6,1.57,.14,'canopy'],[14,42,22.6,1.57,-.05,'glass'],
    [15,39,22.6,1.57,-.05,'threshold'],[17,39,22.6,-1.57,-.05,'interior'],
    [20,48,22.6,-1.57,-.04,'exit'],[24,60,22.6,-1.97,-.08,'beds'],
    [28,72.62745,22.6,-1.57,.05,'verge'],[30,72.62745,22.6,3.18-2*Math.PI,.29,'tree']
  ]},
  office:{level:2,outside:false,points:[
    [0,8.55,19.65,0,.14,'core'],[3.1,8.55,9.6,-.65,.14,'up'],
    [4.1,10.72,9.6,-2.36,.14,'landing up'],[7.2,10.72,19.65,-2.8,.07,'upper'],
    [8.2,13.7,19.65,-1.04,-.11,'hall'],[12.2,13.7,6.7,.32,-.11,'corridor'],
    [14.5,6.5,6.7,.3,-.08,'door'],[15.7,6.5,3,1.4,-.17,'desks'],
    [16.7,3.5,3,.8,-.18,'aisle'],[17.6,3.5,.4,.06,-.21,'window'],
    [19.9,3.5,.4,-2.58,-.16,'pan'],[20.8,3.5,3,-2,-.12,'studio'],
    [21.8,6.5,3,-2.72,-.12,'aisle'],[23,6.5,6.7,-2.51,-.08,'door'],
    [25.3,13.7,6.7,-2.45,-.08,'corridor'],[29.3,13.7,19.65,-4.04,-.16,'hall'],
    [30.3,10.72,19.65,-5.7,-.31,'core'],[33.4,10.72,9.6,-6.84,-.31,'down'],
    [34.4,8.55,9.6,-8.84,-.31,'landing down'],[37.5,8.55,19.65,-9.42,-.19,'lower'],
    [39.5,8.55,19.65,-4*Math.PI,.14,'core']
  ]},
  pier:{level:1,outside:true,y:shots.pier.y,points:[0,1,2,3,4].map(t=>[t,shots.pier.x,shots.pier.z+t*.55,shots.pier.a+t*.12,-.17,'pier'])}
}

// This function is injected only into the local Walk module by Playwright.
// Keep driver queries, draw classification and tracing out of the app.
function benchmark(){
  const gl=renderer.getContext()
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const now=()=>performance.now()
  const state=()=>({
    alpha:gl.getContextAttributes().alpha,
    maple:!!district.scene.getObjectByName('field-maple-maple-shoot'),
    chairs:!!levelsInUse.get(3)?.world.getObjectByName('task-chair-fabric'),
    screen:[screen.width,screen.height],viewport:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    samples:gl.getParameter(gl.SAMPLES),gpu:gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    timer:!!ext,visible:document.visibilityState,focus:document.hasFocus(),error:gl.getError()
  })
  const frame=()=>new Promise(requestAnimationFrame)
  const longTasks=[]
  const observe=entries=>longTasks.push(...entries.map(e=>[e.startTime,e.duration]))
  const observer=new PerformanceObserver(list=>observe(list.getEntries()))
  observer.observe({type:'longtask',buffered:true})
  const draw=renderer.renderBufferDirect,paint=renderer.render,shade=renderer.shadowMap.render
  const plants=new WeakSet()
  district.scene.traverse(m=>{
    if(['sprays','verge'].includes(m.name)||m.userData.vegetation||
       (m.isInstancedMesh&&m.material?.map?.image?.width===128&&m.material.map.image.height===256))plants.add(m)
  })
  let metadata,active,queue=[],row,pass,profile,omit,level,roomGroups
  function end(){
    if(!active)return
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    queue.push(active)
    active=null
  }
  function time(label){
    if(!profile||active?.label===label)return
    end()
    if(label){
      const q=gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      active={q,row,label}
    }
  }
  function poll(){
    if(!profile||!queue.length)return
    const ready=gl.getQueryParameter(queue[0].q,gl.QUERY_RESULT_AVAILABLE)
    const lost=gl.getParameter(ext.GPU_DISJOINT_EXT)
    if(!ready&&!lost)return
    while(queue.length&&(lost||gl.getQueryParameter(queue[0].q,gl.QUERY_RESULT_AVAILABLE))){
      const {q,row,label}=queue.shift()
      if(lost){row.invalid=true;metadata.discarded++}
      else{
        const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
        row.gpu[label]=(row.gpu[label]||0)+ms
      }
      gl.deleteQuery(q)
    }
  }
  // Instrument only the diagnostic replays. Shadows take precedence even
  // inside mirrors, so no draw is charged to two subsystems.
  function install(){
    renderer.shadowMap.render=function(...args){
      if(omit==='shadow')return
      if(!this.needsUpdate&&!this.autoUpdate)return shade.apply(this,args)
      const old=pass
      pass='shadow'
      try{return shade.apply(this,args)}finally{time(null);pass=old}
    }
    renderer.render=function(s,c){
      if(world!==level){
        level=world
        roomGroups=new WeakSet(world.userData.rooms.map(r=>r.group))
      }
      pass=s===district.scene?(c===district.camera?'district':'reflection'):'building'
      if(omit===pass)return
      try{return paint.apply(this,arguments)}finally{time(null);pass=null}
    }
    renderer.renderBufferDirect=function(c,s,g,m,o){
      let label=pass
      if(pass==='district'&&plants.has(o))label=metadata.splitGround&&o.name==='sward'?'grass':'plant'
      if(pass==='building')for(let obj=o;obj;obj=obj.parent){
        if(roomGroups.has(obj)){label='room';break}
      }
      if(omit===label)return
      time(label)
      row.count[label]=(row.count[label]||0)+1
      return draw.apply(this,arguments)
    }
  }
  window.frameTest=async({path,seconds,repeat=1,mode='measure',skip,refresh=false,splitGround=false})=>{
    const {points}=path,period=points.at(-1)[0],start=points[0]
    const before=state(),rows=[]
    const oldReset=renderer.info.autoReset
    metadata={before,discarded:0,mode,seconds,repeat,skip,splitGround}
    omit=skip
    profile=mode==='query'&&ext
    if(mode==='query'&&!profile)throw Error('Use A/B instead')
    if(profile)gl.getParameter(ext.GPU_DISJOINT_EXT)
    renderer.info.autoReset=false
    let index=1,lap=0,last,origin,previous
    function move(x,z){
      const dx=x-pos.x,dz=z-pos.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.065))
      for(let j=0;j<n;j++)step(pos,dx/n,dz/n,studio.book)
      if(Math.hypot(x-pos.x,z-pos.z)>.0001)throw Error('Blocked at '+JSON.stringify([pos.x,pos.z,x,z]))
    }
    try{
      await frame()
      if(mode!=='measure')install()
      performance.mark('walk-start')
      origin=now()
      Object.assign(pos,{roof:false,i:path.level,outside:path.outside,flight:null,x:start[1],z:start[2],y:path.y||0})
      do{
        const begin=now(),t=Math.min(seconds*repeat,(begin-origin)*.001)
        while(index<points.length&&points[index][0]+period*lap+1e-8<t*period/seconds){
          move(points[index][1],points[index][2])
          if(++index===points.length){
            if(pos.i!==path.level||!!pos.outside!==path.outside||pos.flight)throw Error('Route did not close')
            lap++
            index=1
          }
        }
        const a=points[index-1],b=points[index]
        const alpha=Math.min(1,(t*period/seconds-period*lap-a[0])/(b[0]-a[0]))
        const at=i=>a[i]+(b[i]-a[i])*alpha
        move(at(1),at(2))
        pos.a=at(3);pos.pitch=at(4);elapsed=t*period/seconds
        if(previous!==undefined&&previous!==pos.i)go({page:'walk',level:pos.i},true)
        previous=pos.i
        const update=now()
        renderer.info.reset()
        row={ms:begin-origin,interval:last?begin-last:null,at:b[5],x:pos.x,z:pos.z,i:pos.i,roof:!!pos.roof,flight:!!pos.flight,
          side:pos.outside?'outside':pos.flight?'stairs':atRoom(pos.i,pos.x,pos.z)?.key||'hall',
          update:update-begin}
        if(mode!=='measure'){row.count={};row.gpu={}}
        last=begin
        if(refresh&&!rows.length)renderer.shadowMap.needsUpdate=true
        const prior=current
        window.floorBuildMs=window.teardownMs=0
        render()
        end()
        row.submit=now()-update
        row.rebuild=prior!==current
        row.drawMs=now()-window.submitStart
        if(row.rebuild){row.build=window.floorBuildMs;row.teardown=window.teardownMs;row.reused=window.floorBuildMs===0&&levelsInUse.get(current)?.world===world}
        row.floor=current
        const {calls,triangles}=renderer.info.render
        Object.assign(row,{calls,triangles,...renderer.info.memory})
        if(gl.drawingBufferWidth!==before.buffer[0]||gl.drawingBufferHeight!==before.buffer[1])throw Error('Resolution changed')
        if(document.hidden||!document.hasFocus())throw Error('Benchmark window lost focus')
        rows.push(row)
        poll()
        if(t===repeat*seconds)break
        await frame()
      }while(true)
      performance.mark('walk-end')
      metadata.duration=now()-origin
      if(pos.i!==path.level||!!pos.outside!==path.outside||pos.flight)throw Error('Wrong end of path')
    }finally{
      renderer.render=paint
      renderer.renderBufferDirect=draw
      renderer.shadowMap.render=shade
      renderer.info.autoReset=oldReset
    }
    for(let i=0;i<180&&queue.length;i++){await frame();poll()}
    if(queue.length)throw Error('Timer query did not resolve')
    await frame()
    observe(observer.takeRecords())
    metadata.longTasks=longTasks.filter(([t,d])=>t+d>origin&&t<origin+metadata.duration).map(([t,d])=>[t-origin,d])
    for(const entry of rows)if(entry.invalid)delete entry.gpu
    return {...metadata,after:state(),rows}
  }
}

// Chrome's compositor presentation feedback, scoped to one isolated browser.
// This is neither a count of gl.clear calls nor a monitor scan-out measurement.
async function trace(page,params){
  const c=await page.context().newCDPSession(page)
  const data=[]
  c.on('Tracing.dataCollected',e=>{
    for(const {pid,ts,name,args} of e.value)if(['walk-start','walk-end','Display::FrameDisplayed','DrawFrame','DroppedFrame'].includes(name)){
      data.push({pid,ts,name,id:args.frameSeqId,partial:args.hasPartialUpdate})
    }
  })
  await c.send('Tracing.start',{traceConfig:{bufferSizeInKb:196608,
    excludedCategories:['*'],includedCategories:['disabled-by-default-display.framedisplayed','disabled-by-default-devtools.timeline.frame','blink.user_timing']},transferMode:'ReportEvents'})
  let result
  try{
    result=await page.evaluate(opts=>window.frameTest(opts),params)
  }finally{
    const end=new Promise(r=>c.once('Tracing.tracingComplete',r))
    await c.send('Tracing.end')
    assert.equal((await end).dataLossOccurred,false)
    await c.detach()
  }
  const start=data.find(t=>t.name==='walk-start'),end=data.find(t=>t.name==='walk-end')
  assert.ok(start&&end&&end.ts>start.ts)
  const events=(name,renderer=true)=>data.filter(t=>t.name===name&&(!renderer||t.pid===start.pid)&&t.ts>=start.ts&&t.ts<=end.ts).sort((a,b)=>a.ts-b.ts)
  const present=events('Display::FrameDisplayed',false)
  assert.equal(new Set(present.map(e=>e.pid)).size,1,'Expected one Chrome display process')
  const times=ev=>ev.map(t=>(t.ts-start.ts)/1000)
  return {...result,trace:{duration:(end.ts-start.ts)/1000,present:times(present),draw:times(events('DrawFrame')),
    dropped:events('DroppedFrame').map(e=>[(e.ts-start.ts)/1000,e.id,e.partial])}}
}

assert.ok(!await access(output).then(()=>true,()=>false),'Use a new folder to preserve earlier runs')
await mkdir(output,{recursive:true})
const metadata={power:power(),quick,fullHD,quickWidth,sizes,routes,integrated,expectedGPU,started:new Date()}
let server
const executablePath=process.env.VESPER_CHROMIUM
const browser=await chromium.launch({...(executablePath?{executablePath}:{channel:'chrome'}),headless:false,args:['--enable-gpu','--window-size=1420,880'],timeout:90000})
try{
  // One command on the physical machine. Respect an existing explicit
  // development URL, otherwise keep the server on an ephemeral local port.
  if(integrated&&!process.env.VESPER_URL){
    const {createServer}=await import('vite')
    server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,open:false}})
    await server.listen()
    process.env.VESPER_URL=server.resolvedUrls.local[0]
  }
  console.log('Measurements directory',output)
  metadata.chrome=browser.version()
  await save('config',metadata)
  for(const [width,height] of sizes){
    const viewport={width,height}
    const {page,errors,loadMs}=await loadWalk(browser,1,viewport,undefined,{
      script:';('+benchmark.toString()+')();',
      transform(code){
        const line='world = hallway(current, scene, studio.book, studio.time, false, path.weather || 0, shell);'
        const retire='dispose(entry.world);'
        assert.ok(code.includes(line)&&code.includes(retire)&&code.includes('lens.draw(scene, camera, true,'))
        assert.ok(code.includes('await prepareWalk();'))
        return code.replace('await prepareWalk();','const beforeInit=performance.now();await prepareWalk();window.initialization={ms:performance.now()-beforeInit,levels:levelsInUse.size,...renderer.info.memory};').replace(retire,'const lastFloor=performance.now();'+retire+'window.teardownMs=performance.now()-lastFloor;')
          .replace('lens.draw(scene, camera, true,','window.submitStart=performance.now();lens.draw(scene, camera, true,')
          .replace(line,'const buildStart=performance.now();'+line+'window.floorBuildMs=performance.now()-buildStart;')
      }
    })
    await page.bringToFront()
    const canvas=page.locator('canvas').first()
    const record=async(name,id,options={})=>{
      const path=routes[id],seconds=quick?(id==='office'?12:4):path.points.at(-1)[0]
      const params={path,seconds,...options}
      const run=options.mode?await page.evaluate(opts=>window.frameTest(opts),params):await trace(page,params)
      run.loadMs=loadMs
      run.preparation=await page.evaluate(()=>window.initialization)
      run.errors=[...errors]
      await save(width+'-'+name,run)
      const {before,after,rows,trace:tr}=run
      console.log(width,name,Math.round(run.duration),rows.length,tr&&[tr.present.length,tr.draw.length,tr.dropped.length],
        'msaa',before.samples,'queries discarded',run.discarded,'rebuilds',rows.filter(r=>r.rebuild).length,'passes',Object.keys(Object.assign({},...rows.map(r=>r.gpu))))
      checkDevice(run,expectedGPU)
      for(const check of [before,after]){
        assert.ok(check.maple&&check.chairs,'Detailed maple or chair missing. Rejecting fallback performance.')
        assert.deepEqual(check.viewport,[width,height])
      }
      assert.ok(rows.every(r=>r.calls>0&&r.triangles>0))
      if(id==='cafe')assert.ok(rows.some(r=>r.side==='1-0')&&rows.some(r=>r.side!=='1-0'))
      if(id==='roof')assert.ok(rows.some(r=>r.roof&&!r.flight))
      if(id==='ramp'||id==='garageStairs')assert.ok(rows.some(r=>r.i===0))
      if(id==='garageStairs')for(const east of [true,false]){
        assert.ok(rows.some(r=>r.flight&&(r.x>20)===east))
      }
      if(id==='office'){
        assert.ok(rows.some(r=>r.side==='3-0'))
        assert.ok(rows.filter(r=>r.rebuild).length>=2*(params.repeat||1))
      }
      if(id==='arrival')assert.ok(rows.some(r=>r.side!=='outside'))
      return run
    }
    if(selected){
      for(const id of selected){
        if(integrated&&!quick)await record(id+'-warmup',id,{seconds:Math.min(12,routes[id].points.at(-1)[0])})
        if(process.argv.includes('--profile'))await record('profile-'+id,id,{mode:'query',seconds:10,splitGround:true})
        const r=await record(id+'-1',id,{seconds:quick?9:routes[id].points.at(-1)[0]})
        const budget={width,height,id,gpu:r.before.gpu,...frameBudget(r.trace)}
        budgets.push(budget)
        console.log(budget)
      }
      await page.close()
      continue
    }
    const cold=await record('cold','arrival')
    for(const id of ['arrival','office']){
      if(id==='office')await record('first-office',id)
      await record(id+'-warmup',id,{seconds:quick&&id!=='office'?4:12})
      for(let i=1;i<=(quick?1:3);i++)await record(id+'-'+i,id)
      await canvas.screenshot({path:join(output,width+'-'+id+'.png')})
    }
    for(const id of ['arrival','office','pier']){
      const seconds=id==='office'?(quick?12:22):id==='pier'?5:quick?4:15
      if(cold.before.timer){
        await record('profile-'+id,id,{mode:'query',seconds})
      }else{
        for(let i=1;i<=3;i++)for(const skip of ['none','plant','room','reflection','shadow']){
          await record('estimate-'+id+'-'+i+'-'+skip,id,{mode:'estimate',skip,seconds})
        }
      }
    }
    // Separate diagnostic. Keep the existing aggregate plant replay
    // comparable to the original route without changing the displayed run.
    if(cold.before.timer)await record('profile-ground','arrival',{mode:'query',seconds:quick?6:15,splitGround:true})
    // Warm floors reuse their maps. Isolate a forced rebuild, outside
    // presentation measurements, while already on the pier's storey.
    if(cold.before.timer)await record('profile-shadow','pier',{mode:'query',seconds:2,refresh:true})
    if(!quick&&width===1366)await record('soak','office',{seconds:37.5,repeat:8})
    await page.close()
  }
  await save('complete',{...metadata,budgets,powerEnd:power(),finished:new Date()})
  if(integrated&&!quick){
    const misses=budgets.filter(b=>!b.meetsTarget)
    assert.deepEqual(misses,[],'Missed the presentation budget. See complete.json for all routes.')
  }
}finally{
  await Promise.all([browser.close(),server?.close()])
}
