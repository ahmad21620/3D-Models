// Count WebGL uploads, allocations and program creation during floor switches.
// These are separate diagnostic frames. Do not mix with presented timings.
import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {loadWalk,shots} from './realism-camera.mjs'

const output=process.argv[2]
assert.ok(output,'Usage: node tests/realism-transitions.mjs <new output directory>')
await mkdir(output)
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const events=['createBuffer','deleteBuffer','bufferData','bufferSubData','createTexture','deleteTexture','texImage2D',
  'texSubImage2D','texStorage2D','generateMipmap','compileShader','linkProgram','deleteProgram','getProgramParameter',
  'getUniformLocation','drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']
try{
  const {page,errors}=await loadWalk(browser,1)
  await page.evaluate(names=>{
    const gl=document.querySelector('.walking canvas').getContext('webgl2')
    for(const name of names){
      const fn=gl[name]
      if(!fn)throw Error('Missing '+name)
      gl[name]=function(...args){
        const t=performance.now()
        const result=fn.apply(this,args)
        if(window.cost){
          const elapsed=performance.now()-t
          const group=window.cost[name]??={n:0,ms:0,max:0}
          group.n++
          group.ms+=elapsed
          group.max=Math.max(group.max,elapsed)
          if(name==='bufferData'||name==='bufferSubData'){
            const data=args[name==='bufferData'?1:2]
            group.bytes=(group.bytes||0)+(data.byteLength??data)
          }
        }
        return result
      }
    }
  },events)
  const samples=[]
  for(const [key,pose] of [
    ['street',shots.street],['stairs',{x:8.55,z:19.65,i:2,y:0,a:0,pitch:.14,outside:false}],
    ['studio',shots.studio],['stairs-return',{x:8.55,z:19.65,i:2,y:0,a:0,pitch:.14,outside:false}],
    ['studio-return',shots.studio],['entrance',shots.entrance]
  ]){
    const pair=[]
    for(const iteration of [1,2]){
      const {state,image,counts}=await page.evaluate(pose=>{
        window.cost={}
        const state=window.shotCamera({pose,moving:false,seconds:0})
        const counts=window.cost
        window.cost=null
        const image=document.querySelector('.walking canvas').toDataURL().split(',')[1]
        return {state,counts,image}
      },pose)
      assert.match(state.gpu,/HD Graphics 630/)
      assert.deepEqual(state.buffer,[1366,768])
      assert.equal(state.samples,4)
      assert.equal(state.i,pose.i)
      const png=Buffer.from(image,'base64')
      pair.push(png)
      await writeFile(join(output,key+'-'+iteration+'.png'),png)
      samples.push({key,iteration,state,counts})
      if(iteration===2){
        assert.ok(!counts.linkProgram&&!counts.createBuffer,'Resources repeatedly allocated while stationary')
      }
    }
    assert.ok(pair[0].equals(pair[1]),key+' first frame differs from cached frame')
    const original=key.replace('-return','')
    if(shots[original]&&process.argv[3]){
      const reference=await readFile(join(process.argv[3],original+'.png'))
      assert.ok(reference.equals(pair[1]),'Fixed view changed at '+key)
    }
    console.log(key,pair[0].equals(pair[1])?'identical':'first and cached draw differ',samples.at(-2).counts.linkProgram?.n,'programs')
    await writeFile(join(output,'allocations.json'),JSON.stringify(samples,null,2))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
