// Browser round trip from a saved legacy design. All scene inspection is test-only.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const output=process.argv[2]
await mkdir(output,{recursive:true})
const base=process.env.VESPER_URL||'http://127.0.0.1:4174/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const issues=[],checks={}
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
 const btn=(name)=>page.getByRole('button',{name,exact:true})
 const openLink=name=>page.getByRole('link',{name,exact:true}).click()
 const id='3-1f2'
 const chair=()=>page.evaluate(id=>{
   const data=JSON.parse(localStorage['vesper.obsidian.1'])
   const find=doc=>doc.book['3-1'].items.find(o=>o.id===id)
   return {item:find(data.draft),saved:data.saved.map(s=>[s.name,find(s.scene)])}
 },id)
 const sleep=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const snap=async label=>{await sleep();await page.screenshot({path:join(output,label+'.png')})}
 const visit=async view=>page.goto(base+'?view='+view,{waitUntil:'networkidle',timeout:90000})
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 const hooks={
   Atlas:['scene.add(root);','window.inspectView={T,root,trees:root.userData.trees,view:"map"};'],
   Walk:['const ro = new ResizeObserver(resize);','window.inspectView={T,root:district.scene,trees:district.trees,view:"walk"};'],
   Room:['const dots = box.current.querySelectorAll("[data-object]");','window.inspectView={T,root:contents,view:"studio"};']
 }
 await page.route(/\/src\/obsidian\/(Atlas|Room|Walk)\.jsx(?:\?.*)?$/,async route=>{
   const response=await route.fetch(),code=await response.text()
   const [key,script]=hooks[route.request().url().match(/(Atlas|Room|Walk)\.jsx/)[1]]
   assert.ok(code.includes(key),key)
   await route.fulfill({response,body:code.replace(key,key+script)})
 })
 const ready=view=>page.waitForFunction(v=>window.inspectView?.view===v,view)
 const parts=async()=>{await ready('studio');await sleep();return page.evaluate(id=>{
   const {T,root}=window.inspectView
   return root.children.filter(m=>m.userData.ids?.includes(id)&&m.userData.model==='task-chair').map(m=>{
     const i=m.userData.ids.indexOf(id),pose=new T.Matrix4(),color=new T.Color()
     m.getColorAt(i,color);m.getMatrixAt(i,pose)
     return {slot:m.material.name,pose:pose.elements,color:color.getHexString(),geometry:m.geometry.uuid}
   })
 },id)}
 const tint=async(color,item)=>{
   const a=await parts()
   assert.equal(a.length,4)
   assert.equal(a.find(m=>m.slot==='fabric').color,color)
   for(const {pose:p} of a){
     const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' vs '+y)
     close(p[12],item.x);close(p[13],.039);close(p[14],item.z)
     close(p[0],Math.cos(item.a*Math.PI/180));close(p[8],Math.sin(item.a*Math.PI/180))
   }
   return a
 }
 const select=async()=>{
   await btn('Furniture').click()
   await page.getByLabel('Selected item').selectOption({value:id})
 }
 const save=async name=>{
   await openLink('Save design')
   await page.getByLabel('Design name').fill(name)
   await btn('Save as new').click()
   await page.getByLabel('Design name').waitFor({state:'hidden'})
 }
 const studio='studio&level=3&area=1'
 // Start with a sparse project written before the new room preset.
 await page.addInitScript(()=>{
   if(!localStorage['vesper.obsidian.1'])localStorage['vesper.obsidian.1']=JSON.stringify({draft:{book:{},time:2,budget:265000},saved:[],orders:[]})
 })
 await visit(studio+'&models=legacy')
 assert.deepEqual(await parts(),[])
 await select()
 await btn('Clay').click()
 await save('Before import')
 const old=await chair()
 assert.equal(old.item.color,1)
 assert.deepEqual([old.item.x,old.item.z,old.item.a],[-.9,.99,180])
 assert.deepEqual(old.saved,[['Before import',old.item]])
 checks.before=old
 await visit(studio)
 await select()
 assert.deepEqual(await chair(),old)
 const original=await tint('ae5a39',old.item)
 await snap('restored')
 await page.locator('.workPin[data-object="'+id+'"]').press('ArrowLeft')
 await page.getByRole('button',{name:/Rotate right/}).click()
 const after=(await chair()).item
 assert.ok(after.x<old.item.x)
 assert.equal(after.a,(old.item.a+90)%360)
 await btn('Slate').click()
 const slate={...after,color:5}
 const recolored=await tint('6c8191',slate)
 assert.deepEqual(recolored.map(v=>v.geometry),original.map(v=>v.geometry))
 assert.deepEqual(recolored.filter(m=>m.slot!=='fabric').map(m=>m.color),original.filter(m=>m.slot!=='fabric').map(m=>m.color))
 await btn('Undo').click()
 assert.deepEqual((await chair()).item,after)
 await tint('ae5a39',after)
 await btn('Redo').click()
 await tint('6c8191',slate)
 await save('After import')
 const next=await chair()
 assert.deepEqual(next,{item:slate,saved:[['After import',slate],...old.saved]})
 await btn('Sand').click()
 assert.equal((await chair()).item.color,2)
 await page.reload({waitUntil:'networkidle',timeout:90000})
 await openLink('My designs')
 await page.locator('.designItem').filter({hasText:'After import'}).getByRole('button',{name:'Open',exact:true}).click()
 await tint('6c8191',slate)
 assert.deepEqual(await chair(),next)
 checks.after=next
 await snap('reopened')
 console.log('Legacy save, move, rotate, recover fabric, undo, redo, new save and reopen passed')
 const tree=async view=>{
   await ready(view)
   const {png,trees,...meta}=await page.evaluate(()=>{
     const {root,trees,T}=window.inspectView
     const m=root.getObjectByName('east-verge-03')
     if(!m)return {trees}
     m.updateWorldMatrix(true,true)
     const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.05,50)
     camera.position.set(1,2.1,14);camera.lookAt(-1,5,0)
     const gpu=new T.WebGLRenderer({alpha:true,antialias:true})
     gpu.setSize(640,640)
     for(const part of m.children){
       const {map,alphaTest,side}=part.material
       const mat=new T.MeshBasicMaterial({map,alphaTest,side})
       scene.add(new T.Mesh(part.geometry,mat))
     }
     gpu.render(scene,camera)
     const png=gpu.domElement.toDataURL().split(',')[1]
     gpu.dispose();gpu.forceContextLoss()
     return {trees,png,world:m.matrixWorld.elements,geometries:m.children.map(p=>p.geometry.uuid)}
   })
   if(png)await writeFile(join(output,view+'-tree.png'),Buffer.from(png,'base64'))
   return {hash:png?createHash('sha256').update(png).digest('hex'):null,...meta,trees}
 }
 await visit('village&models=legacy')
 const legacy=await tree('map')
 assert.equal(legacy.hash,null)
 await btn('Walk village').click()
 await ready('walk')
 assert.equal(new URL(page.url()).searchParams.get('models'),'legacy')
 assert.deepEqual(await tree('walk'),legacy)
 await visit('village')
 const map=await tree('map')
 assert.ok(map.hash&&map.geometries.length>=2)
 assert.deepEqual(map.trees,legacy.trees)
 assert.deepEqual(map.trees.find(([x,z])=>x===24.86&&z===-3.15),[24.86,-3.15,.21])
 assert.deepEqual(map.world.slice(12,15),[24.86,0,-3.15])
 await snap('map')
 await btn('Walk village').click()
 const walk=await tree('walk')
 assert.deepEqual(map,walk)
 checks.tree={...map,trees:map.trees.length}
 await snap('walk')
 console.log('Same map/Walk transform, geometry, cutout pixels and '+map.trees.length+' collision discs')
 const url='**/models/obsidian/task-chair.glb'
 await page.route(url,r=>r.fulfill({status:200,body:'invalid'}))
 await visit(studio)
 assert.deepEqual(await parts(),[])
 assert.deepEqual(await chair(),next)
 await page.unroute(url)
 await page.route(url,async r=>{
   await new Promise(resolve=>setTimeout(resolve,3000))
   await r.continue().catch(()=>{})
 })
 await visit(studio)
 await select()
 await btn('Olive').click()
 await page.waitForTimeout(1000)
 assert.deepEqual(await parts(),[])
 assert.equal((await chair()).item.color,4)
 checks.fallback=['invalid','timeout','legacy']
 assert.deepEqual(issues,[])
 console.log('Invalid, slow and explicit legacy modes usable')
}finally{
 await writeFile(join(output,'results.json'),JSON.stringify({...checks,issues},null,2))
 await browser.close()
}
