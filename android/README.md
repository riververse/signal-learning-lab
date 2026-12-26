# 江河奔涌 · 安卓联网阅读器

在安卓手机上打开[江河奔涌首页](https://riververse.github.io/signal-learning-lab/start/)，进入今天的课程和七个分站。课程由网站提供，网站更新后可以在页首下拉刷新。首次打开和加载未缓存的内容都需要网络。

## 安装与使用

1. 使用 Android 8.0 或更高版本，并保持系统 WebView 组件可用。在[发布页](https://github.com/riververse/signal-learning-lab/releases)下载同一版本的 APK 和校验文件。不要使用源码压缩包安装。
2. 如在 Windows 电脑上核对安装包，可运行下方命令。将哈希值与同版本的 `.apk.sha256` 文件逐位比较，一致后再安装。
3. 在手机上打开下载的 APK，按系统提示安装。如果手机由组织管理，请遵守设备上的安装限制。

```powershell
Get-FileHash .\River-1.0.0.apk -Algorithm SHA256
```

- 用系统返回键回到上一页。外部 HTTPS 链接交给系统浏览器。
- 应用的学习记录存放在应用自身的网页存储中，与手机浏览器分开。卸载应用或清除应用数据会丢失其中的本地记录。
- 动态生成的实验文件依赖网页的临时地址。需要导出时，请用手机浏览器打开相同课程，重新设置参数后导出。
- 应用仅声明联网权限，未打包学习记录、私有项目、签名密钥或 GitHub 凭据。

## 从源码自行构建

使用 Windows、PowerShell 7、JDK 21、Android SDK Platform 36、Build Tools 36.0.0。项目使用 Android 自带的 WebView 及 Java API，无 Gradle 和第三方运行库。包名为 `io.github.riververse.reader`，最低 API 26，目标 API 35。

在 `android` 目录打开终端。下列示例假设 `JAVA_HOME` 和 `ANDROID_HOME` 指向相应工具目录。自行构建使用自己的 PKCS12 密钥，示例别名为 `river`，库密码与密钥密码相同。密钥和产物目录都放在仓库之外。

```powershell
$env:RIVER_STORE_PASS = Read-Host '签名库密码' -MaskInput
try {
    .\build.ps1 -KeyStore 'C:\keys\reader.p12' -OutDir 'C:\build\reader' -KeyAlias river
} finally {
    Remove-Item Env:RIVER_STORE_PASS -ErrorAction SilentlyContinue
}
```

脚本编译资源和 Java 源码，生成 DEX 字节码，依次执行 APK 对齐、签名、签名校验、对齐校验和清单检查。交付文件仅包括输出目录顶层的 `River-版本号.apk` 和对应的 `.sha256`，`build` 子目录只用于过程文件。

应用本身升级时，修改 `AndroidManifest.xml` 中的 `versionName`，递增 `versionCode`，使用与原安装包相同的密钥。不同签名的自建包无法直接覆盖官方包。

构建参考见 [Android 命令行工具](https://developer.android.com/tools)、[APK 签名工具](https://developer.android.com/tools/apksigner)和[签名密钥管理](https://developer.android.com/studio/publish/app-signing)。
