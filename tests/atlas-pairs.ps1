param([string]$run)
$base=(Resolve-Path .).Path
$out="$base/evidence/obsidian/$run"
Push-Location 'C:/Users/zerom/.codex/skills/ui-ux-studio'
foreach($n in 'village','tower','phonevillage','phonetower','plan','studio','walk'){
 if(Test-Path "$out/$n.png"){
 python scripts/compare_views.py "$base/design/obsidian/v2$n.png" "$out/$n.png" "$out/$n.html" --title "Vesper / $n"
 }
}
Pop-Location