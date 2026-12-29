import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {veneer,powder,steel,leaf} from './finishLibrary'

const walnut=veneer('#57311f'),bronze=steel('#b9935f'),matte=powder('#272529')

// The west wall is a solid party wall. A continuous mat and three
// individually framed sections share one print and one material.
export function cafeGallery(k,root,photo){
 const face=-3.831
 const b=(material,offset,y,z,d,h,w)=>k.box(material,face+offset,y,z,d,h,w)
 b(walnut,.008,.59,-.04,.016,.751,5.88)
 for(let j=0;j<93;j++){
   b(veneer(j%3?'#834a29':'#8c522f'),.023,.585,(j-46)*.063-.04,.019,.739,.047)
 }
 b(matte,.031,.971,-.04,.057,.032,5.88)
 b(bronze,.035,.994,-.04,.052,.014,5.88)
 b(walnut,.02,2.899,-.04,.04,.127,5.88)
 b('!#ffdd9c',.026,2.828,-.04,.018,.012,5.7)
 const planes=[]
 const material=photo&&new T.MeshStandardMaterial({map:new T.Texture(photo)})
 if(material){
   material.map.colorSpace=T.SRGBColorSpace
   material.map.anisotropy=4
   material.map.needsUpdate=true
 }
 // Match the physical scale of the image across the gaps in the triptych.
 for(let j=-1;j<=1;j++){
   const z=-.05-j*1.27,y=1.862
   b(matte,.029,y,z,.057,1.336,1.162)
   b('#e9decc',.059,y,z,.006,1.302,1.13)
   for(const s of [-1,1]){
     b(walnut,.065,y,z+s*.571,.036,1.33,.023)
     b(walnut,.065,y+s*.655,z,.036,.023,1.14)
     b(bronze,.083,y,z+s*.563,.005,1.291,.004)
     b(bronze,.107,2.61,z+s*.227,.213,.015,.013)
   }
   b(bronze,.224,2.608,z,.051,.041,.694)
   b('!#ffe5b6',.225,2.584,z,.026,.008,.659)
   if(!material)continue
   const frame=new T.PlaneGeometry(.976,1.15)
   const uv=frame.attributes.uv
   for(let i=0;i<uv.count;i++){
     uv.setXY(i,.5+(j*1.27+(uv.getX(i)-.5)*.976)/3.56,
       .5+(uv.getY(i)-.5)*1.15*photo.width/(photo.height*3.56))
   }
   planes.push(frame.rotateY(Math.PI/2).translate(face+.063,y,z))
 }
 if(material){
   const print=new T.Mesh(mergeGeometries(planes),material)
   print.receiveShadow=true
   root.add(print)
 }
}

// Sized in metres from the underside of the foot. A hollow rolled rim
// leaves the interior visible above the meniscus.
export function cup(){
 const lathe=[[0,0],[.028,0],[.03,.004],[.031,.01],[.039,.016],[.045,.027],
   [.049,.048],[.049,.063],[.047,.065],[.045,.064],[.044,.049],[.039,.026],[0,.016]]
 return new T.LatheGeometry(lathe.map(p=>new T.Vector2(...p)),20)
}
export function service(o,make){
 const n=Number(o.id.split('f')[1])
 const b=make('b'),c=make('c'),ring=make('t')
 const top=.75
 const clay=powder('#a45f3b'),china=powder(n===6?'#41665e':'#f2e9db')
 function espresso(x,z,yaw){
   c(china,x,top+.004,z,.154,.008,.154)
   ring(china,x,top+.008,z,.159,.153,.037,0,Math.PI/2)
   make('e')(china,x,top+.008,z,1,1,1,yaw)
   ring(china,x+.055*Math.cos(yaw),top+.045,z-.055*Math.sin(yaw),.043,.052,.043,yaw)
   c(powder('#b6773c'),x,top+.062,z,.088,.002,.088)
   c(powder('#5a321d'),x,top+.063,z,.078,.002,.078)
   b(steel('#c6bcac'),x+.063,top+.013,z+.022,.009,.004,.113,.11)
 }
 if(n===6||n===9){
   espresso(-.188,-.037,.84)
   if(n===6)espresso(.199,.077,2.85)
 }else{
   b(powder('#3d5150'),-.116,top+.003,-.101,.205,.006,.277,-.14)
   b('#e9d8bd',-.116,top+.015,-.101,.199,.018,.273,-.14)
   b(powder('#3d5150'),-.116,top+.027,-.101,.205,.006,.277,-.14)
   b(bronze,-.111,top+.031,-.154,.096,.002,.008,-.14)
   espresso(.178,-.065,1.34)
 }
 if(n===9)return
 const x=.014,z=.178
 make('f')(clay,x,top+.058,z,.118,.116,.118)
 c(clay,x,top+.117,z,.079,.014,.079)
 c(matte,x,top+.125,z,.066,.005,.066)
 for(let i=0;i<13;i++){
   const a=i*2.4+n,t=.32+i*.091,h=.134+.045*Math.sin(i*3.76)
   const d=h*.5*Math.sin(t)
   make('l')(leaf(i%3?'#557138':'#849059'),x+d*Math.sin(a),top+.126+h*.5*Math.cos(t),
     z+d*Math.cos(a),.048,h,.028,a,t)
 }
}
