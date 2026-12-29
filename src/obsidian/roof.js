import {sprite} from './sprays'
import * as T from 'three'
import {kit,slab} from './model'
import {stairOpenings,cores} from './spatial'
import {outline,rise} from './plans'
import {roofBlocks,beds,lounges,shadePosts,plantRoom,roofHeight} from './access'
import {concrete,veneer,steel,powder,linen,soil,bark,leaf} from './finishLibrary'
import {outdoorSun,indirectHall} from './indirectHall'
import {plaque,texture} from './finish'

const frame=powder('#343937'),cap=steel('#ad9171'),wood=veneer('#9b6742')
const light='!#ffdaa2',stone=concrete('#c2b9a6')
// The same intentionally sparse olive silhouette as the avenue. Fold
// each shoot twice to catch the backlight from several directions.
// A branch-level instance replaces a handful of oversized single leaves.
function oliveSprays(clock){
 let seed=8129
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 const leafMap=sprite(false,rnd,'olive')
 const mat=new T.MeshLambertMaterial({map:leafMap,side:T.DoubleSide,alphaTest:.395,alphaToCoverage:true})
 mat.onBeforeCompile=s=>{
   s.uniforms.sprayTime=clock
   s.vertexShader='uniform float sprayTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 planted=instanceMatrix[3].xyz;
     vec2 site=vec2(3.,-10.)+(planted.xz-vec2(34.,18.))*.51;
     float wave=sin(dot(site,vec2(.34,.19))-.74*sprayTime);
     float flex=sin(2.4*sprayTime+dot(planted,vec3(3.1,1.3,1.2)));
     transformed.x+=.052*uv.y*uv.y*(wave+.42*flex);
   `)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     // Light through a thin silver underside. Twigs retain their dark core.
     #if NUM_DIR_LIGHTS > 0
       float back=clamp(-dot(normal,directionalLights[0].direction),0.,1.);
       outgoingLight+=diffuseColor.rgb*(.18+back*.22)*directionalLights[0].color;
     #endif
     #include <opaque_fragment>`)
 }
 const shape=new T.PlaneGeometry(1,1,2,2)
 const p=shape.attributes.position
 for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j)
   p.setXYZ(j,x*(1.-.86*y*y),y+.34,.42*x*y+.26*(.5-Math.abs(x))-.24*y*y)
 }
 shape.computeVertexNormals()
 const tmp=new T.Object3D(),parts=[]
 function branch(x,y,z,heading,tilt,span,shade){
   tmp.position.set(x,y,z)
   tmp.rotation.set(.41*(rnd()-.5),heading,-tilt,'YXZ')
   tmp.scale.set(span*(.79+.41*rnd()),span,span)
   tmp.updateMatrix()
   const color=new T.Color(rnd()<.48?'#7b894e':'#758468').multiplyScalar(shade*(.71+.51*rnd()))
   parts.push([tmp.matrix.clone(),color])
 }
 return {branch,finish(group){
   const mesh=new T.InstancedMesh(shape,mat,parts.length)
   mesh.name='Olive sprays'
   for(let j=0;j<parts.length;j++){
     mesh.setMatrixAt(j,parts[j][0]);mesh.setColorAt(j,parts[j][1])
   }
   mesh.renderOrder=1;mesh.castShadow=true
   mesh.computeBoundingSphere()
   mesh.boundingSphere.radius+=.1
   group.add(mesh)
   parts.length=0
 }}
}

