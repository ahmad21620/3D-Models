import * as T from 'three'

// Project the actual mullion spacing into room coordinates. This works
// inside the enclosed walk model too, where a solid roof blocks the sun.
export function daylight(root,q,time,walking=false,lights=[]){
 const hasGlass=q.i!==0&&!q.open&&!['gallery','foyer','forum','garage'].includes(q.type)&&q.name!=='Lounge'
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
 root.traverse(mesh=>{
   const mat=mesh.material
   if(!mat?.isMeshStandardMaterial)return
   if(mat.userData.sunHour){
     mat.userData.sunHour.value=time
     return
   }
   mat.userData.sunHour=daylightHour
   const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+'-daylit'
   mat.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     Object.assign(s.uniforms,{bulbs:{value:bulbs},bulbColor:{value:colors},aim:{value:aim},lampCount:{value:lamps.length},roomOrigin:{value:origin},roomTurn:{value:rotation},
       roomSpan:{value:span},sunHour:daylightHour,glazed:{value:+hasGlass}})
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
       uniform vec2 roomOrigin,roomSpan;
       uniform mat2 roomTurn;
       uniform float sunHour,glazed;
     `+s.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 floorPos=roomTurn*(daylightPos.xz-roomOrigin);
       float depth=max(0.,floorPos.y+.5*roomSpan.y);
       float altitude=sunHour<.5?.52:sunHour<1.5?1.27:.375;
       float az=sunHour<.5?.49:sunHour<1.5?.15:-.48;
       float height=daylightPos.y+depth*altitude;
       float horizontal=floorPos.x+depth*az+roomSpan.x*.5;
       float grid=roomSpan.x/ceil(roomSpan.x/1.55);
       float penumbra=.026+.035*depth;
       float line=abs(fract(horizontal/grid+.5)-.5)*grid;
       float light=smoothstep(.03,.055+penumbra,line)*smoothstep(.018,.04+penumbra,abs(height-2.398));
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
       outgoingLight*=1.-.43*wallContact;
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
