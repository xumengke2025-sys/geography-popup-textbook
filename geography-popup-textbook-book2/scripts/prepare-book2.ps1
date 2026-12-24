Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
Function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

$asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
})[0]
Function AwaitAction($WinRtTask) {
    $netTask = $asTaskAction.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
}

[Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
[Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType=WindowsRuntime] | Out-Null
[Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null

$pdfPath = "d:\ai项目\20261111_动态教科书\geography-popup-textbook-book2\output\reference\textbook.pdf"
$dest = "d:\ai项目\20261111_动态教科书\geography-popup-textbook-book2\public\textbook"
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pdfPath)) ([Windows.Storage.StorageFile])
$pdf = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$count = $pdf.PageCount
$p0 = $pdf.GetPage(0)
Write-Output "PageCount=$count Width=$($p0.Size.Width) Height=$($p0.Size.Height)"
$p0.Dispose()

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encFull = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encFull.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]88)
$encThumb = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encThumb.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]76)

for ($i = 0; $i -lt $count; $i++) {
    $pageNum = $i + 1
    $target = if ($pageNum -eq 1) { Join-Path $dest "cover-detail.jpg" } else { Join-Path $dest ("page-{0:D3}.jpg" -f $pageNum) }
    $thumbTarget = Join-Path $dest ("thumb-{0:D3}.jpg" -f $pageNum)
    if ((Test-Path $target) -and ($pageNum -eq 1 -or (Test-Path $thumbTarget))) { continue }

    $page = $pdf.GetPage([uint32]$i)
    $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
    $opts.DestinationWidth = [uint32]1280
    $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    AwaitAction ($page.RenderToStreamAsync($stream, $opts))
    $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
    $img = [System.Drawing.Image]::FromStream($netStream)
    $img.Save($target, $jpegCodec, $encFull)

    if ($pageNum -gt 1) {
        $tw = 320
        $th = [int]([Math]::Round($img.Height * ($tw / $img.Width)))
        $thumb = New-Object System.Drawing.Bitmap($tw, $th)
        $g = [System.Drawing.Graphics]::FromImage($thumb)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.DrawImage($img, 0, 0, $tw, $th)
        $thumb.Save($thumbTarget, $jpegCodec, $encThumb)
        $g.Dispose()
        $thumb.Dispose()
    }
    $img.Dispose()
    $netStream.Dispose()
    $stream.Dispose()
    $page.Dispose()
    if ($pageNum % 20 -eq 0 -or $pageNum -eq $count) {
        Write-Output "Rendered $pageNum / $count"
    }
}
Write-Output "DONE"
