import {dressWindow,sconces} from './salon'
import {prepareEditions,collection,materialStudy} from './editions'
import {cafeGallery} from './cafeDetails'
import * as T from 'three'
import {concrete,linen,powder,steel,veneer} from './finishLibrary'

const oak=veneer('#b89770'),wood=veneer('#74503b'),trim=steel('#aea287'),edge=powder('#343a3b')
// The retaining wall is part of the outside shell and uses outdoor
// lighting. Line its room face to pick up the actual indoor illumination.
function basement(k,q,rear){
 if(q.type==='garage'){
   // Keep the existing paint, chargers and bay plates closer to the
   // observer than this lining. The structural skin ends at +87 mm.
   const n=Math.ceil(q.w/1.35),width=(q.w-.28)/n
   for(let j=0;j<n;j++){
     const x=width*(j-(n-1)*.5)
     k.box(concrete(j%2?'#a7a59f':'#a8a9a2'),x,1.58,rear+.094,width-.009,3.126,.011)
   }
   return
 }
 const w=q.w-.28,n=Math.ceil(w/1.26),step=w/n
 const office=q.type==='office'
 const dry=office||q.type==='lounge'
 const paint=q.type==='bike'?'#47736f':office?'#53646a':'#aa805a'
 const rail=steel('#848174')
 const b=(c,x,y,w,h,t,d)=>k.box(c,x,y,rear+t,w,h,d)
 b(powder('#53493f'),0,1.61,w,3.2,.104,.026)
 for(let j=0;j<n;j++){
   const x=(j-(n-1)*.5)*step
   const skin=dry?linen(j%3?'#aeafa4':'#aca99f'):concrete(j%2?'#b9b8ad':'#c3c0b9')
   b(skin,x,1.593,step-.009,2.966,.126,.018)
   if(!dry)for(const y of [.41,2.78])for(const side of [-1,1]){
     k.cyl(powder('#7c796f'),x+side*(step*.5-.112),y,rear+.136,.025,.004,.025,0,Math.PI*.5)
   }
 }
 b(rail,0,.131,w,.182,.144,.019)
 b(dry?oak:edge,0,3.083,w,.138,.152,.091)
 b(dry?'!#ffe5bd':'!#e1f0fa',0,3.005,w-.17,.015,.185,.021)
 if(!dry){
   b(powder(paint),0,1.86,w,.38,.138,.004)
   b(powder(paint),0,1.616,w,.049,.138,.004)
   b(rail,0,.64,w,.098,.146,.016)
   for(let j=0;j<n;j+=3)b(rail,(j-(n-1)*.5)*step,2.676,.042,.62,.148,.021)
 }else{
   b(wood,0,.569,w,.65,.14,.009)
   b(trim,0,.91,w,.021,.143,.012)
 }
}

const prints=new Map()
let prepared
export function preparePrints(){
 return prepared??=Promise.all([prepareEditions(),...['lake','art','print'].map(async name=>{
   const img=new Image()
   img.src='/'+name+'.webp'
   try{await img.decode();prints.set(name,img)}catch{ /* Keep the mounting board when offline. */ }
 })])
}

// Frames are fastened to a real backing. The library doubles as the
// forum's rear wall, so this face lies on its corridor side.
export function wallFit(k,root,q,rear,lights){
 dressWindow(k,q)
 collection(k,q,rear,lights)
 materialStudy(k,q)
 if(q.open)return
 if(q.key==='1-0')return cafeGallery(k,root,prints.get('lake'))
 if(!q.i)basement(k,q,rear)
 const reverse=q.name==='Library'&&q.type==='gallery'
 const lounge=q.name==='Lounge'||q.name==='Driver lounge'
 const workshop=q.name==='Security'||q.name==='Maintenance'||q.name==='Dispatch'
 if(!(reverse||lounge||workshop))return
 const sign=reverse?-1:1,span=q.w-.32,mid=reverse?0:q.i?((q.i*13+Number(q.key.split('-')[1]))%2?.66:-.66):0
 const backing=reverse?rear:rear+(q.i?.13:.151)
 const b=(c,x,y,z,w,h,d)=>k.box(c,x,y,backing+sign*z,w,h,d)
 const bays=Math.ceil(span/1.065),step=span/bays
 const tint=[['#ae906f','#ac8965'],['#7b5040','#855947'],['#af8866','#b79371'],['#80634c','#84684f']][q.i%4]
 b(edge,0,1.533,.012,span,2.994,.023)
 for(let j=0;j<bays;j++){
   const x=(j-(bays-1)*.5)*step
   const outer=Math.abs(x)>span*.31
   b(outer?wood:reverse?concrete('#c1b6a6'):veneer(tint[j%2]),x,1.543,.03,step-.006,2.9,.018)
   if(outer)for(let l=-3;l<=3;l++)b(oak,x+step*l/7,1.53,.047,step/7-.018,2.86,.019)
   else b(trim,x+step*.5,1.529,.031,.004,2.797,.012)
 }
 b(edge,0,.118,.053,span,.16,.03)
 b(wood,0,3.073,.067,span,.174,.144)
 b(edge,0,2.981,.096,span-.08,.018,.061)
 b('!#ffe8c7',0,2.969,.096,span-.18,.008,.021)
 b(trim,0,2.971,.132,span,.032,.011)
 if(lounge)root.userData.sconces=sconces(k,mid,backing)
 const n=reverse?3:1
 root.userData.pictureRail=new T.Vector4(mid,backing,sign,(n-1)*.5)
 for(let j=0;j<n;j++){
   const x=mid+(j-(n-1)*.5)*2.19,y=1.744
   const name=reverse?['art','print','lake'][(q.i+j)%3]:workshop?'lake':q.i%2?'art':'lake'
   const w=reverse?1.77:workshop?1.9:2.52,h=reverse?1.48:1.324
   b(edge,x,y,.066,w+.066,h+.066,.05)
   b(trim,x,y,.092,w+.041,h+.041,.009)
   b('#e9e3d8',x,y,.099,w,h,.008)
   // Projecting frame and a fine inner return around the recessed mount.
   for(const side of [-1,1]){
     b(wood,x+side*(w/2+.015),y,.101,.022,h+.052,.034)
     b(wood,x,y+side*(h/2+.015),.101,w+.006,.022,.034)
   }
   for(const s of [-1,1])b(trim,x+s*.231,2.616,.121,.018,.018,.151)
   b(trim,x,2.602,.199,.721,.036,.044)
   b('!#fff1c9',x,2.579,.199,.68,.01,.026)
   // These are the project's own print assets. Crop the UV rectangle
   // instead of stretching the landscape or the square lithograph.
   const img=prints.get(name)
   if(!img)continue
   const tex=new T.Texture(img)
   const aspect=(w-.21)/(h-.21)*img.height/img.width
   tex.repeat.set(Math.min(1,aspect),Math.min(1,1/aspect))
   tex.offset.set((1-tex.repeat.x)/2,(1-tex.repeat.y)/2)
   tex.needsUpdate=true
   tex.anisotropy=4
   tex.colorSpace=T.SRGBColorSpace
   const mat=new T.MeshStandardMaterial({map:tex})
   const print=new T.Mesh(new T.PlaneGeometry(w-.21,h-.21),mat)
   print.rotation.y=reverse?Math.PI:0
   print.position.set(x,y,backing+sign*.106)
   root.add(print)
 }
}
