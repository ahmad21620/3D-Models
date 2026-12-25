// Dimension study. All coordinates in millimetres. Run at repository root.
import {writeFile} from 'node:fs/promises'
const ink='#193a39',light='#fbf9f3',clay='#a25835',stone='#dedad0',wood='#ceb394',leaf='#468071'
const lines=[]
const tag=(s)=>lines.push(s)
const text=(x,y,s,size=16,color=ink,weight=450,align='start')=>tag(`<text x="${x}" y="${y}" fill="${color}" font-family="Segoe UI, sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${align}">${s}</text>`)
const rect=(x,y,w,h,fill=light,r=0,stroke=ink,sw=12)=>tag(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`)
const line=(x,y,u,v,c=ink,w=10,dash='')=>tag(`<path d="M${x},${y} L${u},${v}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash||'none'}"/>`)
const start=t=>tag('<g transform="'+t+'">'),end=()=>tag('</g>')
function dim(x,y,len,s,vertical=false){
 start('translate('+x+' '+y+')'+(vertical?' rotate(-90)':''))
 line(0,0,len,0,clay,8)
 for(const x of [0,len])line(x-42,48,x+42,-48,clay,10)
 text(len/2,-64,s,137,clay,600,'middle')
 end()
}
tag('<svg xmlns="http://www.w3.org/2000/svg" width="1570" height="1300" viewBox="0 0 1570 1300">')
rect(0,0,1570,1300,light,0,'none',0)
text(60,55,'OBSIDIAN     /     03     /     CONFERENCE 1',17,leaf,700)
text(60,110,'Table orientation and access',40,ink,600)
text(1510,55,'06     ·     DIMENSIONS IN MM',16,clay,600,'end')
text(1510,105,'Window above   /   Entrance below',17,ink,400,'end')
line(60,139,1510,139,ink,1)
for(let i=0;i<3;i++){
 const x=[275,785,1295][i]
 text(x,184,['01   Existing six','02   Four seats','03   Selected six'][i],21,i===2?leaf:ink,600,'middle')
 start('translate('+x+' 500) scale(.088)')
 rect(-2000,-3000,4000,6000,'#ece8df',0,ink,20)
 rect(-1540,-2130,3080,4260,'#e1dbcf',40,'none',0)
 rect(-2000,-3000,4000,78,'#b1cece')
 for(const v of [-2000,-666,666,2000])line(v,-3030,v,-2880,ink,48)
 rect(1797,-2890,203,5780,wood)
 line(-1850,-2700,-1850,2700,ink,16)
 rect(-817.5,2890,1635,140,light,0,'none',0)
 for(const s of [-1,1])rect(s*860-42.5,2918,85,164,ink)
 dim(-2000,-3250,4000,'4000')
 dim(-2220,3000,6000,'6000',true)
 dim(-817.5,3210,1635,'1635')
 rect(-770,-2830,1540,400,'#d7e5df',50)
 rect(-743,-2630,1486,68,ink)
 rect(-1850,-2840,660,680,'#8eaa84',328)
 function seat(x,z,rot){
   start('translate('+x+' '+z+') rotate('+rot+')')
   rect(-295,-305,590,610,'#a4c5b6',140)
   rect(-236,-262,472,82,leaf,38)
   for(const s of [-1,1])rect(s*253-28,-118,56,262,ink,26)
   end()
 }
 start('rotate('+(i===0?0:-90)+')')
 rect(-1400,-575,2800,1150,wood,120)
 rect(-320,-72,640,144,ink,18)
 end()
 const pts=i===0?[-900,0,900]:i===1?[-650,650]:[-1000,0,1000]
 for(const z of pts)for(const s of [-1,1]){
   if(!i)seat(z,s*990,s===1?180:0)
   else seat(s*940,z,s===1?90:-90)
 }
 if(!i){
   dim(-2000,235,600,'600')
   dim(-1400,1490,2800,'2800')
 }else{
   dim(570,1400,2800,'2800',true)
   dim(-575,1650,1150,'1150')
   dim(1245,75,552,'552')
   dim(0,3000,1600,'1600',true)
   for(const s of [-1,1]){
     line(s*1510,2110,s*1510,-1800,leaf,20,'48 62')
     line(s*1510,2110,0,2110,leaf,20,'48 62')
     line(s*940,pts.at(-1),0,-2560,clay,10,'50 40')
   }
 }
 end()
 text(x,821,['Half the seats face away from the screen','1300 pitch   /   wider gaps between seats','1000 pitch   /   350 individual pullback'][i],16,ink,400,'middle')
}
line(60,855,1510,855,ink,1)
text(275,896,'A   Window and display',20,ink,600,'middle')
text(890,896,'B   Table and power route',20,ink,600,'middle')
for(const x of [275,890]){
 const front=x===275,W=front?2000:3000
 start('translate('+x+' 1217) scale(.09)')
 rect(-W,-3200,2*W,3200,front?'#dde9e5':'#e6ded2')
 if(front){
   for(const y of [-3010,-2400,-380])line(-W,y,W,y,ink,48)
   for(const u of [-666,666])line(u,-3010,u,-380,ink,52)
   for(const u of [-432,432]){rect(u-28,-1490,56,1490,ink);rect(u-130,-41,260,41,ink)}
   rect(-742,-1772,1484,844,ink,30)
   rect(-718,-1754,1436,808,leaf)
   dim(1120,0,1350,'1350',true)
   dim(-742,-1930,1484,'1484')
 }else{
   rect(-2640,-1772,62,844,ink)
   rect(-2710,-1420,55,1420,ink)
   rect(-2850,-48,420,48,ink)
   for(const x of [-820,820]){
     rect(x-122,-713,244,708,leaf,28)
     rect(x-190,-27,380,27,ink)
   }
   rect(-1400,-760,2800,52,wood,12)
   rect(-938,-708,1876,86,ink)
   rect(-320,-760,640,62,clay)
   line(0,-679,-820,-679,clay,22)
   line(-820,-679,-820,0,clay,22)
   line(-2000,-1200,2390,-1200,leaf,10,'30 35')
   dim(1630,0,760,'760',true)
   dim(-1400,-895,2800,'2800')
 }
 end()
}
text(1216,955,'Selected arrangement',18,ink,650)
for(const [i,t] of ['Six swivel chairs, 590 × 610','Daylight behind matte display','Clear view through side glazing','Recessed central service box','Cable tray to hollow pedestal','Feed at floor within footplate','Dashed green lines show aisles','and 1200 seated eye level.'].entries())text(1216,993+i*28,t,16)
line(60,1242,1510,1242,ink,1)
text(60,1276,'Design dimensions for the digital model. Nominal wall axes. 552 minimum to slatted wall with chairs tucked. Floor datum at top of rug.',16)
tag('</svg>')
await writeFile('design/obsidian/assets/conference.svg',lines.join('\n')+'\n')
