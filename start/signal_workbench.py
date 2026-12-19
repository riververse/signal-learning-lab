#!/usr/bin/env python3
"""从采样时间到滤波验收。需要 NumPy、SciPy、Matplotlib，全程在本机运行。

    python signal_workbench.py --taps 5 --out run5
    python signal_workbench.py samples.csv --taps 9 --out run9
    python signal_workbench.py samples_gap.csv --period-us 250
    python signal_workbench.py log.csv --time tick_us --value adc --target-hz 80 --reject-hz 600

输入为 UTF-8 编码、逗号分隔、有表头的单通道记录，默认列名 t_us,value。
时间戳必须来自同一时钟，单位为微秒。先按设备和通道分开文件，保留采样顺序。
拿到的是接收时间时，请先确认它能否代表采样时刻。时间戳回绕须先处理。
无文件时合成教学信号。输出目录已有同名文件时保留原件，改用另一个 --out。

接口出处
https://numpy.org/doc/stable/reference/generated/numpy.fft.rfft.html
https://numpy.org/doc/stable/reference/generated/numpy.fft.rfftfreq.html
https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.windows.hann.html
https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lfilter.html
https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.freqz.html
https://matplotlib.org/stable/api/_as_gen/matplotlib.figure.Figure.savefig.html
"""

import argparse
import csv
import math
from decimal import Decimal, InvalidOperation
from pathlib import Path

try:
    import numpy as np
    from scipy import signal
    from matplotlib.figure import Figure
    from matplotlib.font_manager import fontManager
except ImportError as exc:
    raise SystemExit("请用站内 Windows 练习包的 runtime\\python.exe 运行，"
                     "或在已有 Python 3 环境安装 numpy scipy matplotlib。") from exc


