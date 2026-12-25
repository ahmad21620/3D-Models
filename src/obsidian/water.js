import * as T from 'three'

// Orthographic projection lets the lake, wet streets and pool share one
// reflection camera. Correct the sampled height for each horizontal surface.
export function reflections(scene, camera, renderer, env) {
  const target = new T.WebGLRenderTarget(512, 320)
  let mirror = camera.clone()
  const transform = new T.Matrix4()
  const reflect = {value:target.texture}
  const matrix = {value:transform}
  const view = {value:new T.Vector3()}
  const surfaces = []
  const material = new T.ShaderMaterial({
    uniforms:{...env,reflectTex:reflect,mirrorVP:matrix,eye:view},
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D reflectTex,grain;
      uniform mat4 mirrorVP;
      uniform float time,rain,cloud;
      uniform vec3 eye;
      varying vec3 world;
      float wave(vec2 p){return texture2D(grain,p).r;}
      void main(){
        vec2 p=world.xz;
        bool pool=world.y>0.;
        // Distance to the two adjoining land rectangles at the L-shaped inlet.
        float shore=min(max(0.,-16.-p.x),length(max(vec2(-48.-p.x,p.y-25.),0.)));
        shore=min(shore,max(0.,p.y+3.));
        vec2 a=p*vec2(.055,.19)+time*vec2(.013,.029);
        vec2 b=p*vec2(.14,.41)-time*vec2(.025,.037);
        vec2 n=texture2D(grain,a).rg+texture2D(grain,b).gr-1.;
        n+=.33*(texture2D(grain,p*.3+time*.075).gb-.5);
        float depth=pool?.27:smoothstep(.0,7.,shore+n.x*1.6);
        vec3 base=mix(vec3(.07,.38,.31),vec3(.003,.060,.094),depth);
        float caustic=1.-smoothstep(.0,.08,abs(wave(.076*p+n*.044+time*.004)-.54));
        base+=vec3(.14,.24,.135)*caustic*(1.-depth);
        vec4 projected=mirrorVP*vec4(world.x,-world.y,world.z,1.);
        vec2 uv=projected.xy/max(.001,projected.w)*.5+.5;
        vec3 ray=isOrthographic?eye:normalize(cameraPosition-world);
        vec4 reflection=texture2D(reflectTex,uv+n*.006);
        vec3 sky=mix(vec3(.13,.32,.49),vec3(.93,.68,.39),pow(max(0.,dot(ray.xz,vec2(.8,-.6))),4.));
        vec3 reflected=reflection.rgb+sky*(1.-reflection.a);
        float fresnel=.085+.66*pow(1.-clamp(ray.y+n.y*.38,0.,1.),3.);
        vec3 col=mix(base,reflected,min(.94,fresnel+.31*reflection.a));
        float sparkle=smoothstep(.54,.77,n.x*.49+n.y)*smoothstep(.4,.83,wave(p*.24+time*.021));
        col+=vec3(1.,.88,.59)*sparkle*.92*(1.-cloud);
        col+=.025*n.y+.055*rain*smoothstep(.68,.77,wave(p*.47+time*.028));
        if(!pool)col+=vec3(.33,.51,.44)*(1.-smoothstep(.08,.75,shore+n.x))*smoothstep(.2,.62,n.y+.4);
        if(!pool){
          float dock=length(max(abs(p-vec2(-32.5,27.)) - vec2(3.55,5.),0.));
          col*=mix(.48,1.,smoothstep(.15,1.55,min(shore,dock)));
        }
        gl_FragColor=vec4(max(col,.001)*mix(vec3(1.),vec3(.55,.69,.8),cloud),1.);
        #include <colorspace_fragment>
      }`
  })
  function plane(w,h,x,y,z){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),material)
    m.rotation.x=-Math.PI/2
    m.position.set(x,y,z)
    scene.add(m)
    surfaces.push(m)
  }
  // The ground conceals the rest of the lake. Restrict its expensive
  // wave shading to the two strips beyond the actual shore.
  plane(6,41,-51,-.74,17.5)
  plane(32,13,-32,-.74,31.5)
  plane(15.96,2.96,37,.604,4)
  function capture(active=camera){
    if(mirror.type!==active.type)mirror=active.clone()
    const {width,height}=renderer.domElement
    const scale=Math.min(.48,720/width)
    target.setSize(Math.round(width*scale),Math.round(height*scale))
    mirror.copy(active)
    mirror.position.y*=-1
    mirror.up.set(0,-1,0)
    const direction=active.getWorldDirection(new T.Vector3())
    direction.y*=-1
    mirror.lookAt(direction.add(mirror.position))
    mirror.updateMatrixWorld()
    transform.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    active.getWorldDirection(view.value).negate()
    const hidden=[...surfaces]
    scene.traverse(m=>{
      if(m.visible && m.userData.skipMirror)hidden.push(m)
    })
    hidden.forEach(m=>m.visible=false)
    // Hidden surfaces must still cast shadows in the main view.
    const pending=renderer.shadowMap.needsUpdate
    renderer.setRenderTarget(target)
    try { renderer.render(scene,mirror) }
    finally {
      renderer.setRenderTarget(null)
      renderer.shadowMap.needsUpdate=pending
      hidden.forEach(m=>m.visible=true)
    }
  }
  return {capture,reflect,matrix,dispose:()=>target.dispose()}
}
