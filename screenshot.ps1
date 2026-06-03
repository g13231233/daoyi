Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bitmap = New-Object System.Drawing.Bitmap 800, 600
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$rect = New-Object System.Drawing.Size(800, 600)
$graphics.CopyFromScreen(0, 0, 0, 0, $rect)
$bitmap.Save('C:\Users\11099\Desktop\new\screenshot_small.png', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
Write-Output 'done'
