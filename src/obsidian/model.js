import {binding,curtain,opal} from './salon'
import {forms} from './furnishings'
import {printStock} from './editions'
import {cup} from './cafeDetails'
import {conferenceShape,isVessel} from './conference'
import {chairBatch} from './models'
import {workstationScreen,glassware} from './instruments'
import {leafBlade,splitLeaf} from './leafBlade'
import {ramp,beds,lounges,plantRoom,stairVoids} from './access'
import {apron,origin,site as towerSite,datum,scale as villageScale,villagePosition} from './site'
import {portico} from './portico'
import {footprint,outline,rise} from './plans'
export {footprint}
import {landscape,terrace} from './scenery'
import {residence} from './residence'
import * as T from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export const V=T.Vector3, PI=Math.PI
// Instance finish attributes belong to the batch. Reuse only the immutable
// vertex/index arrays of identical mouldings and primitives in Walk.
const moulds=new Map()
function mould(name,build){
 let shape=moulds.get(name)
 if(!shape){shape=build();moulds.set(name,shape)}
 const g=new T.BufferGeometry()
 g.type=shape.type
 g.setIndex(shape.index)
 for(const [key,a] of Object.entries(shape.attributes))g.setAttribute(key,a)
 return g
}
export function kit(root,walk=false){
 const chairs=chairBatch(root)
 const bins=new Map(),tmp=new T.Object3D()
 let seed=217, rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const primitive=(kind,build)=>walk?mould(kind,build):build()
 const geo={
   b:primitive('b',()=>new T.BoxGeometry()),
   c:primitive('c',()=>new T.CylinderGeometry(.5,.5,1,walk?12:20)),
   s:primitive('s',()=>new T.IcosahedronGeometry(.5,1)),
   p:primitive('p',()=>new T.ConeGeometry(.5,1,10))
 }
 function put(k,color,x,y,z,w,h,d,a=0,tilt=0,roll=0,tag=null,finishID=color.finishID??0){
  const plate=color.plate
  color=color.tint??color
  // Use rolled edges on substantial joinery, with square joints retained
  // on walls, boards and tightly abutting architectural parts.
  if(k==='b'&&tag&&Math.min(w,h,d)>.068&&Math.max(w,h,d)>.38&&color[0]!=='!')k='r'
  let key=k+(color[0]==='!'?'!':'')
  if(!bins.has(key))bins.set(key,[])
  tmp.position.set(x,y,z);tmp.rotation.set(tilt,a,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  bins.get(key).push([tmp.matrix.clone(),new T.Color(color.replace('!','')),tag,finishID,plate])
 }
 const box=(...v)=>put('b',...v), ball=(...v)=>put('s',...v)
 // A round column defaults to equal diameters. Vector3.set with an
 // omitted Z would otherwise keep the previous instance's depth.
 const cyl=(color,x,y,z,w,h,d=w,...args)=>put('c',color,x,y,z,w,h,d,...args)
 function finish(){
 for(let [key,items] of bins){
 const kind=key[0]
 // Each room keeps its own instance data, but repeated desktops, chairs,
 // folded leaves and fittings share immutable vertex and index buffers.
 if(!geo[kind]&&kind>='A'&&kind<='Z')geo[kind]=primitive(kind,()=>conferenceShape(kind))
 if(key[0]==='h')geo.h=geo[key]
 // Bound projected triangle spans when the eye passes over an edge
 // of a wide floor panel. Keep one continuous set of metric UVs.
 if(kind==='v')geo.v??=primitive(kind,()=>new T.BoxGeometry(1,1,1,4,1,4))
 if(kind==='y')geo.y??=primitive('y',binding)
 if(kind==='x')geo.x??=primitive('x',curtain)
 if(kind==='z')geo.z??=primitive('z',opal)
 if(forms[kind])geo[kind]??=primitive(kind,forms[kind])
 if(kind==='e')geo.e??=primitive(kind,cup)
 if(kind==='j')geo.j??=primitive(kind,splitLeaf)
 if(kind==='l')geo.l??=primitive(kind,leafBlade)
 if(kind==='a')geo.a=primitive('a',()=>new T.PlaneGeometry())
 if(kind==='m')geo.m??=primitive(kind,()=>new T.PlaneGeometry())
 if(kind==='g')geo.g??=primitive(kind,()=>new T.CylinderGeometry(.5,.46,1,20,1,true))
 if(kind==='t')geo.t??=primitive(kind,()=>new T.TorusGeometry(.44,.06,6,walk?16:24))
 if(kind==='f')geo.f??=primitive(kind,()=>new T.CylinderGeometry(.32,.5,1,walk?16:24))
 if(key[0]==='r')geo.r??=walk?mould('r',()=>mergeVertices(new RoundedBoxGeometry(1,1,1,1,.103))):mergeVertices(new RoundedBoxGeometry(1,1,1,2,.103))
 if(key[0]==='u'&&!geo.u){
   const lumbar=()=>{
     // Bow the upholstered chair shell around the lumbar area.
     const shell=mergeVertices(new RoundedBoxGeometry(1,1,1,2,.157))
     const pos=shell.attributes.position
     for(let j=0;j<pos.count;j++){
       const x=pos.getX(j),y=pos.getY(j)
       pos.setZ(j,pos.getZ(j)+x*x*2.7+.29*Math.cos((y+.09)*5.))
     }
     shell.computeVertexNormals()
     return shell
   }
   geo.u=walk?mould('u',lumbar):lumbar()
 }
 if(kind==='q')geo.q=primitive('b',()=>new T.BoxGeometry())
 const glow=key.endsWith('!')||kind==='q'
 const mat=key[0]==='m'?workstationScreen(Number(key[1])):
   key[0]==='g'||isVessel(kind)?glassware():
   glow?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.74})
 if(kind==='Z'||kind==='i'||kind==='y')mat.userData.textile=kind
 if(kind==='i'||kind==='o'||kind==='x'){
   mat.vertexColors=true
   mat.side=T.DoubleSide
 }
 if(kind==='Y'){Object.assign(mat,{transparent:true,opacity:.32,depthWrite:false});mat.userData.windscreen=true}
 if(key[0]==='h')geo.h=geo[key]
 if(kind==='l'||kind==='j')mat.side=T.DoubleSide
 if(key==='s!')geo.s=primitive('s!',()=>new T.SphereGeometry(.5,walk?28:40,walk?16:22))
 const mesh=new T.InstancedMesh(geo[key[0]],mat,items.length)
 if(kind==='z')mesh.userData.opal=true
 if(kind==='x')mat.defines={...mat.defines,WINDOW_LINEN:1}
 if(kind==='Z'||kind==='A')mat.vertexColors=true
 if(kind==='E'||kind==='N')mat.defines={...mat.defines,WRAPPED_SEAT:1}
 if(kind==='a'){
   mat.map=printStock()||null
   mesh.geometry.setAttribute('editionCell',new T.InstancedBufferAttribute(Uint8Array.from(items,x=>x[4]),1))
 }
 if(kind==='o')mesh.userData.diffusers=true
 if(kind==='q')mesh.userData.grid=true
 if(kind==='J'||kind==='O'||kind==='L')mesh.userData.bistro=kind
 mesh.userData.ids=items.map(x=>x[2])
 mesh.userData.finishes=Uint8Array.from(items,x=>mat.userData.finishID??x[3])
 items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 mesh.castShadow=!glow;mesh.receiveShadow=!glow;root.add(mesh)
 }
 chairs.finish()
 bins.clear()
 }
 function relief(key,shapes,color,x,y,z){
   const g=new T.ExtrudeGeometry(shapes,{depth:.013,bevelEnabled:false})
   g.rotateY(Math.PI/2)
   g.name=key
   geo[key]=g
   put(key,color,x,y,z,1,1,1)
 }
 return {put,box,panel:walk?(...v)=>put('v',...v):box,grid:(...v)=>put('q',...v),ball,cyl,finish,rnd,relief,chair:chairs.chair}
}
// The two stair openings have aligned corners. A triangulator can bridge
// them with one long edge on one side and three edges on the other. Those
// round differently on screen. Split only horizontal cap edges at existing
// corners, keeping winding, UVs, hard side normals and the exact opening.
export function joinSlabEdges(g){
 const p=g.attributes.position
 const indices=g.index?.array
 const count=indices?.length??p.count
 const caps=g.groups[0]
 const end=caps?.count??count
 const out=[]
 function face(a,b,c){
   for(let j=0;j<3;j++){
     if(p.getY(a)===p.getY(b)){
       const x=p.getX(a),u=p.getX(b)
       for(let i=0;i<end;i++){
         const k=indices?indices[i]:i
         if((p.getX(k)-x)*(p.getX(k)-u)>=0||p.getY(k)!==p.getY(a)||p.getZ(k)!==p.getZ(a))continue
         face(a,k,c)
         face(k,b,c)
         return
       }
     }
     const next=a
     a=b;b=c;c=next
   }
   out.push(a,b,c)
 }
 for(let i=0;i<end;i+=3){
   if(indices)face(indices[i],indices[i+1],indices[i+2])
   else face(i,i+1,i+2)
 }
 if(out.length!==end){
   if(caps){
     for(const side of g.groups.slice(1))side.start+=out.length-end
     caps.count=out.length
   }
   for(let i=end;i<count;i++)out.push(indices?indices[i]:i)
   g.setIndex(out)
 }
 return g
}

