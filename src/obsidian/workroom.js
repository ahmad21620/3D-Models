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
 b(graphite,.23,.77,-.32,.37,.017,.083)
 for(let j=0;j<3;j++){
   cy(white,.153+j*.071,.78,-.32,.046,.003,.046)
   for(const s of [-1,1])cy(graphite,.153+j*.071+s*.009,.782,-.32,.005,.003,.005)
 }
 if(role==='screened'){
   r(linen('#919794'),0,1.069,-.378,1.57,.607,.042)
   for(const s of [-1,1])b(alloy,.582*s,.804,-.366,.05,.195,.065)
 }else if(role==='focus'){
   cy(alloy,-.681,.991,-.215,.018,.462,.018)
   cy(graphite,-.681,.775,-.215,.141,.029,.141)
   b(graphite,-.57,1.217,-.215,.257,.027,.039)
   b('!#ffefcc',-.57,1.202,-.215,.225,.006,.029)
 }else{
   r(veneer('#835638'),-.65,.786,-.156,.264,.05,.236)
   for(let j=0;j<4;j++)cy(j%2?alloy:graphite,-.7+j*.032,.82,-.15,.011,.158,.011,0,Math.PI/2)
 }
}

export function fittings(make,o,clear){
 const b=make('b'),r=make('r'),c=make('c'),ring=make('t')
 const t=o.role
 if(t==='session')meetingTable(make,0,clear)
 else if(t==='brief')screen(make,0)
 else if(t==='drawers'||t==='lockers'||t==='stores'){
   const low=t==='drawers',open=t==='stores'
   const h=low?.8:2,w=low?1.7:1.48,d=low?.48:.37
   b(graphite,0,.052,0,w-.153,.104,d-.11)
   b(open?graphite:alloy,0,h*.5+.047,-.017,w,h-.094,d-.034)
   if(open){
     for(let j=0;j<4;j++){
       const y=.112+j*.464
       b(alloy,0,y,.139,w,.031,.087)
       for(let i=0;i<3;i++){
         const x=(i-1)*.471
         r(i===o.color?powder('#a2764b'):white,x,y+.187,.134,.452,.333,.089)
         b(graphite,x,y+.221,.182,.123,.039,.004)
         b('#d5c9a9',x,y+.129,.181,.18,.061,.004)
       }
     }
   }else for(let j=0;j<4;j++){
     const x=(j-1.5)*w/4
     b(low?veneer('#916746'):powder(['#485c64','#8d978b','#c4b498'][o.color%3]),x,h*.5+.042,d*.5-.015,w/4-.008,h-.112,.03)
     b(graphite,x,h*.73,d/2+.011,.126,.024,.024)
     if(!low)for(let k=0;k<4;k++)b(graphite,x,1.793+k*.032,d/2+.002,.17,.009,.006)
   }
 }else if(t==='rack'){
   const enamel=powder(['#a56f48','#617064','#828b94','#b74e37','#374147','#caa461'][o.color])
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
 }else return false
 return true
}
