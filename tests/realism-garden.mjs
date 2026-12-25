import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const page=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 const btn=name=>page.getByRole('button',{name,exact:true})
 const pin=page.locator('.workPin.chosen')
 const select=page.getByLabel('Selected item')
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 await page.goto('http://127.0.0.1:4174/?view=studio&level=2&area=10')
 const stats=await page.evaluate(async()=>{
   const {presets}=await import('/src/obsidian/project.js')
   const {sources,contribution}=await import('/src/obsidian/bounce.js')
   const {plans}=await import('/src/obsidian/plans.js')
   const {sample}=await import('/src/obsidian/spatial.js')
   const {items,lights}=presets['2-10'],emit=sources(lights)
   const light=(x,z)=>emit.reduce((n,a)=>n+contribution(a,x,.5,z,0,1,0),0)
   const scene=sample(plans[2][10],items,true,lights)
   const matrix=scene.matrix.clone(),bounds={}
   scene.traverse(m=>{
     if(!m.userData.ids)return
     m.geometry.computeBoundingBox()
     m.userData.ids.forEach((id,j)=>{
       if(!id)return
       m.getMatrixAt(j,matrix)
       const box=m.geometry.boundingBox.clone().applyMatrix4(matrix)
       bounds[id]=Math.max(bounds[id]||0,box.max.y)
     })
   })
   return {items,bounds,planting:items.filter(i=>i.growth).map(o=>[o.role,o.x,o.z,light(o.x,o.z)]),reading:light(-5.22,.81)}
 })
 assert.ok(Math.max(...Object.values(stats.bounds))<2.55)
 assert.equal(stats.planting.length,18)
 await btn('Furniture').click()
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vesper.obsidian.1')).draft.book['2-10'].items)
 for(const width of [1366,390,320]){
   await page.setViewportSize({width,height:width===1366?768:812})
   for(const role of ['tailored','cast','sword','cane']){
     const o=stats.items.find(i=>i.role===role)
     await select.selectOption(o.id)
     await settle()
     assert.equal(await pin.getAttribute('data-object'),o.id)
     await pin.press('ArrowDown')
     await settle()
     const moved=(await state()).find(j=>j.id===o.id)
     assert.ok(moved.z>o.z,JSON.stringify(moved))
     assert.equal(moved.role,o.role)
     await btn('Undo').click()
     await settle()
     await btn('Redo').click()
     assert.deepEqual((await state()).find(j=>j.id===o.id),moved)
     await btn('Undo').click()
   }
   await page.screenshot({path:out+'/edit-'+width+'.png'})
 }
 assert.deepEqual(issues,[])
 console.log(stats.planting, stats.reading, Math.max(...Object.values(stats.bounds)))
 await writeFile(out+'/planting.json',JSON.stringify(stats,null,2))
}finally{await b.close()}
