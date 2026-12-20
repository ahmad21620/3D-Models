export const products=[
['Sola 60','Pendant',980,600,240,'Opaline glass / Brass',2400,24],
['Sola 80','Pendant',1180,800,285,'Opaline glass / Brass',3200,32],
['Vela','Pendant',680,420,360,'Lacquered steel',1450,16],
['Arco','Floor',980,400,1650,'Bronze / Steel',1550,18],
['Teca','Wall',520,100,320,'Brushed brass',960,12],
['Lume','Table',750,350,380,'Opaline glass / Brass',850,10]
].map(([name,type,price,width,height,material,lm,w],id)=>({name,type,price,width,height,material,lm,w,id}))
export const rooms=[['Lake House','Living room','living'],['Casa Terra','Dining room','dining'],['Villa Rosa','Bedroom','bed']]
export const times=['Sunrise','Day','Sunset','Night']
export const money=n=>'$'+n.toLocaleString('en-US')
export const sum=scene=>scene.lights.reduce((s,l)=>s+products[l.p].price,0)
export const uid=()=>crypto.randomUUID()
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
export const make=(p,x,z,y=1.98,b=75,k=2700,a=0)=>({id:uid(),p,x,y,z,b,k,a,on:true})
export const initial=(room=0)=>{
 const lights=[
 [make(0,0,.18),make(3,-1.92,-.38,1.56,80),make(4,2.38,1.52,1.97,85)],
 [make(2,-.68,0,1.9,85),make(2,.68,0,1.9,85),make(4,2.38,1.58,1.95)],
 [make(1,.25,.15,2.22,55),make(5,-1.56,-1.38,.54),make(5,1.56,-1.38,.54)]
 ][room]
 return {room,lights,selected:lights[0].id,time:2}
}
export const bounds=(l,r)=>{
 if(l.p===4)return {z:[-1.89,1.84],y:[1.24,2.56]}
 if(l.p===5)return [{x:[-.7,.7],z:[.02,.58]},{x:[-1.18,1.18],z:[-.42,.42]},{x:[-1.74,1.74],z:[-1.58,-1.22]}][r]
 return {x:l.p===3?[-1.95,1.96]:[-2.41+products[l.p].width/2000,2.23-products[l.p].width/2000],z:l.p===3?[-1.73,1.86]:[-1.86+products[l.p].width/2000,2.14-products[l.p].width/2000],...(l.p<3?{y:[1.22,2.56]}:{})}
}
export function place(l,r,patch){
 let q={...l,...patch}
 for(const [k,[min,max]] of Object.entries(bounds(l,r)))q[k]=+clamp(q[k],min,max).toFixed(3)
 if(q.p===4&&q.y<2.53&&q.z> -1.65&&q.z<.31){
 const stepping=Math.abs(l.z-q.z)<=.251
 q.z=stepping&&l.z===-1.65?.31:stepping&&l.z===.31?-1.65:q.z<-.67?-1.65:.31
 }
 if(q.p===5){
 q.y=[.41,.79,.54][r]
 if(r===2)q.x=Math.sign(q.x||1)*Math.max(1.46,Math.abs(q.x))
 }
 if(q.p===3){
 q.y=1.56
 const rects=[[[-1.79,1.89,-1.99,-.47],[-.61,1.30,-.39,.81],[.96,2.45,.32,1.75],[.21,1.09,1.02,1.93]],[[-1.31,1.95,-1.60,1.43]],[[-1.78,2.3,-2,.92],[-.79,1.56,.92,1.72]]][r]
 for(const [a,b,c,d] of rects)if(q.x>a&&q.x<b&&q.z>c&&q.z<d){
 const edges=[[a,q.z],[b,q.z],[q.x,c],[q.x,d]].filter(([x,z])=>x>=-1.95&&x<=1.96&&z>=-1.73&&z<=1.86)
 const dist=([x,z])=>Math.hypot(x-q.x,z-q.z)
 ;[q.x,q.z]=edges.sort((u,v)=>dist(u)-dist(v))[0]
 }
 }
 return q
}
// Check volume, mounting clearance and furniture before changing the bill.
export function canPlace(l,{lights,room}){
 const radius=t=>products[t.p].width/2000
 const near=(x,z,r)=>Math.hypot(l.x-x,l.z-z)<r
 if(l.p===5){
 if(room===0&&(near(-.107,.138,.26)||near(.31,.381,.29)||(l.x<-.155&&l.z>.13&&l.z<.558)))return false
 if(room===1&&(near(0,0,.26)||near(.55,0,.28)||[-1,0,1].some(x=>[-.337,.337].some(z=>near(x,z,.238)||near(x+.219,z,.126)))))return false
 }
 if(l.p===3&&l.x>1.91&&l.z<1.98)return false
 if(l.p<3&&room===1&&l.y<1.83&&near(0,0,radius(l)+.19))return false
 if(l.p<3&&room===0&&l.y<1.41&&near(-.107,.138,radius(l)+.11))return false
 return lights.every(t=>{
 if(t.id===l.id)return true
 if(l.p===4&&t.p===4)return Math.abs(l.z-t.z)>.145||Math.abs(l.y-t.y)>.39
 const clearance=radius(l)+radius(t)+.03
 if(l.p===3&&t.p===3&&near(t.x,t.z,.46))return false
 if(l.p<3&&t.p<3)return !near(t.x,t.z,clearance)
 const tall=t=>t.p<3?.2:t.p===5?.21:.18
 if(Math.abs(unit(l)-unit(t))>tall(l)+tall(t))return true
 return !near(t.x,t.z,clearance)
 })
}
export function add(scene,p){
 const {lights,room}=scene
 if(lights.length>=maxLights)return scene
 let coordinates=p===4?[[2.38,-1.8],[2.38,1.48],[2.38,.66]]:p===5?[[.61,.14],[-.68,.105],[-.61,.58],[.62,.56],[-.56,0],[1,0],[-1.56,-1.38],[1.56,-1.38]]:p===3?[[-1.95,.4],[1.68,-.64]]:[[-1.02,.28],[1.08,-.32],[0,0]]
 let lamp=make(p,0,0,p===4?1.86:1.98)
 for(let i=0;i<100;i++) coordinates.push([((i*37)%99-49)/24,((i*23)%97-48)/28])
 if(p===4)for(let y of [2.55,1.38,1.86])for(let i=0;i<24;i++)coordinates.push([2.38,-1.86+.16*i,y])
 if(p===5)for(let x=-1.2;x<=1.2;x+=.05)for(let z=-.42;z<=.58;z+=.05)coordinates.push([x,z])
 for(const [x,z,y=lamp.y] of coordinates){
 lamp=place(lamp,room,{x:p===4?2.38:x,y,z})
 if(canPlace(lamp,scene))return {...scene,lights:[...lights,lamp],selected:lamp.id}
 }
 return scene
}
export const remove=(scene,id)=>{
 const lights=scene.lights.filter(l=>l.id!==id)
 return {...scene,lights,selected:scene.selected===id?lights.at(-1)?.id:nullSafe(scene.selected)}
}
const nullSafe=x=>x??null
export const unit=(l)=>l.p===5?l.y+.23:l.y
export const maxLights=16
