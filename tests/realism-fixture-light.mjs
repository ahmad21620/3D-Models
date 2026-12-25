import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const {page,errors}=await loadWalk(b,1,undefined,undefined,{script:'window.tools={T,renderer}'})
 const result=await page.evaluate(async()=>{
  const {T,renderer}=window.tools
  const {plans}=await import('/src/obsidian/plans.js')
  const {daylight,prepareTransport}=await import('/src/obsidian/daylight.js')
 if(!await prepareTransport())throw Error('Missing daylight bake')
  const {sources,contribution,bounce}=await import('/src/obsidian/bounce.js')
  const {products,sum}=await import('/src/model.js')
  const {texture,contact}=await import('/src/obsidian/finish.js')
  const {presets}=await import('/src/obsidian/project.js')
  const q=plans[3][1],stats=[]
  const lab=new T.Scene(),size=256,n=size/2
  const cam=new T.OrthographicCamera(-2,2,2,-2,.01,8)
  const mat=new T.MeshStandardMaterial({color:new T.Color(.21,.21,.21)})
  mat.userData.finishID=0
  const board=new T.Mesh(new T.PlaneGeometry(4,4),mat)
  lab.add(board)
  texture(lab)
  renderer.setSize(size,size,false)
  const pixels=()=>{
    renderer.render(lab,cam)
    const gl=renderer.getContext(),buffer=new Uint8Array(size*size*4)
    gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    return buffer
  }
  for(const product of products){
    const p=product.id,wall=p===4,y=p===5?.79:wall?1.64:p===3?1.56:2.12
    const l={id:'test'+p,p,x:wall?q.w/2-.205:0,y,z:0,a:0,pitch:0,k:2700,on:true,b:80}
    const emitter=sources([l])[0],lumens=sources([l]).reduce((s,e)=>s+e.flux,0)
    const h=p===5?.79:.039
    if(wall){
      cam.position.set(-1,y,0);cam.rotation.set(0,-Math.PI/2,0)
      board.position.set(q.w/2-.134,y,0);board.rotation.set(0,-Math.PI/2,0)
    }else{
      cam.position.set(0,4,0);cam.rotation.set(-Math.PI/2,0,0)
      board.position.set(0,h,0);board.rotation.set(-Math.PI/2,0,0)
    }
    function draw(update={}){
      daylight(lab,q,3,false,[{...l,...update}])
      return pixels()
    }
    const empty=draw({on:false}),full=draw(),png=renderer.domElement.toDataURL().split(',')[1]
    const dim=draw({b:20}),cool=draw({k:6500}),aim=draw({a:28}),off=draw({on:false})
    function measure(bytes){
      let r=0,b=0,x=0,upper=0,lower=0
      for(let i=0;i<bytes.length;i+=4){
        const R=Math.max(bytes[i]-empty[i],0),B=Math.max(bytes[i+2]-empty[i+2],0)
        const row=Math.floor(i/4/size),u=i/4%size
        r+=R;b+=B
        if(!wall||row<n)x+=R*(u-n)/n*2
        if(row<n)lower+=R
        else upper+=R
      }
      return {r,b,shift:x/(wall?lower:r),lower,upper}
    }
    const bp=bounce(q,[emitter]),lit=bp.image.data.some((v,i)=>i%4!==3&&v>0)
    bounce(q,[],bp)
    const clear=bp.image.data.every((v,i)=>i%4===3||!v)
    bp.dispose()
    const sample=wall?contribution(emitter,q.w/2-.134,y-.63,0,-1,0,0):contribution(emitter,0,h,0,0,1,0)
    let half=0
    for(let i=1;i<=2000;i++){
      const v=wall?contribution(emitter,q.w/2-.134,y-.63,i/200, -1,0,0):contribution(emitter,i/200,h,0,0,1,0)
      if(v<=sample*.5){half=i/200;break}
    }
    stats.push({png,p,name:product.name,sample,half,lumens,rated:product.lm*.8,
     price:product.price,budget:sum({lights:[{...l,b:0,on:false}]}),lit,clear,
     full:measure(full),dim:measure(dim),cool:measure(cool),aim:measure(aim),reset:empty.every((x,j)=>off[j]===x)})
  }
  const items=presets[q.key].items
  const before=items.find(a=>a.id==='3-1f2')
  const moved=items.map(o=>o===before?{...o,x:-1.45,z:2.5}:o)
  function shade(list){
    const scene=new T.Group(),paint=contact(scene,q,list)
    const image=()=>scene.children[0].material.map.image.toDataURL()
    return {image,paint}
  }
  const first=shade(items),a=first.image()
  first.paint(moved)
  const changed=first.image()
  first.paint(items)
  return {stats,chair:{moved:a!==changed,fresh:changed===shade(moved).image(),undo:a===first.image()}}
 })
 for(const row of result.stats){
   await writeFile(dir+'/'+row.p+'.png',Buffer.from(row.png,'base64'))
   delete row.png
 }
 await writeFile(dir+'/results.json',JSON.stringify(result,null,2))
 console.table(result.stats.map(x=>[x.name,x.sample,x.half,x.full.r,x.dim.r,x.aim.shift,x.reset]))
 assert.deepEqual(errors,[])
 assert.ok(Object.values(result.chair).every(Boolean))
 for(const x of result.stats){
   assert.equal(x.price,x.budget)
   assert.ok(x.sample>0&&x.half>0)
   assert.ok(Math.abs(x.lumens-x.rated)<1e-5)
   assert.ok(x.lit&&x.clear&&x.reset)
   assert.ok(x.dim.r>0&&x.dim.r<x.full.r)
   assert.ok(x.cool.b/x.cool.r>x.full.b/x.full.r)
   assert.ok(Math.abs(x.aim.shift-x.full.shift)>.012,x.name)
   if(x.p===4)assert.ok(x.full.lower>0&&x.full.upper>0)
 }
}finally{await b.close()}
