// Original field maple spray atlas. Run from repository root with Node and sharp.
// Local XY is right/up in the card, positive Z toward the viewer. Units = 96 cm.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const dir = 'evidence/realism/05'
await mkdir(dir, {recursive:true})
const tile = 1024, N = tile*2, T = 192
const {sin, cos, hypot, min, max, floor, round, PI} = Math
const rgba = Buffer.alloc(N*N*4), normal = Buffer.alloc(N*N*3), transmission = Buffer.alloc(N*N)
const depth = new Float32Array(N*N), samples = new Uint8ClampedArray(N*N*7)
const clamp = t => min(1,max(0,t))
const mix = (a,b,t) => a+(b-a)*t
const edges = [[0,.07],[.18,.37],[.42,.49],[.75,.49],[1,.29]]
function clearance(x,y) {
  let d = min(y,1-y)
  for(let i=1;i<edges.length;i++){
    const [v,w] = edges[i-1], slope = (edges[i][1]-w)/(edges[i][0]-v)
    d = min(d, (w+slope*(y-v)-Math.abs(x))/hypot(1,slope))
  }
  return d
}
let seed
function rand(){ seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 }
const range = (a,b) => mix(a,b,rand())

// Rounded basal lobes and two gently scalloped lateral lobes on either side.
const half = [[0,0],[.09,-.065],[.25,-.05],[.32,.01],[.4,.05],[.44,.2],[.29,.21],[.21,.29],
  [.39,.3],[.5,.4],[.47,.45],[.56,.59],[.4,.59],[.36,.66],[.26,.62],[.16,.5],
  [.155,.66],[.215,.8],[.13,.79],[.08,.94],[0,1]]
let path = [...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])]
for(let i=0;i<2;i++) path=path.flatMap(([x,y],j)=>{
  const [u,v] = path[(j+1)%path.length]
  return [.25,.75].map(t=>[mix(x,u,t),mix(y,v,t)])
})
const veins = [[0,0,0,1,.009]]
for(const s of [-1,1]){
  veins.push([0,0,s*.53,.57,.008],[0,0,s*.42,.16,.007])
  for(const [x,y,a,b] of [[0,.39,.18,.77],[0,.58,.1,.84],[0,.74,.075,.94],
    [.14,.15,.35,.32],[.27,.29,.49,.42],[.25,.27,.35,.65],[.16,.06,.31,.012],[.26,.1,.42,.056]])
    veins.push([s*x,y,s*a,b,.0045])
}
function texture(i){
  const x = (i%T+.5)/T*1.2-.6, y = (floor(i/T)+.5)/T*1.2-.1
  let inside = false
  path.forEach(([u,v],j)=>{
    const [a,b]=path[(j+1)%path.length]
    if ((v>y)!=(b>y) && x < u+(a-u)*(y-v)/(b-v)) inside=!inside
  })
  if(!inside) return -1
  let value = 0
  for(const [u,v,a,b,r] of veins){
    const t=clamp(((x-u)*(a-u)+(y-v)*(b-v))/((a-u)**2+(b-v)**2))
    value=max(value,1-hypot(x-mix(u,a,t),y-mix(v,b,t))/(r*(1.55-t)))
  }
  return value
}
const template = Float32Array.from({length:T*T},(_,i)=>texture(i))
function put(i,z,r,g,b,nx,ny,nz,tr){
  if(depth[i]>=z) return
  depth[i]=z
  const p=i*7, f=127/hypot(nx,ny,nz)
  samples[p]=r; samples[p+1]=g; samples[p+2]=b
  samples[p+3]=128+nx*f; samples[p+4]=128+ny*f; samples[p+5]=128+nz*f
  samples[p+6]=tr
}
function twig([x,y,z],[a,b,c],r,end,petiole=false){
  const dx=a-x, dy=b-y, len=hypot(dx,dy)
  if(len<.00001) return
  for(let j=floor(N*(min(y,b)-r));j<N*(max(y,b)+r);j++){
    for(let k=floor(N*(min(x,a)+.5-r));k<N*(max(x,a)+.5+r);k++){
      const u=(k+.5)/N-.5-x, v=(j+.5)/N-y
      const t=clamp((u*dx+v*dy)/(len*len)), radius=mix(r,end,t)
      if(hypot(u-t*dx,v-t*dy)>radius) continue
      const h=(dx*v-dy*u)/len/radius, shade=1-h*h*.28
      put(j*N+k,mix(z,c,t)+radius*shade,98*shade,(petiole?100:75)*shade,46*shade,
        -h*dy/len,h*dx/len,shade,petiole?60:5)
    }
  }
}

