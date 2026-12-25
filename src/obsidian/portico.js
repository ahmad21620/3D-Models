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
 const {box,finish}=kit(g)
 const bronze='#bb8956',metal='#252629'
 box(metal,0,3.33,1.78,6.46,.75,3.73)
 box('#181a1b',0,3.335,3.676,6.38,.658,.063)
 for(const h of [2.979,3.685])box(bronze,0,h,1.8,6.52,.038,3.85)
 for(let i=-19;i<=19;i++)box('#805536',i*.16,2.921,1.83,.133,.067,3.58)
 for(const sign of [-1,1]){
   const u=sign*1.67
   box(metal,u,1.49,.14,.164,2.98,.44)
   box(bronze,u,1.49,.38,.081,2.98,.05)
   for(let j=0;j<7;j++)box('#855737',sign*(1.843+j*.111),1.48,.175,.078,2.96,.28)
   box('!#ffdfaa',sign*2.15,1.51,.328,.04,1.14,.026)
   box('!#ffdfa2',sign*1.36,2.883,1.83,.035,.02,3.51)
   for(const y of [.96,1.81])box(bronze,sign*1.795,y,.4,.06,.044,.18)
   box(bronze,sign*1.795,1.385,.492,.043,.93,.046)
 }
 box('#363435',0,.014,1.04,3.15,.027,1.94)
 for(let i=-11;i<=11;i++)box('#736b5b',i*.133,.029,1.04,.022,.007,1.9)
 finish()
 g.add(inscription())
 parent.add(g)
}
