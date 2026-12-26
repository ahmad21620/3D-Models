// The last turn from the stairwell into the corridor used to expose
// single-sample cracks where the two stair openings share a slab edge.
// Compare with a complete street draw at exactly the same camera pose.
import {loadWalk} from './realism-camera.mjs'
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const results=[]
 for(const [width,height] of [[1366,768],[1920,1080]]){
   const {page,errors}=await loadWalk(browser,1,{width,height},undefined,{
     transform(src){
       const code=src.replace(/if \(siteOpenings.length && !crop/,'if (!window.fullSite && siteOpenings.length && !crop')
         .replace(/const seesDistrict\s*=/,'const seesDistrict=window.fullSite||')
       assert.equal(code.match(/window.fullSite/g)?.length,2)
       return code
     },
     script:`
      window.checkLanding=({t,base})=>{
        const f=t<7.2?(t-4.1)/3.1:t-7.2
        Object.assign(pos,{
          x:t<7.2?10.72:10.72+f*2.98,z:t<7.2?9.6+10.05*f:19.65,
          a:t<7.2?-2.36-f*.44:-2.8+1.76*f,pitch:t<7.2?.14-.07*f:.07-.18*f,
          y:0,i:t<7.2?base:base+1,outside:false,flight:t<7.2?{base,cx:9.7}:null
        })
        step(pos,0,0,studio.book)
        elapsed=0
        renderer.info.autoReset=false
        const shot=full=>{
          window.fullSite=full
          renderer.info.reset()
          render()
          return {png:renderer.domElement.toDataURL().split(',')[1],triangles:renderer.info.render.triangles}
        }
        render()
        const crop=shot(false),ref=shot(true),same=crop.png===ref.png
        window.fullSite=false
        return {level:current,triangles:crop.triangles,all:ref.triangles,same,
          images:same?null:[crop.png,ref.png],samples:renderer.getContext().getParameter(renderer.getContext().SAMPLES)}
      }
     `
   })
   for(const base of [2,3,4]){
     const times=base===2?[6.65,6.95,7,7.2,7.55,7.65,7.7,7.78,7.89,7.99,8.05,8.15,8.2]:[6.65,7.55,7.78,7.89,8.05,8.15]
     for(const t of times){
       const {images,...row}=await page.evaluate(opts=>window.checkLanding(opts),{t,base})
       if(images)for(const [i,png] of images.entries())await writeFile(dir+'/'+[width,base,t,i].join('-')+'.png',Buffer.from(png,'base64'))
       assert.equal(row.level,base+1)
       assert.equal(row.samples,4)
       results.push({width,t,...row})
     }
   }
   assert.deepEqual(errors,[])
   await page.close()
 }
 await writeFile(dir+'/checks.json',JSON.stringify(results,null,2))
 const failed=results.filter(r=>!r.same)
 console.log(results.length,'landing turns, differences',failed)
 assert.deepEqual(failed,[])
 assert(results.some(r=>r.triangles<r.all/2))
}finally{await browser.close()}
