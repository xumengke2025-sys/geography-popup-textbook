$ErrorActionPreference='Stop'
$out=$PSScriptRoot
if(!$out.StartsWith('D:\') -or (Get-PSDrive D).Free -lt 2GB){throw 'D: unavailable or low space'}
$env:TEMP=$env:TMP=$env:TMPDIR=$out
$ff='D:\ai项目\20261111_b站下载\tools\ffmpeg.exe'
if((Get-ChildItem "$out\negative" -Filter "*.jpg" -File).Count -ne 2880){throw 'Missing frames'}
& $ff -hide_banner -nostdin -y -loglevel info -nostats -framerate 60 -start_number 0 -i "$out\negative\%05d.jpg" -vf "scale=1080:1920:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1" -an -frames:v 2880 -c:v libx264 -preset slow -crf 16 -profile:v high -level:v 4.2 -maxrate 22M -bufsize 44M -g 120 -keyint_min 24 -force_key_frames '0,5.4,6.6,8.4,13.2,17.4,22.2,26.4,30.6,35.4,39.6,44.4' -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 60000 -movflags +faststart "$out\picture.mp4" 2>&1 | Tee-Object -FilePath "$out\video.log" | Select-Object -Last 16
if($LASTEXITCODE){throw 'Video encoding failed'}


