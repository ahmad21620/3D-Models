import {hasWindow,glazing,rearPlane} from './enclosure'
import {bounce} from './bounce'
import * as T from 'three'

// Project the actual mullion spacing into room coordinates. This works
// inside the enclosed walk model too, where a solid roof blocks the sun.
export function daylight(root,q,time,walking=false,lights=[]){
 const hasGlass=hasWindow(q)
 const face=rearPlane(q)
 const aperture=new T.Vector2(face?.center??-q.d/2,face?-Math.tan(face.yaw):0)
 const origin=walking?new T.Vector2(q.x,q.z):new T.Vector2()
 const cs=walking?Math.cos(q.a):1,sn=walking?Math.sin(q.a):0
 const rotation=new T.Matrix2(cs,-sn,sn,cs)
 const span=new T.Vector2(q.w,q.d)
 const daylightHour={value:time}
 // The GPU receives a fixed set of uniforms, independent of which
 // room the camera occupies. Each surface evaluates only its own lamps.
 const lamps=lights.filter(l=>l.on&&l.b).slice(0,16)
 const bulbs=[],colors=[],aim=[]
 for(let i=0;i<16;i++){
   const l=lamps[i]
   bulbs.push(l?new T.Vector4(l.x,l.y+(l.p===5?.23:0)-.1,l.z,l.b*(l.p===5?.0028:.062)):new T.Vector4())
   colors.push(l?new T.Color('#ffb976').lerp(new T.Color('#c9e6ff'),(l.k-2000)/4500):new T.Color())
   aim.push(l?new T.Vector3(Math.tan(l.a*Math.PI/180),-1,Math.tan((l.pitch||0)*Math.PI/180)).normalize():new T.Vector3())
 }
 let indirect
 root.traverse(mesh=>{
   const mat=mesh.material
   if(!mat?.isMeshStandardMaterial)return
   if(mat.userData.sunHour){
     mat.userData.sunHour.value=time
     if(!indirect){
       indirect=mat.userData.transfer
       indirect.value.dispose()
       indirect.value=bounce(q,lamps,bulbs,colors,time,hasGlass)
     }
     return
   }
   if(!indirect){
     indirect={value:bounce(q,lamps,bulbs,colors,time,hasGlass)}
     mat.addEventListener('dispose',()=>indirect.value.dispose())
   }
   mat.userData.sunHour=daylightHour
   mat.userData.transfer=indirect
   const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+(walking?'-baked':'-daylit')
   mat.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     if(walking){
       // The enclosed rooms already have aperture and luminaire fields.
       // Avoid a second full PBR evaluation and PCF sun lookup behind the roof.
       const start=s.fragmentShader.indexOf('#include <lights_physical_fragment>')
       const end=s.fragmentShader.indexOf('#include <opaque_fragment>',start)
       if(start!==-1&&end>start)s.fragmentShader=s.fragmentShader.slice(0,start)+`
         vec3 facingWorld=inverseTransformDirection(normal,viewMatrix);
         float skyWeight=.5+.5*facingWorld.y;
         vec3 indirect=mix(vec3(.19,.137,.097),vec3(.43,.48,.54),skyWeight);
         float factor=sunHour<.5?1.06:sunHour<1.5?1.32:sunHour<2.5?.96:.32;
         vec3 outgoingLight=diffuseColor.rgb*indirect*factor*(1.-.52*finishMetal);
       `+s.fragmentShader.slice(end)
     }
     Object.assign(s.uniforms,{irradianceMap:indirect,bulbs:{value:bulbs},bulbColor:{value:colors},aim:{value:aim},lampCount:{value:lamps.length},roomOrigin:{value:origin},roomTurn:{value:rotation},
       roomSpan:{value:span},opening:{value:aperture},sunHour:daylightHour,glazed:{value:+hasGlass}})
     s.vertexShader='varying vec3 daylightPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       #ifdef USE_INSTANCING
        daylightPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
       #else
        daylightPos=(modelMatrix*vec4(transformed,1.)).xyz;
       #endif`)
     s.fragmentShader=`
       varying vec3 daylightPos;
       uniform vec4 bulbs[16]; uniform vec3 bulbColor[16],aim[16]; uniform int lampCount;
       uniform vec2 roomOrigin,roomSpan,opening;
       uniform mat2 roomTurn;
       uniform sampler2D irradianceMap;
       uniform float sunHour,glazed;
     `+s.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 floorPos=roomTurn*(daylightPos.xz-roomOrigin);
       float depth=max(0.,floorPos.y-opening.x-opening.y*floorPos.x);
       float altitude=sunHour<.5?.52:sunHour<1.5?1.27:.375;
       float az=sunHour<.5?.49:sunHour<1.5?.15:-.48;
       float height=daylightPos.y+depth*altitude;
       float horizontal=floorPos.x+depth*az+roomSpan.x*.5;
       float grid=roomSpan.x/ceil(roomSpan.x/${glazing.bay});
       float penumbra=.033+.049*depth;
       float line=abs(fract(horizontal/grid+.5)-.5)*grid;
       float light=smoothstep(.03,.055+penumbra,line)*smoothstep(.018,.04+penumbra,abs(height-${glazing.transom}));
       light*=smoothstep(.4,.46,height)*(1.-smoothstep(2.98,3.08,height));
       light*=smoothstep(0.,penumbra,min(horizontal,roomSpan.x-horizontal))*glazed;
       vec3 N=inverseTransformDirection(normal,viewMatrix);
       vec2 heading=roomTurn*N.xz;
       float lambert=max(0.,dot(vec3(heading,N.y),normalize(vec3(az,-1.,altitude))));
       vec3 beam=sunHour<1.5?vec3(1.42,1.22,.93):vec3(1.94,.97,.37);
       float day=1.-step(2.5,sunHour);
       float cove=smoothstep(.88,1.,floorPos.x/(roomSpan.x*.5))*exp(-abs(daylightPos.y-2.93)*3.);
       float perimeter=min(roomSpan.x*.5-abs(floorPos.x),roomSpan.y*.5-abs(floorPos.y));
       float wallContact=exp(-max(0.,perimeter)*5.)*exp(-max(0.,daylightPos.y)*5.);
       vec3 transfer=texture2D(irradianceMap,floorPos/roomSpan+.5).rgb;
       float y=daylightPos.y;
       float cornice=exp(-abs(3.21-y)*4.8);
       float edge=exp(-max(0.,perimeter)*3.2);
       float occlusion=1.-.48*wallContact-.25*edge*cornice;
       outgoingLight*=.79+.1*day;
       outgoingLight+=diffuseColor.rgb*transfer*(.53-.42*N.y);
       // Cove and gallery wall wash. Keep the beam on the actual wall plane.
       float lateral=max(0.,roomSpan.x*.5+floorPos.x);
       float wash=exp(-lateral*3.1-abs(y-2.27)*1.48)*(1.-smoothstep(.2,.5,abs(floorPos.y)/roomSpan.y));
       outgoingLight+=diffuseColor.rgb*vec3(.95,.59,.31)*wash;
       vec3 reflected=reflect(-normalize(vViewPosition),normal);
       vec3 R=inverseTransformDirection(reflected,viewMatrix);
       vec2 Rlocal=roomTurn*R.xz;
       float sheet=glazed*day*smoothstep(.35,.91,-Rlocal.y)*smoothstep(-.1,.3,R.y);
       outgoingLight+=vec3(.64,.82,1.)*sheet*(finishMetal*.34+.13*(1.-finishRough));
       outgoingLight*=occlusion;
       outgoingLight+=diffuseColor.rgb*(beam*light*lambert*day+.64*glazed*day*exp(-depth*.43)*vec3(.48,.75,1.)+cove*vec3(.84,.47,.21));
       for(int l=0;l<lampCount;l++){
         vec3 delta=bulbs[l].xyz-vec3(floorPos.x,daylightPos.y,floorPos.y);
         float d2=max(.27,dot(delta,delta));
         vec3 dir=normalize(delta);
         float cone=smoothstep(.55,.925,dot(-dir,aim[l]));
         float facingLamp=max(0.,dot(vec3(heading.x,N.y,heading.y),dir));
         outgoingLight+=bulbColor[l]*diffuseColor.rgb*(bulbs[l].w*cone*facingLamp/(d2+.18));
       }
       #include <opaque_fragment>`)
   }
   mat.needsUpdate=true
 })
}
