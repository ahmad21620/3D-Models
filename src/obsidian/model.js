import {footprint,outline,rise} from './plans'
export {footprint}
import {landscape,terrace} from './scenery'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export const V=T.Vector3, PI=Math.PI
export function kit(root,walk=false){
 const bins=new Map(),tmp=new T.Object3D()
 let seed=217, rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const geo={b:new T.BoxGeometry(),c:new T.CylinderGeometry(.5,.5,1,walk?10:16),s:new T.IcosahedronGeometry(.5,1),p:new T.ConeGeometry(.5,1,10)}
 function put(k,color,x,y,z,w,h,d,a=0,tilt=0,roll=0,tag=null){
  let key=k+(color[0]==='!'?'!':'')
  if(!bins.has(key))bins.set(key,[])
  tmp.position.set(x,y,z);tmp.rotation.set(tilt,a,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  bins.get(key).push([tmp.matrix.clone(),new T.Color(color.replace('!','')),tag])
 }
 const box=(...v)=>put('b',...v), ball=(...v)=>put('s',...v), cyl=(...v)=>put('c',...v)
 function finish(){
 for(let [key,items] of bins){
 if(key[0]==='r')geo.r??=new RoundedBoxGeometry(1,1,1,walk?1:2,.14)
 const glow=key.endsWith('!'),mat=glow?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.74})
 if(key==='s!')geo.s=new T.SphereGeometry(.5,walk?16:32,walk?10:16);const mesh=new T.InstancedMesh(geo[key[0]],mat,items.length)
 mesh.userData.ids=items.map(x=>x[2])
 items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 mesh.castShadow=!glow;mesh.receiveShadow=!glow;root.add(mesh)
 }
 bins.clear()
 }
 return {put,box,ball,cyl,finish,rnd}
}
export function slab(root,pts,y,height,color,holes=[]){
 const s=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)))
 s.holes.push(...holes)
 const g=new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:false})
 g.rotateX(-PI/2);const m=new T.Mesh(g,new T.MeshStandardMaterial({color}))
 m.position.y=y;m.castShadow=m.receiveShadow=true;root.add(m);return m
}

