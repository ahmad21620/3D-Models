import * as T from 'three'
import {scale} from './site'

export const axes=[
 [true,9,-21,54,4,[-19,22]], [true,-28,-54,54,3,[-19,22]],
 [false,-19,-38,25,3,[-28,9]], [false,22,-38,38,3,[-28,9]]
]
const half=(across,value)=>across||value!==9?1.5:2
function runs(across,start,end,crossings,extra){
 const spans=[]
 for(const value of crossings){
   const h=half(across,value)+extra
   if(value-h>start+.07)spans.push([start,value-h])
   start=value+h
 }
 if(end>start+.07)spans.push([start,end])
 return spans
}
export function streetHeight(x,z){
 let pavement=0
 for(const [across,at,lo,hi,width,junctions] of axes){
   const t=across?x:z,d=Math.abs((across?z:x)-at)-width/2
   if(t<lo||t>hi)continue
   if(d<=0)return .1
   if(d<.516&&junctions.every(v=>Math.abs(t-v)>half(across,v)))pavement=.181
 }
 return pavement
}
export function streets(root){
 const kerbs=[],flags=[]
 for(const [across,at,lo,hi,width,crossings] of axes){
   const h=width*.5
   // The transverse roads own the intersections. No raised paint geometry
   // or overlapping planes at the crossing.
   for(const [a,b] of across?[[lo,hi]]:runs(false,lo,hi,crossings,0)){
     const mid=(a+b)*.5
     const g=new T.BoxGeometry(b-a,.1,width)
     const coords=[]
     for(let i=0;i<g.attributes.position.count;i++)
       coords.push(g.attributes.position.getX(i)+mid,g.attributes.position.getZ(i),h,Number(across))
     g.setAttribute('alignment',new T.Float32BufferAttribute(coords,4))
     const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:'#525552'}))
     mesh.name='asphalt'
     mesh.position.set(across?mid:at,.05,across?at:mid)
     mesh.rotation.y=across?0:-Math.PI/2
     mesh.receiveShadow=true
     root.add(mesh)
   }
   for(const [a,b] of runs(across,lo,hi,crossings,.518)){
     const count=Math.ceil((b-a)/.642),step=(b-a)/count
     for(const sign of [-1,1]){
       const place=(rows,t,length,d,w,y,height)=>{
         const x=across?t:at+sign*d,z=across?at+sign*d:t
         const angle=across?(sign===1?0:Math.PI):sign*Math.PI*.5
         rows.push([x,y,z,angle,length,height,w])
       }
       for(let j=0;j<count;j++){
         const t=a+step*(j+.5)
         place(kerbs,t,step-.0018,h+.046,.092,.091,.18)
       }
       // The precast panels have their own joints in the survey. Make a
       // continuous bed underneath, including the recess between kerbs.
       place(flags,(a+b)*.5,b-a,h+.304,.424,.09,.18)
       place(kerbs,(a+b)*.5,b-a,h+.049,.078,.083,.162)
     }
   }
 }
 // Return the kerb around the corners without overlapping the cross street.
 for(const x of [-19,22])for(const z of [-28,9])for(const i of [-1,1])for(const j of [-1,1]){
   const X=x+i*1.5,Z=z+j*(z===9?2:1.5)
   kerbs.push([X+i*.259,.091,Z+j*.046,j>0?0:Math.PI,.516,.18,.092])
   kerbs.push([X+i*.046,.091,Z+j*.305,i*Math.PI/2,.424,.18,.092])
   flags.push([X+i*.305,.09,Z+j*.305,0,.423,.18,.423])
 }
 for(const [name,rows] of [['kerb',kerbs],['flags',flags]]){
   // A real nose and back arris keep the light line continuous at grazing angles.
   const s=new T.Shape()
   s.moveTo(-.5,-.5);s.lineTo(.5,-.5);s.lineTo(.5,.464);s.lineTo(.436,.5)
   s.lineTo(-.402,.5);s.lineTo(-.475,.463);s.lineTo(-.5,.399);s.closePath()
   const g=name==='kerb'?new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(-Math.PI/2):new T.BoxGeometry()
   const m=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:'#ddd6c9'}),rows.length)
   const transform=new T.Object3D()
   rows.forEach(([x,y,z,angle,l,h,d],j)=>{
     transform.position.set(x,y,z);transform.rotation.y=angle
     transform.scale.set(l,h,d);transform.updateMatrix()
     m.setMatrixAt(j,transform.matrix)
   })
   m.name=name
   m.userData.siteRun=8
   // The aggregate pattern travels with each stone after view culling.
   const IDs=rows.length<=65536?Uint16Array:Float32Array
   g.setAttribute('segmentID',new T.InstancedBufferAttribute(IDs.from(rows,(_,i)=>i),1))
   m.receiveShadow=true
   root.add(m)
 }
}

const maps={}
let loading,users=0
export function prepareStreets(){
 return loading??=Promise.all(['mix','kerb','flags'].map(async key=>{
   const fallback=new T.DataTexture(new Uint8Array([128,128,128,207]),1,1)
   fallback.needsUpdate=true
   maps[key]={value:fallback}
   try{
     const t=await new T.TextureLoader().loadAsync('/finishes/'+key+'.webp')
     t.wrapS=t.wrapT=T.RepeatWrapping
     t.anisotropy=4
     maps[key].value=t;fallback.dispose()
     window.dispatchEvent(new Event('vesper:finish-ready'))
   }catch{console.warn('Missing street scan',key)}
 }))
}
export function streetMaps(env){
 prepareStreets()
 users++
 Object.assign(env,{aggregate:maps.mix,castStone:maps.kerb,paver:maps.flags})
 return ()=>{if(!--users)for(const m of Object.values(maps))m.value.dispose()}
}

export function hardscape(mat,kerb,env){
 mat.customProgramCacheKey=()=>kerb?'cast-kerb':'flagstone'
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,env)
   s.vertexShader='attribute float segmentID; varying vec3 siteP; varying vec3 segment;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     siteP=(instanceMatrix*vec4(transformed,1.)).xyz;
     segment=vec3(position.x,position.z,fract(segmentID*.33843));`)
   s.fragmentShader='varying vec3 siteP; varying vec3 segment; uniform sampler2D castStone,paver,grain,cover; uniform float rain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 axis=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
     vec2 world=axis.y>.71?siteP.xz:vec2(siteP.x+siteP.z,-siteP.y);
     vec4 scan=texture2D(${kerb?'castStone':'paver'},world/${kerb?1.23*scale:1.8*scale}+segment.z);
     vec3 deposits=texture2D(grain,world*.134).rgb;
     float stain=.71*deposits.g+.29*deposits.b;
     float shade=texture2D(cover,siteP.xz/vec2(108.,76.)+.5).r;
     float f=1.-smoothstep(.0,.062,.5-abs(segment.x));
     float side=1.-smoothstep(.0,.078,.5-abs(segment.y));
     diffuseColor.rgb=vec3(.314,.303,.276)*scan.r*2.*(.59+.48*stain+.22*segment.z);
     diffuseColor.rgb*=(.43+.57*smoothstep(.09,.182,siteP.y+.014*(deposits.b-.5)))*(1.-.29*shade-.22*rain);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.62,.49),side*stain);
     diffuseColor.rgb*=1.-${kerb?'.24*f+.12*side':'.16*side'};
   `).replace('#include <roughnessmap_fragment>','float roughnessFactor=.32+.58*scan.a-.29*rain;')
     .replace('#include <normal_fragment_maps>',`
       vec2 slope=(scan.gb-.5)*.85;
       normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));`)
 }
}
