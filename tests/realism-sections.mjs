// Cut sections in the actual Walk scene with a near clipping plane.
// Only the test page receives the extra orthographic camera.
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {shots,loadWalk} from './realism-camera.mjs'
import assert from 'node:assert/strict'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const script=`
window.sectionView=(x,y,z,span,side)=>{
  const width=span*.5,height=width/camera.aspect
  const cut=new T.OrthographicCamera(-width,width,height,-height,.02,side?3:10)
  cut.position.set(x-side*.021,y,z)
  if(side)cut.lookAt(x+side,y,z)
  else{
    cut.up.set(0,0,-1)
    cut.lookAt(x,y-1,z)
  }
  const visible=[]
  world.traverse(o=>{if(!o.visible){visible.push(o);o.visible=true}})
  // Fill the surfaces cut through solid boxes. Without these caps a
  // cross-section looks straight through the clipped sides of a landing.
  cut.updateMatrixWorld()
  world.updateMatrixWorld(true)
  const vertices=[],box=new T.Matrix4(),local=new T.Matrix4(),toView=new T.Matrix4()
  const corners=Array.from({length:8},()=>new T.Vector3())
  world.traverse(mesh=>{
    if(!mesh.isInstancedMesh||mesh.geometry.type!=='BoxGeometry')return
    toView.multiplyMatrices(cut.matrixWorldInverse,mesh.matrixWorld)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,local);box.multiplyMatrices(toView,local)
      let n=0
      for(let j=0;j<8;j++){
        const p=corners[j].set(j&1?.5:-.5,j&2?.5:-.5,j&4?.5:-.5).applyMatrix4(box)
        if(p.z<=-cut.near)n++
      }
      if(!n||n===8)continue
      const ring=[]
      for(let j=0;j<8;j++)for(let bit=1;bit<8;bit*=2){
        if(j&bit)continue
        const a=corners[j],b=corners[j|bit]
        if((a.z<=-cut.near)===(b.z<=-cut.near))continue
        ring.push(a.clone().lerp(b,(-cut.near-a.z)/(b.z-a.z)))
      }
      const c=ring.reduce((v,p)=>v.add(p),new T.Vector3()).divideScalar(ring.length)
      if(Math.abs(c.x)>width+10||Math.abs(c.y)>height+10)continue
      const angle=p=>Math.atan2(p.y-c.y,p.x-c.x)
      ring.sort((a,b)=>angle(a)-angle(b))
      for(const pt of ring)pt.setZ(-cut.near-.00005).applyMatrix4(cut.matrixWorld)
      for(let j=1;j<ring.length-1;j++){
        for(const v of [ring[0],ring[j],ring[j+1]])vertices.push(v.x,v.y,v.z)
      }
    }
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const caps=new T.Mesh(geometry,new T.MeshBasicMaterial({color:'#3e3430',side:T.DoubleSide}))
  scene.add(caps)
  const bg=scene.background
  try{
    scene.background=new T.Color('#bae1f7')
    renderer.render(scene,cut)
    return renderer.domElement.toDataURL().split(',')[1]
  }finally{
    scene.remove(caps);caps.geometry.dispose();caps.material.dispose()
    scene.background=bg
    for(const o of visible)o.visible=false
  }
}`
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(browser,1,undefined,undefined,{script})
 const take=async(name,pixels)=>writeFile(join(out,name+'.png'),Buffer.from(pixels,'base64'))
 async function view(name,pose,moving=false,save=true){
   const {image,...r}=await page.evaluate(({pose,moving,save})=>{
     if(!moving)window.shotCamera({pose,seconds:0,moving:false})
     const result=window.shotCamera({pose,seconds:0,moving})
     const canvas=document.querySelector('.walking canvas')
     return {...result,image:save?canvas.toDataURL().split(',')[1]:null}
   },{pose,moving,save})
   assert.equal(r.samples,4)
   assert.match(r.gpu,/HD Graphics 630/)
   assert.deepEqual(r.buffer,[1366,768])
   if(image)await take(name,image)
   return image
 }
 const cut=async(name,...coords)=>take(name,await page.evaluate(v=>window.sectionView(...v),coords))
 await view('diagonal',shots.diagonal)
 await cut('diagonal-section',33.7,1.52,28,16,0)
 const before=await view('oblique',shots.mullions)
 for(let j=1;j<=32;j++){
   const k=Math.min(j,32-j)
   const frame=await view('grazing-'+j,{...shots.mullions,x:shots.mullions.x+k*.023,a:shots.mullions.a-k*.04},true,j%8===0)
   if(j===32)assert.equal(frame===before,true,'Unstable oblique window return')
 }
 for(const [label,cx,i] of [['B',39.4,3],['A',9.7,2]]){
   const pose={i,x:cx-1.1,z:19.2,y:0,a:0,pitch:.1,outside:false}
   await view('core-'+label,pose)
   for(const side of [-1,1])await cut(label+(side===1?'-east':'-west'),cx,1.96,13.3,11.8,side)
   await cut(label+'-across',cx,1.4,13.3,20,0)
 }
 await view('desk',shots.studio)
 await view('conference',shots.conference)
 await cut('conference-section',15,1.55,3,11.5,0)
 // Follow a real path from the hall, passing the jamb in both directions.
 const start={x:15,z:6.85,y:0,i:3,a:0,pitch:-.08,outside:false}
 const original=await view('hall',start)
 for(let j=1;j<=32;j++){
   const k=Math.min(j,32-j)
   const image=await view('door-'+j,{...start,z:start.z-.086*k,a:-k*.073},true,[8,10,16,22,32].includes(j))
   if(j===32)assert.equal(image===original,true,'Doorway return changed')
 }
 assert.deepEqual(errors,[])
 await page.close()
 const editor=await browser.newPage({viewport:{width:1366,height:768}})
 editor.on('pageerror',e=>errors.push(e.message))
 editor.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const base=process.env.VESPER_URL||'http://127.0.0.1:4174/'
 for(const [i,area,width,height] of [[6,17,1366,768],[3,1,390,844],[0,0,1280,720]]){
   await editor.setViewportSize({width,height})
   await editor.goto(base+'?view=studio&level='+i+'&area='+area,{waitUntil:'networkidle',timeout:90000})
   await editor.locator('.workModel canvas').waitFor({state:'visible'})
   await editor.screenshot({path:join(out,'editor-'+i+'-'+area+'.png')})
 }
 assert.deepEqual(errors,[])
 console.log('Both stair cores, section cuts, two exact motion returns and editors passed')
}finally{await browser.close()}
