// Compare normal room visibility against uncropped geometry from both
// sides of the interior screen. A missing chair can pass a glass-only test.
import {loadWalk} from './realism-camera.mjs'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const {page,errors}=await loadWalk(browser,1,undefined,undefined,{
    transform(src){
      const code=src.replace(/const seesDistrict\s*=/,'const seesDistrict=window.uncropped||')
        .replace(/if \(enclosed && !crop/,'if (!window.uncropped && enclosed && !crop')
        .replace(/visibleRooms\(world,[^;]*;/,'$& if(window.uncropped)for(const e of rooms){e.group.visible=true;for(const m of e.contents)m.visible=true}')
      assert.equal(code.match(/window.uncropped/g)?.length,3)
      return code
    },
    script:`
      window.checkPane=pose=>{
        const draw=mode=>{
          window.uncropped=mode
          window.shotCamera({pose,seconds:0})
          return renderer.domElement.toDataURL().split(',')[1]
        }
        const state=window.shotCamera({pose,seconds:0})
        const check=draw(false)
        const rooms=world.userData.rooms.filter(r=>r.group.visible&&r.contents.some(m=>m.visible)).map(r=>r.q.key)
        const district=liveVista
        const full=draw(true)
        window.uncropped=false
        return {state,rooms,district,check,full:full===check?null:full}
      }
      window.crossing=[2,3,4,5].map(x=>walkable(1,x,10,studio.book))
    `
  })
  assert.deepEqual(await page.evaluate(()=>window.crossing),[false,false,false,false])
  const poses=[
    ['screen',4.65,1.08,Math.PI-.28,-.11],
    ['aisle',3.65,4.31,Math.PI-.08,-.09],
    ['reception',3.84,8.52,Math.PI-.19,-.12],
    ['reverse',4.88,12.25,.25,-.11],
    ['return',3.4,10.55,.14,-.07],
    ['seat',3.9,3.98,1.02,-.46],
    ['counter',4.16,4.02,-1.05,-.16],
    ['chairs',1.64,3,.12,-.36]
  ]
  const results=[]
  for(const [name,x,z,a,pitch] of poses)for(const turn of [0,-.55,.55]){
    const pose={i:1,x,z,a:a+turn,pitch,outside:false,y:0}
    const {state,rooms,district,check,full}=await page.evaluate(p=>window.checkPane(p),pose)
    assert.equal(state.samples,4)
    assert.deepEqual(state.buffer,[1366,768])
    assert.match(state.gpu,/HD Graphics 630/)
    const image=Buffer.from(check,'base64')
    const key=name+(turn?'-'+turn:'')
    let pixels=0
    if(!turn||full)await writeFile(dir+'/'+key+'.png',image)
    if(full){
      const ref=Buffer.from(full,'base64')
      await writeFile(dir+'/'+key+'-ref.png',ref)
      const [a,b]=await Promise.all([image,ref].map(s=>sharp(s).removeAlpha().raw().toBuffer()))
      for(let i=0;i<a.length;i+=3)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])pixels++
    }
    console.log(key,state.key,rooms.join(' '),district,pixels)
    results.push({key,pose,rooms,district,pixels})
  }
  await writeFile(dir+'/results.json',JSON.stringify(results,null,2))
  for(const row of results){
    assert.equal(row.pixels,0,row.key)
    if(['screen','aisle','reception'].includes(row.key))assert(row.rooms.includes('1-5'))
    if(['reverse','return'].includes(row.key))assert(row.rooms.includes('1-0'))
    if(['reverse','reception','screen'].includes(row.key))assert(row.district,row.key)
  }
  // A hall is outside all room bounds. Its view through the cafe and
  // on to the street still has to advance when the camera is stationary.
  const hall={i:1,x:4.44,z:8.48,a:.016,pitch:-.11,y:0,outside:false}
  const look=()=>page.evaluate(p=>window.shotCamera({pose:p,seconds:0}),hall)
  const frame=()=>page.locator('.walking canvas').screenshot()
  await page.waitForLoadState('networkidle')
  await look()
  await page.waitForTimeout(300)
  const paused=await frame()
  await page.waitForTimeout(420)
  assert(paused.equals(await frame()),'Paused scene moved')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(page.url().replace('paused=1','paused=0'))
  await page.waitForFunction(()=>window.shotCamera!==undefined,null,{timeout:45000})
  await page.waitForLoadState('networkidle')
  const state=await look()
  assert.equal(state.key,'concourse')
  await page.waitForTimeout(300)
  const still=await frame()
  await page.waitForTimeout(420)
  assert(still.equals(await frame()),'Reduced-motion scene moved')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForTimeout(720)
  const live=await frame()
  const rgb=buf=>sharp(buf).removeAlpha().raw().toBuffer()
  const [a,b]=await Promise.all([rgb(still),rgb(live)])
  let changed=0
  for(let i=0;i<a.length;i+=3)if(Math.abs(a[i+1]-b[i+1])>3)changed++
  assert(changed>100,'Expected moving foliage through the cafe')
  await writeFile(dir+'/idle.json',JSON.stringify({changed,state},null,2))
  await writeFile(dir+'/idle.png',live)
  console.log('Stationary hall, changed pixels after resuming',changed)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
