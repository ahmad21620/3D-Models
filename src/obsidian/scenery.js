import {leafyEdges} from './sprays'
import * as T from 'three'

// One geometry for foliage, from small groundcover to the tips of the cypresses.
// Keep the lower branches darker even when shadow maps are scaled down.
function foliage(root, env, rnd){
 const geometry=new T.IcosahedronGeometry(.5,1)
 const pos=geometry.attributes.position, colors=[]
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
  const n=Math.sin(45*x+27*y+9*z)*.15
  pos.setXYZ(i,x*(1+n),y*(1-n*.8),z*(1+n))
  const v=.75+.62*y+n
  colors.push(v,v,v*.95)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.96})
 material.onBeforeCompile=shader=>{
  shader.uniforms.breezeTime=env.time
  shader.uniforms.squall=env.rain
  if(env.grain){
   shader.uniforms.leafNoise=env.grain
   shader.vertexShader='varying vec3 leafPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    leafPos=(instanceMatrix*vec4(position,1.)).xyz;
    #include <project_vertex>`)
   shader.fragmentShader='varying vec3 leafPos; uniform sampler2D leafNoise;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Projections skewed through the crown stay attached during wind and orbit.
    vec3 canopy=texture2D(leafNoise,(leafPos.xz+leafPos.y*vec2(.34,-.81))*.044).rgb;
    float stipple=texture2D(leafNoise,(leafPos.xy+leafPos.z*vec2(-.8,.28))*.13).g;
    float detail=.53*canopy.b+.28*stipple+.19*canopy.g;
    if(detail<.435)discard;
    float scatter=smoothstep(.33,.75,detail);
    diffuseColor.rgb*=mix(vec3(.29,.41,.38),vec3(1.95,1.67,1.26),scatter);
   `)
  }
  shader.vertexShader='uniform float breezeTime,squall;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>',`#include <begin_vertex>
   vec3 anchor=instanceMatrix[3].xyz;
   float phase=breezeTime*1.52+dot(anchor.xz,vec2(.34,.18));
   float shift=(sin(phase)+.35*sin(phase*2.7))*(.007+squall*.015);
   transformed.x+=shift*anchor.y*(position.y+.84)/length(instanceMatrix[0].xyz);`)
 }
 const parts=[],tmp=new T.Object3D()
 function tuft(tint,x,y,z,w,h,d){
  tmp.position.set(x,y,z)
  tmp.rotation.set(rnd()*.23-.115,rnd()*6,rnd()*.27-.135)
  tmp.scale.set(w,h,d)
  tmp.updateMatrix()
  parts.push([tmp.matrix.clone(),new T.Color(tint).multiplyScalar(.82+rnd()*.35)])
 }
 function finish(){
  const leaves=new T.InstancedMesh(geometry,material,parts.length)
  parts.forEach(([matrix,c],i)=>{leaves.setMatrixAt(i,matrix.clone().scale(new T.Vector3(.58,.65,.58)));leaves.setColorAt(i,c.clone().multiplyScalar(.46))})
  leaves.name='canopy'
  leaves.receiveShadow=leaves.castShadow=true
  root.add(leaves)
  leafyEdges(root,parts,env)
 }
 return {tuft,finish}
}

const courtyard=[[9.6,-10,.68],[9.6,-5.27,.68],[13,-13,.88],[18.9,-12,.76],[18.9,-3.45,.82],[11,.7,.86]]

export function landscape(root,env,kit){
 const {box,cyl,ball,rnd}=kit
 root.userData.trees=[]
 const canopy=foliage(root,env,rnd)
 const {tuft}=canopy
 const pick=arr=>arr[Math.floor(rnd()*arr.length)]
 const woods=['#77923e','#8b9b42','#3d6c40','#5a8036','#a4a345','#996436']
 const stone=['#62594e','#6d6960','#7e735f','#4b4a47']
 const wood='#a87645'
 // Keep crown radii clear of the tower slab, house roofs and pavilions.
 const sites=[[3,-10,17.95,14],[-33,12,11.5,8.5],[2,24,11.5,8.5],[37,-3,11.5,8.5]]
 const onPlot=(x,z,gap)=>sites.some(([u,v,w,d])=>Math.abs(x-u)<w+gap && Math.abs(z-v)<d+gap)
 function tree(x,z,h){
  if(onPlot(x,z,h*.47))return
  if(x>7&&x<17&&z> -8.7&&z< -6.6)return
  root.userData.trees.push([x,z,h*.0225])
  const narrow=rnd()<.42
  const leaf=narrow?pick(['#285239','#364d2a','#42683d']):pick(woods)
  cyl('#5a422f',x,h*.28,z,h*.045,h*.56,h*.045)
  const count=narrow?6:9
  for(let i=0;i<count;i++){
   const a=i*2.4+rnd()*.55,t=i/count
   const spread=h*(narrow?.045:.215)*(1-t*.58)
   const size=h*(narrow?.28-.15*t:.32+rnd()*.105)
   tuft(leaf,x+Math.cos(a)*spread,h*(narrow?.285+t*.72:.52+t*.37),z+Math.sin(a)*spread,size,size*(narrow?1.82:.92),size)
  }
  if(!narrow)for(let k of [-1,1])cyl('#574033',x+k*h*.062,h*.41,z,.12,h*.31,.12,0,0,-k*.53)
 }
 for(let x of [-11,-4,4,11,16,29,34,41,46]){
  tree(x,13.2,4.6)
 }
 const trees=[]
 for(let i=0;i<390;i++){
  const x=rnd()*104-52,z=rnd()*73-36.5
  if(Math.abs(x+19)<2.8||Math.abs(x-22)<3||Math.abs(z-9)<3.2||Math.abs(z+28)<2.5||z>23&&x< -15||z>-4&&x< -46)continue
  if(!(z<-30||x>49||x< -45||z>34||x< -22&&z<1||x>26&&z< -10||x>25&&z>13||x>16&&x<19||x< -16&&x> -17))continue
  if(onPlot(x,z,2))continue
  if(trees.some(([u,v])=>(x-u)**2+(z-v)**2<6))continue
  trees.push([x,z])
  tree(x,z,3+rnd()*5.4)
  for(let j=0;j<3;j++)tuft(pick(woods),x+rnd()*2-1,.37,z+rnd()*2-1,1+rnd(),.5+rnd()*.8,1.3)
 }
 // Split the two crossing roads in depth to avoid coplanar surfaces.
 function avenue(across,at,lo,hi,width,crossings){
  const road=new T.Mesh(new T.BoxGeometry(hi-lo,.1,width),new T.MeshStandardMaterial({color:'#525552'}))
  road.name='asphalt'
  road.position.set(across?(lo+hi)/2:at,across?.05:.045,across?at:(lo+hi)/2)
  road.rotation.y=across?0:-Math.PI/2
  road.receiveShadow=true
  root.add(road)
  const tile=(c,s,t,l,w,y=across?.102:.097,h=.002)=>across?box(c,s,y,at+t,l,h,w):box(c,at+t,y,s,w,h,l)
  for(let s=lo+1;s<hi-1;s+=2){
   if(crossings.some(v=>Math.abs(s-v)<3))continue
   if(crossings.every(v=>Math.abs(s-v)>5))tile('#eee3bf',s,0,1.05,.105)
   for(let sign of [-1,1]){
    tile('#d2c7af',s,sign*(width/2+.24),1.97,.56,.091,.18)
    tile('#eee6c9',s,sign*(width/2-.23),2,.072)
   }
  }
  for(const junction of crossings){
   for(let k=-width/2+.4;k<width/2-.1;k+=.51)tile('#f8ebd9',junction+3.3,k,1.16,.27)
  }
 }
 avenue(true,9,-21,54,4,[-19,22])
 // Granite apron joining the west junction to the Lake House terrace.
 for(let k=0;k<8;k++)box('#b0a893',-21.25,.075,7.25+k*.5,1.5,.15,.47)
 avenue(true,-28,-54,54,3,[-19,22])
 avenue(false,-19,-38,25,3,[-28,9])
 avenue(false,22,-38,38,3,[-28,9])
 // Lake edge, piled limestone and grass above the tideline.
 for(const [x0,z0,dx,dz,n] of [[-54,-3,1,0,6],[-48,-3,0,1,28],[-48,25,1,0,32],[-16,25,0,1,13]]){
  for(let k=.3;k<n;k+=.58){
   const x=x0+k*dx,z=z0+k*dz
   if(x>-37&&x<-28&&z===25)continue
   const w=.47+rnd()*.76
   ball(pick(stone),x,-.48,z,w,.69+rnd()*.74,w*.95,k,.12,rnd()*.8)
   ball(pick(stone),x-dz,-.8,z+dx,.51,.44,.47,k)
   for(let j=0;j<4;j++){
    const u=Math.sin(j*2.38+k*73),v=Math.cos(j*2.38+k*73)
    ball(stone[j],x+u*.44-dz*.74,-.62+u*.15,z+v*.44+dx*.74,.23+v*.09,.24+u*.16,.31,j,k)
   }
   if(rnd()<.45||x< -53||Math.abs(z-9)<2.8||Math.abs(x+19)<2.4)continue
   tuft(pick(woods),x+dz*.42,.23,z-dx*.42,1,.75,.9)
   for(let i=0;i<4;i++)box('#767737',x-dz*.54+rnd()*.45,-.17,z+dx*.6+rnd()*.45,.013,.83+rnd()*.63,.014,k,(rnd()-.5)*.8)
  }
 }
 for(let i=0;i<24;i++)box(pick([wood,'#986538','#b98b59']),-32.5,-.17,22.2+i*.42,7,.21,.39)
 for(let x of [-36,-29])for(let z of [23,27,31.8]){
  cyl('#624433',x,-.19,z,.32,1.52,.32)
  cyl('#dfca9a',x,.53,z,.36,.15,.36)
 }
 for(let x of [-16.35,16,24.5])for(let z=-24;z<33;z+=.92){
  if(onPlot(x,z,.8)||Math.abs(z-9)<3.3||x<0&&z>23)continue
  tuft('#617632',x,.36,z,1.3,.74+rnd()*.25,1.4)
  if(rnd()<.55)tuft(pick(['#e4b958','#cf634f','#fcebd6']),x+.32,.76,z,.4,.32,.5)
 }
 // Deliberate vertical accents outside the three rear terraces.
 for(const [x,z] of [[-40,1],[-34,1],[-28,1],[-5,35],[1,35],[7,35],[30,-15],[36,-15],[42,-15]]){
  tree(x,z,4.2+rnd()*.8)
 }
 // Low planting below the cantilever. Keep a clear axis to the east door.
 for(const [x,z,r] of courtyard){
   root.userData.trees.push([x,z,r])
   cyl('#423b34',x,.31,z,r*1.72,.1,r*1.72)
   cyl('#aa9c88',x,.49,z,r*2,.32,r*2)
   cyl('#6c5034',x,.66,z,r*1.83,.03,r*1.83)
   for(let j=0;j<13;j++){
     const a=j*2.4,s=r*(.45+rnd()*.31)
     tuft(pick(woods),x+Math.cos(a)*s,.78,z+Math.sin(a)*s,.45,.28+rnd()*.26,.4)
   }
   for(let j=-1;j<=1;j++){
     const h=1.5+r*.94+j*.18
     cyl('#574332',x+j*.16,.67+h*.5,z,.063,h,.063,0,0,-j*.15)
     for(let i=0;i<7;i++){
       const a=i*2.4+j,s=r*(.24+rnd()*.55)
       tuft(pick(['#748537','#7f903a','#a7a952','#4e6529']),x+j*.29+Math.cos(a)*s,h+.24+rnd()*.7,z+Math.sin(a)*s,.81,.9,.76)
     }
   }
 }
 return {tree,finish:canopy.finish}
}

export function terrace(a,i){
 const metal='#383632',stone='#decfb4'
 for(const [x,z,h] of [[-4,-2,6.4],[4,1,4]]){
  for(let k=-4;k<=4;k++)a.box(i===2?'#bd6743':'#575958',x+k,h+.58,z,.075,.09,10.45)
  for(let k=-3;k<=3;k+=1.2){
   a.box('#36454a',x+k,2.1,z-4.52,.95,2.38,.13)
   a.box('#b28b62',x+k,3.38,z-4.62,1.07,.1,.38)
  }
  for(let k=-4;k<=4;k+=.54)a.box('#a17143',x-4.05,h*.5,z+k,.13,h,.12)
  a.box('#383c40',x,h+.65,z-1,4.3,.18,2.65)
  for(let k=-1;k<=1;k++)a.box('#708895',x+k*1.4,h+.77,z-1,1.29,.1,2.49)
 }
 a.box(metal,-6,8.04,-4,1.62,.17,1.62)
 if(i===3)return
 for(let x of [-5,-2,1]){
  a.box(stone,x,.66,6.65,1.88,.18,1)
  for(let s of [-1,1])a.box(metal,x+s*.73,.34,6.65,.12,.65,.79)
  a.box('#c09562',x,1.04,6.22,1.88,.74,.15)
 }
}
