$ErrorActionPreference='Stop'
$out=$PSScriptRoot
if(!$out.StartsWith('D:\') -or (Get-PSDrive D).Free -lt 2GB){throw 'Check project disk'}
$env:TEMP=$env:TMP=$env:TMPDIR=$out
$ff='D:\ai项目\20261111_b站下载\tools\ffmpeg.exe'
$probe='D:\ai项目\20261111_b站下载\tools\ffprobe.exe'
$release=Join-Path (Split-Path (Split-Path $out -Parent) -Parent) 'release'
$movie=Join-Path $release '地球现场·翻页之间_必修一_鎏金版_48秒.mp4'
$master="$out\delivery.mp4"
& $ff -nostdin -hide_banner -nostats -y -i "$out\picture.mp4" -i "$out\soundtrack.wav" -map 0:v:0 -map 1:a:0 -map_metadata -1 -metadata 'title=翻页之间 · 地理必修第一册 · 鎏金版' -metadata 'comment=地球现场 | 经纬之轮' -c:v copy -af 'volume=-0.6dB' -c:a aac -b:a 256k -ar 48000 -ac 2 -movflags +faststart -t 48.0 $master 2>&1 | Tee-Object -FilePath "$out\final.log" |Select-Object -Last 3
if($LASTEXITCODE){throw 'AAC encode failed'}
& $ff -hide_banner -loglevel error -xerror -i $master -map 0:v -map 0:a -f null NUL 2>&1 |Tee-Object -FilePath "$out\decode.log"
if($LASTEXITCODE){throw 'Decode failed'}
$report=& $probe -v error -show_entries 'stream=index,codec_name,width,height,pix_fmt,avg_frame_rate,nb_frames,sample_rate,channels,bit_rate,duration,color_space,color_range:format=duration,size' -of json $master
$report |Set-Content "$out\probe.json" -Encoding utf8
$report
$data=$report|ConvertFrom-Json
if($data.streams[0].nb_frames -ne 2880 -or $data.streams[0].width -ne 1080 -or $data.streams[0].height -ne 1920 -or $data.streams[0].avg_frame_rate -ne '60/1' -or [double]$data.streams[1].duration -ne 48.0 -or [double]$data.format.duration -ne 48.0){throw 'Metadata verification failed'}
& $ff -nostdin -hide_banner -nostats -i $master -vn -af 'ebur128=peak=true' -f null NUL 2>&1 | Tee-Object -FilePath "$out\ebu.log" |Select-Object -Last 14
if($LASTEXITCODE){throw 'Audio check failed'}
Copy-Item -LiteralPath $master -Destination $movie -Force
if((Get-FileHash -LiteralPath $master).Hash -ne (Get-FileHash -LiteralPath $movie).Hash){throw 'Release copy corrupt'}
$movie


