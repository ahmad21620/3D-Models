import * as T from 'three'
import {hasWindow,rearPlane} from './enclosure'
import {linen,powder,steel,veneer} from './finishLibrary'

const ebony=powder('#342d28'),brass=steel('#c19b67'),wood=veneer('#7f5038')
const tau=2*Math.PI

// Six gathered waves on one carrier. The header hangs straight on the
// track. Fullness increases toward the bottom and breaks at the hem.
export function curtain(){
 const folds=6,steps=folds*6
 const pos=[],uv=[],color=[],idx=[]
 const rows=[0,.015,.017,.041,.086,.2,.39,.61,.8,.913,.966,.97,.99,1]
 for(let j=0;j<rows.length;j++)for(let i=0;i<=steps;i++){
   const k=pos.length/3,u=i/steps,t=rows[j],free=1-t
   const phase=u*tau*folds+free*.27*Math.cos(8*u-4*t)
   const wave=Math.cos(phase)
   const side=Math.sin(u*Math.PI)
   const x=u-.5+side*(free*.018*Math.sin(16*u)+.009*Math.sin(phase))
   const y=t+(Math.sin(7*u+1)+.72*wave)*.0019*free**8
   const z=wave*(.044+.008*free)+.004*Math.sin(7*u+3*t)+.009*Math.sin(9*t+2*u)*free
   const shade=(.73+.24*wave)*(j===2||j===11?.77:1)*(i===0||i===steps?.72:1)
   pos.push(x,y,z);uv.push(u,t);color.push(shade,shade,shade)
   if(i&&j)idx.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
 }
 const g=new T.BufferGeometry()
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,size))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}

// All hardware sits on the room side of the transom. Leave the centre
// clear for the view. Blinds in the workrooms stop above the monitors.
export function dressWindow(k,q){
 const pane=rearPlane(q)
 if(!pane||!hasWindow(q)||!['lounge','office','meeting'].includes(q.type))return
 const seed=q.i*17+Number(q.key.split('-')[1])*7
 const w=q.w-.5
 const box=(c,x,y,d,W,H,D)=>k.box(c,x,y,pane.at(x)+d,W,H,D,pane.yaw)
 if(q.type==='office'&&!/Directors|Quiet|Concierge|Study/.test(q.name)){
   const n=Math.max(2,Math.round(pane.bays/2)),step=w/n
   box(ebony,0,2.994,.169,w,.093,.092)
   for(let j=0;j<n;j++){
     const x=(j-(n-1)/2)*step
     const drop=[.16,.244,.382,.206,.507][(seed+3*j)%5]
     box(linen('#e7dec6'),x,2.96-drop*.5,.162,step-.021,drop,.012)
     box(steel('#918677'),x,2.96-drop,.162,step-.018,.023,.024)
   }
   return
 }
 const fabric=linen(['#c4b397','#e4d3b3','#a6947d','#c8bcaa'][seed%4])
 const span=Math.min(.99,Math.max(.52,w*.118))
 box(ebony,0,3.073,.179,w,.105,.157)
 box(wood,0,3.072,.26,w,.112,.037)
 box(brass,0,3.018,.26,w,.007,.036)
 for(const sign of [-1,1]){
   const width=span*(sign===1?.93:1)
   const x=sign*(w-width)*.5
   k.put('x',fabric,x,.069,pane.at(x)+.185,width,2.95,1,pane.yaw)
   for(let j=-2;j<=2;j++)box(brass,x+j*width*.19,3.021,.18,.017,.045,.02)
 }
}

// Blown opal lower bowl and a stepped shoulder. Build the latitudes
// directly rather than drawing a sphere inside another opaque shell.
export function opal(){
 const profile=[[0,-.485],[.106,-.477],[.274,-.419],[.413,-.298],
   [.478,-.17],[.497,-.063],[.5,.034],[.488,.166],[.431,.296],
   [.311,.414],[.151,.491],[0,.496]]
 const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32)
 // The shade has a fine radial rib. Its angle follows the UV seam,
 // independent of the model's rotation or the lamp's world location.
 return g
}
export function pendant(k,l,C){
 const {x,y,z,id}=l
 const put=(kind,c,Y,w,h,d=w,tilt=0)=>k.put(kind,c,x,y+Y,z,w,h,d,0,tilt,0,id)
 put('z',C,0,.597,.24)
 put('c',ebony,.121,.182,.022)
 put('c',brass,.139,.136,.021)
 put('c',brass,-.113,.076,.008)
 put('c',ebony,-.118,.048,.004)
 put('t',brass,.013,.657,.657,.108,Math.PI/2)
}

// The projecting bracket and the spill in daylight.js use the same
// centres. A frosted tube stands off the wall between spun brass cups.
export function sconces(k,mid,backing){
 const spacing=2.44
 for(const sign of [-1,1]){
   const x=mid+sign*spacing,z=backing+.181
   k.box(ebony,x,1.77,backing+.075,.139,.474,.039)
   k.box(brass,x,1.77,backing+.097,.116,.445,.012)
   k.cyl('!#ffdfaf',x,1.77,z,.089,.549)
   for(const s of [-1,1]){
     const y=1.77+.283*s
     k.cyl(brass,x,y,z,.097,.025)
     k.cyl(ebony,x,y+.017*s,z,.076,.01)
     k.cyl(brass,x,y+.029*s,z,.033,.02)
     k.box(brass,x,y-.078*s,backing+.144,.028,.022,.092)
   }
   for(const s of [-1,1])k.cyl(brass,x+s*.044,1.77,z+.017,.006,.56)
 }
 return spacing
}

// A gentle round to the back of a sewn binding. Keep coincident
// corners of the head, spine and boards together at the fold.
export function binding(){
 const g=new T.BoxGeometry(1,1,1,2,1,1)
 const p=g.attributes.position
 for(let i=0;i<p.count;i++){
   if(p.getZ(i)>0&&p.getX(i)!==0)p.setZ(i,.478)
 }
 g.computeVertexNormals()
 return g
}
