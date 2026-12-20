import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Resvg} from '@resvg/resvg-js'
import path from 'node:path'
const root=path.resolve('design/obsidian')
for(const [title,poses,time,change] of [
 ['Pull a floor',['closed','middle','tower'],480,'Stack opens from 3.71 to 9 units between levels. Selected plan slides forward 15 units.'],
 ['Choose area',['tower','plan'],290,'Fade the stack to the true plan projection, keep level name at left.'],
 ['Enter studio',['plan','studio'],240,'Fade to the detailed furnished cutaway. Leave the parent visible in the breadcrumb.'],
 ['Walk inside',['studio','walk'],230,'Switch to first person at the doorway. Replace the inspector with movement controls.']
]){
 for(const back of [0,1]){
 const ms=back?Math.round(time*.8):time
 const frames=(back?[...poses].reverse():poses).map((file,i)=>({file:'v2'+file+'.png',caption:Math.round(ms*i/(poses.length-1))+' ms / '+file}))
 const spec={title:(back?'Return / ':'')+title,trigger:back?'Back or Escape':title,frames,tracks:[{name:poses.length>2?'Separation':'Destination opacity',change:(back?'Reverse. ':'')+change,ms,ease:[.42,0,.58,1]}],interrupt:'Continue from the interpolated pose. Ignore obsolete targets.',reduced:'Switch instantly, retaining the current selection.'}
 const f=path.join(root,title.split(' ')[0]+back)
 fs.writeFileSync(f+'.json',JSON.stringify(spec,null,2))
 execFileSync('python',['scripts/motion_board.py',f+'.json',f+'.svg'],{cwd:'C:/Users/zerom/.codex/skills/ui-ux-studio'})
 fs.writeFileSync(f+'.png',new Resvg(fs.readFileSync(f+'.svg'),{fitTo:{mode:'width',value:900}}).render().asPng())
 }
}