export function slab(root,pts,y,height,color,holes=[]){
 const finishID=color.finishID??0
 color=color.tint??color
 const s=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)))
 s.holes.push(...holes)
 const g=new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:false})
 if(holes.length>1)joinSlabEdges(g)
 g.rotateX(-PI/2);const m=new T.Mesh(g,new T.MeshStandardMaterial({color}))
 m.material.userData.finishID=finishID
 m.position.y=y;m.castShadow=m.receiveShadow=true;root.add(m);return m
}

export function envelope(i,focus=false,model=false,garden){
 const r=new T.Group(),{box,rnd,finish}=kit(r)
 const pts=model?footprint:outline(i)
 const stripe=focus?'#ff741b':i===0?'#b8aa96':'#ddd6c9'
 slab(r,pts,0,.42,stripe)
 slab(r,pts,.42,3.15,i===0?'#887a68':'#3e4a4b')
 const cap=(i===6||!model)&&slab(r,pts,3.57,.14,'#efe7d9')
 for(let j=0;j<4;j++){
 const [x,z]=pts[j],[u,v]=pts[(j+1)%4],len=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x),count=Math.round(len/2.5), w=len/count
 for(let k=0;k<count;k++){
 const t=(k+.5)/count,X=x+(u-x)*t,Z=z+(v-z)*t
 const panel=(c,y,h,d,b=0,W=w)=>box(c,X-Math.sin(a)*d/2+Math.cos(a)*b,y,Z-Math.cos(a)*d/2-Math.sin(a)*b,W,h,d,a)
 panel(i===0?'#8f8577':(rnd()+i*.347)%1<(model?.24:.067)?(model?'!#ffce87':'!#e1bc89'):['#34434a','#607376','#566466','#384649','#738587'][k%5],2,2.7,.14)
 panel('#282923',2,3.15,.84,w/2,.16)
 panel('#967354',2,3.12,.86,w/2,.065)
 panel('#282e30',2.92,.1,.26)
 panel(focus?'!#ff6807':'#292c2c',.45,.42,.89)
 if(i>0)panel('#343839',1.14,.13,.29)
 }
 }
 if(i===6){
 // Use the same layout for the survey model and water reflections.
 for(const x of [9.7,39.4]){
   box('#a97b54',x,5.32,13.13,5.02,3.22,10.18)
   box('#353a37',x,6.97,13.2,5.4,.15,10.91)
 }
 for(const i of [0,2]){
   const [x,z]=lounges[i]
   for(const a of [-1,1])for(const s of [-1,1])box('#343937',x+a*3.8,5.19,z+s*2.6,.15,2.96,.15)
   for(let j=-9;j<=9;j++)box('#a6744b',x+j*.41,6.86,z,.23,.22,5.82)
 }
 if(garden)garden(r,cap)
 else beds.forEach(([x,z,w,d],i)=>{
   box('#ac9c87',x,4.04,z,w,.66,d)
   box('#717a48',x,4.55,z,w-.19,.43,d-.19)
   const u=x+w*(i%2?.23:-.23)
   box('#725038',u,5.18,z,.14,1.66,.14)
   box('#4f653d',u,6.15,z,2.1,.84,1.6)
 })
 }
 finish();r.userData.level=i;return r
}
export function tower(inVillage=false,garden){
 const base=new T.Group()
 for(let i=inVillage?1:0;i<7;i++){
   const f=envelope(i,false,!inVillage,garden)
   f.position.set(-origin[0],inVillage?rise[i]:(i-1)*3.71,-origin[1])
   if(inVillage&&i<6)f.scale.y=(rise[i+1]-rise[i])/3.71
   base.add(f)
 }
 const footprint=inVillage?outline(6):outline(3)
 const roof=kit(base.children.at(-1))
 for(let i=0;i<footprint.length;i++){
  const [x,z]=footprint[i],[u,v]=footprint[(i+1)%footprint.length]
  roof.box('#746e63',(x+u)/2,4.17,(z+v)/2,Math.hypot(u-x,v-z),.94,.37,Math.atan2(z-v,u-x))
 }
 if(!garden)for(let x=2;x<(inVillage?64:68);x+=2){
  const depth=inVillage?(x>42?(64-x)*27/22:47-x*20/42):46-x*33/69
  roof.box('#a69c89',x,3.722,depth/2,.055,.028,depth)
 }
 const [X,Z,W,D]=plantRoom
 roof.box('#5e6057',X,4.85,Z,W,2.28,D)
 for(const x of [X-3.55,X,X+3.55]){
   roof.cyl('#313537',x,6.05,Z,2.35,.17,2.35)
   for(let j=-5;j<=5;j++)roof.box('#908b7e',x+j*.19,6.15,Z,.055,.04,2.29)
 }
 roof.finish()
 if(inVillage){
   // Survey and reflection geometry shares the street cut and ramp grade.
   const k=kit(base),{head,foot,z,half,drop,wall}=ramp
   const x=(head+foot)*.5-origin[0],Z=z-origin[1],run=head-foot
   k.box('#84817a',x,-drop*.5-.08,Z,Math.hypot(run,drop),.16,half*2,0,0,Math.atan2(drop,run))
   k.box('#353737',foot-origin[0],-drop*.5,Z,.18,drop,half*2)
   for(const side of [-1,1]){
     const v=Z+side*(half+wall*.5)
     k.box('#968d80',x,.09-drop*.5,v,run,drop+.18,wall)
     k.box('#363b39',x,.89,v,run,.09,.08)
     for(let j=0;j<=12;j++)k.box('#363b39',x+run*(j/12-.5),.52,v,.054,.74,.054)
     k.box('#343b3c',head-origin[0],1.22,v,.2,2.44,.2)
     k.box('!#ffdf97',head-origin[0]+.16,2.35,v-side*.24,.03,.35,.28)
   }
   k.box('#353937',head-origin[0],2.375,Z,.29,.72,2*half+.45)
   k.finish()
 }
 return base
}
export const plots=[towerSite,[-33,12],[2,24],[37,-3]]
export function village(env={time:{value:0},rain:{value:0}},omitTower=false){
 const r=new T.Group(),batch=kit(r),{box,cyl,ball,finish}=batch,sites=[]
 const wood='#a46a42',trim='#e7d8bd',dark='#303434',grass='#a7af7e'
 // Opaque foundation courses are behind the entire island. Draw them
 // after the roads and turf, so covered fragments fail early depth.
 const base=new T.Group(),foundation=kit(base)
 // Clear the earth below the driveway too. A cut only in the paving
 // leaves the meadow, soil and foundation across the descending route.
 // Terminate paving inside the walls, never flush with their inner
 // faces. The street and ramp use different world scales and depth passes.
 const cut=ramp.half+ramp.wall*.5
 const [a,c]=villagePosition(ramp.lintel+.055,ramp.z-cut)
 const [b,d]=villagePosition(ramp.head,ramp.z+cut)
 function around(put,x0,x1,z0,z1,[left,right,back,front]=[a,b,c,d]){
   const part=(x,u,z,v)=>put((x+u)/2,(z+v)/2,u-x,v-z)
   part(x0,x1,z0,back);part(x0,x1,front,z1)
   part(x0,left,back,front);part(right,x1,back,front)
 }
 const holes=[]
 {
   // Extend the excavation under the entire hardstand so that a ray
   // from inside parking never crosses a solid terrain side face.
   const pit=[apron.west+.08,apron.east-.08,-23.9,3.9]
   const [l,h,u,v]=pit
   holes.push(new T.Path([new T.Vector2(l,-u),new T.Vector2(h,-u),new T.Vector2(h,-v),new T.Vector2(l,-v)]))
   around((x,z,w,h)=>foundation.box('#918270',x,-2.52,z,w,3.32,h),-54,54,-38,38,pit)
 }
 foundation.box('#6e6154',0,-3.84,0,108.06,.21,76.06)
 foundation.finish()
 for(const m of base.children){m.renderOrder=6;m.userData.skipMirror=true}
 r.add(base)
 const land=[[-54,-38],[54,-38],[54,38],[-16,38],[-16,25],[-48,25],[-48,-3],[-54,-3]]
 slab(r,land,-.86,.78,'#dfd0b1',holes).renderOrder=5;slab(r,land,-.08,.08,grass,holes).name='meadow'
 const garden=landscape(r,env,batch)
 const pave='#ddd0b6'
 r.userData.lamps=[]
 for(let x=-44;x<50;x+=7)for(let z of [6,12]){
 if(Math.abs(x+19)<4||Math.abs(x-22)<4||x< -22||z===6&&x>24)continue
 r.userData.lamps.push(x,3,z)
 cyl(dark,x,1.41,z,.094,2.82,.094)
 cyl('#a17845',x,2.68,z,.131,.17,.131)
 cyl('!#ffedb2',x,3,z,.274,.45,.274)
 for(let i=0;i<4;i++){
   const a=i*PI/2
   cyl(dark,x+.15*Math.sin(a),3,z+.15*Math.cos(a),.024,.46,.024)
 }
 batch.put('f',dark,x,3.324,z,.41,.098,.41)
 cyl('#a17845',x,3.275,z,.4,.016,.4)
 ball('#9f7640',x,3.396,z,.087,.089,.087)
 cyl(dark,x,3.25,z,.39,.066,.39);cyl(dark,x,2.77,z,.32,.068,.32)
 cyl('#56534c',x,.36,z,.21,.76,.21)
 }
 plots.forEach(([x,z],i)=>{
 if(!i){
   const h=datum-.001*villageScale
   const pave=(u,v,w,d)=>box('#d8cbb1',u,h-.046,v,w,.092,d)
   // Street depth is composited with Walk. Leave both stairwells open
   // even when a window or the lobby door brings the plaza into view.
   let start=apron.west
   if(omitTower)for(const [x0,x1,z0,z1] of stairVoids){
     const [left,back]=villagePosition(x0,z0)
     const [right,front]=villagePosition(x1,z1)
     const end=right+.05
     around(pave,start,end,z-14,z+14,[left,right,back,front])
     start=end
   }
   around(pave,start,apron.east,z-14,z+14)
   if(omitTower)return
 }
 const site=i?new T.Group():tower(true,env.surveyRoof);sites.push(site);r.add(site);site.userData.site=i
 site.position.set(x,i?.26:datum,z)
 if(!i){
 portico(site,kit,8,4.6)
 site.scale.setScalar(villageScale);return}
 box(pave,x,.11,z,23,.22,17)
 const a=kit(site),wall=i===1?'#805237':i===2?'#be764e':'#f1e1ca'
 residence(a,site,i,wall,trim,dark)
 a.box('#875c43',-6,5,-4,1.3,6,1.3)
 if(i===3){
   a.box('#d9c9ae',0,.12,7,17,.32,3.8)
   for(const s of [-1,1]){
     // Limestone coping, inset drain slot and patinated bronze trim.
     for(let j=0;j<20;j++)a.box(j%3?'#ddceb5':'#e4d3bb',(j-9.5)*.8,.375,7+s*1.69,.795,.19,.42)
     for(let j=0;j<5;j++)a.box('#d9cab0',s*8.25,.375,7+(j-2)*.76,.50,.19,.755)
     a.box('#7e684e',s*8.005,.377,7,.05,.194,2.96)
     // A continuous liner seals the mortar joints. Its top is at .727.
     a.box('#978e7a',0,.374,7+s*1.498,15.96,.186,.036)
     a.box('#645748',0,.375,7+s*1.755,15.994,.192,.026)
   }
 }
 if(i===1)for(let j=0;j<18;j++)a.box(wood,-8+j*.9,-.092,5,.88,.128,3)
 terrace(a,i)
 a.finish()
 })
 garden.finish();finish();return {root:r,sites}
}
// Reuse the primary context across changes of scale. Side-by-side previews
// acquire private contexts and release them when the comparison closes.
// Editor export needs a retained drawing buffer. Walk always redraws
// synchronously and can return each completed buffer to the compositor.
const spares=[null,null]
export function setup(slot,walk=false,aerial=false){
 const index=Number(walk)
 let renderer=spares[index]
 if(!renderer){
   if(walk){
     // Three requests an alpha channel on contexts it creates, even for
     // alpha:false. Walk covers the viewport with opaque surfaces and sky.
     // Request the actual drawing buffer and verify it before using it.
     const canvas=document.createElement('canvas')
     const context=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false})
     if(context)renderer=new T.WebGLRenderer({canvas,context})
   }
   renderer??=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:!walk})
 }
 spares[index]=null
 const canvas=renderer.domElement
 slot.appendChild(canvas)
 renderer.setClearColor(0,0)
 renderer.toneMapping=T.NoToneMapping;renderer.toneMappingExposure=1
 renderer.shadowMap.autoUpdate=true
 function release(){
 canvas.remove()
 renderer.renderLists.dispose()
 if(!spares[index]&&!renderer.getContext().isContextLost())spares[index]=renderer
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
 const cam=aerial?new T.PerspectiveCamera(26,1,1,580):new T.OrthographicCamera(-1,1,1,-1,.1,1200)
 function frame(span,ang,tilt,at=new V(),off=0,options){
 const W=canvas.clientWidth,H=canvas.clientHeight,h=span*H/W
 const dpr=options?.ratio??Math.min(window.devicePixelRatio,1.7);if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);if(canvas.width!==Math.floor(W*dpr)||canvas.height!==Math.floor(H*dpr))renderer.setSize(W,H,false)
 // The map uses a long lens. Keep the centre span and the actual
 // picking camera in lockstep as the viewport changes.
 if(aerial){
   cam.aspect=W/H
   cam.fov=T.MathUtils.radToDeg(2*Math.atan(h/520))
 }else Object.assign(cam,{left:-span*(.5+off),right:span*(.5-off),top:h/2,bottom:-h/2})
 cam.position.set(Math.sin(ang)*Math.cos(tilt),Math.sin(tilt),Math.cos(ang)*Math.cos(tilt)).multiplyScalar(260).add(at)
 cam.lookAt(at);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 options?.beforeRender?.()
 renderer.render(scene,cam)
 }
 return {renderer,release,scene,cam,frame,sun,sky,light}
}