import {additions,designPiece,drape,objectsOnTop,roundSetting} from './furnishings'
import {numberFor} from './editions'
import {service} from './cafeDetails'
import {library,credenza,copier,galleryPanel} from './furnitureDetails'
import {vehicle} from './vehicle'
import {deskKit,fittings} from './workroom'
import {upholstered,conservatory} from './winter'
import {publicPiece} from './publicRooms'
import {bark,leaf,linen,powder,soil,steel,veneer} from './finishLibrary'
import {meetingTable,screen} from './conference'
import {addChair} from './models'
import {PI,kit,V} from './model'
import * as T from 'three'
export const inventory={
 desk:['Workstation',1.64,.8,.76],chair:['Task chair',.59,.61],table:['Meeting table',2.8,1.15,.76],round:['Bistro table',1,1,.75],arm:['Lounge chair',.88,.85],sofa:['Sofa',2.15,.88],coffee:['Low table',1.1,.62,.4],palm:['Kentia palm',.62,.62],tree:['Olive tree',.7,.7],shelf:['Bookcase',1.48,.37],display:['Conference screen',1.54,.56],vase:['Sculpture',.44,.44],printer:['Printer station',.7,.68],bar:['Counter',2.2,.72,1.05],bike:['Bicycle',1.7,.56],car:['Electric car',2,4.2],bench:['Bench',1.65,.56],cabinet:['Credenza',1.7,.48,.8],art:['Gallery panel',1.6,.35],coffeeBar:['Espresso bar',1.8,.72],pod:['Phone booth',1.18,1.15],...additions}
