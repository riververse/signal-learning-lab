#requires -Version 7.0
<#
.SYNOPSIS
  校验独立测试 APK 的包身份、签名、对齐、每个课件摘要及中转隔离。只读 APK，不连接设备。
.DESCRIPTION
  无参数中转的成品必须无测试 CA、无中转地址。显式给出 RelayOrigin 时核对测试地址。
  将白名单课件提取到新目录，交给实际 Java 读取实现重放冷启动、断网与半途更新。
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Apk,
    [switch]$Profileable,
    [switch]$WebDebug,
    [string]$RelayOrigin='',
    [string]$AndroidSdk=$env:ANDROID_HOME,
    [string]$JavaHome=$env:JAVA_HOME
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$file=(Resolve-Path -LiteralPath $Apk).Path
$bin=(Resolve-Path -LiteralPath (Join-Path $JavaHome 'bin')).Path
$tools=(Resolve-Path -LiteralPath (Join-Path $AndroidSdk 'build-tools/36.0.0')).Path
$expected=(Get-Content -LiteralPath "$file.sha256" -Raw).Trim()
$digest=(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
if ($expected -cne "$digest  River-1.2.0-isolated.apk") { throw '文件名或摘要不匹配' }
$stage=Join-Path ([IO.Path]::GetDirectoryName($file)) ('build/inspect-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($stage)
Push-Location -LiteralPath ([IO.Path]::GetDirectoryName($file))
$previousJava=$env:JAVA_HOME
try {
    $name=[IO.Path]::GetFileName($file)
    $facts=& "$tools/aapt.exe" dump badging $name
    if ($LASTEXITCODE -or !($facts -match "^package: name='io.github.riververse.reader.isolated' versionCode='3' versionName='1.2.0-isolated'") -or
        !($facts -match "^launchable-activity: name='io.github.riververse.reader.MainActivity'")) {
        throw '隔离包身份或入口不符'
    }
    $verified=& "$bin/java.exe" -jar "$tools/lib/apksigner.jar" verify --verbose --print-certs $name
    if ($LASTEXITCODE -or !($verified -match '^Signer #1 certificate DN: CN=River Isolated Test$') -or
        !($verified -match 'v2 scheme.*true$') -or !($verified -match 'v3 scheme.*true$')) {
        throw '测试签名校验失败'
    }
    $manifest=& "$tools/aapt.exe" dump xmltree $name AndroidManifest.xml
    $hasProfile=[bool]($manifest -match 'E: profileable') -and [bool]($manifest -match 'android:shell.*0xffffffff')
    $hasDebug=[bool]($manifest -match 'android:debuggable.*0xffffffff')
    if ($LASTEXITCODE -or $hasProfile -ne [bool]$Profileable -or $hasDebug -ne [bool]$WebDebug -or ($hasDebug -and $hasProfile)) {
        throw '调试开关或性能采集权限与预期不符'
    }
    Write-Host "Manifest profileable=$hasProfile debuggable=$hasDebug"
    & "$tools/zipalign.exe" -c -p 4 $name
    if ($LASTEXITCODE) { throw 'APK 对齐检查失败' }
    $facts | Select-String -Pattern '^package:|^launchable-activity:|^uses-permission:' | ForEach-Object { $_.Line }
    Write-Host "SHA-256 $digest. Signing v2/v3 and alignment OK."
    $zip=[IO.Compression.ZipFile]::OpenRead($file)
    try {
        $seen=[Collections.Generic.HashSet[string]]::new()
        $ca=$false
        foreach ($entry in $zip.Entries) {
            $item=$entry.FullName
            if (!$seen.Add($item)) { throw "重复条目 $item" }
            if ($item -cmatch '^res/raw/river_test_ca\.der$') { $ca=$true; continue }
            if ($item -cmatch '^META-INF/(RIVER-IS\.(SF|RSA)|MANIFEST\.MF)$') { continue }
            if ($item -cmatch '^(AndroidManifest\.xml|classes\.dex|resources\.arsc|res/drawable/river_sail\.xml|res/drawable/ic_river_notice\.xml|res/mipmap-anydpi-v\d+/ic_river\.xml|res/xml/river_test_network\.xml)$') { continue }
            if ($item -cnotmatch '^assets/([a-z0-9][a-z0-9_-]{0,70}\.(?:html|js|css|webp|jpg|svg)|reader-assets\.json)$' -or
                $entry.Length -gt 2MB -or $entry.Length -lt 1) { throw "非课件或资源超限 $item" }
            $path=Join-Path $stage $entry.Name
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$path)
            if ($entry.Name -match '\.(?:html|js|css|svg)$') {
                $source=[IO.File]::ReadAllText($path)
                if ($source -match '-----BEGIN .*PRIVATE KEY|github_pat_[a-z0-9_]|ghp_[A-Za-z0-9]{24}|river\.mobile\.sandbox\.\d{4}\.v\d+|wrangler\.jsonc|\.dev\.vars') {
                    throw "发现不应包含的开发或敏感内容 $item"
                }
                if (!$RelayOrigin -and $source -match 'https?://(?:127\.0\.0\.1|localhost|10\.0\.2\.2)(?=[:/])') {
                    throw "离线成品含临时地址 $item"
                }
            }
        }
        if (!$RelayOrigin -and ($ca -or $seen.Contains('res/xml/river_test_network.xml'))) { throw '离线包不能含测试证书配置' }
    } finally {
        $zip.Dispose()
    }
    $index=Get-Content -LiteralPath (Join-Path $stage 'reader-assets.json') -Raw | ConvertFrom-Json -AsHashtable
    if ($seen.Count -lt 1 -or $index.files.Count -ne @(Get-ChildItem -LiteralPath $stage -File).Count-1) {
        throw '存在清单之外的 APK 内容'
    }
    $env:JAVA_HOME=$JavaHome
    & node -e "const fs=require('node:fs'), c=require(process.argv[1]).publicConfig(fs.readFileSync(process.argv[2],'utf8')); if(c.origin!==(process.argv[3]||'') || !c.origin && (c.target || c.label)) throw Error('relay mismatch')" (Join-Path $PSScriptRoot 'reader-config.cjs') (Join-Path $stage 'progress-config.js') $RelayOrigin
    if ($LASTEXITCODE) { throw '中转配置检查失败' }
    & node (Join-Path $PSScriptRoot 'test-native.cjs') $stage
    if ($LASTEXITCODE) { throw 'JVM 测试未通过' }
    Write-Host "APK assets OK. Temporary unpack directory $stage"
} finally {
    $env:JAVA_HOME=$previousJava
    Pop-Location
}
