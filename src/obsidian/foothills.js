import * as T from 'three'
import {valleyStream,valleyViews} from './valleyVisibility.js'

// All dimensions below are in district units. The grid begins at the
// survey boundary. The original island, roads and walk mesh stay intact.
const {sin,cos,abs,min,max}=Math
const smooth=T.MathUtils.smoothstep
const routes=[
 // axis, direction, centre, half width, lateral travel
 [0,1,9,2,10],[0,1,-28,1.5,-11],[0,-1,-28,1.5,12],
 [1,1,22,1.5,14],[1,-1,22,1.5,12],[1,-1,-19,1.5,-14]
]
const alignment=(at,bend,d)=>at+bend*smooth(d,4,43)
const grade=d=>d*d*.00142
function clearance(x,z){
 let gap=Infinity
 for(const [axis,sign,at,w,bend] of routes){
   const d=sign*(axis?z:x)-(axis?38:54)
   if(d<0||d>65)continue
   gap=min(gap,abs((axis?x:z)-alignment(at,bend,d))-w)
 }
 return gap
}

function height(x,z){
 const d=max(0,abs(x)-54,abs(z)-38)
 const ridges=.94+.27*sin(.042*x+.032*z)+.24*cos(.079*z-.032*x)
 const crags=sin(.136*x+.082*z)+.71*cos(.166*z-.06*x)+.43*sin(.27*z+.24*x)
 const hills=max(0,d*.177*ridges+crags*min(1.7,.15+d*.036))*smooth(d,1,18)
 // Hold the shoulders down through each bend and let the road
 // disappear into a cutting at the foot of the next rise.
 const cut=max(smooth(clearance(x,z),2,11),smooth(d,38,64))
 const y=T.MathUtils.lerp(grade(d),hills,cut)-.014
 // The inlet widens into open water beyond the two points. Carry
 // the contour away from the southern avenue as it leaves the survey.
 const east=-16-x+min(42,max(0,z-38)*.48)
 const north=z+3+min(16,max(0,-54-x)*.35)
 const inlet=min(east,north)+smooth(d,0,45)*(3.1*sin(.135*z)+3*cos(.105*x))
 const channel=min(inlet,97-d+5*sin(x*.097)+4*cos(z*.083))
 const bank=y*smooth(-channel,0,45)-.02
 return T.MathUtils.lerp(y,bank,smooth(d,0,26))-2.3*smooth(channel,0,5)
}

