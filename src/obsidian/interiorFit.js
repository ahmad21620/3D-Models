import {linen,pile,powder,steel,veneer} from './finishLibrary'

const trim=steel('#b79973'),edge=powder('#343638'),oak=veneer('#b58a62'),wood=veneer('#744834')
const palettes=[
 ['#304b50','#617d77','#c5c6b6','#c08456'],
 ['#505762','#8e9291','#e0d9ce','#8d5333'],
 ['#484336','#948e70','#d6c6a9','#88503f'],
 ['#483738','#856156','#ceb89e','#b89154'],
 ['#283949','#526579','#a9b5b4','#bf7c54']
]
const variation=q=>q.i*17+Number(q.key.split('-')[1])*7
const study=q=>/Study|Directors|Quiet|Concierge|Security/.test(q.name)
const library=q=>/Reading|Library/.test(q.name)

// Cut linear runs around actual pendant anchors, including both suspension
// points of the garage luminaire. Coordinates remain local to the room.
export function ceilingKit(k,q,lights){
 const keep=[]
 for(const l of lights){
   if(l.p>=3)continue
   const gap=l.y>2.65?.32:.135
   if(q.type==='garage'&&l.p===1){
     for(const s of [-1,1])keep.push([l.x+s*.51,l.z,gap])
   }else keep.push([l.x,l.z,gap])
 }
 return (color,x,y,z,w,h,d)=>{
   const along=w>=d,mid=along?x:z,len=along?w:d
   const runs=[[mid-len/2,mid+len/2]]
   for(const [u,v,r] of keep){
     if(Math.abs(x-u)>w/2+r||Math.abs(z-v)>d/2+r)continue
     const c=along?u:v
     for(let i=runs.length-1;i>=0;i--){
       const [a,b]=runs[i]
       if(c-r>=b||c+r<=a)continue
       runs.splice(i,1)
       if(c-r>a+.04)runs.push([a,c-r])
       if(c+r<b-.04)runs.push([c+r,b])
     }
   }
   for(const [a,b] of runs){
     const t=(a+b)*.5
     k.box(color,along?t:x,y,along?z:t,along?b-a:w,h,along?d:b-a)
   }
 }
}

export function fittedCeiling(run,q,rear){
 const seed=variation(q),W=q.w/2,D=q.d/2,mid=(D+rear)/2,depth=D-rear
 const office=q.type==='office',board=q.name==='Boardroom'
 const light=office&&!study(q)?'!#fffaf1':'!#ffe4bb'
 if(q.type==='forum'){
   // Reflectors float above the seating banks, leaving the central aisle open.
   for(const sign of [-1,1]){
     const x=sign*W*.502,w=W-1.42
     for(let i=0;i<6;i++){
       const z=-D+.99+i*(depth-1.98)/5
       const y=2.901+.049*i
       run(edge,x,(y+3.26)/2,z,w-.28,3.26-y,.13)
       run(pile(i%2?'#844832':'#603733'),x,y,z,w,.083,.753)
       run(wood,x,y-.016,z-.383,w,.081,.021)
       run('!#ffcc89',x,y-.051,z+.292,w-.22,.024,.038)
     }
   }
   return
 }
 if(q.type==='bike'||q.type==='service'||q.type==='garage'){
   const lane=q.type==='garage',z=D-.52
   for(const s of [-1,1]){
     run(s<0?powder('#a85839'):steel('#8e989c'),0,3.159,z+s*.147,q.w-.34,.074,.075)
   }
   for(let j=-W+.55;j<W-.3;j+=2.45){
     run(edge,j,3.102,z,.047,.046,.452)
     run('#9da4a0',j,3.187,z,.022,.13,.025)
   }
   if(!lane){
     for(const s of [-1,1]){
       run(edge,s*(W-.54),3.14,mid-.3,.182,.098,depth-1.25)
       run('#adb7b6',s*(W-.54),3.084,mid-.3,.098,.024,depth-1.27)
     }
     if(q.i!==0)for(let x=-W+1.57;x<W-.94;x+=2.63){
       run(edge,x,3.18,mid-.3,.169,.087,depth-1.45)
       run('!#f6fcff',x,3.128,mid-.3,.092,.02,depth-1.55)
     }
   }
   return
 }
 if(office){
   const banks=Math.max(2,Math.round(q.w/(study(q)?3.54:2.86)))
   const pitch=(q.w-.9)/banks,blades=4+seed%3
   for(let j=0;j<banks;j++){
     const x=pitch*(j-(banks-1)/2),w=pitch-.25
     for(const sign of [-1,1]){
       const z=mid+sign*(depth/2-.86)
       run(edge,x,3.198,z,w,.09,.062)
       run(steel('#a7a5a0'),x,3.147,z,w-.15,.019,.045)
     }
     for(let i=0;i<blades;i++){
       const u=x+w*((i+.5)/blades-.5)
       const h=.085+.023*((seed+i)%3)
       run(study(q)?oak:linen(i%2?'#babcb4':'#d7d9d4'),u,3.151-h/2,mid,.066,h,depth-1.04)
     }
     const u=x+w*.5
     run(edge,u,3.093,mid,.083,.128,depth-1.24)
     run(light,u,3.022,mid,.051,.016,depth-1.34)
   }
   return
 }
 if(q.type==='meeting'){
   const span=q.w-.81,rows=board?5:3+(seed%2),pitch=(depth-.87)/rows
   for(let j=0;j<rows;j++){
     const z=mid+(j-(rows-1)/2)*pitch
     run(edge,0,3.206,z,span-.19,.09,pitch-.17)
     run(linen(board?'#baa891':'#d4d2c8'),0,3.147,z,span,.067,pitch-.083)
     if(j===rows-1)continue
     run(board?wood:edge,0,3.173,z+pitch/2,span-.07,.122,.066)
     run(light,0,3.109,z+pitch/2,span*.7,.013,.024)
   }
   return
 }
 // Aiming slots follow the display wall or the rear art hanging rail.
 const gallery=q.type==='gallery'
 const count=Math.floor((gallery?q.w:depth)/1.52)
 for(const s of [-1,1]){
   const x=s*(W-.62),z=mid+s*(depth/2-.75)
   if(gallery)run(edge,0,3.185,z,q.w-.86,.09,.092)
   else run(edge,x,3.185,mid,.092,.09,depth-.76)
   for(let i=0;i<count;i++){
     const t=((i+.5)/count-.5)*(gallery?q.w-.93:depth-.8)
     const u=gallery?t:x,v=gallery?z:mid+t
     run(trim,u,3.087,v,.102,.127,.102)
     run(light,u,3.018,v,.074,.013,.074)
   }
 }
}

