# 江河奔涌 · 工程日报

- [读最新一期](https://riververse.github.io/signal-learning-lab/start/radar/) · [按日期查阅](https://riververse.github.io/signal-learning-lab/start/radar/archive.html) · [查看任务或手动执行](https://github.com/riververse/signal-learning-lab/actions/workflows/horizon.yml)
- 工作流在北京时间每天 06:17 请求运行，实际发布时间受排队和推理速度影响。想改时间，在 `.github/workflows/horizon.yml` 调整 UTC 的 cron。手动运行统一选择 main。当天已有稿件会跳过模型，检查网页是否更新。禁用这个工作流会停止日更，原有页面仍可阅读。
- 本站沿用 main 分支的 GitHub Pages 发布方式。入口在 `start/index.html` 和 `start/pocket.html`。只有改动这两份入口或其他应用启动资源时，才需要同步 `node android/bundle-index.cjs`。每天增加的日报不必更新应用安装包。

## 编辑规则

`config.json` 定义公开订阅源、模型接口和评分门槛。Hacker News 与 15 个 RSS/Atom 源包含工具发布记录、工程媒体和开源项目。修改订阅时给每项设置 dev 或 embedded。两个同名文件夹下的 analysis.md 控制评分标准，enrichment.md 控制摘要写法。engineering.py 负责标题预筛、版本去重和讨论检查。

每次抓取至多近七天的内容。daily.py 优先评估近 24 小时的新稿，同一来源先取一条再考虑更多。编程工具栏直接订阅 Codex、Claude Code、Qwen Code、OpenCode 的项目发布源。同一款已识别的编程工具每期最多选一篇。过滤最近 14 期已经刊登的链接。模型评分达到 6 分且同题合并后，每个栏目最多两条。缺额时只为缺稿栏目补选七天内的旧文，并在来源处标注回顾。若只够各一条就发两条。一个栏目完全没有合格内容时，保留原页面。中英文来自同一个入选列表。没有评论时移除讨论段。Hacker News 只有标题和外链时，保留原标题并说明正文不足。自动稿仍可能误读，技术结论要回查原文。

## 运行和排障

1. 只读任务在 GitHub 托管的 Linux x64 运行机准备 [Horizon 固定提交](https://github.com/Thysrael/Horizon/tree/32246ea8310ada4bde42f1a3f18cf175fe2fa1f0) 与 uv 锁定依赖。运行 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13733) 和 [Qwen3-4B-Instruct-2507 Q4_K_M](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF)，只监听回环地址。首次需要下载约 2.5 GB 模型，后续优先读缓存，每次核验引擎和模型的 SHA-256。无需个人 API Key。
2. 发布任务只接收本期 JSON。publish.py 校验条数、日期、分组、分数和两种语言的链接，转义文本后写入 start/radar 的日期页、最新页和往期索引。仓库提交不含模型或运行日志。历史日期页不会被每日任务重写。refresh.sh 请求 Pages 重新构建，按网页内的日期标记检查。如果提交已保存但网站没有更新，在 Actions 再手动运行即可重试发布检查。
3. 生成失败先在 Actions 区分订阅访问、模型下载、推理及发布问题。如果上游源调整路径，请先核查更新来源再调整固定版本及摘要。分支保护或仓库权限调整可能限制自动提交或 Pages 构建。
4. 本地复现可在 Linux x64 仓库根目录安装 uv 后执行以下命令。测试运行只写临时路径，模拟缺失译稿的用例会有一条预期的错误日志。

```bash
work="$(mktemp -d)"
bash .github/horizon/stage.sh "$work"
core="$(find "$work" -maxdepth 1 -name 'Horizon-*' -type d)"
(cd "$core" && uv run --frozen --no-sync python -m unittest -q test_daily)
uv run --no-project --python 3.12 "$core/runner.py" --history start/radar --cache "$work/cache" --out "$work/edition.json"
```
