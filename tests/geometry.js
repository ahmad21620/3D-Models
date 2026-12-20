import {plans,world,local} from '../src/obsidian/plans'
import {presets,fits} from '../src/obsidian/project'
import {walkable,spawn,step,atRoom} from '../src/obsidian/travel'
import assert from 'node:assert/strict'
let n=0,problems=[]
for(const [i,rooms] of plans.entries()){
 const grid=new Uint8Array(350*240),key=(x,z)=>Math.round(x*5)+350*Math.round(z*5)
 const stack=[[8.6,19.6]]
 while(stack.length){
 const [x,z]=stack.pop(),id=key(x,z)
 if(grid[id])continue
 if(!walkable(i,x,z,{})){grid[id]=1;continue}
 grid[id]=2
 stack.push([x+.2,z],[x-.2,z],[x,z+.2],[x,z-.2])
 }
 for(const q of rooms){
 const p=spawn(i,rooms.indexOf(q),{})
 if(!grid[key(p.x,p.z)]||grid[key(p.x,p.z)]!==2||atRoom(i,p.x,p.z)!==q)problems.push([q.key,q.name,'door',p.x,p.z])
 const d=presets[q.key]
 const bad=d.items.filter(o=>!fits(q,o,d))
 if(bad.length)problems.push([q.key,q.name,bad.map(o=>o.t).join(' ')])
 n+=d.items.length
 }
 console.log(i,rooms.length,'areas',grid.filter(x=>x===2).length,'reachable',grid[key(39,19.5)])
}
for(const cx of [9.7,39.4])for(let i=0;i<6;i++){
 const p={i,x:cx-1.1,z:19.2}
 for(const [x,z,n] of [[0,-.05,190],[.05,0,44],[0,.05,190]])for(let k=0;k<n;k++)step(p,x,z,{})
 assert.equal(p.i,i+1)
 for(const [x,z,n] of [[0,-.05,190],[-.05,0,44],[0,.05,190]])for(let k=0;k<n;k++)step(p,x,z,{})
 assert.equal(p.i,i)
}
console.log(n,'furnishings',problems.length,JSON.stringify(problems))
if(problems.length)process.exitCode=1