import React,{useState,useEffect} from 'react'
import {plots} from './model'
import {outline,plans,names,levels} from './plans'
import {cores,roofBlocks,beds,ramp} from './access'
import {entry,rearPlane} from './enclosure'
import {mapTransform} from './site'
import './village-inset.css'

const polygon=i=>outline(i).map(v=>v.join(',')).join(' ')
const roads='M-54-28H54M-19-38V25M22-38V38M-21 9H54'
const stairLines=Array.from({length:9},(_,j)=>'M-2 '+(11+j*.75)+'h4').join('')
const entrance='translate('+entry.x+' '+entry.centre+')'
function Garage(){
 return <g transform={'translate('+ramp.foot+' '+ramp.z+')'}>
  <rect x="0" y={-ramp.half} width={ramp.head-ramp.foot} height={ramp.half*2} fill="#b3bfad"/>
  <path d="M0 -1.62H21M0 1.62H21M4 -1l1 1-1 1M9 -1l1 1-1 1M14 -1l1 1-1 1M19 -1l1 1-1 1" stroke="#385547" strokeWidth=".35" fill="none"/>
 </g>
}
function Village({trees,expanded}){
 return <>
  <g transform={mapTransform}>
   <path d="M-54-38H54V38H-54Z" fill="#a2c6cb"/>
   <path d="M-54 1H-51V28H-19V38M-54 6H-53V31H-22V38" fill="none" stroke="#dbe8df" strokeWidth=".36"/>
   <path d="M-54-38H54V38H-16V25H-48V-3H-54Z" fill="#d0d5bb" stroke="#748373" strokeWidth=".45"/>
   <path d="M-36 25H-29V32H-36Z" fill="#b69065" stroke="#725a44" strokeWidth=".36"/>
   <path d="M-36 26h7M-36 28h7M-36 30h7" stroke="#f6dbac" strokeWidth=".3"/>
   <path d={roads} stroke="#f8f2df" strokeWidth="4.65" fill="none"/>
   <path d={roads} stroke="#827f73" strokeWidth="3" fill="none"/>
   <path d={roads} stroke="#f5ebd7" strokeWidth=".28" strokeDasharray="1.8 1.3" fill="none"/>
   <rect x="-15" y="-24" width="35" height="28" fill="#e9dfc8" stroke="#a49a85" strokeWidth=".28"/>
   <path d="M6 -7.65H20" stroke="#fff9ef" strokeWidth="2"/>
   {plots.slice(1).map(([x,z])=><g key={x} transform={'translate('+x+' '+z+')'}>
    <rect x="-11.5" y="-8.5" width="23" height="17" fill="#e8dcc5" stroke="#9e9179" strokeWidth=".3"/>
    <path d="M-8-6.8H0V-3.8H8V5.8H0V2.8H-8Z" fill="#9e755a" stroke="#664d3f" strokeWidth=".5"/>
    <path d="M-8-2H0V1H8M0-3.8V2.8" stroke="#e8c1a0" fill="none" strokeWidth=".42"/>
   </g>)}
   <rect x="28.4" y="2" width="17.2" height="4" fill="#86babe" stroke="#f9f7ef" strokeWidth=".5"/>
   {trees?.map(([x,z,r],i)=><ellipse key={i} cx={x} cy={z} rx={.55+r*2} ry={.64+r*2} fill={i%2?'#708567':'#859574'} stroke="#516a54" strokeWidth=".21"/>)}
  </g>
  <polygon points={polygon(1)} fill="#655f53" stroke="#383732" strokeWidth=".7"/>
  <Garage/>
  <path transform={entrance} d="M7 -3H2L-2 0 2 3H7Z" fill="#24705d" stroke="#fff" strokeWidth=".9"/>
  {expanded&&<g transform={mapTransform} fontSize="3.04" paintOrder="stroke" stroke="#faf6ec" strokeWidth=".79" strokeLinejoin="round">
   <text x="-4" y="-11">{names[0]}</text>
   {plots.slice(1).map(([x,z],i)=><text key={x} x={x} y={z+.5}>{names[i+1]}</text>)}
   <text x="12" y="-17">Garage</text>
   <text x="12" y="-3">Entry</text>
   <text x="-32" y="36">Pier</text>
  </g>}
 </>
}

function Area({q,active,expanded,number}){
 const w=q.w/2,d=q.d/2,r=rearPlane(q)
 const turn=-q.a*180/Math.PI
 const open=q.open||q.type==='garage'
 const gap=open?w:.82
 const short=q.w<5.6?q.name.replace('Conference','Conf.').replace('Meeting','Mtg.'):q.name
 const words=short.split(' '),lines=words.length>1?[words.shift(),words.join(' ')]:words
 // Preserve the actual front opening and slope of the rear facade.
 return <g transform={'translate('+q.x+' '+q.z+') rotate('+turn+')'}>
  <path d={'M'+(-gap)+' '+d+'H'+(-w)+'V'+(r?.left??-d)+'L'+w+' '+(r?.right??-d)+'V'+d+'H'+gap}
   fill={active?'#ffc18a':q.open?'#e7e1d4':'#d8cdbb'} stroke={q.open?'#928c80':'#4a473f'} strokeWidth={q.open?.15:.31} strokeDasharray={q.open?'.7 .55':undefined}/>
  {!open&&<path d="M-.82 0v-1.64A1.64 1.64 0 0 1 .82 0" transform={'translate(0 '+d+')'} fill="none" stroke="#81786a" strokeWidth=".13"/>}
  {expanded&&!active&&(number?<text y=".84" fontSize="2.66" transform={'rotate('+(-turn)+')'}>{number}</text>:
    <g transform={'translate(0 '+(open?0:-.32)+')'+(turn<=-180?' rotate(180)':'')}>
   {lines.map((s,i)=><text key={i} y={(i-(lines.length-1)/2)*1.62+.49} fontSize={Math.min(1.53,(q.w-.45)/(.60*s.length))}>{s}</text>)}
   </g>)}
 </g>
}

