param(
 [string]$Sdk = $env:ANDROID_SDK_ROOT,
 [string]$Java = $env:JAVA_HOME,
 [string]$Output = (Join-Path $PSScriptRoot 'out/Masira-Android.apk'),
 [string]$Version = '1.0.0',
 [int]$VersionCode = 1
)

$ErrorActionPreference = 'Stop'
if (!$Sdk) { $Sdk = $env:ANDROID_HOME }
if (!$Sdk -or !$Java) { throw 'Set ANDROID_SDK_ROOT and JAVA_HOME, or pass -Sdk and -Java.' }
$Sdk = (Resolve-Path -LiteralPath $Sdk).Path
$Java = (Resolve-Path -LiteralPath $Java).Path

function Invoke-Checked([string]$Tool, [string[]]$Arguments) {
 & $Tool @Arguments
 if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($Tool)) failed with exit code $LASTEXITCODE." }
}

$tools = Join-Path $Sdk 'build-tools/36.0.0'
$platform = Join-Path $Sdk 'platforms/android-36/android.jar'
$aapt = Join-Path $tools 'aapt2.exe'
$zipalign = Join-Path $tools 'zipalign.exe'
$d8 = Join-Path $tools 'lib/d8.jar'
$signer = Join-Path $tools 'lib/apksigner.jar'
$javaExe = Join-Path $Java 'bin/java.exe'
$javac = Join-Path $Java 'bin/javac.exe'
$jar = Join-Path $Java 'bin/jar.exe'
$keytool = Join-Path $Java 'bin/keytool.exe'
foreach ($required in @($platform, $aapt, $zipalign, $d8, $signer, $javaExe, $javac, $jar, $keytool)) {
 if (!(Test-Path -LiteralPath $required -PathType Leaf)) { throw "Required Android or Java tool missing: $required" }
}

$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$private = New-Item -ItemType Directory -Force -Path (Join-Path $project '.private/android')
$work = New-Item -ItemType Directory -Path (Join-Path $private.FullName ('build-' + [Guid]::NewGuid().ToString('N')))
$classes = New-Item -ItemType Directory -Path (Join-Path $work.FullName 'classes')
$javaGenerated = New-Item -ItemType Directory -Path (Join-Path $work.FullName 'generated')
$dex = New-Item -ItemType Directory -Path (Join-Path $work.FullName 'dex')
$source = Join-Path $PSScriptRoot 'src/main'
$resourceZip = Join-Path $work.FullName 'resources.zip'
$unsigned = Join-Path $work.FullName 'unsigned.apk'
$aligned = Join-Path $work.FullName 'aligned.apk'
$compiled = Join-Path $work.FullName 'classes.jar'

Invoke-Checked $aapt @('compile', '--dir', (Join-Path $source 'res'), '-o', $resourceZip)
Invoke-Checked $aapt @('link', '-I', $platform, '--manifest', (Join-Path $source 'AndroidManifest.xml'),
 '-A', (Join-Path $source 'assets'), '--java', $javaGenerated.FullName, '--min-sdk-version', '28',
 '--target-sdk-version', '36', '--version-code', "$VersionCode", '--version-name', $Version,
 '-o', $unsigned, $resourceZip)
$javaSources = @(Get-ChildItem -LiteralPath (Join-Path $source 'java') -Recurse -Filter '*.java' -File)
$javaSources += @(Get-ChildItem -LiteralPath $javaGenerated.FullName -Recurse -Filter '*.java' -File)
Invoke-Checked $javac (@('-encoding', 'UTF-8', '--release', '17', '-classpath', $platform, '-d', $classes.FullName) + $javaSources.FullName)
Invoke-Checked $jar @('cf', $compiled, '-C', $classes.FullName, '.')
Invoke-Checked $javaExe @('-cp', $d8, 'com.android.tools.r8.D8', '--min-api', '28', '--lib', $platform,
 '--output', $dex.FullName, $compiled)
Invoke-Checked $jar @('uf', $unsigned, '-C', $dex.FullName, 'classes.dex')
Invoke-Checked $zipalign @('-f', '4', $unsigned, $aligned)

$key = Join-Path $private.FullName 'masira-android.p12'
$password = Join-Path $private.FullName 'masira-android-password.txt'
if (!(Test-Path -LiteralPath $password)) {
 if (Test-Path -LiteralPath $key) { throw 'The password file for the existing signing key is missing.' }
 $random = [byte[]]::new(32)
 $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
 try { $generator.GetBytes($random) } finally { $generator.Dispose() }
 [IO.File]::WriteAllText($password, [Convert]::ToBase64String($random), [Text.UTF8Encoding]::new($false))
}
if (!(Test-Path -LiteralPath $key)) {
 Invoke-Checked $keytool @('-genkeypair', '-keystore', $key, '-storetype', 'PKCS12', '-alias', 'masira',
  '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-dname', 'CN=Masira Android',
  '-storepass:file', $password, '-keypass:file', $password)
}

$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
New-Item -ItemType Directory -Force -Path (Split-Path $outputPath) | Out-Null
$signed = Join-Path $work.FullName 'signed.apk'
Invoke-Checked $javaExe @('-jar', $signer, 'sign', '--ks', $key, '--ks-key-alias', 'masira',
 '--ks-pass', "file:$password", '--v2-signing-enabled', 'true', '--out', $signed, $aligned)
Invoke-Checked $javaExe @('-jar', $signer, 'verify', '--verbose', $signed)
Invoke-Checked $zipalign @('-c', '4', $signed)
Copy-Item -LiteralPath $signed -Destination $outputPath -Force
Get-Item -LiteralPath $outputPath
