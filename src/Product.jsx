import React,{useId} from 'react'
import {products} from './model'
export default function Product({id,line=false}){
 const k=useId().replaceAll(':','')
 const p=products[id],f=s=>line?'none':'url(#'+k+s+')'
 const wire='#292521',gold=f('brass'),opal=f('opal')
 const x=line?71:90
 const [left,right,top,bottom]=[[19,123,50,96],[11,131,48,98],[40,102,37,94],[74,115,9,100],[62.5,79.5,26,86],[38.5,103.5,16,99]][id]
 return <svg className="product" aria-hidden="true" viewBox="0 0 180 128">
 <defs>
 <linearGradient id={k+'brass'}><stop stopColor="#472109"/><stop offset=".23" stopColor="#bd7535"/><stop offset=".4" stopColor="#ffeab8"/><stop offset=".56" stopColor="#cb8133"/><stop offset=".84" stopColor="#733608"/><stop offset="1" stopColor="#a76422"/></linearGradient>
 <radialGradient id={k+'opal'} cy=".58" r=".6"><stop stopColor="#fffef9"/><stop offset=".68" stopColor="#fff2df"/><stop offset="1" stopColor="#ffd4aa"/></radialGradient>
 <linearGradient id={k+'black'}><stop stopColor="#141416"/><stop offset=".36" stopColor="#494746"/><stop offset=".72" stopColor="#161515"/><stop offset="1" stopColor="#2b2521"/></linearGradient>
 <radialGradient id={k+'light'}><stop stopColor="#ffba6f" stopOpacity=".8"/><stop offset=".7" stopColor="#ffd4ac" stopOpacity=".32"/><stop offset="1" stopColor="#ffd4ac" stopOpacity="0"/></radialGradient>
 </defs>
 <g transform={'translate('+x+' 0) scale('+(line?.71:1)+' '+(line?.87:1)+')'} stroke={line?'#151515':'none'} strokeWidth={line?1.5:0}>
 {id<3&&<><path d="M0 0V60" stroke={wire} strokeWidth="1.6"/><rect x="-7" y="46" width="14" height="27" fill={id===2?f('black'):gold}/></>}
 {id<2&&<>{!line&&<ellipse cy="84" rx="90" ry="43" fill={f('light')} opacity=".48"/>}<ellipse cy="84" rx={id?85:73} ry={id?29:26} fill={opal}/></>}
 {id===2&&<><path d="M-9 42L-43 103Q0 112 43 103L9 42Z" fill={f('black')}/><ellipse cy="103" rx="42" ry="5" fill={opal}/></>}
 {id===3&&<><path d="M-59 111V60C-59 -6 33 -12 33 51" stroke={wire} strokeWidth="2.6" fill="none"/><rect x="-73" y="109" width="28" height="6" rx="2" fill={f('black')}/><path d="M4 64C6 27 60 27 62 64Z" fill={f('black')}/><ellipse cx="33" cy="64" rx="29" ry="3" fill={opal}/></>}
 {id===4&&<>{!line&&<><ellipse cy="29" rx="39" ry="39" fill={f('light')}/><ellipse cy="99" rx="39" ry="39" fill={f('light')}/></>}<rect x="-12" y="30" width="24" height="68" rx="2" fill={gold}/><ellipse cy="98" rx="12" ry="2" fill={opal}/></>}
 {id===5&&<><rect x="-18" y="59" width="36" height="55" rx="3" fill={gold}/><path d="M-46 65A46 46 0 0 1 46 65Z" fill={opal}/></>}
 </g>
 {line&&<g fontSize="12" fontWeight="600" fill="currentColor"><path d={'M'+left+' 102v8m0-4H'+right+'m0 -4v8M134 '+top+'h8m-4 0V'+bottom+'m-4 0h8'} stroke="currentColor"/><text x={(left+right)/2} y="125" textAnchor="middle">Ø {p.width}</text><text x="143" y={(top+bottom)/2+4}>{p.height}</text></g>}
 </svg>
}