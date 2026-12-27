import {credenza} from './furnitureDetails'
import {powder,steel,veneer,linen} from './finishLibrary'
import {screen,meetingTable} from './conference'

const graphite=powder('#272b2c'),alloy=steel('#8d9190'),white=powder('#c4c0af')
export function deskKit(make,role){
 const b=make('b'),cy=make('c'),r=make('r')
 // VESA arm, hinge pins, cable entry, switched power strip.
 cy(alloy,-.307,.914,-.313,.041,.33,.041)
 b(graphite,-.307,.764,-.31,.119,.052,.134)
 b(alloy,-.19,1.023,-.318,.245,.039,.037,0,0,.24)
 b(graphite,-.04,1.052,-.247,.046,.048,.174,.50)
 for(const x of [-.307,-.073])cy(graphite,x,x<-.2?.995:1.052,-.318,.061,.084,.061)
 b(alloy,0,1.063,-.181,.119,.138,.033)
 // Strain relief clips parallel the two arms. The trunk terminates at
 // the desk clamp, with a matching return into the under-desk tray.
 b(graphite,-.19,1.002,-.337,.245,.009,.009,0,0,.24)
 b(graphite,-.328,.882,-.319,.008,.207,.008)
 b(graphite,-.307,.698,-.314,.024,.094,.023)
 for(const x of [-.27,-.11])b(graphite,x,1.023+.24*(x+.19),-.324,.015,.057,.046)
 cy(alloy,-.307,1.083,-.313,.046,.014,.046)
 b(graphite,.23,.77,-.32,.37,.017,.083)
 for(let j=0;j<3;j++){
   cy(white,.153+j*.071,.78,-.32,.046,.003,.046)
   for(const s of [-1,1])cy(graphite,.153+j*.071+s*.009,.782,-.32,.005,.003,.005)
 }
 if(role==='screened'){
   r(linen('#919794'),0,1.069,-.378,1.57,.607,.042)
   const welt=linen('#5d6966')
   b(welt,0,1.358,-.357,1.536,.005,.004)
   for(const s of [-1,1]){
     b(welt,.77*s,1.069,-.357,.005,.578,.004)
     b(alloy,.582*s,.804,-.366,.05,.195,.065)
     b(graphite,.582*s,.766,-.342,.067,.012,.07)
     cy(graphite,.582*s,.868,-.334,.015,.007,.015,0,Math.PI/2)
   }
   // Magnetic slip rail and two individually staggered reference cards.
   b(graphite,.535,1.257,-.35,.351,.019,.016)
   for(const s of [-1,1]){
     b(s<0?'#d6c6a9':'#b8c5bb',.535+s*.082,1.158,-.347,.135,.188,.003,0,0,s*.035)
     b(alloy,.535+s*.082,1.25,-.341,.026,.023,.011)
     for(let j=0;j<3;j++)b('#85857b',.526+s*.082,1.202-j*.013,-.345,.062+j*.011,.002,.001)
   }
 }else if(role==='focus'){
   cy(alloy,-.681,.991,-.215,.018,.462,.018)
   cy(graphite,-.681,.775,-.215,.141,.029,.141)
   b(graphite,-.57,1.217,-.215,.257,.027,.039)
   cy(graphite,-.681,1.215,-.215,.05,.049,.05,0,Math.PI/2)
   cy(alloy,-.681,1.215,-.188,.02,.008,.02,0,Math.PI/2)
   b(alloy,-.681,.79,-.172,.028,.007,.016)
   for(const s of [-1,1])b(graphite,-.57,1.203,-.215+s*.018,.256,.012,.004)
   b('!#ffefcc',-.57,1.202,-.215,.225,.006,.029)
 }else{
   r(veneer('#835638'),-.65,.786,-.156,.264,.05,.236)
   for(let j=0;j<4;j++){
     const x=-.7+j*.032
     cy(j%2?alloy:graphite,x,.816,-.15,.011,.158,.011,0,Math.PI/2)
     b(white,x,.82,-.205,.008,.005,.028)
   }
   for(const s of [-1,1])b(veneer('#593d2e'),-.65+s*.123,.814,-.156,.009,.017,.212)
 }
}

