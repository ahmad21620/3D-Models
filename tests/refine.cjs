const fs=require('fs')
function change(file,pairs){
 let s=fs.readFileSync(file,'utf8')
 for(const [a,b] of pairs){if(!s.includes(a))console.log('missing pattern',a);s=s.replaceAll(a,b)}
 fs.writeFileSync(file,s)
}
change('src/Product.jsx',[
 ['const x=line?71:90',`const x=line?71:90
 const [left,right,top,bottom]=[[19,123,50,96],[11,131,48,98],[40,102,37,94],[74,115,9,100],[62.5,79.5,26,86],[38.5,103.5,16,99]][id]`],
 ['<path d="M15 102v8m0-4h110m0 -4v8M134 28h8m-4 0v67m-4 0h8" stroke="currentColor"/><text x="70" y="127" textAnchor="middle">Ø {p.width}</text><text x="143" y="66">{p.height}</text>',`<path d={'M'+left+' 102v8m0-4H'+right+'m0 -4v8M134 '+top+'h8m-4 0V'+bottom+'m-4 0h8'} stroke="currentColor"/><text x={(left+right)/2} y="125" textAnchor="middle">Ø {p.width}</text><text x="143" y={(top+bottom)/2+4}>{p.height}</text>`]
])
change('src/stage.css',[['.stage .pin.active span{width:16px;height:16px;border-width:1px}', '.stage .pin.active span{width:17px;height:17px;border-width:1px;translate:0 16px}.pin.active span:before{content:"";position:absolute;height:8px;top:-8px;width:1px;background:white;box-shadow:0 0 2px #333}']])
change('src/model.js',[[`if(q.p===4&&q.y<2.53&&q.z> -1.65&&q.z<.31)q.z=q.z<-.67?-1.65:.31`,`if(q.p===4&&q.y<2.53&&q.z> -1.65&&q.z<.31){
 const stepping=Math.abs(l.z-q.z)<=.251
 q.z=stepping&&l.z===-1.65?.31:stepping&&l.z===.31?-1.65:q.z<-.67?-1.65:.31
 }`]])
change('tests/compare.ps1',[['Set-Location','Push-Location']])
fs.appendFileSync('tests/compare.ps1','\nPop-Location\n')
change('tests/suite.mjs',[['115000','25000']])
change('src/Stage.jsx',[[`if(e.key==='Home')orbit(40,20)`,`if(e.key==='Home')orbit(2,tilt)
 if(e.key==='End')orbit(86,tilt)`]])
change('src/studio.css',[['.time{margin-top:24px;', '.time{margin-top:1.75rem;']])