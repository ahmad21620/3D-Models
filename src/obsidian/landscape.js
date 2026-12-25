import * as T from 'three'
import {datum,districtToFloorGLSL} from './site'
import {meadowMaterial,retainGround} from './turf'
import {grow} from './sward'
import {foliageLight} from './foliage'
import {reflections} from './water'

// One tile of periodic value noise, shared by the road, meadow and ripple shaders.
function grainMap(){
  const N=256, bytes=new Uint8Array(N*N*4)
  let seed=942
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(const [c,size] of [16,32,128].entries()){
    const data=Float32Array.from({length:size*size},rand)
    const at=(x,y)=>data[y%size*size+x%size]
    for(let i=0;i<N*N;i++){
      const u=(i%N)*size/N,v=Math.floor(i/N)*size/N,x=Math.floor(u),y=Math.floor(v)
      const fx=T.MathUtils.smoothstep(u-x,0,1),fy=T.MathUtils.smoothstep(v-y,0,1)
      bytes[4*i+c]=255*((1-fy)*((1-fx)*at(x,y)+fx*at(x+1,y))+fy*((1-fx)*at(x,y+1)+fx*at(x+1,y+1)))
      bytes[4*i+3]=255
    }
  }
  const map=new T.DataTexture(bytes,N,N)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.needsUpdate=true
  return map
}

function asphalt(env,mirror){
  const mat=new T.MeshStandardMaterial({roughness:.92})
  mat.customProgramCacheKey=()=> 'streets'
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,env,{mirrorVP:mirror.matrix,reflectTex:mirror.reflect})
    s.vertexShader='varying vec3 groundPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      groundPos=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader=`
      uniform sampler2D grain,reflectTex,cover;
      uniform mat4 mirrorVP;
      uniform float rain,time,cloud;
      varying vec3 groundPos;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=groundPos.xz;
      vec3 n=texture2D(grain,p*.027).rgb;
      vec3 fine=texture2D(grain,p*.129).rgb;
      float shade=texture2D(grain,p*.006+time*.0018).r;

        vec3 chips=texture2D(grain,p*.57).rgb;
        float crack=(1.-smoothstep(.001,.018,abs(fine.r+.061*chips.g-.53)))*smoothstep(.58,.8,n.g);
        float lane=min(min(abs(p.x+19.),abs(p.x-22.)),min(abs(p.y-9.),abs(p.y+28.)));
        float wear=smoothstep(.04,.23,abs(abs(lane-.76)-.45)+.06*chips.r);
        float grit=.39+.56*chips.b+.52*chips.g-.29*crack;
        float canopyMask=texture2D(grain,p*.014).g;
        float dapples=smoothstep(.22,.62,canopyMask*.68+n.g*.22+fine.r*.10);
        float canopy=texture2D(cover,p/vec2(108.,76.)+.5).r;
        float gaps=smoothstep(.42,.64,.41*n.g+.37*fine.r+.22*chips.g);
        grit*=mix(.63,1.,dapples)*mix(1.,.28+.59*gaps,canopy*(1.-cloud*.7));
        vec2 patchUV=vec2(p.x+p.y*.04,p.y-p.x*.04);
        vec2 edgeDist=abs(fract(patchUV*vec2(.17,.37))-.5);
        float repair=smoothstep(.62,.67,texture2D(grain,floor(patchUV*vec2(.17,.37))*.061).g);
        grit*=1.-repair*(.19+.23*smoothstep(.47,.5,max(edgeDist.x,edgeDist.y)));
        float puddle=smoothstep(.47,.81,n.r+.16*n.g-.09)*rain;
        diffuseColor.rgb=vec3(.048,.052,.059)*(.67+.13*fine.g+.34*fine.b+.18*n.r)*grit*(.76+.24*wear)*(1.-puddle*.54);
      diffuseColor.rgb*=.78+.36*shade;
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec4 projected=mirrorVP*vec4(p.x,-groundPos.y,p.y,1.);
      vec2 uvWet=projected.xy/max(.001,projected.w)*.5+.5;
      vec4 wet=texture2D(reflectTex,uvWet+.008*(fine.rg-.5));
      float skySheen=pow(1.-clamp(normalize(cameraPosition-groundPos).y,0.,1.),4.);
      outgoingLight+=vec3(.012,.019,.027)*skySheen*(.4+fine.g)*(1.-canopy*.74);
      outgoingLight=mix(outgoingLight,wet.rgb+vec3(.31,.41,.5)*(1.-wet.a),puddle*.32);
      #include <opaque_fragment>`)
  }
  return mat
}

