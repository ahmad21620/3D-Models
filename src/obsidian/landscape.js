import * as T from 'three'
import {streetMaps,hardscape} from './streets'
import {datum,districtToFloorGLSL,floorHeight,floorPosition} from './site'
import {behindSlab} from './slabVisibility'
import {meadowMaterial,retainGround} from './turf'
import {grow} from './sward'
import {foliageLight,uniforms} from './foliage'
import {reflections} from './water'
import {cropProjection} from './spatialBatches'
import {siteGlass} from './siteGlass'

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
    s.vertexShader='attribute vec4 alignment; varying vec4 laneData; varying vec3 groundPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      laneData=alignment;
      groundPos=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader=`
      uniform sampler2D grain,reflectTex,cover,aggregate;
      varying vec4 laneData;
      float inkLine(float t,float w,float px){
        return clamp((w-t)/px+.5,0.,1.)*min(1.,2.*w/px);
      }
      uniform mat4 mirrorVP;
      uniform float rain,time,cloud,lightLevel;
      varying vec3 groundPos;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=groundPos.xz;
      float along=laneData.x, offset=abs(laneData.y), halfRoad=laneData.z;
      float across=laneData.w;
      vec2 dims=max(fwidth(laneData.xy),vec2(.0003));
      float side=halfRoad-offset;
      float junction=mix(min(abs(along-9.)-.5,abs(along+28.)),min(abs(along+19.),abs(along-22.)),across);
      // Crossfade two continuous metric projections. Avoid sampling fract()
      // UVs, whose derivatives choose a very blurry mip across every join.
      vec3 n=texture2D(grain,p*.043).rgb;
      vec3 fine=texture2D(grain,p*.188).rgb;
      vec4 a=texture2D(aggregate,p/1.53);
      vec4 b=texture2D(aggregate,mat2(.6,-.8,.8,.6)*p/1.53+.47);
      b.gb=mat2(.6,.8,-.8,.6)*(b.gb-.5)+.5;
      vec4 aggregateSample=mix(a,b,smoothstep(.22,.74,n.g+.27*fine.r-.135));
      vec2 groundLight=texture2D(cover,p/vec2(108.,76.)+.5).rg;
      float canopy=groundLight.r;
      float tracks=abs(abs(offset-halfRoad*.5)-.395);
      float tyre=1.-smoothstep(.043,.194,tracks+.037*(fine.r-.5));
      float grit=aggregateSample.r*2.*(.762+.32*fine.b+.29*n.r);
      grit*=1.-.24*tyre-.31*canopy;
      // A patched utility cut follows one side of the main avenue.
      vec2 cutDistance=abs(vec2(p.x-22.68,p.y+5.51)+.018*(fine.gb-.5))-vec2(.51,1.31);
      float seam=max(cutDistance.x,cutDistance.y);
      grit*=.73+.27*smoothstep(-.012,.014,seam)-.315*(1.-smoothstep(.003,.018,abs(seam)));
      grit=mix(grit, .54+.45*max(.35,aggregateSample.r),1.-smoothstep(-.044,-.017,seam));
      float gutter=1.-smoothstep(.005,.15,side);
      float paintRun=smoothstep(2.07,2.13,junction);
      vec3 asphalt=vec3(.076,.079,.081)*grit*(1.-paintRun*gutter*.42);
      // Coverage in metres for solid edges, broken centrelines and zebra stripes.
      float line=inkLine(offset,.048,dims.y)*inkLine(abs(mod(along,2.)-1.),.532,dims.x)*smoothstep(4.79,4.84,junction);
      float edge=inkLine(abs(side-.23),.033,dims.y)*smoothstep(3.88,3.98,junction);
      float zebra=inkLine(abs(junction-3.21),.55,dims.x)*inkLine(abs(mod(laneData.y+.255,.51)-.255),.136,dims.y)*smoothstep(.27,.323,side);
      float paint=max(max(line,edge),zebra);
      float wear=smoothstep(.18,.44,aggregateSample.r+.32*fine.b-.18*tyre-.113*n.b);
      vec3 surface=mix(asphalt,vec3(.65,.619,.539)*(.57+.41*aggregateSample.r),paint*wear);
      float alongDrain=abs(mod(along+5.1,8.)-4.);
      float drain=inkLine(alongDrain,.196,dims.x)*inkLine(abs(side-.103),.096,dims.y)*paintRun;
      float slot=inkLine(abs(mod(along+.01,.038)-.019),.009,dims.x)*inkLine(abs(side-.103),.073,dims.y);
      float rim=1.-inkLine(alongDrain,.18,dims.x)*inkLine(abs(side-.103),.083,dims.y);
      surface=mix(surface,mix(vec3(.103,.091,.077)*(.95-.93*slot),vec3(.25,.234,.21),rim)*grit,drain);
      float puddle=smoothstep(.47,.81,n.r+.16*n.g-.09)*rain;
      diffuseColor.rgb=surface*(1.-puddle*.54);
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(.42+.51*aggregateSample.a-.133*tyre-.2*drain,.29,.98);
    `).replace('#include <normal_fragment_maps>',`
      vec2 xy=(aggregateSample.gb-.5)*(.94-.45*paint);
      normal=normalize(normal+mat3(viewMatrix)*vec3(xy.x,0.,xy.y));
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec4 projected=mirrorVP*vec4(p.x,groundPos.y,p.y,1.);
      vec2 uvWet=projected.xy/max(.001,projected.w)*.5+.5;
      vec4 wet=rain>0.?texture2D(reflectTex,uvWet+.008*(fine.rg-.5)):vec4(0.);
      float skySheen=pow(1.-clamp(normalize(cameraPosition-groundPos).y,0.,1.),4.);
      outgoingLight+=diffuseColor.rgb*vec3(1.34,.77,.31)*groundLight.g*(1.-smoothstep(.15,.64,lightLevel));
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
function finishes(material,env,solid){
  material.customProgramCacheKey=()=>solid?'site-solid':'village-finish'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,env)
    s.vertexShader='varying vec3 sitePos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      sitePos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader='varying vec3 sitePos; uniform sampler2D grain,horizon,paver,castStone,cover; uniform vec3 sunDir; uniform float cloud,rain,beamStrength;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 siteNormal=normalize(cross(dFdx(sitePos),dFdy(sitePos)));
      vec2 uvSite=abs(siteNormal.y)>.7?sitePos.xz:vec2(sitePos.x+sitePos.z,sitePos.y);
      vec3 fleck=texture2D(grain,uvSite*.133).rgb;
      float glaze=${solid?'0.':'step(diffuseColor.r+.012,diffuseColor.b)'};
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
        if(diffuseColor.r>diffuseColor.g*1.58){
          vec3 grainWood=texture2D(grain,uvSite*vec2(.86,.053)).rgb;
          diffuseColor.rgb*=.33+grainWood.g*.78+.51*grainWood.b;
        }
        if(abs(siteNormal.y)<.2&&sitePos.y<.27&&sitePos.y>0.&&diffuseColor.r>.49){
          vec4 castSurface=texture2D(castStone,uvSite/.6273);
          diffuseColor.rgb*=castSurface.r*(1.15+.81*smoothstep(.04,.278,sitePos.y));
        }
        if(abs(siteNormal.y)>.95 && sitePos.y<.3 && diffuseColor.r>.49){
          vec2 course=sitePos.xz/vec2(1.836,1.836);
          vec2 seam=abs(fract(course)-.5);
          float variation=texture2D(grain,floor(course)*.057).r;
          vec4 mineral=texture2D(paver,sitePos.xz/.918);
          vec2 aa=max(fwidth(course),vec2(.0001));
          vec2 joint=clamp((seam-.4985)/aa+.5,0.,1.)*min(vec2(1.),.003/aa);
          diffuseColor.rgb*=(.75+.25*variation)*(.19+1.47*mineral.r);
          diffuseColor.rgb*=1.-.47*max(joint.x,joint.y);
          if(abs(sitePos.y-.22)<.002){
            // Weathering at the boundary of each residential terrace,
            // a saw-cut border and contact along the two staggered wings.
            vec2 yard=sitePos.xz-(sitePos.x< -16.?vec2(-33.,12.):sitePos.x>22.?vec2(37.,-3.):vec2(2.,24.));
            vec2 border=vec2(11.5,8.5)-abs(yard);
            float edge=min(border.x,border.y);
            vec2 wing=abs(yard+(yard.x<0.?vec2(4.,2.):vec2(-4.,-1.)))-vec2(4.,4.5);
            diffuseColor.rgb*=1.-.44*exp(-max(0.,max(wing.x,wing.y))*3.8);
            diffuseColor.rgb*=.79+.21*smoothstep(.04,.44,edge+.042*fleck.g);
            float px=max(fwidth(edge),.0001);
            diffuseColor.rgb*=1.-.54*clamp((.004-abs(edge-.257))/px+.5,0.,1.)*min(1.,.008/px);
          }
          if(abs(sitePos.y-${datum})<.002){
            vec2 floorXZ=${districtToFloorGLSL};
            float eave=min(min(floorXZ.y,47.-floorXZ.x*.471-floorXZ.y),69.-floorXZ.x);
            float wall=max(floorXZ.x-42.,max(-floorXZ.y,floorXZ.y+.471*floorXZ.x-47.));
            float shade=smoothstep(-1.,4.,eave);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.54,.61),shade)*(1.-.52*exp(-abs(wall)*1.32));
            vec2 entry=sitePos.xz-vec2(9.6,-7.635);
            float pot=texture2D(cover,sitePos.xz/vec2(108.,76.)+.5).b;
            diffuseColor.rgb*=1.-.69*pot;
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
      uniform float rain,lightLevel;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float halo=pow(max(0.,1.-r),3.)*(.29+.29*rain+.38*(1.-smoothstep(.15,.64,lightLevel)));
        gl_FragColor=vec4(1.,.61,.21,halo);
      }`
  })
  const glow=new T.Points(points,material)
  glow.userData.skipMirror=true
  scene.add(glow)
}

