// Run against Vite dev. Compare the same camera with and without site and indoor
// compaction, including independent reflected views and return visits.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {chromium} from 'playwright'
import sharp from 'sharp'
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
const views=trees?treeShots:{...shots,
  gardenStep:{...shots.garden,z:shots.garden.z+.01},
  crossing:{...shots.entrance,x:41.95,outside:false},
  ...districtShots
}
const script=`
window.hasDetails=()=>!!district.scene.getObjectByName('field-maple-maple-shoot')&&
  !!levelsInUse.get(3)?.world.getObjectByName('task-chair-fabric')
window.compareSite=(pose,full)=>{
  window.fullSite=full
  const info=renderer.info
  const reset=info.autoReset
  info.autoReset=false
  try{
    info.reset()
    const state=window.shotCamera({pose,seconds:1.75})
    const {triangles,calls}=info.render
    const png=renderer.domElement.toDataURL().split(',')[1]
    return {state,triangles,calls,png,error:renderer.getContext().getError()}
  }finally{info.autoReset=reset}
}`
const rows=[]
try{
  const viewport=trees?{width:1152,height:648}:{width:896,height:504}
  const {page,errors}=await loadWalk(browser,preset,viewport,async page=>{
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-1600))})
    await page.route(/\/src\/obsidian\/valleyVisibility\.js(?:\?.*)?$/,async route=>{
      const response=await route.fetch(),source=await response.text()
      const body=source.replace("of streams)select(frustum)", "of streams)select(window.fullSite?null:frustum)")
      assert.notEqual(body,source)
      await route.fulfill({response,body})
    })
    await page.route(/\/src\/obsidian\/spatialBatches\.js(?:\?.*)?$/,async route=>{
      const response=await route.fetch(),source=await response.text()
      const body=source.replace(/return function update\([^{]+\{/,s=>s+'if(window.fullSite)all=true;')
      assert.notEqual(body,source)
      await route.fulfill({response,body})
    })
    await page.route(/\/src\/obsidian\/landscape\.js(?:\?.*)?$/,async route=>{
      const response=await route.fetch(),source=await response.text()
      const body=source.replace(/bed\.userData\.selectPlants\(frustum\)/,'bed.userData.selectPlants(window.fullSite?null:frustum)')
        .replace('nearGrass?.(camera,frustum)','nearGrass?.(camera,window.fullSite?null:frustum)')
        .replace('const eye=target?.walkEye','const eye=window.fullSite?null:target?.walkEye')
        .replace(/function visibleSheet\([^)]*\)\s*\{/,s=>s+'if(window.fullSite)target=null;')
      assert.equal(body.match(/window\.fullSite\?null:frustum/g)?.length,2)
      assert.ok(body.includes('window.fullSite?null:target'))
      await route.fulfill({response,body})
    })
  },{script,weather})
  assert.ok(await page.evaluate(()=>window.hasDetails()),'Detailed maple or chair missing')
  // Replay the complete route so the mirror never reuses a capture
  // from the other pass at the same camera.
  const reference=new Map()
  for(const full of [true,false])for(const [name,pose] of Object.entries(views)){
    const {state,triangles,calls,png,error}=await page.evaluate(([p,f])=>window.compareSite(p,f),[pose,full])
    assert.deepEqual(errors,[])
    assert.equal(error,0)
    assert.equal(state.preset,preset)
    state.weather=weather
    assert.equal(state.samples,4)
    assert.deepEqual(state.buffer,[viewport.width,viewport.height])
    assert.ok(triangles>0&&calls>0)
    const image=Buffer.from(png,'base64')
    if(full){reference.set(name,{image,triangles,calls});continue}
    const base=reference.get(name)
    await writeFile(join(out,name+'.png'),image)
    const raw=bytes=>sharp(bytes).removeAlpha().raw().toBuffer()
    const [a,b]=await Promise.all([raw(image),raw(base.image)])
    let changed=0,max=0
    for(let i=0;i<a.length;i++){
      const d=Math.abs(a[i]-b[i])
      if(d)changed++
      if(d>max)max=d
    }
    const row={name,triangles,fullTriangles:base.triangles,calls,fullCalls:base.calls,changed,max,state}
    rows.push(row)
    console.log(name,triangles,'/',base.triangles,'changed channels',changed,'max',max)
    if(changed)await writeFile(join(out,name+'-full.png'),base.image)
  }
  if(!trees){
    // A near-eye floor corner once projected a triangle over the
    // winter garden. A 1 cm step must not uncover half the furnishings.
    const crop=name=>sharp(join(out,name+'.png')).extract({left:0,top:294,width:680,height:95})
      .removeAlpha().raw().toBuffer()
    const [a,b]=await Promise.all(['garden','gardenStep'].map(crop))
    const fraction=a.reduce((n,x,i)=>n+(Math.abs(x-b[i])>50),0)/a.length
    assert.ok(fraction<.05,'Unstable garden floor: '+fraction)
  }
  await writeFile(join(out,'report.json'),JSON.stringify(rows,null,2))
  for(const row of rows){
    assert.equal(row.max,0,row.name+' changed a rendered pixel')
    assert.ok(row.triangles<row.fullTriangles,row.name+' lost its geometry savings')
    assert.ok(row.calls<=row.fullCalls,row.name+' added draw calls during compaction')
  }
}finally{await browser.close()}
