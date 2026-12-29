import * as T from 'three'
import {skyGLSL} from './atmosphere'

// Periodic wave derivatives, packed as slopes. Filtering slopes before
// normalizing avoids specular shimmer from distant subpixel capillaries.
export function rippleMap(){
  const n=128,data=new Uint8Array(2*n*n)
  const cos=Float32Array.from({length:n},(_,i)=>Math.cos(i*Math.PI*2/n))
  const waves=[[5,3],[7,-5],[2,11],[17,6],[-8,15],[23,-7],[3,29],[-31,-19],[37,13]]
  const dirs=waves.map(([a,b])=>[a,b,a/Math.hypot(a,b),b/Math.hypot(a,b)])
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let u=0,v=0,i=0
    for(const [a,b,dx,dz] of dirs){
      const h=cos[(x*a+y*b+31*i++)&(n-1)]
      u+=dx*h;v+=dz*h
    }
    const p=(x+n*y)*2
    data[p]=Math.round(127.5+u*18)
    data[p+1]=Math.round(127.5+v*18)
  }
  const map=new T.DataTexture(data,n,n,T.RGFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

export function surfaceMaterial(layer,env,ripples){
  return new T.ShaderMaterial({
    defines:layer.name==='pool'?{BASIN:1}:env.valley?{VALLEY:1}:{},
    uniforms:{...env,vista:env.horizon,ripples:{value:ripples},reflectTex:layer.reflect,mirrorVP:layer.matrix,parallelEye:layer.view},
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      ${skyGLSL}
      uniform float time;
      uniform sampler2D grain,reflectTex,ripples;
      uniform mat4 mirrorVP;
      uniform vec3 parallelEye;
      varying vec3 world;
      #ifdef BASIN
        const vec2 halfSize=vec2(7.98,1.48);
        const vec3 extinction=vec3(1.48,.57,.45);
        const vec3 scatter=vec3(.012,.115,.132);
        const float strength=.24;
        float edge(vec2 p){
          vec2 sides=halfSize-abs(p-vec2(37.,4.));
          return min(sides.x,sides.y);
        }
        vec3 bottom(vec2 p,vec3 ray,float bank,out float travel){
          vec2 dir=ray.xz;
          vec2 local=p-vec2(37.,4.);
          vec2 wall=(halfSize-local*sign(dir))/max(abs(dir),vec2(.0001));
          float bed=.64/-ray.y;
          travel=min(bed,min(wall.x,wall.y));
          vec2 hit=local+travel*dir;
          vec2 tile=(hit+halfSize)*9.;
          vec2 uv=tile;
          if(travel<bed)uv=vec2(wall.x<wall.y?tile.y:tile.x,-ray.y*travel*9.);
          vec2 dst=abs(fract(uv+.5)-.5);
          vec2 gap=1.-smoothstep(vec2(.012),.019+fwidth(uv),dst);
          float seam=max(gap.x,gap.y)*(1.-smoothstep(.2,.8,max(fwidth(uv.x),fwidth(uv.y))));
          float tone=texture2D(grain,(floor(uv)+.5)/128.).b;
          vec3 enamel=mix(vec3(.23,.44,.47),vec3(.46,.59,.56),tone);
          return mix(enamel,vec3(.68,.71,.64),seam)*(.56+.44*smoothstep(.01,.29,bank));
        }
      #else
        const vec3 extinction=vec3(2.6,1.48,1.33);
        const vec3 scatter=vec3(.012,.052,.059);
        const float strength=1.;
        float edge(vec2 p){
          // Distance to the two banks of the L-shaped inlet.
          float inside=length(max(vec2(-48.-p.x,p.y-25.),vec2(0.)));
          #ifdef VALLEY
            // Beyond the headlands the finite ends of the banks replace
            // the two infinite half planes of the smaller survey sheet.
            float east=length(max(vec2(-16.-p.x,p.y-38.),vec2(0.)));
            float north=length(max(vec2(-54.-p.x,p.y+3.),vec2(0.)));
            return min(min(east,north),inside);
          #else
            return min(min(-16.-p.x,p.y+3.),inside);
          #endif
        }
        vec3 bottom(vec2 p,vec3 ray,float bank,out float travel){
          float depth=.052+min(2.4,bank*.54)*(.75+.34*texture2D(grain,p*.043).r);
          travel=depth/-ray.y;
          vec2 hit=p+ray.xz*travel;
          vec3 gravel=texture2D(grain,hit*.27).rgb;
          float rock=smoothstep(.27,.53,gravel.g+.17*gravel.b);
          vec3 sand=mix(vec3(.095,.082,.054),vec3(.39,.30,.18),rock)*(.47+gravel.b);
          float deck=length(max(abs(p-vec2(-32.5,26.98))-vec2(3.5,5.),0.));
          return sand*(.45+.55*smoothstep(0.,.51,deck))*(.36+.64*smoothstep(.0,.32,bank));
        }
      #endif
      void main(){
        vec2 p=world.xz;
        float bank=max(.0,edge(p));
        float t=time*(.34+.66*strength);
        vec2 swell=vec2(.031,.017)*sin(dot(p,vec2(2.9,1.6))-t*2.7)
                  +vec2(-.009,.022)*sin(dot(p,vec2(-2.2,5.4))-t*3.5);
        #ifdef VALLEY
          // From the aerial map the capillary ripples no longer cover a
          // pixel. Filter them into a broad, non-periodic wind field.
          if(cameraPosition.y>60.){
            vec2 gust=texture2D(grain,p*.008+t*.001).rg-.5;
            vec2 waves=vec2(dot(p,vec2(.31,.95)),dot(p,vec2(-.95,.31)));
            swell=.041*gust+.026*(texture2D(grain,waves*vec2(.043,.008)+t*.017).gb-.5);
          }
        #endif
        vec2 fine=texture2D(ripples,p*.43-t*vec2(.062,.021)).rg
                 +texture2D(ripples,p.yx*.76+t*vec2(.039,.032)).gr-1.;
        // The moving front shares its direction, speed and epoch with
        // the leafy gust field. Longer waves lose energy in shallow water.
        float gustPower=.85+.24*sin(dot(p,vec2(.34,.19))-.74*time)+.27*rain;
        vec2 slope=(swell*smoothstep(.0,.61,bank)+fine*.126*gustPower)*strength*smoothstep(.0,.17,bank);
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 eye=isOrthographic?parallelEye:normalize(cameraPosition-world);
        vec3 ray=refract(-eye,n,1./1.33);
        float travel;
        vec3 bed=bottom(p,ray,bank,travel);
        float wave=texture2D(ripples,(p+travel*ray.xz)*.27+t*.024).r;
        // Intersect two families of moving caustic folds. Widen and
        // diminish the bands as they approach a pixel across.
        vec2 fold=vec2(wave-.61+.24*fine.x,fine.y+.19*wave-.13);
        vec2 spread=.071+fwidth(fold);
        vec2 lines=(1.-smoothstep(vec2(0.),spread,abs(fold)))*(.071/spread);
        float focus=lines.x+lines.y+lines.x*lines.y;
        bed*=1.+beamStrength*(.62*focus-.094)*smoothstep(.0,.19,bank);
        vec3 below=mix(scatter,bed,exp(-extinction*(travel-ray.y*travel)))*lightLevel*(1.-cloud*.36);
        vec4 q=mirrorVP*vec4(world,1.);
        // Project the difference between the flat and tilted reflection.
        // Keep distortion inside the mirror scissor's twelve-pixel guard.
        vec3 direction=reflect(-eye,n);
        vec3 delta=direction-vec3(-eye.x,eye.y,-eye.z);
        vec4 change=mirrorVP*vec4(delta,0.);
        vec2 ndc=q.xy/q.w;
        vec2 distortion=(change.xy-ndc*change.w)*(isOrthographic?.56:.094);
        vec2 guard=min(vec2(.014),10./vec2(textureSize(reflectTex,0)));
        vec2 uv=ndc*.5+.5+clamp(distortion,-guard,guard);
        vec4 reflection=texture2D(reflectTex,uv);
        vec3 above=reflection.rgb+skyRadiance(direction)*(1.-reflection.a);
        float f=.02006+.97994*pow(1.-clamp(dot(n,eye),0.,1.),5.);
        #ifdef VALLEY
          if(cameraPosition.y>60.){
            float eddy=texture2D(grain,p*.0035).g;
            below*=vec3(.86,1.72,1.59)*(.67+.59*eddy);
            f=.041+.51*f;
          }
        #endif
        float access=.68+.32*smoothstep(.0,.31,bank);
        #ifndef BASIN
          vec2 offset=abs(p-vec2(-32.5,26.98));
          float edgeDistance=length(max(offset-vec2(3.5,5.),0.));
          access*=.53+.47*smoothstep(.0,.57,edgeDistance);
        #endif
        // Finite solar glints on capillary waves. Convolve the lobe
        // with its pixel footprint and conserve its integrated energy.
        vec3 miss=direction-sunDir;
        vec3 dx=dFdx(direction),dy=dFdy(direction);
        float width=.00058+.25*(dot(dx,dx)+dot(dy,dy));
        float glint=.00058/width*exp2(-dot(miss,miss)/width);
        above+=sunTint*(24.*beamStrength*glint*(1.-reflection.a)*(1.-cloud));
        vec3 radiance=mix(below,above,f)*access;
        #ifndef BASIN
          // The local reflection plane terminates in open water on the
          // north and west sides. Match the distant lake before this cut.
          #ifdef VALLEY
            float rim=min(p.x+178.,158.-p.y);
          #else
            float rim=min(p.x+54.,38.-p.y);
          #endif
          if(rim<4.)radiance=mix(skyRadiance(-eye),radiance,smoothstep(.0,4.,rim));
        #endif
        gl_FragColor=vec4(radiance,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
