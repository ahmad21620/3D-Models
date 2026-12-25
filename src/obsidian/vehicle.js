import * as T from 'three'
import {powder,steel} from './finishLibrary'
const graphite=powder('#272b2c'),alloy=steel('#8d9190'),white=powder('#c4c0af')

// Section lofts for the folded shoulder and the raked glasshouse.
export function coachwork(glass){
 const positions=[],indices=[],uv=[]
 const profile=glass?[[-1.71,.714,.841],[-1.45,.768,1.142],[-1.034,.747,1.41],[-.81,.735,1.46],[.173,.721,1.457],[.381,.742,1.41],[1.14,.819,.908],[1.24,.8,.844]]:
   [[-2.095,.719,.764],[-2.028,.867,.864],[-1.817,.925,.934],[-1.515,.937,.941],[-.058,.923,.889],[1.21,.946,.868],[1.77,.921,.772],[2.013,.844,.68],[2.099,.71,.575]]
 const section=[[0,0],[.85,0],[.973,.142],[1,.556],[.968,.839],[.87,.943],[.65,.982],[0,1],[-.65,.982],[-.87,.943],[-.968,.839],[-1,.556],[-.973,.142],[-.85,0]]
 const n=section.length
 for(const [j,[z,w,h]] of profile.entries()){
   const base=glass?.788:.203
   for(const [i,[x,y]] of section.entries()){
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
 make('Y')(powder('#26353d'),0,0,0,1,1,1)
 r(paint,0,1.423,-.32,1.297,.084,1.149)
 for(const s of [-1,1]){
   b(graphite,.756*s,1.122,-.416,.05,.556,.071)
   b(alloy,.805*s,.91,-.129,.016,.018,2.733)
   r(paint,.89*s,.992,.622,.197,.095,.133)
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
