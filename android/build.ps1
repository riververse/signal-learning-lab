#requires -Version 7.0
<#
.SYNOPSIS
  编译并签名江河奔涌联网阅读器。在 Windows 上的 PowerShell 7 中执行。
.DESCRIPTION
  使用已安装的 JDK、Android SDK 和 Node.js，核对已发布网页资源清单。
  仅复制允许的静态读本文件作为启动底稿，不复制浏览记录和私人文件。
  传入仓库外的 PKCS12 密钥库和输出目录。签名密码只通过当前进程的
  RIVER_STORE_PASS 提供，密钥与密钥库的密码须相同。
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$KeyStore,
    [Parameter(Mandatory)][string]$OutDir,
    [string]$KeyAlias = 'river',
    [string]$AndroidSdk = $env:ANDROID_HOME,
    [string]$JavaHome = $env:JAVA_HOME
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# 子进程非零退出时立即终止，避免误把上次成功生成的文件当成本次结果。
function Invoke-RiverTool([string]$Tool, [string[]]$Arguments) {
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "构建在 $([IO.Path]::GetFileName($Tool)) 阶段终止，退出码 $LASTEXITCODE"
    }
}

if (!$JavaHome -or !$AndroidSdk) { throw '请提供 JavaHome 和 AndroidSdk 目录。' }
if (!$env:RIVER_STORE_PASS) { throw '当前进程没有设置 RIVER_STORE_PASS。' }
$bin = Join-Path (Resolve-Path -LiteralPath $JavaHome).Path 'bin'
$sdk = (Resolve-Path -LiteralPath $AndroidSdk).Path
$tools = Join-Path $sdk 'build-tools/36.0.0'
$platform = Join-Path $sdk 'platforms/android-36/android.jar'
$store = (Resolve-Path -LiteralPath $KeyStore).Path
$dest = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
$repo = (Get-Item -LiteralPath $PSScriptRoot).Parent.FullName.TrimEnd('\') + '\'
foreach ($path in @($store, ($dest.TrimEnd('\') + '\'))) {
    if ($path.StartsWith($repo, [StringComparison]::OrdinalIgnoreCase)) {
        throw '签名文件和产物请放在仓库外。'
    }
}
$manifest = Join-Path $PSScriptRoot 'AndroidManifest.xml'
if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot 'src/io/github/riververse/reader/MainActivity.java') -PathType Leaf)) {
    throw '找不到阅读器入口 MainActivity.java。'
}
$meta = [xml][IO.File]::ReadAllText($manifest)
$ns = 'http://schemas.android.com/apk/res/android'
$version = $meta.manifest.GetAttribute('versionName', $ns)
$minimum = $meta.manifest.'uses-sdk'.GetAttribute('minSdkVersion', $ns)
if ($version -notmatch '^\d+\.\d+\.\d+$' -or $minimum -notmatch '^\d+$') {
    throw '请在清单中填写三段式版本号及最低 Android API 版本。'
}

# 每次使用独立目录。SDK 工具以相对路径处理 APK，兼容含中文的工作区。
$name = "River-$version.apk"
$job = Join-Path $dest ('build/' + [guid]::NewGuid().ToString('N'))
foreach ($sub in @('generated','classes','dex')) {
    [void][IO.Directory]::CreateDirectory((Join-Path $job $sub))
}
Push-Location -LiteralPath $job
try {
    Copy-Item -LiteralPath $manifest -Destination 'AndroidManifest.xml'
    foreach ($folder in @('res','src')) {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $folder) -Destination $folder -Recurse
    }
    # 变更网站后先更新资源清单，避免同一资源在服务器、安装包内对应不同版本。
    Invoke-RiverTool 'node' @((Join-Path $PSScriptRoot 'bundle-index.cjs'),'--assets',(Join-Path $job 'assets'))
    $relativePlatform = [IO.Path]::GetRelativePath($job, $platform)
    Invoke-RiverTool "$tools/aapt2.exe" @('compile','--dir','res','-o','compiled.zip')
    Invoke-RiverTool "$tools/aapt2.exe" @('link','-I',$relativePlatform,'--manifest','AndroidManifest.xml','--java','generated','-A','assets','-o','unsigned.apk','compiled.zip')
    $sources = @(Get-ChildItem -LiteralPath 'src','generated' -Filter '*.java' -Recurse -File | ForEach-Object { $_.FullName })
    Invoke-RiverTool "$bin/javac.exe" (@('-encoding','UTF-8','--release','8','-classpath',$platform,'-d','classes') + $sources)
    Invoke-RiverTool "$bin/jar.exe" @('cf','classes.jar','-C','classes','.')
    Invoke-RiverTool "$bin/java.exe" @('-cp',"$tools/lib/d8.jar",'com.android.tools.r8.D8','--release','--min-api',$minimum,'--lib',$platform,'--output','dex','classes.jar')
    Invoke-RiverTool "$bin/jar.exe" @('uf','unsigned.apk','-C','dex','classes.dex')
    Invoke-RiverTool "$tools/zipalign.exe" @('-p','4','unsigned.apk','aligned.apk')

    # 对齐后再签名。签名、校验和对齐检查全部通过，才替换交付目录中的文件。
    $signer = "$tools/lib/apksigner.jar"
    Invoke-RiverTool "$bin/java.exe" @('-jar',$signer,'sign','--ks',$store,'--ks-key-alias',$KeyAlias,'--ks-pass','env:RIVER_STORE_PASS','--key-pass','env:RIVER_STORE_PASS','--v4-signing-enabled','false','--out',$name,'aligned.apk')
    Invoke-RiverTool "$bin/java.exe" @('-jar',$signer,'verify','--verbose','--print-certs',$name)
    Invoke-RiverTool "$tools/zipalign.exe" @('-c','-p','4',$name)
    Invoke-RiverTool "$tools/aapt.exe" @('dump','badging',$name)
    $hash = (Get-FileHash -LiteralPath $name -Algorithm SHA256).Hash.ToLowerInvariant()
    Copy-Item -LiteralPath $name -Destination $dest -Force
    [IO.File]::WriteAllText((Join-Path $dest "$name.sha256"), "$hash  $name" + [Environment]::NewLine, [Text.Encoding]::ASCII)
    Write-Host "SHA-256  $hash"
    Write-Host (Join-Path $dest $name)
} finally {
    Pop-Location
}
