import {leaf} from './finishLibrary'
import {ink,gold,tones} from './objects'

// A suspended planting frame leaves the floor and the editable seating free.
export function gardenFrame(k,q){
 const {box:b,cyl}=k
 for(const sign of [-1,1]){
   const x=sign*q.w*.265+(sign>0?-.44:.123)
   for(const z of [-1.76,1.76]){
     for(const s of [-1,1]){
       cyl(gold,x+s*2.39,2.88,z,.015,.52,.015)
       cyl(ink,x+s*2.39,3.027,z,.08,.049,.08)
     }
     b('#5c3b28',x,2.65,z,5.25,.148,.35)
     b(gold,x,2.573,z,5.28,.018,.355)
     b('!#ffe4b2',x,2.558,z,5.17,.013,.043)
     for(let i=0;i<34;i++){
       if((i*3+Math.round(x+z))%7===1||x>0&&z>0&&i>19)continue
         const u=x+(i-16.5)*.148
       const side=i%2?1:-1
       // Trail deeper over the planting beds. Even the longest shoots
       // finish above the headroom of the aisle.
       const length=.177+.394*(.5+.5*Math.sin(i*1.41+z))
       b('#456238',u,2.7-length*.5,z+side*.189,.007,length,.007)
       for(let j=0;j<7;j++){
         const a=i*1.618+j*2.4
         const tilt=1.81+.57*Math.sin(a)
         const span=.203+.082*Math.cos(i*1.3+j)
         const r=.5*span*Math.sin(tilt)
         const X=u+Math.sin(a)*r
         k.put('l',leaf(['#517535','#809e40','#315b2d','#759051'][(j+i)%4]),
           X,2.7-length*j/6+.5*span*Math.cos(tilt),z+side*.189+r*Math.cos(a),.143,span,.06,a,tilt)
       }
     }
   }
   for(const s of [-1,1])b('#bb8956',x+s*2.54,2.673,0,.1,.107,3.5)
 }
}

// Faceted brass mobile over the centre of the lift hall. All pieces are
// suspended above head height with clearance for the centre pendant.
export function mobile(k,q){
 const {box:b,cyl}=k
 const r=Math.min(q.w*.34,4.6)
 for(let i=0;i<43;i++){
   const a=i*Math.PI*2/43
   const x=Math.cos(a)*r,z=Math.sin(a)*1.48
   const h=2.53+.17*Math.cos(3*a)+.09*Math.sin(5*a)
   cyl(ink,x,(h+3.16)/2,z,.008,3.16-h,.008)
   b(gold,x,h,z,.112,.265,.022,-a,.12,.43)
   b(i%3?'#ba9975':'!#ffdfa9',x,h-.055,z,.09,.264,.019,-a,-.25,-.53)
 }
}

export function corridorPanels(k,q){
 const W=q.w/2,D=q.d/2
 const {box:b}=k
 const width=W-1.6
 if(width<.52)return
 for(const side of [-1,1]){
   const x=side*(W-width*.5-.064)
   const z=D+.072
   b('#5c3b28',x,1.62,z,width,3.2,.032)
   const n=Math.ceil(width/.82)
   for(let j=0;j<n;j++){
     const X=x+(j-(n-1)*.5)*width/n
     b(q.i===2?'#b3aa99':'#bdad94',X,1.66,z+.027,width/n-.013,2.89,.034)
     b('#614631',X,.126,z+.04,width/n,.198,.061)
     b(gold,X,.23,z+.069,width/n,.012,.013)
   }
   b('#292a2a',x,3.117,z+.076,width,.088,.153)
   b('!#ffe1ae',x,3.069,z+.111,width,.01,.062)
   if(width>1.3){
     const accent=tones[(q.i+Number(q.key.split('-')[1]))%6]
     const count=Math.floor(width/.09)
     for(let i=0;i<count;i++){
       const t=i/count,angle=t*6.28+side*q.i
       b(i%5?accent:gold,x+(t-.5)*width*.86,1.647+.16*Math.sin(angle),z+.066,.069,.48+.41*Math.cos(angle*2.5),.028)
     }
   }
 }
}
