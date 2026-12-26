import * as T from 'three'
import {scale,districtPosition} from './site'
import {rise,outline} from './plans'
import {attachDepth} from './hardwareSun'

// Walk draws the building and landscape in different coordinate systems.
// Bake the building envelope into the local landscape shadow in site units.
function envelope(){
 const group=new T.Group(),material=new T.MeshBasicMaterial()
 group.position.set(...districtPosition(0,0,0))
 group.scale.setScalar(scale)
 function body(vertices,base,top){
   const shape=new T.Shape(vertices.map(([x,z])=>new T.Vector2(x,-z)))
   const geo=new T.ExtrudeGeometry(shape,{depth:top-base,bevelEnabled:false}).rotateX(-Math.PI/2)
   const part=new T.Mesh(geo,material)
   part.position.y=base
   part.castShadow=true
   group.add(part)
 }
 for(const i of [1,3,6])body(outline(i),rise[i],rise[i===1?3:6]+(i===6?3.63:0))
 body([[42,19.36],[45.71,19.36],[45.71,25.84],[42,25.84]],2.97,3.54)
 for(const z of [3,11,16]){
   const column=new T.Mesh(new T.CylinderGeometry(.29,.29,7.8,16),material)
   column.position.set(63,3.9,z)
   column.castShadow=true
   group.add(column)
 }
 return group
}

export function approachShadow(renderer,scene,root,sun,dir){
 const local=sun.shadow.clone()
 local.mapSize.set(1024,1024)
 attachDepth(local)
 Object.assign(local.camera,{left:-12,right:12,bottom:-12,top:12,near:.25,far:144})
 local.camera.updateProjectionMatrix()
 const source={value:null}
 const sunlight=T.ShaderChunk.lights_fragment_begin.replace(/directLight.color \*= [^;]*getShadow\( directionalShadowMap[^;]+;/,line=>`
   if(receiveShadow && directLight.visible && all(lessThan(abs(arrivalCoord.xy-.5),vec2(.497)))){
     directLight.color*=getShadow(arrivalDepth,vec2(1024.),1.,-.00012,1.,arrivalCoord);
   }else{${line}}`)
 if(sunlight===T.ShaderChunk.lights_fragment_begin)throw Error('Check directional shadow chunk')
 const seen=new Set()
 root.traverse(o=>{
   const mat=o.material
   if(!o.receiveShadow||!mat?.isMeshStandardMaterial||!(o.name==='asphalt'||o.name==='meadow'||o.name==='kerb'||o.name==='flags'||o.parent===root&&o.isInstancedMesh&&o.geometry.type==='BoxGeometry'))return
   if(seen.has(mat))return
   seen.add(mat)
   const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+'-approach'
   mat.onBeforeCompile=function(s,r){
     prev.call(this,s,r)
     s.uniforms.arrivalVP={value:local.matrix}
     s.uniforms.arrivalDepth=source
     s.vertexShader='uniform mat4 arrivalVP; varying vec4 arrivalCoord;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       vec4 nearPoint=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         nearPoint=instanceMatrix*nearPoint;
       #endif
       arrivalCoord=arrivalVP*(modelMatrix*nearPoint+vec4(0.,.016,0.,0.));`)
     s.fragmentShader='uniform sampler2D arrivalDepth; varying vec4 arrivalCoord;\n'+s.fragmentShader.replace('#include <lights_fragment_begin>',sunlight)
   }
 })
 return {dispose:()=>local.dispose(),bake(){
   // Use a camera looking away from the entire district. Only the light's
   // orthographic frustum populates the depth map. No colour pass is retained.
   const saved=sun.shadow,at=sun.target.position.clone(),from=sun.position.clone()
   const mass=envelope(),away=new T.PerspectiveCamera(30,1,.1,1)
   away.position.set(0,300,0)
   const target=renderer.getRenderTarget(),scratch=new T.WebGLRenderTarget(1,1)
   try{
     scene.add(mass)
     sun.shadow=local
     sun.target.position.set(15.8,.27,-7.635)
     sun.position.copy(sun.target.position).addScaledVector(dir,72)
     renderer.setRenderTarget(scratch)
     renderer.shadowMap.needsUpdate=true
     renderer.render(scene,away)
     source.value=local.map.depthTexture
   }finally{
     renderer.setRenderTarget(target)
     scratch.dispose()
     sun.position.copy(from)
     sun.target.position.copy(at)
     sun.shadow=saved
     scene.remove(mass)
     mass.children[0].material.dispose()
     for(const m of mass.children)m.geometry.dispose()
   }
 }}
}
