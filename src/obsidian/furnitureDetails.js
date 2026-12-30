import {plate,sequence} from './editions'
import {powder,steel,veneer,linen} from './finishLibrary'

const charcoal=powder('#2d3132'),alloy=steel('#8d8a82'),paper='#ddd6c6'
const covers=['#9e563f','#696956','#c2ad8d','#475d66','#7f6a56','#363e40','#b5b3a5'].map(linen)

// Open carcass. Every upright book and horizontal folio rests on its shelf.
// Restrict the thin cover details to square-edged stock shared by the batch.
export function library(make,wood,seed){
 const b=make('b')
 b(charcoal,0,.033,0,1.367,.066,.288)
 b(veneer('#5e442f'),0,1.018,-.173,1.45,1.912,.024)
 for(const s of [-1,1])b(wood,s*.723,1.033,0,.034,1.934,.37)
 for(let row=0;row<=5;row++){
   const y=.08+row*.38
   b(wood,0,y,0,1.412,.034,.364)
   b(veneer('#735138'),0,y,.183,1.41,.03,.004)
   if(row===5)continue
   const dir=(row+seed)%2?1:-1
   const base=y+.017
   let edge=-.695
   for(let j=0;j<12+(seed+row)%5;j++){
     const n=seed+row*13+j*23
     const w=.026+.006*(n%7),h=.201+.015*(n%9),z=.096+.008*(n%6)
     const x=dir*(edge+w*.5)
     b(covers[n%7],x,base+h/2,z-.104,w,h,.208)
     if(j%3!==1){
       b(paper,x,base+h*.71,z+.001,w*.71,.009,.002)
       b(alloy,x,base+.029,z+.001,w*.91,.003,.002)
     }
     edge+=w+.003
   }
   b(charcoal,dir*(edge+.005),base+.086,.019,.009,.172,.182)
   for(let i=0;i<3;i++){
     const x=dir*(.496+.006*i),z=.02-.013*i
     b(covers[(row+i+seed)%7],x,base+.021+i*.042,z,.365,.042,.241)
     b(paper,x,base+.021+i*.042,z+.119,.353,.033,.005)
   }
 }
}

// Sheet construction keeps edges square while the narrow, separate
// fronts reveal a dark pull rail. Both models retain the 1.7 x .48 m
// cabinet footprint and 800 mm work surface.
export function credenza(make,wood,drawers=false){
 const b=make('b'),bronze=steel('#ab9270')
 const n=drawers?4:3,bay=1.644/n
 b(charcoal,0,.03,0,1.58,.06,.374)
 b(charcoal,0,.074,0,1.58,.028,.374)
 b(wood,0,.096,0,1.68,.016,.459)
 b(wood,0,.43,-.221,1.654,.67,.018)
 for(const s of [-1,1])b(wood,s*.832,.43,0,.018,.668,.46)
 b(charcoal,0,.432,.191,1.646,.662,.028)
 b(charcoal,0,.763,0,1.678,.018,.449)
 b(wood,0,.786,0,1.7,.028,.48)
 const bands=drawers?[.107,.369,.588,.756]:[.107,.429,.756]
 for(let j=0;j<n;j++){
   const x=(j-(n-1)/2)*bay
   for(let i=1;i<bands.length;i++){
     const a=bands[i-1],top=bands[i]-.018
     b(wood,x,(a+top)/2,.217,bay-.004,top-a,.024)
     b(bronze,x,top+.001,.223,bay-.014,.004,.03)
   }
 }
}

export function copier(make){
 const b=make('b'),ceramic=powder('#d5d3c9')
 b(charcoal,0,.039,0,.605,.078,.571)
 b(ceramic,0,.414,-.032,.677,.68,.608)
 for(let j=0;j<3;j++){
   const y=.184+.218*j
   b(ceramic,0,y,.291,.664,.212,.04)
   b(charcoal,0,y+.045,.312,.192,.029,.006)
   b(alloy,0,y+.062,.317,.194,.006,.012)
 }
 b(charcoal,0,.761,0,.679,.035,.651)
 b(ceramic,0,.862,-.24,.674,.178,.177)
 b(ceramic,.256,.862,.077,.162,.178,.468)
 b(paper,-.063,.785,.072,.296,.014,.421,.024)
 b(charcoal,0,.958,0,.693,.041,.656)
 b(ceramic,0,.997,0,.69,.041,.652)
 b(ceramic,-.196,1.058,-.04,.26,.092,.524)
 b(charcoal,.108,1.054,-.039,.369,.021,.365,0,0,.073)
 b(charcoal,.24,.895,.317,.187,.1,.019,0,-.17)
 b(powder('#547071'),.24,.896,.328,.154,.068,.004,0,-.17)
 for(let k=0;k<6;k++)b(charcoal,.339,.391+k*.019,-.14,.005,.006,.192)
}

// Frames hold separate floated prints and a narrow brushed title plaque.
export function galleryPanel(make,dye,seed){
 const b=make('b')
 const rail=veneer('#584132')
 b(charcoal,0,1.12,-.044,1.598,2.24,.1)
 b(linen('#e0d9ca'),0,1.234,.021,1.466,1.822,.032)
 for(const s of [-1,1]){
   b(rail,s*.743,1.234,.039,.022,1.868,.069)
   b(rail,0,1.234+s*.922,.039,1.468,.022,.069)
 }
 make('a')(plate(sequence[seed%sequence.length]),0,1.26,.039,1.292,1.604,1)
 for(const s of [-1,1]){
   b(charcoal,s*.61,.022,.015,.154,.044,.309)
   b(alloy,s*.61,.134,.015,.032,.215,.026)
   b(powder(dye),s*.61,.237,.016,.153,.015,.036)
   b(alloy,s*.249,2.218,.06,.016,.024,.18)
 }
 b(rail,0,2.225,.133,.74,.042,.062)
 b('!#ffebb3',0,2.201,.13,.69,.01,.038)
 b(alloy,0,.204,.014,.407,.088,.018)
 b(charcoal,-.044,.221,.024,.241,.009,.003)
 b(charcoal,-.071,.198,.024,.187,.004,.003)
}
