import * as T from 'three'
import {ramp as r,rampHeight} from './access'
import {concrete,steel,powder} from './finishLibrary'
import {plaque,texture} from './finish'
import {kit} from './model'
import {plans,world} from './plans'

const metal=powder('#323a3b'),zinc=steel('#8c9596'),yellow=powder('#ebb85b')
const cast=concrete('#928e83'),lit='!#eff9ff',green='!#8cffe1'
export function rampOpening(){
 const {lintel:a,head:b,z,half:d}=r
 return new T.Path([new T.Vector2(a,-z+d),new T.Vector2(b,-z+d),new T.Vector2(b,-z-d),new T.Vector2(a,-z-d)])
}
export function approach(parent){
 // Same piece serves the exterior and basement passes. Y is measured
 // from the parking floor until the final translation to street grade.
 const g=new T.Group(),k=kit(g,true),b=k.box
 g.name='Garage entrance'
 parent.userData.approach=g
 parent.add(g)
 const {foot,head,z,half,drop,wall,lintel}=r
 const run=head-foot,x=(head+foot)*.5,a=Math.atan2(drop,run),length=Math.hypot(run,drop)
 const slope=(c,y,v,h,d)=>b(c,x-y*Math.tan(a),drop*.5+y,z+v,length,h,d,0,0,a)
 slope(concrete('#88857f'),-.087,0,.17,2*half)
 for(const s of [-1,1]){
   const edge=z+s*(half+wall*.5)
   b(cast,x,1.89,edge,run,3.78,wall)
   b(metal,x,3.817,edge,run,.074,wall+.045)
   b(zinc,x,4.52,edge,run,.066,.059)
   for(let j=0;j<=15;j++)b(metal,foot+run*j/15,4.18,edge,.044,.674,.044)
   for(let j=1;j<=4;j++)b(zinc,x,3.86+j*.123,edge,run,.013,.013)
   slope(yellow,.103,s*(half-.048),.196,.094)
   slope(metal,.72,s*(half-.02),.126,.04)
   slope('!#ffdd9b',.728,s*(half-.044),.037,.014)
   for(let j=0;j<12;j++){
     const u=foot+.74+j*1.76
     b(zinc,u,1.97,edge-s*.096,.014,3.79,.018)
     b(metal,u,rampHeight(u)+.977,edge-s*.12,.182,.264,.05)
     b(lit,u,rampHeight(u)+.996,edge-s*.152,.11,.054,.022)
   }
   for(const u of [head,lintel]){
     b(metal,u,4.855,edge,.18,2.38,.2)
     b(yellow,u,4.03,edge,.186,.33,.204)
   }
 }
 slope('#e8dbc1',.007,half-.846,.012,.078)
 for(let j=0;j<29;j++){
   const u=foot+.35+j*.728
   b('#615e56',u,rampHeight(u)+.004,z-.41,.036,.009,2*half-1.11,0,0,a)
 }
 for(const s of [-1,1]){
   if(s===1)b(metal,head,5.975,z,.286,.717,2*half+.45)
   plaque(g,s===1?'P    OBSIDIAN   /   GARAGE':'EXIT    /    EAST AVENUE',head+s*.149,5.985,z,2*half-.78,s*Math.PI/2)
   b(green,head+s*.149,5.98,z+s*(half-.19),.019,.307,.28)
   if(s===1)b(metal,lintel,3.068,z,.34,.384,2*half)
   plaque(g,s===1?'P    PARKING':'EXIT   ↑',lintel+s*.18,3.062,z,1.45,s*Math.PI/2)
 }
 b(cast,head-.11,1.752,z,.2,3.5,2*half)
 b(metal,foot,2.77,z,.123,.45,2.81)
 plaque(g,'←    Parking    /    Lobby',foot+.068,2.77,z,1.74,Math.PI/2)
 b(lit,head,5.599,z,.083,.031,2*half-.19)
 for(const u of [45,46.6])b(lit,u,3.213,z,.115,.074,2*half-.32)
 b(concrete('#aca297'),(foot+lintel)*.5,3.416,z,lintel-foot,.282,2*half)
 for(let j=0;j<9;j++)b(metal,head-.7+j*.069,drop-.004-(.7-j*.069)*Math.tan(a),z,.024,.021,2*half-.32,0,0,a)
 k.finish()
 texture(g)
}
export function parking(g,k){
 const {box:b,cyl}=k
 // Suspended cable trays, mains, paired strip lights and painted routes.
 for(const [x0,x1,z] of [[6.2,36.5,7.05],[6.3,40.5,18.86],[12.9,27.6,28.25],[42.4,56.2,11.67]]){
   const w=x1-x0,x=x0+w*.5
   for(const s of [-1,1]){
     cyl(s===1?powder('#9c4832'):zinc,x,2.979,z+s*.24,.106,w,.106,0,0,Math.PI/2)
     for(let j=x0+.25;j<x1;j+=2.6)cyl(metal,j,2.979,z+s*.24,.139,.058,.139,0,0,Math.PI/2)
   }
   b(metal,x,3.151,z,w,.049,.245)
   for(const side of [-1,1])b(zinc,x,3.186,z+side*.122,w,.084,.013)
   const n=Math.floor(w/3.15)
   for(let j=0;j<n;j++){
     const u=x0+(j+.5)*w/n
     for(const s of [-1,1])b(zinc,u+s*.69,3.016,z,.022,.467,.022)
     b(metal,u,2.817,z,1.61,.083,.224)
     for(const s of [-1,1])b(lit,u,2.76,z+s*.053,1.48,.034,.057)
   }
   b('#f0b050',x,.006,z-.415,w,.012,.076)
   for(let u=x0+.46;u<x1;u+=.93)b('#e7dcbf',u,.005,z+.405,.54,.01,.067)
 }
 for(const [x,z,a,label] of [[14.8,19.5,0,'P    01–06    →'],[29.2,18.55,Math.PI,'EXIT    →   RAMP'],[37,19.5,0,'←    LOBBY'],[43,11.8,Math.PI,'RAMP    ←']]){
   b(metal,x,2.444,z,2.64,.602,.12)
   for(const s of [-1,1])b(zinc,x+s*1.06,2.988,z,.026,.55,.026)
   for(const s of [0,Math.PI])plaque(g,s===0?label:'P    /    OBSIDIAN',x,2.446,z+.067*Math.cos(a+s),2.29,a+s)
 }
 for(const q of plans[0].filter(q=>q.type==='garage')){
   const n=Math.floor(q.w/2.8)
   for(let j=0;j<n;j++){
     const u=-q.w/2+1.4+j*2.8
     const [x,z]=world(q,u,-q.d/2+.065)
     const put=(t,X,y,Z,w,h,d)=>b(t,x+Math.cos(q.a)*X+Math.sin(q.a)*Z,y,z-Math.sin(q.a)*X+Math.cos(q.a)*Z,w,h,d,q.a)
     put(j%4===1?powder('#266563'):powder('#595c59'),0,1.757,.012,2.72,1.043,.056)
     put(yellow,0,1.201,.012,2.72,.079,.065)
     // Floor paint returns at the ends of the existing 2.8 m dividers.
     const finish=j%4===1?powder('#449484'):powder('#e9e1c7')
     for(const side of [-1,1])put(finish,side*1.14,.0395,q.d-.298,.41,.003,.075)
     put(metal,0,2.374,.116,.391,.093,.132)
     put(j%4===1?green:lit,0,2.37,.187,.295,.042,.014)
     const code=q.name[0]+' '+String(j+1).padStart(2,'0')
     plaque(g,code,x+Math.sin(q.a)*.046,1.89,z+Math.cos(q.a)*.046,1.63,q.a)
     if(j%4===1){
       put(metal,.77,1.035,.093,.44,.74,.148)
       put(green,.77,1.242,.176,.273,.075,.025)
       for(let v=0;v<2;v++)k.put('t',metal,x+Math.cos(q.a)*.77+Math.sin(q.a)*(.21+v*.035),.729,z-Math.sin(q.a)*.77+Math.cos(q.a)*(.21+v*.035),.51,.64,.27,q.a)
     }
   }
 }
}
