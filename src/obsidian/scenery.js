import {stems} from './treeWood'
import {planters,edging} from './planters'
import {breakwater} from './limestone'
import {streets} from './streets'
import {swayWood} from './foliage'
import {streetTree,modelParts} from './models'
import {leafyEdges} from './sprays'
import * as T from 'three'

// Reuse the loaded maple scan on the other trunks. Keep a canvas fallback
// for offline plans and the procedural district when GLB import fails.
function branchMaterial(){
 const scan=modelParts('field-maple')?.find(p=>p.material.name==='maple-bark')?.material
 if(scan?.map&&scan.normalMap){
   // The clone owns its disposal while sharing the image and sampler.
   const mat=new T.MeshLambertMaterial({map:scan.map.clone(),normalMap:scan.normalMap,color:'#eee6dd'})
   mat.normalScale.set(.78,.78)
   mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping
   mat.map.anisotropy=4
   mat.userData.treeBark=true
   return mat
 }
 const mat=new T.MeshLambertMaterial({color:'#b09e8a',emissive:'#1f1b18'})
 if(typeof document==='undefined')return mat
 const canvas=document.createElement('canvas')
 canvas.width=128;canvas.height=256
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#b8ad9f';ctx.fillRect(0,0,128,256)
 let seed=4441
 const next=()=> (seed=seed*16807%2147483647)/2147483647
 for(let k=0;k<1150;k++){
  const x=next()*128,y=next()*256,w=next()*1.7,h=4+next()*75
  ctx.strokeStyle=k%3?'#40332b71':'#eadbc676'
  ctx.lineWidth=w
  for(let offset of [0,-256]){
   ctx.beginPath()
   ctx.moveTo(x,y+offset)
   ctx.quadraticCurveTo(x+next()*5-2.5,y+offset+h*.39,x+1,y+h+offset)
   ctx.stroke()
  }
 }
 mat.map=new T.CanvasTexture(canvas)
 mat.map.colorSpace=T.SRGBColorSpace
 mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping
 mat.map.repeat.y=2
 return mat
}

// Only textured foliage casts shadows. No solid proxy can project through
// the visible gaps in an irregular crown at low viewing angles.
function foliage(root, env, rnd){
 const parts=[],tmp=new T.Object3D()
 function tuft(tint,x,y,z,w,h,d){
  tmp.position.set(x,y,z)
  tmp.rotation.set(rnd()*.23-.115,rnd()*6,rnd()*.27-.135)
  tmp.scale.set(w,h,d)
  tmp.updateMatrix()
  // The planted layer owns groundcover. Keep the same random stream
  // for every tree and branch, including rows replaced by real grass.
  parts.push([tmp.matrix.clone(),new T.Color(tint).multiplyScalar(.82+rnd()*.35),y<.71])
 }
 function finish(){
  // Project the same crowns onto a small static canopy cover map. This
  // supplements the directional shadows with soft occlusion under the trees.
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas')
    c.width=864;c.height=608
    const ctx=c.getContext('2d')
    ctx.fillStyle='black';ctx.fillRect(0,0,c.width,c.height)
    ctx.setTransform(8,0,0,8,432,304)
    const size=new T.Vector3()
    for(const [m] of parts){
      const x=m.elements[12],h=m.elements[13],z=m.elements[14]
      if(h<1.38)continue
      size.setFromMatrixScale(m)
      const radius=Math.max(size.x,size.z)*1.31
      const shadow=ctx.createRadialGradient(x,z,0,x,z,radius)
      shadow.addColorStop(0,'rgba(255,0,0,.48)')
      shadow.addColorStop(1,'rgba(255,0,0,0)')
      ctx.fillStyle=shadow
      ctx.fillRect(x-radius,z-radius,2*radius,2*radius)
    }
    // Green holds the static street-light footprint. Additive compositing
    // leaves canopy coverage in red intact, even under dense branches.
    ctx.globalCompositeOperation='lighter'
    const lamps=root.userData.lamps||[]
    for(let i=0;i<lamps.length;i+=3){
      const x=lamps[i],z=lamps[i+2],radius=5.6
      const g=ctx.createRadialGradient(x,z,0,x,z,radius)
      for(const [d,a] of [[0,1],[.21,.84],[.45,.43],[.75,.09],[1,0]])g.addColorStop(d,'rgba(0,255,0,'+a+')')
      ctx.fillStyle=g
      ctx.fillRect(x-radius,z-radius,2*radius,2*radius)
    }
    // Bake the planter contact falloff in the unused blue channel.
    // The animation and normal maps remain independent of this atlas.
    for(const [x,z,r] of courtyard){
      const size=r*.84+1.15
      const g=ctx.createRadialGradient(x,z,r*.84,x,z,size)
      for(let j=0;j<=16;j++)g.addColorStop(j/16,'rgba(0,0,255,'+Math.exp(-1.15*5.8*j/16)+')')
      ctx.fillStyle=g
      ctx.fillRect(x-size,z-size,2*size,2*size)
    }
    const cover=new T.CanvasTexture(c)
    cover.flipY=false
    env.cover={value:cover}
  }
  leafyEdges(root,parts,env)
 }
 return {tuft,finish,parts}
}

