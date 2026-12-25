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
 const seam=linen('#a99d87'),cloth=linen(dye),wood=veneer('#65432c'),b=make('b'),pad=make('A')
 for(const s of [-1,1]){
   for(const v of [-1,1])make('c')(wood,s*.88,.084,.331*v,.059,.168,.059)
   pad(cloth,s*.998,.437,-.006,.151,.48,.834)
   const x=s*.452
   pad(cloth,x,.408,.081,.896,.183,.687,0,.032)
   pad(cloth,x,.662,-.19,.895,.216,.507,0,1.365)
   b(seam,x,.419,.424,.84,.005,.006)
   b(seam,x,.903,-.226,.835,.005,.006)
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
 pot(clay,0,.005,0,d*.96,.059,d*.96)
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
   if(cane)cy(bark('#64523b'),u,H+.046+h/2,v,.029,h,.029)
   const n=cane?18:sword?19:31
   for(let i=0;i<n;i++){
     const a=dir+i*2.39996,t=i/n,tilt=(cane?.37+1.47*t:sword?.055+.46*t:.18+.96*t)
     const length=g*(cane?.451:sword?.82:.644)*(1-.36*t+.065*Math.sin(i*3.1+phase))
     const y=H*.935+.074+h*(1-t*.415),radius=(cane?0:.036)+Math.sin(tilt)*length*.5
     const width=(cane?.15:sword?.061:.154)*g*(.823+.27*Math.cos(i*.58))
     blade(colors[(i+j)%4],u+radius*Math.sin(a),y+length*Math.cos(tilt)*.5,v+radius*Math.cos(a),width,length,.048,a,tilt,.087*Math.sin(i))
   }
 }
}
