// Run against npm run dev. The route and camera probes stay in this context.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import {installCamera} from './realism-camera.mjs'

const out=process.argv[2]||'evidence/realism/entrances'
await mkdir(out,{recursive:true})
const url=process.env.VESPER_URL||'http://127.0.0.1:4174/'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const errors=[]
try{
 for(const [width,height,start] of [[1366,768,'roof'],[390,844,'garage']]){
   const page=await b.newPage({viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce'})
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await installCamera(page,{
     transform:src=>{
       const check=src.replace('behindDeck(camera.position)','!window.fullDeck && behindDeck(camera.position)')
       assert.notEqual(src,check)
       return check
     },
     script:`
      window.walkState=()=>({x:pos.x,z:pos.z,roof:!!pos.roof,i:pos.i,flight:!!pos.flight,outside:!!pos.outside})
      window.deckCheck=([x,z,a,pitch])=>{
        Object.assign(pos,{x,z,a,pitch})
        function draw(full){
          window.fullDeck=full
          elapsed=0
          render()
          return renderer.domElement.toDataURL()
        }
        const all=draw(true),cut=draw(false)
        return {same:all===cut,hidden:!shell.children[0].visible}
      }`
   })
   await page.goto(url+'?view=walk&'+start+'=1&paused=1',{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>window.walkState,null,{timeout:60000})
   const take=async name=>{
     const status=page.locator('.walkTop')
     const rect=await status.boundingBox()
     assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=width+.5)
     await page.screenshot({path:out+'/'+name+'.png'})
     console.log(name,await status.innerText())
   }
   await take(start+'-start')
   if(start==='garage'){
     assert.equal((await page.evaluate(()=>window.walkState())).outside,true)
     const pad=await page.locator('.pad').boundingBox()
     const cdp=await page.context().newCDPSession(page)
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width/2,y:pad.y+6}]})
     try{
       await page.waitForFunction(()=>window.walkState().i===0&&window.walkState().x<57)
     }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
     assert.match(page.url(),/level=0/)
     await take('garage-ramp')
     await page.keyboard.down('s')
     try{await page.waitForFunction(()=>window.walkState().outside)}
     finally{await page.keyboard.up('s')}
     assert.match(page.url(),/outside=1/)
   }else{
     assert.ok((await page.evaluate(()=>window.walkState())).roof)
     const results=[]
     for(const [x,z] of [[10.85,20.1],[22,21.5],[46,20],[2,12]])for(const a of [0,1.57,-1.57,3.14]){
       const sample=await page.evaluate(p=>window.deckCheck(p),[x,z,a,-.54])
       results.push({x,z,a,...sample})
     }
     assert.deepEqual(results.filter(s=>!s.same),[])
     assert.ok(results.some(s=>s.hidden))
     await page.evaluate(()=>window.deckCheck([10.85,20.1,0,-.34]))
     await page.keyboard.down('w')
     try{await page.waitForFunction(()=>window.walkState().flight&&window.walkState().z<15)}
     finally{await page.keyboard.up('w')}
     await take('roof-stair')
     await page.keyboard.down('s')
     try{await page.waitForFunction(()=>!window.walkState().flight)}
     finally{await page.keyboard.up('s')}
     assert.ok((await page.evaluate(()=>window.walkState())).roof)
   }
   await page.getByRole('button',{name:/Exit walk/}).click()
   await page.locator('.walking').waitFor({state:'detached'})
   await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