// Positions and surface parameters only. Share the vertices on the
// ground grid. Normals for the masonry are taken from the actual faces.
function batch(){
 const vertices=[],params=[],indices=[]
 function vertex(p,a){
   vertices.push(...p);params.push(...a)
   return vertices.length/3-1
 }
 function quad(a,b,c,d,info){
   const i=vertex(a,info)
   vertex(b,info);vertex(c,info);vertex(d,info)
   indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 function geometry(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   g.setAttribute('detail',new T.Float32BufferAttribute(params,4))
   g.setIndex(indices)
   g.computeBoundingBox()
   return g
 }
 return {indices,vertex,quad,geometry}
}

function terrain(land){
 function ticks(edge){
   const ticks=[]
   for(let i=0;i<edge;i+=2)ticks.push(i)
   for(let i=edge;i<edge+132;i+=i<edge+26?2:i<edge+65?4:6)ticks.push(i)
   return [...ticks.slice(1).reverse().map(x=>-x),...ticks]
 }
 const X=ticks(54),Z=ticks(38),stride=X.length,grid=[]
 for(const [j,z] of Z.entries())for(const [i,x] of X.entries()){
   const y=height(x,z)
   grid.push(y)
   const k=land.vertex([x,y,z],[0,(height(x-1,z)-height(x+1,z))*.5,(height(x,z-1)-height(x,z+1))*.5,0])
   if(!i||!j||x<=54&&x> -54&&z<=38&&z> -38)continue
   land.indices.push(k-stride-1,k-1,k,k,k-stride,k-stride-1)
 }
 for(const [axis,sign,at,w,bend] of routes){
   function point(d,s){
     const u=alignment(at,bend,d)+s,y=.1+grade(d)
     return axis?[u,y,sign*(38+d)]:[sign*(54+d),y,u]
   }
   for(let i=0;i<43;i++){
     const a=land.vertex(point(i,-w),[1,-w,i,w]),b=land.vertex(point(i,w),[1,w,i,w])
     if(i)land.indices.push(a-2,b-2,b,b,a,a-2)
   }
 }
 // Interpolate on the drawn triangle. Sampling the analytical field
 // here can leave roots above the ground near the edge of a cutting.
 return (x,z)=>{
   const i=X.findIndex(a=>a>x)-1,j=Z.findIndex(a=>a>z)-1,k=j*stride+i
   const u=(x-X[i])/(X[i+1]-X[i]),v=(z-Z[j])/(Z[j+1]-Z[j])
   return grid[k]*(1-max(u,v))+grid[k+stride+1]*min(u,v)+abs(u-v)*grid[k+(u>v?1:stride)]
 }
}

function hamlet(land,rng,x,z,w,h,d,yaw,tower,ground){
 const y=ground(x,z)+h
 const p=(u,v,t)=>[x+u*cos(yaw)-t*sin(yaw),y+v,z+u*sin(yaw)+t*cos(yaw)]
 const wall=[2,rng(),y,rng()],roof=[3,rng(),0,0]
 const pitch=tower?2.16:.38*d
 for(const s of [-1,1]){
   const face=(a,b,c,e)=>land.quad(a,b,c,e,wall)
   face(p(-w,0,s*d),p(w,0,s*d),p(w,-h-2,s*d),p(-w,-h-2,s*d))
   face(p(s*w,0,-d),p(s*w,0,d),p(s*w,-h-2,d),p(s*w,-h-2,-d))
   const W=w+.15,D=d+.15,m=tower?0:w*.54
   land.quad(p(-W,0,s*D),p(W,0,s*D),p(m,pitch,0),p(-m,pitch,0),roof)
   land.quad(p(s*W,0,-D),p(s*W,0,D),p(s*m,pitch,0),p(s*m,pitch,0),roof)
 }
}

// Only the distant ground needs this footprint map. At two samples per
// site unit, soft ellipses catch the sky occlusion below the tree line
// and projected crown shadows without another directional shadow pass.
function footprints(sun){
 const size=768,bytes=new Uint8Array(size*size).fill(255)
 function stamp(x,z,w,h,opacity){
   const u=x*2+size/2,v=z*2+size/2
   const left=max(0,Math.floor(u-w)),right=min(size-1,Math.ceil(u+w))
   const top=max(0,Math.floor(v-h)),bottom=min(size-1,Math.ceil(v+h))
   for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
     const a=1-((j-v)/h)**2-((i-u)/w)**2
     if(a>0){
       const k=j*size+i
       bytes[k]=max(28,bytes[k]*(1-opacity*a))
     }
   }
 }
 function shadow(x,z,width,h){
   stamp(x,z,width,width,.77)
   if(!sun)return
   const dist=h/max(sun.y,.3)
   for(let i=1;i<=5;i++){
     const k=dist*(.16+.124*i),w=width*(.69+.043*i)
     stamp(x-sun.x*k,z-sun.z*k,w,w,.51)
   }
 }
 const map=new T.DataTexture(bytes,size,size,T.RedFormat)
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return {map,shadow}
}