let sizes,variant
function blade(p,angle,tone){
  const length=range(.055,.098)/.96
  const tilt=range(-.94,.94), roll=range(-1.03,1.03)
  const ca=cos(angle), sa=sin(angle), ct=cos(tilt), st=sin(tilt), cr=cos(roll), sr=sin(roll)
  const dx=ca*cr-sa*st*sr, dy=-sa*cr-ca*st*sr, dz=ct*sr
  const ex=sa*ct, ey=ca*ct, ez=st
  const nx=dy*ez-dz*ey, ny=dz*ex-dx*ez, nz=dx*ey-dy*ex
  const stalk=range(.018,.04)
  const x=p[0]+sa*stalk, y=p[1]+ca*stalk, z=p[2]+stalk*st
  let l=1,r=-1,b=1,h=0
  for(const [u,v] of path){
    const a=x+length*(dx*u+ex*v), c=y+length*(dy*u+ey*v)
    if(clearance(a,c)<.013) return
    l=min(l,a); r=max(r,a); b=min(b,c); h=max(h,c)
  }
  sizes.push(length*96)
  twig(p,[x,y,z],.00115,.00074,true)
  const light=range(.77,1.13)*(.86+.18*y+z*.55), gold=range(-7,12)+tone
  const fold=range(-.26,.29), bend=range(-.23,.26), phase=range(0,PI*2)
  for(let j=floor(b*N);j<h*N;j++) for(let k=floor((l+.5)*N);k<(r+.5)*N;k++){
    const a=((k+.5)/N-.5-x)/(length*nz), c=((j+.5)/N-y)/(length*nz)
    const u=a*ey-c*ex, v=dx*c-dy*a
    if(Math.abs(u)>=.6 || v<-.1 || v>=1.1) continue
    const vein=template[floor((v+.1)*T/1.2)*T+floor((u+.6)*T/1.2)]
    if(vein<0) continue
    const i=j*N+k, zz=z+length*(dz*u+ez*v)
    if(depth[i]>=zz) continue
    const wave=sin(v*14+phase+Math.abs(u)*4)
    const du=Math.sign(u)*(fold+.08*wave), dv=bend*(2*v-1)+.14*Math.abs(u)*cos(v*14+phase)
    const value=light*(.95+v*.11+wave*.036+range(-.045,.045))
    put(i,zz,(66+gold)*value+vein*49,(102+gold*.55)*value+vein*34,(43-gold*.18)*value+vein*15,
      nx-du*dx-dv*ex,ny-du*dy-dv*ey,max(.12,nz-du*dz-dv*ez),184+gold+value*26-vein*53)
  }
}

