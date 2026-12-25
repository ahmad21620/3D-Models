import {veneer,steel,pile,powder} from './finishLibrary'
import {texture} from './surfaces'
import * as T from 'three'

// A shared canopy and individually raised metal letters. Local +Z faces the street.
function inscription(){
 const letters=[]
 function polygon(points){
   return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
 }
 function bowl(w,h,r,x=0,y=0){
   const s=new T.Shape()
   s.moveTo(x,y);s.lineTo(x+w-r,y)
   s.bezierCurveTo(x+w+r*.32,y,x+w+r*.32,y+h,x+w-r,y+h)
   s.lineTo(x,y+h);s.closePath()
   return s
 }
 function oval(r,h){
   const s=new T.Shape()
   s.absellipse(.4,.5,r,h,0,Math.PI*2,false)
   return s
 }
 function glyph(c){
   if(c==='O'){
     const s=oval(.409,.511)
     s.holes.push(oval(.28,.399))
     return [s]
   }
   if(c==='D'){
     const s=bowl(.782,1,.41)
     s.holes.push(bowl(.529,.776,.3,.126,.112))
     return [s]
   }
   if(c==='B'){
     const s=new T.Shape()
     s.moveTo(0,0);s.lineTo(.38,0)
     s.bezierCurveTo(.8,0,.8,.44,.536,.517)
     s.bezierCurveTo(.752,.61,.697,1,.37,1)
     s.lineTo(0,1);s.closePath()
     s.holes.push(bowl(.436,.344,.19,.12,.105),bowl(.399,.331,.17,.12,.56))
     return [s]
   }
   if(c==='S'){
     const s=new T.Shape()
     s.moveTo(.64,.86);s.bezierCurveTo(.46,1.1,.026,1.05,.026,.733)
     s.bezierCurveTo(.026,.395,.534,.517,.534,.272)
     s.bezierCurveTo(.534,.065,.247,.037,.075,.237)
     s.lineTo(0,.15);s.bezierCurveTo(.213,-.127,.661,-.022,.661,.28)
     s.bezierCurveTo(.661,.623,.151,.504,.151,.743)
     s.bezierCurveTo(.151,.927,.42,.949,.562,.785)
     s.closePath();return [s]
   }
   if(c==='A'){
     const s=polygon([[0,0],[.35,1],[.48,1],[.84,0],[.705,0],[.61,.268],[.22,.268],[.13,0]])
     s.holes.push(polygon([[.26,.381],[.571,.381],[.415,.844]]))
     return [s]
   }
   return [polygon(c==='I'?[[0,0],[.13,0],[.13,1],[0,1]]:
     [[0,0],[.12,0],[.12,.792],[.648,0],[.76,0],[.76,1],[.64,1],[.64,.211],[.112,1],[0,1]])]
 }
 let cursor=0
 for(const c of 'OBSIDIAN'){
   for(const s of glyph(c)){
     for(const path of [s,...s.holes])for(const curve of path.curves){
       if(curve.isEllipseCurve)curve.aX+=cursor
       else for(const key of ['v0','v1','v2','v3'])if(curve[key])curve[key].x+=cursor
     }
     letters.push(s)
   }
   cursor+=({O:.81,B:.71,S:.67,I:.13,D:.78,A:.84,N:.76})[c]+.45
 }
 const geometry=new T.ExtrudeGeometry(letters,{depth:.085,bevelThickness:.014,bevelSize:.012,bevelSegments:1,curveSegments:9})
 geometry.center()
 const name=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xffe6b3,emissive:0xffd095,emissiveIntensity:.75,roughness:.27,metalness:.48}))
 name.scale.setScalar(.41)
 name.position.set(0,3.335,3.751)
 return name
}

export function portico(parent,kit,x,z){
 const g=new T.Group()
 g.rotation.y=Math.PI/2
 g.position.set(x,0,z)
 const {box:b,cyl,finish}=kit(g)
 const bronze=steel('#c19b6b'),metal=powder('#303334'),black=powder('#151a1c'),oak=veneer('#a16940')
 // Folded returns conceal a recessed backpan, drip and ventilated shadow gap.
 b(metal,0,3.33,1.78,6.46,.75,3.73)
 b(black,0,3.335,3.656,6.44,.68,.022)
 b(powder('#333536'),0,3.335,3.682,6.36,.598,.034)
 for(const h of [2.979,3.685])b(bronze,0,h,1.8,6.52,.038,3.85)
 b(bronze,0,2.935,3.705,6.52,.066,.028)
 b(black,0,2.95,3.64,6.46,.021,.065)
 for(let i=-19;i<=19;i++){
   const t=i*.16
   b(i%3?oak:veneer('#8d563a'),t,2.92,1.83,.143,.07,3.58)
   if(i%3===0)for(const d of [.28,3.37])cyl(bronze,t,2.881,d,.026,.01,.026)
 }
 for(const s of [-1,1]){
   b(bronze,s*3.217,2.93,1.82,.064,.125,3.73)
   b(black,s*1.36,2.894,1.83,.079,.082,3.51)
   b('!#fff3d4',s*1.36,2.855,1.83,.046,.019,3.442)
   for(const x of [.89,2.1])cyl(bronze,s*x,3.335,3.716,.04,.05,.04,0,Math.PI/2)
   // Pocketed doors in their open position with gaskets and stand-off hardware.
   const u=s*1.67
   b(metal,u,1.49,.14,.164,2.98,.44)
   for(const d of [.124,.292])b(black,s*1.581,1.426,d,.016,2.846,.033)
   b(bronze,u,1.49,.38,.081,2.98,.05)
   for(let j=0;j<7;j++)b(j%3?oak:veneer('#8e5e3b'),s*(1.843+j*.111),1.48,.175,.078,2.96,.28)
   b(black,s*2.173,1.57,.333,.097,1.59,.05)
   b('!#ffe5ba',s*2.173,1.57,.363,.045,1.49,.021)
   b(bronze,s*2.09,.092,.331,.81,.184,.076)
   for(const y of [.96,1.81]){
     cyl(bronze,s*1.795,y,.4,.042,.18,.042,0,Math.PI/2)
     cyl(metal,s*1.795,y,.351,.089,.056,.089,0,Math.PI/2)
   }
   cyl(bronze,s*1.795,1.385,.492,.043,.93,.043)
   for(const y of [1.01,1.76])cyl(black,s*1.795,y,.492,.045,.009,.045)
   for(const x of [1.62,2.493])b(black,s*x,1.56,.199,.026,2.85,.268)
 }
 b(metal,0,2.839,.144,3.201,.11,.428)
 b('!#fff0c9',0,2.785,.268,3.103,.018,.052)
 b(steel('#bda783'),0,.011,.04,3.16,.022,.21)
 for(const d of [-.017,.041,.096])b(black,0,.0225,d,3.14,.003,.012)
 b(steel('#927f67'),0,.009,1.115,3.156,.018,1.932)
 b(pile('#4f5049'),0,.019,1.115,3.107,.011,1.878)
 for(let i=-15;i<=15;i++)b(steel('#958772'),i*.101,.024,1.115,.012,.008,1.863)
 for(const d of [.165,2.065])b(bronze,0,.018,d,3.149,.013,.028)
 finish()
 if(x===42&&typeof document!=='undefined')texture(g)
 g.add(inscription())
 parent.add(g)
}
