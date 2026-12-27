import * as T from 'three'
import {linen,powder,steel} from './finishLibrary'
const graphite=powder('#272b2c'),alloy=steel('#8d9190'),white=powder('#c4c0af')

// Section lofts for the folded shoulder and the raked glasshouse.
export function coachwork(glass){
 const positions=[],indices=[],uv=[]
 const profile=glass?[[-1.71,.714,.841],[-1.45,.768,1.142],[-1.034,.747,1.41],[-.81,.735,1.46],[.173,.721,1.457],[.381,.742,1.41],[1.14,.819,.908],[1.24,.8,.844]]:
   [[-2.095,.719,.764],[-2.028,.867,.864],[-1.817,.925,.934],[-1.515,.937,.941],[-.058,.923,.889],[1.21,.946,.868],[1.77,.921,.772],[2.013,.844,.68],[2.099,.71,.575]]
 const section=[[0,0],[.85,0],[.973,.142],[1,.556],[.968,.839],[.87,.943],[.65,.982],[0,1],[-.65,.982],[-.87,.943],[-.968,.839],[-1,.556],[-.973,.142],[-.85,0]]
 // Round the shoulder through a quadratic corner, retaining the loft
 // controls and the wheelbase. Keep the floor and sill horizontal.
 const ring=[]
 for(let i=0;i<section.length;i++){
   const prev=section[(i+section.length-1)%section.length],cur=section[i],next=section[(i+1)%section.length]
   for(const t of [.2,.7])ring.push(cur.map((a,j)=>a+.5*((1-t)**2*(prev[j]-a)+t*t*(next[j]-a))))
 }
 const n=ring.length
 for(const [j,[z,w,h]] of profile.entries()){
   const base=glass?.788:.203
   for(const [i,[x,y]] of ring.entries()){
     positions.push(x*w,base+(h-base)*y,z)
     uv.push(i/n,j/(profile.length-1))
     const k=j*n+i,l=j*n+(i+1)%n
     if(j)indices.push(k-n,l-n,l,l,k,k-n)
   }
 }
 const end=(profile.length-1)*n
 for(let j=1;j<n-1;j++)indices.push(0,j+1,j,end,end+j,end+j+1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
export function vehicle(make,dye){
 const c=make('c'),r=make('r'),b=make('b'),paint=powder(dye)
 make('X')(paint,0,0,0,1,1,1)
 make('Y')(powder('#668389'),0,0,0,1,1,1)
 // Dashboard, binnacle, steering wheel, seats and rear bench behind
 // the transparent, raked cabin. Stay inside the original footprint.
 r(graphite,0,.931,.623,1.331,.122,.346)
 r(graphite,-.373,1.019,.564,.394,.096,.159)
 make('t')(graphite,-.375,1.046,.373,.31,.31,.454,0,-.294)
 r(graphite,-.375,1.046,.374,.198,.103,.106)
 r(linen('#494741'),0,1.032,-1.02,1.282,.35,.174,0,-.18)
 b(graphite,0,1.348,.312,.049,.122,.036)
 r(graphite,0,1.293,.324,.213,.059,.046)
 for(const x of [-.365,.365]){
   const cloth=linen('#5c5349')
   r(cloth,x,1.005,-.19,.521,.417,.153,0,-.18)
   r(cloth,x,1.261,-.218,.265,.166,.146,0,-.135)
   r(cloth,x,1.247,-1.024,.244,.134,.138)
   b(alloy,x,1.194,-.213,.097,.083,.023)
 }
 r(paint,0,1.423,-.32,1.297,.084,1.149)
 for(const s of [-1,1]){
   b(graphite,.756*s,1.122,-.416,.05,.556,.071)
   b(alloy,.805*s,.91,-.129,.016,.018,2.733)
   b(graphite,.812*s,.966,.626,.168,.034,.048,0,0,s*.23)
   make('s')(paint,.905*s,.996,.619,.187,.103,.147,.14*s)
   make('s')(alloy,.904*s,.994,.578,.161,.078,.075,.14*s)
   b(graphite,.753*s,1.125,.696,.04,.884,.047,0,-.982)
   b(graphite,.753*s,1.162,-1.228,.043,.659,.058,0,.841)
   for(const z of [-.742,.306])r(alloy,.879*s,.789,z,.037,.021,.167)
   b(graphite,.926*s,.54,-.27,.011,.429,.012)
   b(graphite,.929*s,.251,0,.036,.092,2.1)
   for(const z of [-1.34,1.32]){
     c(graphite,.888*s,.334,z,.666,.203,.666,0,0,Math.PI/2)
     c(alloy,.99*s,.334,z,.48,.015,.48,0,0,Math.PI/2)
     c(graphite,.994*s,.334,z,.443,.01,.443,0,0,Math.PI/2)
     for(let j=0;j<5;j++)b(alloy,.998*s,.334,z,.004,.462,.035,0,Math.PI*j/5)
     c(graphite,.997*s,.334,z,.11,.006,.11,0,0,Math.PI/2)
   }
   r(alloy,.58*s,.573,2.04,.403,.083,.073,.29*s)
   r(powder('#a0352c'),.618*s,.704,-2.066,.384,.105,.061,-.19*s)
 }
 r(graphite,0,.331,2.063,1.34,.138,.057)
 r(white,0,.48,-2.093,.439,.101,.015)
}