function branch(start,end,count,width,main=false){
  let p=start
  const heading=Math.atan2(end[0]-start[0],end[1]-start[1])
  const tone=range(-7,10)
  for(let n=1;n<=count;n++){
    const t=(n+(main && n<count ? range(-.28,.28) : 0))/count
    const q=start.map((v,i)=>mix(v,end[i],t)+(n===count?0:(main&&i===0?range(-.026,.026):range(-.014,.014))))
    if(clearance(q[0],q[1])<.015) break
    twig(p,q,mix(width,.0013,t-1/count),mix(width,.0013,t))
    p=q
    for(const s of [-1,1]){
      if(main){
        if(n>1 && rand()<.78) blade(p,s*range(.12,.85),tone)
        const gap=variant<2?(n===3+variant&&s===1):n===4&&s===-1
        if(gap)continue
        const reach=variant<2?range(.115,.36):range(.21,.407)
        const span=reach*(1-.64*t**3)*(s===1&&variant===0?.73:1)
        const dest=[p[0]+s*span,p[1]+range(.05,.285)*(1-.47*t),p[2]+range(-.06,.06)]
        branch(p,dest,span<.195?3:5,.0033)
      } else {
        const angle=heading+s*range(.67,1.42)
        blade(p,angle,tone)
        if(rand()<(variant<2?.37:.64)){
          const len=range(.061,.144)
          const b=[p[0]+sin(angle)*len,p[1]+cos(angle)*len,p[2]+range(-.055,.055)]
          if(clearance(b[0],b[1])<.03) continue
          twig(p,b,.0018,.001)
          for(const d of [-1,1]) blade(b,angle+d*range(.44,1.35),tone)
        }
      }
    }
  }
}

function bake(id){
  variant=id
  seed=84955+id*71513
  sizes=[]
  depth.fill(-Infinity)
  branch([0,.02,0],[range(-.1,.1),range(.814,.88),.01],[5,6,7,8][id],.006,true)
  const offset=(id%2)*tile+floor(id/2)*tile*N
  const queue=new Int32Array(tile*tile), reached=new Uint8Array(tile*tile)
  let first=0,last=0,area=0,margin=1
  const sum=new Float32Array(7)
  for(let y=0;y<tile;y++) for(let x=0;x<tile;x++){
    const p=(y*2)*N+x*2, dest=offset+(tile-1-y)*N+x
    sum.fill(0)
    let count=0
    for(const i of [p,p+1,p+N,p+N+1]){
      if(depth[i]===-Infinity) continue
      count++
      for(let j=0;j<7;j++) sum[j]+=samples[7*i+j]
    }
    normal[dest*3]=normal[dest*3+1]=128
    normal[dest*3+2]=255
    if(!count) continue
    area+=count/4
    margin=min(margin,clearance((x+.5)/tile-.5,(y+.5)/tile))
    for(let j=0;j<3;j++){
      rgba[dest*4+j]=round(sum[j]/count)
      normal[dest*3+j]=round(sum[j+3]/count)
    }
    rgba[dest*4+3]=round(count*255/4)
    transmission[dest]=round(sum[6]/count)
    queue[last++]=y*tile+x
    reached[y*tile+x]=1
  }
  // Extend channels through transparent texels without bleeding between tiles.
  for(let layer=0;layer<24;layer++){
    const stop=last
    while(first<stop){
      const p=queue[first++], x=p%tile, y=floor(p/tile), src=offset+(tile-1-y)*N+x
      for(const d of [-1,1,-tile,tile]){
        const next=p+d
        if(next<0||next>=tile*tile||reached[next]||(x===0&&d===-1)||(x===tile-1&&d===1)) continue
        reached[next]=1
        queue[last++]=next
        const dst=src+(Math.abs(d)===1?d:-2*d)
        for(let j=0;j<3;j++){
          rgba[dst*4+j]=rgba[src*4+j]
          normal[dst*3+j]=normal[src*3+j]
        }
        transmission[dst]=transmission[src]
      }
    }
  }
  console.log({tile:id,leaves:sizes.length,cm:[min(...sizes),max(...sizes)],coverage:area/(tile*tile),clearancePx:margin*tile})
  if(margin<.01) throw Error('Atlas edge clearance failed')
}
for(let id=0;id<4;id++) bake(id)
for(const [name,data,channels] of [['crown',rgba,4],['normal',normal,3],['transmission',transmission,1]]){
  const image=sharp(data,{raw:{width:N,height:N,channels}})
  if(channels===1) image.toColourspace('b-w')
  await image.png().toFile(dir+'/maple-'+name+'.png')
}
