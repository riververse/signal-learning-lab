# 江河奔涌 · 安卓联网阅读器

默认打开[随身读本](https://riververse.github.io/signal-learning-lab/start/pocket.html)。底部四栏为今日、探索、实验室、我的。课程和练习随安装包提供，联网分站、外部资料、更新和跨端续学需另有网络及相应权限。

## 本轮独立测试包

真机性能采集、独立调试构建、系统跟踪和缺失样本处理见[安卓性能采集](./perf/README.md)。

测试包显示为「江河奔涌·测试」，文件名 `River-1.2.0-isolated.apk`，版本 `1.2.0-isolated`，内部版本 3，包名 `io.github.riververse.reader.isolated`。与正式应用分开安装和保存数据，不能覆盖正式版。测试只使用合成学习记录，不能使用正式票据。无需卸载或清理原应用。

- 默认离线构建没有中转地址和测试证书。WebView 保持原 HTTPS 来源，静态请求只读取包内索引，缺失项不向线上补取。外部浏览器跳转、生产版本检查、日报查刊、在线课件更新均停用。工程日报与应用版本的开关、时间仅在本机保存，隔离包不会为它们调度联网任务。其余三类可独立开启并在本机安排。
- 如需本地联调，用下面的独立构建命令生成带测试中转的本机包。两种包请分开输出。默认每次新建临时测试签名，若需要跨版本保留测试数据，在首次构建前于安全的本地终端单独设置 `RIVER_TEST_STORE_PASS`，后续用同一输出目录和同一测试口令。禁止沿用正式签名。不要把 `build`、`test-keys`、证书或中转配置打包分发。
- 测试版只更改临时清单及必要的临时资源。正式包名、签名入口、原站点来源、`river.private.progress.v1` 和线上版本清单保持原样。不要对测试包运行发布索引脚本。

### 一次完整的本机构建

需要 Windows、PowerShell 7、Node.js 22、JDK 21、Android SDK Platform 36 和 Build Tools 36.0.0。将 `JAVA_HOME` 和 `ANDROID_HOME` 指向对应目录。在包含 `android` 与 `start` 的仓库根目录运行。前两行用于课件更新后重新生成清单，单纯核验时从第三行开始。

```powershell
node android/pocket-catalog.cjs
node android/bundle-index.cjs
node android/pocket-catalog.cjs --check
node android/bundle-index.cjs --check
node android/test-native.cjs
$out = '../output/trio/android/offline'
& ./android/build.ps1 -Isolated -OutDir $out
& ./android/inspect-test.ps1 -Apk "$out/River-1.2.0-isolated.apk"
```

`inspect-test.ps1` 会检查独立包名、启动入口、签名、对齐和 SHA-256，仅提取白名单内的课件到本次构建目录，使用实际 Java 代码逐项核对大小和哈希，再重放模拟更新与离线启动。它不能代替真机 WebView 验收。

### 可选的本机 HTTPS 联调

需先按服务工程说明启动隔离代理并生成测试 CA 公共证书和临时目标，不能复制服务端私钥。用受控测试设备通过 `adb reverse` 访问主机的本地代理。设备没有可信系统证书时只给隔离 APK 配置对应的公共 CA，不修改系统证书库，不忽略证书错误。下列目录相对于应用仓库根目录，目标值由代理本次生成。

```powershell
$tls = '../output/trio/apk-tls'
$out = '../output/trio/android/device'
$origin = 'https://127.0.0.1:38443'
$target = (Get-Content -LiteralPath "$tls/target.txt" -Raw).Trim()
& ./android/build.ps1 -Isolated -OutDir $out -RelayOrigin $origin -RelayTarget $target -RelayCa "$tls/ca.pem"
& ./android/inspect-test.ps1 -Apk "$out/River-1.2.0-isolated.apk" -RelayOrigin $origin
```

仅当已确认选中一台专用测试设备、该设备没有同名测试应用且中转已启动时，使用以下命令。若已存在测试应用，先确认该设备版本、签名和保留数据方案，不卸载、不清数据，不强制覆盖。

```powershell
adb devices
adb reverse tcp:38443 tcp:38443
adb install "$out/River-1.2.0-isolated.apk"
adb shell am start -n io.github.riververse.reader.isolated/io.github.riververse.reader.MainActivity
# 结束联调后仅移除本次设置的转发
adb reverse --remove tcp:38443
```

首次从「我的 → 进度与同步」检查目标及设备类型。使用隔离服务为这台测试设备单独签发的测试配对码，确认短指纹、读写权限和范围。在另一台测试电脑使用独立票据。仅在旧流程中需要导出登记文件，文件选择器只保存当前应用的编号、公钥与目标。拒绝证书异常、过期票据或目标不符，保持本机学习可用。设备不应向外部浏览器转交配对或文件导出任务。

### 正式配置留待授权后注入

默认 `start/progress-config.js` 为空。后续只接收 `river-config.cjs client` 输出的单行公开配置，按原站点生成流程更新源码和清单。正式构建须传相同的 `-RelayOrigin` 与 `-RelayTarget`，两者均空则保持关闭。不要传签名私钥、设备票据、云端凭据或测试 CA。若网页中转地址改变，旧 APK 不会自动信任新目标，先完成旧队列盘点与用户授权，再升级同签名的正式客户端。

客户端只允许指定 HTTPS 来源的后台 POST 和必要预检，精确路径为 `/v1/progress`、`/v2/pair`、`/v2/sync/{capabilities,snapshot,pull,push}`、`/v2/device/{scopes,unbind}` 和 `/v2/privacy/delete`。客户端保留签名、TLS 校验和跨源校验。应用内不同项目可能共享同一 HTTPS 来源，不能假设路径之间有独立的网页存储，也不能依赖不可导出私钥阻止同源恶意脚本代签。

### 设备验收清单

以下属于待设备验证，不计入 JVM、桌面浏览器或 APK 静态检查结果。

1. 比对新测试应用和此前保留合成数据的同签名测试安装。断网冷启动，检查今日、搜索、完整日课、正文、函数与实验。用横竖屏、手势导航、三键导航、刘海、分屏、字号 130% 与 150% 核对底栏和软键盘，检查读屏焦点。
2. 依次打开输入框、对话框、函数选择器、正文目录和普通推导。逐次系统返回，只处理当前最上层，保留展开的推导与来源列表位置。拖动图表、输入、选文字、缩放和非顶部下拉均不触发更新。隔离包下拉应说明不访问正式站。正式课件的失败回退和下次启用可在 JVM 中复测。
3. 把直线实验周期改为 80 μs，退后台、旋转、恢复及系统回收后重开。检查草稿仍可用，答题没有重复入队。分别测试冷启动和主进程存活时的前后台切换。
4. 本机 HTTPS 联调时检查应用实际 Origin、预检、证书错误、旧登记导出的设备编号及权限。电脑第 4 周第 2 课调为 0.5 ms、停在第 4 拍，手机恢复到 1.5 ms / 180 mm。手机下一拍为 2 ms / 200 mm，电脑无需刷新即可接续。再测试离线、冲突、撤销和重复进入同步面板 20 次。
5. 隔离包断网后点「我的 → 检查应用更新」，核对已安装版本和「仅本机演示」提示。展开「其他演示情景」，分别选择「模拟发现新版」「模拟检查失败」。前者没有下载按钮，后者可重新检查，恢复到本机相同版本。按返回键后应保留原页面和滚动位置。横屏、竖屏和大号字体都应能向下滚动看到各项操作。

### 应用与课件分开更新

- 安装包的版本号在「我的 → 检查应用更新」查看。正式版由原生阅读器请求固定的 `start/android-latest.json`。版本名称和内部版本码均递增才提供下载。两项都相等时显示当前已经是最新版，两项都较低时保留本机较新的版本。两项方向矛盾、清单格式错误、断网或超时均须重新检查。失败不覆盖上次成功检查的时间。
- 新版本面板展示版本号、大小和说明，可展开校验值。点击「下载更新」后才将本项目的固定 GitHub Releases 安装包链接交给浏览器，需手动核对文件和确认安装。没有静默安装、后台下载或自动卸载操作。
- 隔离测试版只用本机构造的模拟清单验证流程，不会查询公开版本或升级到正式版。它与正式版拥有独立的应用标识和数据目录。下拉刷新只检查课件。
- 随身读本通过入口里实际加载的 pocket-edition.css 识别本次改版。旧站点缺少该文件，或只上传样式却仍在提供旧入口时，整批更新会被拒绝。重启发现这种缓存会改用安装包内的完整读本，不重置阅读进度和配对。兼容更新可调整版本参数，保留同样的样式引用格式。
- `node test-native.cjs` 使用独立 JVM 检查版本比较、渠道隔离、清单字段、读取上限和下载路径，另测原有课件快照和导航策略。它不能替代 Android 上的原生弹窗、系统安装器和正式联网测试。

### 消息与提醒

在「我的 → 消息与提醒」按需开启，五个开关初始都关闭。修改时间或星期立即保存，从手机当地时间的下一次设定时刻开始。可先点「发送一条测试通知」核对系统状态，点击测试通知回到设置页，不改变课程或提醒计划。Android 13 起，首次主动开启可用的提醒时会申请[通知权限](https://developer.android.com/develop/ui/views/notifications/notification-permission)。拒绝后仍可阅读，之后可在此页进入系统设置，分别恢复总开关和分类通知。

| 类别 | 初始时刻 | 打开后做什么 |
| --- | --- | --- |
| 工程日报 | 每天 07:00 | 打开通知所指日期的存档。正式版按北京时间核对当日期号、正文和两栏数量，AI 编程工具与嵌入式工程数量相同且非空才推送。缺刊或断网时当日稍后补查 |
| 每日认知课 | 每天 10:00 | 交给读本继续未完成的判断练习，提醒不显示答案 |
| 每日学习推荐 | 每天 20:00 | 由读本按当前进度选出实际推荐课文，尊重手动选择和续读位置 |
| 行业周报 | 每周日 09:00 | 可改星期，打开「本周观察」的行业前沿与实验。这是每周阅读提醒，不代表又有新文章发布 |
| APP 版本更新 | 每天 12:00 | 正式版发现高于已安装且没有提醒过的版本才发通知，点击后重新核对清单并展示说明。下载和安装均需用户确认 |

提醒偏好、已发期号和一次性点击票据保存在独立的 `river.notifications.v1`。与网页阅读记录、认知草稿及待同步队列分开。启动器忽略外部传入的网址，只有本机签发的通知能按固定栏目和受限期号跳转。关掉提醒会撤销旧票据，重新开启保留已提醒期号。

采用 Android [持久化单次任务](https://developer.android.com/reference/android/app/job/JobInfo.Builder#setPersisted(boolean))，重启、覆盖安装或时区改变后核对并重排。系统省电、锁屏或断网可能使实际提醒延后。网络请求在[后台工作线程](https://developer.android.com/reference/android/app/job/JobService)完成，Android 9 起使用[任务分配的网络](https://developer.android.com/reference/android/app/job/JobParameters#getNetwork())。不申请精确闹钟、常驻服务或自动安装权限。

本机执行 `node android/test-native.cjs` 检查日历、周报跨周、版本比较、改时失效、同一期去重、日报错期和通知跳转。没有日报存档时输出 `fixtures only`，只验证合成网页的解析。还需在授权设备上分项测试权限拒绝与恢复、改时、单渠道禁用、锁屏、省电、重启、前后台与冷启动点击。正式联网查刊、跨天点击旧日报、版本复查及同签名升级保留配对与队列须独立验收，隔离包不能替代。

## 正式版本安装与使用

1. 使用 Android 8.0 或更高版本，并保持系统 WebView 组件可用。在[发布页](https://github.com/riververse/signal-learning-lab/releases)下载同一版本的 APK 和校验文件。不要使用源码压缩包安装。
2. 如在 Windows 电脑上核对安装包，可运行下方命令。将哈希值与同版本的 `.apk.sha256` 文件逐位比较，一致后再安装。
3. 在手机上打开下载的 APK，按系统提示安装。如果手机由组织管理，请遵守设备上的安装限制。

```powershell
Get-FileHash .\River-1.2.0.apk -Algorithm SHA256
```

- 旧版需使用相同签名、原包名的正式 APK 覆盖安装。签名不匹配时停止安装，勿卸载或清空数据。1.2.0 保留「我的 → 检查应用更新」，每次手动查询都重新核对。自动检查改为单独授权的提醒任务，不再在打开读本时自动弹窗。
- 课件更新与安装包分开。应用每四小时最多主动核对一次公开资源清单，顶部下拉可立即检查。全部文件校验通过后，下一次打开页面才使用新内容。更新中断时继续使用上一版。
- 用系统返回键回到上一页。外部 HTTPS 链接交给系统浏览器。课内问答在本机显示教学解答。追问时先核对文字，再复制并打开 ChatGPT，手动粘贴发送。
- 应用的学习记录存放在应用自身的网页存储中，与手机浏览器分开。卸载应用或清除应用数据会丢失其中的本地记录。
- 动态生成的实验文件依赖网页的临时地址。需要导出时，请用手机浏览器打开相同课程，重新设置参数后导出。
- 应用声明联网、读取网络状态、发送通知和接收开机完成广播四项权限。未打包学习记录、私有项目、签名密钥或 GitHub 凭据。

## 从源码自行构建

使用 Windows、PowerShell 7、JDK 21、Android SDK Platform 36、Build Tools 36.0.0。项目使用 Android 自带的 WebView 及 Java API，无 Gradle 和第三方运行库。包名为 `io.github.riververse.reader`，最低 API 26，目标 API 35。

在 `android` 目录打开终端。另需 Node.js 22 或更高版本生成课程目录和资源清单。每次修改公开课件后顺序运行下面两条命令并提交生成的 `start/pocket-catalog.js` 与 `start/reader-assets.json`，只核对时在各命令后加 `--check`。

```powershell
node pocket-catalog.cjs
node bundle-index.cjs
```

下列示例假设 `JAVA_HOME` 和 `ANDROID_HOME` 指向相应工具目录。自行构建使用自己的 PKCS12 密钥，示例别名为 `river`，库密码与密钥密码相同。密钥和产物目录都放在仓库之外。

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

发布时同步修改网页中的下载链接，用 `node release-index.cjs 已签名的安装包路径 "更新说明"` 生成 `start/android-latest.json`。在 GitHub Releases 使用 `river-android-v版本号` 标签和 `River-版本号.apk` 文件名，发布后核对在线清单与实际下载文件的一致性。

构建参考见 [Android 命令行工具](https://developer.android.com/tools)、[APK 签名工具](https://developer.android.com/tools/apksigner)和[签名密钥管理](https://developer.android.com/studio/publish/app-signing)。
