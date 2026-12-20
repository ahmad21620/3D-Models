param([string]$Run="detail")
$base=(Resolve-Path .).Path
$dir="$base\evidence\review\$Run"
Push-Location 'C:\Users\zerom\.codex\skills\ui-ux-studio'
foreach($file in Get-ChildItem $dir -Filter '*-ref.png'){
 $name=$file.Name.Replace('-ref.png','')
 python scripts/compare_views.py "$dir\$name-ref.png" "$dir\$name-app.png" "$dir\$name.html" --title "Vesper / $name"
}
Pop-Location