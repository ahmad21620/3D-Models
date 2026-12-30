// Fixed in room coordinates. Keep the centreline at doors clear, and
// attach new pieces after existing ones so old IDs and supports survive.
export function arrange(q,items){
 const W=q.w*.5,D=q.d*.5,seed=q.i*13+Number(q.key.split('-')[1]),side=seed%2?1:-1
 function add(t,x,z,a=0,color=0){
   items.push({t,x,z,a,color,id:q.key+'f'+items.length})
 }
 if(q.type==='lounge'){
   const sofa=items.find(o=>o.t==='sofa')
   const read=/Library|Reading/.test(q.name)
   if(sofa){
     add('lampstand',sofa.x+side*1.49,sofa.z-.07)
     add('occasional',sofa.x-side*1.50,sofa.z+.06)
     add(read?'folios':'phonograph',side*(W-.54),read?.36:q.open?.22:.74,-90*side)
     if(!read&&W>=4.5)add('pouf',-side*(W-1.42),.63,0,1)
     if(q.open)add('pouf',side*2.83,1.24,0,5)
   }
 }else if(q.type==='gallery'&&!q.open){
   add('folios',-W+.53,.39,90)
   add('lampstand',-W+.61,1.81)
   if(W>4)add('pouf',-2.67,.89,0,1)
   add('arrangement',W-.606,-.919)
 }else if(q.key==='1-5'){
   add('lampstand',-4.141,2.18)
   add('folios',-2.42,-2.49)
   add('arrangement',2.72,-.72)
 }else if(q.key==='1-13'){
   add('lampstand',-2.51,2.77)
   add('occasional',-5.56,2.047)
   add('arrangement',2.41,.84)
 }else if(q.type==='foyer'&&q.i>1){
   add('folios',-W+1.42,-2.42)
   add('occasional',W-1.14,-1.23)
   add('lampstand',W-.71,-2.46)
   add('pouf',W-2,-1.91,0,1)
 }else if(q.key==='2-10'){
   add('lampstand',-3.13,1.66)
   add('pouf',3.76,1.27,0,1)
 }else if(q.type==='meeting'&&W>=3.65){
   add('arrangement',W-.645,.83)
   if(!items.some(o=>o.t==='bench'))add('folios',-W+.535,.26,90)
 }else if(q.type==='cafe'&&q.open&&W>=5){
   add('folios',-2.946,-D+.57)
   add('arrangement',2.172,-D+.62)
 }
}
