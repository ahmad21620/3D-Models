import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const out=process.argv[2]
await mkdir(out,{recursive:true})
const file=x=>out+'/'+x
const dump=(name,data)=>writeFile(file(name+'.json'),JSON.stringify(data,null,2))
const poses={north:shots.conference,west:{i:3,x:5.4,z:12,outside:false,y:0,a:1.55,pitch:-.28},diagonal:{"key":"3-17","i":3,"x":30.94070002965043,"z":27.6180991212113,"a":3.581784154744475,"pitch":-0.42,"outside":false,"y":0}}
const slots={north:[3,1],west:[3,7],diagonal:[3,17]}
if(process.argv.includes('--compare')){
 const cases=JSON.parse(await readFile(file('solar.json')))
 const checks=[]
 for(const {name,power,dir,w,d} of cases){
   const image=s=>sharp(file(name+'-'+s+'.png')).removeAlpha().raw().toBuffer()
   const [web,cycles]=await Promise.all(['web-direct','cycles-direct'].map(image))
   // Direct-only pass removes differences due to indirect samples and tone mapping.
   const threshold=b=>Math.max(3,Math.max(...b.filter((_,i)=>!(i%3)))*.57)
   const A0=threshold(web),B0=threshold(cycles)
   let a=0,b=0,both=0
   for(let p=0;p<256*256;p++){
     const x=((p%256+.5)/256-.5)*Math.max(w,d),z=((Math.floor(p/256)+.5)/256-.5)*Math.max(w,d)
     if(Math.abs(x)>w/2-.155||Math.abs(z)>d/2-.14)continue
     const A=web[p*3]>A0,B=cycles[p*3]>B0
     a+=A;b+=B;both+=A&&B
   }
   const iou=both/Math.max(1,a+b-both)
   checks.push({name,dir,power,web:a,cycles:b,iou})
 }
 console.table(checks)
 await dump('comparison',checks)
 for(const s of checks){
   if(s.dir[2]>=0||!s.power)assert.equal(s.web+s.cycles,0)
   else assert.ok(s.iou>.76,s.name+' '+s.iou)
 }
}else{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
 const cases=[]
 try{
 for(const time of [1,2,3]){
   const {page,errors}=await loadWalk(b,time,undefined,undefined,{script:`
   window.photo=pose=>{
     window.shotCamera({pose,seconds:0})
     const info=window.shotCamera({pose,seconds:0})
     const toward=l=>l.position.clone().sub(l.target.position).normalize()
     const s=district.scene.children.find(l=>l.isDirectionalLight)
     let actual
     world.userData.rooms.find(r=>r.q.key===info.key).group.traverse(m=>{
       if(m.material?.isMeshStandardMaterial){
         const map=renderer.properties.get(m.material).uniforms?.transferAtlas?.value
         if(map)actual=map.image.width
       }
     })
     if(actual!==448)throw Error('Walk transport atlas missing '+actual)
     return {png:renderer.domElement.toDataURL().split(',')[1],info,
       diff:toward(s).distanceTo(toward(sun)),exposure:renderer.toneMappingExposure,neutral:renderer.toneMapping===T.NeutralToneMapping}
   }
   window.solarKit={T}`})
   for(const [key,pose] of Object.entries(poses)){
     const name=key+'-'+time
     const {png,info,diff,neutral,exposure}=await page.evaluate(p=>window.photo(p),pose)
     assert.ok(diff<1e-6&&neutral)
     assert.match(info.gpu,/HD Graphics 630/)
     assert.equal(info.samples,4)
     assert.equal(info.key,slots[key].join('-'))
     await writeFile(file(name+'.png'),Buffer.from(png,'base64'))
     const {web,fill,direct,...desc}=await page.evaluate(async({slot,time,exposure})=>{
       const {T}=window.solarKit
       const {plans}=await import('/src/obsidian/plans.js')
       const {solar}=await import('/src/obsidian/solar.js')
       const {texture}=await import('/src/obsidian/surfaces.js')
       const {daylight,prepareTransport}=await import('/src/obsidian/daylight.js')
       if(!await prepareTransport())throw Error('Missing daylight bake')
       const {glazing,rearPlane}=await import('/src/obsidian/enclosure.js')
       const q=plans[slot[0]][slot[1]],{w,d}=q,{local,h}=solar(q,time)
       const f=rearPlane(q)
       if(Math.abs(f.yaw)>.0001||Math.abs(f.center+d/2)>.0001)throw Error('Use an aligned aperture fixture')
       const {sill,head,post,transom}=glazing
       const shell=[[0,-.05,0,w,.1,d],[0,3.29,0,w,.1,d],[0,1.62,d/2, w,3.24,.103],
         [0,(sill+.024)/2,-d/2,w,sill+.024,.18],[0,(3.24+head)/2,-d/2,w,3.24-head,.29],
         [0,transom,-d/2,w,.056,.146]]
       for(const side of [-1,1])shell.push([side*(w/2-.067),1.62,0,.134,3.24,d])
       for(let j=0;j<=f.bays;j++)shell.push([w*(j/f.bays-.5),(sill+head)*.5,-d/2,post,head-sill,.204])
       const r=new T.WebGLRenderer({antialias:true})
       r.setSize(256,256);r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=exposure
       const span=Math.max(w,d)*.5
       const cam=new T.OrthographicCamera(-span,span,span,-span,.01,8)
       cam.position.set(0,6,0)
       cam.rotation.x=-Math.PI*.5
       const scene=new T.Scene()
       const mat=new T.MeshStandardMaterial({color:new T.Color(.42,.42,.42)})
       mat.userData.finishID=0
       const receiver=new T.Mesh(new T.BoxGeometry(w,.1,d),mat)
       receiver.position.y=-.05
       scene.add(receiver)
       texture(scene)
       daylight(scene,q,time)
       const compile=mat.onBeforeCompile
       let u
       mat.onBeforeCompile=function(s,r){compile.call(this,s,r);u=s.uniforms}
       function draw(){
         r.render(scene,cam)
         return r.domElement.toDataURL().split(',')[1]
       }
       const web=draw()
       u.activeBeam.value=0
       const fill=draw()
       if(u.transferAtlas.value.image.width!==448)throw Error('Unbound irradiance data')
       for(const key of ['skyRadiance','roomFill','skyReturn'])u[key].value.setRGB(0,0,0)
       u.activeBeam.value=+(h.direct>0&&local.z<0)
       const direct=draw()
       mat.dispose();receiver.geometry.dispose();r.dispose();r.forceContextLoss()
       return {web,fill,direct,dir:local.toArray(),sky:new T.Color(h.sky).toArray(),sun:h.sunlight.toArray(),power:h.direct,diffuse:h.diffuse,w,d,shell}
     },{slot:slots[key],time,exposure})
     await writeFile(file(name+'-web.png'),Buffer.from(web,'base64'))
     await writeFile(file(name+'-web-fill.png'),Buffer.from(fill,'base64'))
     await writeFile(file(name+'-web-direct.png'),Buffer.from(direct,'base64'))
     cases.push({name,...desc,info,diff,exposure})
     console.log(name,desc.dir.map(v=>v.toFixed(2)),desc.power)
   }
   assert.deepEqual(errors,[])
   await page.close()
 }
 await dump('solar',cases)
 }finally{await b.close()}
}
