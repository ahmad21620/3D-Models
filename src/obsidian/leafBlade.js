import * as T from 'three'

// A bent lamina with a central crease and a tapered tip. Both sides are
// explicit so the same mesh can be used in the GLB and in the editor.
export function leafBlade(){
 const g=new T.BufferGeometry(),verts=[],idx=[],uv=[]
 for(let i=0;i<=4;i++){
   const t=i*.25,w=[.014,.42,.5,.34,.005][i]
   for(const j of [-1,0,1]){
     verts.push(j*w,t-.5,1.3*(t-.4)**2-.22+(1-Math.abs(j))*.23)
     uv.push((j+1)*.5,t)
   }
   if(i)for(const j of [0,1]){
     const a=i*3+j
     idx.push(a-3,a-2,a,a,a-2,a+1)
   }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