// Deterministic placement, independent of the order in which the user
// visits the floors. All of this runs once, before the first colour pass.
export function valleyGeometry(sun){
 const {map,shadow}=footprints(sun)
 let seed=341
 const rng=()=>(seed=seed*16807%2147483647)/2147483647
 const land=batch(),trees=batch(),lots=[]
 const ground=terrain(land)
 for(const [u,v] of [[-90,-50],[-27,-99],[68,-88],[96,-5],[53,86],[-77,152],[-172,47]]){
   for(let i=0;i<54;i++){
     const x=max(-177,u+(rng()-.5)*43),z=min(161,v+(rng()-.5)*32)
     const w=1.8+rng()*1.5,d=1.24+rng()*.88,h=1.65+rng()*1.58
     if(clearance(x,z)<5||ground(x,z)<.5||lots.some(([a,b])=>(x-a)**2+(z-b)**2<53))continue
     const yaw=.42*(rng()-.5)+Math.round(rng())*Math.PI*.5
     if(!i)hamlet(land,rng,x,z,1.06,7.6,1.06,yaw,true,ground)
     else hamlet(land,rng,x,z,w,h,d,yaw,false,ground)
     lots.push([x,z])
     shadow(x,z,w*3.1,h)
   }
 }
 function plant(x,z,d,shrub){
   const y=ground(x,z)
   if(y<-.19||clearance(x,z)<(shrub?.65:1.55)||lots.some(([a,b])=>(x-a)**2+(z-b)**2<10))return
   const mass=sin(.14*x+.086*z)+.65*cos(.125*z-.23*x)
   if(!shrub&&mass<-.76&&rng()<.69)return
   const conifer=!shrub&&rng()<(d>58?.83:.44)
   const id=Math.floor(rng()*8)+(conifer?0:8)
   const h=shrub?1.31+1.79*rng():(conifer?3.9:3.71)+(conifer?5.9:4.5)*rng()
   const width=h*(shrub?1.88:conifer?.88:1.19)*(.72+rng()*.51)
   shadow(x,z,width*(id<4?.81:id<8?.5:1.),h)
   const tint=rng()
   // Only the horizontal axis faces the eye. Each stem remains fixed to
   // the slope even in a reflected camera or under a high window.
   const k=trees.vertex([x,y-h*.15,z],[-width/2,0,id,tint])
   trees.vertex([x,y-h*.15,z],[width/2,0,id,tint])
   trees.vertex([x,y+h*.85,z],[width/2,1,id,tint])
   trees.vertex([x,y+h*.85,z],[-width/2,1,id,tint])
   trees.indices.push(k,k+1,k+2,k,k+2,k+3)
 }
 for(let i=0;i<8350;i++){
   const x=(rng()-.5)*348,z=(rng()-.5)*314,d=max(abs(x)-54,abs(z)-38)
   if(d>6)plant(x,z,d,false)
 }
 for(let i=0;i<2610;i++){
   const x=(rng()-.5)*151,z=(rng()-.5)*119,d=max(abs(x)-54,abs(z)-38)
   if(d>1.15)plant(x,z,d,true)
 }
 // Break up the straight join between cultivated turf and woodland.
 // Keep the banks and every road shoulder clear.
 for(let i=0;i<1410;i++){
   const k=i%4,sign=k<2?1:-1,r=rng(),d=.12+r*r*5.4
   const x=k%2?sign*(54+d):(rng()-.5)*109
   const z=k%2?(rng()-.5)*76:sign*(38+d)
   if(x< -16&&z> -3||sin(x*.48+z*.35)+cos(.113*x-.63*z)<-.77)continue
   plant(x,z,d,true)
 }
 const forest=trees.geometry()
 forest.boundingBox.expandByScalar(8)
 forest.boundingSphere=forest.boundingBox.getBoundingSphere(new T.Sphere())
 return {land:land.geometry(),forest,map}
}

