#!/usr/bin/env python3
"""第一周练习手册 · 一个位置能用到什么时候？只需 Python 3 标准库。

    python week-one.py                 跑完六天，最后在当前目录保存回放表
    python week-one.py 1 --rpm 900     单跑一天，改变转速
    python week-one.py 2 --samples encoder-samples.csv
    python week-one.py 3 --flip-bit 12
    python week-one.py 4 --max-age-us 1000
    python week-one.py 5 --offset-us 0
    python week-one.py 6 --delay-us 1100

先用默认值，再一次改一个参数。搜索 day1 到 day6 能找到当天的代码。
assert 后面写的是预期结果，条件不成立时程序会停在对应行，方便查错。
数据都是教学模拟值。周三用 BiSS-C 教学位流，周四和周末用自定义字节帧。
"""

import argparse
import csv
import struct
from itertools import count
from pathlib import Path


# 周一  先把单位带进公式。rpm 是每分钟转数，us 是微秒，1 秒等于 100 万微秒。
def lag_degrees(rpm, age_us):
    """在正向匀速假设下，按转速和数据年龄返回这段时间轴转过的角度。"""
    degrees_per_second = rpm * 6  # 每转 360°，每分钟 60 秒，360 ÷ 60 = 6。
    return degrees_per_second * age_us / 1_000_000


def day1(rpm):
    """固定采样和到达时刻，改变使用时刻与转速，观察等待造成的滞后。"""
    print("\n周一  把延迟换算成角度")
    sampled, arrived = 10000, 10120
    print(f"采样 {sampled}，到达 {arrived}，传输 {arrived - sampled} 微秒。")
    for used in (10200, 12000):
        age = used - sampled
        wait = used - arrived
        print(f"使用 {used}，等待 {wait} 微秒，年龄 {age} 微秒。")
        for speed in (rpm, 2 * rpm):
            print(f"  {speed} 转/分 × 6 × {age / 1_000_000:.6f} 秒 = {lag_degrees(speed, age):.2f}°")
        assert age == (arrived - sampled) + wait
    assert lag_degrees(600, 200) == 0.72
    assert lag_degrees(600, 2000) == 7.2
    print("试一试  用 --rpm 900 重跑。等待时间不变，角度会变成多少？")


# 周二  这九行和网页测速表相同，每对数字是时间（微秒）和单圈计数。
SAMPLES = (
    (0, 8190), (250, 8190), (500, 8190), (750, 8190), (1000, 8191),
    (1250, 8191), (1500, 8191), (1750, 8191), (2000, 0),
)


def read_samples(path):
    """按原始行序读网页导出的 CSV，返回时间和计数对。保留异常顺序供排查。"""
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != ["time_us", "position_count"]:
            raise ValueError("请使用测速表导出的 encoder-samples.csv，表头应为 time_us,position_count。")
        try:
            return tuple((int(r["time_us"]), int(r["position_count"])) for r in reader)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"第 {reader.line_num} 行的时间和位置应为整数。") from exc


def intervals(samples):
    """对相邻时刻做后项减前项，等价于对时间列执行 NumPy 的 diff。"""
    times = [t for t, position in samples]
    return [later - earlier for earlier, later in zip(times, times[1:])]


