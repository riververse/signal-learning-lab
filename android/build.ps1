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
    [Parameter(Mandatory, ParameterSetName='Release')][string]$KeyStore,
    [Parameter(Mandatory)][string]$OutDir,
    [Parameter(ParameterSetName='Release')][string]$KeyAlias = 'river',
    [Parameter(Mandatory, ParameterSetName='Isolated')][switch]$Isolated,
    [Parameter(ParameterSetName='Isolated')][string]$RelayCa,
    [Parameter(ParameterSetName='Isolated')][switch]$Profileable,
    [Parameter(ParameterSetName='Isolated')][switch]$WebDebug,
    [string]$RelayOrigin = '',
    [string]$RelayTarget = '',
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
if ($Profileable -and $WebDebug) { throw '性能计时版与调试版必须分开构建。' }
if ($WebDebug -and ($RelayOrigin -or $RelayTarget -or $RelayCa)) { throw '调试版仅可使用离线合成数据。' }
if (!$Isolated -and !$env:RIVER_STORE_PASS) { throw '当前进程没有设置 RIVER_STORE_PASS。' }
$bin = Join-Path (Resolve-Path -LiteralPath $JavaHome).Path 'bin'
$sdk = (Resolve-Path -LiteralPath $AndroidSdk).Path
$tools = Join-Path $sdk 'build-tools/36.0.0'
$platform = Join-Path $sdk 'platforms/android-36/android.jar'
$dest = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
$repo = (Get-Item -LiteralPath $PSScriptRoot).Parent.FullName.TrimEnd('\') + '\'
if ($Isolated) {
    # 测试包只能在仓库外生成专用密钥，禁止传正式密钥或沿用正式签名口令。
    $KeyAlias = 'river-isolated'
    $store = Join-Path $dest 'test-keys/river-isolated.p12'
    $passwordName = 'RIVER_TEST_STORE_PASS'
    if ($RelayCa) { $RelayCa = (Resolve-Path -LiteralPath $RelayCa).Path }
} else {
    $store = (Resolve-Path -LiteralPath $KeyStore).Path
    $passwordName = 'RIVER_STORE_PASS'
}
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
if ($Isolated) { $name = 'River-1.2.0-isolated.apk' }
$job = Join-Path $dest ('build/' + [guid]::NewGuid().ToString('N'))
foreach ($sub in @('generated','classes','dex')) {
    [void][IO.Directory]::CreateDirectory((Join-Path $job $sub))
}
$temporaryPassword = $false
Push-Location -LiteralPath $job
try {
    if ($Isolated) {
        # 只改构建副本。保留 Java 包与资源类 R 的命名空间，应用身份与数据目录独立。
        $meta.manifest.SetAttribute('package','io.github.riververse.reader.isolated')
        [void]$meta.manifest.SetAttribute('versionName',$ns,'1.2.0-isolated')
        [void]$meta.manifest.SetAttribute('versionCode',$ns,'3')
        [void]$meta.manifest.application.SetAttribute('label',$ns,'江河奔涌·测试')
        if ($Profileable) {
            # Android 10 及以上仅对性能采集开放 shell 分析权限，不开启调试器。
            $entry=$meta.CreateElement('profileable')
            [void]$entry.SetAttribute('shell',$ns,'true')
            [void]$meta.manifest.application.AppendChild($entry)
            [void]$meta.manifest.application.SetAttribute('label',$ns,'江河奔涌·性能测试')
        } elseif ($WebDebug) {
            # 只在明确构建离线排障包时允许查看 WebView。不得把此包作为性能实测样本。
            [void]$meta.manifest.application.SetAttribute('debuggable',$ns,'true')
            [void]$meta.manifest.application.SetAttribute('label',$ns,'江河奔涌·离线调试')
        }
        [void]$meta.manifest.application.activity.SetAttribute('name',$ns,'io.github.riververse.reader.MainActivity')
        if ($RelayCa) { [void]$meta.manifest.application.SetAttribute('networkSecurityConfig',$ns,'@xml/river_test_network') }
        $meta.Save((Join-Path $job 'AndroidManifest.xml'))
    } else {
        Copy-Item -LiteralPath $manifest -Destination 'AndroidManifest.xml'
    }
    foreach ($folder in @('res','src')) {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $folder) -Destination $folder -Recurse
    }
    # 变更网站后先更新资源清单，避免同一资源在服务器、安装包内对应不同版本。
    Invoke-RiverTool 'node' @((Join-Path $PSScriptRoot 'bundle-index.cjs'),'--assets',(Join-Path $job 'assets'))
    $profile = if ($Profileable) { 'profileable' } elseif ($WebDebug) { 'webdebug' } elseif ($Isolated) { 'isolated' } else { 'release' }
    Invoke-RiverTool 'node' @((Join-Path $PSScriptRoot 'reader-config.cjs'),$profile,"origin=$RelayOrigin","target=$RelayTarget","ca=$RelayCa")
    $relativePlatform = [IO.Path]::GetRelativePath($job, $platform)
    Invoke-RiverTool "$tools/aapt2.exe" @('compile','--dir','res','-o','compiled.zip')
    Invoke-RiverTool "$tools/aapt2.exe" @('link','-I',$relativePlatform,'--manifest','AndroidManifest.xml','--custom-package','io.github.riververse.reader','--java','generated','-A','assets','-o','unsigned.apk','compiled.zip')
    $sources = @(Get-ChildItem -LiteralPath 'src','generated' -Filter '*.java' -Recurse -File | ForEach-Object { $_.FullName })
    Invoke-RiverTool "$bin/javac.exe" (@('-J-Dstderr.encoding=UTF-8','-encoding','UTF-8','--release','8','-classpath',$platform,'-d','classes') + $sources)
    Invoke-RiverTool "$bin/jar.exe" @('cf','classes.jar','-C','classes','.')
    Invoke-RiverTool "$bin/java.exe" @('-cp',"$tools/lib/d8.jar",'com.android.tools.r8.D8','--release','--min-api',$minimum,'--lib',$platform,'--output','dex','classes.jar')
    Invoke-RiverTool "$bin/jar.exe" @('uf','unsigned.apk','-C','dex','classes.dex')
    Invoke-RiverTool "$tools/zipalign.exe" @('-p','4','unsigned.apk','aligned.apk')

    # 对齐后再签名。签名、校验和对齐检查全部通过，才替换交付目录中的文件。
    $signer = "$tools/lib/apksigner.jar"
    if ($Isolated -and !(Test-Path -LiteralPath $store)) {
        if (!$env:RIVER_TEST_STORE_PASS) {
            # 无人值守构建只需一次性口令。复用密钥请在首次构建前设置独立测试口令。
            $temporaryPassword = $true
            $env:RIVER_TEST_STORE_PASS = [guid]::NewGuid().ToString('N')
            $store = Join-Path $job 'river-isolated.p12'
        } else {
            [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($store))
        }
        Invoke-RiverTool "$bin/keytool.exe" @('-J-Dstderr.encoding=UTF-8','-genkeypair','-alias',$KeyAlias,'-keystore',$store,'-storetype','PKCS12','-storepass:env',$passwordName,'-keypass:env',$passwordName,'-keyalg','RSA','-keysize','2048','-validity','365','-dname','CN=River Isolated Test')
    }
    if ($Isolated -and !$env:RIVER_TEST_STORE_PASS) { throw '已有测试密钥，请提供独立测试口令 RIVER_TEST_STORE_PASS，或换用新的输出目录。' }
    Invoke-RiverTool "$bin/java.exe" @('-jar',$signer,'sign','--ks',$store,'--ks-key-alias',$KeyAlias,'--ks-pass',"env:$passwordName",'--key-pass',"env:$passwordName",'--v4-signing-enabled','false','--out',$name,'aligned.apk')
    Invoke-RiverTool "$bin/java.exe" @('-jar',$signer,'verify','--verbose','--print-certs',$name)
    Invoke-RiverTool "$tools/zipalign.exe" @('-c','-p','4',$name)
    Invoke-RiverTool "$tools/aapt.exe" @('dump','badging',$name)
    $hash = (Get-FileHash -LiteralPath $name -Algorithm SHA256).Hash.ToLowerInvariant()
    Copy-Item -LiteralPath $name -Destination $dest -Force
    [IO.File]::WriteAllText((Join-Path $dest "$name.sha256"), "$hash  $name" + [Environment]::NewLine, [Text.Encoding]::ASCII)
    Write-Host "SHA-256  $hash"
    Write-Host (Join-Path $dest $name)
} finally {
    if ($temporaryPassword) { Remove-Item Env:RIVER_TEST_STORE_PASS -ErrorAction SilentlyContinue }
    Pop-Location
}
