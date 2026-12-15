#!/usr/bin/env python3
"""百川汇流 · 性能回归。用 Python 3 标准库复核网页导出的合成数据。

    python perf_gate.py river-perf-sim-1.csv
    python perf_gate.py river-perf-sim-2.csv --limit-us 100

在「性能回归」中切换方案，下载 CSV，放在脚本旁边。先运行第 1 版，
观察平均更快却有超期的情况。再用第 2 版复测，最后用第 3、4 版检验漏帧和算错。
脚本只读所给的表格，不连接开发板、不改固件。接受仅表示这组模拟样本通过。
退出码 0 表示接受，1 表示退回，2 表示文件或参数错误。
"""

import argparse
import csv
import sys


BASE = "基线耗时(微秒)"
TEST = "候选耗时(微秒)"
REQUIRED = {"帧序号", "输入值", "实际值", BASE, TEST}


def positive(text):
    """帧数和时限都用正整数，避免空实验和不合理的时间预算。"""
    result = int(text)
    if result < 1:
        raise argparse.ArgumentTypeError("请输入正整数")
    return result


def review(stream, frames, limit):
    """按帧号配对，打印复算结果，返回是否通过。本示例的各项读数均为整数。"""
    reader = csv.DictReader(stream, strict=True)
    fields = reader.fieldnames or []
    if not REQUIRED.issubset(fields) or len(set(fields)) != len(fields):
        raise ValueError("表头缺列或重名，请下载性能回归案例的 CSV")

    # 一行被删、某编号被重复写、候选没有交付，都会让均值失去代表性。
    # 先按编号建索引，重复行一律不参与统计，不根据行号或“判定”列猜测。
    rows, repeated, outside = {}, set(), set()
    for row in reader:
        if None in row or None in row.values():
            raise ValueError("第 %d 行的字段数与表头不符" % reader.line_num)
        number = int(row["帧序号"])
        if not 1 <= number <= frames:
            outside.add(number)
        elif number in rows:
            repeated.add(number)
        else:
            rows[number] = row

    missing, late, wrong = set(), set(), set()
    before, after = [], []
    for number in range(1, frames + 1):
        if number in repeated:
            continue
        row = rows.get(number)
        if not row or not row["实际值"].strip() or not row[TEST].strip():
            missing.add(number)
            continue
        base, candidate = int(row[BASE]), int(row[TEST])
        if min(base, candidate) <= 0:
            raise ValueError("第 %d 帧的耗时须为正整数微秒" % number)
        before.append(base)
        after.append(candidate)
        # 从输入独立推导期望值。预算由命令行指定，避免 CSV 自行放宽条件。
        if int(row["实际值"]) != 2 * int(row["输入值"]) + 3:
            wrong.add(number)
        if candidate > limit:
            late.add(number)

    print("教学模拟　配对 %d / %d 帧　时限 %d 微秒" % (len(after), frames, limit))
    faster = False
    if after:
        old, new = sum(before), sum(after)
        faster = new < old
        print("基线均耗 %.2f 微秒　候选均耗 %.2f 微秒　降幅 %.1f%%　候选最大 %d 微秒"
              % (old / len(after), new / len(after), (old - new) / old * 100, max(after)))
        if not faster:
            print("候选均耗没有降低。")
    else:
        print("没有能配对的帧，不能计算耗时降幅。")
    issues = [("缺失或未交付", missing), ("重复", repeated), ("越界", outside),
              ("超期", late), ("算错", wrong)]
    for label, ids in issues:
        print("%s %d 帧%s" % (label, len(ids), "　编号 " + "、".join(map(str, sorted(ids))) if ids else ""))
    return faster and not any(ids for _, ids in issues)


def main():
    """命令行入口。用明确的退出码，让自动构建能拦住不合格的候选版本。"""
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("csv", help="网页导出的 UTF-8 性能回归数据")
    parser.add_argument("--frames", type=positive, default=200, help="应交付的帧数，从 1 开始，默认 200")
    parser.add_argument("--limit-us", type=positive, default=100, help="每帧时限，整数微秒，默认 100，等于时限仍合格")
    args = parser.parse_args()
    try:
        with open(args.csv, encoding="utf-8-sig", newline="") as stream:
            passed = review(stream, args.frames, args.limit_us)
    except (OSError, ValueError, csv.Error) as error:
        print("无法验收，请检查文件及整数列。", error, file=sys.stderr)
        return 2
    print("接受本组模拟结果，下一步复核实际负载。" if passed else "退回候选版本，保留基线。")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
