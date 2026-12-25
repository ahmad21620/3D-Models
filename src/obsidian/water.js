import * as T from 'three'
import {portalScissor} from './portalScissor'
import {apertureCull} from './spatialBatches'

// Reflect both the view and its basis about y=height. A second flip in
// view space keeps the camera right handed, including a rolled camera.
// Replace row 3 by the water plane in clip space. The opposite far corner
// fixes its scale for perspective, view offsets and orthographic lenses.
const flip=new T.Matrix4().makeScale(1,-1,1)
export function reflectedView(source,mirror,height){
  source.updateMatrixWorld()
  mirror.copy(source,false)
  mirror.matrix.copy(flip).setPosition(0,2*height,0).multiply(source.matrixWorld).multiply(flip)
  mirror.matrix.decompose(mirror.position,mirror.quaternion,mirror.scale)
  mirror.updateMatrixWorld(true)
  const p=mirror.projectionMatrix
  p.premultiply(flip).multiply(flip)
  const plane=new T.Vector4(0,1,0,-height).applyMatrix4(mirror.matrixWorld.clone().transpose())
  const corner=new T.Vector4(Math.sign(plane.x)||1,Math.sign(plane.y)||1,1,1)
    .applyMatrix4(mirror.projectionMatrixInverse.copy(p).invert())
  const d=plane.dot(corner)
  if(d<=1e-7)return false
  plane.multiplyScalar(2/d)
  for(let i=0;i<4;i++)p.elements[i*4+2]=plane.getComponent(i)-p.elements[i*4+3]
  mirror.projectionMatrixInverse.copy(p).invert()
  return true
}

export function reflections(scene,camera,renderer,env){
  const sheets=[],hidden=[],crop=portalScissor(),clip=apertureCull(scene)
  function sheet(level,name){
    const target=new T.WebGLRenderTarget(1,1)
    const matrix={value:new T.Matrix4()},reflect={value:target.texture},view={value:new T.Vector3()}
    const layer={level,name,target,matrix,reflect,view,mirror:camera.clone(),bounds:[]}
    target.texture.name=name+'-mirror'
    sheets.push(layer)
    return layer
  }
  const lake=sheet(-.74,'lake'),pool=sheet(.604,'pool'),road=sheet(.10,'road')
  function flat(layer){
    return new T.ShaderMaterial({
      uniforms:{...env,reflectTex:layer.reflect,mirrorVP:layer.matrix,eye:layer.view},
      vertexShader:`
        varying vec3 world;
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        uniform sampler2D reflectTex;
        uniform mat4 mirrorVP;
        varying vec3 world;
        void main(){
          vec4 q=mirrorVP*vec4(world,1.);
          vec4 reflection=texture2D(reflectTex,q.xy/q.w*.5+.5);
          gl_FragColor=vec4(reflection.rgb+vec3(.18,.31,.48)*(1.-reflection.a),1.);
          #include <colorspace_fragment>
        }`
    })
  }
  function plane(layer,w,h,x,z){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),layer.material??=flat(layer))
    m.name=layer.name+'-water'
    m.userData.skipMirror=true
    m.rotation.x=-Math.PI/2
    m.position.set(x,layer.level,z)
    layer.bounds.push(new T.Box3().setFromObject(m))
    scene.add(m)
  }
  plane(lake,6,41,-51,17.5)
  plane(lake,32,13,-32,31.5)
  plane(pool,15.96,2.96,37,4)

  function capture(active,mask,reset){
    if(!mask)return
    const old=renderer.getRenderTarget(),pending=renderer.shadowMap.needsUpdate
    const {width,height}=renderer.domElement
    const scale=Math.min(.5,800/width)
    // Site batches packed for the previous main view cannot be reused
    // directly. Its reverse view may expose the pier and new branches.
    reset?.()
    const tower=scene.getObjectByName('reflected-obsidian')
    if(tower)tower.visible=true
    scene.traverse(m=>{
      if(m.visible&&m.userData.skipMirror)hidden.push(m)
    })
    for(const m of hidden)m.visible=false
    renderer.shadowMap.needsUpdate=false
    try{
      for(let j=0;j<sheets.length;j++){
        if(!(mask&(1<<j)))continue
        const s=sheets[j],{matrix,target,level,bounds}=s
        if(s.mirror.type!==active.type)s.mirror=active.clone()
        if(!reflectedView(active,s.mirror,level))continue
        target.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)))
        matrix.value.multiplyMatrices(s.mirror.projectionMatrix,s.mirror.matrixWorldInverse)
        active.getWorldDirection(s.view.value).negate()
        target.scissorTest=false
        let restore
        if(bounds.length){
          // Use the ordinary mirrored projection to crop the water footprint.
          // Its exact surface sits on the oblique near plane.
          const vp=active.projectionMatrix.clone().premultiply(flip).multiply(flip).multiply(s.mirror.matrixWorldInverse)
          if(!crop(target,vp,...bounds))continue
          const v=target.scissor
          v.set(v.x-12,v.y-12,v.z+24,v.w+24)
          restore=clip(matrix.value.clone(),target)
        }
        try{
          renderer.setRenderTarget(target)
          renderer.render(scene,s.mirror)
        }finally{restore?.()}
      }
    }finally{
      renderer.setRenderTarget(old)
      renderer.shadowMap.needsUpdate=pending
      for(const m of hidden)m.visible=true
      hidden.length=0
      if(tower)tower.visible=false
    }
  }
  return {capture,reflect:road.reflect,matrix:road.matrix,dispose:()=>sheets.forEach(s=>s.target.dispose())}
}