export function fittings(make,o,clear){
 const b=make('b'),r=make('r'),c=make('c'),ring=make('t')
 const t=o.role
 if(t==='session'){
   meetingTable(make,0,clear)
   if(!clear){
     // Boardroom microphone consoles, or a slim wireless presenter dock.
     if(o.color===3){
       for(const s of [-1,1]){
         b(graphite,s*.416,.776,0,.129,.032,.093)
         b(alloy,s*.416,.794,0,.111,.005,.073)
         for(let j=-2;j<=2;j++)b(graphite,s*.416,.797,j*.01,.069,.002,.004)
       }
     }else{
       b(graphite,.548,.767,.181,.113,.014,.193)
       b(white,.548,.778,.181,.061,.013,.149)
       b(graphite,.548,.786,.161,.038,.004,.046)
     }
   }
 }else if(t==='brief'){
   screen(make,0)
   b(graphite,0,1.803,.019,.147,.045,.072)
   c(alloy,0,1.804,.056,.038,.01,.038,0,Math.PI/2)
   c(graphite,0,1.804,.062,.025,.005,.025,0,Math.PI/2)
 }
 else if(t==='drawers'||t==='lockers'||t==='stores'){
   if(t==='drawers'){
     credenza(make,veneer(['#926c50','#a38163','#91694e','#73513c'][o.color%4]||'#916746'),true)
     return true
   }
   const open=t==='stores',w=1.48,d=.37
   b(graphite,0,.052,0,w-.153,.104,d-.11)
   b(graphite,0,1.05,-.172,w-.028,1.88,.026)
   for(const s of [-1,1])b(alloy,s*(w/2-.008),1.045,0,.016,1.88,d)
   for(const y of [.109,1.987])b(alloy,0,y,0,w,.022,d)
   if(!open)b(graphite,0,1.04,.134,w-.032,1.88,.026)
   if(open){
     for(let j=0;j<4;j++){
       const y=.112+j*.464
       b(alloy,0,y,.008,w-.033,.031,.349)
       for(let i=0;i<3;i++){
         const x=(i-1)*.471
         r(i===o.color?powder('#a2764b'):white,x,y+.187,.134,.452,.333,.089)
         b(graphite,x,y+.221,.182,.123,.039,.004)
         b('#d5c9a9',x,y+.129,.181,.18,.061,.004)
         b(graphite,x-.019,y+.141,.1835,.103,.007,.001)
         b(graphite,x-.036,y+.12,.1835,.069,.004,.001)
         b(i===1?powder('#995132'):powder('#456159'),x+.066,y+.129,.184,.023,.049,.002)
         b(alloy,x,y+.237,.181,.15,.008,.008)
       }
     }
   }else for(let j=0;j<4;j++){
     const x=(j-1.5)*w/4
     const enamel=powder(['#485c64','#8d978b','#c4b498'][o.color%3])
     b(enamel,x,1.046,.164,w/4-.008,1.852,.03)
     b(graphite,x+.104,1.094,.181,.044,.171,.006)
     b(alloy,x+.12,1.094,.185,.008,.155,.006)
     for(let k=0;k<4;k++)b(graphite,x,1.793+k*.032,.18,.17,.009,.005)
     b(white,x,1.648,.182,.135,.064,.006)
     b(graphite,x,1.649,.185,.07,.009,.001)
     for(let n=0;n<=j;n++)b(alloy,x-.046+n*.031,1.603,.182,.019,.009,.006)
   }
 }else if(t==='rack'){
   const enamel=powder(['#a56f48','#617064','#828b94','#b74e37','#374147','#caa461'][o.color??0])
   for(const s of [-1,1]){
     const x=s*.511
     ring(graphite,x,.332,0,.662,.662,.32)
     ring(alloy,x,.332,0,.612,.612,.135)
     for(let j=0;j<9;j++)b(alloy,x,.332,0,.005,.548,.005,0,0,j*Math.PI/9)
     c(alloy,x,.332,0,.059,.139,.059,0,Math.PI/2)
     c(graphite,x*.61,.376,-.185,.047,.752,.047)
     b(alloy,x*.61,.019,-.185,.115,.038,.126)
   }
   b(graphite,0,.757,-.185,.668,.041,.049)
   const tube=(x,y,X,Y,col=enamel)=>c(col,(x+X)/2,(y+Y)/2,0,.037,Math.hypot(X-x,Y-y),.037,0,0,-Math.atan2(X-x,Y-y))
   for(const pair of [[-.51,.33,-.184,.733],[-.51,.33,-.077,.29],[-.184,.735,.354,.733],[-.077,.29,.354,.733],[-.077,.29,-.21,.859],[.511,.33,.304,.899]])tube(...pair)
   r(graphite,-.212,.86,0,.226,.069,.154)
   c(graphite,.304,.9,0,.032,.515,.032,0,Math.PI/2)
   c(graphite,-.079,.29,0,.174,.059,.174,0,Math.PI/2)
   b(alloy,-.079,.29,0,.026,.037,.339)
   // Chain runs, derailleur, opposed cranks, pedal blocks and brake levers.
   for(const s of [-1,1]){
     b(alloy,-.294,.31+s*.048,.054,.436,.007,.009,0,0,-.093+s*.149)
     b(graphite,-.079,.29+s*.067,s*.123,.022,.149,.019)
     b(alloy,-.079,.29+s*.142,s*.168,.079,.023,.111)
     b(enamel,-.079,.29+s*.142,s*.224,.041,.013,.004)
     c(graphite,.304,.9,s*.201,.043,.122,.043,0,Math.PI/2)
     b(alloy,.331,.894,s*.176,.081,.013,.018)
     b(alloy,.371,.888,s*.206,.013,.01,.087)
   }
   c(alloy,-.511,.332,.05,.064,.033,.064,0,Math.PI/2)
   c(alloy,-.079,.29,.052,.161,.013,.161,0,Math.PI/2)
   b(graphite,-.505,.294,.055,.024,.099,.022,0,0,.22)
   b(graphite,-.206,.837,-.091,.02,.033,.081)
   b(powder('#943526'),-.323,.826,0,.026,.03,.063)
   b(white,.337,.866,0,.04,.031,.061)
   b(graphite,-.185,.758,-.093,.052,.033,.196)
 }else return false
 return true
}
