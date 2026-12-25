// All dimensions are local metres. Keep bespoke arrangements in plans.js.
// Return false for the original catalogue layouts and user-supplied items.
export function family(q,add,fit){
 const {w,d,type:t,name}=q,W=w/2,D=d/2
 const seed=q.i*13+Number(q.key.split('-')[1]),side=seed%2?1:-1
 if(t==='office'){
   const quiet=/Directors|Quiet|Concierge|Security/.test(name)
   const teams=/Workshop|team|Project|Team/.test(name)
   if(w>=9&&q.key!=='3-0'&&(teams||quiet||seed%3===1)){
     // Perpendicular runs leave the window wall clear, plus a central aisle.
     for(const s of [-1,1]){
       const cx=s*(W-2.23)
       for(const v of [-1,1]){
         if(quiet&&s===side&&v===1)continue
         const z=v*.958
         fit('screened','desk',cx,z,s*90,2)
         fit('work','chair',cx+s*.874,z,-s*90,3)
         if(teams||w>=11&&!quiet){
           fit(v===1?'draft':'focus','desk',cx-s*.842,z,-s*90,0)
           fit('work','chair',cx-s*1.713,z,s*90,0)
         }
       }
     }
     if(quiet)fit('reading','arm',side*(W-1.42),1.25,-side*123,2)
     if(w>=10.3)fit('drawers','cabinet',0,-D+.524,0,3)
     else add('palm',0,-D+.556)
     return true
   }
   const step=quiet?2.52:teams?2.21:1.97
   const n=q.key==='3-0'?5:Math.max(1,Math.floor((w-.98)/step))
   const bank=(x,z,a,j)=>{
     fit(['draft','screened','focus'][(seed+j)%3],'desk',x,z,a,seed%4)
     fit('work','chair',x,z+(a?-.88:.88),180-a,(seed+j)%2?0:3)
   }
   for(let j=0;j<n;j++){
     const x=(j-(n-1)/2)*(q.key==='3-0'?2:step)
     bank(x,-D+1.04,0,j)
     if(!quiet&&d>=6&&Math.abs(x)>1.94&&(!teams||x*side>0)&&!(seed%3===0&&x*side<0&&q.key!=='3-0'))bank(x,D-1.6,180,j+2)
   }
   if(quiet||teams||d===5){
     fit('drawers','cabinet',-side*(W-1.23),D-.47,180,seed%4)
     if(quiet)fit('reading','arm',side*(W-1.26),D-1.03,side*229,2)
     else if(teams||d===5)add('palm',side*(W-.53),D-.54)
   }else{
     add('palm',-W+.49,D-.53)
     add('printer',W-.52,D-.53)
   }
 }else if(t==='meeting'&&q.key!=='3-1'){
   if(w<5.4||name.startsWith('Meeting')&&seed%3===0){
     // Huddles have a clear cross aisle at the entry.
     fit('bistro','round',0,-.08)
     if(w>=4.5&&seed%2===1)add('bench',-side*(W-.534),.21,-90*side,seed%5)
     for(const s of [-1,1])for(const v of [-1,1])
       fit('work','chair',s*.91,v*.48-.08,-s*90-s*v*15,seed%4)
   }else{
     const board=name==='Boardroom'
     for(const x of board?[-1.408,1.408]:[0]){
       fit('session','table',x,0,0,board?3:seed%3)
       for(let j=-1;j<=1;j++)for(const s of [-1,1])
         fit('work','chair',x+j*.89,s*1.03,s>0?180:0,board?3:seed%4)
     }
     if(board)for(const s of [-1,1])fit('work','chair',s*3.23,0,-s*90,3)
   }
   fit('brief','display',0,-D+.461)
   add('tree',-side*(W-.553),-D+.543)
   if(w>6)fit('drawers','cabinet',side*(W-1.23),-D+.457,0,seed%4)
 }else if(t==='lounge'){
   const reading=/Library|Reading|Study/.test(name)
   const x=(reading?-1.27:.66)*side
   fit('tailored','sofa',x,-D+.826,0,[0,2,5][seed%3])
   add('coffee',x,-D+2.01,0,3)
   fit('reading','arm',x+side*1.72,.21,-side*63,seed%5)
   if(!reading)fit('reading','arm',x-side*1.72,.42,side*58,side===1?2:4)
   if(reading||!q.open)add('shelf',side*(W-.58),-D+1.4,-90*side,3)
   if(reading)fit('reading','arm',side*(W-1.53),D-1.24,-side*132,2)
   else if(w>9)add('bench',-side*(W-1.46),D-.625,180,2)
   add('palm',-side*(W-.572),-D+.62)
   if(q.open)add('tree',side*(W-.593),D-.585)
 }else if(t==='cafe'){
   fit('machine','coffeeBar',-.925,-D+.614)
   fit('pantry','coffeeBar',.925,-D+.614)
   for(const s of [-1,1]){
     const x=s*(W-1.76),z=.08+side*s*.44
     fit('bistro','round',x,z)
     for(const v of [-1,1])fit('bistro','chair',x,z+v*.85,v>0?180:0,v>0?1:3)
     if(s===side)fit('bistro','chair',x+.852*s,z,-s*90,3)
     add('palm',s*(W-.52),-D+.56)
   }
 }else if(t==='service'){
   const n=Math.floor((w-.36)/1.62)
   for(let j=0;j<n;j++)fit(/Lockers|Coat/.test(name)||j%3===seed%3?'lockers':'stores','shelf',(j-(n-1)/2)*1.62,-D+.482,0,(seed+j)%3)
   fit('drawers','cabinet',side*(W-1.18),.37,180,3)
   if(w>=8)add('printer',-side*(W-.61),-.27)
 }else if(t==='bike'){
   const n=Math.floor((w-.78)/1.24)
   for(let j=0;j<n;j++)fit('rack','bike',(j-(n-1)/2)*1.24,-D+1.28,90,(seed+j)%6)
   fit('drawers','cabinet',W-1.3,D-.463,180,3)
 }else return false
 return true
}
