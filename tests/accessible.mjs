import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const dir='evidence/obsidian/'+process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const url='http://127.0.0.1:4174/'
const b=await chromium.launch({channel:'msedge',timeout:120000})
try{
const p=await b.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
p.setDefaultTimeout(12000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const snap=async n=>{await p.waitForTimeout(350);await p.screenshot({path:dir+'/'+n+'.png'})}
const btn=n=>p.getByRole('button',{name:n,exact:true}),sel=x=>p.locator(x)
const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vesper.obsidian.1')))
await p.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(name,...args){if(name.startsWith('webgl'))return null;return orig.call(this,name,...args)}})
await p.goto(url)
await sel('.plain').waitFor()
await snap('noGL')
await sel('.villages button').first().press('Enter')
await sel('.levelList button').first().press('Enter')
await sel('.bottom button').press('Enter')
await sel('.bottom select').selectOption('0')
await sel('.fallbackNote').waitFor()
await btn('Add Vela').click()
await snap('settingsFallback')
await p.getByText('Save design',{exact:true}).first().click()
await p.getByLabel('Design name').fill('Full building')
await btn('Save as new').click()
await sel('dialog').waitFor({state:'hidden'})
assert((await data()).saved.length===1)
await p.reload()
await btn('Remove light').click()
await sel('nav').getByText('My designs').click()
await btn('Open').click()
await sel('dialog').waitFor({state:'hidden'})
assert.equal((await data()).draft.book['6-0'].lights.at(-1).p,2)
assert.deepEqual(errors,[])
console.log('Reduced motion, WebGL-disabled navigation, controls, building save and reopen pass')
}finally{await b.close()}