# 安卓性能采集

本目录只用于受控的测试设备和合成数据。默认命令不连接设备。构建、统计和启动探针都不能代替真机验收。

## 离线自检

在应用仓库根目录用 PowerShell 7、Node.js 22、JDK 21 和 Android SDK 36 执行。先按上一级 README 更新课件索引和目录。输出目录应在仓库外。

```powershell
node --test android/perf/*.test.cjs
node android/perf/capture.cjs
node android/perf/summarize.cjs
$out = '../output/trio/android/profile'
& ./android/build.ps1 -Isolated -Profileable -OutDir $out
$apk = "$out/River-1.2.0-isolated.apk"
& ./android/inspect-test.ps1 -Apk $apk -Profileable
```

正常测试构建不带性能开关。计时版使用 Android 10 起支持的 `profileable`，不开网页调试。定位内存、监听器和脚本问题时另用 `-WebDebug` 替代构建和校验命令中的 `-Profileable`，选择单独目录。它只接受离线测试，允许调试器读取 WebView，仅限专用设备。两种选项互斥，正式构建不支持。不同测试签名不能互相覆盖。

## 专用设备上的启动探针

先由操作者确认一台测试设备已安装与本机文件完全一致的性能包，设备不存个人资料，ADB 已获授权。应用停在第一课的今日页，屏幕解锁、无弹层。ADB、ANDROID_HOME、设备刷新率及本机 APK 路径需正确。把下面的测试设备序号和实际刷新率换成当前值，设备代号不能填序号。输出目录必须是新的，父目录已存在。

```powershell
$common = @('--capture','--serial','测试设备序号','--apk',$apk,'--device','low-a','--tier','low','--hz','60','--network','offline','--cache','warm')
node android/perf/capture.cjs @common --probe cold --attempts 20 --out "$out/first-course-cold"
node android/perf/capture.cjs @common --probe resume --attempts 20 --out "$out/first-course-warm"
node android/perf/summarize.cjs "$out/first-course-cold/observations.jsonl" "$out/first-course-warm/observations.jsonl"
node android/perf/capture.cjs @common --probe observe --seconds 65 --trace --out "$out/scroll-run-1"
```

- 设备类型为 `low`、`mid` 或 `emulator`。网络与缓存参数是操作者记录的实际条件，脚本不会更改设备网络、系统配置或清除缓存。计时前先核对独立包名、性能开关和已安装文件的 SHA-256。
- `cold` 每轮只停止专用测试进程，`resume` 从测试应用回到桌面再以前台单实例重开。两者通过固定测试动作在今日第一课交替触发 18、19 μs 的真实控件处理，并检查选中状态与 0.9936°、1.0008°。这个动作会改变测试设备的本地实验参数。未配置中转的隔离性能版才会响应。普通启动、调试版和正式版均不自动点击。
- `observe` 不操作页面，由操作者在采集窗口内完成目标交互。保存应用内存前后值和系统帧数据。可加 `--trace` 取本机 Perfetto 跟踪，原始跟踪可能带系统信息，不要公开。单独录屏，不与计时同时进行。旧系统没有完整帧时间线时需记录限制。
- 单调时间取自 Android `elapsedRealtimeNanos`。系统跟踪按 `River/start → cover → web_ready → committed → content → visible → probe_start → probe_changed → probe_frame` 查看。冷启的 `start` 在 Activity 创建入口，暖启从 `resumed` 开始。结束标志只表示已核验显示值，且合成器回调后走到绘制周期。它不包含进程创建前的调度，也不能保证物理显示完成。因此自动输出为 `P01/probe`、`P02/probe`。正式验收另从系统启动事件到显示帧计时，在原课检查段落与拍次。禁止把两台设备的时间戳直接相减。

## 遇到空屏或卡顿

启动未完成时，`observations.jsonl` 的 `cause` 记录首次缺失的阶段或已确认的异常，保留已有的各阶段耗时。缺少日志只能判为未完成。