function rainfall(scene,env){
  const geom=new T.BufferGeometry(),lines=[]
  for(let i=0;i<2200;i++){
    const x=Math.random()*105-52.5,y=Math.random()*17,z=Math.random()*74-37
    lines.push(x,y,z,x,y,z)
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:env,
    vertexShader:`
      uniform float time;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-time*14.,17.)+.68*float(gl_VertexID%2);
        p.x+=p.y*.19;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float rain;
      void main(){gl_FragColor=vec4(.8,.87,.94,.33*rain);}`
  })
  const rain=new T.LineSegments(geom,mat)
  rain.userData.skipMirror=true
  scene.add(rain)
  return rain
}

// Instance colors distinguish the cooler glazing from warm stone and wood.
function finishes(material,env){
  material.customProgramCacheKey=()=> 'village-finish'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,env)
    s.vertexShader='varying vec3 sitePos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      sitePos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader='varying vec3 sitePos; uniform sampler2D grain,horizon,paver; uniform vec3 sunDir; uniform float cloud,rain,beamStrength;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 siteNormal=normalize(cross(dFdx(sitePos),dFdy(sitePos)));
      vec2 uvSite=abs(siteNormal.y)>.7?sitePos.xz:vec2(sitePos.x+sitePos.z,sitePos.y);
      vec3 fleck=texture2D(grain,uvSite*.133).rgb;
      float glaze=step(diffuseColor.r+.012,diffuseColor.b);
      if(abs(sitePos.y-.10)<.005 && diffuseColor.r>.75){
        vec3 wear=texture2D(grain,sitePos.xz*.61).rgb;
        diffuseColor.rgb*=.32+.59*smoothstep(.22,.62,wear.b*fleck.g+.14)-rain*.21;
      }
      if(glaze>.5){
        vec3 eyeDir=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-sitePos);
        vec3 reflected=reflect(-eyeDir,siteNormal);
        float band=smoothstep(.05,.46,reflected.y+.07*fleck.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.31,.39),band*.63);
        vec3 skyColor=mix(vec3(.82,.59,.36),vec3(.11,.34,.58),band);
        float sunSpot=pow(max(0.,dot(reflected,sunDir)),128.);
        vec2 skyUv=vec2(.26+.72*abs(fract(atan(reflected.z,reflected.x)*.31831+.56)*2.-1.),clamp(.337+reflected.y*.91,.06,.85));
        vec3 landscape=texture2D(horizon,skyUv).rgb;
        float reflectance=.34+.6*pow(1.-abs(dot(eyeDir,siteNormal)),3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(landscape,skyColor,.16+.25*cloud),reflectance);
        diffuseColor.rgb+=landscape*.14;
        diffuseColor.rgb+=vec3(1.,.79,.52)*sunSpot*beamStrength*(1.-cloud);
      }else{
        diffuseColor.rgb*=.78+.18*fleck.g+.24*fleck.b;
        if(diffuseColor.r>diffuseColor.g*1.35){
          vec3 grainWood=texture2D(grain,uvSite*vec2(.86,.053)).rgb;
          diffuseColor.rgb*=.33+grainWood.g*.78+.51*grainWood.b;
        }
        if(abs(siteNormal.y)>.95 && sitePos.y<.3 && diffuseColor.r>.49){
          vec2 course=sitePos.xz*vec2(1.05,1.95);
          course.x+=.5*mod(floor(course.y),2.);
          vec2 seam=abs(fract(course)-.5);
          float variation=texture2D(grain,floor(course)*.057).r;
          vec3 mineral=texture2D(paver,sitePos.xz*vec2(.79,1.26)+variation*.6).rgb;
          vec2 aa=max(fwidth(sitePos.xz)*vec2(1.05,1.95),vec2(.002));
          vec2 joint=smoothstep(.494-aa*.5,.498+aa*.5,seam);
          diffuseColor.rgb*=mix(vec3(.39,.42,.46),vec3(1.08),min(vec3(1.),mineral*1.04))*(.75+variation*.35);
          diffuseColor.rgb*=1.-.55*max(joint.x,joint.y)/(1.+max(aa.x,aa.y)*16.);
          if(abs(sitePos.y-${datum})<.002){
            vec2 floorXZ=${districtToFloorGLSL};
            float eave=min(min(floorXZ.y,47.-floorXZ.x*.471-floorXZ.y),69.-floorXZ.x);
            float wall=max(floorXZ.x-42.,max(-floorXZ.y,floorXZ.y+.471*floorXZ.x-47.));
            float shade=smoothstep(-1.,4.,eave);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.54,.61),shade)*(1.-.52*exp(-abs(wall)*1.32));
            vec2 entry=sitePos.xz-vec2(9.6,-7.635);
            float pot=length(vec2(entry.x,abs(entry.y)-2.365))-.68;
            diffuseColor.rgb*=1.-.62*exp(-abs(pot)*5.);
            float path=abs(entry.y);
            diffuseColor.rgb*=1.-.6*smoothstep(1.1,1.12,path)*(1.-smoothstep(1.17,1.19,path));
            diffuseColor.rgb+=vec3(.073,.043,.015)*exp(-abs(path-.94)*2.-abs(entry.x+1.62));
          }
          diffuseColor.rgb*=.98-.23*rain;
        }
      }` ).replace('#include <opaque_fragment>',`
        if(glaze>.5)outgoingLight=mix(outgoingLight,diffuseColor.rgb,.48);
        #include <opaque_fragment>`)
  }
}

