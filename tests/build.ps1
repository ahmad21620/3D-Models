$ErrorActionPreference='Stop'
$tool=if(Test-Path 'node_modules/@esbuild/win32-x64/esbuild.exe'){'node_modules/@esbuild/win32-x64/esbuild.exe'}else{'.npm-cache/package/esbuild.exe'}
& $tool src/main.jsx --bundle --outfile=dist/app.js --minify --loader:.woff2=file --target=chrome110
if ($LASTEXITCODE -ne 0){throw 'build failed'}
Copy-Item public/* -Destination dist
(Get-Content index.html -Raw).Replace('/src/main.jsx','/app.js').Replace('</head>','<link rel="stylesheet" href="/app.css"></head>') | Set-Content dist/index.html