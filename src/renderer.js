import * as T from 'three'
import {homeVista} from './obsidian/homeVista'
import {factory,buildRoom} from './interiors'
import {products,unit} from './model'
const V=T.Vector3
const rad=Math.PI/180
const moods=[
 [[.59,.396,.27],[1.35,1.08,.87]],
 [[.92,.893,.85],[1.49,1.49,1.38]],
 [[.203,.182,.172],[1.05,.965,.932]],
 [[.066,.071,.108],[.37,.415,.58]]
]
function emitter(l){
 let t=(l.k-2000)/4500,energy=l.b*.01*(l.on?1:0)
 const color=new V(1,.407+.59*t,.124+.89*t)
 return {color,energy}
}
function furnitureLight(F,s,l){
 const {group,metal,cylinder,profile,ball,mat,rod}=F
 const g=group(s,l.x,unit(l),l.z)
 const brass=metal(),black=metal('#41342d'),wire='#201d19'
 const lens=new T.ShaderMaterial({...{vertexShader:brass.vertexShader,fragmentShader:brass.fragmentShader},uniforms:{...brass.uniforms,kind:{value:4},tint:{value:new V()}}})
 if(l.p<3){
 const r=products[l.p].width/2000
 cylinder(g,wire,0,.7,0,.006,1.45).name='wire'
 cylinder(g,brass,0,.7,0,.098,.038).name='cap'
 cylinder(g,brass,0,.126,0,.042,.165)
 cylinder(g,black,0,.20,0,.041,.013)
 if(l.p<2){
 const h=products[l.p].height/1000
 ball(g,lens,0,0,0,r*2,h)
 }else{
 cylinder(g,black,0,.057,0,.034,.316,r)
 cylinder(g,lens,0,-.103,0,r*.962,.012)
 }
 }
 if(l.p===3){
 cylinder(g,black,-.38,-1.534,.09,.18,.052)
 cylinder(g,brass,-.38,-.881,.09,.014,1.35)
 const path=new T.CatmullRomCurve3([[-.38,-.278,.09],[-.38,-.118,.09],[-.32,.019,.07],[-.13,.12,.035],[0,.066,0]].map(a=>new V(...a)))
 F.mesh(g,new T.TubeGeometry(path,24,.013,8),brass,0,0,0)
 cylinder(g,black,0,.074,0,.04,.063)
 profile(g,black,0,-.111,0,[[.20,0],[.197,.038],[.176,.093],[.135,.145],[.095,.169],[.05,.184],[0,.188]])
 cylinder(g,brass,0,-.108,0,.2,.009)
 cylinder(g,lens,0,-.115,0,.195,.007)
 }
 if(l.p===4){
 cylinder(g,brass,-.066,0,0,.057,.32)
 for(const i of [-1,1])cylinder(g,lens,-.066,i*.164,0,.051,.011)
 rod(g,black,[0,0,0],[-.055,0,0],.024)
 }
 if(l.p===5){
 cylinder(g,brass,0,-.12,0,.071,.22)
 profile(g,lens,0,-.017,0,[[.001,0],[.175,0],[.172,.04],[.151,.092],[.108,.137],[.057,.162],[0,.17]])
 }
 const cvs=document.createElement('canvas');cvs.width=cvs.height=128
 const ctx=cvs.getContext('2d'),grad=ctx.createRadialGradient(64,64,1,64,64,64)
 ;['#ffffffab','#ffffff54','#ffffff24','#ffffff10','#ffffff00'].forEach((v,i)=>grad.addColorStop(i*.25,v))
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cvs),transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending}))
 sprite.position.set(0,0,0);sprite.scale.setScalar(l.p<2?2.15:.88);g.add(sprite)
 return {g,lens,sprite,destroy(){sprite.material.map.dispose();sprite.material.dispose();lens.dispose();g.remove(sprite);F.dispose(g)}}
}

