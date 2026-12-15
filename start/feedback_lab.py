#!/usr/bin/env python3
"""位置反馈的时效实验。仅用 Python 3 标准库，在本机回放合成教学帧。

    python feedback_lab.py
    python feedback_lab.py --rpm 1200 --max-age-us 500 --csv replay.csv

假定同一时钟、正向匀速、序号不回绕。帧结构和校验均为自定义教学示例，
不能用来解析真实 BiSS-C 帧。没有从串口、开发板或本地工程读取数据。
"""

import argparse
import csv
import struct


# 接收顺序，逐项为场景、序号、采样时刻（微秒）、传输耗时（微秒）、是否破坏位置字段。
# 第 99 帧绕路迟到，晚于第 100 帧。第 103 帧用于检查拒收后能否重新接纳新样本。
EVENTS = (
    ("正常", 100, 10000, 200, False),
    ("乱序", 99, 9000, 2000, False),
    ("位翻转", 101, 11000, 200, True),
    ("试验", 102, 12000, 1100, False),
    ("恢复", 103, 14000, 200, False),
)


def checksum(payload):
    """对字节串做 8 位循环冗余校验。初值为零，高位在先，生成多项式为 x⁸ + x² + x + 1。"""
    crc = 0
    for byte in payload:
        crc ^= byte
        for _ in range(8):
            crc = ((crc << 1) ^ (7 if crc & 128 else 0)) & 255
    return crc


def replay(rpm=600, max_age_us=1000, delay_us=1100):
    """依到达顺序返回判定明细。每轮独立开始，转速为整数转/分，时限为整数微秒。

    delay_us 控制第 102 帧，限于 0～2000 微秒，避免与第 103 帧交换到达顺序。
    只在收下数据时更新 last。拒收后按旧帧的原始采样时间重新计算年龄，
    永远不要因读取旧值而刷新其时间戳。返回的“未超龄”不保证符合控制精度要求。
    """
    if not 0 <= rpm <= 3000 or max_age_us < 0 or not 0 <= delay_us <= 2000:
        raise ValueError("转速和时限应为非负值，转速上限为 3000，试验帧耗时上限为 2000 微秒。")
    last = None
    rows = []
    for name, seq, sampled, delay, corrupt in EVENTS:
        if seq == 102:
            delay = delay_us
        arrival = sampled + delay
        # 每转 360 度。这里的采样时刻为整毫秒，整数转速下可精确表示为毫度。
        angle = rpm * 6 * sampled // 1000 % 360000
        sent = struct.pack(">III", seq, sampled, angle)
        crc = checksum(sent)
        wire = bytearray(sent)
        if corrupt:
            wire[-1] ^= 1
        valid = checksum(wire) == crc
        if not valid:
            # 这时序号和时间仅能从造帧端的对照记录得知，接收端不能信任它们。
            decision = "拒绝 · 校验失败"
        else:
            received_seq, stamp, measured = struct.unpack(">III", wire)
            age = arrival - stamp
            if last is not None and received_seq <= last[0]:
                decision = "拒绝 · 乱序"
            elif age < 0 or age > max_age_us:
                decision = "拒绝 · 超时"
            else:
                decision = "接收"
                last = (received_seq, stamp, measured)
        last_age = arrival - last[1] if last else None
        status = "无记录" if last is None else "已过期" if last_age > max_age_us else "未超龄"
        rows.append({
            "场景": name, "转速_rpm": rpm, "时限_us": max_age_us,
            "发送序号": seq, "采样_us": sampled, "到达_us": arrival, "传输耗时_us": delay,
            "CRC": "通过" if valid else "失败",
            "仅查CRC时滞后_度": f"{rpm * 6 * delay / 1000000:.2f}" if valid else "",
            "综合判定": decision, "最近接收序号": last[0] if last else "",
            "最近接收帧年龄_us": last_age if last_age is not None else "",
            "最近接收帧状态": status,
            "最近接收位置_度": f"{last[2] / 1000:.3f}" if last else "",
            "未超龄位置_度": f"{last[2] / 1000:.3f}" if status == "未超龄" else "",
        })
    return rows


def main():
    """按命令行参数打印判定，可另存带单位的 UTF-8 CSV，供逐行与网页比对。"""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rpm", type=int, default=600, help="匀速转速，0～3000 转/分")
    parser.add_argument("--max-age-us", type=int, default=1000, help="允许年龄上限，单位为微秒")
    parser.add_argument("--delay-us", type=int, default=1100, help="第 102 帧耗时，0～2000 微秒")
    parser.add_argument("--csv", help="另存为 CSV 文件，例如 replay.csv")
    args = parser.parse_args()
    try:
        rows = replay(args.rpm, args.max_age_us, args.delay_us)
    except ValueError as exc:
        parser.error(str(exc))
    print(f"合成教学帧 | {args.rpm} 转/分 | 年龄不超过 {args.max_age_us} 微秒")
    for row in rows:
        angle = (row["仅查CRC时滞后_度"] + "°") if row["仅查CRC时滞后_度"] else "不可信"
        position = (row["未超龄位置_度"] + "°") if row["未超龄位置_度"] else "无有效值"
        print(f"#{row['发送序号']} {row['场景']} | {row['传输耗时_us']} 微秒 | CRC {row['CRC']} | 仅查 CRC 时滞后 {angle}"
              f" | {row['综合判定']} | 最近接收帧{row['最近接收帧状态']} | {position}")
    if args.csv:
        with open(args.csv, "w", encoding="utf-8-sig", newline="") as target:
            writer = csv.DictWriter(target, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)


if __name__ == "__main__":
    main()
