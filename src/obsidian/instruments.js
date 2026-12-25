import * as T from 'three'
import {finish,finishes} from './finishLibrary'
import {plans} from './plans'

// One drawing sheet per monitor style, shared across every desk. Use the actual
// room dimensions and placements so the drawings match the occupied storey.
const sheets=new Map()
function sheet(style){
 if(sheets.has(style))return sheets.get(style)
 const c=document.createElement('canvas')
 c.width=640;c.height=360
 const ctx=c.getContext('2d')
 const light=style===2
 const paper=light?'#e4e0d6':'#14232d',line=light?'#3b5860':'#b0c9cd',accent=light?'#ae673d':'#e2af7d'
 const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 const label=(x,y,text,size,color=line)=>{
   ctx.font='500 '+size+'px Arial'
   ctx.fillStyle=color
   ctx.fillText(text,x,y)
 }
 box(0,0,640,360,paper)
 box(0,0,640,34,'#0e161a')
 label(17,23,'V E S P E R    /    OBSIDIAN',14,'#eeeeea')
 label(521,22,'STUDIO   03',12,'#b3c9c9')
 for(let x=14;x<640;x+=17)for(let y=53;y<344;y+=17)box(x,y,1,1,line)
 if(style===3){
   label(25,77,'Facade study',22)
   for(let j=0;j<6;j++){
     const w=j<2?321:j===5?480:528
     box(39,308-j*35,w,5,line)
     for(let i=0;i<w-19;i+=20){
       box(39+i,277-j*35,2,31,line)
       if((i/20+3*j)%7<2)box(43+i,280-j*35,14,25,accent)
     }
   }
 }else{
   const level=style===1?1:style===2?5:3
   const scale=level===1?5.4:5.1
   label(22,67,'Floor plan   /   '+String(level).padStart(2,'0'),16)
   for(const q of plans[level]){
     ctx.save()
     ctx.translate(26+q.x*scale,86+q.z*scale)
     ctx.rotate(-q.a)
     ctx.strokeStyle=line;ctx.lineWidth=1.6
     const w=q.w*scale,d=q.d*scale
     ctx.strokeRect(-w/2,-d/2,w,d)
     if(q.type==='meeting')box(-w/2+2,-d/2+2,w-4,d-4,accent)
     else if(!q.open)for(let k=6;k<w-2;k+=9)box(k-w/2,-d/2+5,6,3,line)
     ctx.restore()
   }
   label(417,70,'Daylight study',17)
   for(let j=0;j<13;j++){
     const h=12+86*Math.sin((j+.2)*.24)
     box(419+j*14,201-h,10,h,j===6?accent:line)
   }
   for(let j=0;j<4;j++){
     label(417,236+j*25,['North studio','Conference','Gallery','Lounge'][j],13)
     box(508,229+j*25,97,5,'#465b60')
     box(508,229+j*25,[56,89,71,43][j],5,accent)
   }
 }
 box(0,349,640,11,accent)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 sheets.set(style,map)
 return map
}

export function workstationScreen(style){
 const material=new T.MeshBasicMaterial({map:sheet(style>=4?3:style).clone()})
 if(style>=4){
   material.map.repeat.x=1/3
   material.map.offset.x=(style-4)/3
 }
 material.map.needsUpdate=true
 return material
}

export function glassware(){
 const {ior,rough}=finishes[finish.glass]
 const f0=((ior-1)/(ior+1))**2
 return new T.ShaderMaterial({
   userData:{finishID:finish.glass,ior,rough},
   uniforms:{f0:{value:f0}},
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    varying vec3 eye,n;
    varying float height,water;
    void main(){
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
      mat3 axes=mat3(instanceMatrix);
    vec3 scale2=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
    n=normalize(normalMatrix*axes*(normal/scale2));
      eye=-mv.xyz;
      height=position.y+.5;
      water=.42+.31*fract(float(gl_InstanceID)*.617);
      gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform float f0;
    varying vec3 eye,n;
    varying float height,water;
    void main(){
      vec3 N=normalize(n),V=normalize(eye);
      float rim=mix(f0,1.,pow(1.-abs(dot(N,V)),5.));
      float stripe=pow(abs(dot(reflect(-V,N),normalize(vec3(.78,.05,.62)))),10.);
      float surface=1.-smoothstep(.0,.034,abs(height-water));
      float wet=1.-smoothstep(water,water+.01,height);
      vec3 shine=vec3(.39,.61,.69)*(.6+.4*wet)+vec3(.64,.62,.54)*(stripe+rim+surface);
      gl_FragColor=vec4(shine,min(.94,.028+.052*wet+.64*rim+.38*stripe+.25*surface));
      #include <colorspace_fragment>
    }`
 })
}