| 代号 | 如何排查 |
|---|---|
| `missing_cover`、`missing_web_ready` | 先看活动创建、启动封面和网页组件初始化 |
| `missing_content`、`missing_visible` | 检查课件读取、正文生成、合成回调和封面退出 |
| `probe_miss`、`missing_probe_changed`、`missing_probe_frame` | 核对今日第一课、弹层覆盖、按钮反馈和绘制回调 |
| `recreated`、`renderer_gone`、`paused` | 分别按重建、渲染器退出或切到后台复查 |
| `launch_failed`、`process_missing`、`log_unavailable` | 核对 ADB 环境、应用进程、调试授权和日志可用性 |

如果应用停在疑似空白页面，先单独重现场景。仅在本人授权、已关闭通知、无私密数据的专用测试设备上运行下列可选命令。这个模式使用系统屏幕缓冲，不能保证系统浮层绝不出现。请勿同时计时、录屏、锁屏或切换应用。

```powershell
node android/perf/capture.cjs @common --probe screen --out "$out/blank-check-1"
```

每帧前后检查前台进程和焦点，只在内存中分析像素，清零缓冲，输出 `screen.json`，不存图片。连续三次各间隔至少 700 毫秒。中央区域亮度集中在单一值附近的比例达到 99.8% 时记为疑似纯色帧，分白、黑和其他纯色。三帧都命中记 `persistent-flat`，部分命中记 `intermittent-flat`。焦点变化或格式不支持记 `focus-changed` 或 `unavailable`，以上均返回退出码 2。`varied` 只说明三帧均有可见变化的像素分布，静止封面、错页和无响应仍要检查。短暂空屏也可能落在取样间隙。

用 `observe` 追查卡顿时，脚本会保存起始帧表 `frames-before.csv`、结束帧表 `frames.csv` 和 `frame-diagnosis.json`。按每帧的 `IntendedVsync`、`FrameDeadline`、`FrameCompleted` 比较实际预算。排除起始表已出现的时间、重复、标记异常或缺项的帧，保留各类计数。最长帧按 `SyncQueued` 分成提交前后两段，便于在跟踪中定位。若 `baseline_seen` 为假，无法排除旧帧。若 `span_ms` 明显小于本轮时长，只覆盖了循环缓存末尾。旧版安卓缺截止列时不推算结果。此处属于应用框架诊断，P05 最终仍需完整时段的屏幕呈现证据。

## 验收数据

按机型、系统、WebView、渲染进程版本、刷新率、分辨率、电量、温度、网络、缓存和课件版本分组。记录不含设备序号、私有学习内容和配对信息。分别测约 4 GB 低端机、中端机和模拟器。当前源代码基线与新代码用相同入口、数据和设备复测。用新版外壳加载旧课件只能比较课件部分。

| 用例 | 补齐的硬件证据 |
|---|---|
| P01、P02 | 首装、离线及常规冷启动分开各 20 次，暖恢复 20 次，系统回收重建单列。系统跟踪确认正文可操作，不能以封面作为结束 |
| P03、P04 | 预置索引后，中文组词、英文检索、目录、上一节、下一节、跨篇、术语返回各 50 次。以真实输入到结果可点击或标题可见可操作计时 |
| P05 | 连续滚动 60 秒和拖图 30 秒各 3 轮。实际显示截止时间逐帧比较。慢帧占比应小于 5%，复查 ≥100 ms 停顿归属 |
| P06 | 目录、深链、解释、实验、返回共 50 轮。在 0、10、20、30、50 轮同样空闲后取样。补充渲染进程 PSS、JS 堆、DOM、监听、观察器、定时器与动画回调。调试版只用于定位 |
| P07、P08 | 在本地隔离联调环境分别注入慢响应、超时、限流、确认丢失和抖动。记录本地写入、回执、对端可继续的关联编号和请求增量。另做后台 60 秒、低内存、渲染器退出、损坏升级和断网恢复，逐入口记录传输和执行耗时 |

正式数据使用每行一个 JSON 对象，字段说明运行 `node android/perf/summarize.cjs --help`。汇总保留失败和最慢样本，未计时失败不填零，至少 50 个样本才给 P95。仅有应用内存或框架帧数据时，P05、P06 仍属于部分证据。
