import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
export function movie(output,fps=12){
 const bin=process.env.FFMPEG||chromium.executablePath().replace(/chromium-\d+[\\/].*$/, 'ffmpeg-1013/ffmpeg-win64.exe')
 const ff=spawn(bin,['-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
  '-an','-vcodec','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','6','-b:v','5M',output],
  {stdio:['pipe','ignore','inherit'],windowsHide:true})
 const finished=once(ff,'close')
 finished.catch(()=>{})
 ff.stdin.on('error',e=>console.error('Video input failed',e.message))
 return {
   async add(bytes){if(!ff.stdin.write(bytes))await Promise.race([once(ff.stdin,'drain'),finished.then(()=>{throw Error('Encoder exited')})])},
   async close(){ff.stdin.end();assert.equal((await finished)[0],0,'VP9 encoder failed')}
 }
}