function planter(k,plants,x,z,w,d,n,sprays){
 const {box:b}=k,{cyl}=plants
 b(frame,x,.12,z,w-.19,.2,d-.18)
 b(concrete('#ada393'),x,.41,z,w,.53,d)
 b(soil('#483021'),x,.678,z,w-.12,.022,d-.12)
 // Folded coping on all four sides, with an inset drip and plinth.
 for(const s of [-1,1]){
   b(cap,x,.681,z+s*(d*.5-.029),w,.023,.067)
   b(cap,x+s*(w*.5-.029),.681,z,.067,.023,d-.136)
   b(frame,x,.178,z+s*d*.5,w-.02,.022,.012)
 }
 b(cap,x,.616,z-d*.5,w,.028,.02)
 for(let i=0;i<5;i++)b(wood,x,.447,z-d*.5-.064-.094*i,w-.21,.06,.085)
 for(const s of [-1,1])b(frame,x+s*(w*.5-.39),.228,z-d*.5-.24,.074,.42,.41)
 b(light,x,.37,z-d*.5-.02,w-.32,.024,.021)
 // Upright grass fans and a spreading, multi-stem olive at each seat.
 let seed=711+n
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<Math.floor(w*7);i++){
   const u=x+(rnd()-.5)*(w-.27),v=z+(rnd()-.5)*.8,h=.24+.39*rnd()
   if(sprays)for(let j=0;j<4;j++){
     const a=i*2.39+j*1.57
     sprays.branch(u+.035*Math.cos(a),.68,v+.035*Math.sin(a),a,.56+.42*rnd(),h*(.86+.44*rnd()),.76)
   }
   for(let j=0;j<(sprays?4:7);j++){
     const a=j*2.4+i
     plants.put('l',leaf(['#627343','#839051','#445c37'][j%3]),u,.68+h*.34,v,sprays ? .026 : .058,h,sprays ? .038 : .067,a,0,(rnd()-.5)*1.6)
   }
 }
 // Stretch some olives towards the sun and keep others low and wind-shaped.
 const breadth=.97+.22*Math.sin(2.4*n+.3),crownHeight=1.04-.18*Math.sin(n*2.4+.12)
 const u=x+w*(n%2?.23:-.23)
 for(let i=0;i<4;i++){
   const a=i*2.39+n,dx=Math.cos(a),dz=-Math.sin(a),h=(1.35+rnd()*.88)*crownHeight
   cyl(bark('#69513a'),u+dx*.27,.66+h*.5,z+dz*.27,.074,Math.hypot(h,.54),.075,a,0,-Math.atan(.54/h))
   // Build irregular masses of foliage around each fork. Keep the same
   // instanced blade mesh for leaf clusters and the grass at the seat.
   for(let j=0;j<20;j++){
     const dir=j*2.4+n*1.72,xx=Math.cos(dir),zz=-Math.sin(dir),v=(.28+rnd()*.47)*breadth
     const tilt=.38+1.6*rnd(),span=v*Math.sin(tilt),lift=v*Math.cos(tilt)
     cyl(bark('#625139'),u+dx*.54+xx*span*.5,.65+h+lift*.5,z+dz*.54+zz*span*.5,.022,v,.02,dir,0,-tilt)
     if(sprays){
       for(let l=0;l<4;l++){
         const t=.42+.17*l
         const angle=dir+(l%2?-.78:.78)*(.21+rnd())
         const reach=(.26+.38*rnd())*breadth
         sprays.branch(u+dx*.54+xx*span*t,.65+h+lift*t,z+dz*.54+zz*span*t,
           angle,tilt-.44+rnd()*.74,reach,.68+t*.59)
       }
     }else for(let l=0;l<7;l++){
       const t=.25+.75*l/6,r=.54+.14*t
       const spread=.23+.17*rnd()
       plants.put('l',leaf(['#486338','#818949','#304f32','#59733c'][l%4]),u+dx*r+xx*span*t,.68+h+lift*t+rnd()*.15,z+dz*r+zz*span*t,spread*.68,spread*1.29,spread*.67,dir+l,.2+rnd(),l%2?1.09:-.96)
     }
   }
 }
}
function suite(k,x,z){
 const {box:b,put}=k
 const seat=linen('#d5c7ac'),pad=linen('#52736d')
 function sofa(X,Z,a,n){
   const c=Math.cos(a),s=Math.sin(a)
   const part=(kind,t,u,y,v,w,h,d,tilt=0)=>put(kind,t,X+u*c+v*s,y,Z+v*c-u*s,w,h,d,a,tilt)
   part('b',wood,0,.255,0,n*.79+.09,.12,.79)
   for(const side of [-1,1])for(const v of [-.3,.3])part('b',frame,side*(n*.395-.067),.109,v,.06,.218,.06)
   for(let j=0;j<n;j++){
     const p=(j-(n-1)*.5)*.79
     part('r',seat,p,.403,.052,.776,.183,.698)
     part('r',j===0?pad:seat,p,.67,-.29,.772,.53,.172,-.14)
     for(let l=0;l<5;l++)part('b',wood,p-.3+l*.15,.566,-.395,.13,.59,.041)
   }
 }
 sofa(x,z-1.42,0,4)
 for(const s of [-1,1])sofa(x+s*1.88,z+.12,-s*Math.PI/2,2)
 k.put('r',stone,x,.396,z+.15,1.4,.079,.81)
 b(frame,x,.18,z+.15,.93,.36,.53)
 k.cyl(cap,x+.22,.518,z+.15,.23,.17,.23)
 for(let j=0;j<21;j++)k.put('l',leaf('#4a6f42'),x+.22,.668,z+.15,.095,.35,.13,j*2.39,.33,.2+j*.061)
}
// One static contact texture in slab coordinates. Filter the penumbra
// and the coping with the surface so they cannot fight the deck at a distance.
function contact(deck){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=768
 const c=canvas.getContext('2d')
 c.fillStyle='#fff'
 c.fillRect(0,0,canvas.width,canvas.height)
 c.scale(16,16)
 for(const [x,z,w,d] of roofBlocks){
   for(let i=1;i<=9;i++){
     const a=i*.079
     c.fillStyle='rgba(28,22,18,'+(.099-i*.009)+')'
     c.fillRect(x-w*.5-a,z-d*.5-a,w+2*a,d+2*a)
   }
 }
 const map=new T.CanvasTexture(canvas)
 map.flipY=false
 const {position,uv}=deck.geometry.attributes
 for(let j=0;j<position.count;j++)uv.setXY(j,position.getX(j)/64,position.getZ(j)/48)
 deck.material.map=map
}
// Aerial scale uses the Walk planting positions, olive material and
// contact field. Group small shoots into larger sprays and leave the
// individual grass blades and cushion piping to the close-up terrace.
export function surveyGarden(floor,deck,clock){
 contact(deck)
 const canvas=deck.material.map.image,ctx=canvas.getContext('2d')
 for(let j=0;j<40;j++)for(let i=0;i<54;i++){
   const tone=147+Math.floor(18*Math.sin(i*21.37+j*17.82))
   ctx.fillStyle='rgba('+tone+','+tone+','+(tone-8)+',.48)'
   ctx.fillRect(i*1.2,j*1.2,1.171,1.171)
 }
 const group=new T.Group()
 group.position.y=3.71
 floor.add(group)
 const k=kit(group,true),sprays=oliveSprays(clock)
 for(const [i,[x,z,w,d]] of beds.entries()){
   k.box('#aa9f90',x,.34,z,w,.68,d)
   k.box('#4e4934',x,.69,z,w-.19,.041,d-.19)
   k.box('#9a673d',x,.43,z-d*.5-.26,w-.21,.11,.52)
   for(let j=0;j<22;j++){
     const a=j*2.39
     sprays.branch(x+(k.rnd()-.5)*(w-.25),.68,z+.34*Math.sin(a),a,.67,.67,.79)
   }
   const u=x+w*(i%2?.23:-.23)
   k.cyl('#725638',u,1.39,z,.14,1.44,.14)
   for(let j=0;j<39;j++){
     const a=j*2.4+i,r=.26+k.rnd()*.48
     sprays.branch(u+r*Math.sin(a),1.83+k.rnd()*.77,z+r*Math.cos(a),a,.58+k.rnd()*1.34,.71+k.rnd()*.53,1.09)
   }
 }
 for(const [x,z] of lounges){
   k.box('#765434',x,.24,z-1.42,3.47,.37,.904)
   for(const s of [-1,1]){
     k.box('#e2d7bf',x+s*.82,.51,z-1.42,1.61,.19,.83)
     k.box('#365856',x+s*.82,.73,z-1.77,1.61,.45,.17)
     k.box('#e2d7bf',x+s*1.88,.34,z+.12,.8,.58,1.62)
   }
   k.box('#83644a',x,.25,z+.15,1.48,.5,.81)
 }
 sprays.finish(group)
 k.finish()
}