// Batch the lamp halos into one draw. Depth testing hides occluded bulbs.
function lamps(scene,positions,env){
  const points=new T.BufferGeometry()
  points.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:env,
    vertexShader:`
      uniform float bufferWidth;
      void main(){
        vec4 p=viewMatrix*vec4(position,1.);
        p.z+=.45;
        gl_Position=projectionMatrix*p;
        gl_PointSize=1.33*projectionMatrix[0][0]*bufferWidth/max(1.,gl_Position.w);
      }`,
    fragmentShader:`
      uniform float rain;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float halo=pow(max(0.,1.-r),3.)*(.29+.29*rain);
        gl_FragColor=vec4(1.,.61,.21,halo);
      }`
  })
  const glow=new T.Points(points,material)
  glow.userData.skipMirror=true
  scene.add(glow)
}

export function facade(root,env){
  env.grain??={value:grainMap()}
  const rooms=new T.TextureLoader().load('/living.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))
  rooms.colorSpace=T.SRGBColorSpace
  rooms.anisotropy=4
  env.horizon={value:new T.TextureLoader().load('/lake.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))}
  const stone=new T.TextureLoader().load('/stone.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))
  stone.wrapS=stone.wrapT=T.MirroredRepeatWrapping
  stone.anisotropy=8
  env.paver={value:stone}
  env.horizon.value.colorSpace=T.SRGBColorSpace
  root.traverse(m=>{
    if(!m.isMesh)return
    if(m.isInstancedMesh&&m.material.isMeshStandardMaterial&&m.name!=='canopy')finishes(m.material,env)
    if(m.isInstancedMesh&&m.material.isMeshBasicMaterial&&m.geometry.type==='BoxGeometry'){
      m.material.onBeforeCompile=s=>{
        s.uniforms.interiors={value:rooms}
        s.vertexShader='varying vec3 pane; varying vec2 glazing; varying float bay;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npane=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;glazing=uv;bay=fract(float(gl_InstanceID)*.61803+modelMatrix[3].y*.711);')
        s.fragmentShader='varying vec3 pane; varying vec2 glazing; varying float bay; uniform sampler2D interiors;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 facing=normalize(cross(dFdx(pane),dFdy(pane)));
          vec3 observer=normalize(cameraPosition-pane);
          float angle=clamp(dot(observer,facing),.0,1.);
          vec2 offset=vec2(dot(observer,cross(vec3(0.,1.,0.),facing)),observer.y);
          vec2 sampleUv=glazing*vec2(.65,.78)+vec2(.04+.25*bay,.11)-offset*.16;
          vec3 interior=texture2D(interiors,clamp(sampleUv,.02,.98)).rgb;
          float blind=smoothstep(.72,.74,glazing.y+bay*.29);
          vec3 drape=vec3(.52,.35,.21)*(.8+.18*cos(glazing.y*175.));
          vec3 windowColor=mix(.065+interior*1.41,drape,blind)*(.38+.68*bay);
          vec3 reflected=mix(vec3(.084,.12,.15),vec3(.43,.58,.68),smoothstep(.0,.45,-observer.y));
          diffuseColor.rgb=mix(windowColor,reflected,.115+.55*pow(1.-angle,3.));
        `)
      }
    }
  })
  return ()=>{
    rooms.dispose()
    stone.dispose()
    env.horizon.value.dispose()
    env.cover?.value.dispose()
    env.grain.value.dispose()
  }
}

export function landscape(surface,root,env){
  env.sunDir??={value:new T.Vector3(-37,34,-74).normalize()}
  env.beamStrength??={value:1}
  const releaseLeaves=foliageLight(surface,env)
  const {scene,cam,renderer,sun,sky}=surface
  env.grain={value:grainMap()}
  env.bufferWidth={value:0}
  scene.fog=new T.Fog(0xffdfac,258,446)
  lamps(scene,root.userData.lamps,env)
  // Only the two exposed shoreline strips and the pool need a dry-weather
  // reflection. In rain the streets also use the mirror across the district.
  const frustum=new T.Frustum(),vp=new T.Matrix4()
  const exposedWater=[[-54,-3,-48,38],[-48,25,-16,38],[29,2.5,45,5.5]]
    .map(([x,z,u,v])=>new T.Box3(new T.Vector3(x,-.75,z),new T.Vector3(u,.61,v)))
  const mirror=reflections(scene,cam,renderer,env)
  const rain=rainfall(scene,env)
  const releaseFacade=facade(root,env)
  let beds=[]
  const releaseGround=retainGround(root,env,(root,env,data)=>{beds=grow(root,env,data)})
  const roads=asphalt(env,mirror)
  root.traverse(m=>{
    if(!m.isMesh)return
    if(m.name==='asphalt'||m.name==='meadow'){
      m.material.dispose()
      m.material=m.name==='asphalt'?roads:meadowMaterial(env)
      m.castShadow=false
    }
    if(m.parent===root && m.name!=='canopy'&&m.name!=='sprays')m.userData.skipMirror=true
  })
  // Only the static village casts into this cached directional shadow map.
  renderer.shadowMap.autoUpdate=false
  sun.position.set(-37,34,-74)
  sun.shadow.camera.near=.5
  sun.shadow.camera.far=195
  sun.shadow.normalBias=.08
  const warm=new T.Color('#ffdfa3'),cool=new T.Color('#d7ebff')
  sky.color.set('#e5edff')
  sky.groundColor.set('#b59b84')
  const maxRatio=(w,h)=>Math.min(devicePixelRatio,1.7,Math.sqrt(2073600/(w*h)))
  let lastCloud=-1,lastRain=-1,lastAngle,lastSize=''
  let lastCamera
  const pose=new T.Matrix4(),projection=new T.Matrix4()
  function prepare(angle,w,h,dt,camera=cam){
    // Resolution depends only on the viewport, never on camera speed or GPU timing.
    const ratio=maxRatio(w,h)
    const c=env.cloud.value,r=env.rain.value
    env.bufferWidth.value=w*ratio
    const dirty=c!==lastCloud||r!==lastRain||lastCamera!==camera
    if(dirty){
      scene.fog.color.set(camera.isPerspectiveCamera?0xf2cab0:0xffdfac).lerp(new T.Color(0x899eac),c)
      scene.fog.near=camera.isPerspectiveCamera?9-6*r:258-43*r
      scene.fog.far=camera.isPerspectiveCamera?204-68*r:446-51*r
      sun.color.copy(warm).lerp(cool,c)
      sun.intensity=3.04-2.19*c-.38*r
      sky.intensity=1.34+.31*c-.45*r
      if(lastCloud<0)renderer.shadowMap.needsUpdate=true
      lastCloud=c;lastRain=r
    }
    rain.visible=r>.01
    const size=w+'x'+h
    const capture=dirty||angle!==lastAngle||lastSize!==size
    lastAngle=angle;lastSize=size
    lastCamera=camera
    return {ratio,beforeRender(){
      camera.updateMatrixWorld()
      if(capture||!pose.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)){
        frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        for(const bed of beds)bed.visible=frustum.intersectsBox(bed.geometry.boundingBox)
        if(r>0||exposedWater.some(box=>frustum.intersectsBox(box)))mirror.capture(camera)
        pose.copy(camera.matrixWorld)
        projection.copy(camera.projectionMatrix)
      }
    }}
  }
  return {prepare,dispose(){
    releaseGround()
    releaseLeaves()
    releaseFacade()
    mirror.dispose()
    sun.shadow.dispose()
    renderer.shadowMap.autoUpdate=true
  }}
}
