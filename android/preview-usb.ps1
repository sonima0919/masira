param(
 [string]$Adb,
 [switch]$Install
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if (!$Adb) {
 $sdkRoot = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { $env:ANDROID_HOME }
 if ($sdkRoot) { $Adb = Join-Path $sdkRoot 'platform-tools/adb.exe' }
 elseif (Get-Command adb.exe -ErrorAction SilentlyContinue) { $Adb = (Get-Command adb.exe).Source }
 else { $Adb = Join-Path (Split-Path $root) 'work/android-toolchain/sdk/platform-tools/adb.exe' }
}
if (!(Test-Path -LiteralPath $Adb -PathType Leaf)) { throw 'مسیر adb.exe را با گزینهٔ -Adb وارد کن.' }

function Test-Masira {
 try {
  $response = Invoke-RestMethod -Uri 'http://127.0.0.1:5188/api/health' -TimeoutSec 3
  return ($response.status -eq 'ready' -and $response.storage.database -and $response.storage.files)
 } catch { return $false }
}

$devices = @(& $Adb devices | Select-Object -Skip 1 | Where-Object { $_ -match '^\S+\s+device$' })
if ($devices.Count -ne 1) { throw 'یک گوشی با USB debugging فعال و تأییدشده به کامپیوتر وصل کن.' }
if (!(Test-Masira)) {
 $logDirectory = New-Item -ItemType Directory -Force -Path (Join-Path $root '.private/android')
 $env:MASIRA_PORT = '5188'
 $launcher = @{
  FilePath = (Get-Command node.exe).Source
  ArgumentList = @('scripts/local-server.mjs')
  WorkingDirectory = $root
  WindowStyle = 'Hidden'
  RedirectStandardOutput = (Join-Path $logDirectory.FullName 'usb-preview.out.log')
  RedirectStandardError = (Join-Path $logDirectory.FullName 'usb-preview.err.log')
 }
 Start-Process @launcher
 for ($attempt=0; $attempt -lt 12 -and !(Test-Masira); $attempt++) { Start-Sleep -Seconds 1 }
 if (!(Test-Masira)) { throw 'سرور محلی مسیرا روی پورت ۵۱۸۸ آماده نشد.' }
}
& $Adb reverse tcp:5188 tcp:5188
if ($LASTEXITCODE -ne 0) { throw 'اتصال USB به سرور مسیرا برقرار نشد.' }
if ($Install) {
 & $Adb install -r (Join-Path $PSScriptRoot 'out/Masira-Android.apk')
 if ($LASTEXITCODE -ne 0) { throw 'نصب APK روی گوشی انجام نشد.' }
}
Write-Output 'در برنامهٔ مسیرا روی گوشی، «پیش‌نمایش با USB» را بزن.'