const roleNames={cane:'Cane planter',cast:'Cast iron plant',sword:'Snake plant',stage:'Presentation panel',theatre:'Auditorium chair',welcome:'Reception desk',checkin:'Low counter',pantry:'Cupboard',serve:'Serving counter',stores:'Parts bins',lockers:'Lockers'}
export const itemName=o=>o.role==='bistro'&&o.t==='chair'?'Cafe chair':roleNames[o.role]||inventory[o.t][0]
export const tones=['#395751','#ae5a39','#bca789','#393639','#7b8862','#6c8191']
export const oak=veneer('#ae7346'),gold=steel('#bb8956'),ink=powder('#292a2a'),black=powder('#14181a'),white='#e1ddce'
export const finishedY=.039
export function object(k,o,lod=0,clearTop=false){
 const {t,x,z,a=0,id}=o,A=a*PI/180,c=Math.cos(A),s=Math.sin(A),dye=tones[o.color??0]
 const fabric=['bike','car'].includes(t)?powder(dye):t==='art'?dye:linen(dye)
 const wood=o.color===3?veneer('#5c3b28'):oak
 const [name,w,d,h]=inventory[t]
 function make(kind){return (color,X,y,Z,W,H,D,r=0,tilt=0,roll=0)=>k.put(kind,color,x+X*c+Z*s,finishedY+y,z+Z*c-X*s,W,H,D,r+A,tilt,roll,id)}
 if(additions[t])return designPiece(o,make,lod,dye)
 if(!lod){
   if(!clearTop&&(t==='cabinet'||t==='desk'))objectsOnTop(o,make)
   if(t==='sofa'&&o.role==='tailored')drape(make,numberFor(id))
   if(t==='printer')return copier(make)
   if(t==='cabinet'&&!o.role)return credenza(make,wood)
   if(t==='shelf'&&!o.role)return library(make,wood,String(id).charCodeAt(String(id).length-1))
   if(t==='art'){
     const [floor,index]=String(id).split(/-|f/).map(Number)
     const serial=Number(String(id).split('f')[1])||0
     const offset=(floor||0)*3+(index||0)+Math.floor(serial/5)*5
     return galleryPanel(make,dye,offset+(o.color??0))
   }
   if(t==='bike'&&!o.role)return fittings(make,{...o,role:'rack'},clearTop)
 }
 if(!lod&&t==='car')return vehicle(make,dye)
 if(!lod&&o.role&&fittings(make,o,clearTop))return
 if(!lod&&o.role==='tailored')return upholstered(make,dye)
 if(!lod&&['cane','cast','sword'].includes(o.role))return conservatory(o,make)
 if(!lod&&!clearTop&&t==='round'){
   if(o.role==='bistro'&&id?.startsWith('1-0f'))service(o,make)
   else roundSetting(o,make)
 }
 if(!lod&&o.role&&publicPiece(o,make,dye))return
 if(t==='table'&&id==='3-1f0')return meetingTable(make,lod,clearTop)
 if(t==='display'&&id==='3-1f7')return screen(make,lod)
 const round=make(lod?'b':'r'),b=make('b'),cy=make('c'),bl=make('s'),flare=make('f'),ring=make('t')
 if(!lod&&t==='arm'){
   const leg=steel('#8d8377')
   for(const s of [-1,1])for(const v of [-1,1]){
     cy(leg,.286*s,.158,.269*v,.029,.306,.029,0,-v*.245,s*.245)
     cy(ink,.322*s,.012,.305*v,.035,.024,.035)
     cy(leg,.25*s,.287,.231*v,.069,.021,.069)
   }
   // The lining, pan and timber share the same local datum. A tucked
   // bolster follows the recline instead of spanning the chair's corners.
   make('E')(veneer('#885c3d'),0,0,0,1,1,1)
   make('N')(fabric,0,0,0,1,1,1)
   make('Z')(linen('#b6a794'),-.016,.527,-.222,.409,.126,.184,.044,1.26,.025)
   for(const s of [-1,1])cy(leg,s*.399,.37,.025,.021,.011,.021,0,0,PI/2)
   return
 }
 const foot=(height,thin=.045)=>{for(let i of [-1,1])for(let j of [-1,1])b(ink,i*w*.417,height/2,j*d*.39,thin,height,thin)}
 const monitor=(X=0,Y=.76,Z=-.2,S=1)=>{
 if(t==='desk'&&o.role&&!lod)deskKit(make,o.role)
 else {b(ink,X,Y+.011,Z,.22*S,.022,.16);b(ink,X,Y+.16*S,Z-.035,.054,.32*S,.038)}
 b(black,X,Y+.34*S,Z,.68*S,.405*S,.034)
 if(!lod&&t==='desk'){
   // Moulded rear housing, cooling slots and the captive power lead.
   b(ink,X,Y+.34*S,Z-.032,.355,.195,.034)
   for(let j=-3;j<=3;j++)b(black,X+.023*j,Y+.416*S,Z-.05,.011,.029,.003)
   b(black,X-.096,Y+.234*S,Z-.045,.009,.061,.009)
 }
 const station=t==='desk'?([...String(id)].reduce((n,c)=>n*31+c.charCodeAt(0),0)>>>0)%5:0
 if(lod){b('!#5d8195',X,Y+.34*S,Z+.02,.65*S,.37*S,.008);return}
 make('m'+(station%4))('!#ffffff',X,Y+.34*S,Z+.018,.65*S,.37*S,1)
 b(powder('#555857'),X,Y+.145*S,Z+.019,.21*S,.004,.002)
 b('!#acf4cc',X+.309*S,Y+.145*S,Z+.019,.006,.003,.002)
 }
 if(t==='desk'||t==='table'||t==='bar'||t==='coffee'){
 // Exposed hardwood nosing with a recessed apron and a slim bronze reveal.
 if(lod)round(wood,0,h-.029,0,w,.058,d)
 else make({desk:'D',table:'T',bar:'B',coffee:'C'}[t])(wood,0,h-.029,0,1,1,1)
 b(ink,0,h-.092,0,w-.16,.062,d-.18)
 if(!lod)round(gold,0,h-.061,0,w-.08,.007,d-.075)
 if(t==='coffee'&&!lod&&!clearTop){
   objectsOnTop(o,make)
 }
 if(t==='table'||t==='coffee'){
   for(let i of [-1,1]){
     const x=i*w*.31,r=d*.42
     if(lod){cy(ink,x,(h-.1)/2,0,r,h-.1,r);continue}
     flare(ink,x,h*.5-.041,0,r,h-.116,r)
     cy(black,x,.033,0,r+.069,.066,r+.069)
     cy(gold,x,.068,0,r+.012,.011,r+.012)
     cy(ink,x,h-.14,0,r*.91,.046,r*.91)
     // Vertically fluted cast base, with ribs following the taper.
     for(let j=0;j<20;j++){
       const angle=PI*j/10,rad=r*.395
       b(powder('#364944'),x+rad*Math.sin(angle),h*.5-.047,rad*Math.cos(angle),.019,h-.196,.018,angle,-Math.atan(.18*r/(h-.116)))
     }
   }
 }else if(lod||t==='bar')foot(h-.09,.06)
 else{
   for(let sign of [-1,1]){
     const x=sign*w*.41
     b(ink,x,.086,0,.082,.041,d*.87)
     b(ink,x,.277,0,.095,.35,.098)
     b(steel('#625f59'),x,.535,0,.073,.245,.076)
     b(gold,x,.45,0,.098,.009,.101)
     b(ink,x,h-.101,0,.12,.064,d*.74)
     for(let j of [-1,1])cy(black,x,.038,j*.295,.058,.076,.058)
   }
   b(ink,0,h-.16,-.237,w*.68,.104,.124)
   b(black,0,h-.108,-.315,w*.68,.013,.046)
   for(let j=-5;j<=5;j++)b(steel('#625f59'),j*.085,h-.163,-.17,.048,.045,.009)
   b(ink,0,h-.214,-.239,1.128,.01,.159)
   for(const sign of [-1,1]){
     b(ink,sign*.551,h-.15,-.239,.017,.127,.155)
     b(black,sign*.606,h-.189,-.206,.119,.012,.014)
     b(black,sign*.66,h-.189,-.122,.013,.012,.177)
   }
 }
 if(t==='desk'){
 if(o.role)monitor(0,.72,-.132,.93)
 else monitor()
 b(ink,0,h+.012,.168,.45,.024,.149)
 if(!lod){
 make('k')(powder('#555654'),0,h+.028,.164,1,1,1)
 b(powder('#996045'),-.196,h+.028,.112,.024,.009,.021)
 b('#493c2d',.347,h+.002,.17,.182,.004,.237)
 bl(ink,.35,h+.024,.16,.075,.04,.12)
 cy(steel('#625f59'),.35,h+.043,.135,.014,.016,.014,0,0,PI/2)
 if(o.role!=='focus'&&!clearTop){
   const drafting=o.role==='draft'
   b(linen(drafting?'#6a726c':'#8c5141'),-.53,h+.003,.12,.246,.006,.32,.08)
   b(white,-.526,h+.011,.12,.232,.01,.308,.08)
   b('#f0ebdd',-.526,h+.0165,.12,.235,.001,.301,.062)
   if(drafting){
     for(const x of [-.61,-.548,-.448])b('#647787',x,h+.0174,.102,.002,.0008,.179)
     for(const z of [.013,.098,.19])b('#647787',-.529,h+.0174,z,.162,.0008,.002)
     b(gold,-.531,h+.018,.228,.151,.002,.012,.064)
   }else{
     for(let row=0;row<5;row++)b('#aca79a',-.536,h+.0174,.045+row*.023,.163-.014*(row%3),.0008,.002,.06)
     b(ink,-.529,h+.021,.211,.152,.008,.009,-.114)
     b(gold,-.472,h+.025,.218,.024,.003,.009,-.114)
   }
 }
 if(o.role!=='draft'&&!clearTop){
 cy(white,.54,h+.066,-.15,.105,.132,.105)
 cy('#39281f',.54,h+.133,-.15,.093,.003,.093)
 ring(white,.604,h+.073,-.15,.069,.083,.086)
 }
 cy(ink,-.46,h+.002,-.28,.074,.005,.074)
 b(black,-.46,h+.005,-.28,.032,.003,.018)
 }
 }else if(t==='table'&&!lod){
 for(const i of [-1,1])for(const j of [-1,0,1]){
 const X=j*.87,Z=i*.344
 b(ink,X,h+.009,Z,.25,.018,.3)
 b(white,X,h+.023,Z,.225,.01,.27)
 b(ink,X+.089,h+.032,Z,.009,.008,.148)
 b(gold,X+.089,h+.032,Z+.047,.011,.01,.025)
 // Thick glass foot, cool water line, polished rim, and vertical highlights.
 const gx=X+.25,gz=i*.33
 cy('#594836',gx,h+.003,gz,.099,.006,.099)
 cy('#b8c5bd',gx,h+.012,gz,.066,.012,.066)
 make('g')('!#ffffff',gx,h+.079,gz,.074,.13,.074)
 ring('#d2dfd8',gx,h+.145,gz,.074,.074,.026,0,PI/2)
 for(let row=0;row<4;row++)b('#bcb7aa',X-.016,h+.029,Z-.035+row*.023,.138,.001,.002)
 b('#5d564b',X-.032,h+.029,Z-.075,.105,.001,.008)
 }
 b(black,0,h+.002,0,.68,.004,.09)
 b(steel('#625f59'),0,h+.005,0,.66,.003,.072)
 b(black,0,h+.007,0,.633,.002,.018)
 for(let i of [-1,1])b(gold,i*.273,h+.009,0,.052,.003,.021)
 }
 }else if(t==='chair'){
 // Other storeys already use compact furniture through the glazing.
 if(!lod&&addChair(k,o,finishedY,dye))return
 cy(ink,0,.25,0,.067,.34,.067)
 round(fabric,0,.472,0,.49,.108,.48)
 b(ink,0,.43,-.02,.43,.045,.422)
 const back=lod?round:make('u')
 back(ink,0,.756,-.235,.47,.51,.061,0,-.12)
 back(fabric,0,.77,-.204,.435,.461,.062,0,-.12)
 if(lod){cy(ink,0,.044,0,.414,.088,.414);return}
 cy(steel('#625f59'),0,.312,0,.048,.145,.048)
 cy(ink,0,.184,0,.081,.156,.081)
 cy(gold,0,.257,0,.084,.013,.084)
 b(ink,0,.379,-.04,.179,.064,.187)
 b(steel('#625f59'),.133,.368,.004,.161,.015,.013)
 b(ink,.209,.366,.004,.06,.025,.054)
 round(ink,0,.441,0,.492,.014,.481)
 for(let i of [-1,1]){
   b(ink,.251*i,.537,-.055,.03,.256,.039,0,.2)
   round(ink,.252*i,.676,0,.068,.035,.272)
   b(steel('#625f59'),.252*i,.652,-.021,.052,.014,.158)
   b(ink,i*.069,.612,-.285,.026,.29,.035,0,-.12,-i*.38)
   cy(gold,i*.113,.746,-.303,.022,.02,.022,0,PI/2)
 }
 for(let i=0;i<5;i++){
   const R=2*PI*i/5,ux=Math.sin(R),uz=Math.cos(R)
   b(ink,.118*ux,.13,.118*uz,.042,.034,.256,R,.22)
   cy(ink,.235*ux,.089,.235*uz,.044,.058,.044)
   for(let side of [-1,1])cy(black,.235*ux+side*.017*uz,.0375,.235*uz-side*.017*ux,.075,.029,.075,R,0,PI/2)
 }
 for(let i=-6;i<=6;i++)b(powder('#364944'),.028*i,.784,-.269+.00059*i*i,.012,.392,.015,0,-.12)
 round(ink,0,.682,-.278,.4,.053,.035,0,-.12)
 }else if(t==='arm'||t==='sofa'||t==='bench'){
 foot(.24);round(fabric,0,.3,0,w,.26,d)
 if(t==='bench'&&!lod){
   round(veneer('#5c3b28'),0,.227,0,w+.022,.137,d+.027)
   for(let j=-2;j<=2;j++){
     round(fabric,j*w/5,.396,0,w/5-.007,.114,d+.012)
     b(gold,j*w/5,.223,d/2+.016,w/5-.035,.008,.01)
   }
   for(const i of [-1,1]){
     b(ink,i*w*.417,.111,0,.084,.173,d-.045)
     b(gold,i*w*.417,.082,0,.089,.02,d-.023)
   }
 }
 if(t!=='bench'){
 round(fabric,0,.584,lod?-.345:-.325,w,.545,.19,0,-.085)
 const pad=lod?round:make('A')
 for(const i of [-1,1]){
   round(fabric,i*(w/2-.071),.49,0,.142,.32,.82)
   pad(fabric,i*(w-.31)/4,.45,.05,(w-.325)/2,.118,.625)
 }
 if(!lod&&t==='sofa'){
   for(const j of [-1,1]){
     pad(fabric,j*.447,.712,-.186,.875,.179,.475,0,PI/2-.16)
     make('Z')(linen(tones[((o.color||0)+1)%6]),j*.681,.671,.028,.406,.167,.401,j*.22,1.18,j*.27)
   }
   b(gold,0,.21,.435,1.973,.013,.01)
   for(const s of [-1,1]){
     b(wood,0,.184,s*.411,2.088,.044,.035)
   }
 }
 }
 }else if(t==='round'){
 if(!lod){
   cy(black,0,.064,0,.142,.051,.142)
   cy(black,0,.677,0,.269,.032,.269)
   cy(black,0,.684,0,.984,.013,.984)
 }
 cy(ink,0,.034,0,.5,.068,.5);cy(gold,0,.36,0,.1,.72,.1);cy(wood,0,.72,0,1,.06,1)
 }else if(t==='tree'||t==='palm'){
 cy('#b59171',0,.22,0,.407,.44,.407);cy(soil('#403429'),0,.446,0,.385,.012,.385)
 cy('#9f7556',0,.424,0,.423,.025,.423)
 cy('#674230',0,.036,0,.381,.066,.381)
 if(lod||t==='tree'){
   if(!lod)for(let j=0;j<20;j++){
     const a=j*PI*.1
     b(veneer('#97643d'),Math.sin(a)*.207,.229,Math.cos(a)*.207,.023,.34,.018,a)
   }
   const H=t==='tree'?1.86:1.04
   cy(bark('#594a33'),0,H*.5,0,.052,H,.052)
   const blade=make('l')
   for(let j=0;j<14;j++){
     const a=j*2.399,H0=.73+j*.072
     // Fit the layered sprays inside the edit footprint in every rotation.
       const width=.155+.067*Math.sin(a*.41)**2
     const height=.39+.175*Math.sin(a)**2
     const u=Math.sin(a),v=Math.cos(a)
     if(lod){
       const length=t==='tree'?.331:.288,tilt=1.84-j*.098
       const r=.5*length*Math.sin(tilt)
       blade(leaf(j%2?'#39533a':'#5f743d'),u*r,H*(.59+j*.031)+.5*length*Math.cos(tilt),v*r,
         .201,length,.073,a,tilt)
       continue
     }
     cy(bark('#594a33'),u*width*.5,H0+height*.5,v*width*.5,.02,Math.hypot(width,height),.02,a,Math.atan2(width,height))
     for(let i=0;i<12;i++){
       const phase=i*2.4+a,t=.13+.87*i/11
       const len=.119+.053*Math.cos(i*.47)**2
       const tilt=.62+.79*t+.44*Math.cos(i)
       const r=len*.5*Math.sin(tilt)
       blade([leaf('#456238'),leaf('#758940'),leaf('#324f32'),leaf('#627947')][(j+i)%4],
         u*width*t+Math.sin(phase)*r,H0+height*t+len*.5*Math.cos(tilt),v*width*t+Math.cos(phase)*r,
         .076+.047*Math.sin(phase)**2,len,.041,phase,tilt)
     }
   }
 }else{
   // Arc each frond from the shared stem, using the same tagged geometry as the leaves.
   for(let i=0;i<10;i++){
     const a=i*2.39996,u=Math.sin(a),v=Math.cos(a),height=.68+.083*i
     const reach=.234-i*.014,col=[leaf('#456238'),leaf('#71843c'),leaf('#364e35'),leaf('#6a8056')][i%4]
     cy(leaf('#456238'),u*reach*.17,.44+height*.5,v*reach*.17,.014,Math.hypot(height,reach*.34),.014,a,Math.atan(reach*.34/height))
     for(let j=0;j<7;j++){
       const t=j/6,rad=reach*(.34+.64*t),rise=.105*Math.sin(Math.PI*t)-.084*t
       const y=.44+height+rise
       cy(leaf('#71843c'),u*rad,y,v*rad,.008,reach*.15+.031,.008,a,Math.PI/2-.6*Math.cos(Math.PI*t))
       for(let sign of [-1,1]){
         const len=.14-.074*t+.015*Math.sin(i+j)
         make('l')(col,u*(rad+.012)+sign*v*len*.37,y-.046,v*(rad+.012)-sign*u*len*.37,.029,len,.012,a+sign*1.22,2.1-.29*t)
       }
     }
   }
 }
 }else if(t==='display'){
 for(let i of [-1,1]){b(ink,i*.46,.68,-.049,.05,1.3,.05);b(ink,i*.46,.055,.083,.074,.11,.304)}
 monitor(0,.71,0,2.18)
 }else if(t==='vase'&&!lod){
 cy(ink,0,.043,0,.412,.086,.412)
 cy(veneer('#835737'),0,.473,0,.341,.78,.341)
 cy(gold,0,.866,0,.36,.013,.36)
 cy(ink,0,.891,0,.379,.039,.379)
 cy(gold,0,.972,0,.025,.132,.025)
 make('n')(steel('#be8b57'),0,1.306,0,1,1,1,.34)
 }else if(t==='vase'){
 cy('#ccc4af',0,.467,0,.345,.934,.345)
 for(let i=0;i<18;i++)bl(gold,Math.cos(i*.35)*.163,1.19+Math.sin(i*.35)*.25,Math.sin(i*.7)*.06,.106,.157,.099)
 }else if(t==='bike'){
 for(let X of [-.54,.54]){cy(ink,X,.33,0,.66,.065,.66,0,PI/2);cy(steel('#aaa79b'),X,.33,0,.56,.07,.56,0,PI/2)}
 b(fabric,0,.56,0,1,.1,.08);b(ink,.5,.71,0,.08,.72,.07);b(ink,.5,1.03,0,.06,.06,.55);b(ink,-.24,.68,0,.08,.56,.07);b(ink,-.24,.95,0,.28,.08,.15)
 }else if(t==='car'){
 round(fabric,0,.54,0,1.93,.62,4.12);round(powder('#313d42'),0,1.02,-.16,1.72,.59,2.37)
 b(fabric,0,1.35,-.21,1.72,.096,2.2)
 for(let i of [-1,1]){b('!#ffe8b5',i*.66,.74,2.06,.46,.126,.03);for(let j of [-1,1])cy(black,i*.89,.324,j*1.35,.648,.22,.648,0,0,PI/2)}
 }else if(t==='art'){
 b(ink,0,1.12,0,w,2.24,.1);b(white,0,1.25,.06,w-.14,1.8,.035)
 cy(fabric,0,1.48,.09,1,.04,1,0,PI/2);b('#c88244',.2,.77,.1,.74,.77,.06)
 }else if(t==='pod'){
 b(fabric,0,1.11,-.52,w,2.22,.1);for(let i of [-1,1])b(oak,i*.53,1.11,0,.1,2.22,d)
 b(oak,0,2.22,0,w,.12,d);b(white,0,1.04,-.3,1,.05,.35)
 }else{
 const H=t==='shelf'?2:t==='printer'?1.08:t==='coffeeBar'?.95:.8
 b(t==='printer'?white:wood,0,H*.5,0,w,H,d)
 if(t==='shelf'){
 b(veneer('#48372a'),0,1,.182,1.38,1.92,.025)
 for(let j=0;j<5;j++){
 b(wood,0,j*.384+.067,.11,w,.05,.34)
 for(let i=0;i<(lod?3:12);i++)b(tones[(j+i)%6],-.6+i*(lod?.28:.067),j*.384+.21,.21,lod?.253:.06,.18+(i%4)*.03,.185)
 }
 }else if(t==='printer'){b(black,0,.86,0,.72,.144,.69);b(ink,0,1.1,0,.47,.09,.43)}
 else if(t==='coffeeBar'){b(ink,0,H+.21,0,.8,.42,.55);for(let i=0;i<5;i++)cy(white,-.69,H+.059,i*.12-.26,.105,.118,.105)}
 else for(let j=-5;j<=5;j++)b(veneer('#814f33'),j*.148,.4,.25,.015,.71,.023)
 }
}
export function fixture(k,l,garage=false){
 const {x,z,y,p}=l,Y=p===5?y+.23:y,C=l.on&&l.b?(l.k<3200?'!#ffdfaa':l.k>5000?'!#cee6ff':'!#fff6df'):'#878581'
 const b=(...args)=>k.put('b',...args,0,0,0,l.id)
 const c=(X,H,Z,d,h,color)=>k.put('c',color,X,H,Z,d,h,d,0,0,0,l.id)
 const lens=(d,h)=>k.put('s',C,x,Y,z,d,h,d,0,0,0,l.id)
 const trim=(diam,height,tube,color=gold)=>k.put('t',color,x,height,z,diam,diam,tube,0,PI/2,0,l.id)
 const shade=(diam,height,H,color)=>k.put('f',color,x,height,z,diam,H,diam,0,0,0,l.id)
 if(garage&&p===1){
   for(const s of [-1,1])c(x+s*.51,(3.22+Y)/2,z,.017,3.22-Y,ink)
   b(ink,x,Y+.063,z,1.39,.116,.24)
   b(steel('#a7aeab'),x,Y,z,1.43,.04,.258)
   for(const s of [-1,1])b(C,x,Y-.034,z+s*.056,1.28,.032,.064)
   return
 }
 if(p<3){c(x,3.206,z,.158,.054,ink);c(x,3.17,z,.056,.025,gold);c(x,(3.25+Y)/2,z,.018,3.25-Y,ink);c(x,Y+.115,z,.091,.206,gold)
 trim(.153,3.18,.065)
 c(x,Y+.221,z,.049,.048,ink)
 trim(.099,Y+.186,.09)
 if(p===2){
   shade(.44,Y+.027,.317,ink)
   c(x,Y+.182,z,.265,.022,gold)
   c(x,Y-.131,z,.407,.013,C)
   trim(.452,Y-.133,.095)
 }
 else {
   c(x,Y+.113,z,.175,.038,gold)
   c(x,Y+.155,z,.115,.014,ink)
   trim(.17,Y+.124,.092)
   lens(p?.8:.6,p?.285:.24)
   if(p){
     shade(.586,Y+.111,.072,ink)
     trim(.586,Y+.078,.087)
   }
 }
 }else if(p===3){c(x-.27,finishedY+.0325,z,.36,.065,ink);c(x-.27,(Y+finishedY)/2,z,.03,Y-finishedY,ink);b(gold,x-.135,Y,z,.28,.034,.033);c(x-.27,finishedY+.072,z,.295,.018,gold)
 c(x-.27,Y,z,.071,.074,ink)
 shade(.373,Y,.21,ink)
 c(x,Y-.105,z,.345,.015,C)
 trim(.382,Y-.103,.079)
 c(x,Y+.119,z,.066,.042,gold)}
 else if(p===4){c(x,Y,z,.16,.43,gold);for(let i of [-1,1]){
   c(x,Y+i*.22,z,.147,.05,C)
   trim(.173,Y+i*.194,.096,ink)
 }
 b(ink,x+.065,Y,z,.082,.19,.097)}
 else {c(x,y+.11,z,.091,.22,gold)
 c(x,y+.017,z,.19,.034,ink)
 trim(.19,y+.03,.07)
 lens(.35,.176)
 c(x,Y+.09,z,.039,.019,gold)}
}