def read_samples(path, time_name, value_name, expected_us):
    """返回原始时刻、样本和采样周期。逐行拒绝异常，避免排序或插值掩盖故障。"""
    if time_name == value_name:
        raise ValueError("时间列和信号列必须不同。")
    if expected_us is not None and (not expected_us.is_finite() or expected_us <= 0):
        raise ValueError("--period-us 须为有限正数。")
    if path is None:
        if expected_us is not None and expected_us != 250:
            raise ValueError("合成记录采样周期固定为 250 μs，与 --period-us 不符。")
        n = np.arange(1000)
        x = 1.5 + 0.8*np.sin(2*np.pi*80*n/4000) + 0.25*np.sin(2*np.pi*600*n/4000)
        return n * 250, x, 250.0

    times, values = [], []
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f, strict=True)
        header = [c.strip() for c in next(reader, [])]
        for name in (time_name, value_name):
            if header.count(name) != 1:
                raise ValueError(f"表头中应恰好有一列 {name}。请用 --time 和 --value 指定列名。")
        it, iv = header.index(time_name), header.index(value_name)
        for row in reader:
            line = reader.line_num
            if len(row) != len(header):
                raise ValueError(f"第 {line} 行列数与表头不符。")
            try:
                # 先按十进制求差。带大整数起点的时钟如果先转浮点数，小数间隔可能被吞掉。
                t, x = Decimal(row[it]), float(row[iv])
            except (ValueError, InvalidOperation) as exc:
                raise ValueError(f"第 {line} 行时间或数值无法解析。") from exc
            if not t.is_finite() or not math.isfinite(x):
                raise ValueError(f"第 {line} 行存在非有限时间或数值。")
            if times and t <= times[-1]:
                raise ValueError(f"第 {line-1} 到 {line} 行时间未递增，间隔 {t-times[-1]} μs。")
            times.append(t)
            values.append(x)
    if len(times) < 2:
        raise ValueError("至少需要两条记录才能确定间隔。")

    # 无已知周期时，用间隔中位数定位偏离多数的间隔，包括第一项就漏点的情况。
    # 若整段每隔一个点丢一次，时间仍然等间隔，需借助 --period-us 或独立帧号检查。
    gaps = [b - a for a, b in zip(times, times[1:])]
    period = expected_us if expected_us is not None else sorted(gaps)[(len(gaps)-1)//2]
    for i, dt in enumerate(gaps):
        if dt != period:
            raise ValueError(f"第 {i+2} 到 {i+3} 行间隔 {dt} μs，应为 {period} μs。"
                             "请核对采样时刻和帧号，截取连续段后重跑。")
    return times, np.asarray(values), float(period)


def spectrum(x, fs):
    """去掉整段均值，返回实信号的单边频率与峰值幅度，单位沿用输入。"""
    n = len(x)
    w = signal.windows.hann(n, sym=False)  # 周期窗用于频谱分析
    bins = np.fft.rfftfreq(n, d=1/fs)
    amplitude = np.abs(np.fft.rfft((x - x.mean()) * w)) / w.sum()
    # 正负频率成对，只有配对项需要加倍。偶数点的最后一项是奈奎斯特频率。
    amplitude[1:-1 if n % 2 == 0 else None] *= 2
    return bins, amplitude


def moving_average(x, taps):
    """与逐拍固件对齐。保留原始直流分量，窗口未填满时明确屏蔽输出。"""
    b = np.ones(taps) / taps
    y = signal.lfilter(b, [1.0], x)
    y[:taps-1] = np.nan
    return b, y


def gain(b, fs, hz):
    """在指定频率计算稳态幅度比。频率超出可观测范围时拒绝外推。"""
    if hz > fs/2:
        return None
    _, h = signal.freqz(b, worN=[hz], fs=fs)
    return float(abs(h[0]))


def report(args, x, fs, bins, amp, b):
    """分别核对通带、干扰与群延迟。主峰可能正是干扰，不能靠峰高决定保留谁。"""
    group_ms = (args.taps-1)/2 * 1000/fs
    keep = gain(b, fs, args.target_hz)
    reject = gain(b, fs, args.reject_hz)
    lines = [
        "数据来源　" + ("导入 CSV，未核实采集条件" if args.csv else "合成教学信号"),
        f"样本 {len(x)} 点，采样率 {fs:.9g} Hz，频率栅格 {fs/len(x):.9g} Hz，均值 {x.mean():.9g}。",
        f"因果滑动平均 {args.taps} 点，首个有效下标 {args.taps-1}，理论群延迟 {group_ms:.6g} ms。",
    ]
    if np.ptp(x) == 0:
        lines.append("输入恒定，无交流主峰。")
    else:
        peak = int(np.argmax(amp[1:])) + 1
        # 周期 Hann 窗会把奈奎斯特分量扩散到相邻格。等高时优先报告端点。
        if len(x) % 2 == 0 and np.isclose(amp[-1], amp[peak], atol=0, rtol=1e-12):
            peak = len(amp)-1
        hz = bins[peak]
        lines.append(f"最大非零频率谱线 {hz:.9g} Hz，峰值幅度 {amp[peak]:.9g}，"
                     f"该频率的理论增益 {gain(b, fs, min(hz, fs/2)):.3%}。")
    for label, hz, g in [("目标保留", args.target_hz, keep), ("干扰残留", args.reject_hz, reject)]:
        detail = "超过采样率的一半，无法判断" if g is None else f"{g:.3%}"
        lines.append(f"{label}　{hz:g} Hz　{detail}")
    if keep is None or reject is None:
        verdict = "频率越界，跳过验收"
    else:
        verdict = "通过" if keep >= 0.90 and reject <= 0.25 and group_ms <= 1 else "未通过"
    lines += [
        f"教学判据　{verdict}。目标保留 ≥90%，干扰残留 ≤25%，群延迟 ≤1 ms。",
        "判据检查滤波器理论响应。实际项目请按有效带宽、抑制要求和控制预算改判据。",
        "频率不落在栅格上或相邻分量过近时，最大谱线仅作估计。窗后谱幅为峰值幅度，非功率。",
        "群延迟不含启动、排队及计算耗时。逐点对照时，请按相同输入序号对齐且跳过未就绪行。",
    ]
    return "\n".join(lines)


def save_results(out, times, x, y, fs, bins, amp, text, markers):
    """四份文件使用同一次计算结果。独占创建，避免同名输出覆盖输入和前一版基线。"""
    out.mkdir(parents=True, exist_ok=True)
    for name in ("spectrum.csv", "filtered.csv", "signal.png", "report.txt"):
        if (out / name).exists():
            raise ValueError(f"{name} 已存在。请用 --out 指定新目录。")
    with (out / "spectrum.csv").open("x", newline="", encoding="utf-8") as f:
        rows = csv.writer(f)
        rows.writerow(["frequency_hz", "amplitude"])
        rows.writerows(zip(bins, amp))
    with (out / "filtered.csv").open("x", newline="", encoding="utf-8") as f:
        rows = csv.writer(f)
        rows.writerow(["t_us", "value", "ready", "filtered"])
        for t, raw, result in zip(times, x, y):
            ready = math.isfinite(result)
            rows.writerow([t, raw, int(ready), result if ready else ""])

    # 时间图只放大开头 200 个采样点，以免长记录挤成色块。频谱使用完整记录。
    fonts = {font.name for font in fontManager.ttflist}
    preferred = ["Microsoft YaHei", "Noto Sans SC", "PingFang SC", "SimHei", "Noto Sans CJK SC"]
    cn = next((font for font in preferred if font in fonts), None)
    face = cn or "DejaVu Sans"
    fig = Figure(figsize=(10, 6), layout="constrained")
    top, bottom = fig.subplots(2, 1)
    n = min(200, len(x))
    t_ms = np.arange(n)*1000/fs
    top.plot(t_ms, x[:n], label="原始采样" if cn else "Input", color="#c56330", lw=1.25)
    top.plot(t_ms, y[:n], label="滑动平均" if cn else "Moving average", color="#006b61", lw=2)
    top.set_xlabel("相对时间 (ms)" if cn else "Elapsed time (ms)", family=face)
    top.set_ylabel("读数" if cn else "Value", family=face)
    top.set_title(f"前 {n} 个采样点" if cn else f"First {n} samples", family=face, loc="left")
    top.legend(loc="lower right", bbox_to_anchor=(1.0, 1.0), borderaxespad=0, ncol=2,
               prop={"family": face}, frameon=False)
    bottom.plot(bins, amp, color="#12516c", lw=1.3)
    bottom.set_xlabel("频率 (Hz)" if cn else "Frequency (Hz)", family=face)
    bottom.set_ylabel("峰值幅度" if cn else "Peak amplitude", family=face)
    bottom.set_title("输入单边幅度谱 · 周期汉宁窗" if cn else "Input spectrum / periodic Hann",
                     family=face, loc="left")
    # 标明关心频率最近的谱线和输入幅度。过近的标记合并，精确数字可查频谱表。
    previous = -fs
    for hz in sorted(markers):
        if hz > fs/2:
            continue
        k = int(np.argmin(np.abs(bins - hz)))
        if bins[k] - previous < fs/10:
            continue
        previous = bins[k]
        left = bins[k] > 0.35*fs
        bottom.annotate(f"{bins[k]:.5g} Hz · {amp[k]:.4g}", (bins[k], amp[k]),
                        xytext=(-6 if left else 6, 0), textcoords="offset points",
                        ha="right" if left else "left", va="center", color="#12516c")
    for axis in (top, bottom):
        axis.grid(alpha=0.2)
    with (out / "signal.png").open("xb") as f:
        fig.savefig(f, format="png", dpi=150)
    with (out / "report.txt").open("x", encoding="utf-8") as f:
        f.write(text + "\n")


def main():
    parser = argparse.ArgumentParser(description="先查时间，再做频谱分析和因果滑动平均。")
    parser.add_argument("csv", nargs="?", type=Path, help="UTF-8 文件。省略时使用合成数据")
    parser.add_argument("--time", default="t_us", help="采样时刻列名（微秒）")
    parser.add_argument("--value", default="value", help="读数列名")
    parser.add_argument("--period-us", type=str, help="已知采样周期（微秒）")
    parser.add_argument("--taps", type=int, choices=[5, 9, 21], default=5, help="滑动平均点数")
    parser.add_argument("--target-hz", type=float, default=80, help="目标频率（Hz）")
    parser.add_argument("--reject-hz", type=float, default=600, help="干扰频率（Hz）")
    parser.add_argument("--out", type=Path, default=Path("signal_result"), help="结果目录")
    args = parser.parse_args()
    if not all(math.isfinite(v) and v >= 0 for v in (args.target_hz, args.reject_hz)):
        parser.error("关注的两个频率均须为有限非负数。")
    try:
        period = Decimal(args.period_us) if args.period_us is not None else None
        times, x, dt = read_samples(args.csv, args.time, args.value, period)
        if len(x) < args.taps:
            raise ValueError(f"只有 {len(x)} 点，无法填满 {args.taps} 点窗口。")
        if not math.isfinite(dt) or dt <= 0 or not math.isfinite(1e6/dt):
            raise ValueError("采样周期超出可计算范围。")
        fs = 1e6/dt
        with np.errstate(over="raise", invalid="raise"):
            bins, amp = spectrum(x, fs)
            b, y = moving_average(x, args.taps)
            if not np.isfinite(amp).all() or not np.isfinite(y[args.taps-1:]).all():
                raise ValueError("信号幅度超出可计算范围。")
            text = report(args, x, fs, bins, amp, b)
    except (OSError, ValueError, csv.Error, ArithmeticError) as exc:
        parser.error(f"未生成频谱。{exc}")
    try:
        save_results(args.out, times, x, y, fs, bins, amp, text, [args.target_hz, args.reject_hz])
    except (OSError, ValueError) as exc:
        parser.error(f"结果未完整保存。{exc}")
    print(text)
    print(f"结果目录　{args.out}")


if __name__ == "__main__":
    main()
