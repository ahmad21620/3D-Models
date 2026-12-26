import {finish as surfaceID,concrete} from './finishLibrary'
import {indirectHall} from './indirectHall'
import {concourse,stairDetails} from './atrium'
import {depthShell,finishDepth} from './depthShell'
import {attachDepth,hardwareSun} from './hardwareSun'
import {cropProjection,spatialBatches} from './spatialBatches'
import {seeSite,showShell,storeyBounds} from './visibility'
import {visibleRooms} from './visibleRooms'
import {portalScissor} from './portalScissor'
import {flightGeometry,stair,balusters} from './stairs'
import {supportedLights} from './support'
import {eyeHeight} from './site'
import {rearPlane,hasWindow,viewWidth,receptionScreen,transom} from './enclosure'
import {cafeGlazing,receptionGlass} from './cafeGlazing'
import {makeDistrict} from './districtWorld'
import {structure} from './structure'
import {VillageInset} from './VillageInset'
import {makeLens} from './lens'
import {illuminate} from './solar'
import {daylight} from './daylight'
import React,{useEffect,useRef,useState,useLayoutEffect} from 'react'
import * as T from 'three'
import {setup,V,kit,PI,joinSlabEdges} from './model'
import {dispose} from './Atlas'
import {plans,levels,outline,rise} from './plans'
import {cores,sample,lightsArt,stairOpenings} from './spatial'
import {ink,gold} from './objects'
import {spawn,step,atRoom,halfStair,outdoorSpawn} from './travel'
import {presets} from './project'
import {plaque,texture} from './finish'
import {clamp} from '../model'