export const courtyard=[[9.6,-10,.68],[9.6,-5.27,.68],[13,-12.5,.88],[18.9,-12,.76],[18.9,-3.45,.82],[11,.7,.86]]

export function landscape(root,env,kit){
 const {box,cyl,ball,rnd}=kit
 root.userData.trees=[]
 const canopy=foliage(root,env,rnd)
 const {tuft}=canopy
 const pick=arr=>arr[Math.floor(rnd()*arr.length)]
 const woods=['#50694a','#8e8a56','#4a6056','#697949','#7e7953','#93643e']
 const stone=['#62594e','#6d6960','#7e735f','#4b4a47']
 const wood='#a87645'
 // Keep crown radii clear of the tower slab, house roofs and pavilions.
 const sites=[[3,-10,17.95,14],[-33,12,11.5,8.5],[2,24,11.5,8.5],[37,-3,11.5,8.5]]
 const onPlot=(x,z,gap)=>sites.some(([u,v,w,d])=>Math.abs(x-u)<w+gap && Math.abs(z-v)<d+gap)
 // Small branches use one instanced open section. Larger limbs share continuous rings.
 const branches=stems(root,env,branchMaterial()),trunks=[]
 const limbs=[],up=new T.Vector3(0,1,0)
 function limb(start,end,radius){
  const axis=end.clone().sub(start)
  const matrix=new T.Matrix4().compose(start.clone().lerp(end,.5),
   new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize()),
   new T.Vector3(radius,axis.length()*1.04,radius))
  limbs.push(matrix)
 }
 const habitat=root.userData.habitat=[]
 function tree(x,z,h){
  if(onPlot(x,z,h*.47))return
  if(x>7&&x<17&&z> -8.7&&z< -6.6)return
  root.userData.trees.push([x,z,h*.0225])
  const narrow=rnd()<.26
  const seedColor=narrow?pick(['#42634b','#4a6138','#59774f']):pick(woods)
  // Keep the survey seed stream and every trunk centre. Allocate a
  // crown envelope from the nearest mature neighbour after surveying.
  const shore=x< -43&&z> -8||z>23&&x< -12
  const yard=sites.slice(1).some(([u,v,w,d])=>Math.abs(u-x)<w+5&&Math.abs(v-z)<d+5)
  const species=shore?'willow':yard?'fruit':narrow?'poplar':'oak'
  const palette=shore?['#778d57','#788857','#82905e']:yard?['#6f803d','#658244','#517245']:null
  const leaf=palette?palette[Math.floor(Math.abs(x+z)*1.76)%3]:seedColor
  const firstLimb=limbs.length,firstLeaf=canopy.parts.length
  const foot=new T.Vector3(x,-.025,z)
  const fork=new T.Vector3(x+Math.sin(z)*h*.021,h*(yard?.294:.34),z+Math.cos(x)*h*.019)
  const crown=new T.Vector3(x+.032*h*Math.cos(x),h*.81,z+.033*h*Math.sin(z))
  trunks.push([foot,fork,crown])
  for(let j=0;j<4;j++){
    const a=1.57*j+x
    limb(foot.clone().lerp(fork,.29),new T.Vector3(x+Math.cos(a)*h*.049,-.021,z+Math.sin(a)*h*.049),h*.013)
  }
  const count=narrow?6:9
  for(let i=0;i<count;i++){
   const a=i*2.4+rnd()*.55,t=i/count
   const spread=h*(shore?.207:yard?.234:narrow?.082:.236)*(1-t*.52)
   const size=h*(narrow?.27-.07*t:.274+rnd()*.123)
   const tip=new T.Vector3(x+Math.cos(a)*spread,h*(narrow?.39+t*.6:.56+t*.34),z+Math.sin(a)*spread)
   const joint=fork.clone().lerp(crown,t*.79),elbow=joint.clone().lerp(tip,.57)
   elbow.y+=h*(shore?.106:.033*Math.sin(a))
   elbow.x+=.13*Math.sin(a+z)
   limb(joint,elbow,h*(.014-.007*t))
   limb(elbow,tip,h*(.009-.005*t))
   const width=shore?h*.254:yard?h*.283:size
   if(shore)tip.y-=h*.088
   tuft(leaf,tip.x,tip.y,tip.z,width,shore?h*(.536-.15*t):width*(yard?.89:narrow?1.36:.84),width)
   canopy.parts.at(-1)[3]=species
  }
  habitat.push({x,z,h,species,firstLimb,lastLimb:limbs.length,firstLeaf,lastLeaf:canopy.parts.length})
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
 streets(root)
 // Granite apron joining the west junction to the Lake House terrace.
 for(let k=0;k<8;k++)box('#b0a893',-21.25,.075,7.25+k*.5,1.5,.15,.47)
 const shoreRock=breakwater(root)
 // Lake edge, piled limestone and grass above the tideline.
 for(const [x0,z0,dx,dz,n] of [[-54,-3,1,0,6],[-48,-3,0,1,28],[-48,25,1,0,32],[-16,25,0,1,13]]){
  for(let k=.3;k<n;k+=.58){
   const x=x0+k*dx,z=z0+k*dz
   if(x>-37&&x<-28&&z===25)continue
   const w=.47+rnd()*.76
   shoreRock.place(pick(stone),x,-.48,z,w,.69+rnd()*.74,w*.95,k,.12,rnd()*.8)
   shoreRock.place(pick(stone),x-dz,-.8,z+dx,.51,.44,.47,k)
   for(let j=0;j<4;j++){
    const u=Math.sin(j*2.38+k*73),v=Math.cos(j*2.38+k*73)
    shoreRock.place(stone[j],x+u*.44-dz*.74,-.62+u*.15,z+v*.44+dx*.74,.23+v*.09,.24+u*.16,.31,j,k)
   }
   if(rnd()<.45||x< -53||Math.abs(z-9)<2.8||Math.abs(x+19)<2.4)continue
   tuft(pick(woods),x+dz*.42,.23,z-dx*.42,1,.75,.9)
   for(let i=0;i<4;i++)box('#767737',x-dz*.54+rnd()*.45,-.17,z+dx*.6+rnd()*.45,.013,.83+rnd()*.63,.014,k,(rnd()-.5)*.8)
  }
 }
 shoreRock.finish()
 // Split each wide module into three planks. Preserve support height,
 // timber seed count and the original pier footprint.
 for(let i=0;i<24;i++){
   const tone=pick([wood,'#986538','#b98b59'])
   for(let j=-1;j<=1;j++)box(tone,-32.5,-.17,22.2+i*.42+j*.14,7,.21,.13)
 }
 for(let x of [-36,-29])for(let z of [23,27,31.8]){
  cyl('#624433',x,-.19,z,.32,1.52,.32)
  cyl('#dfca9a',x,.53,z,.36,.15,.36)
 }
 for(let x of [-16.35,16,24.5])for(let z=-24;z<33;z+=.72+rnd()*.93){
  if(onPlot(x,z,.8)||Math.abs(z-9)<3.3||x<0&&z>23)continue
  const clump=Math.sin(z*.79+x)+.6*Math.cos(z*1.52)
  if(clump<-.48)continue
  const w=.43+rnd()*.61,h=.23+Math.max(0,clump)*.33
  for(let i=0;i<2;i++){
   const X=x+(rnd()-.5)*.51,Z=z+(i-.5)*.52
   tuft(pick(['#58724d','#8e9746','#6b7b37','#ad9253']),X,h*.43,Z,w,h,w*.92)
   if(rnd()<.28)tuft(pick(['#e4b958','#b16653','#fcebd6']),X+.09,h*.93,Z,.18,.13,.17)
  }
 }
 // Deliberate vertical accents outside the three rear terraces.
 for(const [x,z] of [[-40,1],[-34,1],[-28,1],[-5,35],[1,35],[7,35],[30,-15],[36,-15],[42,-15]]){
  tree(x,z,4.2+rnd()*.8)
 }
 // Half the neighbour spacing is available for each canopy. Preserve
 // trunk height and root position while reducing lateral competition.
 for(const [index,t] of habitat.entries()){
   const nearest=Math.min(...habitat.filter(u=>t!==u).map(u=>Math.hypot(u.x-t.x,u.z-t.z)))
   const scale=Math.min(1,nearest/(t.h*(t.species==='poplar'?.61:.957)))
   const shape=new T.Matrix4().makeScale(scale,1,scale).setPosition(t.x*(1-scale),0,t.z*(1-scale))
   const [base,fork,crown]=trunks[index].map(p=>p.applyMatrix4(shape))
   const r=t.h*.0225*scale
   branches.sweep([base,base.clone().lerp(fork,.18),base.clone().lerp(fork,.62),fork,
     fork.clone().lerp(crown,.45),fork.clone().lerp(crown,.82),crown],
     [r*1.35,r,r*.79,r*.724,r*.53,r*.28,r*.025],9)
   for(let j=t.firstLimb;j<t.lastLimb;j++)limbs[j].premultiply(shape)
   for(let j=t.firstLeaf;j<t.lastLeaf;j++)canopy.parts[j][0].premultiply(shape)
   t.radius=t.h*scale*(t.species==='poplar'?.305:.4785)
 }
 // Woodlot branches terminate inside the crown. Leave their hidden caps
 // open and keep their collars aligned along the main stem.
 const timber=branchMaterial()
 swayWood(timber,env)
 const woodland=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,8,1,true),timber,limbs.length)
 limbs.forEach((m,i)=>woodland.setMatrixAt(i,m))
 woodland.userData.vegetation=true
 woodland.castShadow=woodland.receiveShadow=true
 root.add(woodland)
 limbs.length=0
 // Lean into the light above the curb. Keep stems on the verge and branches
 // above pedestrian height, even at their lowest point.
 function arch(x,z,dx,dz,h){
  if(root.userData.trees.some(([X,Z])=>Math.hypot(X-x,Z-z)<1.15))return
  root.userData.trees.push([x,z,.21])
  const limbStart=limbs.length,leafStart=canopy.parts.length
  const base=new T.Vector3(x,-.04,z)
  const fork=new T.Vector3(x+.35*dx,1.84,z+.35*dz)
  const stem=new T.Vector3(x+dx*.79,h*.57,z+dz*.79)
  const imported=streetTree(root,env,x,z)
  const rootFlare=base.clone().lerp(fork,.118),bend=base.clone().lerp(fork,.542)
  bend.x+=.047*Math.sin(z)
  bend.z+=.071*Math.cos(x)
  const leaves=pick(['#75804c','#456055','#898052','#586845'])
  for(let i=0;i<6;i++){
   const angle=i*2.39+x+z*.37,across=Math.sin(angle)*2.1
   const reach=1.96+Math.cos(angle)*1.58
   const tip=new T.Vector3(x+reach*dx-dz*across,h*(.63+i*.058),z+reach*dz+dx*across)
   const start=i<3?fork.clone().lerp(stem,i*.18):stem
   const elbow=start.clone().lerp(tip,.51)
   elbow.y+=rnd()*.54
   const twig=elbow.clone().lerp(tip,.52)
   twig.x+=Math.cos(angle)*.31
   twig.z+=Math.sin(angle)*.29
   if(!imported){
     // The leader continues right through the fork. Boughs start inside
     // its heartwood and finish inside a spray, never on a flat cap.
     if(i===5)branches.sweep([base,rootFlare,bend,fork,fork.clone().lerp(stem,.37),stem,elbow,twig,tip],
       [.281,.211,.18,.163,.152,.131,.083,.045,.009],13)
     else branches.sweep([start,start.clone().lerp(elbow,.34),elbow,twig,tip],
       [.112,.093,.074,.042,.01],8)
   }
   for(let j=0;j<3;j++){
    const a=angle+j*2.09
    const width=1.49+rnd()*.95
    const shoot=tip.clone().add(new T.Vector3(.57*Math.sin(a),.22*j,.58*Math.cos(a)))
    limb(j===0?twig:tip,shoot,.033)
    tuft(j===1?'#546843':leaves,shoot.x,shoot.y,shoot.z,width,1.05+rnd()*.75,width*.93)
   }
  }
  for(let j=leafStart;j<canopy.parts.length;j++)canopy.parts[j][3]='avenue'
  // Consume the same seeds in either path, including every later spray.
  if(imported){
    limbs.length=limbStart
    for(let i=leafStart;i<canopy.parts.length;i++)canopy.parts[i][2]=true
  }
  for(let i=0;i<7;i++){
   const a=i*2.4
   const colour=pick(stone),size=.23+rnd()*.47
   if(!imported)ball(colour,x+.54*Math.cos(a),.052,z+.54*Math.sin(a),size,.35,.47,a,.21)
   tuft(pick(['#404d22','#596532','#879543']),x+.74*Math.cos(a),.17,z+.74*Math.sin(a),.71,.29+rnd()*.4,.66)
   if(imported)canopy.parts.at(-1)[2]=true
  }
 }
 for(const x of [-14,-6,2,9,16,27,34,41])arch(x,-30.83,0,1,5.9+rnd()*2.2)
 for(const z of [14.2,22.7,30.9])arch(19.16+.29*Math.sin(z),z,1,0,5.7+rnd()*1.92)
 for(const z of [17.8,25.9,34.8])arch(24.99+.25*Math.cos(z),z,-1,0,5.5+rnd()*2.2)
 // Small asymmetric multi-stem olive trees alternate with flowering beds.
 // All planting stays inside the same collision volumes as its stone base.
 planters(root,courtyard,env)
 edging(root,courtyard,env)
 for(const [index,[x,z,r]] of courtyard.entries()){
  root.userData.trees.push([x,z,r])
  for(let j=0;j<17;j++){
   const a=j*2.4,s=r*(.41+rnd()*.36),X=x+Math.cos(a)*s,Z=z+Math.sin(a)*s
   const h=.14+rnd()*.32
   tuft(pick(['#56764b','#798c59','#4b5c29','#89a070']),X,.72+h*.4,Z,.31,h,.28)
   if(j%3===0){
    const stalk=.31+rnd()*.23
    limb(new T.Vector3(X,.588,Z),new T.Vector3(X+.04,.66+stalk,Z),.009)
    tuft(index%2?'#d8a09d':'#e6dbc5',X+.04,.66+stalk,Z,.14,.18,.13)
   }
  }
  const base=new T.Vector3(x,.586,z)
  const knot=new T.Vector3(x+.065,1.1,z-.025)
  for(let j=0;j<5;j++){
   const a=j*2.4+index
   const bend=new T.Vector3(x+r*.36*Math.cos(a),1.25+j*.065,z+r*.36*Math.sin(a))
   const tip=new T.Vector3(x+r*.66*Math.cos(a+.24),1.56+j*.19+rnd()*.21,z+r*.66*Math.sin(a+.24))
   if(j===4)branches.sweep([base,base.clone().lerp(knot,.48),knot,bend,tip],[.104,.074,.063,.029,.008],9)
   else branches.sweep([knot,bend,tip],[.042,.024,.006],6)
   for(let i=0;i<3;i++){
    const b=a+i*2.39
    const end=tip.clone().add(new T.Vector3((.18+rnd()*.21)*Math.cos(b),.08+rnd()*.28,.31*Math.sin(b)))
    const side=tip.clone().lerp(end,.61)
    side.y-=.063
    limb(tip,side,.017)
    limb(side,end,.011)
    const lateral=side.clone().add(new T.Vector3(.13*Math.sin(b),.15,-.13*Math.cos(b)))
    limb(side,lateral,.009)
    const olive=index===3?['#854830','#985737']:['#536644','#607256','#848960','#405635']
    tuft(pick(olive),end.x,end.y,end.z,.64,.51,.55)
    canopy.parts.at(-1)[3]='olive'
    tuft(pick(olive),lateral.x,lateral.y,lateral.z,.34,.29,.37)
    canopy.parts.at(-1)[3]='olive'
   }
  }
 }
 for(const z of [-17,-10.7,-3.15,3.8])arch(24.86,z,-1,0,5.25+rnd()*1.04)
 branches.finish()
 const section=new T.CylinderGeometry(.56,1,1,6,1,true)
 const bark=new T.InstancedMesh(section,timber,limbs.length)
 limbs.forEach((m,i)=>bark.setMatrixAt(i,m))
 bark.userData.vegetation=true
 bark.castShadow=bark.receiveShadow=true
 root.add(bark)
 return {tree,finish:canopy.finish}
}

export function terrace(a,i){
 const metal='#383632',stone='#decfb4'
 for(const [x,z,h] of [[-4,-2,6.4],[4,1,4]]){
  for(let k=-4;k<=4;k++)a.box(i===2?'#bd6743':'#575958',x+k,h+.58,z,.075,.09,10.45)
  for(let k=-4;k<=4;k+=.54)a.box('#a17143',x-4.05,h*.5,z+k,.13,h,.12)
  a.box('#383c40',x,h+.65,z-1,4.3,.18,2.65)
  for(let k=-1;k<=1;k++)a.box('#708895',x+k*1.4,h+.77,z-1,1.29,.1,2.49)
 }
 a.box(metal,-6,8.04,-4,1.62,.17,1.62)
 if(i===3)return
 for(let x of [-8.72,-1.52,8.62]){
  a.box(stone,x,.66,6.65,1.88,.18,1)
  for(let s of [-1,1])a.box(metal,x+s*.73,.34,6.65,.12,.65,.79)
  a.box('#c09562',x,1.04,6.22,1.88,.74,.15)
 }
}