export function createRenderer(canvas,drawLabels){
 const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 render.setPixelRatio(Math.min(window.devicePixelRatio,1.75))
 const s=new T.Scene(),camera=new T.OrthographicCamera(-4,4,3,-3,.05,60)
 let room,model,config,w,h,angle,tilt,raf,dead=false,transition
 const lamps=new Map()
 // Cache the furniture depth seen by each primary emitter. Beam steering,
 // camera moves and dimming reuse the same view-space depth.
 const shadows=[]
 const shadowCamera=new T.PerspectiveCamera(136,1,.14,9)
 shadowCamera.up.set(0,0,-1)
 const depthMaterial=new T.MeshDepthMaterial({side:T.DoubleSide})
 function prepareDepth(l,i){
 if(i>=3||l.p>=4)return
 const size=i?512:1024
 let target=shadows[i]
 if(!target){
 target=shadows[i]=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)})
 U['depth'+i].value=target.depthTexture
 }
 const key=[room,l.x,l.y,l.z].join()
 if(key===target.pose)return
 target.pose=key
 shadowCamera.position.copy(origin(l))
 shadowCamera.lookAt(l.x,0,l.z)
 shadowCamera.updateMatrixWorld()
 U.caster.value[i].multiplyMatrices(shadowCamera.projectionMatrix,shadowCamera.matrixWorldInverse)
 lamps.forEach(item=>item.g.visible=false)
 s.overrideMaterial=depthMaterial
 render.setRenderTarget(target);render.render(s,shadowCamera)
 render.setRenderTarget(null);s.overrideMaterial=null
 lamps.forEach(item=>item.g.visible=true)
 }
 const vista=homeVista(render,refresh)
 const F=factory(s,refresh),U=F.shared
 function refresh(){if(!raf&&!dead)raf=requestAnimationFrame(()=>{raf=null;if(config)draw()})}
 function project(x,y,z){
 const p=new V(x,y,z).project(camera)
 return [(p.x+1)*w/2,(1-p.y)*h/2]
 }
 function unproject(x,y,l){
 const ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2(x*2/w-1,1-y*2/h),camera)
 return ray.ray.intersectPlane(l.p===4?new T.Plane(new V(1,0,0),-2.38):new T.Plane(new V(0,1,0),-unit(l)),new V())
 }
 const direction=l=>l.p===4?new V(0,-Math.cos(l.a*rad),Math.sin(l.a*rad)):new V(Math.tan(l.a*rad),-1,Math.tan((l.pitch||0)*rad)).normalize()
 const origin=l=>new V(l.x-(l.p===4?.066:0),unit(l),l.z)
 const ray=new T.Raycaster()
 function aimAt(x,y,l){
 const hit=l.p===4?unproject(x,y,l):(ray.setFromCamera(new T.Vector2(x*2/w-1,1-y*2/h),camera),ray.intersectObjects(model.children,false)[0]?.point)
 if(!hit)return l
 // Prefer the usable top over the vertical upholstery seam picked by a grazing pick.
 if(room===0&&l.p!==4&&hit.x>.8&&hit.x<1.6&&hit.z>.63&&hit.z<1.6&&hit.y>.28&&hit.y<.47)hit.y=.442
 const delta=hit.sub(origin(l))
 const angleOf=n=>Math.round(T.MathUtils.clamp(Math.atan2(n,Math.max(.05,-delta.y))/rad,-65,65))
 if(l.p===4)return {...l,a:angleOf(delta.z)}
 if(delta.y>-.025)return l
 return {...l,a:angleOf(delta.x),pitch:angleOf(delta.z)}
 }
 let aiming=false
 function draw(){
 const az=angle*rad,el=tilt*rad
 camera.position.set(-18*Math.sin(az)*Math.cos(el),1.31+18*Math.sin(el),18*Math.cos(az)*Math.cos(el))
 camera.lookAt(0,1.31,0)
 const breadth=5.08*Math.abs(Math.cos(az))+4.36*Math.abs(Math.sin(az))
 const depth=4.36*Math.abs(Math.cos(az))+5.08*Math.abs(Math.sin(az))
 const size=Math.max((breadth+.25)/w,(depth*Math.sin(el)+3.06*Math.cos(el)+.23)/h)
 camera.left=-size*w*.5;camera.right=-camera.left;camera.top=size*h*.5;camera.bottom=-camera.top
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 F.mat('#ffffff','',1,1,0,2).uniforms.tex.value=vista.draw(room,az,el,1/size)
 render.render(s,camera)
 const points=config.lights.map(l=>[l.id,...project(l.p===4?l.x-.066:l.x,unit(l),l.z)])
 let target
 const active=config.lights.find(q=>q.id===config.selected)
 const l=aiming&&active
 const mount=active?.p<3?[project(active.x,2.84,-2.05),project(active.x,2.84,active.z),project(2.4,2.84,active.z)]:null
 if(l){
 const o=origin(l),dir=direction(l)
 ray.set(o,dir)
 const hit=l.p===4?o.addScaledVector(dir,Math.min(.86,dir.z===0?.86:(dir.z>0?2-l.z:-1.98-l.z)/dir.z)):ray.intersectObjects(model.children,false)[0]?.point||o.addScaledVector(dir,Math.min(1.7,-o.y/dir.y))
 target=project(hit.x,hit.y,hit.z)
 }
 drawLabels(points,[[-2.54,-2.18],[-2.54,2.18],[2.54,2.18]].map(([x,z])=>project(x,-.205,z)),w,h,target,mount)
 }
 function update(data,a,t,aim=false){
 aiming=aim
 const nw=canvas.clientWidth,nh=canvas.clientHeight
 if(!nw||!nh)return
 if(w!==nw||h!==nh){w=nw;h=nh;render.setSize(w,h,false)}
 angle=a;tilt=t;config=data
 if(data.room!==room){room=data.room;if(model)F.dispose(model);model=buildRoom(F,room)}
 if(data.time!==transition?.time){
 const from=[U.ambient.value.clone(),U.sky.value.clone(),U.weather.value.clone()]
 const continuous=transition&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 cancelAnimationFrame(transition?.id)
 const start=performance.now()
 transition={time:data.time}
 function fade(){
 const t=continuous?Math.min(1,(performance.now()-start)/310):1
 ;[U.ambient,U.sky].forEach((u,i)=>u.value.lerpVectors(from[i],new V(...moods[data.time][i]),t*t*(3-2*t)))
 U.weather.value.lerpVectors(from[2],new T.Vector4(0,0,0,0).setComponent(data.time,1),t*t*(3-2*t))
 if(t<1)transition.id=requestAnimationFrame(fade)
 if(continuous)refresh()
 }
 fade()
 }
 for(const [id,lamp] of lamps)if(!data.lights.some(l=>l.id===id)){lamp.destroy();lamps.delete(id)}
 U.count.value=data.lights.length
 data.lights.forEach((l,i)=>{
 if(!lamps.has(l.id))lamps.set(l.id,furnitureLight(F,s,l))
 const {g,lens,sprite}=lamps.get(l.id)
 prepareDepth(l,i)
 const {color,energy}=emitter(l)
 g.position.set(l.x,unit(l),l.z)
 if(l.p<3){
 const wire=g.getObjectByName('wire')
 wire.position.y=(2.84-l.y)*.5;wire.scale.y=wire.position.y*2/1.45;g.getObjectByName('cap').position.y=2.84-l.y
 }
 const power=[7.7,9.25,4.95,3.9,1.68,1.28][l.p]
 const dir=direction(l)
 U.lp.value[i].set(l.x-(l.p===4?.188:0),unit(l),l.z,power*energy)
 U.lc.value[i].set(...color.toArray(),l.p)
 U.ld.value[i].set(dir.x,dir.y,dir.z,l.p===4?5:l.p<2?4.6:5.8)
 const lit=lens.uniforms.tint.value
 lit.set(.45,.397,.328).lerp(new V(1.27,.915+color.y*.30,.755+color.z*.42),Math.pow(energy,.55))
 sprite.material.color.setRGB(color.x,color.y,color.z);sprite.material.opacity=energy*(l.p<2?.31:.16)
 })
 draw()
 }
 return {update,unproject,aimAt,destroy(){dead=true;cancelAnimationFrame(transition?.id);cancelAnimationFrame(raf);lamps.forEach(l=>l.destroy());shadows.forEach(t=>t.dispose());depthMaterial.dispose();vista.dispose();F.dispose(s);F.free();render.dispose()}}
}