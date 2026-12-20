import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {vertex,fragment} from './shader'
const vector=(c)=>new T.Vector3(...(typeof c==='string'?new T.Color(c).convertLinearToSRGB().toArray():c))
export function factory(scene,refresh){
 const cache={},textures={},shared={}
 const array=(count,C)=>Array.from({length:count},()=>new C())
 for(const k of ['lp','ld','lc'])shared[k]={value:array(16,T.Vector4)}
 for(const k of ['center','radius'])shared[k]={value:array(12,T.Vector3)}
 shared.ambient={value:new T.Vector3()};shared.sky={value:new T.Vector3()}
 shared.weather={value:new T.Vector4()};shared.room={value:0}
 shared.count={value:0};shared.blocks={value:0}
 shared.caster={value:array(3,T.Matrix4)}
 for(let i=0;i<3;i++)shared['depth'+i]={value:null}
 const loader=new T.TextureLoader()
 function mat(tint,tex='',u=1,v=1,metal=0,kind=tex?1:0,glow=0){
 const key=[tint,tex,u,v,metal,kind,glow].join('-')
 if(cache[key])return cache[key]
 if(tex&&!textures[tex]){
 const tx=new T.DataTexture(new Uint8Array(tex==='lake'?[70,93,123,255]:[186,166,145,255]),1,1)
 tx.needsUpdate=true
 const actual=loader.load('/'+tex+'.webp',()=>{
 for(const item of Object.values(cache))if(item.uniforms.tex.value===tx)item.uniforms.tex.value=actual
 textures[tex]=actual;tx.dispose();refresh()
 })
 actual.wrapS=actual.wrapT=T.MirroredRepeatWrapping;actual.anisotropy=4
 tx.wrapS=tx.wrapT=T.MirroredRepeatWrapping;tx.anisotropy=4
 textures[tex]=tx
 }
 return cache[key]=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{...shared,
 finish:{value:({walnut:1,stone:2,wool:3,linen:4})[tex]||0},tint:{value:vector(tint)},tex:{value:textures[tex]||null},repeatUV:{value:new T.Vector2(u,v)},metal:{value:metal},kind:{value:kind},glow:{value:glow}}})
 }
 const metal=(c='#db9448')=>mat(c,'',1,1,.97)
 const group=(parent,x=0,y=0,z=0,angle=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.y=angle;return g}
 function mesh(parent,geometry,m,x,y,z){
 const o=new T.Mesh(geometry,typeof m==='string'?mat(m):m)
 parent.add(o);o.position.set(x,y,z);return o
 }
 function box(g,m,x,y,z,w,h,d,r=0){
 return mesh(g,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,x,y,z)
 }
 function ball(g,m,x,y,z,w,h,d=w){
 return mesh(g,new T.SphereGeometry(1,32,20).scale(w/2,h/2,d/2),m,x,y,z)
 }
 function cylinder(g,m,x,y,z,rt,h,rb=rt,segments=40){
 return mesh(g,new T.CylinderGeometry(rt,rb,h,segments),m,x,y,z)
 }
 function rod(g,m,a,b,r){
 const v=new T.Vector3(...a),end=new T.Vector3(...b),c=v.clone().lerp(end,.5)
 const o=cylinder(g,m,c.x,c.y,c.z,r,v.distanceTo(end),r,10)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(v).normalize());return o
 }
 function profile(g,m,x,y,z,points){
 return mesh(g,new T.LatheGeometry(points.map(([a,b])=>new T.Vector2(a,b)),48),m,x,y,z)
 }
 function block(x,y,z,w,h,d){
 const i=shared.blocks.value++
 shared.center.value[i].set(x,y,z);shared.radius.value[i].set(w*.49,h*.49,d*.49)
 }
 function dispose(g){g.traverse(obj=>obj.geometry?.dispose());g.removeFromParent()}
 // Batch static geometry by fabric, wood and finish to avoid per-detail draw calls.
 function batch(root){
 const byMat=new Map()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
 if(!o.isMesh)return
 const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 g.applyMatrix4(o.matrixWorld)
 if(!byMat.has(o.material))byMat.set(o.material,[])
 byMat.get(o.material).push(g)
 })
 dispose(root)
 const out=group(scene)
 for(const [m,gs] of byMat){mesh(out,mergeGeometries(gs),m,0,0,0);gs.forEach(g=>g.dispose())}
 return out
 }
 function free(){Object.values(cache).forEach(m=>m.dispose());Object.values(textures).forEach(t=>t.dispose())}
 return {mat,metal,mesh,group,box,ball,cylinder,rod,profile,block,batch,dispose,shared,free}
}

