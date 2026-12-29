import * as T from 'three'

// One static draw per family. Build in local coordinates and bake each
// transform into the stream, including the small returns on the metalwork.
function fabrication(){
 const positions=[],colors=[],uvs=[],indices=[]
 const pose=new T.Matrix4(),point=new T.Vector3(),tint=new T.Color()
 function place(x,y,z,a=0,s=1){
   pose.makeRotationY(a).scale(point.set(s,s,s)).setPosition(x,y,z)
 }
 function vertex(p,u,v){
   point.fromArray(p).applyMatrix4(pose)
   positions.push(point.x,point.y,point.z)
   colors.push(tint.r,tint.g,tint.b)
   uvs.push(u,v)
   return uvs.length/2-1
 }
 function face(color,a,b,c,d,uv){
   tint.set(color)
   const [u,v,w,h]=uv||[.99,.01,0,0]
   const i=vertex(a,u,v)
   vertex(b,u+w,v);vertex(c,u+w,v+h);vertex(d,u,v+h)
   indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 function tube(color,a,b,r,n=5){
   const start=new T.Vector3(...a),end=new T.Vector3(...b)
   const axis=end.clone().sub(start).normalize()
   const X=new T.Vector3(0,Math.abs(axis.y)>.9?0:1,Math.abs(axis.y)>.9?1:0).cross(axis).normalize()
   const Y=new T.Vector3().crossVectors(axis,X)
   let low,high
   for(let j=0;j<=n;j++){
     const angle=2*Math.PI*j/n
     const v=X.clone().multiplyScalar(r*Math.cos(angle)).addScaledVector(Y,r*Math.sin(angle))
     const p=v.clone().add(start).toArray(),q=v.add(end).toArray()
     if(j)face(color,low,p,q,high)
     low=p;high=q
   }
 }
 function finish(name,material){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
   g.setIndex(indices)
   g.computeVertexNormals()
   material.side=T.DoubleSide
   const mesh=new T.Mesh(g,material)
   mesh.receiveShadow=mesh.castShadow=true
   mesh.name=name
   return mesh
 }
 return {place,face,tube,finish}
}

// Original plates. The last few texels remain white for the unprinted
// poles, galvanized backs and edge folds sharing the same material.
function plates(){
 const sheet=document.createElement('canvas')
 sheet.width=1024;sheet.height=512
 const pen=sheet.getContext('2d')
 const fill=(color,x,y,w,h)=>{pen.fillStyle=color;pen.fillRect(x,y,w,h)}
 const stroke=(color,width,...points)=>{
   pen.strokeStyle=color;pen.lineWidth=width;pen.beginPath()
   for(const [x,y] of points)pen.lineTo(x,y)
   pen.stroke()
 }
 const ivory='#f3f1e7',blue='#17589d',ink='#192128'
 fill('white',0,0,1024,512)
 fill(ivory,0,0,256,256);fill(blue,6,6,244,244)
 pen.fillStyle=ivory;pen.beginPath();pen.moveTo(128,26);pen.lineTo(234,216);pen.lineTo(22,216);pen.fill()
 pen.fillStyle=ink;pen.beginPath();pen.arc(137,97,11,0,Math.PI*2);pen.fill()
 stroke(ink,15,[132,111],[118,146],[134,163],[160,187])
 stroke(ink,12,[125,143],[108,181],[98,190])
 stroke(ink,9,[109,150],[109,126],[131,114],[144,136],[161,140])
 for(let x=45;x<212;x+=32)fill(ink,x,195,22,10)
 fill(blue,262,6,244,244)
 pen.fillStyle=ivory;pen.font='bold 216px sans-serif';pen.fillText('P',303,207)
 for(const [i,label] of ['Obsidian','Lake House'].entries()){
   const y=i*232+7
   fill(ink,518,y,500,219);fill(ivory,523,y+5,490,209)
   pen.font='bold 62px sans-serif';pen.fillStyle=ink
   pen.fillText(label,551,y+132,312)
   stroke(ink,14,[936,y+166],[936,y+50])
   stroke(ink,14,[888,y+97],[936,y+49],[984,y+97])
 }
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}

const streetSigns=[
 // right-hand approaches to the zebra crossings
 [20.39,4.84,Math.PI,0],[23.61,13.16,0,0],
 [26,7.37,Math.PI/2,0],[17.98,10.66,-Math.PI/2,0],
 [-17.36,-24.12,0,0],[-15.04,-29.64,Math.PI/2,0],
 [-22.96,-26.36,-Math.PI/2,0],[20.36,-31.97,Math.PI,0],
 [20.31,-13.6,Math.PI,1],[23.67,-4.45,0,1],
 [-10.2,-29.64,Math.PI/2,3],[-.7,-26.36,-Math.PI/2,2]
]

export function roadside(root){
 const {place,face,tube,finish}=fabrication()
 const metal=0x9ca5a3,strap=0x596362
 for(const [x,z,a,id] of streetSigns){
   place(x,.18,z,a)
   const w=id<2?.172:.397,h=id<2?.172:.173,y=1.316
   tube(metal,[0,0,0],[0,y+h-.024,0],.017,10)
   tube(strap,[0,0,0],[0,.053,0],.032,10)
   for(const dy of [-.092,.092]){
     tube(strap,[-w*.82,y+dy,.012],[w*.82,y+dy,.012],.012,5)
     tube(metal,[0,y+dy-.012,0],[0,y+dy+.012,0],.022,8)
   }
   const uv=id<2?[.004+id*.25,.508,.242,.484]:[.507,1-(225+232*(id-2))/512,.486,.423]
   const ring=t=>[[-w,y-h,t],[w,y-h,t],[w,y+h,t],[-w,y+h,t]]
   const front=ring(.033),rear=ring(.021)
   face(0xffffff,...front,uv)
   face(0x838981,...rear)
   for(let j=0;j<4;j++)face(metal,front[j],rear[j],rear[(j+1)%4],front[(j+1)%4])
 }
 const mat=new T.MeshStandardMaterial({vertexColors:true,map:plates(),roughness:.48,metalness:.18})
 root.add(finish('Street plates',mat))
 return streetSigns.map(([x,z])=>[x,z,.035])
}

// A moored fractional sloop. Loft the waterline and sheer independently,
// taper the coachroof, then run the stays to the chainplates on deck.
export function moorings(scene){
 const {place,face,tube,finish}=fabrication()
 const ivory=0xeee9d9,metal=0xa9adb0,teak=0x997552,glass=0x233d48
 function sloop(x,z,yaw,size,livery){
   place(x,-.74,z,yaw,size)
   const stations=[[-2.25,.57,.53],[-1.95,.71,.52],[-1.42,.82,.502],[-.72,.87,.49],[.15,.85,.51],
     [.78,.768,.542],[1.35,.612,.58],[1.83,.397,.634],[2.25,.134,.69],[2.4,.011,.714]]
   for(const side of [-1,1]){
     let last
     for(const [u,w,y] of stations){
       const section=[[u*.91,-.14,w*side*.71],[u*.96,.053,w*side*.87],[u*.984,y*.66,w*side*.978],
         [u*.992,y*.75,w*side*.992],[u,y-.022,w*side],[u,y,w*side],[u,y+.012,0]]
       const finishes=[livery,ivory,livery,ivory,teak,ivory]
       if(last)for(let k=0;k<6;k++)face(finishes[k],last[k],section[k],section[k+1],last[k+1])
       else for(let k=0;k<5;k++)face(ivory,section[k],section[k+1],[-2.25,.54,0],[-2.05,-.14,0])
       last=section
     }
     let rail
     for(const [i,[u,w,y]] of stations.entries()){
       if(i%2&&i!==stations.length-1)continue
       const foot=[u,y,w*side*.958],top=[u,y+.272,w*side*.958]
       tube(metal,foot,top,.009)
       if(rail)tube(metal,rail,top,.005,3)
       rail=top
     }
     for(const [i,[u,v]] of [[-1.42,-.19],[-.19,.64],[.64,1.34]].entries()){
       const H=i===2?.768:.961
       face(ivory,[u,.48,side*.557],[v,.51,side*.557],[v,H,side*.45],[u,.961,side*.45])
       if(side===1)face(ivory,[u,.961,-.45],[u,.961,.45],[v,H,.45],[v,H,-.45])
       face(glass,[u+.04,.678,side*.526],[v-.06,.678,side*.526],[v-.06,H-.045,side*.473],[u+.04,.916,side*.473])
     }
     tube(metal,[.17,6.51,0],[.02,.52,.73*side],.006,3)
     tube(metal,[.17,3.8,0],[.17,3.86,.596*side],.016)
   }
   face(glass,[-1.42,.51,-.55],[-1.42,.51,.55],[-1.42,.961,.45],[-1.42,.961,-.45])
   face(ivory,[1.34,.58,-.55],[1.34,.58,.55],[1.34,.768,.45],[1.34,.768,-.45])
   tube(ivory,[.17,.944,0],[.17,6.64,0],.029,8)
   tube(metal,[.17,6.51,0],[-2.23,.54,0],.006,3)
   tube(ivory,[.17,6.17,0],[2.33,.72,0],.022)
   tube(livery,[.17,1.57,0],[-1.98,1.56,0],.097,8)
   tube(metal,[.17,1.46,0],[-2.02,1.46,0],.034)
   tube(teak,[-1.56,1.46,0],[-1.91,.54,0],.014)
   tube(teak,[2.39,.7,0],[3.27,-.016,0],.012)
   tube(0xdd7d32,[3.19,.018,0],[3.19,.163,0],.087,8)
 }
 sloop(-43.8,48.9,.46,1.12,0x1d3d5a)
 sloop(-29.8,63.4,.91,.89,0x713b2c)
 sloop(-76,43.2,.72,.92,0x164249)
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.52})
 const group=finish('Moorings',mat)
 group.layers.enable(1)
 scene.add(group)
}
