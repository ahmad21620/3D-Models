import * as T from 'three'

// Taper both the crease and the edge curl to zero at the petiole. The
// midrib starts at the same local point used by conservatory's stem.
export function leafBlade(){
 const g=new T.BufferGeometry(),verts=[],idx=[],uv=[]
 const widths=[.009,.302,.459,.494,.411,.234,.004]
 for(let i=0;i<widths.length;i++){
   const t=i/(widths.length-1),w=widths[i],fold=4*t*(1-t)
   const arc=t*(1.17*t*t-.47),bend=.064*t*(1.58*t-1)
   for(const j of [-1,0,1]){
     const x=bend+j*w*(1+j*(.08-.19*t))
     const z=arc+fold*(j*(.37*t-.16)-Math.abs(j)*.24)
     verts.push(x,t-.5,z)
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

// Broad, pinnately cleft foliage. The central spine stays continuous
// while pairs of close outer stations cut a slot back toward the midrib.
// Curl both edges away from the crown and roll each lobe separately.
export function splitLeaf(){
 const g=new T.BufferGeometry(),verts=[],idx=[],uv=[]
 const profile=[[0,.006],[.054,.302],[.139,.423],[.177,.122],[.193,.454],
   [.294,.497],[.335,.106],[.35,.49],[.474,.461],[.52,.083],[.529,.443],
   [.65,.36],[.682,.067],[.704,.315],[.824,.203],[.93,.079],[1,.003]]
 for(const [i,[t,w]] of profile.entries()){
   const mid=.107*t*(1.-t),drape=t*(t*t*1.41-.43)
   for(const side of [-1,0,1]){
     const r=side*w,flute=.22*Math.sin(16*t+side)
     const sweep=t+r*r*(.42+.111*side)
     verts.push(mid+r,sweep-.5,drape+r*(.61*t-.22)-r*r*(1.02+flute))
     uv.push(.5+r,sweep)
   }
   if(i)for(const j of [0,1]){
     const a=i*3+j
     idx.push(a-3,a-2,a,a,a-2,a+1)
   }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 g.computeVertexNormals()
 return g
}
