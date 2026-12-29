// Run against npm run dev. All camera control is installed in this test's
// private browser context. Production builds have no extra URL or window API.
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'

export const settings={
  viewport:{width:1366,height:768},deviceScaleFactor:1,fov:73,eye:1.62,
  seeds:{kit:217,grain:942,bark:4441,crown:547},weather:0,seconds:0
}

// Floor coordinates are in metres, headings and pitch in radians (YXZ).
// Freeze world coordinates so a future furniture change cannot move a shot.
const half=Math.PI/2
const outside=(x,z,a,pitch,y=0)=>({i:1,outside:true,x,z,a,pitch,y})
const site=(x,z,a,pitch,ground=0)=>outside(34+(x-3)/.51,18+(z+10)/.51,a,pitch,(ground-.27)/.51)
const room=(key,x,z,a,pitch)=>({key,i:Number(key.split('-')[0]),outside:false,x,z,a,pitch,y:0})
export const shots={
  street:site(22.7,-7.654,Math.PI+.04,.29,.1),
  planter:site(11.45,-8.93,1.08,-.075,.27),
  entrance:outside(58,22.6,half,-.018),
  hall:room('1-13',25,9.49,Math.PI-.54,-.09),
  conference:room('3-1',13.72,5.52,-.405,-.135),
  studio:room('3-0',2,3.8,-1.05,-.13),
  garden:room('2-10',19,27.01,0,-.13),
  diagonal:room('6-16',32.026238568325105,26.918880928475982,3.1767841547444746,-.135),
  // The new meeting suite occupies the old viewpoint at z=31.511458.
  // Keep the grazing heading, 32 cm down the aisle at the same eye height.
  mullions:room('6-16',31.005928053443004,31.191458249895952,4.71,-.25),
  pier:site(-34.85,25.8,Math.PI+.32,-.17,-.065),
  pool:site(30.42,6.6,-.94,-.21,.22)
}

// Keep the original route and counts comparable. Add the district
// viewpoints explicitly in tests that cover the wider landscape.
export const districtShots={
  grove:site(16.32,22.58,.431,-.16),
  cafe:{i:1,x:4.48,z:1.52,y:0,a:1.69,pitch:-.21,outside:false},
  slope:site(24.31,2,Math.PI,-.29,.1),
  front:{i:1,x:61,z:41,a:.51,pitch:.445,outside:true,y:-.33},
  near:{...shots.street,a:3.72,pitch:-.4},
  road:site(22,-18,Math.PI,.04,.1),
  lakeside:site(-34,24,Math.PI,-.12)
}

// Compare complete crowns and low forks from the kerb, then look back
// after walking past the detailed maple. Keep the general study separate.
const avenue=(x,z,a,p=.26)=>site(x,z,a,p,.1)
const maple=z=>avenue(22.7,z,Math.atan2(-2.16,z+3.15),Math.atan2(2.07,Math.hypot(2.16,z+3.15)))
export const treeShots={
  avenue:avenue(22.5,-21.5,-2.95,.28),street:shots.street,
  boughs:avenue(22.2,-14.5,-2.62,.65),trunk:avenue(23.62,-11.8,-2.28,.45),
  approach:maple(-13),passing:maple(-3.15),nearMaple:maple(-6),back:maple(2.3),
  across:avenue(21.3,9,-2.76,.39),grove:districtShots.grove,
  orchard:site(16.32,22.58,.44,.28),north:avenue(8,-27,1.3,.28),
  olive:site(11.45,-8.93,1.08,.32,.27),
  upper:{i:5,x:59.50795,z:18.45137,y:0,a:-2.165,pitch:-.66,outside:false},
  studio:shots.studio,road:districtShots.road,front:districtShots.front,pier:shots.pier
}

export function approach(fps=12){
  const frames=[]
  function move(name,duration,from,to){
    const count=Math.round(duration*fps)
    for(let i=frames.length?1:0;i<=count;i++){
      const t=i/count,pose={...from}
      for(const field of ['x','z','a','pitch'])pose[field]=from[field]+(to[field]-from[field])*t
      frames.push({name,pose,seconds:frames.length/fps,last:i===count})
    }
  }
  const start=shots.street
  const side={...start,x:start.x+1.35}
  const look={...side,a:half,pitch:-.018}
  const sill={...look,x:44},inside={...look,x:39}
  move('sidestep',2,start,side)
  move('turn',1.5,side,look)
  move('approach',5,look,shots.entrance)
  move('threshold',4.25,shots.entrance,sill)
  move('crossing',1.5,sill,inside)
  move('reverse',1,inside,sill)
  move('return',2.83333,sill,shots.entrance)
  return frames
}