function Floor({level,roof,inside,expanded,compact}){
 return <>
  <polygon points={polygon(level)} fill="#fffdf4" stroke="#38372f" strokeWidth=".55"/>
  {roof?roofBlocks.map(([x,z,w,d],i)=><rect key={i} x={x-w/2} y={z-d/2} width={w} height={d}
   fill={i<beds.length?'#94ac82':'#cec6b6'} stroke="#5d6654" strokeWidth=".18"/>):
   plans[level].map((q,i)=><Area key={q.key} number={compact?i+1:null} q={q} active={inside===q} expanded={expanded}/>)}
  {cores.map(x=><g key={x} transform={'translate('+x+' 0)'} fill="none" stroke="#454540">
   <path d="M-2.37 18V8.16H2.37V18" fill="#c6cec8" strokeWidth=".42"/>
   <path d={stairLines} strokeWidth=".16"/>
   <path d="M0 11V18" strokeWidth=".32"/>
   <path d={roof?'M1.1 11v6m-.7-.9.7.9.7-.9':'M-1.1 17v-6m-.7.9.7-.9.7.9'} strokeWidth=".33"/>
  </g>)}
  {level===0&&<Garage/>}
  {level===entry.level&&<g transform={entrance}>
   <path d="M0 -1.6V1.6" stroke="#fffdf4" strokeWidth="1.1"/>
   <path d="M-1 0H4M2.5 -1.35L4 0 2.5 1.35" fill="none" stroke="#176454" strokeWidth=".65"/>
   {expanded&&<text x="4" y="3.5" fontSize="1.9">Exit</text>}
  </g>}
  {expanded&&<g fontSize="1.8">
   {cores.map(x=><text key={x} x={x} y="10.35" fontSize={compact?2:1.29}>{compact?'S':'Stair'}</text>)}
   {!level&&<text x="59" y="13.04">Garage exit</text>}
   {roof&&<text x="22" y="10">Roof garden</text>}
  </g>}
 </>
}

export function VillageInset({mapRef,dial,outside,position,inside}){
 const [expanded,setExpanded]=useState(false)
 const narrow='(max-width:740px), (max-height:605px)'
 const [compact,resize]=useState(()=>matchMedia(narrow).matches)
 const toggle=React.useRef(null)
 useEffect(()=>{
   const media=matchMedia(narrow)
   const check=()=>resize(media.matches)
   media.addEventListener('change',check)
   return ()=>media.removeEventListener('change',check)
 },[])
 const level=position.i,roof=position.roof
 const label=outside?'Village':roof?'Roof garden':levels[level]
 const key=expanded&&compact&&!outside&&!roof
 const small=level===1||level===2
 const bounds=outside?'-80 -43 219 156':small?'-10 -2 70 51':'-2 -2 73 51'
 const scale=(outside?3:1)*(expanded?.53:1)
 useEffect(()=>{
  if(!expanded)return
  function collapse(e){
   if(e.key!=='Escape')return
   e.preventDefault()
   e.stopPropagation()
   setExpanded(false)
    toggle.current?.focus({preventScroll:true})
  }
  window.addEventListener('keydown',collapse,true)
  return ()=>window.removeEventListener('keydown',collapse,true)
 },[expanded])
 return <div className={'mapInset'+(expanded?' mapExpanded':'')+(key?' numbered':'')}>
  <button ref={toggle} type="button" aria-expanded={expanded} aria-controls="walkMap" aria-label={(expanded?'Collapse':'Expand')+' map · '+label} onClick={()=>setExpanded(!expanded)}>
   <span>{label}{expanded&&inside&&!roof&&!outside?' / '+inside.name:''}</span>
   {key&&<small className="keyHint">Index {String.fromCharCode(8595)}</small>}
   <span className="mapNorth" aria-hidden="true">↑ N</span>
   <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
    <path d={expanded?'M8 2V8H2M18 12H12V18':'M8 3H3V8M12 17H17V12M3 3L8 8M12 12L17 17'}/>
   </svg>
  </button>
  <svg id="walkMap" role="img" aria-label={(outside?'Village map':'Floor map · '+label)+' showing your position and heading, north up'} viewBox={bounds}>
   <use href="#walkPlan"/>
   <g ref={el=>{mapRef.currentMap=el}}>
    <circle r={scale*2.7} fill="#291b1133"/>
    <g ref={dial}>
     <g transform={'scale('+scale+')'}>
      <path d="M0 0L-5.8 -8Q0 -11 5.8 -8Z" fill="#ec6300" fillOpacity=".24"/>
      <path d="M0 -3.72L-2.46 2.45 0 1.53 2.46 2.45Z" fill="#f4620a" stroke="white" strokeWidth=".72" strokeLinejoin="round"/>
     </g>
    </g>
   </g>
   <defs><g id="walkPlan" textAnchor="middle" fill="#302b24" style={{fontWeight:650,letterSpacing:0}}>
   {outside?<Village trees={position.trees} expanded={expanded}/>:<Floor compact={compact} level={level} roof={roof} inside={inside} expanded={expanded}/>}
   </g></defs>
    </svg>
  {key&&<ol className="mapKey" tabIndex={0} aria-label="Room numbers" onKeyDown={e=>{
    if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key))e.stopPropagation()
  }}>
    {plans[level].map((q,i)=><li key={q.key} aria-current={inside===q?'location':undefined}>
      <b>{i+1}</b>{q.name}
    </li>)}
  </ol>}
 </div>
}
