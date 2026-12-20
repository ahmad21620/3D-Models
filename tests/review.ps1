param([string]$Run="proof")
$base=(Resolve-Path .).Path
Push-Location 'C:\Users\zerom\.codex\skills\ui-ux-studio'
$pairs=@{studio='picked';beam0='beam0';beam2='beam2';move='move';'compact320-0'='compact320-0';'compact864-0'='compact864-0';'compact320-1'='compact320-1';'compact864-1'='compact864-1'}
foreach($key in $pairs.Keys){
 $capture="$base\evidence\review\$Run\$key.png"
 if(Test-Path $capture){
 $name=$pairs[$key]
 $extra=if($key -eq 'studio'){@('--source',"$base\design\selected.png")}else{@()}
 python scripts/compare_views.py "$base\design\review\$name.png" $capture "$base\evidence\review\$Run\$key.html" --title "Vesper / $key" @extra
 }
}
Pop-Location