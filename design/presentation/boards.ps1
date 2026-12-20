$d=(Resolve-Path design/presentation).Path
Push-Location 'C:/Users/zerom/.codex/skills/ui-ux-studio'
foreach($file in Get-ChildItem $d -Filter 'planV2*.json'){
 python scripts/motion_board.py $file.FullName ($d+'/'+$file.BaseName+'.svg')
}
Pop-Location
node -e "const fs=require('fs');const {Resvg}=require('@resvg/resvg-js');for(let f of fs.readdirSync('design/presentation').filter(x=>x.endsWith('.svg')&&x.startsWith('planV2'))){let name='design/presentation/'+f;fs.writeFileSync(name+'.png',new Resvg(fs.readFileSync(name),{fitTo:{mode:'width',value:1080}}).render().asPng())}"