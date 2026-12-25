import * as T from 'three'

// The two wings share one party wall. Preserve the openings of the eastern
// studio used by homeVista, the stagger, roofline and the terrace footprint.
export function residence(k,site,id,wall,trim,dark){
 const b=k.box,glass=[],pose=new T.Object3D()
 const oak=['','#96694c','#a55a37','#b38863'][id]
 const linen=['','#cdc7ad','#e7c89e','#e8dacc'][id]
 const accent=['','#495d57','#aa552d','#8a7563'][id]
 const frame='#413934',shadow='#342c25'
 function pane(x,y,z,w,h,angle){
   pose.rotation.y=angle
   pose.position.set(x,y,z)
   pose.scale.set(w,h,1)
   pose.updateMatrix()
   glass.push(pose.matrix.clone())
 }
 function face(x,z,angle,length,bottom,top,splits){
   const c=Math.cos(angle),s=Math.sin(angle)
   function rail(color,u,y,d,w,h,thickness){
     b(color,x+u*c+s*d,y,z-u*s+c*d,w,h,thickness,angle)
   }
   const mid=(top+bottom)/2,h=top-bottom
   pane(x,mid,z,length,h,angle)
   for(let j=0;j<=splits;j++){
     const u=length*(j/splits-.5)
     rail(frame,u,mid,0,.076,h,.162)
     rail('#a9957b',u,mid,.088,.035,h,.016)
   }
   for(const y of [bottom,top])rail(frame,0,y,0,length+.062,.088,.186)
   rail(trim,0,bottom-.083,.073,length+.17,.077,.32)
   // A narrow drape stacks behind one jamb and returns around its reveal.
   const sign=(Math.floor(x+z)+id)%2?1:-1
   for(let j=0;j<7;j++){
     rail(j%2?linen:'#b3a38e',sign*(length/2-.133-j*.073),mid,-.273+.028*(j%2),.079,h-.121,.057)
   }
   rail('#d2bda1',0,top-.12,-.14,length-.09,.21,.062)
 }
 function canvas(x,y,z,w,h){
   b(frame,x,y,z,w,h,.067)
   b('#e2d4b8',x,y,z+.04,w-.08,h-.08,.018)
   b(accent,x-.087*w,y,z+.055,w*.53,h*.76,.019)
   b(oak,x+w*.24,y-.129*h,z+.06,w*.115,h*.51,.018)
 }
 // The editor looks north in its local frame. Viewed from outside, its
 // back wall is the south elevation. Reflect X and Z about the 4.09 m
 // opening centre and use the same furniture dimensions as interiors.js.
 function studio(X,front){
   const u=x=>X-.43-x,v=z=>front-2.019-z
   const box=(color,x,y,z,w,h,d)=>b(color,u(x),y+.031,v(z),w,h,d)
   const soft=(color,x,y,z,w,h,d,tilt=0)=>k.put('r',color,u(x),y+.031,v(z),w,h,d,0,-tilt)
   const disc=(color,x,y,z,d,h)=>k.cyl(color,u(x),y+.031,v(z),d,h,d)
   const pendant=(x,z,width,y)=>{
     disc(frame,x,(3.47+y)/2,z,.019,3.47-y)
     k.put('f',oak,u(x),y+.058,v(z),width,.217,width)
     disc('!#ffdf9a',x,y-.061,z,width*.925,.014)
   }
   const cream='#eee6d4',tan='#bd9876'
   box('#a49079',0,.018,0,3.64,.032,3.65)
   if(id===1){
     const x=-.409,z=-1.124
     box(shadow,x,.11,z,2.94,.09,.91)
     soft(cream,x,.247,z,3.13,.24,1.03)
     soft(cream,x,.565,z-.437,3.13,.55,.189)
     for(const i of [-1,0,1]){
       soft(cream,x+i*.928,.421,z+.075,.923,.195,.881)
       soft(i===1?tan:cream,x+i*.927,.694,z-.236,.923,.449,.26,-.23)
     }
     for(const s of [-1,1])soft(cream,x+s*1.485,.438,z,.186,.63,1.05)
     disc(oak,-.107,.436,.138,1.04,.086)
     disc(shadow,-.107,.224,.138,.42,.401)
     box(accent,.021,.504,.124,.345,.056,.221)
     disc(frame,-1.92,.76,-.38,.026,1.476)
     disc('!#f8dcaa',-1.92,1.56,-.38,.389,.297)
     pendant(0,.18,.61,1.98)
   }else if(id===2){
     soft('#c59061',0,.73,0,2.89,.116,1.17)
     for(const x of [-.9,.9])disc(oak,x,.37,0,.465,.697)
     for(const s of [-1,1])for(const x of [-1,0,1]){
       soft(accent,x,.45,s*.99,.5,.122,.507)
       soft(oak,x,.831,s*1.208,.55,.23,.077)
       for(const a of [-1,1])for(const d of [-1,1]){
         const h=d===s?.91:.45
         box(oak,x+a*.216,h/2,s*.99+d*.212,.042,h,.042)
       }
       disc(cream,x,.807,s*.337,.31,.029)
       disc('#bc9968',x+.219,.865,s*.337,.071,.15)
     }
     disc(accent,0,.943,0,.179,.31)
     for(const x of [-.68,.68])pendant(x,0,.39,1.9)
   }else{
     soft(oak,0,.63,-1.71,3.98,1.1,.159)
     soft(oak,0,.218,-.413,2.28,.362,2.4)
     soft(cream,0,.49,-.403,2.234,.23,2.407)
     soft('#ddcbb9',0,.587,-.014,2.36,.188,1.74)
     soft('#98775b',0,.686,.41,2.384,.088,.682)
     for(const s of [-1,1]){
       soft(cream,s*.49,.781,-1.323,.956,.537,.31,-.42)
       soft(tan,s*.42,.747,-1.012,.72,.386,.216,-.26)
       soft(trim,s*1.615,.326,-1.324,.634,.416,.552)
       disc(frame,s*1.56,.694,-1.38,.045,.36)
       disc('!#ffe0ab',s*1.56,.928,-1.38,.291,.294)
       box(oak,s*.72,.207,1.33,.102,.41,.42)
     }
     soft('#92725a',0,.427,1.33,1.957,.188,.538)
     pendant(.25,.15,.74,2.22)
   }
 }
 for(let wing=0;wing<2;wing++){
   const X=wing?4:-4,Z=wing?1:-2,H=wing?4:6.4
   const front=Z+4.5,back=Z-4.5
   b(wall,X,-.054,Z,8,.164,9)
   b(id===2?'#984932':dark,X,H+.28,Z,9.3,.56,10.5)
   b(trim,X,H-.08,Z,9.1,.18,10.4)
   b('#d5c9b4',X,3.623,Z,7.99,.224,8.96)
   for(const s of [-1,1]){
     const x=X+s*3.826
     if(wing&&s===1){
       face(X+3.915,Z,Math.PI/2,6.796,.19,3.32,5)
       b(wall,x,.08,Z,.349,.16,8.98)
       b(wall,x,(3.36+H)/2,Z,.349,H-3.36,8.98)
       for(const end of [-1,1])b(wall,x,1.76,Z+end*3.949,.349,3.2,1.1)
     }else b(wall,x,H/2,Z,.348,H,8.98)
     for(const z of [front-.132,back+.132])b(wall,X+s*3.633,H/2,z,.575,H,.261)
   }
   if(wing){
     face(X,front-.087,0,4.09,.038,2.728,4)
     for(const side of [-1,1]){
       b(wall,X+side*2.701,1.395,front-.14,1.304,2.82,.269)
       for(let j=0;j<7;j++)b(oak,X+side*(2.144+j*.176),1.396,front+.043,.074,2.78,.108)
     }
     b(wall,X,3.056,front-.14,6.71,.608,.269)
   }else face(X,front-.087,0,6.74,.19,3.32,5)
   face(X,back+.087,Math.PI,6.74,.87,3.24,5)
   if(!wing)b(wall,X,.078,front-.14,6.71,.156,.269)
   b(wall,X,.417,back+.14,6.71,.834,.269)
   b(wall,X,(3.27+H)/2,back+.14,6.71,H-3.27,.269)
   const head=wing?H:4.064
   b(wall,X,(3.36+head)/2,front-.14,6.71,head-3.36,.269)
   if(!wing){
     face(X,front-.087,0,6.74,4.104,5.971,5)
     b(wall,X,6.2,front-.14,6.71,.4,.269)
     b(oak,X,4.16,Z+.94,4.3,.87,2.01)
     b(linen,X,4.66,Z+.94,4.33,.156,2.06)
     canvas(X,5.21,back+.349,2.39,1.243)
   }
   // Different rooms occupy the daylit and garden sides. Recessed
   // fittings, lights, upholstery and table edges have genuine parallax.
   b('#bda78e',X,1.77,Z,7.46,3.485,.145)
   if(wing&&id===3){
     for(let j=-1;j<2;j++)canvas(X+j*1.014,2.17,Z+.126,.865,1.697)
   }else if(wing||id!==2)canvas(X,2.135,Z+.126,2.697,1.259)
   if(wing)studio(X,front)
   else if(id===2){
       b('#837263',X,.037,Z+2.059,4.95,.016,2.77)
       // A reading library and two upholstered chairs flank the window.
       for(let j=-1;j<=1;j++){
         const x=X+j*1.34
         b('#574334',x,1.476,Z+.209,1.324,2.828,.16)
         for(let s=0;s<5;s++){
           const y=.294+s*.514
           b(oak,x,y,Z+.416,1.33,.051,.461)
           for(let n=0;n<6;n++){
             const h=.269+.047*((n+2*j+s+4)%4)
             b([accent,linen,'#a16c41','#625846'][(n+s+j+1)%4],x-.529+n*.166,y+.026+h/2,Z+.482,.153,h,.279)
           }
         }
       }
       for(const s of [-1,1]){
         const x=X+1.33*s
         k.put('r',accent,x,.391,Z+1.864,1.201,.57,1.181,-s*.18)
         k.put('r',linen,x,.692,Z+1.864,1.183,.213,1.1,-s*.18)
         k.put('r',accent,x+.074*s,1.012,Z+1.468,1.22,1.21,.294,-s*.18,-.12)
       }
       k.cyl(oak,X,.78,Z+2.01,.967,.079,.967)
       k.cyl(frame,X,.396,Z+2.01,.254,.743,.254)
     b(oak,X-2.69,.55,Z+.441,1.34,1.034,.691)
     for(let j=0;j<7;j++)b(j%2?accent:linen,X-3.158+j*.151,1.338,Z+.45,.137,.466+.08*(j%3),.328)
   }else{
     b(oak,X,.911,Z+2.17,3.97,.153,1.35)
     for(const s of [-1,1]){
       b(shadow,X+s*1.52,.46,Z+2.17,.094,.871,1.24)
       for(const j of [-1,0,1]){
         const x=X+j*1.13,z=Z+2.17+s*.896
         k.put('r',accent,x,.55,z,.649,.147,.632)
         k.put('r',oak,x,.966,z+s*.302,.629,.596,.099,0,s*.12)
         for(const t of [-1,1])b(shadow,x+t*.236,.276,z,.055,.507,.439)
       }
     }
   }
   if(!wing)for(const side of [-1,1]){
     const x=X+side*1.193,z=Z+2.22
     k.cyl(shadow,x,3.022,z,.024,.98,.024)
     k.put('f',oak,x,2.48,z,.59,.341,.59)
     k.cyl('!#ffdf9a',x,2.307,z,.546,.017,.546)
   }
   for(let j=-2;j<=2;j++){
     const x=X+j*1.237
     b(j===id-2?accent:oak,x,.611,Z-.59,1.216,1.16,.957)
     b('#d0bfa6',x,2.6,Z-.402,1.22,1.145,.577)
     b('!#ffe2af',x,2.013,Z-.66,1.195,.021,.039)
   }
   b(trim,X,1.237,Z-.615,6.26,.084,1.034)
   b(trim,X,3.68,Z+5,9,.22,2.4)
   for(let j=0;j<14;j++)b(oak,X-4+j*.62,3.9,Z+5.4,.14,.23,3)
 }
 const m=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.08,depthWrite:false}),glass.length)
 glass.forEach((v,j)=>m.setMatrixAt(j,v))
 m.name='residential-glass'
 m.userData.skipMirror=true
 site.add(m)
}
