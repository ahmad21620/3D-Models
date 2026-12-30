import * as T from 'three'
import {steel,powder,veneer,linen,pile,leaf} from './finishLibrary'
import {plate,numberFor} from './editions'

// Parts are in local metres. The same model is instanced in Walk and
// assembled around the selectable furniture origin in the room viewer.
const tau=2*Math.PI
const walnut=veneer('#704533'),ash=veneer('#c59666'),brass=steel('#c09a60')
const ink=powder('#242524'),cream=powder('#e9deca'),paper='#dad1be'
const covers=['#b74f31','#314f53','#cabc95','#795c52','#9d8749','#293950','#586d44'].map(linen)
const porcelain=['#eddfc7','#416564','#9b4d35','#e5b469','#383c3c'].map(powder)
const turn=(profile,n=20)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)

// A linen diffuser. The valley of each pleat is inset at both hems,
// giving the shade a scalloped silhouette as well as a lit face.
function shade(){
 const g=turn([[.491,0],[.5,.015],[.383,.978],[.376,1],[.372,.977],[.488,.018],[.491,0]],64)
 const p=g.attributes.position
 const col=[]
 for(let i=0;i<p.count;i++){
   const j=Math.floor(i/7),t=j%2?.952:1
   p.setX(i,p.getX(i)*t);p.setZ(i,p.getZ(i)*t)
   const light=(.81+.17*Math.sin(Math.PI*p.getY(i)))*(j%2?.65:1)
   col.push(light,light*.91,light*.72)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 g.computeVertexNormals()
 return g
}

// Interpolate a folded throw over the crown and down the inside of a
// sofa arm. Use the same profile to place the two selvedges and fringe.
const span=[[.761,.48],[.818,.521],[.876,.597],[.928,.668],[.963,.688],[1.019,.688],[1.06,.676],[1.081,.64],[1.085,.559],[1.085,.398],[1.085,.27],[1.085,.192]]
function throwPoint(i,t){
 const [x,y]=span[i],phase=t*6*tau+i*.07
 const r=.009*Math.sin(phase)+.004*Math.sin(phase*2.7)+.007*Math.cos(t*9)
 return [x+(i>=6?r:0),y+(i<7?r:0)+(i>8?.016*Math.sin(t*7):0),-.17+.474*t+.027*Math.sin(i*.48)]
}
function blanket(){
 const p=[],uv=[],idx=[],colors=[],cols=40
 for(let i=0;i<span.length;i++)for(let j=0;j<=cols;j++){
   const a=p.length/3,t=j/cols
   p.push(...throwPoint(i,t))
   uv.push(t,i/(span.length-1))
   const hem=j===0||j===cols||i===10
   const c=hem?.54:.92+.075*Math.cos(t*6*tau)
   colors.push(c,c,c)
   if(i&&j)idx.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
function knot(){
 const points=[]
 for(let i=0;i<60;i++){
   const t=i*tau/60
   points.push(new T.Vector3(.13*Math.sin(2*t)+.042*Math.sin(t),.27*Math.cos(t),.106*Math.sin(3*t)))
 }
 return new T.TubeGeometry(new T.CatmullRomCurve3(points,true),64,.033,9,true)
}
export const forms={
 d:()=>turn([[0,0],[.281,0],[.31,.026],[.328,.137],[.45,.38],[.5,.535],[.476,.645],[.378,.734],[.175,.829],[.154,.95],[.177,.985],[.174,1],[.127,1],[.124,.875],[0,.84]]),
 o:shade,i:blanket,n:knot,k:keycaps,
 w:()=>turn([[0,0],[.437,0],[.481,.034],[.488,.091],[.498,.181],[.5,.615],[.483,.72],[.479,.745],[.499,.766],[.5,.8],[.48,.897],[.421,.966],[.25,.995],[0,1]],32)
}

export function drape(make,seed){
 const hue=seed%2?'#b0603e':'#d6bd92'
 make('i')(linen(hue),0,0,0,.987,1,1)
 for(let j=0;j<20;j++){
   const [x,y,z]=throwPoint(11,(j+.5)/20)
   make('b')(linen(hue),x*.987,y-.026,z,.005,.056,.006,0,.124*Math.sin(j))
 }
}

// With the same +Y axis as the leaf mould, keep the first vertex and
// the socket of every stem together when changing scale or orientation.
function bouquet(make,x,y,z,s,seed,green=false){
 const h=s*(green?.133:.234)
 const radius=s*(green?.202:.176)
 make('d')(porcelain[seed%5],x,y,z,radius,h,radius)
 const leafColors=['#486342','#778642','#354936','#92a061'].map(leaf)
 for(let j=0;j<(green?12:7);j++){
   const a=seed*.4+j*2.39996,u=Math.sin(a),v=Math.cos(a)
   const reach=green?.012:s*(.042+.011*j)
   const l=s*(green?.047:.093+.043*(j%4))
   const X=x+reach*u,Z=z+reach*v,Y=y+h+l
   make('c')(leafColors[0],x+reach*u*.5,y+h+l*.5-.011*s,z+reach*v*.5,.004*s,Math.hypot(reach,l+.022*s),.004*s,a,Math.atan2(reach,l+.022*s))
   for(let p=0;p<(green?1:2);p++){
     const yaw=a+p*2.73,tilt=green?.23+.127*j:.83+.26*p
     const len=s*(green?.137+.024*(j%4):.084)
     const r=.5*len*Math.sin(tilt)
     make('l')(leafColors[j%4],X+Math.sin(yaw)*r,Y+.5*len*Math.cos(tilt),Z+Math.cos(yaw)*r,len*.47,len,len*.13,yaw,tilt)
   }
   if(!green){
     const shade=seed%2?powder('#c88340'):cream
     for(let k=0;k<7;k++){
       const t=a+k*tau/7,tilt=1.27+.25*Math.sin(a+k)
       const length=(.036+.006*Math.cos(t))*s,r=.5*length*Math.sin(tilt)
       make('l')(shade,X+r*Math.sin(t),Y+length*.5*Math.cos(tilt),Z+r*Math.cos(t),.029*s,length,.008*s,t,tilt)
     }
     make('s')(powder('#d9a13f'),X,Y+.006*s,Z,.021*s,.014*s,.021*s)
   }
 }
}
function volumes(make,x,y,z,seed,n=3,scale=1){
 const b=make('b')
 for(let j=0;j<n;j++){
   const a=.073*Math.sin(seed+j*1.63),w=(.329-j*.019)*scale,d=(.243-j*.013)*scale
   const Y=y+j*.035*scale
   b(covers[(j+seed)%7],x,Y+.0175*scale,z,w,.035*scale,d,a)
   b(paper,x,Y+.0175*scale,z+.002*scale,w-.009,.024*scale,d-.001,a)
   if(j===n-1)make('a')(plate((seed+1)%12),x,Y+.0355*scale,z,w*.94,d*.92,1,a,-Math.PI/2)
 }
}
function lamp(make,x,y,z,s,short=false){
 const c=make('c'),foot=.36*s,h=(short?.36:1.415)*s
 c(ink,x,y+.015*s,z,foot,.03*s,foot)
 c(brass,x,y+.031*s,z,foot*.96,.014*s,foot*.96)
 c(brass,x,y+h*.5,z,.028*s,h,.028*s)
 c(walnut,x,y+h*.51,z,.054*s,h*.79,.054*s)
 c(brass,x,y+h-.064*s,z,.119*s,.076*s,.119*s)
 if(short)make('d')(powder('#4c6964'),x,y+.035*s,z,.271*s,h*.9,.271*s)
 make('o')('!#ffdfaa',x,y+h-.082*s,z,.491*s,.298*s,.491*s)
 c('!#ffdfa1',x,y+h-.064*s,z,.449*s,.009*s,.449*s)
 c(cream,x,y+h+.187*s,z,.339*s,.006*s,.339*s)
 c(brass,x,y+h+.203*s,z,.033*s,.045*s,.033*s)
}

function recordCabinet(make,seed,lod){
 const b=make('b'),c=make('c'),wood=seed%2?walnut:ash
 for(const sign of [-1,1]){
   for(const v of [-1,1]){
     c(brass,.724*sign,.104,.167*v,.034,.208,.034)
     c(ink,.724*sign,.018,.167*v,.041,.036,.041)
   }
   b(wood,sign*.84,.425,0,.032,.473,.474)
   b(wood,sign*.421,.425,0,.024,.448,.46)
   b(wood,0,.425+sign*.233,0,1.72,.035,.48)
 }
 b(walnut,0,.43,-.221,1.68,.451,.026)
 for(const sign of [-1,1]){
   const x=sign*.635
   b(ink,x,.425,.195,.382,.43,.042)
   for(let j=-5;j<=5;j++)b(wood,x+j*.034,.425,.224,.017,.427,.02)
   b(walnut,x,.8775,0,.281,.404,.26)
   b(ink,x,.88,.133,.255,.373,.016)
   for(const [Y,r] of [[.815,.188],[.997,.083]]){
     c(brass,x,Y,.143,r,.011,r,0,Math.PI/2)
     c(ink,x,Y,.151,r*.917,.016,r*.917,0,Math.PI/2)
     c(powder('#474646'),x,Y,.16,r*.44,.012,r*.44,0,Math.PI/2)
   }
 }
 b(ink,0,.705,0,.568,.059,.394)
 c(ink,-.047,.745,0,.344,.025,.344)
 c(brass,-.047,.759,0,.104,.004,.104)
 c(brass,.208,.77,-.126,.04,.074,.04)
 b(cream,.181,.811,-.009,.012,.014,.245,-.226)
 b(ink,.15,.8,.111,.022,.023,.042,-.226)
 if(lod)return
 for(let j=0;j<36;j++){
   const u=-.394+j*.0218
   b(covers[(j*19+seed)%7],u,.374,.019+.009*Math.sin(j),.02,.329,.33)
 }
 make('a')(plate((seed+8)%12),-.155,.378,.21,.311,.311,1,0,-.116)
 b(ink,-.155,.378,.203,.32,.32,.01,0,-.116)
}

export const additions={
 phonograph:['Record console',1.72,.48],
 lampstand:['Pleated floor lamp',.51,.51],
 occasional:['Occasional table',.6,.6],
 pouf:['Upholstered ottoman',.66,.66],
 folios:['Reading cabinet',1.88,.5],
 arrangement:['Botanical stand',.58,.58]
}
export function designPiece(o,make,lod,dye){
 const seed=numberFor(o.id)%70
 const b=make('b'),c=make('c')
 if(o.t==='phonograph')recordCabinet(make,seed,lod)
 else if(o.t==='lampstand')lamp(make,0,0,0,1)
 else if(o.t==='pouf'){
   c(walnut,0,.039,0,.523,.078,.523)
   c(brass,0,.073,0,.561,.022,.561)
   make('w')(pile(dye),0,.079,0,.648,.376,.648)
   c(linen('#bc9267'),0,.362,0,.633,.007,.633)
 }else if(o.t==='arrangement'){
   c(ink,0,.029,0,.395,.058,.395)
   c(walnut,0,.402,0,.261,.746,.261)
   c(brass,0,.764,0,.302,.044,.302)
   c(ink,0,.801,0,.374,.032,.374)
   if(!lod)bouquet(make,0,.817,0,1.29,seed)
 }else if(o.t==='occasional'){
   c(brass,0,.027,0,.349,.054,.349)
   make('d')(walnut,0,.03,0,.368,.461,.368)
   c(ink,0,.491,0,.572,.025,.572)
   c(brass,0,.505,0,.573,.008,.573)
   c(walnut,0,.517,0,.566,.017,.566)
   if(!lod){
     volumes(make,-.087,.5255,.059,seed,2,.75)
     bouquet(make,.123,.5255,-.106,.833,seed)
   }
 }else if(o.t==='folios'){
   b(ink,0,.056,0,1.743,.112,.41)
   for(let i=0;i<=2;i++)b(walnut,0,.128+i*.35,0,1.88,.034,.49)
   for(let i=-1;i<=1;i++)b(walnut,i*.923,.478,0,.034,.667,.479)
   b(walnut,0,.487,-.23,1.865,.649,.025)
   if(lod)return
   for(let row=0;row<2;row++)for(let side=0;side<2;side++){
     const x=side?.066:-.86,y=.145+row*.35
     const count=10+(seed+row+side)%5
     for(let i=0;i<count;i++){
       const h=.208+.031*((row*3+i*7+seed+side)%4),z=.045+.024*Math.sin(i)
       b(covers[(seed+i*3+row*2+side)%7],x+i*.04,y+h*.5,z,.037,h,.271)
       b(paper,x+i*.04,y+h*.8,z+.136,.025,.006,.003)
     }
     volumes(make,x+.688,y,.027,row*2+side+seed,4,.8)
   }
   lamp(make,-.637,.845,.01,.77,true)
   volumes(make,.077,.845,.031,seed)
   bouquet(make,.64,.845,0,1.04,seed,true)
 }
}

export function objectsOnTop(o,make){
 const seed=numberFor(o.id)%70
 if(o.t==='cabinet'){
   volumes(make,-.496,.8,.015,seed,3)
   if(seed%2)lamp(make,.536,.8,0,.77,true)
   else bouquet(make,.554,.8,0,1.09,seed)
   make('d')(porcelain[(seed+3)%5],.115,.8,.004,.167,.223,.167)
 }else if(o.t==='coffee'){
   if(seed%3===0)bouquet(make,.166,.4,-.085,.86,seed)
   else{
     make('d')(porcelain[(seed+2)%5],.254,.4,-.06,.193,.226,.193)
     make('d')(porcelain[seed%5],.117,.4,.085,.119,.149,.119)
   }
   volumes(make,-.242,.4,.027,seed,2)
 }else if(o.t==='desk'){
   // The right rear corner remains clear of the mouse mat, mug and
   // power strip. Vary accessories without advancing the layout seed.
   if(seed%4===0)bouquet(make,.695,.76,-.117,.645,seed,true)
   else if(seed%4===1){
     const c=make('c')
     c(porcelain[seed%5],.718,.818,-.179,.093,.116,.093)
     c(ink,.718,.877,-.179,.086,.004,.086)
     for(let j=0;j<5;j++)c(j%2?walnut:ink,.697+j*.01,.901,-.177,.009,.094+j*.005,.009,0,0,(2-j)*.16)
   }else if(seed%4===2)volumes(make,.613,.76,.147,seed,2,.8)
   else{
     const b=make('b')
     b(ink,.657,.769,.148,.096,.018,.192,.12)
     b(powder('#4a6575'),.657,.779,.148,.088,.004,.179,.12)
     b(brass,.66,.782,.205,.048,.002,.003,.12)
   }
 }
}

// Break up the long rows of identical mugs with service ware, printed
// coffee packets and a potted cutting. Shelf heights are measured at the
// top of the timber, with a 350 mm clear opening.
export function pantry(make,row,j,x,y,seed){
 const b=make('b'),c=make('c')
 if((row===1&&j===5)||(row===3&&j===1)){
   bouquet(make,x,y,-.021,.76,seed+row,true)
   return true
 }
 if(row===2&&j<3||row===0&&j>=4){
   const tone=porcelain[(seed+j+row)%5]
   b(tone,x,y+.115,.019,.149,.23,.112)
   b(tone,x,y+.244,.019,.15,.058,.081)
   b(walnut,x,y+.272,.019,.152,.013,.087)
   b(paper,x,y+.118,.077,.106,.143,.005)
   make('a')(plate((j*3+seed+row)%12),x,y+.128,.08,.096,.096,1)
   b(ink,x,y+.061,.081,.072,.005,.002)
   return true
 }
 if(j===0||row===3&&j===4){
   for(let i=0;i<5;i++){
     make('f')(i===1?ash:cream,x,y+.023+.028*i,-.041,.176,.046,.176,0,Math.PI)
     c(cream,x,y+.044+.028*i,-.041,.179,.01,.179)
   }
   return true
 }
 return false
}

// A single, reusable bank of raised keycaps per workstation. The switch
// openings face into the case. Leave those bottom faces open and keep
// the escape key a separate accent in the existing box batch.
function keycaps(){
 const box=new T.BoxGeometry(),p=box.attributes.position,n=box.attributes.normal,uv=box.attributes.uv
 const remap=new Uint16Array(p.count)
 const positions=[],normals=[],coords=[],indices=[]
 for(let j=0;j<5;j++)for(let i=0;i<15;i++){
   if(!i&&!j||j===4&&Math.abs(i-7)<3&&i!==7)continue
   const w=j===4&&i===7?.135:.024
   const dx=(i-7)*.028+.003*(j%2)
   for(let v=0;v<p.count;v++){
     if(n.getY(v)<0)continue
     remap[v]=positions.length/3
     positions.push(dx+p.getX(v)*w,p.getY(v)*.009,(j-2)*.026+p.getZ(v)*.021)
     normals.push(n.getX(v),n.getY(v),n.getZ(v))
     coords.push(uv.getX(v),uv.getY(v))
   }
   for(const v of box.index.array)if(n.getY(v)>=0)indices.push(remap[v])
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 g.setIndex(indices)
 return g
}

// A small, occupied table still needs room to set down a drink. The
// whole set follows the table and yields to a supported user fixture.
export function roundSetting(o,make){
 const b=make('b'),c=make('c'),seed=numberFor(o.id),mode=seed%3
 const top=.75
 if(mode===0){
   // A compact notebook computer. Rotate about the hinge at the rear
   // of the deck, then offset the display along its own front normal.
   const shell=steel('#979ba1'),key=powder('#414648')
   const angle=-.31,x=-.073,z=.031,h=.11
   b(shell,x,top+.006,z+.111,.341,.012,.222)
   b(ink,x,top+.0126,z+.077,.311,.002,.103)
   for(let j=0;j<5;j++)for(let i=0;i<14;i++){
     if(j===4&&Math.abs(i-6.5)<3)continue
     b(key,x+(i-6.5)*.021,top+.014,z+.036+j*.02,.018,.002,.016)
   }
   b(key,x,top+.014,z+.116,.123,.002,.016)
   b(steel('#787d85'),x,top+.0127,z+.172,.131,.001,.074)
   const Y=top+.011+h*Math.cos(angle),Z=z+h*Math.sin(angle)
   b(key,x,Y,Z,.34,.22,.009,0,angle)
   make('m2')('!#ffffff',x,Y-.005*Math.sin(angle),Z+.005*Math.cos(angle),.323,.19,1,0,angle)
   b(shell,x,Y+.005*Math.sin(angle),Z-.005*Math.cos(angle),.335,.211,.002,0,angle)
 }else if(mode===1){
   volumes(make,-.133,top,.143,seed,2,.887)
 }else{
   b(ink,-.094,top+.005,.095,.35,.01,.252,-.117)
   make('a')(plate(13),-.094,top+.011,.095,.335,.236,1,-.117,-Math.PI/2)
   b(brass,-.128,top+.016,.169,.154,.009,.009,.132)
 }
 const x=.212,z=.072
 c(walnut,x,top+.003,z,.121,.006,.121)
 make('e')(cream,x,top+.006,z,1,1,1)
 make('t')(cream,x+.055,top+.043,z,.041,.045,.042)
 c(powder('#734327'),x,top+.062,z,.088,.002,.088)
 if(mode!==0)bouquet(make,.022,top,-.185,.748,seed,true)
 else{
   b(cream,.016,top+.003,-.225,.279,.006,.215,.08)
   make('a')(plate(12),.016,top+.0065,-.225,.26,.192,1,.08,-Math.PI/2)
 }
}
