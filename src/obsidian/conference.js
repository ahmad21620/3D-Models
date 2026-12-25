import {coachwork} from './vehicle'
import {cushion,planter} from './winter'
import {publicShapes} from './publicRooms'
import {steel,powder,veneer,linen} from './finishLibrary'
import * as T from 'three'

// Fabrication coordinates in metres, origin at the centre of the base.
// The board, recess and reveals follow the same outline. Use actual
// through cuts so the device well is visible from above and below.
function rounded(Path,w,d,r){
 const path=new Path(),x=w/2,y=d/2
 path.moveTo(-x+r,-y)
 path.lineTo(x-r,-y)
 path.quadraticCurveTo(x,-y,x,-y+r)
 path.lineTo(x,y-r)
 path.quadraticCurveTo(x,y,x-r,y)
 path.lineTo(-x+r,y)
 path.quadraticCurveTo(-x,y,-x,y-r)
 path.lineTo(-x,-y+r)
 path.quadraticCurveTo(-x,-y,-x+r,-y)
 return path
}
function board(width,depth,height,r,lip,cut){
 const shape=rounded(T.Shape,width-2*lip,depth-2*lip,r-lip)
 if(cut)shape.holes.push(rounded(T.Path,cut[0]+lip*2,cut[1]+lip*2,.011+lip))
 const g=new T.ExtrudeGeometry(shape,{depth:height-2*lip,curveSegments:5,bevelSegments:3,bevelEnabled:true,bevelThickness:lip,bevelSize:lip})
 g.rotateX(-Math.PI/2)
 g.translate(0,lip-height/2,0)
 return g
}
function turned(profile){
 return new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32)
}
function cable(){
 const path=new T.CatmullRomCurve3([
   [-.20,.684,0],[-.275,.649,.008],[-.43,.646,.01],[-.54,.611,.018],
   [-.643,.606,.015],[-.748,.647,.008],[-.82,.655,0],[-.82,.574,0]
 ].map(p=>new T.Vector3(...p)))
 return new T.TubeGeometry(path,24,.009,8,false)
}
// A curved plywood cradle wraps the cushion. The continuous rolled top
// descends from the shoulder to the arm rest and returns to a closed end.
function cradle(){
 const positions=[],indices=[],uv=[]
 for(let j=0;j<=32;j++){
   const a=(j-16)*.119,u=Math.sin(a),v=-Math.cos(a)
   const top=.54+.325*(1-Math.pow(Math.abs(j-16)/16,1.58))
   const end=Math.pow(Math.abs(j-16)/16,12)
   for(const [r,h] of [[-.015,.286],[.005,.308],[.035,top-.074],[.031,top-.02],[.019,top],[-.006,top-.007],[-.018,top-.038],[-.038,.311]]){
     positions.push((.398+r)*u,h-.024*end,(.383+r)*v)
     uv.push(j/32,h)
   }
 }
 for(let j=0;j<32;j++)for(let k=0;k<8;k++){
   const a=j*8+k,b=j*8+(k+1)%8
   indices.push(a,b,a+8,a+8,b,b+8)
 }
 for(let i=1;i<7;i++)indices.push(0,i+1,i,256,256+i,257+i)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
const shapes={
 ...publicShapes,
 X:()=>coachwork(false),Y:()=>coachwork(true),
 A:cushion,
 I:planter,
 E:cradle,
 // Manufactured tops. Each edge has a 2.5 mm round-over and a 24 mm
 // corner radius regardless of the aspect ratio of the finished board.
 D:()=>board(1.64,.8,.058,.024,.0025),
 T:()=>board(2.8,1.15,.058,.062,.003),
 B:()=>board(2.2,.72,.058,.026,.0025),
 C:()=>board(1.1,.62,.058,.035,.0025),
 F:()=>board(.38,.54,.028,.064,.003),
 H:()=>board(.336,.485,.014,.053,.002),
 V:()=>board(.246,.332,.596,.039,.004),
 Q:()=>board(2.8,1.15,.039,.127,.005,[.642,.146]),
 R:()=>board(2.787,1.137,.005,.123,.001,[.641,.145]),
 S:()=>board(2.749,1.099,.013,.117,.002,[.641,.145]),
 P:()=>board(.639,.143,.012,.014,.001,[.586,.095]),
 W:cable,
 // Paired inner and outer walls. Rounded rolled lip and solid heel.
 G:()=>turned([[0,-.5],[.389,-.5],[.428,-.491],[.44,-.469],[.495,.459],[.5,.481],[.494,.497],[.476,.5],[.46,.491],[.456,.47],[.402,-.365],[.384,-.39],[0,-.39]]),
 K:()=>turned([[0,-.5],[.394,-.5],[.458,-.49],[.474,-.451],[.486,.098],[.47,.173],[.397,.23],[.201,.302],[.168,.348],[.168,.465],[.184,.482],[.179,.497],[.149,.5],[.143,.357],[.17,.302],[.377,.215],[.441,.166],[.459,.094],[.44,-.423],[.39,-.45],[0,-.45]])
}
export const conferenceShape=key=>shapes[key]?.()
export const isVessel=key=>key==='G'||key==='K'

// The bezel sits on a bolted VESA plate. Matte surround and a short hood
// shade the face while leaving both side views through the window open.
export function screen(make,lod){
 const round=make('r'),box=make('b'),cyl=make('c')
 const iron=powder('#292a2a'),black=powder('#14181a'),alloy=steel('#625f59')
 for(const s of [-1,1]){
   const x=s*.432
   round(iron,x,.023,-.01,.248,.046,.492)
   round(black,x,.053,-.048,.13,.025,.166)
   round(alloy,x,.745,-.094,.056,1.4,.069)
   box(iron,x,.71,-.056,.018,1.214,.007)
   if(!lod)for(const d of [-1,1]){
     cyl(alloy,x+d*.042,.067,-.025,.014,.005,.014)
     cyl(alloy,x,.955+d*.058,-.134,.014,.012,.014,0,Math.PI/2)
   }
 }
 round(iron,0,1.35,-.054,1.014,.254,.051)
 for(const x of [-.241,.241]){
   round(black,x,1.35,-.009,.055,.448,.049)
   for(const y of [1.15,1.55])cyl(alloy,x,y,-.04,.022,.016,.022,0,Math.PI/2)
 }
 round(powder('#364944'),0,1.35,-.156,1.531,1.024,.039)
 round(black,0,1.35,.03,1.484,.844,.055)
 box('#272728',0,1.35,.058,1.457,.828,.0056)
 if(lod){box('!#465660',0,1.35,.061,1.436,.808,.001);return}
 make('m0')('!#ffffff',0,1.35,.061,1.436,.808,1)
 round(iron,0,1.777,.068,1.493,.012,.123)
 round(iron,0,.902,.019,.566,.052,.059)
 round(black,0,.902,.051,.549,.036,.014)
 for(const x of [-.133,0,.133])cyl(powder('#364944'),x,.902,.062,.025,.012,.025,0,Math.PI/2)
 box('!#a9d8b8',.707,.936,.058,.011,.003,.004)
 // The captive feed drops down the rear column into the foot.
 cyl(black,-.432,.634,-.135,.011,1.18,.011)
 for(const y of [.23,.7,1.18])box(black,-.432,y,-.114,.062,.014,.063)
}

export function meetingTable(make,lod,clear){
 const round=make('r'),box=make('b'),cyl=make('c'),ring=make('t')
 const iron=powder('#292a2a'),black=powder('#14181a'),brass=steel('#ba9975'),bronze=steel('#614631')
 const wood=veneer('#97643d'),leather=linen('#395751')
 const h=.76
 if(lod){
   round(wood,0,.733,0,2.8,.054,1.15)
   box(iron,0,.758,0,.64,.005,.14)
 }else{
   make('Q')(wood,0,.7405,0,1,1,1)
   make('R')(brass,0,.7185,0,1,1,1)
   make('S')(bronze,0,.7095,0,1,1,1)
   make('P')(bronze,0,.7535,0,1,1,1)
   round(black,0,.696,0,.65,.056,.152)
   // Sockets and brush strip sit below the sliding lid.
   round(iron,0,.73,0,.587,.012,.098)
   round(steel('#625f59'),-.102,.7515,0,.381,.007,.091)
   box(black,-.102,.755,0,.349,.001,.012)
   box(brass,.066,.7558,0,.002,.0016,.076)
   for(const x of [.141,.238]){
     cyl(black,x,.739,0,.072,.006,.072)
     for(const i of [-1,1])cyl('#080806',x+i*.01,.7423,0,.005,.001,.005)
     ring(steel('#625f59'),x,.7428,0,.071,.071,.026,0,Math.PI/2)
   }
   make('W')(black,0,0,0,1,1,1)
 }
 // Open centre under the sockets, with twin rails and straddling clamps.
 for(const s of [-1,1]){
   round(iron,0,.668,s*.092,1.912,.07,.029)
   round(bronze,0,.643,s*.076,1.722,.013,.03)
   const x=s*.82
   if(lod){
     round(black,x,.014,0,.38,.028,.54)
     round(iron,x,.334,0,.246,.612,.332)
   }else{
     make('F')(black,x,.014,0,1,1,1)
     make('H')(steel('#625f59'),x,.035,0,1,1,1)
     make('V')(iron,x,.34,0,1,1,1)
     for(const side of [-1,1]){
       round(powder('#364944'),x+.123*side,.327,0,.006,.526,.193)
       for(let j=-4;j<=4;j++)box(j===0?bronze:powder('#313d42'),x+.1265*side,.327,j*.018,.003,.48,.008)
       for(const y of [.08,.575])cyl(steel('#625f59'),x+.127*side,y,0,.009,.006,.009,0,0,Math.PI/2)
     }
   }
   round(iron,x,.628,0,.337,.019,.406)
   for(const j of [-1,1]){
     round(iron,x,.666,j*.161,.29,.074,.073)
     if(!lod){
       box(steel('#625f59'),x,.33,j*.167,.119,.473,.004)
       box(black,x,.537,j*.17,.084,.013,.006)
       for(const y of [.113,.51])cyl(brass,x,y,j*.17,.011,.004,.011,0,Math.PI/2)
       for(const k of [-1,1]){
         cyl(black,x+k*.131,.615,j*.161,.018,.009,.018)
         cyl(steel('#625f59'),x+k*.117,.632,j*.18,.022,.011,.022)
       }
     }
   }
 }
 if(lod||clear)return
 // Unequal settings, with a continuous clear area at the near end.
 function notebook(x,z,a,opened){
   const c=Math.cos(a),s=Math.sin(a)
   const part=(kind,col,u,v,y,w,t,d,rot=0)=>kind(col,x+c*u+s*v,h+y,z+c*v-s*u,w,t,d,a+rot)
   const pages='#e6e2d6'
   const w=opened?.357:.183
   part(round,opened?leather:'#814f33',0,0,.002,w,.004,.248)
   if(opened){
     for(const i of [-1,1]){
       part(round,pages,i*.088,0,.009,.172,.012,.237)
       part(box,'#c7bdad',i*.088,0,.0153,.169,.0006,.229)
       part(box,'#f4f0e2',i*.089,0,.016,.17,.001,.232)
       for(let j=0;j<(i<0?5:3);j++)part(box,'#9b978d',i*.092,-.069+j*.014,.0167,.098+.032*Math.sin(5*j),.0004,.0016)
     }
     part(box,brass,.012,.077,.017,.007,.001,.142)
     part(round,iron,.076,.031,.022,.011,.011,.142,-.31)
     part(box,brass,.089,-.009,.028,.003,.002,.035,-.31)
   }else{
     part(round,pages,0,0,.013,.178,.018,.24)
     part(round,'#814f33',0,0,.024,.183,.004,.248)
     part(box,bronze,.067,0,.0266,.009,.0012,.249)
     part(box,brass,-.026,-.074,.0264,.071,.0008,.003)
   }
 }
 notebook(-.83,.325,.075,true)
 notebook(.906,-.311,Math.PI-.18,false)
 for(const [x,z,rise] of [[-.566,.232,.119],[.568,-.327,.102],[.094,.339,.133]]){
   cyl('#5c3b28',x,h+.002,z,.104,.004,.104)
   make('G')('!#ffffff',x,h+.004+rise*.5,z,.078,rise,.078)
 }
 cyl(steel('#614631'),-.709,h+.003,-.105,.157,.006,.157)
 make('K')('!#ffffff',-.709,h+.006+.143,-.105,.116,.286,.116)
 cyl(wood,-.709,h+.301,-.105,.046,.02,.046)
}
