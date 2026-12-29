import {primeShadow} from './hardwareSun'
import * as T from 'three'
import {streetMaps,hardscape} from './streets'
import {datum,districtToFloorGLSL,floorBounds} from './site'
import {behindSlab} from './slabVisibility'
import {meadowMaterial,retainGround} from './turf'
import {lawn} from './lawn'
import {rainStop,tilt} from './rainShelter'
import {grow} from './sward'
import {foliageLight,uniforms} from './foliage'
import {reflections,inlet,lakeExtension,distantMirror} from './water'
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
  const reflection=new T.TextureLoader().load('/finishes/reflections/streets.webp',()=>{
    window.dispatchEvent(new Event('vesper:finish-ready'))
  })
  reflection.colorSpace=T.SRGBColorSpace
  reflection.flipY=false
  mat.addEventListener('dispose',()=>reflection.dispose())
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,env,{roadSky:{value:reflection},mirrorVP:mirror.matrix,reflectTex:mirror.reflect})
    s.vertexShader='attribute vec4 alignment; varying vec4 laneData; varying vec3 groundPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      laneData=alignment;
      groundPos=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader=`
      uniform sampler2D grain,reflectTex,cover,aggregate,roadSky;
      // Match the octahedral upper hemispheres in street_reflections.mjs.
      // Cross-fade along the centreline. Clamp the mip before crossing a guard.
      vec3 roadProbe(float cell,vec2 projected,float blur){
        vec2 uv=vec2(mod(cell,8.),floor(cell/8.))+.5+.475*projected;
        return textureLod(roadSky,uv*.125,blur).rgb;
      }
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
      // Cambered wheel paths polish the aggregate. Loose, warm dust
      // gathers outside them and in the sheltered gutter below the kerb.
      float tracks=abs(abs(offset-halfRoad*.5)-.395+.042*(n.g-.5));
      float tyre=1.-smoothstep(.043,.194,tracks+.037*(fine.r-.5));
      float grit=aggregateSample.r*2.*(.762+.32*fine.b+.29*n.r);
      float abrasion=smoothstep(.22,.74,.62*n.b+.38*fine.g);
      float binder=smoothstep(.29,.83,n.r*.72+.41*fine.r-.07);
      grit*=.85+.22*abrasion-.17*tyre-.24*canopy;
      // A patched utility cut follows one side of the main avenue.
      vec2 cutDistance=abs(vec2(p.x-22.68,p.y+5.51)+.018*(fine.gb-.5))-vec2(.51,1.31);
      float seam=max(cutDistance.x,cutDistance.y);
      grit*=.73+.27*smoothstep(-.012,.014,seam)-.315*(1.-smoothstep(.003,.018,abs(seam)));
      grit=mix(grit, .54+.45*max(.35,aggregateSample.r),1.-smoothstep(-.044,-.017,seam));
      float gutter=1.-smoothstep(.005,.15,side);
      float paintRun=smoothstep(2.07,2.13,junction);
      float dust=paintRun*(1.-smoothstep(.04,.44,side+.17*(fine.r-.5)))*abrasion;
      vec3 asphalt=mix(vec3(.073,.075,.078),vec3(.049,.052,.054),binder)*grit;
      asphalt=mix(asphalt,vec3(.17,.14,.098)*grit,dust*.56);
      asphalt*=1.-paintRun*(.29*gutter+.38*(1.-smoothstep(.0,.046,side)));
      // Coverage in metres for solid edges, broken centrelines and zebra stripes.
      float line=inkLine(offset,.048,dims.y)*inkLine(abs(mod(along,2.)-1.),.532,dims.x)*smoothstep(4.79,4.84,junction);
      float edge=inkLine(abs(side-.23),.033,dims.y)*smoothstep(3.88,3.98,junction);
      float zebra=inkLine(abs(junction-3.21),.55,dims.x)*inkLine(abs(mod(laneData.y+.255,.51)-.255),.136,dims.y)*smoothstep(.27,.323,side);
      float paint=max(max(line,edge),zebra);
      // Flaking follows both aggregate pores and wider eroded patches.
      float wear=smoothstep(.18,.53,aggregateSample.r+.27*fine.b-.17*tyre-.12*n.b);
      wear*=.58+.42*smoothstep(.13,.5,fine.g+.25*fine.b-.14*n.g);
      vec3 surface=mix(asphalt,vec3(.54,.527,.486)*(.39+.75*aggregateSample.r),paint*wear);
      float alongDrain=abs(mod(along+5.1,8.)-4.);
      float drain=inkLine(alongDrain,.196,dims.x)*inkLine(abs(side-.103),.096,dims.y)*paintRun;
      float slot=inkLine(abs(mod(along+.01,.038)-.019),.009,dims.x)*inkLine(abs(side-.103),.073,dims.y);
      float rim=1.-inkLine(alongDrain,.18,dims.x)*inkLine(abs(side-.103),.083,dims.y);
      surface=mix(surface,mix(vec3(.103,.091,.077)*(.95-.93*slot),vec3(.25,.234,.21),rim)*grit,drain);
      float puddle=smoothstep(.47,.81,n.r+.16*n.g-.09)*rain;
      diffuseColor.rgb=surface*(1.-puddle*.54);
    `).replace('#include <roughnessmap_fragment>',`
      float polish=.092*tyre+.117*binder+.09*drain+.33*puddle;
      float roughnessFactor=clamp(.325+.56*aggregateSample.a-polish,.24,.98);
    `).replace('#include <normal_fragment_maps>',`
      vec2 xy=(aggregateSample.gb-.5)*(1.37-.58*paint-.62*puddle);
      normal=normalize(normal+mat3(viewMatrix)*vec3(xy.x,0.,xy.y));
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec4 projected=mirrorVP*vec4(p.x,groundPos.y,p.y,1.);
      vec2 uvWet=projected.xy/max(.001,projected.w)*.5+.5;
      vec4 wet=rain>0.?texture2D(reflectTex,uvWet+.008*(fine.rg-.5)):vec4(0.);
      // A broad sky reflection stays visible even on dry asphalt at
      // grazing angles. Estimate sky access along the reflected ray
      // from the existing static canopy map, without another render.
      vec3 Vroad=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-groundPos);
      float skySheen=pow(1.-clamp(Vroad.y,0.,1.),4.);
      float shaded=texture2D(cover,(p-Vroad.xz*3.1)/vec2(108.,76.)+.5).r;
      float skyOpen=(1.-.63*canopy)*(1.-.67*shaded);
      outgoingLight+=diffuseColor.rgb*vec3(1.34,.77,.31)*groundLight.g*(1.-smoothstep(.15,.64,lightLevel));
      // Patches of worn binder return the local skyline, not an
      // unbroken sky tint. This path costs two filtered reads in dry weather.
      float cell=across>.5?(p.y>0.?13.*(p.x+21.)/75.:14.+(p.x+54.)/6.)
                            :(p.x<0.?33.+11.*(p.y+38.)/63.:45.+13.*(p.y+38.)/76.);
      vec3 reflected=reflect(-Vroad,normalize(vec3(xy.x*.18,1.,xy.y*.18)));
      vec2 oct=vec2(reflected.x-reflected.z,reflected.x+reflected.z)/dot(abs(reflected),vec3(1.));
      float smoothPatch=smoothstep(.32,.68,binder*.44+tyre*.19+fine.r*.48);
      float lod=2.22-1.42*smoothPatch;
      vec3 returnSky=mix(roadProbe(floor(cell),oct,lod),roadProbe(ceil(cell),oct,lod),fract(cell));
      float coating=(.036+.275*smoothPatch)*skySheen*(.58+.42*skyOpen)*(1.-.81*paint);
      outgoingLight+=returnSky*coating*lightLevel*(1.-rain*.83);
      outgoingLight=mix(outgoingLight,wet.rgb+vec3(.31,.41,.5)*(1.-wet.a),puddle*.32);
      #include <opaque_fragment>`)
  }
  return mat
}