export function terrace(parent,archive,time){
 const g=new T.Group()
 g.name='Roof terrace'
 g.userData.slabBase=rise[6]+roofHeight
 g.position.y=roofHeight
 parent.add(g)
 const k=kit(g,true),b=k.box,points=outline(6)
 const deck=slab(g,points,-.46,.46,concrete('#aca08e'),stairOpenings())
 if(!archive){contact(deck);deck.renderOrder=-1}
 for(let i=0;i<points.length;i++){
   const [x,z]=points[i],[X,Z]=points[(i+1)%points.length]
   const w=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x),n=Math.ceil(w/1.35)
   const beam=(t,y,h,d)=>b(t,(X+x)/2,y,(Z+z)/2,w,h,d,a)
   beam(stone,.157,.314,.28)
   beam(frame,.35,.082,.132)
   beam(wood,1.155,.076,.133)
   for(let j=0;j<n;j++){
     const t=j/n
     b(frame,x+(X-x)*t,.739,z+(Z-z)*t,.054,.78,.068,a)
     for(let v=1;v<10;v++){
       const f=(j+v/10)/n
       b(frame,x+(X-x)*f,.749,z+(Z-z)*f,.018,.744,.027,a)
     }
   }
 }
 // The inside faces of the headhouses share the stair lighting and
 // concrete finish right through the deck. Separate them from the sunlit
 // terrace so that the warm stair lighting never leaks into the garden.
 const lining=new T.Group(),shaft=kit(lining,true)
 g.add(lining)
 for(const x of cores){
   // The shaft walls below meet this weather enclosure at the roof surface.
   shaft.box(concrete('#ae9880'),x,1.61,8.105,5.02,3.22,.29)
   for(let j=-9;j<=9;j++)b(wood,x+j*.246,3.1025,14.48,.214,.105,6.91)
   for(const s of [-1,1])b(light,x+s*1.6,3.042,14.48,.047,.016,6.91)
   for(const s of [-1,1]){
     shaft.box(concrete('#a58f78'),x+s*2.39,1.61,13.1325,.24,3.22,9.765)
     for(let j=0;j<7;j++){
       const z=8.8+j*1.4
       shaft.box(concrete(j%3?'#b3aa99':'#bdad94'),x+s*2.257,1.53,z,.025,3.053,1.391)
     }
     b(cap,x+s*2.235,2.88,13.107,.046,.09,9.63)
     b(light,x+s*2.228,2.935,13.107,.043,.018,9.63)
     for(let j=0;j<32;j++)b(wood,x+s*2.552,1.6,8.18+.31*j,.078,3.2,.26)
     b(frame,x+s*2.37,1.61,18.06,.31,3.22,.15)
   }
   b(frame,x,3.26,13.2,5.4,.15,10.91)
   b(frame,x,2.885,18.024,4.67,.66,.16)
   b(wood,x-1.1,1.28,18.022,2.2,2.56,.16)
   for(let j=0;j<16;j++)b(wood,x-2.14+.135*j,1.27,18.122,.086,2.54,.063)
   b(light,x+1.1,2.51,18.08,2.14,.043,.15)
   plaque(g,'↓   Level 05',x+1.11,2.876,18.11,2)
   plaque(g,'ROOF GARDEN',x+1.1,2.898,17.938,2.04,Math.PI)
 }
 for(const [x,z] of shadePosts){
   b(frame,x,1.48,z,.15,2.96,.15)
   b(cap,x,.13,z,.16,.26,.16)
   b(cap,x,2.852,z,.159,.079,.159)
 }
 for(const index of [0,2]){
   const [x,z]=lounges[index]
   for(const sign of [-1,1]){
     b(frame,x,2.98,z+sign*2.6,7.92,.17,.19)
     b(frame,x+sign*3.8,2.98,z,.15,.152,5.008)
     b(cap,x+sign*3.8,2.9,z,.076,.015,4.997)
     for(const side of [-1,1]){
       b(frame,x+side*3.512,2.611,z+sign*2.6,.083,.814,.094,0,0,side*.7854)
       b(cap,x+side*3.8,2.98,z+sign*2.702,.203,.124,.021)
     }
     b(light,x,2.89,z+sign*2.6,7.24,.014,.052)
   }
   for(let j=-19;j<=19;j++)b(wood,x+j*.197,3.167,z,.102,.22,5.82,0,0,.19)
 }
 // Keep each tree's original leaf UVs and bark phase fixed. A bed can
 // leave the view without rewriting thousands of instance matrices.
 const clock={value:0}
 const sprays=!archive&&typeof document!=='undefined'&&oliveSprays(clock)
 parent.userData.roofClock=clock
 beds.forEach((v,i)=>{
   const tree=new T.Group(),plants=kit(tree,true)
   planter(k,plants,...v,i,sprays)
   if(sprays)sprays.finish(tree)
   plants.finish()
   if(!archive){
     tree.userData.bedBounds=new T.Box3().setFromObject(tree).expandByScalar(.1)
     tree.userData.slabBase=rise[6]+roofHeight
   }
   g.add(tree)
 })
 for(const v of lounges)suite(k,...v)
 const [x,z,w,d]=plantRoom
 for(const s of [-1,1]){
   for(let j=0;j<18;j++){
     b(frame,x,.17+j*.124,z+s*d/2,w,.073,.131,0,.37)
     b(frame,x+s*w/2,.17+j*.124,z,.131,.073,d,0,0,.37)
   }
   for(let j=-2;j<=2;j++)b(cap,x+j*w*.25,1.18,z+s*d/2,.084,2.36,.18)
 }
 for(let j=-1;j<=1;j++){
   b('#85877c',x+3.55*j,.98,z,3.3,1.94,3.65)
   k.cyl(frame,x+3.55*j,2,z,2.35,.17,2.35)
   for(let l=-6;l<=6;l++)b(cap,x+3.55*j+l*.174,2.11,z,.037,.04,2.28)
 }
 shaft.finish()
 k.finish()
 if(!archive)g.userData.finishRoom={i:0,type:'terrace'}
 texture(g)
 if(!archive){
   indirectHall(lining,6,time,true)
   outdoorSun(g,lining)
 }
}
