import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Local metres, front +Z. The chair's plan follows a half ellipse around
// the back, straightens beside the thighs and rolls into a softer front.
// A common offset curve keeps timber and fabric registered at each height.
const half=Math.PI/2, step=half/10
const end=half+2*step
const signed=(n,p)=>Math.sign(n)*Math.abs(n)**p
function outline(a,r){
 const side=Math.sign(a),t=Math.abs(a),w=.39+r,d=.38+r
 if(t<=half)return [w*Math.sin(a),-d*Math.cos(a)]
 if(t<=end)return [side*w,d*(t-half)]
 const b=(t-end)*half/(Math.PI-end)
 return [side*w*signed(Math.cos(b),.58),d*(end-half+.69*signed(Math.sin(b),.72))]
}

// Rows run around a sweep; each column follows one profile station.
// Cap the two cut ends or close the loop, without duplicate seam vertices.
function surface(rows,loop){
 const positions=[],indices=[],uv=[],n=rows[0].length
 rows.forEach((row,i)=>{
   for(let j=0;j<n;j++){
     const [x,y,z]=row[j]
     positions.push(x,y,z)
     if(loop)uv.push(x+.5,z+.5)
     else uv.push(i*step*.392,y)
     if(!loop&&i===rows.length-1)continue
     const next=(i+1)%rows.length*n,k=(j+1)%n
     if(!loop||j<n-1)indices.push(i*n+j,i*n+k,next+j,next+j,i*n+k,next+k)
   }
 })
 if(loop){
   // Fan each planar inner boundary to one centre point.
   for(const j of [0,n-1]){
     const centre=positions.length/3
     positions.push(0,rows[0][j][1],0)
     uv.push(.5,.5)
     for(let i=0;i<rows.length;i++){
       const a=i*n+j,b=(i+1)%rows.length*n+j
       if(j===0)indices.push(centre,a,b)
       else indices.push(centre,b,a)
     }
   }
 }else{
   // A narrow return inside each rolled end. Keep the end grain normals
   // independent from the adjacent veneer across the flat part of the cut.
   for(const i of [0,rows.length-1]){
     const offset=positions.length/3
     const points=rows[i].map(([x,y,z])=>{
       positions.push(x,y,z)
       uv.push(z+.5,y)
       return new T.Vector2(Math.abs(x),y)
     })
     for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[])){
       if(i===0)indices.push(offset+c,offset+b,offset+a)
       else indices.push(offset+a,offset+b,offset+c)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}

// The shoulder falls toward each hand rest. The wood stands proud of
// the cloth by 17 mm so the fabric never folds over the upper sill.
function wrap(wood){
 const rows=[]
 for(let j=-12;j<=12;j++){
   const a=j*step,t=Math.abs(j)/12
   const h=.865-.294*t*t*(2-t)
   const tip=j===12||j===-12
   const bevel=tip?.005:0
   const top=h-(tip?.03:0)
   const rake=.028-.012*t
   // Outward face, bullnose, inner face, underside.
   const profile=wood?[
     [-.009,.292+bevel],[.006-bevel,.312],[.012-bevel,.41],
     [rake-bevel,top-.026],[rake-.001-bevel,top-.006],
     [rake-.006,top],[rake-.016,top-.001],
     [rake-.022+bevel,top-.007],[rake-.023+bevel,top-.026],
     [-.012+bevel,.41],[-.021,.312]
   ]:[
     [-.014,.344],[rake-.018,top-.049],[rake-.025,top-.026],
     [rake-.037,top-.018],[rake-.056,top-.018],
     [rake-.063,top-.023],[rake-.064,top-.026],
     [rake-.075,top-.03],[rake-.092,top-.057],
     [-.081+.023*t,.459],[-.075+.021*t,.417],[-.043,.35]
   ]
   rows.push(profile.map(([r,y],i)=>{
     const [x,z]=outline(a,r)
     const turn=wood?0:Math.max(0,t-.8)*.04
     return [x,y,tip?(wood?.114:.096):z-turn]
   }))
 }
 return surface(rows,false)
}

function deck(wood){
 const rows=[]
 for(let j=-20;j<20;j++){
   const a=j*step
   const front=Math.max(0,-Math.cos(a))
   const side=Math.sin(a)**2
   const crown=.443+.016*side+.008*front
   const profile=wood?[
     [-.021,.271],[-.006,.277],[.002,.289],
     [.004,.301],[-.002,.313],[-.018,.318]
   ]:[
     [-.066,.315],[-.048,.322],[-.036,.342],
     [-.033,.387],[-.037,.394],[-.034,.398],
     [-.036,.409],[-.049,crown-.014],[-.082,crown],
     [-.16,.452+.012*side],[-.262,.447]
   ]
   rows.push(profile.map(([r,y],i)=>{
     const [x,z]=outline(a,r)
     const waterfall=wood?0:front*.031
     return [x,y,z+waterfall]
   }))
 }
 return surface(rows,true)
}

export const cradle=()=>mergeGeometries([deck(true),wrap(true)])
export const lining=()=>mergeGeometries([deck(false),wrap(false)])

// The two returns of a seam occlude the thread between them. Bake
// this narrow shadow into the shared mesh, including the underside.
function welt(rows,tones){
 const g=surface(rows,true),color=[]
 for(const row of rows)for(let i=0;i<row.length;i++){
   const t=tones[i]
   color.push(t,t,t)
 }
 for(const i of [0,tones.length-1])color.push(tones[i],tones[i],tones[i])
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 return g
}

// A sewn knife-edge cushion. The edge has two close ridges around a
// pinched seam and the face swells inwards from the four soft corners.
// Normalized dimensions; local Y is the short axis through the filling.
export function pillow(){
 const rows=[]
 for(let j=0;j<32;j++){
   const a=Math.PI*j/16
   const x=signed(Math.sin(a),.46),z=-signed(Math.cos(a),.48)
   const corner=(x*z)**4
   const crease=.041*Math.sin(7*a+.7)*Math.sin(4*a)+.026*Math.cos(13*a)
   const section=[[.36,-.48],[.73,-.37],[.94,-.157],[1,-.027],[.986,0],
     [1,.029],[.954,.16],[.774,.365],[.48,.473],[.22,.5]]
   rows.push(section.map(([r,y],i)=>{
     const tuck=i>0&&i<section.length-1?crease*r:0
     const pinch=1-(.072-.078*corner)*r*r
     const tip=.078*(x*r)**2+.028*x*z*r
     return [x*r*.5*pinch,y*(1-.18*corner*r)+tuck+tip,z*r*.5*pinch]
   }))
 }
 return welt(rows,[.72,.76,.68,.94,.33,1.06,.81,.94,1,1])
}

// Squarer than the loose pillow. A recessed boxing seam follows all four
// sides of the foam core and the broad top face yields below the crown.
export function cushion(){
 const rows=[]
 for(let j=0;j<20;j++){
   const a=j*Math.PI/10,x=signed(Math.sin(a),.34),z=-signed(Math.cos(a),.34)
   rows.push([[.79,-.49],[.944,-.434],[.99,-.268],[1,.124],[.98,.169],
     [1,.209],[.981,.342],[.928,.448],[.77,.5],[.36,.452]]
     .map(([r,y])=>{
       const pull=.021*Math.sin(a*7)*Math.cos(2*a+.5)
       return [.5*x*r,y+pull*r**6,.5*z*r]
     }))
 }
 return welt(rows,[.51,.64,.76,.98,.44,1,.91,.98,1,.96])
}