function rainfall(scene,env){
  const geom=new T.BufferGeometry(),lines=[]
  let seed=84613
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<2200;i++){
    const x=random()*105-52.5,z=random()*74-37,y=rainStop(x,z)
    lines.push(x,y,z,x,y,z)
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  // The attribute records the impact height, not the animated position.
  geom.boundingSphere=new T.Sphere(new T.Vector3(1.6,8.8,0),67)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:env,
    vertexShader:`
      uniform float time;
      varying float mist;
      void main(){
        vec3 p=position;
        float size=fract(float(gl_VertexID/2)*.618034);
        float phase=fract(dot(p.xz,vec2(.543,.371)));
        float y=mod(phase*17.-time*(10.+4.*size),17.);
        float tail=float(gl_VertexID%2);
        p.y=max(p.y,y+(.16+.27*size)*tail);
        p.x+=p.y*${tilt};
        mist=(.17+.18*size)*(1.-.74*tail)*smoothstep(.5,2.4,distance(cameraPosition,p));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float rain;
      varying float mist;
      void main(){gl_FragColor=vec4(.8,.87,.94,mist*rain);}`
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
    s.fragmentShader='varying vec3 sitePos; uniform sampler2D grain,horizon,paver,castStone,cover,deckWood; uniform vec3 sunDir; uniform float cloud,rain,beamStrength,lightLevel;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 siteNormal=normalize(cross(dFdx(sitePos),dFdy(sitePos)));
      vec2 uvSite=abs(siteNormal.y)>.7?sitePos.xz:vec2(sitePos.x+sitePos.z,sitePos.y);
      vec3 fleck=texture2D(grain,uvSite*.133).rgb;
      vec3 siteSlope=vec3(0.);
      float siteRoughness=roughness;
      bool stone=diffuseColor.r>.49 && diffuseColor.g>.41;
      bool timber=diffuseColor.r>diffuseColor.g*1.58;
      float glaze=${solid?'0.':'step(diffuseColor.r+.012,diffuseColor.b)'};
      if(abs(sitePos.y-.10)<.005 && diffuseColor.r>.75){
        vec3 wear=texture2D(grain,sitePos.xz*.61).rgb;
        diffuseColor.rgb*=.32+.59*smoothstep(.22,.62,wear.b*fleck.g+.14)-rain*.21;
      }
      vec3 plazaBounce=vec3(0.);
      if(glaze>.5){
        vec3 eyeDir=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-sitePos);
        vec3 reflected=reflect(-eyeDir,siteNormal);
        float band=smoothstep(.05,.46,reflected.y+.07*fleck.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.31,.39),band*.63);
        vec3 skyColor=mix(vec3(.82,.59,.36),vec3(.11,.34,.58),band);
        float sunSpot=pow(max(0.,dot(reflected,sunDir)),128.);
        vec2 skyUv=vec2(.09+atan(reflected.z,reflected.x)/6.2831853,max(.501,.503+asin(clamp(reflected.y,-1.,1.))*.31831));
        vec3 landscape=texture2D(horizon,skyUv).rgb;
        float reflectance=.34+.6*pow(1.-abs(dot(eyeDir,siteNormal)),3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(landscape,skyColor,.16+.25*cloud),reflectance);
        diffuseColor.rgb+=landscape*.14;
        diffuseColor.rgb+=vec3(1.,.79,.52)*sunSpot*beamStrength*(1.-cloud);
      }else{
        diffuseColor.rgb*=.81+.16*fleck.g+.20*fleck.b;
        if(timber){
          // Deck boards span X. Fibres bend across the sawn faces,
          // and end fixings are recessed into each weathered outer rail.
          bool deck=sitePos.y<-.062 && sitePos.y>-.068 && abs(sitePos.x+32.5)<3.501 && abs(sitePos.z-27.)<5.04;
          vec2 fibre=deck?uvSite.yx:uvSite;
          fibre.x+=.026*(fleck.r-.5)+.011*(fleck.g-.5);
          vec3 grainWood=texture2D(grain,fibre*vec2(1.46,.064)).rgb;
          vec3 pores=texture2D(grain,vec2(fibre.x*4.9+.034*grainWood.g,fibre.y*.19)).rgb;
          diffuseColor.rgb*=.43+.46*grainWood.g+.36*grainWood.b+.29*pores.g;
          siteRoughness=.52+.30*pores.r;
          vec3 tangent=deck?vec3(0.,0.,1.):vec3(siteNormal.z,0.,-siteNormal.x);
          siteSlope=tangent*((pores.g-.5)*.24+(grainWood.b-.5)*.18);
          if(deck){
            // Five boards span the width of the scanned sample.
            float acrossPlank=abs(mod(uvSite.y-21.99,.14)-.07);
            vec2 cut=vec2((uvSite.y-21.99)/.70,uvSite.x/.765);
            vec3 deckScan=texture2D(deckWood,cut).rgb;
            float nearPost=abs(abs(uvSite.x+32.5)-3.19);
            float pin=length(vec2(nearPost,acrossPlank-.041));
            float aa=max(.0004,fwidth(pin));
            float screw=1.-smoothstep(.007,.012+aa,pin);
            float age=clamp(.24+.54*fleck.g+.14*grainWood.r,0.,1.);
            vec3 weathered=mix(vec3(.335,.201,.106),vec3(.228,.216,.19),age);
            diffuseColor.rgb=weathered*deckScan.r*(1.34+.42*pores.g);
            diffuseColor.rgb*=1.-.39*smoothstep(.059,.066,acrossPlank)-.58*screw;
            siteSlope=vec3(deckScan.b-.5,0.,deckScan.g-.5)*1.24;
            siteRoughness=.86-.32*deckScan.r-.27*screw;
          }
        }else if(stone && abs(siteNormal.y)<.2 && sitePos.y>=.27){
          // Lime render retains darker splashback above the plinth.
          vec4 renderScan=texture2D(castStone,uvSite/.84);
          diffuseColor.rgb*=.69+.45*renderScan.r+.09*fleck.r;
          diffuseColor.rgb*=.66+.34*smoothstep(.23,.66,sitePos.y+.08*fleck.g);
          siteSlope=vec3(siteNormal.z*(renderScan.g-.5),renderScan.b-.5,-siteNormal.x*(renderScan.g-.5))*.46;
          siteRoughness=renderScan.a;
        }
        if(abs(siteNormal.y)<.2&&sitePos.y<.27&&sitePos.y>0.&&stone){
          vec4 castSurface=texture2D(castStone,uvSite/.6273);
          diffuseColor.rgb*=castSurface.r*(1.15+.81*smoothstep(.04,.278,sitePos.y));
        }
        if(abs(siteNormal.y)>.95 && sitePos.y<.3 && stone){
          // The 1.8 metre capture contains six square flags on each axis.
          // Align sand joints with the scan and settle fine grit at edges.
          vec2 course=sitePos.xz/.153;
          vec2 local=fract(course)-.5;
          vec2 seam=.5-abs(local);
          vec2 aa=max(fwidth(course),vec2(.0001));
          vec2 joint=clamp((.006-seam)/aa+.5,0.,1.)*min(vec2(1.),.012/aa);
          float batch=textureLod(grain,(floor(course)+.5)/128.,0.).b;
          batch=mix(batch,.5,smoothstep(.15,.83,max(aa.x,aa.y)));
          vec4 mineral=texture2D(paver,sitePos.xz/.918);
          float weather=texture2D(grain,sitePos.xz*.036).g;
          float grit=smoothstep(.21,.76,.49*weather+.31*fleck.g+.31*fleck.b);
          float mortar=max(joint.x,joint.y);
          vec3 patina=mix(vec3(.81,.825,.85),vec3(.63,.675,.73),grit);
          diffuseColor.rgb*=patina*(.82+.27*batch)*(.046+1.74*mineral.r);
          diffuseColor.rgb*=1.-.53*mortar;
          vec2 bevel=sign(local)*(1.-smoothstep(vec2(.003),vec2(.033),seam));
          vec2 slope=(mineral.gb-.5)*1.31+bevel*.18*clamp(1.-7.*aa,0.,1.);
          siteSlope=vec3(slope.x,0.,slope.y);
          siteRoughness=.24+.57*mineral.a+.104*grit-.26*rain;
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
            vec2 coverRB=texture2D(cover,sitePos.xz/vec2(108.,76.)+.5).rb;
            diffuseColor.rgb*=(1.-.73*coverRB.y)*(1.-.20*coverRB.x);
            // Project the covered drive's 5 x 4 m luminaire spacing
            // onto the paving. Add the warm return after direct shading
            // so that it remains visible under the canopy at night.
            float porch=shade*smoothstep(41.8,43.6,floorXZ.x);
            vec2 grid=clamp(floor((floorXZ-vec2(44.,2.))/vec2(5.,4.)+.5),vec2(0.),vec2(4.,12.));
            grid.y=min(grid.y,floor((44.-(44.+grid.x*5.)*.471)*.25));
            vec2 pool=floorXZ-vec2(44.,2.)-grid*vec2(5.,4.);
            float returnLight=porch*(.105+.285/(1.+.41*dot(pool,pool)));
            returnLight+=.74/(1.+dot(entry,entry)*.87);
            plazaBounce=diffuseColor.rgb*vec3(1.,.576,.263)*returnLight*(1.08-.57*lightLevel+1.12*(1.-smoothstep(.13,.74,lightLevel)));
            float path=abs(entry.y);
            diffuseColor.rgb*=1.-.6*smoothstep(1.1,1.12,path)*(1.-smoothstep(1.17,1.19,path));
            diffuseColor.rgb+=vec3(.073,.043,.015)*exp(-abs(path-.94)*2.-abs(entry.x+1.62));
          }
          diffuseColor.rgb*=.98-.23*rain;
        }
      }`).replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=siteRoughness;
      `).replace('#include <normal_fragment_maps>',`
        normal=normalize(normal+mat3(viewMatrix)*siteSlope);
      `).replace('#include <opaque_fragment>',`
        outgoingLight+=plazaBounce;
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
  env.horizon={value:new T.TextureLoader().load('/finishes/montorfano.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))}
  const releaseStreet=streetMaps(env)
  env.horizon.value.colorSpace=T.SRGBColorSpace
  env.horizon.value.wrapS=T.RepeatWrapping
  const boards=new T.TextureLoader().load('/finishes/deck.jpg',()=>window.dispatchEvent(new Event('vesper:finish-ready')))
  boards.wrapS=boards.wrapT=T.RepeatWrapping
  boards.anisotropy=4
  env.deckWood={value:boards}
  root.traverse(m=>{
    if(!m.isMesh||m.userData.limestone||m.name==='Rolled brass planters')return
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
    boards.dispose()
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
  const lakeBoxes=spans=>spans.map(([x,z,u,v])=>
    new T.Box3(new T.Vector3(x,-.745,z),new T.Vector3(u,-.735,v)))
  const bay=lakeBoxes(inlet),outer=lakeBoxes(env.valley?lakeExtension:[])
  const pool=new T.Box3(new T.Vector3(29,.6,2.5),new T.Vector3(45,.61,5.5))
  const sheets=new Map([...bay,...outer,pool].map(b=>[b,floorBounds(b)]))
  // Even a visible patch of water needs its complete reflected scene.
  // Skip the pass only if the physical sheet itself is behind a slab.
  function visibleSheet(box,target){
    return frustum.intersectsBox(box)&&(!target?.walkEye||
      !behindSlab(sheets.get(box),0,target.walkEye,target.level))
  }
  function seesLake(camera,target){
    if(!bay.some(b=>visibleSheet(b,target)))return false
    const {x,y,z}=camera.position
    if(!camera.isPerspectiveCamera||y<=0||Math.abs(x)>54||Math.abs(z)>38)return true
    // At ground level, bound all eye rays to the far edges of the lake.
    // If even their extreme points meet solid land, the bank hides every
    // water pixel. Keep the mirror active at grazing and above the pier.
    const minX=(.735*x-y*54)/(y+.735)
    const maxZ=(.735*z+y*38)/(y+.735)
    return minX<=-47.98||(minX<=-15.98&&maxZ>=24.98)
  }
  function seesPool(camera,target){
    if(!visibleSheet(pool,target))return false
    if(!camera.isPerspectiveCamera)return true
    // Highest possible sightline over the bronze liner at the nearer
    // edge, starting at the opposite waterline. Test both axes and
    // leave clearance for MSAA and near-plane clipping at the coping.
    const {x,y,z}=camera.position
    const dx=Math.abs(x-37)-7.98,dz=Math.abs(z-4)-1.48
    const over=Math.max(dx/15.96,dz/2.96,0)
    return Math.max(dx,dz)<.18||(y-.604)/(1+over)>.116
  }
  function waterMask(camera,rain,target){
    let mask=rain>0?4:0
    if(camera.position.y>-.74){
      if(seesLake(camera,target))mask|=1
      // The point where the reflected ray crosses the lake lies between
      // the eye and the object in plan. For two points inside the survey
      // rectangle this point cannot lie in the extended lake.
      else if(outer.some(b=>visibleSheet(b,target)))mask|=1|distantMirror
    }
    if(camera.position.y>.604&&seesPool(camera,target))mask|=2
    return mask
  }
  const rain=rainfall(scene,env)
  env.lightLevel??={value:1}
  env.dayGain??={value:1}
  env.hazeColor={value:new T.Color(0xf2cab0)}
  env.sunTint={value:new T.Color(0xffdfa3)}
  const releaseFacade=facade(root,env)
  const mirror=reflections(scene,cam,renderer,env)
  let beds=[],nearGrass
  const releaseGround=retainGround(root,env,(root,env,data)=>{
    beds=grow(root,env,data)
    nearGrass=lawn(root,env,data)
    // Bounds already contain the maximum wind excursion. Convert them
    // once to the absolute building coordinate system for the slab test.
    for(const bed of beds){
      bed.userData.floorBounds=floorBounds(bed.geometry.boundingBox)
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
    if(m.parent?.userData.site>0&&m.isInstancedMesh)m.userData.siteBatch=true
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
        scene.fog.color.set(0xf2cab0).lerp(new T.Color(0x899eac),c)
        env.hazeColor.value.copy(scene.fog.color)
        scene.fog.near=camera===cam?234-26*r:9-6*r
        scene.fog.far=camera===cam?443-51*r:204-68*r
        sun.color.copy(warm).lerp(cool,c)
        sun.intensity=3.74-2.89*c-.38*r
        sky.intensity=1.15+.5*c-.45*r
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
    return {ratio,beforeRender(gather){
      camera.updateMatrixWorld()
      if(!env.preset&&env.canopyShadow&&renderer.shadowMap.needsUpdate)primeShadow(renderer,scene)
      // Perspective density is measured in drawing-buffer pixels. A complete
      // cell suffix can be skipped only when every affected card has shrunk
      // to zero. Static shadow maps are always built from full geometry.
      const focal=camera.isPerspectiveCamera&&!env.crowns?.[0]?.userData.forceFull?h*.5*camera.projectionMatrix.elements[5]:1e6
      uniforms(env).crownFocal.value=focal
      uniforms(env).plantEye.value=camera.position
      for(const m of env.crowns||[]){
        const {full,count,size}=m.userData.crown
        const {center,radius}=m.boundingSphere
        const v=camera.matrixWorldInverse.elements
        const near=-(v[2]*center.x+v[6]*center.y+v[10]*center.z+v[14])-radius
        m.userData.crown.limit=m.count=!renderer.shadowMap.needsUpdate&&near>size*focal/9?full:count
      }
      if(capture||wasCropped||target?.scissorTest||!pose.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)){
        vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        if(target?.scissorTest)cropProjection(vp,target)
        frustum.setFromProjectionMatrix(vp)
        const eye=target?.walkEye
        for(const bed of beds){
          bed.visible=frustum.intersectsBox(bed.geometry.boundingBox)&&
            (!eye||!behindSlab(bed.userData.floorBounds,0,eye,target.level))
          if(bed.visible)bed.userData.selectPlants(frustum)
        }
        mirror.capture(camera,waterMask(camera,r,target),gather)
        nearGrass?.(camera,frustum)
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
