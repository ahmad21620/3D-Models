import {inventory,finishedY} from './objects'

// Project data stores mounting offsets in its original coordinate system.
// Derive render poses without editing the saved lamp or its desk association.
export function supportedLights(lights,items=[]){
 return lights.map(l=>{
  if(l.p===3)return {...l,y:l.y+finishedY}
  if(l.p!==5)return l
  const support=items.find(o=>o.id===l.support)
  const height=support&&inventory[support.t]?.[3]
  return {...l,y:finishedY+(height??(l.y-.02))}
 })
}