export function pinboard(k,q,mid,depth){
 const seed=variation(q),tones=palettes[seed%palettes.length]
 const x=-q.w/2+.154,n=study(q)?3:4+seed%2
 const span=Math.min(depth-.96,3.84),bay=span/n
 k.box(edge,x,1.58,mid,.04,1.55,span+.036)
 k.box(trim,x+.034,.817,mid,.061,.029,span+.058)
 for(let j=0;j<n;j++){
   const z=mid+(j-(n-1)/2)*bay
   const dry=j===(seed%n)
   k.box(dry?powder('#e9e9df'):pile(tones[(j+seed)%3]),x+.029,1.58,z,.021,1.507,bay-.014)
   if(dry){
     for(let i=0;i<4;i++)k.box(tones[i],x+.048,1.41+i*.127,z+.079-i*.027,.014,.017,bay*(.32+i*.091))
     continue
   }
   // Pinned plans, material samples and folded tabs on a felt substrate.
   const y=1.69+.128*Math.cos(seed+j),u=z+bay*.052
   k.box('#f0eadc',x+.043,y,u,.009,.47,bay*.5)
   k.box(tones[0],x+.049,y+.17,u,.005,.03,bay*.411)
   for(let i=0;i<3;i++)k.box(tones[(i+seed)%4],x+.05,y-.046,u+(i-1)*bay*.142,.007,.262-.054*i,bay*.114)
   k.box(trim,x+.055,y+.215,u,.013,.023,.023)
   k.box(tones[3],x+.057,y-.221,u-bay*.21,.01,.14,.133)
 }
}

// Geometric felt tiles have individual returns. A continuous satin reveal
// holds the tile field clear of the skirting and ceiling trims.
export function feltWall(k,q,mid,depth){
 const seed=variation(q),board=q.name==='Boardroom',palette=palettes[seed%palettes.length]
 const x=-q.w/2+.151,span=depth-.52,n=Math.round(span/(board?.57:.72)),bay=span/n
 k.box(board?wood:edge,x,1.587,mid,.033,2.664,span)
 for(let j=0;j<n;j++){
   const z=mid+bay*(j-(n-1)/2),split=1.52+.42*Math.cos(seed+j*.86)
   for(let i=0;i<2;i++){
     const a=i?split:.383,b=i?2.798:split
     const d=.023+.009*((j+seed+i)%3)
     k.box(pile(palette[(j+seed+i)%3]),x+.016+d/2,(a+b)/2,z,d,b-a-.011,bay-.012)
     if(i&&board)k.box(trim,x+.019+d,b-.134,z,.009,.009,bay-.057)
   }
   if(board)k.box(wood,x+.037,1.59,z+bay*.5,.062,2.61,.024)
 }
 for(const y of [.34,2.835])k.box(trim,x+.028,y,mid,.048,.023,span)
}

export function wallLining(k,q,mid,depth){
 const seed=variation(q),office=q.type==='office',board=q.name==='Boardroom'
 const x=q.w/2-.15,span=depth-.29
 const count=Math.ceil(span/(office?1.19:library(q)?.64:.91)),pitch=span/count
 const tint=palettes[seed%palettes.length]
 k.box(edge,x,1.585,mid,.031,2.681,span)
 for(let j=0;j<count;j++){
   const z=mid+pitch*(j-(count-1)/2),accent=(j+seed)%3===1
   const c=board?wood:library(q)?oak:office&&!study(q)?linen(tint[accent?1:2]):veneer(accent?'#906542':'#a97a55')
   k.box(c,x-.028,1.582,z,.029,2.658,pitch-.014)
   if(accent||board){
     const at=z+pitch*.5-.036
     k.box(trim,x-.045,1.584,at,.01,2.657,.011)
     if(!office)k.box('!#ffe2b7',x-.046,1.594,at-.018,.008,2.377,.013)
   }
   if(board||library(q))for(let i=0;i<4;i++)k.box(wood,x-.052,1.586,z-pitch*.39+i*.042,.021,2.652,.023)
 }
 k.box(wood,x-.012,3.082,mid,.123,.285,span)
 k.box('!#ffe2b7',x-.036,2.932,mid,.046,.019,span-.048)
}
