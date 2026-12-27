import * as T from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {linen,powder,veneer,leaf,bark,soil} from './finishLibrary'

// The centre of each padded panel yields independently of the seam.
export function cushion(){
 const g=mergeVertices(new RoundedBoxGeometry(1,1,1,2,.225))
 const p=g.attributes.position
 for(let j=0;j<p.count;j++){
   const x=p.getX(j),z=p.getZ(j),y=p.getY(j)
   p.setY(j,y-.142*Math.max(0,2*y)*(1-4*x*x)*(1-4*z*z))
 }
 g.computeVertexNormals()
 return g
}
export function upholstered(make,dye){
 const seam=linen('#8e816b'),cloth=linen(dye),wood=veneer('#65432c'),b=make('b'),pad=make('A')
 for(const s of [-1,1]){
   for(const v of [-1,1])make('c')(wood,s*.88,.084,.331*v,.059,.168,.059)
   pad(cloth,s*.998,.437,-.006,.151,.48,.834)
   const x=s*.452
   pad(cloth,x,.408,.081,.896,.183,.687,0,.032)
   pad(cloth,x,.662,-.19,.895,.216,.507,0,1.365)
   // Inset welting stops at the corner radii. Two return pleats
   // turn down the front of the arm instead of floating over the curve.
   b(seam,x,.405,.424,.49,.004,.006)
   b(seam,x,.91,-.24,.49,.006,.005)
   for(const v of [-1,1]){
     b(seam,.998*s+v*.035,.437,.41,.004,.259,.004)
     b(wood,s*.88,.084,.331*v,.065,.016,.065)
   }
   b(wood,s*.88,.177,0,.074,.054,.841)
   pad(linen(s===-1?'#bd835c':'#bcb399'),s*.713,.636,.063,.364,.152,.372,s*.21,1.14,s*.29)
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

// Floor-standing shade plants. The stem and lamina share a node. Their
// matrices never use the outdoor gust uniform, even under the open canopy.
export function conservatory({role,growth:g=1,color},make){
 const cy=make('c'),pot=make('I'),blade=make('l')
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
 const colors=(cane?['#263f28','#456439','#698044','#476334']:sword?['#657c3a','#85974e','#365738','#566830']:['#234633','#36643e','#57734a','#355d34']).map(leaf)
 for(let j=0;j<(cane?4:1);j++){
   const dir=phase+j*2.4,r=cane?.088:0,u=r*Math.sin(dir),v=r*Math.cos(dir)
   const h=cane?g*(1.363-.248*j):0
   const soilY=H*.935+.074
   if(cane){
     cy(bark('#64523b'),u,soilY+h/2,v,.029,h,.029)
     // Successive scars from the dropped lower sheaths.
     for(let k=1;k<5;k++)cy(bark('#877257'),u,soilY+h*.11*k,v,.031,.009,.031)
   }
   const n=cane?18:sword?19:31
   for(let i=0;i<n;i++){
     const t=i/n,fan=Math.sin(i*1.72+phase)
     const a=dir+i*2.39996+.19*fan,c=Math.cos(a),s=Math.sin(a)
     const tilt=(cane?.33+1.53*t:sword?.055+.41*t:.22+.96*t)+.079*fan
     const roll=(sword?.052:.22)*Math.cos(2.26*i+dir)
     const length=g*(cane?.451:sword?.82:.644)*(1-.36*t+.065*Math.sin(i*3.1+phase))
     const y=soilY+h*(1-t*.415)
     const width=(cane?.137:sword?.064:.153)*g*(.873+.25*Math.cos(i*.58))
     // Anchor the heel after both rotations. The exposed petiole and
     // rolled tip can then tilt independently without separating.
     const radial=(cane?0:.029)*g
     const span=Math.min(length,(cane?.233:.247)/Math.max(.15,Math.hypot(Math.sin(tilt),Math.sin(roll))))
     const petiole=sword?0:cane?span*.091:span*.19
     const dx=s*Math.sin(tilt)*Math.cos(roll)-c*Math.sin(roll)
     const dz=c*Math.sin(tilt)*Math.cos(roll)+s*Math.sin(roll)
     const dy=Math.cos(tilt)*Math.cos(roll)
     const X=u+s*radial,Z=v+c*radial
     if(petiole)cy(colors[(j+2)%4],X+dx*petiole*.5,y+dy*petiole*.5,Z+dz*petiole*.5,.006,petiole+.006,.006,a,tilt,roll)
     const mid=(span+petiole)*.5
     blade(colors[(i+j+(i%7===0?1:0))%4],X+dx*mid,y+dy*mid,Z+dz*mid,width,span-petiole,
       (sword?.021:.049)*(1+.37*fan),a,tilt,roll)
   }
 }
}
