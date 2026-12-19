#!/usr/bin/env python3
"""逐点核对 Python 参考结果与固件输出。只用 Python 3 标准库，数据留在本机。

    python compare_board.py --demo
    python compare_board.py compare_demo/reference.csv compare_demo/board_bad.csv --atol 0.0001
    python compare_board.py compare_demo/reference.csv compare_demo/board_ok.csv --atol 0.0001
    python compare_board.py run9/filtered.csv board.csv --atol 0.0001

两份 UTF-8 CSV 均需 t_us,ready,filtered 三列，允许额外的原始值等列。
t_us 使用同一输入样本的整数微秒时间戳。禁止用固件打印时刻代替采样时刻。
ready=0 可留空 filtered，ready=1 必须填有限数值。--atol 沿用滤波输出单位。
退出码 0 表示样本通过，1 表示就绪标志或数值不符，2 表示输入或对齐失败。
"""

import argparse
import csv
from decimal import Decimal, DecimalException
from itertools import zip_longest
from pathlib import Path


def number(text, where):
    """用十进制读日志，避免把大整数时间戳或恰好等于容差的差值先舍入到浮点数。"""
    try:
        value = Decimal(text)
    except DecimalException as exc:
        raise ValueError(f"{where} 无法解析为数值。") from exc
    if not value.is_finite():
        raise ValueError(f"{where} 必须是有限数值。")
    return value


def samples(path):
    """按文件顺序逐行返回采样时刻、就绪标志和输出。保留缺点、重复、乱序的证据。"""
    with path.open(newline="", encoding="utf-8-sig") as f:
        rows = csv.reader(f, strict=True)
        header = [s.strip() for s in next(rows, [])]
        fields = ("t_us", "ready", "filtered")
        for field in fields:
            if header.count(field) != 1:
                raise ValueError(f"{path} 表头须恰好有一列 {field}。")
        indices = [header.index(field) for field in fields]
        last = None
        for row in rows:
            where = f"{path} 第 {rows.line_num} 行"
            if len(row) != len(header):
                raise ValueError(f"{where} 列数与表头不符。")
            raw_time, ready, raw_y = (row[i].strip() for i in indices)
            t = number(raw_time, where + " t_us")
            if t != t.to_integral_value():
                raise ValueError(f"{where} 时间戳须为整数微秒。")
            if last is not None and t <= last:
                raise ValueError(f"{where} 时间戳重复或倒退，前后为 {last} 和 {t} μs。")
            last = t
            if ready not in ("0", "1"):
                raise ValueError(f"{where} ready 只能是 0 或 1。")
            y = None if ready == "0" and not raw_y else number(raw_y, where + " filtered")
            yield t, int(ready), y


def compare(reference, board, tolerance):
    """参考文件给出采样网格。先验时间和有效标志，只有同时就绪的点才能算误差。"""
    first_ready = first_error = None
    last = period = None
    rows = count = flags = errors = 0
    worst = worst_time = None
    # 普通 zip 会在较短的文件读完时静默结束，截断最后几帧也可能误报通过。
    for a, b in zip_longest(samples(reference), samples(board)):
        rows += 1
        if a is None or b is None:
            missing, extra = (reference, b) if a is None else (board, a)
            raise ValueError(f"记录长度不同，{missing} 缺少 {extra[0]} μs 处的对应行。")
        t, valid, expected = a
        tb, produced, actual = b
        if t != tb:
            raise ValueError(f"第 {rows} 个样本未对齐。参考为 {t} μs，待验为 {tb} μs。"
                             "请检查缺行、起始帧和时钟来源。")
        if last is not None:
            if period is None:
                period = t - last
            elif t - last != period:
                raise ValueError(f"参考记录在 {t} μs 前间隔 {t-last} μs，应为 {period} μs。")
        last = t
        if valid != produced:
            flags += 1
            if first_ready is None:
                first_ready = f"首处就绪差异　{t} μs，参考 ready={valid}，待验 ready={produced}。"
        if not (valid and produced):
            continue
        count += 1
        delta = actual - expected
        if worst is None or abs(delta) > worst:
            worst, worst_time = abs(delta), t
        if abs(delta) > tolerance:
            errors += 1
            if first_error is None:
                first_error = (f"首处超差　{t} μs，参考 {expected}，待验 {actual}，"
                               f"待验减参考为 {delta:+}。")
    if not rows or (not count and not flags):
        raise ValueError("没有可核对的有效输出。检查文件是否为空或仍处于预热期。")

    print(f"共 {rows} 点，同时就绪 {count} 点，标志不符 {flags} 点，超差 {errors} 点。")
    if first_ready:
        print(first_ready)
    if first_error:
        print(first_error)
    if count:
        print(f"最大绝对误差 {worst or 0}，首次出现在 {worst_time} μs。允许值 ≤ {tolerance}。")
    else:
        print("没有同时就绪的点，无法计算最大绝对误差。")
    if flags or errors:
        print("未通过。先核对复位时刻、窗口长度与当前样本索引，再查舍入和饱和。")
        return 1
    print("通过。仅核对这份输入的就绪标志和输出数值，仍需另测执行耗时。")
    return 0


def demo(folder):
    """生成可手算的斜坡。九点均值对应正中样本，用两处不同偏差区分首错与最差。"""
    if folder.exists():
        raise ValueError("演示目录已存在。请用 --demo 新目录名，原文件会保留。")
    folder.mkdir(parents=True, exist_ok=False)
    for name in ("reference", "board_ok", "board_bad"):
        with (folder / (name + ".csv")).open("x", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            fields = ["t_us", "ready", "filtered"]
            if name == "reference":
                fields.append("value")
            writer.writerow(fields)
            for n in range(16):
                ready = n >= 8
                y = (n - 4) / 8
                if name == "board_bad":
                    y += {10: 0.125, 12: 0.25}.get(n, 0)
                row = [250 * n, int(ready), y if ready else ""]
                if name == "reference":
                    row.append(n / 8)
                writer.writerow(row)
    print("合成数据，未连接设备。输入为 n / 8，九点滑动平均在第 9 个样本首次就绪。")
    print("先跑故障样本，再换正常样本。预期 2500 μs 首次超差，3000 μs 误差最大。")
    for name in ("board_bad", "board_ok"):
        print(f'python compare_board.py "{folder / "reference.csv"}" "{folder / (name + ".csv")}" --atol 0.0001')


def main():
    parser = argparse.ArgumentParser(description="检查就绪时刻、首处超差和最大绝对误差。")
    parser.add_argument("reference", type=Path, nargs="?", help="Python 参考 filtered.csv")
    parser.add_argument("board", type=Path, nargs="?", help="固件导出的 CSV")
    parser.add_argument("--atol", default="0.0001", help="绝对容差，默认 0.0001")
    parser.add_argument("--demo", type=Path, nargs="?", const=Path("compare_demo"),
                        help="生成三份合成 CSV，可指定新目录")
    args = parser.parse_args()
    try:
        if args.demo is not None:
            if args.reference or args.board:
                parser.error("--demo 单独使用。")
            demo(args.demo)
            return 0
        if not args.reference or not args.board:
            parser.error("请同时提供参考 CSV 和待验 CSV，或用 --demo 生成示例。")
        tolerance = number(args.atol, "--atol")
        if tolerance < 0:
            parser.error("--atol 须为非负数。")
        return compare(args.reference, args.board, tolerance)
    except (OSError, ValueError, DecimalException, csv.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    raise SystemExit(main())
