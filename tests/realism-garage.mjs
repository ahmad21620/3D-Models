// Run against npm run dev. Follow the real input path and check rendered
// obstructions separately from walking collision. Save a sheet per route.
import {chromium} from 'playwright'
import {loadWalk} from './realism-camera.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {cores,stairVoids,ramp} from '../src/obsidian/access.js'
import {villagePosition,datum,scale} from '../src/obsidian/site.js'

const out=process.argv[2]
assert.ok(out,'Specify an output directory')
await mkdir(out,{recursive:true})
const half=Math.PI*.5,pi=Math.PI
const groups={
  ramp:[69,65.2,64.7,62,58,54,50,48,47.6,45,43,43,46,48,52,55,59,63,64.75,65.1,69]
    .map((x,j)=>[1,x,ramp.z,j<11?half:-half,j<11?-.19:.04,j===0,true])
}
for(const cx of cores){
  const a=cx-1.11,b=cx+1.11
  const z=[20.55,18.3,17.94,16,13,11.1,9.6]
  const flight=(xx,i,A,p,r=false)=>z.map((t,j)=>[i,xx,t,A,p,r&&j===0,false])
  groups['core'+cx]=[...flight(b,1,0,-.28,true),...flight(a,1,pi,-.22).reverse(),
    ...flight(a,0,0,.03),...flight(b,0,pi,.05).reverse()]
}

// Each of these points must also be clear of outdoor paving, whether
// or not a particular camera angle makes the district pass visible.
const openings=[]
for(const [left,right,back,front] of [...stairVoids,
  [ramp.lintel,ramp.head,ramp.z-ramp.half,ramp.z+ramp.half]]){
  for(let x=left+.25;x<right-.12;x+=.5)for(let z=back+.25;z<front-.12;z+=.5){
    const [X,Z]=villagePosition(x,z)
    openings.push([X,datum+.25*scale,Z])
  }
}

function inspect(){
  window.approachTest=([i,x,z,a,pitch,reset,outside])=>{
    if(reset)Object.assign(pos,{i,x,z,y:outside?-1/3:0,roof:false,outside,flight:null})
    const n=Math.max(1,Math.ceil(Math.hypot(x-pos.x,z-pos.z)/.06))
    for(let j=n;j>0;j--)step(pos,(x-pos.x)/j,(z-pos.z)/j,studio.book)
    if(Math.hypot(x-pos.x,z-pos.z)>.001)throw Error('obstructed '+JSON.stringify([x,z,pos.x,pos.z]))
    pos.a=a;pos.pitch=pitch;elapsed=0
    render()
    const frame=renderer.domElement.toDataURL().split(',')[1]
    const dir=new T.Vector3(-Math.sin(a),0,-Math.cos(a))
    const ray=new T.Raycaster(camera.position.clone(),dir,.01,.76)
    const meshes=[]
    scene.traverseVisible(o=>{if(o.isMesh&&o.material.depthWrite&&!o.material.transparent)meshes.push(o)})
    const onDrive=Math.abs(dir.x)>.99
    const width=onDrive?ramp.half-.22:.82
    const blocked=[]
    for(const offset of [-width,0,width])for(const height of [.53,1.15,1.62]){
      ray.ray.origin.copy(camera.position)
      ray.ray.origin.y+=height-1.62
      if(onDrive)ray.ray.origin.z+=offset
      else ray.ray.origin.x+=offset
      // Look through the entire gate as well as either side of the threshold.
      ray.far=onDrive&&dir.x<0&&x>62?x-61:.76
      const hit=ray.intersectObjects(meshes,false)[0]
      if(hit)blocked.push([hit.object.geometry.type,hit.point.toArray(),offset,height])
    }
    return {frame,blocked,current,liveVista,eye:camera.position.toArray()}
  }
  window.testPaving=points=>{
    const meshes=[]
    // The separate water reflection model has its own hidden ramp.
    district.scene.traverseVisible(o=>{
      if(o.isMesh&&o.geometry.type==='BoxGeometry'&&o.material.depthWrite)meshes.push(o)
    })
    if(!meshes.length)throw Error('No paving meshes to test')
    const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.23)
    return points.filter(p=>{
      down.ray.origin.fromArray(p)
      return down.intersectObjects(meshes,false).length>0
    })
  }
}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const {page,errors}=await loadWalk(browser,1,{width:800,height:450},undefined,{script:';('+inspect+')();'})
  const results=[]
  for(const [id,path] of Object.entries(groups)){
    const thumbs=[]
    for(const [j,point] of path.entries()){
      const {frame,...view}=await page.evaluate(p=>window.approachTest(p),point)
      assert.deepEqual(errors,[])
      const data=Buffer.from(frame,'base64')
      await writeFile(out+'/'+id+'-'+j+'.png',data)
      thumbs.push({input:await sharp(data).resize(256).png().toBuffer(),top:Math.floor(j/4)*144,left:(j%4)*256})
      results.push({id,j,point,...view})
      assert.deepEqual(view.blocked,[],id+' frame '+j+' '+JSON.stringify(view.blocked))
      if(id==='ramp'&&point[1]>62)assert.ok(view.liveVista,'Street missing at '+j)
    }
    await sharp({create:{width:1024,height:144*Math.ceil(path.length/4),channels:3,background:'#191919'}})
      .composite(thumbs).jpeg({quality:93}).toFile(out+'/'+id+'.jpg')
    const levels=results.filter(p=>p.id===id).map(p=>p.current)
    assert.deepEqual(levels.filter((i,j)=>i!==levels[j-1]),[1,0,1])
    console.log(id,path.length,'views clear, ground to parking and back')
  }
  await writeFile(out+'/evidence.json',JSON.stringify(results,null,2))
  const [u,v]=villagePosition(ramp.head+.5,ramp.z)
  const controls=await page.evaluate(points=>window.testPaving(points),[[u,datum+.25*scale,v]])
  assert.equal(controls.length,1,'Paving behind the threshold was not detected')
  const covered=await page.evaluate(points=>window.testPaving(points),openings)
  assert.deepEqual(covered,[])
  console.log(openings.length,'paving samples clear')
}finally{await browser.close()}
