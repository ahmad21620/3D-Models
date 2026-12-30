// Original ink, botanical and architectural studies. One offline atlas, 16 plates.
// Keep a small bleed at the edge for the anisotropic mip filter.
import {Resvg} from '@resvg/resvg-js'
import sharp from 'sharp'

let seed=807751
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
const pick=a=>a[Math.floor(rnd()*a.length)]
const {sin,cos,PI}=Math
const n=x=>Math.round(x*10)/10
const layers=[]
for(let id=0;id<16;id++){
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512">'
 const path=(p,c,w=0,o=1)=>svg+='<path d="'+p+'" '+(w?'stroke="'+c+'" stroke-width="'+w+'" fill="none"':'fill="'+c+'"')+' opacity="'+o+'"/>'
 const rect=(x,y,w,h,c,o=1)=>svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" opacity="'+o+'"/>'
 const circle=(x,y,r,c,o=1)=>svg+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+o+'"/>'
 const text=(x,y,t,s,c)=>svg+='<text x="'+x+'" y="'+y+'" fill="'+c+'" font-family="DejaVu Sans" font-size="'+s+'">'+t+'</text>'
 const xy=(x,y)=>n(x)+' '+n(y)+' '
 const paper='#efeadb',charcoal='#233034',ochre='#cf8d3c',clay='#b24629'
 const ocean=['#e8dbc1','#a6c1b6','#789d98','#507978','#37605e','#244544','#172d31']
 const ember=['#f0d7b4','#d79d75','#bf7352','#a55542','#81403b','#4a3339','#212737']
 const shale=['#cdc1b1','#b0a196','#a49687','#81746d','#584d4d','#403838','#222425']
 const palette=[ocean,ember,shale][id%3]
 rect(0,0,512,512,paper)
 if(id<4){
   // Aerial perspective in successive washes. A shoreline picks up the
   // negative space between the wooded slopes and the reflected sun.
   const colors=id===3?['#a8b7ce','#7393a6','#567e94','#2f5b77','#18415c','#16354c','#0c2036']:palette
   rect(0,0,512,512,colors[0])
   const sunX=[347,128,302,210][id]
   circle(sunX,142,57,id%2?paper:'#ce6030')
   for(let j=0;j<320;j++){
     const x=rnd()*512,y=31+rnd()*198
     rect(x,y,rnd()*99,.4+rnd(),paper,.1+rnd()*.23)
   }
   for(let layer=1;layer<=5;layer++){
     const f=rnd()*7,a=rnd()*4,b=rnd()*7
     const edge=x=>107+42*layer+47*sin(.009*x+f)+27*cos(.02*x+a)+9*sin(.07*x+b)+3*cos(.19*x+f)+1.2*sin(x*.69)
     let line='M-1 520 '
     for(let x=-1;x<=514;x++)line+='L'+xy(x,edge(x)+rnd()*3)
     path(line+'L515 520Z',colors[layer])
     for(let i=0;i<320;i++){
       const x=rnd()*519,y=edge(x),h=(.4+rnd())*layer*layer*.8
       path('M'+xy(x-h*.29,y+6)+'l'+xy(h*.32,-h-5)+xy(.19*h,h+7)+'Z',colors[layer])
       if(i%2===0)path('M'+xy(x,y+3)+'l'+xy(-12,23+rnd()*15),paper,.6,.17)
     }
   }
   rect(0,362,512,160,colors[2])
   for(let i=0;i<1400;i++){
     const x=rnd()*512,y=rnd()*148
     rect(x,y+362,1+rnd()*36,.6+rnd()*1.7,Math.abs(x-sunX)<rnd()*74?paper:pick(colors),rnd()*.73)
   }
   for(let i=0;i<84;i++){
     const x=(id%2?390:-50)+rnd()*170,y=423+rnd()*78
     const h=(.3+Math.pow(Math.abs(x-256)/260,3))*rnd()*182
     path('M'+xy(x,y)+'v-'+n(h),colors[6],1.6)
     for(let j=1;j<24;j++){
       const w=j*h*.006*(.45+rnd()*.75),yy=y-h+j*h*.036
       path('M'+xy(x-w,yy+w*.42)+'L'+xy(x,yy-h*.07)+xy(x+w,yy+w*.48)+xy(x,yy+h*.035)+'Z',colors[6])
     }
   }
 }else if(id<8){
   // Line work and vein cuts follow the curvature of each separate leaf.
   const ground=[charcoal,'#edd9ae','#c1ccbd','#8b392c'][id-4]
   const inks=[['#92ab86','#748f6a','#e6ce89'],['#ba522c','#983a24','#dc823b'],['#263e3a','#597060','#1d3331'],['#f5cb91','#daad74','#e8d9ad']][id-4]
   rect(0,0,512,512,ground)
   circle(id%2?148:364,142,93,inks[2],.56)
   for(let j=0;j<6;j++){
     const x0=68+rnd()*400,a=(rnd()-.5)*208,h=180+rnd()*350
     const at=t=>[x0+a*t+33*sin(t*4+j),529-h*t]
     let stem='M'+xy(...at(0))
     for(let i=1;i<=29;i++)stem+='L'+xy(...at(i/29))
     path(stem,inks[1],2.7)
     for(let i=0;i<15;i++){
       const [x,y]=at(.16+.056*i),w=(16+rnd()*14)*(id===6?.47:1)
       const length=53+rnd()*65,roll=n((i%2?1:-1)*(21+rnd()*54)+a*.13)
       svg+='<g transform="translate('+xy(x,y)+') rotate('+roll+')">'
       path('M0 0 Q'+xy(-w*1.52,-length*.47)+xy(0,-length)+'Q'+xy(w,-length*.34)+'0 0',pick(inks))
       path('M0 0 Q'+xy(-w*.24,-length*.54)+xy(0,-length),ground,1)
       for(let v=1;v<10;v++){
         const k=v*.092,r=w*k*(1-k)
         path('M'+xy(-r*2.9,-length*k-6)+'l'+xy(r*2.47,6)+xy(r*2.32,-6),ground,.59,.79)
       }
       svg+='</g>'
     }
   }
 }else if(id<12){
   // Monotypes, a woven colour field and an edition of a spiral staircase.
   const c=[['#202d3a','#cb5933','#1c716b','#cca15b'],['#24211f','#c4b197','#d56538','#92755b'],['#162d43','#5c8390','#d3ac69','#b04737'],['#472e29','#b05c40','#e6bb6d','#232730']][id-8]
   if(id===8||id===10){
     if(id===10)rect(0,0,512,512,c[0])
     for(let i=0;i<6;i++){
       const x=45+rnd()*270,y=12+rnd()*314
       path('M'+xy(x,y+220)+'v-124 a92 92 0 0 1 184 0v124Z',c[i%4],0,.88)
     }
     circle(138,138,88,id===8?c[1]:paper)
     for(let j=0;j<55;j++){
       const r=28+3.46*j
       path('M'+xy(242-r,492)+'V263 a'+xy(r,r)+'0 0 1 '+xy(2*r,0)+'V492',id===8?charcoal:paper,1.58,.78)
     }
   }else if(id===9){
     for(let i=0;i<11;i++)for(let j=0;j<13;j++){
       const x=32+i*41,y=30+j*35,r=rnd()*7
       rect(x,y,39,32,pick(c),.55+rnd()*.44)
       for(let l=0;l<9;l++)path('M'+xy(x,y+l*3.6+1)+'l38 '+n(r*.43),pick(c),1.3,.73)
     }
   }else{
     rect(0,0,512,512,c[3])
     for(let i=0;i<94;i++){
       const a=.104*i,l=318-3*i,r=l*.67
       const at=(d,t)=>xy(257+d*cos(a+t),253+d*sin(a+t))
       path('M'+at(l,0)+'L'+at(l,.108)+at(r,.12)+at(r,0)+'Z',c[Math.floor(i/17)%3])
       path('M'+at(r,0)+'L'+at(l,0),paper,1)
     }
   }
 }else if(id===12||id===13){
   const ink=id===12?charcoal:paper
   rect(0,0,512,512,id===12?paper:'#1c4152')
   for(let i=0;i<39;i++){
     rect(i*14,0,.51,512,ink,.19);rect(0,i*14,512,.51,ink,.19)
   }
   text(25,41,id===12?'OBS ID   /   01     PLAN':'A T E L I E R    /    02     SECTION',16,ink)
   for(let j=0;j<3;j++){
     const y=76+141*j
     for(let i=0;i<13;i++){
       const x=33+i*34
       rect(x,y,1,122,ink)
       for(let l=0;l<4;l++){
         const z=y+l*33
         rect(x,z,34,2,ink)
         if(rnd()<.48)rect(x+5,z+4,25,20,ink,.18)
         if(rnd()<.23)path('M'+xy(x,z)+'l34 29m0 -29l-34 29',ink,.8)
       }
     }
     rect(32,y+122,446,3,ink)
     for(let i=0;i<10;i++)rect(32+i*50,y+125,4,4,clay)
   }
 }else if(id===14){
   // Cartography for a fine-line wall hanging.
   rect(0,0,512,512,'#224643')
   for(let j=0;j<88;j++){
     let p=''
     for(let i=0;i<=200;i++){
       const t=i*PI/100,r=(30+j*4.44)*(1+.18*sin(3*t+j*.018)+.12*sin(5*t+j*.035)+.042*cos(11*t+j*.05))
       p+=(i?'L':'M')+xy(309+r*cos(t),224+r*sin(t))
     }
     path(p,j%7?paper:'#ffd390',j%7?.95:2.5,.87)
   }
 }else{
   rect(0,0,512,512,paper)
   for(let i=0;i<9;i++){
     const x=i%3*155+36,y=Math.floor(i/3)*153+33
     rect(x,y,137,123,pick([...ocean,...ember]),.91)
     text(x,y+139,'A'+(i+1)+'    /    '+['WALNUT','LOOM','OXIDE'][i%3],10,charcoal)
     for(let j=0;j<45;j++)rect(x,y+2+j*2.65,137,1.04,pick(shale),rnd()*.54)
   }
 }
 const image=new Resvg(svg+'</svg>').render().asPng()
 const data=await sharp(image).resize(512,512).removeAlpha().raw().toBuffer()
 // A slight variation in absorbency unifies the colours of the print.
 for(let i=0;i<data.length;i+=3){
   const v=(rnd()+rnd()-1)*11
   for(let j=0;j<3;j++)data[i+j]=Math.min(255,Math.max(0,data[i+j]+v))
 }
 layers.push({input:data,raw:{width:512,height:512,channels:3},left:id%4*512,top:Math.floor(id/4)*512})
}
await sharp({create:{width:2048,height:2048,channels:3,background:'#eee6d4'}}).composite(layers)
 .webp({quality:79,effort:4}).toFile('public/finishes/editions.webp')
