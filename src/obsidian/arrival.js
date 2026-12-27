import * as T from 'three'
import {veneer,steel,powder,concrete} from './finishLibrary'

// The waiting area sits under two acoustic rafts, clear of the main
// east-west aisle. Coordinates here are local to the lift hall.
export function liftCeiling(k){
 const b=k.box,shadow=powder('#272b2c'),oak=veneer('#b77848')
 b(concrete('#ded7c9'),0,3.246,0,18,.024,8)
 for(const x of [-4.6,4.6]){
   const z=.9
   b(shadow,x,3.196,z,6.42,.029,4.32)
   // Eggcrate panels. Put light channels on the joints, outside the return.
   for(let j=-20;j<=20;j++)b(powder('#97a6ab'),x+j*.16,3.148,z,.009,.067,4.32)
   for(let j=-13;j<=13;j++)b(powder('#b0bdbe'),x,3.149,z+j*.16,6.412,.066,.009)
   for(const s of [-1,1]){
     b(oak,x+s*3.245,3.133,z,.068,.168,4.46)
     b(oak,x,3.133,z+s*2.196,6.42,.168,.072)
     b(steel('#ac997a'),x,3.062,z+s*2.154,6.416,.019,.016)
     b(shadow,x+s*3.189,3.087,z,.056,.069,4.304)
     b('!#ffeac9',x+s*3.189,3.049,z,.018,.009,4.24)
     for(const u of [-2.32,-.72,.72,2.32]){
       b(shadow,x+u,3.095,z+s*.96,.082,.114,1.51)
       b('!#fff6dc',x+u,3.033,z+s*.96,.043,.012,1.456)
     }
   }
 }
 // Narrow independent spine for air return, service panels and wayfinding light.
 for(let j=-3;j<=3;j++){
   const x=j*2.38
   b('#e5dfd1',x,3.212,-2.61,2.368,.034,1.78)
   b(shadow,x,3.178,-2.23,1.86,.034,.21)
   for(let n=-3;n<=3;n++)b(powder('#9c978f'),x,3.154,-2.23+n*.027,1.82,.024,.011)
   b(shadow,x-.57,3.183,-3,.72,.034,.672)
   b('#d5cebf',x-.57,3.16,-3,.702,.018,.65)
   for(const s of [-1,1])k.cyl(steel('#998878'),x-.57+s*.258,3.145,-3.23,.025,.014,.025)
   b(shadow,x+.49,3.17,-3,1.08,.056,.112)
   b('!#fff2d6',x+.49,3.138,-3,1.035,.015,.057)
 }
}

function wayfinding(g,k,x,z,turn,legend,sub){
 const plate=new T.Group()
 plate.rotation.y=turn
 plate.position.set(x,2.645,z)
 g.add(plate)
 const w=2.78,h=.447
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=248
 const c=canvas.getContext('2d')
 c.fillStyle='#232b2e';c.fillRect(0,0,1536,248)
 c.fillStyle='#dda66d';c.font='500 128px Georgia'
 c.fillText('G',46,164)
 c.fillRect(193,40,4,166)
 c.font='600 44px Arial';c.fillText(sub,248,81)
 c.fillStyle='#fff9e8';c.font='500 91px Arial';c.fillText(legend,245,185,1240)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
 face.position.z=.044
 plate.add(face)
 k.box(powder('#292e2d'),x,2.645,z,w+.024,h+.028,.08,turn)
 for(const side of [-1,1]){
   k.cyl(steel('#907e67'),x+side*Math.cos(turn)*1.03,3.052,z-side*Math.sin(turn)*1.03,.026,.354,.026)
   k.box(steel('#bfa277'),x,2.645+side*.229,z,w+.027,.014,.092,turn)
 }
}
export function arrival(g,k){
 // At the entry look west, then right for the lift banks. The left dogleg
 // beyond stair A takes visitors around the solid core to Reception.
 wayfinding(g,k,35.63,20.04,Math.PI/2,'Lift hall    /    Reception     ↗','O B S I D I A N     •     A R R I V A L')
 wayfinding(g,k,13.85,15.74,Math.PI/2,'Reception     ↖','S T A I R   A     /     V I S I T O R S')
 wayfinding(g,k,33.56,14.58,-Math.PI/2,'Lifts    /    Exit     ↗','S T A I R   B     /     V I L L A G E')
}