const vertexShader=`
 attribute vec4 detail;
 varying vec3 site;
 varying vec4 data;
 varying vec2 variety;
 void main(){
   site=position;
   data=detail;
   variety=vec2(step(7.5,detail.z),step(0.,detail.x));
   #ifdef FOREST
     vec3 axis=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
     if(abs(cameraPosition.y)>60.){
       // At an aerial angle the near crowns would shrink to slivers.
       // Give the upper and lower portions of each crown depth. The
       // diagonal remains inside its original visibility radius.
       vec3 forward=vec3(axis.z,0.,-axis.x);
       float reach=mix(.22,.51,variety.x);
       site+=axis*(detail.x*sqrt(1.-reach*reach))
         +forward*(abs(detail.x)*reach*(2.*detail.y-1.));
     }else site+=axis*detail.x;
     vec2 cell=vec2(mod(detail.z,4.),3.-floor(detail.z*.25));
     data.xy=(cell+vec2(step(0.,detail.x),detail.y))*.25;
     data.z=detail.y;
   #endif
   gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
 }`

const fragmentShader=`
 uniform sampler2D grain,woodland,understory;
 uniform vec3 sunTint,hazeColor,sunDir;
 uniform float beamStrength,lightLevel,rain,cloud;
 varying vec3 site;
 varying vec4 data;
 varying vec2 variety;
 void main(){
   vec3 view=site-cameraPosition;
   float path=length(view);
   float cosine=max(0.,dot(view/path,sunDir));
   vec3 rgb;
   float beam,sky;
   vec3 emission=vec3(0.);
   #ifdef FOREST
     bool aerial=abs(cameraPosition.y)>60.;
     vec4 crown=texture2D(woodland,data.xy,aerial?-.85:0.);
     float edge=min(min(data.z,1.-data.z),min(variety.y,1.-variety.y));
     if(crown.a*smoothstep(.002,.047,edge)<.355)discard;
     vec2 n=crown.gb*2.-1.;
     vec3 N=vec3(n,sqrt(max(.0,1.-dot(n,n))));
     vec3 localSun=mat3(viewMatrix)*sunDir;
     float through=max(.0,-localSun.z)*(.2+.68*data.z);
     float sun=max(.0,dot(N,localSun))+.58*through;
     sky=(.32+.68*data.z)*(.24+.8*crown.r);
     beam=sun*(.16+.84*data.z)*(.19+1.6*crown.r);
     vec3 tint=mix(vec3(.033,.07,.036),vec3(.118,.132,.034),data.w);
     if(variety.x>.5)tint=mix(vec3(.058,.096,.029),vec3(.22,.192,.046),data.w*data.w);
     rgb=tint*(.27+crown.r*1.35);
     if(aerial){
       // Keep light and shadow between the branch ends visible as
       // the atlas is filtered down to a handful of texels.
       vec3 gaps=texture2D(grain,data.xy*2.7+data.w).rgb;
       float leaves=clamp(.65*crown.a+.47*gaps.b+.34*gaps.g,.32,1.28);
       sky*=1.67;
       beam+=.26*data.z;
       rgb*=vec3(.78,.93,1.41)*leaves*leaves;
     }
   #else
     vec3 fleck=texture2D(grain,site.xz*.067).rgb;
     vec3 field=texture2D(grain,site.xz*.0033).rgb;
     vec3 N=normalize(cross(dFdx(site),dFdy(site)));
     if(data.x<.5){
       N=normalize(vec3(data.y,1.,data.z)+.31*(fleck-.5));
       float rock=smoothstep(.33,.79,1.-N.y+.18*field.g+.21*(fleck.r-.5));
       float pasture=smoothstep(.34,.85,field.r*.74+field.b*.26);
       rgb=mix(vec3(.043,.071,.021),vec3(.212,.211,.072),pasture);
       rgb=mix(rgb,vec3(.098,.089,.073),rock);
       rgb=mix(vec3(.102,.087,.063),rgb,smoothstep(-.6,.15,site.y));
       rgb*=.52+.58*fleck.b+.46*field.g;
       if(abs(cameraPosition.y)>60.){
         float edge=max(abs(site.x)-54.,abs(site.z)-38.);
         float pastureEdge=smoothstep(.0,13.,edge+7.*(fleck.r-.5));
         rgb=mix(vec3(.156,.152,.057)*(.48+.84*field.r+.27*fleck.g),rgb,pastureEdge);
       }
     }else if(data.x<1.5){
       N=vec3(0.,1.,0.);
       float offset=abs(data.y);
       vec2 pixel=max(fwidth(data.yz),vec2(.0001));
       float stripe=1.-smoothstep(.0,.033+pixel.x,abs(data.w-offset-.23));
       stripe*=min(1.,.066/pixel.x);
       float dash=(1.-smoothstep(.0,.048+pixel.x,offset))*min(1.,.096/pixel.x);
       dash*=1.-smoothstep(.47,.59,abs(mod(data.z,2.)-1.));
       rgb=vec3(.055,.058,.061)*(.6+.82*fleck.b)+vec3(.39,.38,.35)*max(stripe,dash);
     }else if(data.x<2.5){
       float u=dot(site.xz,vec2(N.z,-N.x)),v=data.z-site.y;
       vec2 tile=vec2(u*.8+data.y,v*.625);
       vec2 win=abs(fract(tile)-.5);
       vec2 width=max(fwidth(tile)*.55,vec2(.011));
       vec2 opening=1.-smoothstep(vec2(.193,.221)-width,vec2(.193,.221)+width,win);
       float pane=opening.x*opening.y;
       rgb=mix(vec3(.31,.158,.076),vec3(.66,.592,.44),data.y);
       rgb=mix(rgb,vec3(.039,.043,.039),pane)*(.22+.78*smoothstep(.0,.43,v));
       float lamp=fract(dot(floor(tile),vec2(.713,.471))+data.w);
       emission=vec3(1.,.51,.132)*pane*step(.61,lamp)*(1.-smoothstep(.28,.92,lightLevel));
     }else{
       rgb=mix(vec3(.126,.071,.045),vec3(.39,.136,.057),data.y)*(.71+.54*fleck.g);
     }
     float light=texture2D(understory,site.xz/384.+.5).r;
     light=mix(light,1.,step(1.5,data.x));
     sky=(.63+.37*max(0.,N.y))*(.32+.68*light);
     beam=max(0.,dot(N,sunDir))*light;
   #endif
   vec3 diffuse=rgb*(vec3(.29,.352,.429)*sky*lightLevel+beam*sunTint*beamStrength);
   vec3 lit=diffuse*(1.-.39*rain)+emission;
   // Mist settles at the waterline and scatters more towards the sun.
   float density=.0022+.005*cloud+.009*rain+.0012*(1.-smoothstep(.32,.54,sunDir.y));
   // In the aerial survey the camera is high above the aerosol layer.
   // Use horizontal distance from town instead of the full slant range.
   if(abs(cameraPosition.y)>60.)path=length(site.xz)*.76;
   if(cameraPosition.y>60.)density*=.73;
   float depth=max(.0,path-9.)*density*exp2(-max(.0,site.y)*.028);
   vec3 mist=hazeColor*(.26+.28*lightLevel)*(1.-.48*rain);
   mist+=sunTint*beamStrength*(.54*pow(cosine,7.));
   gl_FragColor=vec4(mix(lit,mist,1.-exp2(-depth)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`

export function foothills(scene,env){
 const streams=[]
 const {land,forest,map}=valleyGeometry(env.beamStrength.value>.2?env.sunDir.value:null)
 const texture=new T.TextureLoader().load('/finishes/woodland.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))
 for(const g of [land,forest]){
   const woods=g===forest
   const material=new T.ShaderMaterial({
     uniforms:{...env,woodland:{value:texture},understory:{value:map}},defines:woods?{FOREST:1}:{},
     side:T.DoubleSide,vertexShader,fragmentShader
   })
   material.addEventListener('dispose',()=>woods?texture.dispose():map.dispose())
   const mesh=new T.Mesh(g,material)
   mesh.layers.enable(1)
   mesh.renderOrder=woods?13:12
   mesh.name=woods?'Mountain forest':'Foothills'
   scene.add(mesh)
   streams.push(valleyStream(mesh,woods))
 }
 valleyViews(scene,streams)
}
