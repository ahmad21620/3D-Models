param([string]$Run="trial")
$base=(Resolve-Path .).Path
$out="$base/evidence/presentation/$Run"
Push-Location 'C:/Users/zerom/.codex/skills/ui-ux-studio'
foreach($n in 'laptop','position','aim','desktop','mobile','details','rooms'){
 if(Test-Path "$out/$n.png"){
 $args2=if($n -eq 'laptop'){@('--source',"$base/design/presentation/optionA0.png")}else{@()}
 python scripts/compare_views.py "$base/design/presentation/v2$n.png" "$out/$n.png" "$out/$n.html" --title "Vesper / $n" @args2
 }
}
Pop-Location
node tests/pairs.mjs "presentation/$Run"