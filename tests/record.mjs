import fs from 'node:fs'
export async function demonstration(p,dir){
 await p.evaluate(()=>{
 const stream=document.querySelector('canvas').captureStream(30)
 const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3500000})
 const chunks=[]
 rec.ondataavailable=e=>chunks.push(e.data)
 window.finishClip=()=>new Promise(resolve=>{
 rec.onstop=()=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob(chunks,{type:'video/webm'}))}
 rec.stop()
 })
 rec.start()
 })
 const {x,y}=await p.locator('.pin.active').boundingBox()
 await p.waitForTimeout(300)
 await p.mouse.move(x+22,y+22);await p.mouse.down()
 await p.mouse.move(x+180,y+48,{steps:32})
 await p.mouse.up()
 await p.waitForTimeout(300)
 await p.mouse.move(350,410);await p.mouse.down();await p.mouse.move(540,410,{steps:32});await p.mouse.up()
 await p.waitForTimeout(350)
 await p.locator('[title="Reset camera"]').click()
 await p.waitForTimeout(450)
 await p.locator('[title=Undo]').click()
 await p.waitForTimeout(400)
 const file=await p.evaluate(()=>window.finishClip())
 fs.writeFileSync(dir+'/lighting.webm',Buffer.from(file.split(',')[1],'base64'))
}