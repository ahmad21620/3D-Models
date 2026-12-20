import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const d='design/presentation/',o=JSON.parse(fs.readFileSync(d+'objects.json'))
const pendant=o['.tray'].match(/<svg.*?<\/svg>/)[0],trash=o['.productHeader'].match(/<svg[^>]*trash[^>]*>.*?<\/svg>/)?.[0]||'×'
const down='<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7l6 6 6-6"/></svg>'
const b=await chromium.launch({channel:'msedge',timeout:120000}),p=await b.newPage({viewport:{width:1280,height:720}})
const art=(variant,mode,detail=0,slide=mode)=>{
const A=variant==='A',m=['Light','Position','Aim'],controls=[[['Brightness','75%',75],['Temperature','2700 K',16]],[['Left – right','0.00 m',52],['Depth','0.18 m',52],['Height','1.98 m',56]],[['Direction','0°',50],['Depth angle','0°',50]]]
const rail=controls[mode].map(([n,v,t])=>'<section><span>'+n+'</span><b>'+v+'</b><i style="--v:'+t+'%;'+(n==='Temperature'?'background:linear-gradient(90deg,#ff8420,#ffd190 27%,#fff5db 64%,#e0ebff)':'')+'"></i></section>').join('')
const specs='<div class="fold"><b>Technical Details</b><em style="rotate:'+detail*45+'deg">+</em></div><article style="height:'+detail*197+'px;opacity:'+detail+'">'+o['.technical']+'</article>'
return `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:DM;src:url(../../dist/dm-sans-latin-wght-normal-X7UMQEPN.woff2)}
*{box-sizing:border-box}body{font:500 16px DM;color:#151311;letter-spacing:-.02em;background:url(../../evidence/presentation/before/${['laptop','position','aim'][mode]}.png);margin:0}
aside,main{position:absolute;top:66px;bottom:122px}aside{width:326px;right:0;background:#dfdddc;padding:4px 24px 0 0;overflow:hidden}
main{width:192px;left:0;padding:8px 0 0 20px;background:#e4e2e0;height:342px}
.room,.picker{border:1px solid #948f8b;border-radius:6px;background:#ffffff30}
.room{width:165px;padding:13px 13px 0}small{display:block;font:800 11px DM;letter-spacing:.15em;text-transform:uppercase}
h1{font:950 39px/.92 DM;letter-spacing:-.065em;margin:12px 0 15px}
.change,.sub,.picker,section,.fold,.row{display:flex;align-items:center;justify-content:space-between}
.change{height:42px;border-top:1px solid #b6b3b0;font-size:14px;font-weight:700}
.time{display:grid;grid-template-columns:repeat(2,56px);gap:4px;margin-top:22px}
.time button{display:grid;justify-items:center;gap:3px;background:none;border:0;color:inherit;padding:5px;font:650 11px DM}
.time button[aria-pressed=true]{background:#ffd4b1;border-radius:6px;box-shadow:inset 0 0 0 1.5px #f66b0d}
p{font-size:14px;line-height:1.45;margin:18px 0}
.picker{padding:0 15px 0 7px;gap:10px;height:94px}.picker .product{width:85px;height:100%;align-self:start;margin-top:-13px}
h2{font:900 32px/1 DM;letter-spacing:-.055em;margin:5px 0 0}
.picker div{margin-right:auto}.sub{height:62px;gap:16px}.sub b{margin-right:auto}
.switch{background:#ff6b0a;width:38px;height:22px;border-radius:11px;padding:3px}.switch:after{content:'';height:16px;width:16px;background:white;border-radius:100%;display:block;margin-left:auto}
nav{display:flex;position:relative;box-shadow:inset 0 0 0 1px #999590;border-radius:6px;height:44px;align-items:center}
nav:before{content:'';position:absolute;left:${slide*100/3}%;width:33.33%;height:100%;background:#ff6b0a;border-radius:6px}
nav b{flex:1;text-align:center;position:relative}
section{display:flex;flex-wrap:wrap;font-weight:700;height:${mode===1?73:88}px;align-content:center}
i{border-radius:8px;height:6px;width:100%;margin-top:22px;background:linear-gradient(to right,#ff6b0a var(--v),#b6b3b1 var(--v));position:relative}
i:after{content:'';background:white;width:18px;height:18px;position:absolute;left:var(--v);top:50%;transform:translate(-50%,-50%);border-radius:50%;box-shadow:0 1px 4px #0005}
i:before{content:'';background:repeating-linear-gradient(90deg,#998f85 0 1px,transparent 1px 5%);position:absolute;inset:-9px 0 auto;height:4px}
.rails{padding:13px 3px 20px}.fold,.row{height:55px;border-top:1px solid #aaa5a2}.fold{border-bottom:1px solid #aaa5a2}em{font:500 24px DM}
article{overflow:hidden}.drawing{display:flex;height:110px}.drawing svg{width:50%}.specs{display:grid;grid-template-columns:1.5fr 1fr 1fr .65fr;font-size:14px;gap:9px}.specs small{letter-spacing:.07em;margin-bottom:5px}
.B .room{border:0;border-radius:0;padding:4px 0;background:none}.B h1{font-size:47px}.B .change{border:1px solid #827e78;border-radius:5px;padding:10px;background:#ffffff45}
.B .picker{border:none;border-bottom:1px solid #aaa5a2;border-radius:0;background:none;padding:0 2px 0 0;flex-direction:row-reverse;height:110px}
.B .picker div{order:3}.B .picker>svg:last-child{order:2;border:1px solid #89837c;padding:6px;border-radius:50%;width:34px;height:34px}
.B .picker{height:87px}.B .sub{height:49px}.B .fold{height:48px}.B .rails{padding:0 0 7px}.B section{height:${mode===1?57:74}px;font-size:14px}.B .row{height:44px}.B .row.active{box-shadow:inset 4px 0 #ff6b0a;padding-left:13px;background:#fff3}
</style><body class="${variant}"><main><div class="room"><small>Living room</small><h1>LAKE<br>HOUSE</h1><div class="change">Change room ${down}</div></div>
${o['.time']}<p>${mode===2?'Tap a surface to aim.':'Drag a light to move it.<br>Drag the room to orbit.'}</p></main>
<aside><div class="picker">${pendant}<div><small>Fixture 1 of 3</small><h2>Sola 60</h2></div>${down}</div>
<div class="sub"><b>Pendant · $980</b><div class="switch"></div>${trash}</div>
${A?'<nav>'+m.map(x=>'<b>'+x+'</b>').join('')+'</nav><div class="rails">'+rail+'</div>':m.map((x,i)=>'<div class="row '+(mode===i?'active':'')+'"><b>'+x+'</b><em>'+(i===mode?'−':'+')+'</em></div>'+(i===mode?'<div class="rails">'+rail+'</div>':'')).join('')}
${specs}</aside>`
}
for(const v of ['A','B'])for(const i of [0,1,2]){
const f=d+"option"+v+i;fs.writeFileSync(f+'.html',art(v,i))
await p.goto(pathToFileURL(f+'.html').href);await p.screenshot({path:f+'.png'})
}
await b.close()