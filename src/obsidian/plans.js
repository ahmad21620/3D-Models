import {arrange} from './arrangements.js'
import {family} from './families.js'
const PI=Math.PI
export const footprint=[ [0,0],[69,0],[69,14.5],[0,47] ]
export const levels=['Parking','Ground floor','Mezzanine','Level 02','Level 03','Level 04','Level 05']
export const names=['Obsidian','Lake House','Casa Terra','Villa Rosa']
export const rise=[-3.6,0,4.5,7.8,11.55,15.3,19.05]
export const outline=i=>i===6?[[0,0],[64,0],[42,27],[0,47]]:i===1||i===2?[[0,0],[42,0],[42,27.2],[0,47]]:footprint
export const world=(q,x,z)=>[q.x+x*Math.cos(q.a)+z*Math.sin(q.a),q.z+z*Math.cos(q.a)-x*Math.sin(q.a)]
export const local=(q,x,z)=>world({x:0,z:0,a:-q.a},x-q.x,z-q.z)
export function areas(i){
 const list=[]
 function room(name,type,x,z,w,d,a=0,open=false){
 const q={i,name,type,x,z,w,d,a,open,key:i+'-'+list.length}
 list.push(q);return q
 }
 const band=(l,r,n,t)=>room(n,t,(r+l)/2,3,r-l,6)
 const west=(l,r,n,t)=>room(n,t,3,(r+l)/2,r-l,6,PI/2)
 function diag(l,r,n,t,d=5){
 const a=Math.atan(32.5/69),[x,z]=world({x:0,z:47,a},(l+r)/2,-d/2)
 return room(n,t,x,z,r-l,d,a+PI)
 }
 if(i===0){
 band(0,8,'Security','office');band(8,19,'Cycle store','bike');band(19,31,'Facilities','service');band(31,43,'Driver lounge','lounge');band(43,54,'Charging hub','service');band(54,63,'Maintenance','office')
 west(8,17,'Lockers','service');west(17,26,'Dispatch','office');west(26,35,'Storage','service')
 diag(7,25,'West parking','garage');diag(25,48,'Central parking','garage');diag(48,70,'East parking','garage')
 room('Lift lobby','foyer',24,13,16,8,PI,true)
 room('Cycle workshop','bike',15.8,24,12,6,PI,true)
 room('Service bay','service',28,23,8,5,PI,true)
 }else if(i<=2){
 if(i===1){
 band(0,8,'Lobby café','cafe');band(8,15,'Concierge','office');band(15,26,'Guest services','service');band(26,36,'Club lounge','lounge');band(36,42,'Coat room','service')
 west(10,22,'Reception','reception');west(22,33,'Reading lounge','lounge')
 room('Auditorium','forum',20,25.25,17,7,PI,true)
 for(let j=0;j<5;j++)diag(6+j*7.7,13.7+j*7.7,'Meeting '+(j+1),'meeting')
 }else{
 band(0,10,'Upper gallery','gallery');band(10,18,'Library','lounge');band(18,30,'Workshop','office');band(30,42,'Members club','cafe')
 west(9,20,'Study','office');west(20,33,'Balcony','lounge')
 diag(6,19,'West studio','office');diag(19,34,'Team studio','office');diag(34,44,'Quiet studio','office')
 }
 room('Lift hall','foyer',25,13,18,8,PI,true)
 if(i===2){room('Winter garden','garden',19,24,16,7,0,true);room('Reading room','gallery',31,22,6,5,0,true)}
 }else{
 const cuts=[[0,13,17,28,39,43,56,69],[0,15,19,29,37,43,48,59,69],[0,14,19,29,39,49,60,69],[0,11,21,30,38,47,56]][i-3]
 let j=0,m=0
 cuts.slice(1).forEach((r,k)=>{
 const meeting=(i===5?k===1||k===4:i===6?k===3:r-cuts[k]<7)
 band(cuts[k],r,meeting?(i===5&&k===4?'Boardroom':'Conference '+(++m)):'North studio '+(++j),meeting?'meeting':'office')
 })
 west(8,16,'West studio','office');west(16,26,i===6?'Directors':'West team','office');west(26,39,i===4?'Workshop':'South studio','office')
 room('Lounge','lounge',10.8,25.7,8.8,5.2,-PI/2)
 room('Library','gallery',21,13,12,8,PI)
 room('Lift hall','foyer',32.5,13,7.5,8,PI,true)
 room('Forum','lounge',21,23,9,5,0,true)
 room('Garden café','cafe',i===6?49:51,11.2,i===6?8:12,6,PI,true)
 diag(7,21,'South wing','office')
 diag(21,34,'Diagonal studio','office')
 diag(34,38.5,'Meeting A','meeting');diag(38.5,43,'Meeting B','meeting')
 if(i!==6){
 diag(43,50,i===3?'Project space':'Meeting C',i===3?'office':'meeting')
 diag(50,60,'East studio','office')
 diag(60,70,'East wing','office')
 }
 }
 return list
}
export const plans=levels.map((_,i)=>areas(i))
export function furnishing(q,original=false,decorate=true){
 const items=layout(q,original)
 if(!original&&decorate)arrange(q,items)
 return items
}
function layout(q,original){
 const out=[],w=q.w,d=q.d,W=w/2,D=d/2,t=q.type
 function add(t,x,z,a=0,color=0){out.push({t,x,z,a,color,id:q.key+'f'+out.length})}
 // Fronts face local +Z. Roles travel with the editable item, including undo.
 const fit=(role,...args)=>{add(...args);out.at(-1).role=role}
 if(!original&&q.key==='1-0'){
   // West seating, centre aisle, service island and a metre behind the bar.
   fit('machine','coffeeBar',3.33,-1.34,270)
   fit('pantry','coffeeBar',3.33,.5,270)
   fit('serve','bar',1.57,-.56,270)
   // Preserve the saved item sequence through the palm. Extra loose
   // chairs occupy the two sides of the west tables facing the windows.
   fit('bistro','round',-2.46,-1.55)
   fit('bistro','chair',-3.36,-1.44,99,1)
   fit('bistro','chair',-1.6,-1.55,265,3)
   fit('bistro','round',-2.37,1.43)
   fit('bistro','chair',-3.26,1.35,84,3)
   fit('bistro','chair',-1.46,1.51,262,1)
   fit('bistro','round',-.32,-1.13)
   fit('bistro','chair',-.33,-2.01,4,1)
   fit('bistro','chair',-.24,-.23,188,3)
   fit('bistro','chair',-2.23,2.33,190,3)
   add('palm',3.24,2.29)
   fit('bistro','chair',-2.34,-2.44,353,3)
   fit('bistro','chair',-2.56,-.68,176,1)
   fit('bistro','chair',-2.29,.56,355,1)
   // A fourth two-top fits beside the central route to the glass doors.
   fit('bistro','round',-.69,.65)
   fit('bistro','chair',-.98,-.28,6,1)
   fit('bistro','chair',-.56,1.56,192,3)
   return out
 }
 if(!original&&q.key==='1-5'){
   fit('welcome','bar',-.69,-.74)
   fit('checkin','coffeeBar',1.35,-.74)
   add('chair',-.69,-1.58,0,3)
   add('cabinet',1.22,-2.49)
   add('sofa',-4.9,.26,90,0)
   add('coffee',-3.84,.29,90)
   add('arm',-3.77,-1.29,18,2)
   add('tree',-5.29,-2.25)
   add('palm',-4.98,2.27)
   add('bench',4.98,.37,270,5)
   add('tree',4.71,-1.65)
   return out
 }
 if(!original&&q.key==='1-7'){
   for(const s of [-1,1]){
     for(let j=0;j<3;j++){
       fit('stage','display',s*(2.63+j*1.55),-3.01)
       out.at(-1).section=1+s*(j-1)
     }
     // One presentation surface per bank. Offset rows for a view between heads.
     for(let row=0;row<4;row++)for(let j=0;j<6;j++){
       const x=1.36+j*1.06+(row%2)*.44
       fit('theatre','chair',s*x,-1.04+row*1.09,180+(x-4.18)*s*5, row%2?0:5)
     }
   }
   return out
 }
 if(!original&&q.key==='2-10'){
   // Reading nook by the west approach, two pairs across the east rug.
   fit('tailored','sofa',3.65,-1.72,0,0)
   add('coffee',3.65,-.42)
   add('arm',2.45,.76,145,2)
   add('arm',5.18,.54,229,4)
   add('cabinet',6.9,-.35,270,3)
   add('arm',-5.22,.81,132,5)
   add('coffee',-4.16,.06,90,3)
   add('shelf',-6.76,-.85,26,3)
   add('bench',-3.17,-1.96,0,0)
   for(const [role,x,z,scale] of [
     ['cane',-5.72,-2.36,1],['cast',-5.04,-1.95,.85],['sword',-4.74,-2.68,.78],
     ['cast',-6.19,.51,1.04],['cane',-6.86,1.17,.82],['cast',-6.44,1.99,.74],
     ['sword',-2.53,.03,.87],['cast',-2.18,-.75,1],['cane',-1.66,.35,.91],
     ['cane',2.02,-1.57,.79],['sword',2.67,-2.65,.78],['cast',1.64,-2.5,1],
     ['cast',5.28,-1.49,.95],['cane',6.01,-1.97,1],['sword',5.45,-2.72,.72],
     ['cast',6.78,1.65,.81],['sword',5.87,1.84,.85],['cane',6.54,2.52,.83]
   ]){
     fit(role,role==='cane'?'tree':'palm',x,z,0,out.length%6)
     out.at(-1).growth=scale
   }
   return out
 }
 if(!original&&family(q,add,fit))return out
 if(t==='office'){
 const n=Math.max(1,Math.floor((w-.75)/2.05))
 for(let i=0;i<n;i++){
 let x=(i-(n-1)/2)*2
 add('desk',x,-D+1.05);add('chair',x,-D+1.92,180,(i+q.i)%2?3:0)
 if(d>=6&&Math.abs(x)>1.8){add('desk',x,D-1.6,180);add('chair',x,D-2.45,0,0)}
 }
 add('palm',-W+.45,D-.49)
 if(w>=6)add('printer',W-.49,D-.49)
 }else if(t==='meeting'){
 if(q.key==='3-1'&&!original){
   // The north screen is visible from both rows of swivel chairs.
   // Preserve the IDs of all six seats, including the two nearest the door.
   add('table',0,0,90)
   for(const [side,z] of [[-1,-1],[-1,1],[-1,0],[1,0],[1,-1],[1,1]])
     add('chair',side*.94,z,side<0?90:270,0)
 }else{
   add('table',0,0)
   for(let x of [-.9,0,.9])for(let s of [-1,1]) add('chair',x,s*.99,s>0?180:0,q.i%3)
 }
 add('display',0,-D+.39);add('tree',-W+.48,-D+.5)
 if(w>=7)add('cabinet',W-1.28,-D+.37)
 }else if(t==='garage'){
 for(let j=0;j<Math.floor(w/2.8);j++)if(j%4!==1&&Math.abs(-W+1.46+j*2.8)>1.82)add('car',-W+1.46+j*2.8,0,0,j%6)
 }else if(t==='bike'){
 for(let j=0;j<8;j++)add('bike',-W+1+j*1.22,-1.2,90,j%6)
 }else if(t==='service'||t==='gallery'){
 for(let j=0;j<Math.floor(w/1.82);j++)add(t==='gallery'?'art':'shelf',-W+1+j*1.8,-D+.45,0,j%5)
 add(t==='gallery'?'bench':'cabinet',-1,0);add(t==='gallery'?'vase':'printer',1.45,0)
 add('tree',W-.55,D-.62)
 }else if(t==='cafe'){
 add('coffeeBar',0,-D+.51)
 for(let x of [-W+1.65,W-1.65]){
 add('round',x,.26);add('chair',x,-.59);add('chair',x,1.11,180,1)
 }
 add('tree',-W+.48,-D+.52);add('palm',W-.6,-D+.52)
 }else if(t==='garden'){
 for(let s of [-1,1]){
 add('sofa',s*4,-1.7,0,2);add('arm',s*5.7,.1,-s*60,4);add('coffee',s*4,-.14)
 add('tree',s*6.6,-2.61);add('palm',s*6.8,2.4);add('tree',s*1.4,-1.1);add('bench',s*3.1,2.5,0,0)
 }
 }else if(t==='forum'){
 add('display',0,-D+.54)
 for(let s of [-1,1])for(let j=0;j<6;j++)for(let r=0;r<4;r++)add('chair',s*(1.3+j*.99),-1.38+r*1.18,180,3)
 }else if(q.key==='1-13'&&!original){
 // Keep an open walking axis across the southern side and between groupings.
 add('sofa',-4.1,2.52,180,5)
 add('coffee',-4.1,1.34,0,3)
 add('arm',-5.67,1.12,236,1)
 add('tree',-6.02,2.72)
 add('arm',-2.56,1.02,122,2)
 add('round',3.94,1.66)
 add('arm',2.64,2.39,135,0)
 add('arm',4.98,1.6,270,5)
 add('bench',4.09,.22,0,2)
 add('palm',5.49,2.86)
 }else if(t==='foyer'){
 for(let j=-1;j<2;j++)add('bench',j*2,0,0,2)
 for(let s of [-1,1])add('tree',s*(W-.53),0)
 }else{
 add('sofa',0,-D+.72,0,2);add('coffee',0,-D+1.87)
 add('arm',-1.69,0,60,1);add('arm',1.69,0,300,0)
 add('tree',-W+.53,-D+.52)
 if(w>7)add('shelf',W-1,-D+.37)
 if(t==='reception')add('bar',-W+1.9,D-.7)
 if(w>8&&t!=='reception')add('art',-W+1.3,D-.31,180,1)
 }
 return out
}
