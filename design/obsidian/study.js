import './study.css'
import '@fontsource-variable/dm-sans/index.css'
import {setup,tower,village,V} from './model'
const mode=location.hash[1]||'A', A=mode==='A',B=mode==='B',C=mode==='C'
document.body.className=mode
const names=['Obsidian','Lake House','Casa Terra','Villa Rosa'],levels=['Parking','Ground floor','Mezzanine','Level 02','Level 03','Level 04','Level 05']
document.body.innerHTML='<header><b>VESPER</b> <span>Lighting Studio</span></header><canvas></canvas><aside></aside><main></main><footer></footer>'
const $=s=>document.querySelector(s), canvas=$('canvas'),{frame,scene,cam,sky,sun}=setup(canvas),place=village(),building=tower()
let angle=A?.4:B?-.32:.75,choice=0,level=3,inside=false
if(C){sky.intensity=.93;sun.intensity=1.35}
const point=(x,y,z)=>{let v=new V(x,y,z).project(cam);return 'left:'+50*(1+v.x)+'%;top:'+50*(1-v.y)+'%'}
function draw(){
 scene.remove(place.root,building);scene.add(inside?building:place.root)
 const data=inside?levels:names
 const opt=(n,i)=>'<button data-i="'+i+'" class="'+(i===(inside?level:choice)?'on':'')+'">'+n+' <span>↗</span></button>'
 const h=inside?'Choose a floor':'Choose a building'
 $('aside').innerHTML=inside?'<button id="back">← Village</button><h1>Obsidian</h1>':'<h1>'+h+'</h1>'
 if(inside)building.children.forEach((g,i)=>{g.position.y=(i-3)*(A?9:6);g.position.z=-18+(i===level?16:0);g.children[0].material.color.set(i===level?'#ff6b0a':'#d7c6ae')})
 const mobile=innerWidth<700
 frame(Math.max(mobile?148:B?187:158,(inside?110:86)*innerWidth/innerHeight),angle,inside?.27:.53,new V(0,inside?4:0,0),B?.13:0)
 $('main').innerHTML='';$('footer').innerHTML=''
 if(B)$('aside').innerHTML+='<section>'+[...data].map(opt).join('')+'</section>'
 else if(C)$('footer').innerHTML='<button id="prev">←</button><strong>'+data[inside?level:choice]+'</strong><button id="next">→</button>'
 else if(!inside)$('main').innerHTML=place.sites.map((g,i)=>'<label style="'+point(g.position.x,i?6:11,g.position.z)+'">'+opt(data[i],i)+'</label>').join('')
 else $('main').innerHTML='<section>'+levels.map(opt).reverse().join('')+'</section>'
 if(inside||C)$('footer').innerHTML+='<button id="go">'+(inside?'Open '+levels[level]:'Enter '+names[choice])+' ↗</button>'
 if(!inside&&!C)$('footer').innerHTML='<span>↔ &nbsp; Drag to orbit</span>'
 if(!B&&inside)$('aside').innerHTML+='<p>Choose a floor</p>'
 window.ready=true
}
document.onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.id==='back')inside=false
 else if(b.id==='go')inside=true
 else if(b.id==='prev'||b.id==='next'){let n=b.id==='prev'?-1:1;if(inside)level=(level+n+7)%7;else{choice=(choice+n+4)%4;angle+=n*.63}}
 else if(inside)level=+b.dataset.i
 else {choice=+b.dataset.i;inside=choice===0}
 draw()
}
let old
canvas.onpointerdown=e=>{old=e.clientX;canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(old==null)return;angle+=(old-e.clientX)/150;old=e.clientX;draw()}
canvas.onpointerup=()=>old=null
window.onresize=draw;draw()