export function facade(root,env){
  env.grain??={value:grainMap()}
  env.horizon={value:new T.TextureLoader().load('/lake.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))}
  const releaseStreet=streetMaps(env)
  env.horizon.value.colorSpace=T.SRGBColorSpace
  root.traverse(m=>{
    if(!m.isMesh||m.userData.limestone)return
    if(m.name==='residential-glass'){
      m.material.dispose()
      const {x,z}=m.parent.position
      m.material=siteGlass(env,m.parent.userData.site,x,z)
      return
    }
    if(m.name==='kerb'||m.name==='flags'){hardscape(m.material,m.name==='kerb',env);return}
    if(m.isInstancedMesh&&m.material.isMeshStandardMaterial&&m.name!=='canopy')finishes(m.material,env,m.parent?.userData.site>0||m.parent===root&&!!root.userData.trees)
  })
  return ()=>{
    releaseStreet()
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
  const bay=[[-54,-3,-48,38],[-48,25,-16,38]].map(([x,z,u,v])=>
    new T.Box3(new T.Vector3(x,-.745,z),new T.Vector3(u,-.735,v)))
  const pool=new T.Box3(new T.Vector3(29,.6,2.5),new T.Vector3(45,.61,5.5))
  function seesLake(camera){
    if(!bay.some(b=>frustum.intersectsBox(b)))return false
    const {x,y,z}=camera.position
    if(!camera.isPerspectiveCamera||y<=0||Math.abs(x)>54||Math.abs(z)>38)return true
    // At ground level, bound all eye rays to the far edges of the lake.
    // If even their extreme points meet solid land, the bank hides every
    // water pixel. Keep the mirror active at grazing and above the pier.
    const minX=(.735*x-y*54)/(y+.735)
    const maxZ=(.735*z+y*38)/(y+.735)
    return minX<=-47.98||(minX<=-15.98&&maxZ>=24.98)
  }
  function seesPool(camera){
    if(!frustum.intersectsBox(pool))return false
    if(!camera.isPerspectiveCamera)return true
    // Highest possible sightline over the bronze liner at the nearer
    // edge, starting at the opposite waterline. Test both axes and
    // leave clearance for MSAA and near-plane clipping at the coping.
    const {x,y,z}=camera.position
    const dx=Math.abs(x-37)-7.98,dz=Math.abs(z-4)-1.48
    const over=Math.max(dx/15.96,dz/2.96,0)
    return Math.max(dx,dz)<.18||(y-.604)/(1+over)>.116
  }
  function waterMask(camera,rain){
    let mask=rain>0?4:0
    if(camera.position.y>-.74&&seesLake(camera))mask|=1
    if(camera.position.y>.604&&seesPool(camera))mask|=2
    return mask
  }
  const rain=rainfall(scene,env)
  env.lightLevel??={value:1}
  env.dayGain??={value:1}
  env.hazeColor={value:new T.Color(0xf2cab0)}
  env.sunTint={value:new T.Color(0xffdfa3)}
  const releaseFacade=facade(root,env)
  const mirror=reflections(scene,cam,renderer,env)
  let beds=[]
  const releaseGround=retainGround(root,env,(root,env,data)=>{
    beds=grow(root,env,data)
    // Bounds already contain the maximum wind excursion. Convert them
    // once to the absolute building coordinate system for the slab test.
    for(const bed of beds){
      const b=bed.geometry.boundingBox.clone()
      for(const p of [b.min,b.max]){
        const [x,z]=floorPosition(p.x,p.z)
        p.set(x,floorHeight(p.y),z)
      }
      bed.userData.floorBounds=b
    }
  })
  const roads=asphalt(env,mirror)
  root.traverse(m=>{
    if(!m.isMesh)return
    if(m.name==='asphalt'||m.name==='meadow'){
      m.material.dispose()
      m.material=m.name==='asphalt'?roads:meadowMaterial(env)
      m.renderOrder=m.name==='asphalt'?1:2
      m.castShadow=false
    }
    if(m.parent===root && m.name!=='canopy'&&m.name!=='sprays'){
      if(m.isInstancedMesh)m.userData.siteBatch=true
      else m.userData.skipMirror=true
    }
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
  let lastCamera,wasCropped=false
  const pose=new T.Matrix4(),projection=new T.Matrix4()
  function prepare(angle,w,h,dt,camera=cam,target){
    // Resolution depends only on the viewport, never on camera speed or GPU timing.
    const ratio=maxRatio(w,h)
    const c=env.cloud.value,r=env.rain.value
    env.bufferWidth.value=w*ratio
    const dirty=c!==lastCloud||r!==lastRain||lastCamera!==camera
    if(dirty){
      // Only Atlas animates the weather. Walk configures both scenes
      // from its selected solar preset at construction.
      if(!env.preset){
        scene.fog.color.set(camera.isPerspectiveCamera?0xf2cab0:0xffdfac).lerp(new T.Color(0x899eac),c)
        env.hazeColor.value.copy(scene.fog.color)
        scene.fog.near=camera.isPerspectiveCamera?9-6*r:258-43*r
        scene.fog.far=camera.isPerspectiveCamera?204-68*r:446-51*r
        sun.color.copy(warm).lerp(cool,c)
        sun.intensity=3.04-2.19*c-.38*r
        sky.intensity=1.34+.31*c-.45*r
        env.sunTint.value.copy(sun.color)
        env.beamStrength.value=sun.intensity/3.25
      }
      if(lastCloud<0)renderer.shadowMap.needsUpdate=true
      lastCloud=c;lastRain=r
    }
    rain.visible=r>.01
    const size=w+'x'+h
    const capture=dirty||angle!==lastAngle||lastSize!==size
    lastAngle=angle;lastSize=size
    lastCamera=camera
    return {ratio,beforeRender(reset){
      camera.updateMatrixWorld()
      // Perspective density is measured in drawing-buffer pixels. A complete
      // cell suffix can be skipped only when every affected card has shrunk
      // to zero. Static shadow maps are always built from full geometry.
      const focal=camera.isPerspectiveCamera&&!env.crowns?.[0]?.userData.forceFull?h*.5*camera.projectionMatrix.elements[5]:1e6
      uniforms(env).crownFocal.value=focal
      for(const m of env.crowns||[]){
        const {full,count,size}=m.userData.crown
        const {center,radius}=m.boundingSphere
        const v=camera.matrixWorldInverse.elements
        const near=-(v[2]*center.x+v[6]*center.y+v[10]*center.z+v[14])-radius
        m.count=!renderer.shadowMap.needsUpdate&&near>size*focal/9?full:count
      }
      if(capture||wasCropped||target?.scissorTest||!pose.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)){
        vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        if(target?.scissorTest)cropProjection(vp,target)
        frustum.setFromProjectionMatrix(vp)
        const eye=target?.walkEye
        for(const bed of beds)bed.visible=frustum.intersectsBox(bed.geometry.boundingBox)&&
          (!eye||!behindSlab(bed.userData.floorBounds,0,eye,target.level))
        mirror.capture(camera,waterMask(camera,r),reset)
        wasCropped=!!target?.scissorTest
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