export function envelope(i,focus=false,model=false){
 const r=new T.Group(),{box,rnd,finish}=kit(r)
 const pts=model?footprint:outline(i)
 const stripe=focus?'#ff741b':i===0?'#b8aa96':'#ddd6c9'
 slab(r,pts,0,.42,stripe)
 slab(r,pts,.42,3.15,i===0?'#887a68':'#3e4a4b')
 if(i===6||!model)slab(r,pts,3.57,.14,'#efe7d9')
 for(let j=0;j<4;j++){
 const [x,z]=pts[j],[u,v]=pts[(j+1)%4],len=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x),count=Math.round(len/2.5), w=len/count
 for(let k=0;k<count;k++){
 const t=(k+.5)/count,X=x+(u-x)*t,Z=z+(v-z)*t
 const panel=(c,y,h,d,b=0,W=w)=>box(c,X-Math.sin(a)*d/2+Math.cos(a)*b,y,Z-Math.cos(a)*d/2-Math.sin(a)*b,W,h,d,a)
 panel(i===0?'#8f8577':(rnd()+i*.347)%1<.24?'!#ffce87':['#34434a','#607376','#566466','#384649','#738587'][k%5],2,2.7,.14)
 panel('#282923',2,3.15,.84,w/2,.16)
 panel('#967354',2,3.12,.86,w/2,.065)
 panel('#282e30',2.92,.1,.26)
 panel(focus?'!#ff6807':'#292c2c',.45,.42,.89)
 if(i>0)panel('#343839',1.14,.13,.29)
 }
 }
 if(i===6){
 box('#50514a',4.4+0,4.7,10,6,2.2,12)
 box('#766e5b',27,4.7,10,17,2,7)
 for(let j=0;j<14;j++)box('#283d49',15+j*2.7,3.96,4,2.5,.3,4,0,.11)
 for(let j=0;j<21;j++)box('#68704a',7+j*1.55,3.96,40-j*.73,1.9,.75,1.4,.44)
 }
 finish();r.userData.level=i;return r
}
export function tower(inVillage=false){
 const base=new T.Group()
 for(let i=inVillage?1:0;i<7;i++){
   const f=envelope(i,false,!inVillage)
   f.position.set(-34,inVillage?rise[i]:(i-1)*3.71,-18)
   if(inVillage&&i<6)f.scale.y=(rise[i+1]-rise[i])/3.71
   base.add(f)
 }
 const footprint=inVillage?outline(6):outline(3)
 const roof=kit(base.children.at(-1))
 for(let i=0;i<footprint.length;i++){
  const [x,z]=footprint[i],[u,v]=footprint[(i+1)%footprint.length]
  roof.box('#746e63',(x+u)/2,4.17,(z+v)/2,Math.hypot(u-x,v-z),.94,.37,Math.atan2(z-v,u-x))
 }
 for(let x=2;x<(inVillage?64:68);x+=2){
  const depth=inVillage?(x>42?(64-x)*27/22:47-x*20/42):46-x*33/69
  roof.box('#a69c89',x,3.722,depth/2,.055,.028,depth)
 }
 for(let x of [37,42,47]){
  roof.box('#a19e92',x,4.5,10,4.5,1.56,6)
  for(let z of [8.6,11.4]){
   roof.cyl('#313537',x,5.31,z,2.4,.16,2.4)
   for(let j=-4;j<=4;j++)roof.box('#908b7e',x+j*.25,5.41,z,.074,.07,2.3)
  }
 }
 roof.finish()
 return base
}
// The entrance matches the east door in the first-person model.
function entrance(site){
 const porch=new T.Group()
 porch.rotation.y=PI/2
 porch.scale.set(.4,.68,.73)
 porch.position.set(8,.04,4.6)
 site.add(porch)
 const {box,cyl,finish}=kit(porch)
 const bronze='#98704a',frame='#282627'
 box(frame,0,4.52,2.4,15,.39,5.1)
 for(let x=-7;x<=7;x+=.29)box(bronze,x,4.29,2.36,.18,.11,4.7)
 for(let x of [-6.9,6.9]){
   cyl(frame,x,2.2,4.47,.31,4.4,.31)
   cyl(bronze,x,.32,4.47,.39,.64,.39)
   box(frame,x,1.02,1.2,1.3,2.04,1.3)
 }
 box('#354855',0,1.9,.54,9.78,3.8,.14)
 for(let x of [-4.84,-2.14,0,2.14,4.84])box(bronze,x,1.9,.69,.095,3.8,.16)
 for(let x of [-.22,.22])cyl('#dfb473',x,1.87,.91,.064,1.36,.064)
 for(let n=0;n<3;n++)box('#bcb0a0',0,.17-n*.096,2.6+n*.52,11.9,.12,4.25+n*.4)
 finish()
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=96
 const c=canvas.getContext('2d')
 c.fillStyle='#242425';c.fillRect(0,0,1024,96)
 c.fillStyle='#ffdfae';c.textAlign='center';c.font='500 65px Arial'
 c.fillText('O  B  S  I  D  I  A  N',512,72)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const sign=new T.Mesh(new T.PlaneGeometry(15,1.4),new T.MeshBasicMaterial({map}))
 sign.position.set(0,4.69,5.02)
 porch.add(sign)
}
export const plots=[[3,-10],[-33,12],[2,24],[37,-3]]
export function village(env={time:{value:0},rain:{value:0}},omitTower=false){
 const r=new T.Group(),batch=kit(r),{box,cyl,ball,finish}=batch,sites=[]
 const wood='#a46a42',trim='#e7d8bd',dark='#303434',grass='#a7af7e'
 box('#918270',0,-2.52,0,108,3.32,76)
 box('#6e6154',0,-3.84,0,108.06,.21,76.06)
 const land=[[-54,-38],[54,-38],[54,38],[-16,38],[-16,25],[-48,25],[-48,-3],[-54,-3]]
 slab(r,land,-.86,.78,'#dfd0b1');slab(r,land,-.08,.08,grass).name='meadow'
 const garden=landscape(r,env,batch)
 const pave='#ddd0b6'
 r.userData.lamps=[]
 for(let x=-44;x<50;x+=7)for(let z of [6,12]){
 if(Math.abs(x+19)<4||Math.abs(x-22)<4||x< -22||z===6&&x>24)continue
 r.userData.lamps.push(x,3,z)
 cyl(dark,x,1.5,z,.1,3,.1);cyl('!#ffedb2',x,3,z,.28,.45,.28)
 cyl(dark,x,3.25,z,.39,.066,.39);cyl(dark,x,2.77,z,.32,.068,.32)
 cyl('#56534c',x,.36,z,.21,.76,.21)
 }
 plots.forEach(([x,z],i)=>{
 if(!i&&omitTower){box('#d8cbb1',x,.13,z,35.9,.27,28);return}
 const site=i?new T.Group():tower(true);sites.push(site);r.add(site);site.userData.site=i
 site.position.set(x,i?.26:.27,z)
 if(!i){
 entrance(site)
 site.scale.setScalar(.51);box('#d8cbb1',x,.13,z,35.9,.27,28);return}
 box(pave,x,.11,z,23,.22,17)
 const a=kit(site),wall=i===1?'#805237':i===2?'#be764e':'#f1e1ca'
 for(let j=0;j<2;j++){
 const X=j?4:-4,Z=j?1:-2,H=j?4:6.4
 a.box(wall,X,H/2,Z,8,H,9)
 a.box(i===2?'#984932':dark,X,H+.28,Z,9.3,.56,10.5)
 a.box(trim,X,H-.08,Z,9.1,.18,10.4)
 for(let k=-3;k<=3;k+=1.5){
 a.box(k<0?'!#ffd797':'#47585a',X+k,1.75,Z+4.55,1.35,3.35,.2)
 a.box(dark,X+k-.72,1.75,Z+4.7,.13,3.5,.23)
 if(!j)a.box('#405157',X+k,4.95,Z+4.56,1.26,1.85,.2)
 a.box('#455354',X+4.05,1.75,Z+k,.2,3.25,1.33)
 }
 a.box(trim,X,3.68,Z+5,9,.22,2.4)
 for(let k=0;k<14;k++)a.box(wood,X-4+k*.62,3.9,Z+5.4,.14,.23,3)
 }
 a.box('#875c43',-6,5,-4,1.3,6,1.3)
 if(i===3){a.box('#f8eaca',0,.12,7,17,.32,3.8);a.box('#4e9991',0,.29,7,16,.09,3)}
 if(i===1)for(let j=0;j<18;j++)a.box(wood,-8+j*.9,.2,5,.88,.25,3)
 terrace(a,i)
 a.finish()
 })
 garden.finish();finish();return {root:r,sites}
}
// Reuse the primary context across changes of scale. Side-by-side previews
// acquire private contexts and release them when the comparison closes.
let spare
export function setup(slot){
 const renderer=spare||new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 spare=null
 const canvas=renderer.domElement
 slot.appendChild(canvas)
 renderer.setClearColor(0,0)
 renderer.shadowMap.autoUpdate=true
 function release(){
 canvas.remove()
 renderer.renderLists.dispose()
 if(!spare&&!renderer.getContext().isContextLost())spare=renderer
 else {renderer.dispose();renderer.forceContextLoss()}
 }
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),sky=new T.HemisphereLight('#fff7e6','#e4d6ce',1.68),sun=new T.DirectionalLight('#fff0d4',2.24)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.035;sun.shadow.bias=-.00015
 scene.add(sky,sun,sun.target)
 function light(w,c=new V()){
 Object.assign(sun.shadow.camera,{left:-w,right:w,top:w,bottom:-w,far:w*5,near:.1});sun.shadow.camera.updateProjectionMatrix()
 sun.position.set(-w,1.8*w,w).add(c);sun.target.position.copy(c)
 }
 light(72)
 const cam=new T.OrthographicCamera(-1,1,1,-1,.1,1200)
 function frame(span,ang,tilt,at=new V(),off=0,options){
 const W=canvas.clientWidth,H=canvas.clientHeight,h=span*H/W
 const dpr=options?.ratio??Math.min(window.devicePixelRatio,1.7);if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);if(canvas.width!==Math.floor(W*dpr)||canvas.height!==Math.floor(H*dpr))renderer.setSize(W,H,false)
 Object.assign(cam,{left:-span*(.5+off),right:span*(.5-off),top:h/2,bottom:-h/2})
 cam.position.set(Math.sin(ang)*Math.cos(tilt),Math.sin(tilt),Math.cos(ang)*Math.cos(tilt)).multiplyScalar(260).add(at)
 cam.lookAt(at);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 options?.beforeRender?.()
 renderer.render(scene,cam)
 }
 return {renderer,release,scene,cam,frame,sun,sky,light}
}