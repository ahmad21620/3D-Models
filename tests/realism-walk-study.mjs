// Take stills before and after an art change. Use identical input poses and
// count all render passes between a single reset and the final readback.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import assert from 'node:assert/strict'
import {loadWalk,shots,districtShots,treeShots} from './realism-camera.mjs'

const trees=process.env.VESPER_TREES==='1'
const out=process.argv[2]
const preset=Number(process.env.VESPER_TIME??1),weather=Number(process.env.VESPER_WEATHER??0)
assert.ok([0,1,2,3].includes(preset)&&[0,1,2].includes(weather))
assert.ok(out,'Specify a fresh output directory')
await mkdir(dirname(out),{recursive:true})
await mkdir(out)
const executablePath=process.env.VESPER_CHROMIUM
const browser=await chromium.launch(executablePath?{executablePath}:{channel:'chrome'})
const script=`
window.captureStudy=pose=>{
  const {info}=renderer,reset=info.autoReset
  try{
    info.autoReset=false
    info.reset()
    const state=window.shotCamera({pose,seconds:0})
    state.totals={...info.render}
    const png=renderer.domElement.toDataURL().split(',')[1]
    return {state,png,error:renderer.getContext().getError(),
      detailed:!!district.scene.getObjectByName('field-maple-maple-shoot')&&
        !!levelsInUse.get(3)?.world.getObjectByName('task-chair-fabric')}
  }finally{info.autoReset=reset}
}`
try{
  const viewport=trees?{width:1152,height:648}:{width:896,height:504}
  const {page,errors}=await loadWalk(browser,preset,viewport,undefined,{script,weather})
  for(const [name,pose] of Object.entries(trees?treeShots:{...shots,...districtShots})){
    const {state,png,error,detailed}=await page.evaluate(p=>window.captureStudy(p),pose)
    assert.equal(error,0)
    assert.equal(state.preset,preset)
    state.weather=weather
    assert.deepEqual(errors,[])
    assert.ok(detailed,'Detailed maple or chair missing')
    assert.deepEqual(state.buffer,[viewport.width,viewport.height])
    assert.equal(state.samples,4)
    assert.ok(state.totals.triangles>0&&state.totals.calls>0)
    await writeFile(join(out,name+'.png'),Buffer.from(png,'base64'))
    await writeFile(join(out,name+'.json'),JSON.stringify({state,error,errors,detailed},null,2))
    console.log(name,state.totals.triangles,state.totals.calls)
  }
}finally{await browser.close()}
