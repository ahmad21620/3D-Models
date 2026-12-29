import * as T from 'three'
import {leafBlade,splitLeaf} from './leafBlade'
import {linen,powder,veneer,leaf,bark,soil} from './finishLibrary'

export {cushion} from './seating'
export function upholstered(make,dye){
 const seam=linen('#8e816b'),cloth=linen(dye),wood=veneer('#65432c'),b=make('b'),pad=make('A')
 for(const s of [-1,1]){
   for(const v of [-1,1])make('c')(wood,s*.88,.084,.331*v,.059,.168,.059)
   make('r')(cloth,s*.998,.437,-.006,.151,.48,.834)
   const x=s*.452
   pad(cloth,x,.408,.081,.896,.183,.687,0,.032)
   pad(cloth,x,.662,-.19,.895,.216,.507,0,1.365)
   // The cushion mesh forms its own welt. Two return pleats
   // turn down the front of the arm instead of floating over the curve.
   for(const v of [-1,1]){
     b(seam,.998*s+v*.035,.437,.41,.004,.259,.004)
     b(wood,s*.88,.084,.331*v,.065,.016,.065)
   }
   b(wood,s*.88,.177,0,.074,.054,.841)
   make('Z')(linen(s===-1?'#bd835c':'#bcb399'),s*.693,.636,.038,.39,.177,.379,s*.21,1.14,s*.29)
 }
 b(wood,0,.171,0,2.034,.073,.81)
 b(cloth,0,.253,0,2.129,.151,.86)
 b(cloth,0,.544,-.371,2.071,.512,.127)
}

// Lathed return lip, taper and inner pot well, dimensioned from top diameter.
export function planter(){
 const section=[[0,0],[.32,0],[.343,.012],[.356,.058],[.421,.36],[.481,.945],[.499,.963],[.5,.987],[.487,1],[.442,1],[.434,.99],[.427,.873],[0,.873]]
 return new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),36)
}

// Fit the rolled lamina, including the last curled tip, inside the
// editable footprint. Scale about the node rather than its centre so
// the blade and stem stay joined. Evaluate only when building a plant.
let profiles
function fitLeaf(broad,radius,x,z,width,depth,span,petiole,a,tilt,roll){
 profiles??=[leafBlade(),splitLeaf()].map(g=>g.attributes.position.array)
 const p=profiles[+broad],ring=radius*radius-x*x-z*z
 const c=Math.cos(a),s=Math.sin(a),ct=Math.cos(tilt),st=Math.sin(tilt)
 const cr=Math.cos(roll),sr=Math.sin(roll)
 let scale=1
 for(let i=0;i<p.length;i+=3){
   const u=p[i]*width,v=petiole+(p[i+1]+.5)*(span-petiole)
   const across=u*cr-v*sr,out=(u*sr+v*cr)*st+p[i+2]*depth*ct
   const dx=c*across+s*out,dz=c*out-s*across
   const d=dx*dx+dz*dz,b=x*dx+z*dz
   if(scale*(scale*d+2*b)>ring)scale=(Math.sqrt(b*b+d*ring)-b)/d
 }
 return scale
}

// Floor-standing shade plants. The stem and lamina share a node. Their
// matrices never use the outdoor gust uniform, even under the open canopy.
export function conservatory({role,growth:g=1,color},make){
 const cy=make('c'),pot=make('I')
 const cane=role==='cane',sword=role==='sword',phase=color*1.791
 const d=(cane?.556:sword?.39:.456)*g,H=(cane?.555:sword?.445:.302)*g
 const slip=powder(['#a55738','#b09577','#646e62','#9d8e77','#bfb49f','#556765'][color])
 const clay=powder('#544138')
 pot(clay,0,0,0,d*.96,.064,d*.96)
 pot(slip,0,.058,0,d,H,d)
 cy(clay,0,H*.935+.058,0,d*.85,.043,d*.85)
 cy(soil('#463424'),0,H*.935+.077,0,d*.791,.012,d*.791)
 for(let j=0;j<7;j++){
   const a=j*2.39+phase
   cy(clay,d*.321*Math.cos(a),.061,d*.321*Math.sin(a),.018,.034,.018)
   make('s')(bark('#725637'),d*.34*Math.sin(a),H*.935+.083,d*.34*Math.cos(a),.052,.019,.027,a)
 }
 const colors=(cane?['#2f5832','#558034','#7d9940','#486b35']:sword?['#657c3a','#85974e','#365738','#566830']:['#305d3e','#467637','#6e923a','#417337']).map(leaf)
 for(let j=0;j<(cane?4:1);j++){
   const dir=phase+j*2.4,r=cane?.071:0,u=r*Math.sin(dir),v=r*Math.cos(dir)
   const h=cane?g*(1.363-.248*j):0
   const soilY=H*.935+.074
   if(cane){
     cy(bark('#64523b'),u,soilY+h/2,v,.029,h,.029)
     // Successive scars from the dropped lower sheaths.
     for(let k=1;k<5;k++)cy(bark('#877257'),u,soilY+h*.11*k,v,.031,.009,.031)
   }
   const n=cane?10:sword?19:17
   for(let i=0;i<n;i++){
     const t=i/n,fan=Math.sin(i*1.72+phase)
     const a=dir+i*2.39996+.19*fan,c=Math.cos(a),s=Math.sin(a)
     const broad=!sword&&(cane?color%2===1||j===0:color%2===0)
     const blade=make(broad?'j':'l')
     const tilt=(cane?.34+1.65*t:sword?.055+.41*t:.25+1.17*t)+.17*fan
     const roll=(sword?.052:.22)*Math.cos(2.26*i+dir)
     const length=g*(cane?.51:sword?.82:.73)*(1-.36*t+.065*Math.sin(i*3.1+phase))
     const y=soilY+h*(1-t*.415)
     const width=(broad?.287:cane?.171:sword?.065:.187)*g*(.937+.23*Math.cos(i*.58))
     // Anchor the heel after both rotations. The exposed petiole and
     // rolled tip can then tilt independently without separating.
     const radial=(cane?0:.029)*g
     const span=Math.min(length,(cane?.341:sword?.227:.327)/Math.max(.15,Math.hypot(Math.sin(tilt),Math.sin(roll))))
     const petiole=sword?0:cane?span*.154:span*.29
     const dx=s*Math.sin(tilt)*Math.cos(roll)-c*Math.sin(roll)
     const dz=c*Math.sin(tilt)*Math.cos(roll)+s*Math.sin(roll)
     const dy=Math.cos(tilt)*Math.cos(roll)
     const X=u+s*radial,Z=v+c*radial
     const curl=(sword?.021:.088*g)*(1+.31*fan)
     const scale=fitLeaf(broad,cane?.349:.309,X,Z,width,curl,span,petiole,a,tilt,roll)
     const stem=petiole*scale,mid=(span+petiole)*.5*scale
     if(stem)cy(colors[(j+2)%4],X+dx*stem*.5,y+dy*stem*.5,Z+dz*stem*.5,.006,stem+.006,.006,a,tilt,roll)
     blade(colors[(i+j+(i%7===0?1:0))%4],X+dx*mid,y+dy*mid,Z+dz*mid,width*scale,
       (span-petiole)*scale,curl*scale,a,tilt,roll)
   }
 }
}
