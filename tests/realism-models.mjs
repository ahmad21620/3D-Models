// Run --cameras first, then compare_cycles.py and finally this file without --cameras.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {readFile} from 'node:fs/promises'
import {loadWalk} from './realism-camera.mjs'
import {shots,settings} from './realism-camera.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const output=process.argv[2]
assert.ok(output,'Provide a reference output directory')
await mkdir(output,{recursive:true})
const {street,conference}=shots
const pose=(shot,eye,tree=false)=>({
 model:tree?'field-maple':'task-chair',tint:'395751',
 eye,turn:tree?0:Math.PI,yaw:shot.a,pitch:shot.pitch,
 sun:tree?[-37,34,-74]:[-1,1.8,1],intensity:tree?3.04:2.08,fill:1.55,
 size:[1366,768],fov:settings.fov
})
const anchor=[24.86,-3.15]
const position=[34+(anchor[0]-3)/.51,18+(anchor[1]+10)/.51]
const cameras={
 conference:pose(conference,[conference.x-14.1,settings.eye-.039,conference.z-3.99]),
 upholstery:pose({a:Math.PI-.46,pitch:-.39},[.655,1.108,-1.23]),
 street:pose(street,[street.x-position[0],settings.eye+.1/.51,street.z-position[1]],true),
 silhouette:pose({a:Math.PI-.12,pitch:.255},[.9,1.7,-12.1],true)
}


const file=(...names)=>join(output,...names)
if(process.argv.includes('--cameras'))await writeFile(file('cameras.json'),JSON.stringify(cameras,null,2))
else await compare()

// Scene instances are the ones used by the app. Place each separately
// on a transparent groundless stage to compare geometry across renderers.
function modelReview(){
  window.trialFrame=({model,eye,fov,yaw,pitch,turn,tint,sun,fill,intensity})=>{
    const view=new T.PerspectiveCamera(fov,1366/768,.025,1000)
    view.position.fromArray(eye)
    view.rotation.set(pitch,yaw,0,'YXZ')
    const lab=new T.Scene()
    const direct=new T.DirectionalLight(0xffffff,intensity)
    direct.position.fromArray(sun)
    lab.add(direct,new T.AmbientLight(0xffffff,fill))
    const group=new T.Group()
    group.rotation.y=turn
    const slots=[],metrics=[]
    if(model==='field-maple'){
      const source=district.scene.getObjectByName('east-verge-03')
      if(!source)throw Error('Missing tree in Walk')
      for(const m of source.children){
        const copy=m.material.clone()
        copy.alphaToCoverage=false
        group.add(new T.Mesh(m.geometry,copy))
      }
    }else{
      const room=world.userData.rooms.find(r=>r.q.key==='3-1')
      room.group.traverse(m=>{
        if(m.userData.model!==model)return
        const part=m.userData.ids.indexOf('3-1f2')
        if(part<0)throw Error('Wrong saved chair ID')
        const mat=m.material.clone()
        m.getColorAt(part,mat.color)
        if(mat.name==='fabric'&&mat.color.getHexString()!==tint)throw Error('Incorrect saved finish')
        const matrix=new T.Matrix4()
        m.getMatrixAt(part,matrix)
        const point=new T.Vector3().setFromMatrixPosition(matrix).applyMatrix4(room.group.matrixWorld)
        if(point.distanceTo(new T.Vector3(14.1,.039,3.99))>.00001)throw Error('Chair pose drift')
        group.add(new T.Mesh(m.geometry,mat))
      })
    }
    for(const mesh of group.children){
      const g=mesh.geometry
      slots.push(mesh.material.name)
      metrics.push({triangles:g.index.count/3,vertices:g.attributes.position.count,uv:g.attributes.uv.count})
      mesh.castShadow=mesh.receiveShadow=true
    }
    const bounds=new T.Box3().setFromObject(group,true)
    lab.add(group)
    renderer.shadowMap.needsUpdate=true
    renderer.render(lab,view)
    const result={slots,metrics,bounds:[bounds.min.toArray(),bounds.max.toArray()],
      png:renderer.domElement.toDataURL().split(',')[1]}
    for(const mesh of group.children)mesh.material.dispose()
    direct.shadow.dispose()
    return result
  }
}

async function compare(){
 assert.deepEqual(JSON.parse(await readFile(file('cameras.json'))),cameras)
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
 const report={}
 try{
   const {page,errors}=await loadWalk(browser,1,undefined,undefined,{script:';('+modelReview.toString()+')();'})
   const hw=await page.evaluate(pose=>window.shotCamera({pose,moving:false,seconds:0}),conference)
   assert.match(hw.gpu,/HD Graphics 630/)
   assert.equal(hw.samples,4)
   for(const [name,view] of Object.entries(cameras)){
     const {png,...info}=await page.evaluate(p=>window.trialFrame(p),view)
     const tree=view.model==='field-maple'
     assert.equal(info.slots.length,tree?2:4)
     assert.ok(info.metrics.every(p=>p.vertices===p.uv&&p.triangles>0))
     const [lo,hi]=info.bounds
     assert.ok(Math.abs(lo[1])<.00001)
     if(!tree)assert.ok(hi[0]-lo[0]<=.5901&&hi[2]-lo[2]<=.6101)
     const web=file(name+'-web.png'),ref=file(name+'-cycles.png')
     await writeFile(web,Buffer.from(png,'base64'))
     const masks=await Promise.all([web,ref].map(f=>sharp(f).extractChannel(3).raw().toBuffer()))
     let union=0,both=0,a=0,b=0
     for(let i=0;i<masks[0].length;i++){
       const x=masks[0][i]>=128,y=masks[1][i]>=128
       if(x||y)union++
       if(x&&y)both++
       if(x)a++
       if(y)b++
     }
     const iou=both/union
     report[name]={...info,gpu:hw.gpu,webPixels:a,cyclesPixels:b,iou}
     console.log(name,info.slots,a,b,iou)
     const background='#ecebe8'
     const images=await Promise.all([web,ref].map(input=>sharp(input).flatten({background}).resize(760).png().toBuffer()))
     const header=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1540" height="55"><g font-family="Segoe UI" font-size="21" fill="#222"><text x="24" y="35">Chrome · WebGL 2</text><text x="798" y="35">Blender · Cycles</text></g></svg>')
     await sharp({create:{width:1540,height:484,channels:3,background}}).composite([
       {input:images[0],left:0,top:56},{input:images[1],left:780,top:56},{input:header,top:0,left:0}
     ]).png().toFile(file(name+'-pair.png'))
     await writeFile(file('comparison.json'),JSON.stringify(report,null,2))
   }
   assert.deepEqual(errors,[])
   for(const [key,r] of Object.entries(report)){
     assert.ok(r.iou>(r.slots.length===4?.96:.7),key+' silhouette mismatch')
     assert.ok(r.webPixels>10000)
   }
 }finally{await browser.close()}
}
