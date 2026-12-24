param([string]$Python="$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe")
$ErrorActionPreference='Stop'
$homeDir=Split-Path $PSScriptRoot -Parent
if (!$homeDir.StartsWith('D:\') -or (Get-PSDrive D).Free -lt 2GB) {throw 'D: space unavailable'}
$tempDir=Join-Path $homeDir '_render-temp\review'
[void][IO.Directory]::CreateDirectory($tempDir)
$env:TEMP=$env:TMP=$env:TMPDIR=$tempDir
$env:NODE_COMPILE_CACHE=Join-Path $tempDir 'node-cache'
$env:XDG_CACHE_HOME=Join-Path $tempDir 'cache'
$env:npm_config_cache=Join-Path $tempDir 'npm'
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONUTF8='1'
$node=Join-Path $homeDir 'geography-popup-textbook-book2\.runtime\node.exe'
$env:Path=(Split-Path $node -Parent)+';'+$env:Path
& $Python (Join-Path $PSScriptRoot 'extract.py')
if ($LASTEXITCODE) {throw 'PDF extraction failed'}
foreach ($name in @('main','book2')) {
  Push-Location -LiteralPath (Join-Path $homeDir "geography-popup-textbook-$name")
  try {
    & $node node_modules/typescript/bin/tsc --pretty false *> "$tempDir\types-$name.log"
    if ($LASTEXITCODE) {throw "Type check failed in $name"}
    & $node --preserve-symlinks --preserve-symlinks-main node_modules/vitest/vitest.mjs run --maxWorkers=4 *> "$tempDir\tests-$name.log"
    if ($LASTEXITCODE) {throw "Tests failed in $name"}
    Get-Content "$tempDir\tests-$name.log" -Tail 6
    & $node node_modules/vite/bin/vite.js build --outDir (Join-Path (Get-Location).Path 'dist') *> "$tempDir\build-$name.log"
    if ($LASTEXITCODE) {throw "Build failed in $name"}
  } finally {Pop-Location}
}
& $node (Join-Path $PSScriptRoot 'package.mjs')
if ($LASTEXITCODE) {throw 'Packaging failed'}