export function buildRoom(F,room){
 const {mat,metal,mesh,group,box,ball,cylinder,rod,profile,block,batch,shared}=F
 shared.blocks.value=0;shared.room.value=room
 const root=new T.Group()
 let seed=547
 const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
 const dark='#271d19',wood=mat('#bca292','walnut',2,1),oak=mat('#ebd6bc','walnut'),stone=mat('#fffcf6','stone'),brass=metal(),black=metal('#413531')
 const fabric=(r,g,b,u=5,v=3)=>mat([r,g,b],'linen',u,v)
 const cream=fabric(1.59,1.51,1.4),tan=fabric(1.35,1.02,.72),choc=fabric(.89,.65,.42)
 const rug=mat(['#ffe4bf','#bb9e82','#edc7be'][room],'wool',12,10)
 const outer=mat('#9e9086','stone',2,1,0,1,.3)
 const plaster=mat([1.33,1.22,1.19],'linen',7,6)
 // Floor and open cutaway edges
 box(root,outer,0,-.106,0,5.08,.208,4.36,.008)
 for(let i=0;i<24;i++){
 let end=-2.17
 const plank=mat([[.85,.86,.93],[.9,.92,1],[.96,.97,1.05],[.79,.81,.88]][i%4],'walnut',.38,1.3, .23)
 while(end<2.165){
 const len=Math.min(2.17-end,end===-2.17?.55+random()*1.8:1.55+random())
 box(root,plank,-2.54+(i+.5)*5.08/24,.001,end+len/2,5.08/24-.002,.012,len-.002,.003)
 end+=len
 }
 }
 box(root,outer,2.485,1.42,0,.115,2.84,4.36)
 box(root,outer,0,1.42,-2.12,5.08,2.84,.12)
 box(root,plaster,2.405,1.412,0,.055,2.824,4.34)
 for(let i=0;i<13;i++)box(root,wood,2.37,1.407,-2.016+i*.209,.035,2.812,.207)
 box(root,plaster,1.98,1.41,-2.035,.85,2.82,.065)
 box(root,outer,-2.476,1.42,-2.025,.128,2.84,.31)
 box(root,outer,-.44,2.765,-1.99,4.12,.15,.25)
 const sky=mat('#ffffff','lake',1,1,0,2)
 mesh(root,new T.PlaneGeometry(4.09,2.69),sky,-.43,1.355,-2.019)
 for(let i=0;i<5;i++)box(root,dark,-2.4+i*.99,1.36,-1.996,.033,2.71,.045)
 box(root,dark,-.43,.04,-1.981,4,.075,.07)
 for(const [x,w] of [[-2.41,.4],[1.08,.53]]){
 const curtain=new T.PlaneGeometry(w,2.71,80,10)
 const coords=curtain.attributes.position
 for(let i=0;i<coords.count;i++){
 let t=coords.getX(i)
 coords.setZ(i,.051*Math.sin(t*75)+.009*Math.cos(t*42))
 coords.setX(i,t*(1-coords.getY(i)*.055))
 }
 curtain.computeVertexNormals()
 let m=fabric(1.65,1.59,1.55)
 m.side=T.DoubleSide
 mesh(root,curtain,m,x+w/2,1.38,-1.869)
 }
 // Floating artwork and credenza
 box(root,dark,2.308,1.772,-.67,.08,1.15,1.72,.008)
 const art=mesh(root,new T.PlaneGeometry(1.666,1.092),mat([1.16,1.22,1.25],room===1?'print':'art'),2.266,1.772,-.67)
 art.rotation.y=-Math.PI/2
 box(root,wood,2.138,.39,-.07,.464,.716,3.98,.014)
 block(2.14,.36,-.07,.454,.7,3.94)
 for(let i=0;i<6;i++){
 box(root,wood,1.9,.41,-1.735+i*.661,.03,.644,.652,.004)
 box(root,brass,1.876,.62,-1.735+i*.661,.022,.011,.13)
 }
 box(root,oak,2.125,.75,-.07,.496,.04,3.99,.005)
 for(let i=0;i<12;i++){
 let h=.17+random()*.155
 box(root,[cream,tan,choc,dark][i%4],2.055,.77+h/2,-1.69+i*.043,.18,h,.039,.002).rotation.x=i>=10?.17:0
 }
 const bowl=(g,x,y,z,m)=>profile(g,m,x,y,z,[[0,0],[.08,0],[.13,.038],[.169,.1],[.163,.105],[.095,.043],[.04,.032],[0,.032]])
 bowl(root,2.04,.77,-.49,stone)
 for(let i=0;i<3;i++)box(root,[tan,dark,cream][i],2.048,.788+.036*i,.96,.26,.034,.36).rotation.y=.06*i
 function vase(g,x,y,z,branches=true){
 const o=group(g,x,y,z)
 profile(o,stone,0,0,0,[[.068,0],[.096,.04],[.101,.15],[.085,.205],[.048,.238],[.044,.28],[.034,.28],[.034,.24]])
 if(!branches)return
 const green=['#a69648','#85833e','#ad9f4f','#666a37']
 for(let j=0;j<13;j++){
 const dir=j*2.39,h=.49+random()*.41,b=.16+random()*.22
 let last=[0,.246,0]
 for(let i=1;i<=6;i++){
 const a=i/6,r=a*b
 const pt=[r*Math.cos(dir),.246+a*(h-.246)+Math.sin(a*4)*.036,r*Math.sin(dir)]
 rod(o,'#64492d',last,pt,.003)
 if(i>1)for(let k=0;k<2;k++){
 const angle=dir+(k?1:-1)*1.12
 const leaf=mesh(o,new T.SphereGeometry(1,6,4).scale(.015,.048,.004),green[(i+j+k)%4],pt[0]+.031*Math.sin(angle),pt[1]+.029,pt[2]+.031*Math.cos(angle))
 leaf.rotation.set(.85,angle,.35,'YXZ')
 }
 last=pt
 }
 }
 }
 const cushion=(g,m,x,y,z,w,h,d,rx=0,rz=0)=>{
 const o=mesh(g,new T.BoxGeometry(w,h,d,28,20,16),m,x,y,z)
 const seat=h<d,leather=m.uniforms.metal.value>.5,r=Math.min(w,h,d)*.42
 const p=new T.Vector3(),core=new T.Vector3(),vmax=new T.Vector3(w/2-r,h/2-r,d/2-r),vmin=vmax.clone().negate()
 const pos=o.geometry.attributes.position
 for(let i=0;i<pos.count;i++){
 let u=pos.getX(i)/w*2,v=pos.getY(i)/h*2,s=pos.getZ(i)/d*2
 p.fromBufferAttribute(pos,i)
 core.copy(p).clamp(vmin,vmax)
 p.sub(core).normalize().multiplyScalar(r).add(core)
 const t=seat?s:v,area=(1-u*u)*(1-t*t)
 const seams=Math.sin(u*19+t*4)+.74*Math.cos(u*35-t*8)+.5*Math.cos(t*28-u*6)
 const tuck=leather?.034*Math.exp(-u*u*14-t*t*37)+.009*Math.exp(-t*t*82)+.009*Math.exp(-Math.abs(t+u*.48)*23)+.007*Math.exp(-Math.abs(t-u*.48)*19):0
 const puff=(seat?.03:.067)*area+.008*seams*(1-area)-tuck
 p.z+=s*(seat?area*.006:puff)
 p.y+=v*(seat?puff:.012*area)
 p.x+=u*.007*Math.cos(t*6+v*2)
 pos.setXYZ(i,p.x,p.y,p.z)
 }
 o.geometry.computeVertexNormals()
 o.rotation.set(rx,0,rz)
 // Rounded welt at the join between upholstery panels.
 const pts=[]
 for(let a=0;a<64;a++){
 const elevated=f=>Math.sign(f)*Math.pow(Math.abs(f),.145)
 const X=elevated(Math.cos(a*Math.PI/32))*(w/2-.009),Y=elevated(Math.sin(a*Math.PI/32))*((seat?d:h)/2-.009)
 pts.push(seat?new T.Vector3(X,h*.19,Y):new T.Vector3(X,Y,d*.185))
 }
 mesh(o,new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),64,.0046,5,true),leather?'#633318':'#b99f84',0,0,0)
 if(leather&&!seat)ball(o,'#562b19',0,0,d*.5+.008,.026,.026,.02)
 return o
 }
 const chair=(g,x,z,ang)=>{
 const c=group(g,x,0,z,ang)
 for(const i of [-1,1]){
 rod(c,wood,[i*.387,0,.401],[i*.387,.592,.26],.03)
 rod(c,wood,[i*.387,0,-.39],[i*.387,.58,-.26],.032)
 box(c,oak,i*.387,.588,-.05,.075,.063,.758,.022)
 box(c,wood,i*.387,.268,0,.062,.07,.74,.02)
 }
 box(c,wood,0,.248,0,.82,.057,.77,.018)
 box(c,wood,0,.612,-.36,.78,.712,.078,.028).rotation.x=-.26
 const leather=mat([1.08,.61,.298],'linen',5,4,.67,1,.065)
 cushion(c,leather,0,.342,0,.712,.16,.769,-.07)
 for(let i of [-1,1])cushion(c,leather,i*.18,.68,-.277,.369,.646,.187,-.26)
 block(x,.31,z,.73,.22,.676)
 }
 if(room===0){
 box(root,rug,-.076,.023,.34,3.87,.036,2.84,.017)
 const sofa=group(root,-.409,.025,-1.124)
 box(sofa,dark,0,.085,0,2.94,.09,.91,.023)
 box(sofa,cream,0,.222,0,3.13,.24,1.03,.049)
 box(sofa,cream,0,.54,-.437,3.13,.55,.189,.062)
 for(let i of [-1,1])box(sofa,cream,i*1.485,.413,0,.186,.63,1.05,.048)
 for(let i=-1;i<=1;i++){
 cushion(sofa,cream,.928*i,.396,.075,.931,.195,.881)
 cushion(sofa,cream,.927*i,.669,-.236,.936,.449,.26,-.23,i*.019)
 }
 cushion(sofa,tan,-1.1,.69,.01,.524,.536,.223,-.32,.19)
 cushion(sofa,choc,-.794,.644,.158,.425,.39,.189,-.34,-.16)
 cushion(sofa,tan,1.098,.666,.038,.527,.502,.216,-.22,-.24)
 block(-.409,.33,-1.114,3.1,.45,1.01)
 block(-.409,.692,-1.42,3.1,.38,.31)
 box(root,wood,-.03,.22,.3,1.54,.352,.778,.012)
 box(root,mat('#d4b69b','stone'),-.03,.401,.3,1.54,.024,.778,.006);block(-.03,.223,.3,1.542,.38,.778)
 for(let i=0;i<3;i++){
 const book=group(root,-.44,.433+i*.035,.344,.087*i)
 box(book,'#e1ccac',0,0,0,.395,.03,.267)
 for(const j of [-1,1])box(book,[choc,dark,cream][i],0,j*.015,0,.403,.004,.277)
 box(book,[choc,dark,cream][i],0,0,-.134,.403,.031,.009)
 box(book,dark,-.056,.018,.014,.134,.001,.04)
 }
 for(let i=0;i<184;i++){
 const side=i%2?1:-1
 rod(root,tan,[side*1.925-.076,.031,.34+(i-92)*.015],[side*(1.964+.019*random())-.076,.014,.34+(i-92)*.015],.004)
 }
 vase(root,-.107,.414,.138);bowl(root,.31,.415,.381,dark)
 chair(root,1.263,1.115,4.93)
 cylinder(root,rug,.27,.212,1.55,.254,.344)
 for(const y of [.05,.376])cylinder(root,choc,.27,y,1.55,.258,.009)
 ball(root,rug,.27,.38,1.55,.505,.06)
 block(.27,.18,1.55,.412,.362,.412)
 }
 if(room===1){
 box(root,rug,0,.022,0,3.54,.034,3.65,.018)
 box(root,oak,0,.73,0,2.89,.116,1.17,.055)
 block(0,.728,0,2.872,.108,1.156)
 for(let x of [-.9,.9])cylinder(root,wood,x,.37,0,.219,.697,.25)
 for(let i of [-1,1])for(let x of [-1,0,1]){
 const c=group(root,x,0,i*.99,i===1?Math.PI:0)
 for(let a of [-1,1])for(let b of [-1,1])rod(c,wood,[a*.24,.04,b*.24],[a*.2,b<0?.91:.45,b*.2],.023)
 cushion(c,choc,0,.45,0,.5,.122,.507)
 box(c,oak,0,.831,-.218,.55,.23,.077,.037)
 block(x,.45,i*.99,.5,.127,.505)
 }
 for(let x of [-1,0,1])for(let z of [-.337,.337]){
 cylinder(root,stone,x,.807,z,.155,.029,.127)
 cylinder(root,brass,x+.219,.865,z,.035,.15)
 }
 vase(root,0,.79,0);bowl(root,.55,.79,0,dark)
 }
 if(room===2){
 box(root,rug,0,.02,0,3.64,.033,3.66,.015)
 box(root,wood,0,.63,-1.71,3.98,1.1,.159,.017)
 box(root,wood,0,.218,-.413,2.28,.362,2.4,.046)
 block(0,.324,-.414,2.233,.638,2.42)
 cushion(root,cream,0,.49,-.403,2.234,.23,2.407)
 cushion(root,fabric(1.61,1.46,1.29),0,.587,-.014,2.36,.188,1.74)
 cushion(root,choc,0,.686,.41,2.384,.088,.682)
 for(let i of [-1,1]){
 cushion(root,cream,i*.49,.781,-1.323,.956,.537,.31,-.42)
 cushion(root,tan,i*.42,.747,-1.012,.72,.386,.216,-.26)
 box(root,stone,1.615*i,.326,-1.324,.634,.416,.552,.018)
 block(1.615*i,.326,-1.324,.632,.418,.55)
 box(root,wood,i*.72,.207,1.33,.102,.41,.42,.028)
 }
 cushion(root,choc,0,.427,1.33,1.957,.188,.538)
 block(0,.43,1.33,1.93,.18,.52)
 vase(root,2.084,.77,.31)
 }
 return batch(root)
}