function shaft(base,lid){
 const r=new T.Group(),k=kit(r),H=halfStair(base)
 const b=k.box
 // The timber lining hangs below the next half landing, never at the
 // height of a floor opening that the viewer must pass through.
 const soffit=2*H+(base===5?3.155:halfStair(base+1)-.2)
 if(lid&&base<5)b(concrete('#b7aa93'),0,soffit+.1,(stair.landing+stair.rear)/2,2*stair.halfWidth,.2,stair.landing-stair.rear)
 stairDetails(k,H,soffit)
 balusters(b,H)
 const glow=new T.BufferGeometry(),points=[]
 flightGeometry(b,H)
 for(let s of [-1,1]){
 for(let j=0;j<stair.treads;j+=3){
   const f=(j+.5)/stair.treads,y=H*(s<0?f:2-f),z=stair.front-(stair.front-stair.landing)*f
   b('#493c2d',s*2.23,y+.46,z,.05,.128,.49)
   b('!#ffde9b',s*2.188,y+.46,z,.028,.074,.405)
   points.push(s*2.144,y+.41,z)
 }
 }
 plaque(r,'<  '+levels[base]+'     /     '+levels[base+1]+'  >',0,H+1.57,8.29,2.52)
 glow.setAttribute('position',new T.Float32BufferAttribute(points,3))
 const wash=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=580./max(.7,gl_Position.w);
    }`,
   fragmentShader:`
    void main(){
      vec2 p=gl_PointCoord-.5;
      float falloff=max(.0,1.-length(p*vec2(2.5,2.85)));
      gl_FragColor=vec4(1.,.52,.17,falloff*falloff*.46);
    }`
 })
 r.add(new T.Points(glow,wash))
 k.finish();return r
}
export function hallway(i,scene,book,time,archive=false,weather=0,sharedShell){
 const g=new T.Group(),k=kit(g),b=k.box,points=outline(i),skins=[]
 for(let h of [0,3.26]){
 const s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
 if(h?i<6:i>0)s.holes.push(...stairOpenings())
 const floor=new T.Mesh(joinSlabEdges(new T.ShapeGeometry(s)).rotateX(-PI/2),new T.MeshStandardMaterial({color:h?'#efeadf':'#bdad94',side:T.DoubleSide}))
 floor.material.userData.finishID=h?surfaceID.plaster:surfaceID.concrete
 // The structural skins sit behind the finish layer. Draw last so the
 // depth test rejects covered areas before the expensive lighting shader.
 floor.renderOrder=10
 floor.position.y=h;floor.receiveShadow=true;g.add(floor);skins.push(floor)
 }
 concourse(g,k,i)
 for(const x of cores){
 for(let j of [i-1,i]){
 if(j<0||j>5||(archive&&j<i))continue
 const stairs=shaft(j,j===i&&!archive);stairs.position.set(x,j===i?0:-halfStair(j)*2,0);g.add(stairs)
 }
 const cap=archive&&i<6?halfStair(i)*2:i<6?halfStair(i)*2+3.25:3.25
 if(!archive||i===6)b('#d5c9b0',x,cap,13,4.86,.19,10.12)
 // A single enclosure spans both visible flights. Keep the rear panel
 // and the two side returns continuous across the floor handoff.
 const baseY=i>0&&!archive?-2*halfStair(i-1):0
 const height=cap-baseY,mid=baseY+height/2
 b(concrete('#ae9880'),x,mid,stair.rear-.145,5.02,height,.29)
 for(const s of [-1,1])b(concrete('#a58f78'),x+s*(stair.halfWidth+.12),mid,(stair.rear+18.015)/2,.24,height,18.015-stair.rear)
 if(!archive){
   // The inactive landing closes at the back of a shallow return. Keep
   // these linings beyond the active opening, never across its headroom.
   const trim=concrete('#b5a48c')
   function returns(bottom,top){
     for(const side of [-1,1])b(trim,x+side*2.39,(bottom+top)/2,19.0225,.24,top-bottom,2.015)
     b(trim,x,(bottom+top)/2,19.93,4.54,top-bottom,.2)
   }
   if(i<6){
     const up=cap-3.25
     returns(3.26,cap)
     b(trim,x,cap,18.945,4.54,.19,1.77)
     b(concrete('#bdad94'),x,up-.064,18.87,4.54,.128,1.92)
     if(up>3.38)b(trim,x,(3.26+up-.128)/2,17.963,4.54,up-.128-3.26,.105)
   }
   if(i>0){
     returns(baseY,0)
     b(trim,x,baseY-.075,14.04,4.54,.15,11.58)
     b(trim,x,-.08,18.87,4.54,.16,1.92)
   }
 }
 if(i===6||i===0)b(ink,x+(i===6?-1.15:1.15),1.6,17.93,2.31,3.29,.1)
 }
 k.finish();scene.add(g)
 texture(g)
 indirectHall(g,i,time)
 g.userData.rooms=[]
 for(const q of plans[i]){
   const data=book[q.key]||presets[q.key],group=new T.Group()
   group.position.set(q.x,0,q.z)
   group.rotation.y=q.a
   const room=sample(q,data.items,true,data.lights)
   const lamps=lightsArt(data.lights,q,data.items)
   const live=supportedLights(data.lights,data.items)
   room.add(lamps)
   lamps.userData.luminaires=true
   daylight(room,q,time,true,live,false,weather)
   if(!q.open&&q.type!=='garage')plaque(group,q.name,0,2.99,q.d/2+.102,1.53)
   if(receptionScreen(q))plaque(group,'←   Lifts     /     Forum   ↖',q.w/2+.074,3.073,1.79,1.10,Math.PI/2)
   group.add(room)
   g.add(group)
   const bounds=new T.Box3().setFromObject(group)
   const contents=room.children.filter(m=>m.userData.interiorContents)
   for(const mesh of contents)mesh.userData.walkBounds=new T.Box3().setFromObject(mesh)
   const aperture=(width,z)=>new T.Box3(new V(-width,-.1,z-.14),new V(width,3.4,z+.14)).applyMatrix4(group.matrixWorld)
   let sideWindow
   if(receptionScreen(q)){
     const {half,bottom,top}=transom
     sideWindow=new T.Box3(new V(q.w/2-.16,bottom,-half),new V(q.w/2,top,half)).applyMatrix4(group.matrixWorld)
   }
   g.userData.rooms.push({q,room,group,bounds,contents,sideWindow,door:aperture(viewWidth(q),q.d/2),window:aperture(q.w/2,rearPlane(q)?.center??-q.d/2)})
 }
 const shell=i&&sharedShell||structure(i,book,archive)
 g.userData.shell=shell
 if(!archive){
   const depth=depthShell(i)
   // Prime depth with the *same* slab triangles, including the openings.
   // The shaded floor still draws last, behind the architectural finishes.
   const skin=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
   for(const f of skins){
     const m=new T.Mesh(f.geometry,skin)
     m.position.copy(f.position)
     m.renderOrder=-9998
     depth.add(m)
   }
   g.userData.prime=finishDepth(g,depth)
   g.userData.walls=depth.userData.walls
   g.add(depth)
 }
 g.add(shell)
 return g
}
export function Walk({path,go,studio}){
 const ref=useRef(),stick=useRef([0,0]),p=useRef(null),[error,fail]=useState(false)
 if(!p.current)p.current=path.outside?outdoorSpawn():spawn(path.level,path.area,studio.book)
 const fromVillage=useRef(!!path.outside)
 const [outside,setOutside]=useState(!!path.outside)
 const [where,report]=useState(''),[inside,setInside]=useState()
 const dial=useRef()
 const startLevel=useRef(path.level)
 const exit=()=>fromVillage.current?go({page:'village'},'up'):p.current.i!==startLevel.current?go({page:'plan',level:p.current.i},true):go({page:path.area!==undefined?'studio':'plan',level:path.level,...path.area!==undefined?{area:path.area}:{}},'up')
 useLayoutEffect(()=>{
 const el=ref.current
 let surface
 try{surface=setup(el,true)}catch{fail(true);return}
 const {scene,renderer,sky,sun,light}=surface
 const camera=new T.PerspectiveCamera(73,1,.105,1000),keys=new Set(),pos=p.current
 let current=-1,world,raf,drag,prev=0,dirty=true,elapsed=0
 const lens=makeLens(renderer,true)
 const glassPass=new T.Scene(),cafeGlass=cafeGlazing(studio.time)
 const reception=receptionGlass()
 glassPass.add(cafeGlass,reception)
 const crop=portalScissor(),siteOpenings=[]
 let liveVista=false,lastRoom,lastStatus,lastSide
 const frustum=new T.Frustum(),vp=new T.Matrix4(),exitBounds=new T.Box3()
 const gate={scissor:new T.Vector4()}
 renderer.shadowMap.autoUpdate=false
 const ready=()=>{dirty=true}
 const district=makeDistrict(renderer,studio.time,ready,path.weather||0)
 pos.trees=district.trees
 scene.fog=new T.Fog(0xffffff)
 function resize(){
 if(!el.clientWidth||!el.clientHeight)return
 renderer.setPixelRatio(Math.min(1.35,devicePixelRatio,Math.sqrt(2073600/(el.clientWidth*el.clientHeight))))
 camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight,false);dirty=true
 }
 // One shell per visit. Each storey owns its live rooms and light map.
 // All seven are prepared before input so a stair handoff never builds
 // furnishings, allocates a shadow target or submits a new shader.
 const levelsInUse=new Map()
 const shell=structure(1,studio.book,false,true)
 storeyBounds(shell)
 const gather=spatialBatches(shell)
 function retire(entry){
   dispose(entry.world)
   entry.shadow.dispose()
 }
 function switchFloor(i){
   if(world)scene.remove(world)
   current=i
   let entry=levelsInUse.get(i)
   if(entry){
     world=entry.world
     scene.add(world)
     sun.shadow=entry.shadow
   }else{
     if(levelsInUse.size)sun.shadow=sun.shadow.clone()
     world=hallway(current,scene,studio.book,studio.time,false,path.weather||0,shell)
     hardwareSun(world,sun)
     if(!i)storeyBounds(world.userData.shell)
     entry={world,shadow:sun.shadow}
     levelsInUse.set(i,entry)
   }
   if(i){
     world.add(shell)
     for(const part of shell.children){
       const {floor,interior}=part.userData
       part.position.y=rise[floor]-rise[i]
       part.visible=true
       interior.visible=floor!==i
     }
   }
   scene.updateMatrixWorld(true)
   renderer.shadowMap.needsUpdate=!sun.shadow.map
   attachDepth(sun.shadow,true)
 }
 let cancelled=false,disconnect=()=>{}
 // Keep cancel, paint and other input responsive while loading. Yield
 // between complete passes, never with the shared renderer half configured.
 const nextTask=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))
 async function prepareWalk(){
   light(45,new V(32,0,20))
   const h=illuminate(renderer,sun,sky,studio.time,0,path.weather||0)
   scene.fog.color.set(h.haze)
   scene.fog.near=h.near
   scene.fog.far=h.far
   scene.matrixWorldAutoUpdate=false
   // Queue WebGL links before drawing forces a wait on reflection,
   // uniform and attribute locations. Build the storeys while the
   // driver compiles the site and the shared interior programs.
   await nextTask()
   if(cancelled)return
   renderer.compile(district.scene,district.camera)
   renderer.compile(glassPass,camera)
   for(let i=0;i<levels.length;i++){
     await nextTask()
     if(cancelled)return
     switchFloor(i)
     renderer.compile(scene,camera)
   }
   const old=renderer.getViewport(new T.Vector4())
   for(let i=-1;i<levels.length;i++){
     await nextTask()
     if(cancelled)return
     renderer.setViewport(0,0,1,1)
     const restore=[]
     try{
       if(i<0){district.prime();continue}
       switchFloor(i)
       renderer.shadowMap.needsUpdate=true
       world.traverseVisible(o=>{
         if(o.geometry&&o.frustumCulled){restore.push(o);o.frustumCulled=false}
       })
       renderer.render(scene,camera)
     }finally{
       for(const o of restore)o.frustumCulled=true
       renderer.setViewport(old)
     }
   }
   switchFloor(pos.i)
 }
 function render(){
 const visibleLevel=pos.flight?pos.flight.base+(pos.x>pos.flight.cx?1:0):pos.i
 if(current!==visibleLevel)switchFloor(visibleLevel)
 const q=pos.outside?undefined:atRoom(current,pos.x,pos.z)
 const cx=cores.find(x=>Math.abs(pos.x-x)<2.7&&pos.z>17.9&&pos.z<21)
 let status=pos.outside?'Village':pos.flight?'Stairs · '+levels[pos.flight.base]+' / '+levels[pos.flight.base+1]:cx?(current===6?'Right flight ↓':current===0?'Left flight ↑':'Left flight ↑ · Right flight ↓'):q?.name||'Concourse'
 if(lastStatus!==status){report(status);lastStatus=status}
 if(lastRoom!==q){setInside(q);lastRoom=q}
 if(lastSide!==!!pos.outside){setOutside(!!pos.outside);lastSide=!!pos.outside}
 dirty=false
 camera.position.set(pos.x,eyeHeight+(pos.y||0)+(pos.i-current)*(pos.flight?halfStair(pos.flight.base)*2:0),pos.z)
 camera.rotation.set(pos.pitch,pos.a,0,'YXZ')
 // Bounds include furniture and lights. Keep off-camera shadow casters for
 // the cached shadow pass and draw the occupied room first for early depth rejection.
 camera.updateMatrixWorld()
 frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 const rooms=world.userData.rooms
 const enclosed=q&&!q.open&&q.type!=='garage'&&!pos.flight&&rooms.find(room=>room.q===q)
 // Both flights and the landing are enclosed except along the front edge.
 const shaft=pos.flight
 if(shaft){
   exitBounds.min.set(shaft.cx-2.55,-2.5,17.72)
   exitBounds.max.set(shaft.cx+2.55,7.92,18.3)
 }
 // The side returns, upper landing and soffit close the other exits.
 // Restrict only what is beyond the stairwell. Keep walls, handrails and
 // the whole tread assembly in the original projection and full buffer.
 let open=true
 gate.scissorTest=false
 // Keep the full ground-floor envelope at the split basement entrance.
 if(shaft&&pos.z<17.6&&!renderer.shadowMap.needsUpdate&&current>1){
   exitBounds.min.y=0
   exitBounds.max.y=3.26
   gate.width=renderer.domElement.width
   gate.height=renderer.domElement.height
   open=crop(gate,vp,exitBounds)
   if(open){
     cropProjection(vp,gate)
     frustum.setFromProjectionMatrix(vp)
   }
 }
 const hiddenExit=shaft&&pos.z<17.7&&(!open||!frustum.intersectsBox(exitBounds))
 const sideView=enclosed?.sideWindow&&frustum.intersectsBox(enclosed.sideWindow)
 const seesHall=!hiddenExit&&(!enclosed||sideView||frustum.intersectsBox(enclosed.door))
 const windowVisible=current>0&&enclosed&&hasWindow(q)&&frustum.intersectsBox(enclosed.window)
 // On the three full-width office floors, a corridor can see the site
 // only through these facade openings. The narrower floors and the
 // stair exit retain their own visibility and projection rules.
 siteOpenings.length=0
 const corridor=!enclosed&&current>=3&&current<=5&&(!shaft||pos.z>=17.7)
 const seesDistrict=windowVisible||seesHall&&current>0&&(pos.outside||seeSite(current,camera.position,frustum,world.userData.walls,corridor&&siteOpenings))
 // The middle floors share the widest convex outline. Their floor and ceiling
 // occlude all other storeys except at a stair opening, which has its own shaft.
 const sealed=(hiddenExit||current>=3&&current<=5&&camera.position.y>.1&&camera.position.y<3.19)&&!renderer.shadowMap.needsUpdate
 showShell(world.userData.shell,frustum,sealed,renderer.shadowMap.needsUpdate)
 // Door-only culling cannot bound the second sightline into the cafe.
 visibleRooms(world,pos,frustum,q,sideView?null:enclosed,seesHall,renderer.shadowMap.needsUpdate,camera.position.y)
 world.userData.prime(!pos.outside)
 if(current>0)gather(vp,renderer.shadowMap.needsUpdate)
 liveVista=false
 lens.draw(scene,camera,true,0,target=>{
   if(current===0||!seesDistrict)return
   if(shaft&&pos.z<17.6){
     // The ground plane crosses the basement. Mask the site even on
     // a shadow refresh when all interior batches have to stay active.
     if(gate.scissorTest){
       target.scissor.copy(gate.scissor)
       target.scissorTest=true
     }else{
       exitBounds.min.y=0
       exitBounds.max.y=3.26
       if(!crop(target,vp,exitBounds))return
     }
   }
   if(enclosed&&!crop(target,vp,seesHall&&enclosed.door,windowVisible&&enclosed.window,sideView&&enclosed.sideWindow))return
   if(siteOpenings.length&&!crop(target,vp,...siteOpenings))return
   liveVista=true
   try{district.behind(camera,current,target,elapsed)}
   finally{
     target.scissorTest=false
     target.scissor.set(0,0,target.width,target.height)
   }
 })
 // Composite the interior decals over the live district with its depth
 // still bound. A window seen through the cafe must not overwrite the film.
 if(current>0&&!sealed){
   cafeGlass.position.y=rise[1]-rise[current]
   reception.position.y=transom.bottom+(transom.top-transom.bottom)/2+cafeGlass.position.y
   glassPass.updateMatrixWorld()
   if(frustum.intersectsObject(cafeGlass)||frustum.intersectsObject(reception)){
     const clear=renderer.autoClear
     renderer.autoClear=false
     try{renderer.render(glassPass,camera)}finally{renderer.autoClear=clear}
   }
 }
 ref.currentMap?.setAttribute('transform','translate('+pos.x+' '+pos.z+')');if(dial.current)dial.current.style.transform='rotate('+(-pos.a)+'rad)'
 }
 {
   // Initial placement also runs after the indoor/outdoor map switches.
   ref.syncMarker=()=>{
     ref.currentMap?.setAttribute('transform','translate('+pos.x+' '+pos.z+')')
     if(dial.current)dial.current.style.transform='rotate('+(-pos.a)+'rad)'
   }
 }
 const has=(...names)=>names.some(key=>keys.has(key))?1:0
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let nextVista=0
 function tick(time){
 const dt=Math.min(.055,(time-prev)/1000);prev=time
 const forward=has('w','arrowup')-has('s','arrowdown')-stick.current[1],side=has('d')-has('a')+stick.current[0],turn=has('arrowleft')-has('arrowright')
 const tilt=has('pageup')-has('pagedown')
 if(tilt)pos.pitch=clamp(pos.pitch+tilt*dt*1.25,-1.17,1.05)
 if(turn)pos.a+=turn*dt*1.76
 if(side||forward){
 const len=Math.max(1,Math.hypot(forward,side)),speed=(has('shift')?5:3.3)*dt/len
 const dx=(side*Math.cos(pos.a)-forward*Math.sin(pos.a))*speed,dz=(-forward*Math.cos(pos.a)-side*Math.sin(pos.a))*speed
 const old=pos.i
 for(let j=0;j<3;j++)step(pos,dx/3,dz/3,studio.book)
 if(old!==pos.i)go({page:'walk',level:pos.i},true)
 }
 const animate=!path.paused&&!reduced.matches&&!document.hidden
 if(animate)elapsed+=dt
 // The district can be visible through several rooms, even when the
 // viewer is standing in a hall. Keep these views alive at rest and
 // carry fractional time across refreshes on variable-rate displays.
 const input=side||forward||turn||tilt||dirty
 if(input||animate&&liveVista&&time>=nextVista-.5){
   render()
   nextVista=(input?time:Math.max(time-1000/30,nextVista))+1000/30
 }
 raf=requestAnimationFrame(tick)
 }
 function down(e){if(e.key==='Escape'){exit();return}if(e.key.startsWith('Arrow')||e.key==='PageUp'||e.key==='PageDown')e.preventDefault();keys.add(e.key.toLowerCase())}
 const up=e=>keys.delete(e.key.toLowerCase()),blur=()=>{keys.clear();stick.current=[0,0];drag=null}
 window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur)
 el.onpointerdown=e=>{drag=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(!drag)return;pos.a-=(e.clientX-drag[0])*.005;pos.pitch=clamp(pos.pitch-(e.clientY-drag[1])*.004,-1.17,1.05);drag=[e.clientX,e.clientY];dirty=true}
 el.onpointerup=el.onpointercancel=()=>drag=null
 async function initialize(){
   const canvas=renderer.domElement
   canvas.style.visibility='hidden'
   resize()
   await prepareWalk()
   if(cancelled)return
   const ro=new ResizeObserver(resize)
   disconnect=()=>ro.disconnect()
   ro.observe(el)
   resize()
   render()
   canvas.style.visibility=''
   raf=requestAnimationFrame(tick)
 }
 initialize().catch(e=>{if(!cancelled){console.error(e);fail(true)}})

 return ()=>{
   cancelled=true
   disconnect()
   renderer.domElement.style.visibility=''
   district.dispose();lens.dispose();dispose(glassPass)
   if(world)scene.remove(world)
   for(const entry of levelsInUse.values())retire(entry)
   levelsInUse.clear()
   cancelAnimationFrame(raf);removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',blur);dispose(scene);surface.release()}
 },[])
 useLayoutEffect(()=>ref.syncMarker?.(),[outside])
 const steer=e=>{
 if(!e.currentTarget.hasPointerCapture(e.pointerId))return
 const r=e.currentTarget.getBoundingClientRect()
 const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,f=Math.max(33,Math.hypot(x,y))
 stick.current=[x/f,y/f];e.currentTarget.firstChild.style.translate=x/f*30+'px '+y/f*30+'px'
 }
 return <div className="walking">
 <div className="viewport" role="img" ref={ref} aria-label={outside?'Walk through the village':'Walk through Obsidian'}/>
 <div className="walkTop"><button onClick={exit}>← Exit walk</button><b role="status">{error?'WebGL unavailable':!where?'Opening Walk...':outside?where:levels[p.current.i]+' / '+where}</b>
 {inside&&<button className="editHere" onClick={()=>go({page:'studio',level:inside.i,area:plans[inside.i].indexOf(inside)},true)}>Edit area ↗</button>}</div>
 <div className="pad" aria-label="Drag to move" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);steer(e)}} onPointerMove={steer} onLostPointerCapture={e=>{stick.current=[0,0];e.currentTarget.firstChild.style.translate='0px 0px'}}><span>✥</span></div>
 <div className="walkTip">{error?'WebGL unavailable. Return to the floor plan.':<><span>WASD to move · Arrows to turn · </span>Drag to look</>}</div>
 {outside?<VillageInset mapRef={ref} dial={dial}/>:<div className="mapInset"><svg role="img" aria-label="Floor map" viewBox="-2 -2 73 51"><polygon fill="#c6bdab" points={outline(p.current.i).map(v=>v.join(',')).join(' ')}/>{plans[p.current.i].map(q=><rect key={q.key} width={q.w} height={q.d} x={-q.w/2} y={-q.d/2} fill={q===inside?'#ff8b38':'#80766a'} transform={'translate('+q.x+' '+q.z+') rotate('+(-q.a*180/PI)+')'}/>)}{cores.map(x=><text key={x} x={x-2} y="14" fontSize="5">⇅</text>)}<g ref={el=>{ref.currentMap=el}}><circle r="2" fill="#ff6200" stroke="white" strokeWidth=".6"/><path ref={dial} d="M0 -5L-1.6 -2H1.6Z" fill="#24201b"/></g></svg></div>}
 </div>
}
import './walk.css'