// Vite keeps the lexical names in dev. Fail loudly on a changed renderer.
// Use the application's own collision, world construction and draw paths.
const hook=`
  window.shotCamera = function({pose,seconds,moving}){
    if(moving){
      step(pos,pose.x-pos.x,pose.z-pos.z,studio.book)
      pos.a=pose.a
      pos.pitch=pose.pitch
      if(Math.hypot(pos.x-pose.x,pos.z-pose.z)>1e-5)throw Error('Route obstructed at '+JSON.stringify(pose))
    }else{
      Object.assign(pos,pose,{flight:null})
      const valid=pos.outside?outdoorWalkable(pos.x,pos.z,pos.trees):walkable(pos.i,pos.x,pos.z,studio.book)
      if(!valid)throw Error('Invalid pose '+JSON.stringify(pose))
    }
    elapsed=seconds
    render()
    const c=renderer.domElement,gl=renderer.getContext()
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const source=district.scene.children.find(light=>light.isDirectionalLight)
    return {sun:source?.position.toArray(),sunColor:source?.color.getHex(),i:pos.i,key:pos.outside?'outside':atRoom(pos.i,pos.x,pos.z)?.key||'concourse',
      position:camera.position.toArray(),yaw:camera.rotation.y,pitch:camera.rotation.x,
      fov:camera.fov,preset:studio.time,seconds,buffer:[c.width,c.height],
      samples:gl.getParameter(gl.SAMPLES),gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}
  }`

export async function installCamera(page,instrument=''){
  await page.route(/\/src\/obsidian\/Walk\.jsx(?:\?.*)?$/,async route=>{
    const response=await route.fetch()
    const raw=await response.text()
    const code=instrument?.transform?instrument.transform(raw):raw
    const mark='const ro = new ResizeObserver(resize);'
    assert.ok(code.includes(mark),'Walk camera anchor changed. Check Vite dev mode.')
    await route.fulfill({response,body:'import {outdoorWalkable,walkable} from "/src/obsidian/travel.js";\n'+code.replace(mark,hook+'\n'+(instrument?.script||'')+'\n'+mark)})
  })
}

export async function loadWalk(browser,time,viewport=settings.viewport,configure,instrument){
  const page=await browser.newPage({viewport,deviceScaleFactor:settings.deviceScaleFactor})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  if(configure)await configure(page)
  await installCamera(page,instrument)
  await page.addInitScript(time=>{
    localStorage.setItem('vesper.obsidian.1',JSON.stringify({layoutVersion:1,draft:{book:{},time,budget:265000},saved:[],orders:[]}))
  },time)
  const base=process.env.VESPER_URL||'http://127.0.0.1:4174/'
  const before=performance.now()
  await page.goto(base+'?view=walk&outside=1&weather='+(instrument?.weather??0)+'&paused=1',{waitUntil:'domcontentloaded',timeout:60000})
  assert.deepEqual(errors,[])
  const timeout=Number(process.env.VESPER_READY_MS??120000)
  assert.ok(Number.isSafeInteger(timeout)&&timeout>0,'Invalid VESPER_READY_MS')
  await page.waitForFunction(()=>window.shotCamera!==undefined,null,{timeout})
  // Do not wait on unrelated Vite connections. Load the Walk textures
  // and give their finish-ready events time to redraw the paused view.
  await page.evaluate(async()=>{await document.fonts.ready;
    await Promise.all(['finishes/woodland.webp','finishes/perennials.webp','finishes/montorfano.webp','finishes/deck.jpg','finishes/architecture.jpg','finishes/reflections/streets.webp','stone.webp'].map(url=>{const img=new Image();img.src='/'+url;return img.decode()}))
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
  assert.deepEqual(errors,[])
  return {page,errors,loadMs:Math.round(performance.now()-before)}
}
