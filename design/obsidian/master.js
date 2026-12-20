import './study.css'
import '@fontsource-variable/dm-sans/index.css'
import {setup,tower,village,V,slab} from './model'
import {plans,levels,names,outline} from './plans'
import {levelArt,sample,viewWindow,spots,lightsArt,pendants} from './spatial'
import * as T from 'three'
document.body.innerHTML='<header><b>VESPER</b> <span>Lighting Studio</span></header><canvas></canvas><aside></aside><main></main><footer></footer>'
const $=s=>document.querySelector(s), canvas=$('canvas'),{frame,scene,cam,sky,sun,renderer,light}=setup(canvas),place=village(),building=tower()
const p=(x,y,z)=>{let v=new V(x,y,z).project(cam);return 'left:'+50*(1+v.x)+'%;top:'+50*(1-v.y)+'%'}
const mobile=innerWidth<700, ratio=innerWidth/innerHeight
const a=levelArt(3),q=plans[3][1],r=sample(q)
viewWindow(r,q)
const floor=new T.Group();floor.add(a);a.position.set(-34,0,-23)
const active=levelArt(3);slab(active,outline(3),-.94,.57,'#ff6300')
building.add(active);building.children[3].visible=false
window.pose=(page,t=1)=>{
 scene.children.slice(3).forEach(o=>scene.remove(o))
 canvas.style.cssText='';$('aside').innerHTML='';$('footer').innerHTML='';$('main').innerHTML=''
 $('header').innerHTML='<b>VESPER</b><span>Lighting Studio</span>'
 if(page==='village'){
 scene.add(place.root)
 frame(Math.max(mobile?142:158,86*ratio),.4,.53,new V())
 $('aside').innerHTML='<h1>Choose a building</h1>'
 $('main').innerHTML=place.sites.map((g,i)=>'<label style="'+p(g.position.x,i?6:11,g.position.z)+'"><button class="'+(i?'':'on')+'">'+names[i]+' <span>↗</span></button></label>').join('')
 $('footer').innerHTML='<span>↔ &nbsp; Drag to orbit</span>'
 }else if(page==='tower'){
 scene.add(building)
 building.children.forEach((g,i)=>{g.position.y=i===7?0:(i-3)*(3.71+t*5.29);g.position.x=-34;g.position.z=-18+(i===7?15*t:0)})
 frame(mobile?119:Math.max(145,103*ratio),.55,.29,new V(0,2,0))
 $('aside').innerHTML='<button id="back">← Village</button><h1>Obsidian</h1><p>Choose a floor</p>'
 $('main').innerHTML='<section>'+levels.map((n,i)=>'<button class="'+(i===3?'on':'')+'">'+n+'</button>').reverse().join('')+'</section>'
 $('footer').innerHTML=(mobile?'<button>Level 02 ⌄</button>':'')+'<button id="go">Open Level 02 ↗</button>'
 }else if(page==='plan'){
 scene.add(floor);frame(Math.max(103,64*ratio),0,1.43,new V())
 $('aside').innerHTML='<button id="back">← Obsidian</button><h1>Level 02</h1><p>Choose an area</p>'
 $('main').innerHTML=plans[3].map((q,i)=>'<label class="marker" style="'+p(q.x-34,1,q.z-23)+'"><button class="'+(i===1?'on':'')+'">'+(i===1?q.name+' ↗':i+1)+'</button></label>').join('')
 $('footer').innerHTML='<button>Area index ⌄</button><button id="go">Walk floor ↗</button>'
 }else{
 $('header').innerHTML='<b>VESPER</b><span>Obsidian &nbsp; / &nbsp; Level 02 &nbsp; / &nbsp; Conference 1</span>'
 const room=page==='walk'?sample(q,undefined,true):r;if(room!==r)viewWindow(room,q);scene.add(room,lightsArt(pendants));spots(scene,pendants);sky.intensity=1.24;sun.intensity=.72;light(7)
 if(page==='walk'){
 const c=new T.PerspectiveCamera(73,ratio,.05,110)
 c.position.set(-1.28,1.61,2.52);c.lookAt(.24,1.08,-1.2)
 renderer.setSize(innerWidth,innerHeight,false);renderer.render(scene,c)
 $('footer').innerHTML='<button>W A S D &nbsp; Move · Drag to look</button><button id="go">Exit walk</button>'
 }else{
 canvas.style.cssText='top:14%;height:68%;left:0;width:74%'
 frame(13.45,-.61,.54,new V(0,1.13,0))
 $('main').innerHTML='<div class="rail"><button class="pick">Sola 60　　　　⌄</button><p>Pendant · $980</p><button class="on">Light</button><button>Position</button><button>Aim</button><p>Brightness　　 75%</p><input type=range value=75><p>Temperature　 2700 K</p><input type=range value=18><p>Technical Details　　　 ＋</p></div>'
 $('aside').innerHTML='<button>← Areas</button> <button>Walk ↗</button> <button>Sunset ⌄</button>'
 $('footer').innerHTML='<button class="on">Lighting</button><button>Furniture</button>　Sola 60 ＋　 Sola 80 ＋　 Vela ＋　 Arco ＋　 Teca ＋　 Lume ＋'
 }
 }
}
window.ready=true