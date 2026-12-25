import * as T from 'three'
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

function groundMaterial(road,env,mirror){
  const mat=new T.MeshStandardMaterial({roughness:.92})
  mat.customProgramCacheKey=()=>road?'streets':'meadow'
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,env,{mirrorVP:mirror.matrix,reflectTex:mirror.reflect})
    s.vertexShader='varying vec3 groundPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      groundPos=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader=`
      uniform sampler2D grain,reflectTex;
      uniform mat4 mirrorVP;
      uniform float rain,time,cloud;
      varying vec3 groundPos;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=groundPos.xz;
      vec3 n=texture2D(grain,p*.027).rgb;
      vec3 fine=texture2D(grain,p*.129).rgb;
      float shade=texture2D(grain,p*.006+time*.0018).r;
      ${road?`
        float puddle=smoothstep(.47,.81,n.r+.16*n.g-.09)*rain;
        diffuseColor.rgb=vec3(.081,.079,.075)*(.42+.47*fine.g+.63*fine.b+.24*n.r)*(1.-puddle*.54);
      `:`
        float stripe=sin(dot(p,vec2(.78,.32)))*.028;
        vec3 lawn=mix(vec3(.065,.106,.022),vec3(.351,.367,.085),n.r*.65+n.g*.3+stripe);
        diffuseColor.rgb=lawn*(.38+.56*fine.g+.6*fine.b);
      `}
      diffuseColor.rgb*=.78+.36*shade;
    `)
    if(road)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uvWet=(mirrorVP*vec4(p.x,-groundPos.y,p.y,1.)).xy*.5+.5;
      vec4 wet=texture2D(reflectTex,uvWet+.008*(fine.rg-.5));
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
    s.fragmentShader='varying vec3 sitePos; uniform sampler2D grain; uniform float cloud,rain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 siteNormal=normalize(cross(dFdx(sitePos),dFdy(sitePos)));
      vec2 uvSite=abs(siteNormal.y)>.7?sitePos.xz:vec2(sitePos.x+sitePos.z,sitePos.y);
      vec3 fleck=texture2D(grain,uvSite*.133).rgb;
      float glaze=step(diffuseColor.r+.012,diffuseColor.b);
      if(glaze>.5){
        float band=smoothstep(.22,.68,texture2D(grain,uvSite*.009).r);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.31,.39),band*.63);
        diffuseColor.rgb+=vec3(.075,.064,.038)*pow(max(0.,dot(normalize(vViewPosition),vec3(.1,.0,.995))),18.)*(1.-cloud);
      }else{
        diffuseColor.rgb*=.78+.18*fleck.g+.24*fleck.b;
        if(abs(siteNormal.y)>.95 && sitePos.y<.3 && diffuseColor.r>.49){
          vec2 seam=abs(fract(sitePos.xz*.78)-.5);
          diffuseColor.rgb*=.87-.2*smoothstep(.41,.5,max(seam.x,seam.y))-.23*rain;
        }
      }`)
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
        gl_PointSize=2.2*projectionMatrix[0][0]*bufferWidth;
      }`,
    fragmentShader:`
      uniform float rain;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float halo=pow(max(0.,1.-r),3.)*(.54+.43*rain);
        gl_FragColor=vec4(1.,.61,.21,halo);
      }`
  })
  const glow=new T.Points(points,material)
  glow.userData.skipMirror=true
  scene.add(glow)
}

export function landscape(surface,root,env){
  const {scene,cam,renderer,sun,sky}=surface
  env.grain={value:grainMap()}
  env.bufferWidth={value:0}
  scene.fog=new T.Fog(0xffdfac,258,446)
  lamps(scene,root.userData.lamps,env)
  const mirror=reflections(scene,cam,renderer,env)
  const rain=rainfall(scene,env)
  const roads=groundMaterial(true,env,mirror)
  root.traverse(m=>{
    if(!m.isMesh)return
    if(m.isInstancedMesh&&m.material.isMeshStandardMaterial&&m.name!=='canopy')finishes(m.material,env)
    if(m.name==='asphalt'||m.name==='meadow'){
      m.material.dispose()
      m.material=m.name==='asphalt'?roads:groundMaterial(false,env,mirror)
      m.castShadow=false
    }
    if(m.parent===root && m.name!=='canopy')m.userData.skipMirror=true
  })
  // Only the static village casts into this cached directional shadow map.
  renderer.shadowMap.autoUpdate=false
  sun.position.set(-58,48,35)
  sun.shadow.camera.near=.5
  sun.shadow.camera.far=195
  sun.shadow.normalBias=.08
  const warm=new T.Color('#ffdfa3'),cool=new T.Color('#d7ebff')
  sky.color.set('#e5edff')
  sky.groundColor.set('#b59b84')
  const maxRatio=(w,h)=>Math.min(devicePixelRatio,1.7,Math.sqrt(1550000/(w*h)))
  let lastCloud=-1,lastRain=-1,lastAngle,ratio=1,lastSize='',frames=0,total=0
  function prepare(angle,w,h,dt){
    const dpr=maxRatio(w,h)
    if(lastSize!==w+'x'+h){ratio=dpr;frames=total=0}
    if(dt>0&&dt<280){
      total+=dt
      if(++frames===24){
        const avg=total/frames
        ratio=T.MathUtils.clamp(ratio*(avg>42?.84:avg<35?1.08:1),Math.min(.6,dpr),dpr)
        frames=total=0
      }
    }
    const c=env.cloud.value,r=env.rain.value
    env.bufferWidth.value=w*ratio
    const dirty=c!==lastCloud||r!==lastRain
    if(dirty){
      scene.fog.color.set(0xffdfac).lerp(cool,c)
      scene.fog.near=258-43*r
      scene.fog.far=446-51*r
      sun.color.copy(warm).lerp(cool,c)
      sun.intensity=3.45-2.67*c-.38*r
      sky.intensity=1.53+.25*c-.49*r
      if(lastCloud<0)renderer.shadowMap.needsUpdate=true
      lastCloud=c;lastRain=r
    }
    rain.visible=r>.01
    const size=w+'x'+h
    const capture=dirty||angle!==lastAngle||lastSize!==size
    lastAngle=angle;lastSize=size
    return {ratio,beforeRender:capture?mirror.capture:null}
  }
  return {prepare,dispose(){
    mirror.dispose()
    env.grain.value.dispose()
    sun.shadow.dispose()
    renderer.shadowMap.autoUpdate=true
  }}
}
