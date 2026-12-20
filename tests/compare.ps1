param([string]$Run="run3")
$base=(Resolve-Path .).Path
Push-Location 'C:\Users\zerom\.codex\skills\ui-ux-studio'
$pairs=@{studio='selected';moved='moved';orbit='orbit';small='compact2';bag='bag';checkout='checkout';receipt='receipt';designs='designs';save='save';compare='compare'}
foreach($key in $pairs.Keys){
 $capture="$base\evidence\$Run\$key.png"
 if(Test-Path $capture){
 $name=$pairs[$key]
 $extra=if($key -eq 'studio'){@('--source',"$base\design\C.png")}else{@()}
 python scripts/compare_views.py "$base\design\$name.png" $capture "$base\evidence\$Run\$key.html" --title "Vesper / $key" @extra
 }
}
Pop-Location
