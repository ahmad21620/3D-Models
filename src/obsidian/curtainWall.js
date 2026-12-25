import * as T from 'three'
import {facades,glazing} from './enclosure'
import {siteGlass} from './siteGlass'
import {site} from './site'

// Render the glass in the outdoor pass, after both scenes have written opaque
// depth. This leaves the view through every pane live, including from indoors.
export function curtainWall(scene,env,position,scale,time){
 const panes=[],pose=new T.Object3D()
 const {sill,head}=glazing
 for(const floor of facades)for(const {i,spans,yaw,at} of floor){
   for(const {lo,hi,kind} of spans){
     if(kind!=='glass')continue
     const [x,z]=at((lo+hi)*.5)
     pose.rotation.y=yaw
     pose.position.set(...position(x,(sill+head)*.5,z,i))
     pose.scale.set((hi-lo)*scale,(head-sill)*scale,1)
     pose.updateMatrix()
     panes.push(pose.matrix.clone())
   }
 }
 env.dayGain??={value:[.78,1,.87,.12][time]}
 const mat=siteGlass(env,0,...site)
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,panes.length)
 panes.forEach((m,i)=>mesh.setMatrixAt(i,m))
 mesh.name='curtain-glass'
 mesh.userData.skipMirror=true
 scene.add(mesh)
}