def draw_samples(samples):
    """画两列文本条形图。以首点为零跟踪位移，假设每个间隔实际转角小于半圈。"""
    print("时间(us)  单圈计数  相对位移(每格1计数)  间隔(us，每格250微秒)")
    displacement = 0
    for i, (time, position) in enumerate(samples):
        gap = "首点"
        if i > 0:
            prev_time, prev_position = samples[i - 1]
            # 每圈 8192 个计数。8191 到 0 是向前一步，画图时不能当作倒退 8191 步。
            displacement += (position - prev_position + 4096) % 8192 - 4096
            dt = time - prev_time
            gap = f"{dt:4}  " + "#" * min(dt // 250, 24)
        bar = ("+" if displacement >= 0 else "-") * min(abs(displacement), 24)
        print(f"{time:6}    {position:6}   {displacement:+4} {bar:16}  {gap}")


def day2(samples, drop_us):
    """只删除副本中的一行，比较两个间隔合成一个间隔前后的时间轴。"""
    print("\n周二  从时间轴上找出缺口")
    before = intervals(samples)
    if any(dt <= 0 for dt in before):
        raise ValueError("采样时刻应严格递增。请检查重复和倒序的行。")
    if any(not 0 <= pos < 8192 for t, pos in samples):
        raise ValueError("单圈位置应在 0 到 8191 之间。")
    times = [t for t, pos in samples]
    if drop_us not in times[1:-1]:
        raise ValueError("--drop-us 需要选择表中有前后邻居的采样时刻，例如 500。")
    index = times.index(drop_us)
    kept = samples[:index] + samples[index + 1:]
    after = intervals(kept)
    print(f"原表 {len(samples)} 行，间隔 {before}")
    draw_samples(samples)
    print(f"删除 {drop_us} 微秒那行后剩 {len(kept)} 行，间隔 {after}")
    draw_samples(kept)
    print(f"{times[index - 1]} → {times[index + 1]} 微秒，间隔变成 {after[index - 1]} 微秒。")
    assert after[index - 1] == before[index - 1] + before[index]
    assert sum(before) == sum(after)
    if samples == SAMPLES:
        assert before == [250] * 8 and after.count(500) == 1
    print("试一试  改用 --drop-us 1000。只看缺口，无法区分漏采和漏记。")


# 周三  位流左边是高位。把校验值保留在原位，只改动传输中的一个比特。
def biss_crc(data, width):
    """对比特串做 6 位或 4 位循环冗余校验（CRC），返回取反后等宽的传输位。"""
    mask = (1 << width) - 1
    register = 0
    for bit in data:
        feedback = (register >> (width - 1)) ^ int(bit)
        register = (register << 1) & mask
        if feedback:  # 两种多项式去掉最高项后均剩下 x + 1，即二进制 11。
            register ^= 0b11
    return format(register ^ mask, f"0{width}b")


def flip(bits, number):
    """从左向右数，翻转第 number 位。读者从 1 开始数，字符串下标从 0 开始。"""
    index = number - 1
    new_bit = "1" if bits[index] == "0" else "0"
    return bits[:index] + new_bit + bits[index + 1:]


def day3(flip_bit):
    """并排比较位置通道和跨帧读应答。只在各自的检查都通过时才更新读数。"""
    print("\n周三  追踪一帧和一次完整读操作")
    position = "010011010101"
    data = position + "11"  # 最后两个状态位为 nE、nW。低电平分别表示错误、警告。
    frame = data + biss_crc(data, 6)
    assert frame == "01001101010111110000"
    print(f"位置帧  {position} | 1 | 1 | {frame[14:]}")
    print(f"按位权相加  1024 + 128 + 64 + 16 + 4 + 1 = {int(position, 2)}")
    for wire in (frame, flip(frame, flip_bit)):
        last = 1236  # 两轮都从同一个旧位置开始，观察出错时有没有被覆盖。
        expected = biss_crc(wire[:14], 6)
        if expected != wire[14:]:
            result = "CRC6 拒绝"
        elif wire[12] == "0":
            result = "设备报错"
        else:
            last = int(wire[:12], 2)
            result = "接收"
        print(f"  {wire}  候选位置 {int(wire[:12], 2)}，复算 {expected}，{result}，保存位置 {last}")
        assert last == (1237 if wire == frame else 1236)

    # 单从站，立即应答。命令经连续帧逐位发出，下方返回串只截取已经对齐的尾段。
    header = "1" + "000" + "1100000"  # 控制位、从站编号 0、寄存器地址 0x60
    command = "0" * 14 + "1" + header + biss_crc(header, 4) + "101" + "0" * 13
    value = "00000010"
    reply = "101" + value + biss_crc(value, 4) + "0"
    assert command == "0" * 14 + "1100011000001011101" + "0" * 13
    assert reply == "1010000001010010"
    print(f"读 0x60 的命令  {command}，地址校验 {biss_crc(header, 4)}")
    print(f"应答尾段  101 | {value} | {reply[11:15]} | 0")
    print("到第 11 位已能读出候选值，还需 4 位校验和 1 位停止位。")
    for wire in (reply, flip(reply, 9)):
        last = 1
        expected = biss_crc(wire[3:11], 4)
        if len(wire) != 16 or wire[:3] != "101" or wire[-1] != "0":
            result = "应答格式错误"
        elif expected != wire[11:15]:
            result = "CRC4 拒绝"
        else:
            last = int(wire[3:11], 2)
            result = "接收"
        print(f"  {wire}  候选值 {int(wire[3:11], 2)}，复算 {expected}，{result}，保存寄存器值 {last}")
        assert last == (2 if wire == reply else 1)
    print(f"位置帧翻第 {flip_bit} 位，应答翻第 9 位。即使位置正确，寄存器仍要等完整应答并单独校验。")
    print("试一试  用 --flip-bit 20 翻转校验位，接收端会怎样处理？")


# 周四和周末共享五个事件，按到达顺序列出。序号不回绕，收发共用时钟，收到就用。
# 每行给出场景、发送序号、采样时刻、传输耗时、是否翻转位置最低位。时间单位为微秒。
def replay(rpm, limit, delay_us):
    """以空缓存开始一次回放，返回与网页时效实验列名、单位和顺序相同的记录。"""
    events = (
        ("正常", 100, 10000, 200, False),
        ("乱序", 99, 9000, 2000, False),
        ("位翻转", 101, 11000, 200, True),
        ("试验", 102, 12000, delay_us, False),
        ("恢复", 103, 14000, 200, False),
    )
    rows = []
    last = None
    for name, seq, sampled, delay, damaged in events:
        arrival = sampled + delay
        # 发端把序号、时间戳、毫度位置依次打包为三个大端无符号整数。
        angle = rpm * 6 * sampled // 1000 % 360000
        wire = bytearray(struct.pack(">III", seq, sampled, angle))
        sent_crc = checksum(wire)
        if damaged:
            wire[-1] ^= 1
        valid = checksum(wire) == sent_crc

        # 接收端先做校验，再检查顺序和年龄。第 99 帧同时迟到和超龄时，先报乱序。
        if not valid:
            decision = "拒绝 · 校验失败"
        else:
            n, stamp, measured = struct.unpack(">III", wire)
            if last is not None and n <= last[0]:
                decision = "拒绝 · 乱序"
            elif not 0 <= arrival - stamp <= limit:
                decision = "拒绝 · 超时"
            else:
                last = (n, stamp, measured)
                decision = "接收"

        # 拒收保留原始时间戳，读取缓存不能让它变年轻。无可用值写空格子，0° 也是合法位置。
        last_age = arrival - last[1] if last else None
        last_angle = f"{last[2] / 1000:.3f}" if last else ""
        status = "无记录" if last is None else "已过期" if last_age > limit else "未超龄"
        rows.append({
            "场景": name, "转速_rpm": rpm, "时限_us": limit,
            "发送序号": seq, "采样_us": sampled, "到达_us": arrival, "传输耗时_us": delay,
            "CRC": "通过" if valid else "失败",
            "仅查CRC时滞后_度": f"{lag_degrees(rpm, delay):.2f}" if valid else "",
            "综合判定": decision, "最近接收序号": last[0] if last else "",
            "最近接收帧年龄_us": last_age if last else "", "最近接收帧状态": status,
            "最近接收位置_度": last_angle, "未超龄位置_度": last_angle if status == "未超龄" else "",
        })
    return rows


def checksum(payload):
    """自定义字节帧的 8 位校验，初值为零，高位先行，多项式为 x⁸ + x² + x + 1。"""
    crc = 0
    for byte in payload:
        crc ^= byte
        for _ in range(8):
            crc = ((crc << 1) ^ (7 if crc & 128 else 0)) & 255
    return crc


def cache_summary(row):
    """从一行回放记录说明旧帧年龄和当前能用的位置。缓存过期时只展示历史状态。"""
    cache = "无记录"
    if row["最近接收序号"] != "":
        cache = f"第 {row['最近接收序号']} 帧年龄 {row['最近接收帧年龄_us']} 微秒，{row['最近接收帧状态']}"
    output = row["未超龄位置_度"] + "°" if row["未超龄位置_度"] else "无有效值"
    return f"缓存{cache}，当前输出 {output}"


def day4(rpm, limit):
    """三轮只改试验帧的延迟，比较上限前、上限处、上限后的处理。"""
    print(f"\n周四  给旧数据划一条拒收线，允许年龄不超过 {limit} 微秒")
    for delay in (limit - 1, limit, limit + 1):
        rows = replay(rpm, limit, delay)
        trial = rows[3]
        print(f"第 102 帧  {delay} 微秒  {trial['综合判定']}，缓存{trial['最近接收帧状态']}")
        assert (trial["综合判定"] == "接收") == (delay <= limit)
    print("第 99 帧先采样，9000 + 2000 = 11000。第 100 帧先到达，10000 + 200 = 10200。")
    for row in rows[1:3]:
        print(f"第 {row['发送序号']} 帧  {row['综合判定']}，{cache_summary(row)}")
    print("试一试  用 --max-age-us 1000 重跑。第 99、101 帧到达时，缓存还能用吗？")


def clock_age(sent_us, arrival_us, offset_us):
    """偏移定义为发送端时钟减接收端时钟。未知时返回 None，避免误当成零。"""
    if offset_us is None:
        return None
    return arrival_us - (sent_us - offset_us)


def day5(offset_us):
    """保持真实传输耗时不变，改变两只时钟的固定偏移。此处忽略时钟漂移。"""
    print("\n周五  换成两只时钟再判一次")
    sent, arrived = 10000 + offset_us, 10200
    corrected = clock_age(sent, arrived, offset_us)
    unknown = clock_age(sent, arrived, None)
    print(f"发送端记录 {sent}，接收端记录 {arrived}，直接相减 {arrived - sent} 微秒。")
    print(f"已知偏移 {offset_us} 微秒，先把采样时刻换回 {sent - offset_us}，校正后 {corrected} 微秒。")
    print("偏移未知，年龄不可判断。" if unknown is None else f"年龄 {unknown} 微秒。")
    assert corrected == 200 and unknown is None
    print("试一试  用 --offset-us -800 让发送端慢 800 微秒。直接相减得到正数就可信吗？")


def save_report(rows):
    """按列名写入带编码标记的 CSV。只新建文件，重跑按序编号，保护先前的实验记录。"""
    for number in count(1):
        suffix = "" if number == 1 else f"-{number}"
        path = Path(f"week-one-report{suffix}.csv")
        try:
            with path.open("x", encoding="utf-8-sig", newline="") as target:
                writer = csv.DictWriter(target, fieldnames=rows[0].keys())
                writer.writeheader()
                writer.writerows(rows)
            return path.resolve()
        except FileExistsError:
            continue


def day6(rpm, limit, delay_us):
    """从相同的五个事件独立回放两遍，比较全部字段，保存输入条件和判定依据。"""
    print(f"\n周末  一键回放  {rpm} 转/分，上限 {limit} 微秒，第 102 帧耗时 {delay_us} 微秒")
    rows = replay(rpm, limit, delay_us)
    again = replay(rpm, limit, delay_us)
    assert len(rows) == len(again) == 5
    for row, repeated in zip(rows, again):
        assert row == repeated, f"第 {row['发送序号']} 帧的两次结果不一致"
        lag = row["仅查CRC时滞后_度"] + "°" if row["CRC"] == "通过" else "不可信"
        print(f"#{row['发送序号']} {row['场景']}  {row['传输耗时_us']} 微秒  CRC {row['CRC']}，"
              f"仅查 CRC 滞后 {lag}  {row['综合判定']}  {cache_summary(row)}")
    assert rows[2]["综合判定"] == "拒绝 · 校验失败"
    if limit == 1000 and delay_us == 2000:
        assert rows[1]["最近接收帧状态"] == "未超龄" and rows[2]["未超龄位置_度"] == ""
        assert rows[3]["CRC"] == "通过" and rows[3]["综合判定"] == "拒绝 · 超时"
        assert rows[4]["最近接收序号"] == 103
    print("两次回放的 5 行逐项一致。坏帧的序号与耗时来自造帧记录，接收端不采信包内字段。")
    print("对照最后两列。最近接收位置供追查，未超龄位置为空时，当前没有可用的输出。")
    print(f"报告已保存到 {save_report(rows)}")
    print("试一试  用 --delay-us 1000 重跑，比较两份报告的第 102 帧。")


def main():
    """终端运行入口。省略编号时依次运行六天，单日练习无需任何前一天的文件。"""
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("day", nargs="?", type=int, choices=range(1, 7), help="练习编号，周末为 6")
    parser.add_argument("--rpm", type=int, default=600, help="周一、周四和周末的基础转速，0 到 3000 转/分")
    parser.add_argument("--samples", type=Path, help="周二可选用的测速表路径，默认使用内置九行")
    parser.add_argument("--drop-us", type=int, default=500, help="周二删去的采样时刻，默认 500 微秒")
    parser.add_argument("--flip-bit", type=int, choices=range(1, 21), default=10, help="周三位置帧翻转位，从左数 1 到 20")
    parser.add_argument("--max-age-us", type=int, help="年龄上限，周四默认 500 微秒，周末默认 1000 微秒")
    parser.add_argument("--offset-us", type=int, default=800, help="周五发送端比接收端快多少微秒")
    parser.add_argument("--delay-us", type=int, default=2000, help="周末第 102 帧耗时，0 到 2000 微秒")
    args = parser.parse_args()
    limit = args.max_age_us
    if not 0 <= args.rpm <= 3000 or not 0 <= args.delay_us <= 2000:
        parser.error("基础转速需在 0 到 3000 转/分，第 102 帧耗时需在 0 到 2000 微秒。")
    if limit is not None and limit < 0:
        parser.error("年龄上限不能为负。")
    if args.day in (None, 4) and limit is not None and not 1 <= limit <= 1999:
        parser.error("周四需要在上限两边各试 1 微秒，保持五帧到达顺序，请选 1 到 1999 微秒。")
    try:
        if args.day in (None, 1):
            day1(args.rpm)
        if args.day in (None, 2):
            day2(read_samples(args.samples) if args.samples else SAMPLES, args.drop_us)
        if args.day in (None, 3):
            day3(args.flip_bit)
        if args.day in (None, 4):
            day4(args.rpm, 500 if limit is None else limit)
        if args.day in (None, 5):
            day5(args.offset_us)
        if args.day in (None, 6):
            day6(args.rpm, 1000 if limit is None else limit, args.delay_us)
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
