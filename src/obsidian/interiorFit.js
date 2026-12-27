import {concrete,linen,pile,powder,steel,veneer} from './finishLibrary'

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
 // The perimeter shadow gap is kept clear of the wall crowns. The
 // enclosed return at the corridor end hides the edge of the soffit.
 if(!q.open){
   for(const s of [-1,1]){
     run(edge,s*(W-.296),3.205,mid,.074,.068,depth-.41)
     run('#d5cfc0',s*(W-.338),3.191,mid,.018,.097,depth-.41)
   }
   run(edge,0,3.207,D-.257,q.w-.71,.066,.097)
   run('#c7bead',0,3.173,D-.268,q.w-.78,.012,.018)
 }
 if(office){
   const banks=Math.max(2,Math.round(q.w/(study(q)?3.54:2.86)))
   const pitch=(q.w-.9)/banks
   for(let j=0;j<banks;j++){
     const x=pitch*(j-(banks-1)/2),w=pitch-.164
     const slats=study(q)||((seed+j)%4===0)
     // A shallow dark plenum and an acoustical infill. A narrow continuous
     // recessed track separates adjoining rafts.
     run('#565653',x,3.199,mid,w-.057,.087,depth-1.071)
     if(slats){
       const boards=Math.ceil(w/.104),module=w/boards
       for(let i=0;i<boards;i++){
         const timber=(i+seed)%5===0?veneer('#b3916e'):oak
         run(timber,x-w/2+module*(i+.5),3.146,mid,module-.018,.021,depth-1.04)
       }
     }else{
       const rows=depth>5?4:3,step=(depth-1.04)/rows
       for(let r=0;r<rows;r++){
         const z=mid+(r-(rows-1)/2)*step
         run(linen('#d8d6ce'),x,3.138,z,w,.038,step-.008)
       }
     }
     const u=x+w*.5+.067
     run(edge,u,3.175,mid,.101,.136,depth-1.09)
     run(light,u,3.103,mid,.042,.009,depth-1.27)
   }
   return
 }
 if(q.type==='meeting'){
   const span=q.w-.81,rows=board?5:3+(seed%2),pitch=(depth-.87)/rows
   const bays=Math.ceil(span/2.5),bay=span/bays
   for(let j=0;j<rows;j++){
     const z=mid+(j-(rows-1)/2)*pitch
     run(edge,0,3.206,z,span-.065,.09,pitch-.085)
     for(let i=0;i<bays;i++){
       run(linen(board?'#c6b7a0':'#dedbd2'),(i-(bays-1)/2)*bay,3.147,z,bay-.008,.067,pitch-.059)
     }
     if(j===rows-1)continue
     run(edge,0,3.175,z+pitch/2,span-.012,.116,.05)
     run(light,0,3.114,z+pitch/2,span*.71,.008,.021)
   }
   for(const s of [-1,1]){
     run(board?wood:oak,s*(span*.5+.016),3.168,mid,.033,.125,depth-.87)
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
 const x=-q.w/2+.154,span=Math.min(depth-1.42,3.54)
 const frame=study(q)?wood:oak
 const b=(c,u,y,z,h,w,d)=>k.box(c,x+u,y,mid+z,d,h,w)
 // Narrow timber picture rail, cork pinning field and a flush enamel leaf.
 const field=span*(study(q)?.39:.57),end=span-field
 const sign=seed%2?1:-1
 b(edge,0,1.595,0,1.396,span+.036,.04)
 b(linen('#aa9982'),.029,1.595,-sign*end/2,1.372,field-.009,.021)
 b(powder('#e9e9df'),.031,1.595,sign*field/2,1.372,end-.008,.021)
 for(const s of [-1,1]){
   b(frame,.022,1.595,s*(span*.5+.016),1.436,.033,.066)
   b(frame,.02,1.595+s*.701,0,.03,span,.06)
 }
 b(trim,.051,.966,sign*field*.5,.014,end-.097,.059)
 for(let i=0;i<3;i++)b(i===2?tones[3]:edge,.063,.982,sign*field*.5-.259+i*.18,.015,.136,.014)
 // A single pinned drawing and material samples. Keep sheets to A3/A4
 // rather than repeating oversized identical cards on every wall.
 const at=-sign*end/2,y=1.712+Math.sin(seed)*.073
 const plan=at-sign*.183
 b('#f0eadc',.042,y,plan,.42,.594,.005)
 for(const s of [-1,1]){
   b('#656456',.046,y+s*.12,plan,.007,.493,.003)
   b('#656456',.046,y,plan+s*.244,.24,.007,.003)
   b(trim,.047,y+.185,plan+s*.252,.018,.018,.008)
 }
 b('#878272',.046,y+.037,plan-sign*.065,.165,.006,.003)
 b('#878272',.046,y+.027,plan-sign*.154,.006,.179,.003)
 b('#968f7c',.046,y-.164,plan+.136,.013,.204,.003)
 for(let i=0;i<3;i++){
   const z=at+sign*(.259+.037*i)
   b([oak,linen(tones[1]),wood][i],.046+i*.007,y+.11-i*.137,z,.187,.178,.009)
   b(trim,.054+i*.007,y+.186-i*.137,z,.014,.014,.008)
 }
}

export function feltWall(k,q,mid,depth){
 const seed=variation(q),board=q.name==='Boardroom'
 const x=-q.w/2+.151,span=depth-.52,n=Math.ceil(span/(board?.74:.97)),bay=span/n
 const tint=['#8b978e','#a09e96','#ae9a85','#9a8b7f','#879599'][seed%5]
 k.box(edge,x,1.587,mid,.033,2.664,span)
 const rail=board?1.071:.961
 for(let j=0;j<n;j++){
   const z=mid+bay*(j-(n-1)/2)
   // Flat cut veneer below, deep felt above. The shadow line at the
   // junction runs at a consistent height across the entire room.
   k.box(board?wood:oak,x+.029,(rail+.268)/2,z,.028,rail-.268,bay-.005)
   k.box(pile(board?'#8a7762':tint),x+.031,(rail+2.931)/2,z,.031,2.869-rail,bay-.008)
   if(board||j===seed%n)for(const s of [-1,1]){
     k.box(board?wood:linen('#ccc1ac'),x+.053,1.935,z+s*(bay*.5-.033),.018,1.791,.019)
   }
 }
 k.box(trim,x+.034,rail+.01,mid,.027,.014,span)
 k.box(board?wood:oak,x+.036,2.941,mid,.103,.069,span)
 k.box('!#ffebc8',x+.066,2.903,mid,.018,.009,span-.065)
}

export function wallLining(k,q,mid,depth){
 const seed=variation(q),office=q.type==='office',board=q.name==='Boardroom'
 const x=q.w/2-.15,span=depth-.29
 const count=Math.ceil(span/(office?1.19:library(q)?.79:1.04)),pitch=span/count
 const quiet=office&&!study(q)
 const stone=q.type==='gallery'&&!library(q)
 k.box(edge,x,1.585,mid,.031,2.681,span)
 for(let j=0;j<count;j++){
   const z=mid+pitch*(j-(count-1)/2),accent=(j+seed)%4===1
   const c=board?wood:library(q)?oak:quiet?linen(accent?'#bdb9ac':'#c3c0b4'):
     stone?concrete('#c7bcac'):veneer(accent?'#997354':'#a17a59')
   k.box(c,x-.028,1.582,z,.029,2.658,pitch-.006)
   if(accent||board){
     const at=z+pitch*.5-.029
     k.box(trim,x-.045,1.584,at,.01,2.657,.006)
   }
   if((board||library(q))&&(j===0||j===count-1)){
     for(let i=0;i<8;i++)k.box(wood,x-.052,1.586,z+(i-3.5)*.064,.021,2.652,.044)
   }
 }
 // Recessed linear washer within a two-piece timber pelmet.
 k.box(wood,x-.012,3.097,mid,.123,.255,span)
 k.box(edge,x-.023,2.945,mid,.088,.054,span)
 k.box('!#ffe8c7',x-.037,2.915,mid,.021,.008,span-.048)
 k.box(board?wood:oak,x-.069,2.938,mid,.012,.078,span)
}
