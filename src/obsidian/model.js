import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export const V=T.Vector3, PI=Math.PI
export function kit(root){
 const bins=new Map(),tmp=new T.Object3D()
 let seed=217, rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const geo={b:new T.BoxGeometry(),c:new T.CylinderGeometry(.5,.5,1,16),s:new T.IcosahedronGeometry(.5,1),p:new T.ConeGeometry(.5,1,10)}
 function put(k,color,x,y,z,w,h,d,a=0,tilt=0,roll=0,tag=null){
  let key=k+(color[0]==='!'?'!':'')
  if(!bins.has(key))bins.set(key,[])
  tmp.position.set(x,y,z);tmp.rotation.set(tilt,a,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  bins.get(key).push([tmp.matrix.clone(),new T.Color(color.replace('!','')),tag])
 }
 const box=(...v)=>put('b',...v), ball=(...v)=>put('s',...v), cyl=(...v)=>put('c',...v)
 function finish(){
 for(let [key,items] of bins){
 if(key[0]==='r')geo.r??=new RoundedBoxGeometry(1,1,1,2,.14)
 const glow=key.endsWith('!'),mat=glow?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.74})
 if(key==='s!')geo.s=new T.SphereGeometry(.5,32,16);const mesh=new T.InstancedMesh(geo[key[0]],mat,items.length)
 mesh.userData.ids=items.map(x=>x[2])
 items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 mesh.castShadow=!glow;mesh.receiveShadow=!glow;root.add(mesh)
 }
 bins.clear()
 }
 return {put,box,ball,cyl,finish,rnd}
}
export function slab(root,pts,y,height,color){
 const s=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)))
 const g=new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:false})
 g.rotateX(-PI/2);const m=new T.Mesh(g,new T.MeshStandardMaterial({color}))
 m.position.y=y;m.castShadow=m.receiveShadow=true;root.add(m);return m
}
export const footprint=[ [0,0],[69,0],[69,14.5],[0,47] ]
export function envelope(i,focus=false,model=false){
 const r=new T.Group(),{box,rnd,finish}=kit(r)
 const pts=!model&&(i===1||i===2)?[[0,0],[42,0],[42,27.2],[0,47]]:i===6?[[0,0],[64,0],[42,27],[0,47]]:footprint
 const stripe=focus?'#ff741b':i===0?'#b8aa96':'#ddd6c9'
 slab(r,pts,0,.42,stripe)
 slab(r,pts,.42,3.15,i===0?'#887a68':'#3e4a4b')
 if(i===6||!model)slab(r,pts,3.57,.14,'#efe7d9')
 for(let j=0;j<4;j++){
 const [x,z]=pts[j],[u,v]=pts[(j+1)%4],len=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x),count=Math.round(len/2.5), w=len/count
 for(let k=0;k<count;k++){
 const t=(k+.5)/count,X=x+(u-x)*t,Z=z+(v-z)*t
 const panel=(c,y,h,d,b=0,W=w)=>box(c,X-Math.sin(a)*d/2+Math.cos(a)*b,y,Z-Math.cos(a)*d/2-Math.sin(a)*b,W,h,d,a)
 panel(i===0?'#8f8577':rnd()<.29?'!#ffce87':['#34434a','#607376','#566466','#384649','#738587'][k%5],2,2.7,.14)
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
export function tower(){
 const base=new T.Group()
 for(let i=0;i<7;i++){const f=envelope(i,false,true);f.position.set(-34,(i-1)*3.71,-18);base.add(f)}
 return base
}
export const plots=[[3,-10],[-33,12],[2,24],[37,2]]
export function village(){
 const r=new T.Group(),{box,cyl,ball,rnd,finish,put}=kit(r),sites=[]
 const wood='#a46a42',trim='#e7d8bd',dark='#303434',grass='#a7af7e'
 box('#b1a893',0,-2.5,0,108,3.3,76);box('#718e8c',0,-1.02,0,108,.5,76)
 const land=[[-54,-38],[54,-38],[54,38],[-16,38],[-16,25],[-48,25],[-48,-3],[-54,-3]]
 slab(r,land,-.86,.78,'#dfd0b1');slab(r,land,-.08,.08,grass)
 for(let k=0;k<110;k++){
 const x=-53+rnd()*36,z=-2+39*rnd()
 if(z>25||x<-48)box('#98b1a7',x,-.75,z,1+rnd()*1.7,.015,.07)
 }
 const pave='#e3d6ba'
 box(pave,0,.04,9,108,.1,4)
 box(pave,-19,.05,0,3,.12,76);box(pave,22,.05,0,3,.12,76)
 box(pave,0,.04,-28,108,.1,3)
 for(let i=-50;i<53;i+=3)box('#f8ebd1',i,.11,9,1.3,.03,.13)
 for(let i=0;i<18;i++)box(wood,-36+i*.4,-.17,27,.37,.22,10)
 for(let i=0;i<6;i++)cyl(dark,-36+(i%2)*7,-.14,23+Math.floor(i/2)*4,.24,1.6,.24)
 function tree(x,z,h){
 const color=['#536137','#6b7544','#637651','#354d36','#87905a','#c37c39'][Math.floor(rnd()*6)]
 cyl(wood,x,h*.26,z,.22,h*.52,.22)
 if(rnd()<.48){for(let j=0;j<3;j++)put('p',color,x,h*(.45+.19*j),z,h*(.52-.1*j),h*.65,h*(.52-.1*j))}
 else for(let j=0;j<6;j++)ball(color,x+Math.cos(j*2.4)*h*.16,h*(.62+rnd()*.23),z+Math.sin(j*2.4)*h*.16,h*.45,h*.55,h*.46)
 }
 for(let j=0;j<340;j++){
 let x=rnd()*104-52,z=rnd()*73-36.5
 if(Math.abs(x+19)<2.6||Math.abs(x-22)<2.6||Math.abs(z-9)<3.1||Math.abs(z+28)<2.4||z>24&&x< -15||z>-4&&x< -47)continue
 if((z<-30||x>48||x< -40||z>34||x< -22&&z< -2||x>26&&z< -10||x>25&&z>13||Math.abs(x+14)<2||Math.abs(x-18)<2))tree(x,z,3+rnd()*5)
 }
 for(let x=-44;x<50;x+=7)for(let z of [6,12]){
 if(Math.abs(x+19)<4||Math.abs(x-22)<4||z===12&&x< -22)continue
 cyl(dark,x,1.5,z,.1,3,.1);ball('!#ffedb2',x,3,z,.43,.65,.43)
 }
 plots.forEach(([x,z],i)=>{
 const site=i?new T.Group():tower();sites.push(site);r.add(site);site.userData.site=i
 site.position.set(x,.26,z)
 if(!i){site.scale.setScalar(.51);box('#d8cbb1',x,.13,z,35.9,.27,28);return}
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
 for(let k=-7;k<=7;k+=3)tree(x+k,z-7,5+rnd()*4)
 a.finish()
 })
 finish();return {root:r,sites}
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
 function frame(span,ang,tilt,at=new V(),off=0){
 const W=canvas.clientWidth,H=canvas.clientHeight,h=span*H/W
 const dpr=Math.min(window.devicePixelRatio,1.7);if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);if(canvas.width!==Math.floor(W*dpr)||canvas.height!==Math.floor(H*dpr))renderer.setSize(W,H,false)
 Object.assign(cam,{left:-span*(.5+off),right:span*(.5-off),top:h/2,bottom:-h/2})
 cam.position.set(Math.sin(ang)*Math.cos(tilt),Math.sin(tilt),Math.cos(ang)*Math.cos(tilt)).multiplyScalar(260).add(at)
 cam.lookAt(at);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 renderer.render(scene,cam)
 }
 return {renderer,release,scene,cam,frame,sun,sky,light}
}