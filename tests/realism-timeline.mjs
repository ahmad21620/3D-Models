import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
const root=process.argv[2]
const read=k=>JSON.parse(readFileSync(join(root,k+'.json'),'utf8'))
const {timings,config}=read('summary')
const dark='#1c2936',warm='#b84222',cool='#076965'
const width=1440,height=1000
let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" font-family="Segoe UI,Arial"><rect width="100%" height="100%" fill="#fafaf8"/>'
const line=(x,y,u,v,c,w=1)=>s+='<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+c+'" stroke-width="'+w+'"/>'
const text=(x,y,value,size=18,color=dark,weight=400)=>s+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'">'+value+'</text>'
text(60,55,'Obsidian   /   Intel HD Graphics 630',32,dark,600)
text(60,90,'Chrome '+config.chrome+'     ·     1366 × 768 and 1920 × 1080     ·     4× MSAA     ·     dry daylight',19)
text(60,142,'Time between distinct Chrome presentations',24,dark,600)
text(60,173,'Each line shows the slowest warm run at 1366 × 768 by average FPS. The vertical scale is logarithmic.',18)
const x0=145,w=1180
for(const [i,id,title] of [[0,'arrival','Street to entrance and back'],[1,'office','Upstairs to the office window and back']]){
 const results=Object.entries(timings).filter(([k])=>k.startsWith('1366-'+id+'-')&&/\d$/.test(k))
 const [name,m]=results.sort((a,b)=>a[1].fps-b[1].fps)[0]
 const {trace,rows}=read(name)
 const p=[...new Set(trace.present)]
 const x=t=>x0+t/trace.duration*w
 const bottom=403+i*252
 const y=d=>bottom-Math.max(0,Math.log2(d/10))*19
 text(60,bottom-182,title,21,dark,600)
 text(880,bottom-182,m.fps+' FPS     ·     95th percentile '+m.display.p95+' ms     ·     max '+m.display.max+' ms',18)
 for(const ms of [10,40,100,500,2000]){
   line(x0,y(ms),x0+w,y(ms),ms===40?'#82b7a4':'#d6dcdf')
   text(62,y(ms)+5,ms+' ms',14)
 }
 for(let j=0;j*1000<trace.duration;j+=5)text(x(j*1000)-8,bottom+23,j+' s',15)
 for(const r of rows.filter(r=>r.rebuild)){
   text(x(r.ms)-26,bottom-154,'floor '+r.floor,15,warm,600)
   line(x(r.ms),bottom-149,x(r.ms),bottom,'#dd9b86',2)
 }
 for(let j=1;j<p.length;j++){
   const d=p[j]-p[j-1]
   line(x(p[j-1]),bottom,x(p[j-1]),y(d),d>100?warm:cool,1.4)
 }
}
text(60,732,'All warm runs',24,dark,600)
for(const [i,value] of ['Drawing buffer','Walk','Presented FPS per run','95th percentile (ms)','Gaps above 100 ms'].entries())text([60,320,552,896,1160][i],771,value,18,dark,600)
let at=0
for(const n of [1366,1920])for(const id of ['arrival','office']){
 const y=808+at++*32
 const r=[1,2,3].map(j=>timings[n+'-'+id+'-'+j])
 const values=[n===1366?'1366 × 768':'1920 × 1080',id==='office'?'Office + stairs':'Arrival',r.map(t=>t.fps.toFixed(2)).join('  /  '),r.map(t=>Math.round(t.display.p95)).join('  /  '),r.map(t=>t.slowFrames.length).join('  /  ')]
 for(const [i,value] of values.entries())text([60,320,552,896,1160][i],y,value,18,i===2?cool:dark)
}
text(60,963,'Teal lines show intervals up to 100 ms. Orange lines mark longer gaps. Chrome reports compositor presentation feedback.',17)
await sharp(Buffer.from(s+'</svg>')).png().toFile(join(root,'intervals.png'))
