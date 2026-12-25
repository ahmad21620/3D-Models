import React from 'react'
import {plots} from './model'
import {outline} from './plans'
import './village-inset.css'

export function VillageInset({mapRef,dial}){
 // Static paths use village units. Keep the player in floor coordinates like Walk.
 return <div className="mapInset villageInset">
  <svg role="img" aria-label="Village map showing your position, heading and the east entrance to Obsidian" viewBox="-88 -48 232 171">
   <g transform="translate(34 18) scale(1.9607843) translate(-3 10)">
    <path d="M-54-38H54V38H-54Z" fill="#6997ae"/>
    <path d="M-54-38H54V38H-16V25H-48V-3H-54Z" fill="#b9c3a3"/>
    <path d="M-36 25H-29V32H-36Z" fill="#ae7951"/>
    <path d="M-54-28H54M-19-38V25M22-38V38M-21 9H54" stroke="#68675d" strokeWidth="3" fill="none"/>
    <rect x="-15" y="-24" width="36" height="28" fill="#dfd5c3"/>
    {plots.slice(1).map(([x,z])=><g key={x} transform={'translate('+x+' '+z+')'}>
     <rect x="-11.5" y="-8.5" width="23" height="17" fill="#dfd5c3"/>
     <path d="M-8-6.5H0V-3.5H8V5.5H0V2.5H-8Z" fill="#765541"/>
    </g>)}
   </g>
   <polygon points={outline(1).map(v=>v.join(',')).join(' ')} fill="#363630"/>
   <path d="M42 19V26" stroke="#ff7824" strokeWidth="5"/>
   <g ref={el=>{mapRef.currentMap=el}}>
    <circle r="5.6" fill="#ff6200" stroke="white" strokeWidth="1.8"/>
    <path ref={dial} d="M0 -15L-5 -7H5Z" fill="#24201b" stroke="white" strokeWidth="1"/>
   </g>
  </svg>
 </div>
}
