param(
    [Parameter(Mandatory = $true)][ValidateSet('1','2')][string]$Volume,
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
if ($PSScriptRoot -notlike 'D:\*') { throw '请从 D 盘原项目启动。' }
$folder = if ($Volume -eq '1') { 'geography-popup-textbook-main' } else { 'geography-popup-textbook-book2' }
$project = Join-Path $PSScriptRoot $folder
$port = 4176 + [int]$Volume
$url = "http://127.0.0.1:$port/"
$work = Join-Path $project '_render-temp\preview'
[void][IO.Directory]::CreateDirectory($work)
$env:TEMP = $env:TMP = $env:TMPDIR = $work
$env:NODE_COMPILE_CACHE = Join-Path $work 'js-cache'
$env:XDG_CACHE_HOME = Join-Path $work 'cache'
$entry = Join-Path $project 'dist\index.html'
$hash = [regex]::Match([IO.File]::ReadAllText($entry),'assets/index-[\w-]+\.js').Value
if (!$hash) { throw "找不到构建入口 $entry" }
function Test-TextbookServing {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2 -MaximumRedirection 0
        return $response.StatusCode -eq 200 -and $response.Content.Contains($hash)
    } catch { return $false }
}
if (!(Test-TextbookServing)) {
    $node = Join-Path $PSScriptRoot 'geography-popup-textbook-book2\.runtime\node.exe'
    if (!(Test-Path -LiteralPath $node)) { $node = (Get-Command node.exe -CommandType Application).Source }
    $options = @('node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',"$port",'--strictPort')
    $log = Join-Path $work ("server-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
    $service = Start-Process -FilePath $node -ArgumentList $options -WorkingDirectory $project -WindowStyle Hidden -PassThru -RedirectStandardOutput "$log.log" -RedirectStandardError "$log.err"
    for ($attempt = 0; $attempt -lt 35; $attempt++) {
        Start-Sleep -Milliseconds 250
        if ($service.HasExited -or (Test-TextbookServing)) { break }
    }
    if (!(Test-TextbookServing)) { throw "无法在 $port 端口打开本册。详情见 $log.err" }
}
Write-Output $url
if (!$CheckOnly) { Start-Process -FilePath $url }
