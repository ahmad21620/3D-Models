import * as T from 'three'

// Shape the revetment once. Correlated strata and two shorter bands of
// erosion perturb the surface before normals are regenerated. The dry top,
// darker water line and mineral veins stay fixed to the stone as it rotates.
function limestone(band){
 const g=new T.IcosahedronGeometry(.5,1)
 const p=g.attributes.position
 const colors=[]
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const shelf=y+.23*x-.12*z
   const seam=Math.sin(shelf*25+Math.sin(7*x)*.48+band)
   const ridge=Math.cos(8*x+7*z+band)*Math.sin(14*z-3*y)
   const radius=1+.14*ridge+.064*seam+.04*Math.cos(21*x-13*z)
   const h=Math.tanh(3.2*y)*.47
   p.setXYZ(i,x*radius+.061*seam,h*(.94+.08*ridge),z*radius)
   const wet=T.MathUtils.smoothstep(y,-.29,.19)
   const tone=(.65+wet*.45)*(.94+.13*ridge+.22*Math.max(0,seam)**5)
   colors.push(tone,tone*.984,tone*.936)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 return g
}
export function breakwater(root){
 const bins=[[],[],[]],pose=new T.Object3D()
 function place(tint,x,y,z,w,h,d,yaw=0,tilt=0,roll=0){
   pose.rotation.set(tilt,yaw,roll,'YXZ')
   pose.position.set(x,y,z)
   pose.scale.set(w,h,d)
   pose.updateMatrix()
   bins[Math.abs(Math.floor(97*x+31*z))%3].push([pose.matrix.clone(),new T.Color(tint)])
 }
 function finish(){
   for(const [i,rocks] of bins.entries()){
     const m=new T.MeshStandardMaterial({roughness:.83,vertexColors:true})
     const mesh=new T.InstancedMesh(limestone(i*2.15),m,rocks.length)
     mesh.userData.siteBatch=true
     mesh.userData.limestone=true
     mesh.receiveShadow=mesh.castShadow=true
     rocks.forEach(([matrix,color],j)=>{mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,color)})
     root.add(mesh)
   }
 }
 return {place,finish}
}
