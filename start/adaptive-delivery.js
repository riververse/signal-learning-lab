/* 周末实验归档。用户点下载才重算本周六个小实验，不在初始化时跑整套模型。
 * ZIP 和报告由本页生成。只有明确勾选后才采用前五课保存在本机的数值参数。
 * 不读取个人答案、成绩、设备日志，也不将输入写入链接。 */
(()=>{
  'use strict';
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    if(tag==='button')n.type='button';
    return n;
  };
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const csv=rows=>'\ufeff'+rows.map(row=>row.map(value=>{
    const s=String(value??'');
    return /[,"\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  }).join(',')).join('\r\n')+'\r\n';
  const number=n=>String(n).padStart(2,'0');

  /** 浏览器离线写入标准 ZIP（存储方式，无压缩）。每个小文件用 UTF-8，
   * 固定时间和顺序，方便相同输入复跑后逐字节核对。只接收程序预设的文件名。 */
  function pack(files){
    const encoder=new TextEncoder(),local=[],index=[];
    let offset=0,indexLength=0;
    for(const [filename,content] of Object.entries(files)){
      if(!/^[\w.-]+$/.test(filename)||filename.startsWith('.'))throw Error('请检查归档文件名');
      const name=encoder.encode(filename),data=encoder.encode(content);
      let sum=0xffffffff;
      for(const byte of data){
        sum^=byte;
        for(let i=0;i<8;i++)sum=(sum>>>1)^((sum&1)?0xedb88320:0);
      }
      const block=new Uint8Array(30),view=new DataView(block.buffer);
      view.setUint32(0,0x04034b50,true);
      view.setUint16(4,20,true);view.setUint16(6,0x800,true);
      view.setUint16(12,33,true);
      view.setUint32(14,~sum,true);
      view.setUint32(18,data.length,true);view.setUint32(22,data.length,true);
      view.setUint16(26,name.length,true);
      const central=new Uint8Array(46),entry=new DataView(central.buffer);
      entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);
      central.set(block.subarray(4),6);
      entry.setUint32(42,offset,true);
      local.push(block,name,data);index.push(central,name);
      offset+=block.length+name.length+data.length;
      indexLength+=central.length+name.length;
    }
    const tail=new Uint8Array(22),end=new DataView(tail.buffer);
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,index.length/2,true);end.setUint16(10,index.length/2,true);
    end.setUint32(12,indexLength,true);end.setUint32(16,offset,true);
    return new Blob([...local,...index,tail],{type:'application/zip'});
  }
  function download(name,blob){
    const link=node('a');
    link.href=URL.createObjectURL(blob);link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }

  /** 按课内参数定义过滤旧版记录和本地无关字段。枚举只取选项编号，连续值须落在刻度上。 */
  function paramsOf(model,input){
    return Object.fromEntries(model.controls.map(c=>{
      const val=input?.[c.key],k=(val-c.min)/(c.step||1);
      const valid=Number.isFinite(val)&&(c.options
        ? Number.isInteger(val)&&val>=0&&val<c.options.length
        : val>=c.min&&val<=c.max&&Math.abs(k-Math.round(k))<1e-6);
      return [c.key,valid?val:c.value];
    }));
  }
  function describe(model,p){
    return model.controls.map(c=>c.label+' '+(c.options?c.options[p[c.key]]:p[c.key]+' '+(c.unit||''))).join('，');
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function experiment(model,values,label,base){
    const params=paramsOf(model,values),r=model.run({...params});
    const delta=base?Array.from({length:Math.max(r.rows.length,base.rows.length)},(_,i)=>i)
      .find(i=>!same(r.rows[i],base.rows[i])):undefined;
    const comparison=!base?'':delta!==undefined?'相对默认输入，首个变化在表格第 '+(delta+1)+' 行。':
      base.verdict!==r.verdict?'各行读数相同，结论或验收条件发生变化。':'逐行记录与默认输入一致。';
    return {label,params,settings:describe(model,params),columns:r.columns,rows:r.rows,lines:r.lines,
      unit:r.unit,threshold:r.threshold,mark:r.mark,verdict:r.verdict,explain:r.explain,comparison,
      aux:r.aux,caseData:r.caseData};
  }

  /** 静态图按原表的行顺序排点，避免把不等间隔事件伪装成等时采样。
   * 缺失值断开折线。光标对应原课的关键行，独立于相对于基线计算出的首个变化行。 */
  function figure(r){
    const colors=['#08726a','#af492b','#294898','#795282','#906700'];
    const data=r.lines.flatMap(line=>line.values).filter(Number.isFinite);
    if(!data.length||!r.rows.length)return '';
    const hasLimit=Number.isFinite(r.threshold);
    if(hasLimit)data.push(r.threshold);
    const hi=Math.max(...data),lo=Math.min(...data),last=r.rows.length-1;
    const x=i=>last?62+515*i/last:320,y=v=>hi===lo?85:145-120*(v-lo)/(hi-lo);
    const strokes=r.lines.map((line,i)=>{
      const color=colors[i%colors.length];let path='',points='',newLine=true;
      line.values.forEach((v,k)=>{
        if(!Number.isFinite(v)){newLine=true;return}
        const xy=x(k).toFixed(2)+' '+y(v).toFixed(2);
        path+=(newLine?'M':'L')+xy;newLine=false;
        if(last<50)points+='<circle cx="'+x(k)+'" cy="'+y(v)+'" r="2.5" fill="'+color+'"/>';
      });
      return '<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="2.2"/>'+points;
    });
    const limit=hasLimit?'<path d="M62 '+y(r.threshold)+'h515" stroke="#9f4b20" stroke-dasharray="6 5"/>':'';
    const mark=r.mark>=0&&r.mark<=last?'<path d="M'+x(r.mark)+' 18v135" stroke="#e3c584" stroke-width="8" opacity=".6"/>':'';
    const axis=(value,top)=>'<text x="57" y="'+top+'" text-anchor="end">'+Number(value.toPrecision(4))+'</text>';
    return '<figure><figcaption>'+r.lines.map((l,i)=>'<b style="color:'+colors[i%colors.length]+'">● '+escape(l.label)+'</b>').join('　')+
      (hasLimit?'　虚线为 '+escape(r.threshold)+' '+escape(r.unit):'')+'</figcaption>'+
      '<svg viewBox="0 0 600 180" role="img" aria-label="按下表行号对齐的读数对比图"><path d="M62 17v135h515" stroke="#87a29e" fill="none"/>'+
      mark+limit+strokes.join('')+axis(lo,hi===lo?90:149)+(hi===lo?'':axis(hi,30))+
      '<text x="60" y="172">第 1 行</text><text text-anchor="end" x="577" y="172">第 '+(last+1)+' 行</text></svg>'+
      '<small>纵轴 '+escape(r.unit||'按表头单位')+' · 横轴按表格行号排列'+(mark?' · 金色标记为本次关键行':'')+'</small></figure>';
  }
  function tableHtml(r){
    const cells=(values,tag)=>values.map(v=>'<'+tag+'>'+escape(v)+'</'+tag+'>').join('');
    return figure(r)+'<div class="table"><table><thead><tr><th>行</th>'+cells(r.columns,'th')+'</tr></thead><tbody>'+
      r.rows.map((row,i)=>'<tr'+(i===r.mark?' class="mark"':'')+'>'+cells([i+1,...row],'td')+'</tr>').join('')+
      '</tbody></table></div>';
  }
  function resultHtml(r){
    return '<h3>'+escape(r.label)+'</h3><p>'+escape(r.settings)+'</p><strong>'+escape(r.verdict)+'</strong>'+
      '<p>'+escape(r.comparison)+'</p>'+tableHtml(r)+'<p>'+escape(r.explain)+'</p>'+
      (r.aux?'<h4>'+escape(r.aux.title)+'</h4>'+tableHtml(r.aux):'');
  }
  function report(week,rows,plus){
    const course=window.RiverCourse[week-1],guide=window.RiverCourseLinks[week-1];
    const heading='第 '+week+' 周 · '+course.title;
    return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<title>'+escape(heading)+'</title><style>'+
      'body{max-width:790px;padding:22px 5% 60px;margin:auto;color:#15383e;background:#faf9f3;font:16px/1.8 system-ui,sans-serif;overflow-wrap:anywhere}'+
      'h1,h2{line-height:1.45}h1{font-size:clamp(23px,4vw,32px)}h2{border-top:1px solid #c5d4cc;padding-top:22px;font-size:21px}'+
      'a,summary,strong,h3{color:#005e56}small{color:#506862}summary{cursor:pointer}figure{background:#edf3ed;padding:10px;margin:16px 0}'+
      'svg{width:100%;display:block;font-size:13px;fill:#24434a}.table{overflow:auto}table{font-size:14px;border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}'+
      'th,td{padding:5px 9px;text-align:left;border-bottom:1px solid #cddcd5;min-width:4em}th{background:#e4eee6}.mark{background:#ffedc5}'+
      'nav{display:flex;gap:15px;flex-wrap:wrap} @media print{.table{overflow:visible}table{font-size:10px}th,td{min-width:0;padding:3px}figure,tr{break-inside:avoid}}'+
      '</style><body><small>江河奔涌　/　浏览器合成实验　/　板上结果待测</small><h1>'+escape(heading)+'</h1>'+
      '<p>本周交付　'+escape(course.output)+'</p><p>'+escape(guide.from)+'</p><nav>'+
      rows.map(d=>'<a href="#d'+d.id+'">'+escape(d.name)+'</a>').join('')+'</nav>'+plus+
      rows.map(item=>'<section id="d'+item.id+'"><h2>'+item.id+'　'+escape(item.question)+'</h2>'+
        '<p>'+escape(item.goal)+'</p>'+item.runs.map(resultHtml).join('')+
        '<details><summary>适用边界与下次复用</summary><p>'+escape(item.trap)+'</p><p>'+escape(item.next)+'</p></details></section>').join('')+
      '<h2>交给下一步</h2><p>'+escape(guide.next)+'</p></body></html>';
  }

  /** 取课内五帧作对照，再用独立的冻结预期检查三种拒绝分支。
   * 复跑脚本重新算时差与缓存状态，不直接把浏览器输出当预期。 */
  function week1Files(){
    const original=window.RiverFreshness;
    const baseline=original.replay(600,1000,2000).map(r=>r.fields);
    return {
      'five.csv':csv([original.columns,...baseline]),
      'check_five.py':String.raw`"""Python 3 标准库。只读同目录下的 five.csv，检查教学回放的分支。"""
from pathlib import Path
import csv


def check(rows, delay):
    """到达即使用。CRC 列来自造帧对照，坏帧的编号只用于报告。"""
    previous = None
    expected = ["接收", "拒绝 · 乱序", "拒绝 · 校验失败",
                "接收" if delay <= 1000 else "拒绝 · 超时", "接收"]
    for i, row in enumerate(rows):
        seq = int(row["发送序号"])
        t = int(row["采样_us"])
        used = t + delay if seq == 102 else int(row["到达_us"])
        age = used - t
        if row["CRC"] != "通过":
            result = "拒绝 · 校验失败"
        elif previous is not None and seq <= previous[0]:
            result = "拒绝 · 乱序"
        elif not 0 <= age <= 1000:
            result = "拒绝 · 超时"
        else:
            result = "接收"
            previous = (seq, t)
        if result != expected[i] or (delay == 2000 and row["综合判定"] != result):
            raise ValueError(f"首处偏差 #{seq}，预期 {expected[i]}，得到 {result}")
        if previous is None:
            raise ValueError("首帧未接收，无法核对缓存")
        age_last = used - previous[1]
        if delay == 2000 and (int(row["最近接收序号"]), int(row["最近接收帧年龄_us"])) != (previous[0], age_last):
            raise ValueError(f"首处缓存偏差 #{seq}")
        print(f"#{seq:3d}  {result}  最近接收 #{previous[0]}  缓存年龄 {age_last} μs")


with Path(__file__).with_name("five.csv").open(encoding="utf-8-sig", newline="") as f:
    rows = list(csv.DictReader(f))
if [int(row["发送序号"]) for row in rows] != [100, 99, 101, 102, 103]:
    raise ValueError("五帧的顺序或编号不符合冻结用例")
for delay in (2000, 999, 1000, 1001):
    print(f"\n第 102 帧延迟 {delay} μs")
    check(rows, delay)
print("四轮检查通过。通信年龄通过不证明位置精度达标。")
`,
      'README-zh.txt':'固定对照输入取自站内五帧回放，600 转/分，年龄上限 1000 μs，试验帧延迟 2000 μs。此表用于独立核对，不随周末参数变动。当前实验的表格见 report.html。\n'+
        '在解压目录用 Python 3 运行 python check_five.py。核对首轮五行，再看第 102 帧延迟改为 999、1000、1001 μs 的差别。复制到新目录再改 five.csv 的 CRC 列，验证脚本会在首条差异停下。\n'+
        '要从字节重新造帧，请下载同页的 feedback_lab.py。运行 python feedback_lab.py --rpm 600 --max-age-us 1000 --delay-us 2000 --csv replay.csv，比较 replay.csv 与 five.csv 的各列。'
    };
  }

  // 脚本作为纯文本随对应的实验包下载，网页不执行 Python、C 或任意用户代码。
  function week7Files(){
  // 本组固定同一份合成输入和独立预期。编译时只切换 C 侧换算系数，测试端不接收该开关。
  return {
    'speed.h':String.raw`#ifndef RIVER_SPEED_H
#define RIVER_SPEED_H

#include <stdint.h>

enum {
    FIRST = 0, VALID = 1, SAME_TIME = 2, HALF_TURN = 3, BAD_INPUT = 4
};
typedef struct { double k, b; int32_t counts; } Param;
typedef struct { int ready; int32_t position; uint32_t tick; } State;
typedef struct { double calibrated, rpm; int status; } Out;

/* 每根轴独占一份状态。首次上电、设备重启或更换计数模数时，调用者重新初始化。 */
void speed_init(State *state);

/* x 为标定通道读数；位置用单圈格数，tick 用微秒。
 * 对每根轴保证顺序输入、有效样本间隔小于 2^32 微秒、转角小于半圈。
 * 仅 VALID 时读取 rpm。FIRST、SAME_TIME、HALF_TURN 仍有本帧标定值。
 * BAD_INPUT 不提供有效数值。拒收帧不改写上一份有效状态。
 */
Out speed_step(Param cfg, State *state, int32_t x, int32_t position, uint32_t tick);

#endif
`,
    'speed.c':String.raw`#include "speed.h"
#include <math.h>

void speed_init(State *s) {
    if (s) *s = (State){0};
}

Out speed_step(Param c, State *s, int32_t x, int32_t p, uint32_t t) {
    Out out = {0, 0, BAD_INPUT};
    if (!s || c.counts < 2 || c.counts % 2 != 0 || p < 0 || p >= c.counts ||
        !isfinite(c.k) || !isfinite(c.b)) return out;
    out.calibrated = c.k * x + c.b;
    if (!isfinite(out.calibrated)) return out;
    out.status = FIRST;
    if (s->ready) {
        /* 无符号模差可处理跨零；无法仅凭两个时刻识别重启或乱序。 */
        uint32_t dt = (uint32_t)(t - s->tick);
        int32_t dp = p - s->position, half = c.counts / 2;
        if (!dt) { out.status = SAME_TIME; return out; }
        if (dp == half || dp == -half) { out.status = HALF_TURN; return out; }
        if (dp > half) dp -= c.counts;
        if (dp < -half) dp += c.counts;

        /* 先扩大再乘。dp 小于 2^30 格，分母最大也小于 2^31 × 2^32。 */
#ifdef INJECT_FAULT
        int64_t numerator = 6000000LL * dp; /* 反例故意少一个零 */
#else
        int64_t numerator = 60000000LL * dp;
#endif
        int64_t denominator = (int64_t)c.counts * dt;
        out.rpm = (double)numerator / (double)denominator;
        out.status = VALID;
    }
    /* 首帧与有效帧在同一处提交。前面任何一次拒收都保留旧历史。 */
    *s = (State){1, p, t};
    return out;
}
`,
    'replay.c':String.raw`/* 主机回放。只读四列十进制整数，每一行都输出，包括无效速度。 */
#include "speed.h"
#include <ctype.h>
#include <errno.h>
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

static int parse(char *line, intmax_t v[4]) {
    for (int i = 0; i < 4; ++i) {
        char *end;
        errno = 0;
        v[i] = strtoimax(line, &end, 10);
        if (end == line || errno || (*end && !isspace((unsigned char)*end))) return 0;
        line = end;
    }
    while (isspace((unsigned char)*line)) ++line;
    return !*line && v[0] >= 0 && v[0] <= 1 &&
        v[1] >= INT32_MIN && v[1] <= INT32_MAX &&
        v[2] >= INT32_MIN && v[2] <= INT32_MAX && v[3] >= 0 && v[3] <= UINT32_MAX;
}

int main(void) {
    const Param cfg = {0.5, -5, 8192};
    State axes[2];
    speed_init(&axes[0]);
    speed_init(&axes[1]);
    char line[192];
    unsigned row = 0;
    puts("row,axis,calibrated,status,rpm,history_position,history_tick_us");
    while (fgets(line, sizeof line, stdin)) {
        intmax_t v[4];
        ++row;
        if ((!strchr(line, '\n') && !feof(stdin)) || !parse(line, v)) {
            fprintf(stderr, "invalid input at row %u\n", row);
            return 2;
        }
        int axis = (int)v[0];
        State *s = &axes[axis];
        Out r = speed_step(cfg, s, (int32_t)v[1], (int32_t)v[2], (uint32_t)v[3]);
        printf("%u,%d,", row, axis);
        if (r.status != BAD_INPUT) printf("%.17g", r.calibrated);
        printf(",%d,", r.status);
        if (r.status == VALID) printf("%.17g", r.rpm);
        if (s->ready) printf(",%" PRId32 ",%" PRIu32 "\n", s->position, s->tick);
        else puts(",,");
    }
    return (!row || ferror(stdin) || ferror(stdout)) ? 2 : 0;
}
`,
    'cases.txt':`0 10 8191 0
0 60 0 1000
0 110 8191 2000
0 60 0 2000
0 60 4095 3000
0 60 0 3000
`,
    'boundaries.txt':`0 10 8191 4294967290
1 110 0 0
0 60 0 4
1 60 8191 1000
0 60 1 4
0 110 4096 14
0 110 35 1004
1 10 8155 2000
0 10 4130 263148
0 10 4130 264148
1 10 8192 3000
1 60 8156 3000
0 60 34 265148
0 110 35 265148
`,
    'expected.csv':`batch,row,axis,calibrated,status,rpm,history_position,history_tick_us
cases,1,0,0,0,,8191,0
cases,2,0,25,1,7.32421875,0,1000
cases,3,0,50,1,-7.32421875,8191,2000
cases,4,0,25,2,,8191,2000
cases,5,0,25,3,,8191,2000
cases,6,0,25,1,7.32421875,0,3000
boundaries,1,0,0,0,,8191,4294967290
boundaries,2,1,50,0,,0,0
boundaries,3,0,25,1,732.421875,0,4
boundaries,4,1,25,1,-7.32421875,8191,1000
boundaries,5,0,25,2,,0,4
boundaries,6,0,50,3,,0,4
boundaries,7,0,50,1,256.34765625,35,1004
boundaries,8,1,0,1,-263.671875,8155,2000
boundaries,9,0,0,1,114.41297829151153564453125,4130,263148
boundaries,10,0,0,1,0,4130,264148
boundaries,11,1,,4,,8155,2000
boundaries,12,1,25,1,7.32421875,8156,3000
boundaries,13,0,25,3,,4130,264148
boundaries,14,0,50,1,-29992.67578125,35,265148
`,
    'check.py':String.raw`"""逐行对照冻结表、Python 有理数参考和 C 结果。退出码 0 通过，1 差异，2 数据或环境异常。"""
import csv
from fractions import Fraction
import io
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
TOL = Fraction(1, 100)  # 转/分
HEADER = "row,axis,calibrated,status,rpm,history_position,history_tick_us".split(",")


def reference(text):
    """枚举三条可能路径，选择最短路。精确分数保留到比较结束。"""
    history = {}
    for i, line in enumerate(text.splitlines(), 1):
        axis, x, p, t = map(int, line.split())
        y, rpm, code = Fraction(x, 2) - 5, None, 0
        if not 0 <= p < 8192:
            y, code = None, 4
        elif axis in history:
            old, tick = history[axis]
            dt = (t - tick) % (2 ** 32)
            paths = sorted((p - old + offset for offset in (-8192, 0, 8192)), key=abs)
            if not dt:
                code = 2
            elif abs(paths[0]) == abs(paths[1]):
                code = 3
            else:
                minutes = Fraction(dt, 1_000_000) / 60
                rpm = Fraction(paths[0], 8192) / minutes
                code = 1
        if code in (0, 1):
            history[axis] = p, t
        yield [i, axis, y, code, rpm, *history.get(axis, (None, None))]


def numbers(line):
    if len(line) != len(HEADER):
        raise ValueError("列数不符")
    return [Fraction(x) if x else None for x in line]


def check(exe, batch, frozen):
    data = (ROOT / (batch + ".txt")).read_text(encoding="utf-8")
    ref = list(reference(data))
    if ref != frozen or not ref:
        raise ValueError(batch + " 的输入或 Python 预期与冻结表不一致，请先独立复核。")
    run = subprocess.run([str(exe)], input=data, capture_output=True, text=True, timeout=10)
    if run.returncode:
        raise ValueError(batch + " 回放失败 " + run.stderr)
    table = csv.reader(io.StringIO(run.stdout))
    if next(table, []) != HEADER:
        raise ValueError("输出表头不符")
    actual = [numbers(line) for line in table]
    failures, peak = [], Fraction(0)
    for i in range(max(len(ref), len(actual))):
        if i >= len(ref) or i >= len(actual):
            failures.append(i + 1)
            print(i + 1, "多行或缺行")
            continue
        diff = []
        for key, a, b in zip(HEADER, ref[i], actual[i]):
            if key == "rpm" and a is not None and b is not None:
                delta = abs(a - b)
                peak = max(peak, delta)
                if delta <= TOL:
                    continue
            if a != b:
                diff.append(f"{key} 期望 {a} 实际 {b}")
        if diff:
            failures.append(i + 1)
        print(batch, i + 1, "；".join(diff) if diff else "通过")
    print(f"{batch} 共 {len(ref)} 行，失败 {len(failures)} 行，"
          f"首错 {failures[0] if failures else '无'}，有效速度最大绝对误差 {float(peak):.12g} 转/分")
    return bool(failures)


def main():
    exe = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else "speed.exe")).resolve()
    batches = {"cases": [], "boundaries": []}
    with (ROOT / "expected.csv").open(encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        if next(reader, []) != ["batch", *HEADER]:
            raise ValueError("冻结表表头不符")
        for line in reader:
            if not line or line[0] not in batches:
                raise ValueError("未知样本组")
            batches[line[0]].append(numbers(line[1:]))
    # 即便第一组失败，仍需看到第二组的首错和最大误差。
    results = [check(exe, name, rows) for name, rows in batches.items()]
    return int(any(results))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, ZeroDivisionError, subprocess.SubprocessError) as exc:
        print("无法完成验收", exc, file=sys.stderr)
        sys.exit(2)
`,
    'timing.csv':`source,build,load,sample,trigger_us,enter_us,exit_us,wait_us,process_us,total_us,probe_overhead_us,budget_us,observed_max_us,notes
board,,idle,1,,,,,,,,,,unmeasured
board,,dma_busy,1,,,,,,,,,,unmeasured
host,,host,1,,,,,,,,,,unmeasured
`,
    'README-zh.txt':String.raw`第 7 周 · 把两条测速轨迹交给同一个函数

均为合成向量。请在空目录解压或保存全部文件，用已批准的 GCC 和 Python 3.8+。无外部依赖。
Windows PowerShell 下依次运行。若本机用 python 启动 Python 3，把 py -3 改为 python。

gcc -std=c11 -Wall -Wextra speed.c replay.c -o speed.exe
Get-Content cases.txt | .\speed.exe
py -3 check.py
gcc -std=c11 -Wall -Wextra -DINJECT_FAULT speed.c replay.c -o wrong.exe
py -3 check.py wrong.exe
py -3 check.py

Linux/macOS 用同样的编译命令和文件名，把 py -3 换成 python3，第二行换成 ./speed.exe < cases.txt。
需要保存对照报告时将三次核对命令末尾分别加上 > normal.txt、> fault.txt、> restored.txt。
运行检查器会启动本目录中你编译的程序。只使用自己编译且可信的文件。

先冻结预期，再复跑
输入四列依次为轴号、标定输入、位置格数和微秒时刻。两轴各自维护一份历史。
标定值 y = 0.5 × 输入 − 5。每圈 8192 格，正转为正。每次调用按时间顺序，设备不重启。
相邻有效点间隔小于 2^32 微秒、位移小于半圈。超出范围需要额外的序号、时基或圈数。
状态 0 首帧，1 有效，2 时间重复，3 半圈歧义，4 输入无效。只有前两类提交历史。
先看 cases 第 2 行，标定值 25。跨零走 1 格，用时 1000 微秒。
速度 = (1 / 8192) ÷ (1000 / 60000000) = 7.32421875 转/分。
试着推第 6 行。第 4、5 行分别触发时间重复与半圈歧义，必须沿用第 3 行的历史。
boundaries 另测双轴交替、计时回绕、35 与 36 格、4095 格、分母溢出边界、真零速和非法位置。
expected.csv 是固定预期，空速度不等于零。Python 独立枚举方向并用精确分数核对冻结表。
C 的速度误差上限为 0.01 转/分，其余列逐项相等。输出保留 17 位有效数字，先比较再显示。
故障版本仅少一个零。首组六行的第 2、3、6 行应失败，首错 2，最大误差 6.591796875 转/分。
恢复版本后两组都应通过。退出码 0 为通过，1 为差异，2 为输入或环境异常。

带到第 8 周
另存 timing.csv，按程序版本、负载和序号逐行记录。等待 = 进入 − 触发，处理 = 退出 − 进入。
总耗时 = 退出 − 触发。另记空测开销、产品预算和同条件观测最大值，保留原始时刻。
未测项留空。电脑与板测分开，观测最大值不能证明最坏上界。
`
  };
}

function week9Files(params={}){
  // 仅将课程中允许的数值写入脚本默认值，不插入读者填写的字符串。
  const period=Number.isFinite(params.period)&&Number.isInteger(params.period*2)&&params.period>=0.5&&params.period<=4?params.period:1;
  const tau=Number.isInteger(params.tau)&&params.tau>=5&&params.tau<=20?params.tau:10;
  const align=params.align===1?'step':'time';
  const miss=Number.isInteger(params.skip)&&params.skip>=0&&params.skip<=10?params.skip:5;
  return {
    'motor.py':String.raw`"""第 9 周 · 合成的一阶速度响应。Python 3.8+，仅用标准库。"""
import argparse
import csv
import math
from pathlib import Path


def step(y, u, period_ms=1.0, tau_ms=10.0):
    """单步前向欧拉。y 是拍初速度，u 是本拍指令，返回拍末速度。两者均为满速的比例。"""
    return y + (period_ms / tau_ms) * (u - y)


def replay(period_ms, miss, tau_ms=10.0):
    """每个时刻均写一行。miss 从 1 起数，0 表示正常。漏拍时不调用 step，也不补算。"""
    regular = observed = 0.0
    k = 0
    for tick in range(12):
        t = tick * period_ms
        if tick:
            regular = step(regular, 1.0, period_ms, tau_ms)
            if tick != miss:
                observed = step(observed, 1.0, period_ms, tau_ms)
                k += 1
        # 用闭式独立验算。若漏拍后错误补算，错误信息会定位到第一次额外更新。
        expected_k = tick - int(0 < miss <= tick)
        expected = 1 - (1 - period_ms / tau_ms) ** expected_k
        if k != expected_k or abs(observed - expected) > 1e-12:
            raise ValueError(f"{t:g} ms 期望步号 {expected_k}、速度 {expected:.6f}，得到 {k}、{observed:.6f}")
        exact = -math.expm1(-t / tau_ms)
        yield t, tick, regular, k, observed, 1, exact, regular - exact, observed - regular


def by_step(rows):
    """按首次完成的时刻配对。同一步号出现两次，后一行仅为保持状态。"""
    for k in range(11):
        t, _, normal, _, _, _, exact, *_ = rows[k]
        measured = next(r for r in rows if r[3] == k)
        yield k, t, measured[0], normal, measured[4], exact, measured[0] - t


def plot(rows):
    """时间轴上，竖线比较同一时刻，横线连接两次走完第十步的位置。"""
    x = lambda i: 55 + 53*i
    y = lambda speed: 260 - 190*speed
    end = next(r for r in rows if r[3] == 10)
    level = y(end[4])
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 326" font-size="14" fill="#183449">',
             '<rect width="100%" height="100%" fill="#faf9f2"/>',
             '<text x="18" y="25">归一化速度</text><text x="626" y="306">时间 / ms</text>',
             f'<path d="M{x(10)} 56V260 M{x(10)} {level}H{x(end[1])}" fill="none" stroke="#31405a" stroke-dasharray="3 3"/>']
    for v in (0, 0.5, 1):
        parts.append(f'<text x="12" y="{y(v)+5}">{v}</text><path d="M55 {y(v)}H638" stroke="#d2ddd6"/>')
    for t, i, *_ in rows:
        parts.append(f'<text x="{x(i)}" y="282" text-anchor="middle">{t:g}</text>')
    for col, color, label in [(6, "#616ca0", "连续解"), (2, "#006457", "正常"), (4, "#b94720", "试验")]:
        points = " ".join(f"{x(r[1])},{y(r[col])}" for r in rows)
        parts.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="2"/>')
        parts.append(f'<text x="{145+col*64}" y="25" fill="{color}">{label}</text>')
        if col != 6:
            r = rows[10] if col == 2 else end
            parts.append(f'<circle cx="{x(r[1])}" cy="{level}" r="4" fill="{color}"/>')
    return "".join(parts) + "</svg>"


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--period", type=float, default=${period}, help="采样周期，毫秒")
    p.add_argument("--tau", type=float, default=${tau}, help="时间常数，毫秒")
    p.add_argument("--align", choices=["time", "step"], default="${align}", help="按时刻或已完成的步号对齐")
    p.add_argument("--miss", type=int, default=${miss}, help="跳过第几拍，0 表示不跳过")
    p.add_argument("--out", type=Path, help="新建目录，保存日志与曲线")
    a = p.parse_args()
    if not (0.5 <= a.period <= 4 and 5 <= a.tau <= 20 and 0 <= a.miss <= 10):
        p.error("周期 0.5～4 ms，时间常数 5～20 ms，漏拍编号为 0～10。")
    rows = list(replay(a.period, a.miss, a.tau))
    print(f"合成仿真  T={a.period:g} ms  时间常数 {a.tau:g} ms  漏拍编号 {a.miss}（0 为正常）")
    if a.align == "step":
        print("步号   正常时刻/ms  试验时刻/ms  正常速度  试验速度  正常时刻连续解  晚/ms")
        for k, t, t2, normal, observed, exact, lag in by_step(rows):
            print(f"{k:4d}  {t:11g}  {t2:10g}  {normal:.6f}  {observed:.6f}  {exact:14.6f}  {lag:g}")
    else:
        print("时间/ms   正常速度   试验步号   试验速度   欧拉误差   漏拍偏差")
        for t, _, normal, k, observed, _, _, e, gap in rows:
            print(f"{t:7g}   {normal:8.6f}   {k:6d}    {observed:8.6f}  {e:+.6f}  {gap:+.6f}")
    if a.out:
        if a.out.exists():
            p.error("该目录已经存在。换一个新目录以保留上次结果。")
        a.out.mkdir()
        with (a.out / "motor.csv").open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f)
            w.writerow(["时间_ms", "正常步号", "正常速度", "试验步号", "试验速度", "指令", "连续解", "欧拉误差", "漏拍偏差"])
            w.writerows(rows)
        with (a.out / "steps.csv").open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f)
            w.writerow(["步号", "正常时刻_ms", "试验时刻_ms", "正常速度", "试验速度", "正常时刻连续解", "延后_ms"])
            w.writerows(by_step(rows))
        (a.out / "motor.svg").write_text(plot(rows), encoding="utf-8")


if __name__ == "__main__":
    main()
`,
    'README-zh.txt':`第 9 周 · 复现漏拍

从解压后的目录打开终端，使用 Python 3.8 或更高版本，不需要安装第三方库。所有输入均为教学仿真。每次从静止出发，指令保持为 1。周期 T 与时间常数 τ 的单位都是毫秒。

1. 运行 python motor.py --out run9，复跑本次参数 T = ${period} ms、τ = ${tau} ms、漏拍编号 ${miss}。0 表示不漏拍。motor.csv 按时间对齐，steps.csv 按实际完成的步号对齐。用浏览器打开 motor.svg 查看曲线。
2. 运行 python motor.py --period 1 --tau 10 --miss 0 --align time，核对正常组。欧拉误差等于正常速度减去同一时刻的连续解。即使没有漏拍，它也可以不为零。
3. 再运行 python motor.py --period 1 --tau 10 --miss 5 --align step --out missed。漏拍偏差等于试验速度减去同一时刻的正常速度。第 5 ms 应首次出现负差，试验步号停在 4。读图时，竖线穿过 10 ms，此时正常走完 10 步约 0.65132，试验只走 9 步约 0.61258。两个圆点表示各自的第 10 步，试验在 11 ms 才追到相同数值。改变周期后仍按第 10 拍画线，须重读对应时刻。

只暂停仿真更新。真实电机在程序停顿期间仍受力，不能据此高估或低估实机误差。

转入第 10 周时运行 python pi_demo.py，沿用 T = 1 ms 的无漏拍模型。每拍先使用旧积分量计算指令，然后再更新积分。把 command 和 integral 两句交换，观察首个偏差出现在哪一拍。只改变积分时序，保留电机的 step 函数。
`,
    'pi_demo.py':String.raw`"""第 10 周衔接。零初值与恒定目标下，前两拍暂不考虑延迟和限幅。"""
from motor import step
y = integral = 0.0
for tick in (1, 2):
    error = 0.4 - y
    command = 2 * error + integral
    # 积分系数按秒给出。单步接口默认使用毫秒，时间换算仅发生在这一行。
    integral += 100 * 0.001 * error
    y = step(y, command)
    print(f"第 {tick} 拍  指令 {command:.3f}  拍末速度 {y:.3f}  新积分 {integral:.3f}")
`
  };
}

function week11Files(p={}){
  // 只带入页面允许的数值档位，避免把任意文本拼进可下载的程序。
  const n=[128,256,512][Number(p.size)]||256;
  const hop=[32,64,96,128].includes(p.hop)?p.hop:128;
  const cost=Number.isFinite(p.cost)&&p.cost>=0&&p.cost<=180?p.cost:70;
  return {
    'vibration.c':String.raw`/* 第 11 周合成窗验证。主机 C11，单精度实虚数组。无板上计时。 */
#include <stdio.h>
#include <math.h>
#define N ${n}
#define FS 1024
_Static_assert(sizeof(float)==4, "need 32-bit float");
static float input[N], re[N], im[N], power[N/2+1];

/* 就地基 2 快速傅里叶变换。调用时 re 已去均值、im 已清零。
 * 每级将两段短变换合并，变换后正频率在 0 至 N/2 格。 */
static void fft(void) {
    for (unsigned i=1,j=0; i<N; i++) {
        unsigned b=N/2;
        while (j & b) { j ^= b; b >>= 1; }
        j ^= b;
        if (i<j) { float tmp=re[i]; re[i]=re[j]; re[j]=tmp; }
    }
    for (int m=2; m<=N; m*=2)
        for (int k=0; k<m/2; ++k) {
            float angle=-6.28318530718f*k/m, c=cosf(angle), s=sinf(angle);
            for (int a=k; a<N; a+=m) {
                int b=a+m/2;
                float r=c*re[b]-s*im[b], t=c*im[b]+s*re[b];
                re[b]=re[a]-r; im[b]=im[a]-t;
                re[a]+=r; im[a]+=t;
            }
        }
}

/* 输入一整窗数据和两个已冻结的训练中心。输出顺序见 verify.py。
 * 低能量窗统一拒判；中心重合或近似等距时仅最近中心法拒判。 */
static void analyse(float a,float b) {
    float mean=0, sum=0, lo=0, hi=0;
    for(int i=0; i<N; ++i) mean+=input[i]/N;
    for(int i=0; i<N; ++i) {
        re[i]=input[i]-mean; im[i]=0; sum+=re[i]*re[i];
    }
    fft();
    for(int k=0; k<=N/2; ++k) power[k]=re[k]*re[k]+im[k]*im[k];
    for(int k=0; k<=N/2; ++k) {
        int hz=k*FS/N;
        if(hz>=56 && hz<=72) lo+=power[k];
        if(hz>=120 && hz<=136) hi+=power[k];
    }
    float rms=sqrtf(sum/N), r=-1;
    char m='?', f='?', nearest='?';
    if (lo+hi>1e-12f) {
        r=hi/(lo+hi);
        m=rms>0.70f?'B':'A'; f=r>0.20f?'B':'A';
        float diff=fabsf(r-a)-fabsf(r-b);
        if (fabsf(diff)>1e-6f) nearest=diff<0?'A':'B';
    }
    printf("%.9g %.9g %.9g %.9g %c %c %c\n",rms,lo,hi,r,m,f,nearest);
}
int main(void) {
    float a,b;
    if(scanf("%f%f",&a,&b)!=2 || !isfinite(a) || !isfinite(b)) return 1;
    while (scanf("%f",&input[0])==1) {
        for(int i=1; i<N; ++i) if(scanf("%f",&input[i])!=1) return 2;
        for(int i=0; i<N; ++i) if(!isfinite(input[i]) || fabsf(input[i])>10) return 3;
        analyse(a,b);
    }
    return feof(stdin)?0:4;
}
`,
    'verify.py':String.raw`"""第 11 周盲测。只用 Python 3 标准库。可选参数是自己编译的 C 程序路径。"""
import cmath, csv, math, random, subprocess, sys
from pathlib import Path

N, FS, HOP, COST = ${n}, 1024, ${hop}, ${cost}
def table(name, header, rows):
    with open(name+'.csv','w',encoding='utf-8-sig',newline='') as file:
        w=csv.writer(file)
        w.writerow(header.split())
        w.writerows(rows)

def wave(batch,r,hz=64):
    # 每批一窗，初相由批号决定。r 是二次谐波在两带中的功率占比。
    if r is None:
        return [0.0]*N
    phase=random.Random(batch).random()*math.tau
    t=[phase+math.tau*hz*i/FS for i in range(N)]
    return [math.sqrt(1-r)*math.sin(x)+math.sqrt(r)*math.sin(2*x) for x in t]

def feature(x):
    # 独立参考：用离散傅里叶定义直接计算各格，不调用 C 端的快速算法。
    mean=sum(x)/N
    y=[v-mean for v in x]
    def band(center):
        return sum(abs(sum(v*cmath.exp(-1j*math.tau*k*i/N)
                           for i,v in enumerate(y)))**2
                   for k in range(N//2+1) if abs(k*FS/N-center)<=8)
    lo,hi=band(64),band(128)
    return math.sqrt(sum(v*v for v in y)/N),lo,hi,hi/(lo+hi) if lo+hi>1e-12 else -1

def predict(x,a,b):
    rms,lo,hi,r=feature(x)
    if r<0:
        return (rms,lo,hi,r,'?','?','?')
    d=abs(r-a)-abs(r-b)
    return (rms,lo,hi,r,'B' if rms>.70 else 'A','B' if r>.20 else 'A',
            '?' if abs(d)<=1e-6 else 'A' if d<0 else 'B')

# 训练 1~6，验证 7~8。先冻结中心和阈值，再生成盲测 9~15，标签不传给 C。
train=[feature(wave(i,r))[-1] for i,r in enumerate([.01,.02,.03,.33,.34,.35],1)]
a,b=sum(train[:3])/3,sum(train[3:])/3
if abs(a-.02)>1e-8 or abs(b-.34)>1e-8: raise ValueError('训练中心异常')
if predict(wave(7,.18),a,b)[-1]!='?' or feature(wave(8,.36,80))[-1]!=-1:
    raise ValueError('等距或换速时频带外样本处理有误')
samples=[wave(i,r) for i,r in enumerate([0,.16,.19,.36,.17,.21,None],9)]
truth='AAABBB?'
expected=[predict(x,a,b) for x in samples]
if len(sys.argv)>1:
    # 在本机只运行自己编译的文件。比较数值和状态，不能只比最终总分。
    data=' '.join(map(str,[a,b]+[v for x in samples for v in x]))
    lines=subprocess.check_output([str(Path(sys.argv[1]).resolve())],input=data,text=True).splitlines()
    if len(lines)!=len(expected): raise ValueError('输出行数不符')
    for i,(line,ref) in enumerate(zip(lines,expected),9):
        cols=line.split()
        if cols[4:]!=list(ref[4:]): raise ValueError(('判定不同',i,line,ref))
        for k in range(4):
            if not math.isclose(float(cols[k]),ref[k],abs_tol=1e-6,rel_tol=2e-5):
                raise ValueError(('数值不同',i,k,line,ref))
    print('C 与 Python 的七窗数值、标记及三种判定一致')
else:
    print('只运行 Python 参考，C 待核对')
table('blind','批号 标签 均方根_g E1 E2 高频占比_负值为无效 强度 固定 最近',
      [[i,t,*v] for i,(t,v) in enumerate(zip(truth,expected),9)])
scores=[]
for k,name in enumerate(('强度','固定','最近'),4):
    fp=sum(t=='A' and v[k]=='B' for t,v in zip(truth,expected))
    fn=sum(t=='B' and v[k]=='A' for t,v in zip(truth,expected))
    pending=sum(v[k]=='?' for v in expected)
    scores.append([name,3,3,fp,fn,pending,fp+5*fn+pending,5*fp+fn+pending])
    print(name,'误报',fp,'漏报',fn,'未判',pending)
if [s[3:6] for s in scores]!=[[3,0,1],[0,1,1],[1,1,1]]:
    raise ValueError('与手算盲测清单不符')
table('scores','规则 A窗 B窗 误报 漏报 未判 漏报贵 误报贵',scores)

# 单独模拟连续流。按窗末样本就绪排队，单任务顺序执行，保留完整时间精度。
period=1000*HOP/FS
mem=4*(3*N+N//2+1)
table('budget','窗长 步长 输入_B 实虚_B 平方谱_B 合计_B 间隔_ms 模拟耗时_ms 模拟余量_ms 板上最慢_ms',
      [[N,HOP,4*N,8*N,4*(N//2+1),mem,period,COST,period-COST,'']])
rows=[]
use=0
for i in range(8):
    start=i*HOP*1e6/FS
    end=start+(N-1)*1e6/FS
    use=max(end,use)+1000*COST
    rows.append([16,i+1,'合成共用时钟',start,end,use,use-end,.36,'B',1])
table('windows','批号 序号 来源 窗首_us 窗末_us 使用_us 窗末年龄_us 高频占比 分类 有效',rows)
print('更新间隔',period,'ms；四数组',mem,'字节；板上耗时待测')
`,
    'README-zh.txt':`第 11 周 · 独立合成窗对照

在解压目录中运行。Python 3.8 以上，无需第三方库。重跑会覆盖四张同名 CSV，请先备份自行编辑的表格。
1. 只算参考结果，运行 python verify.py
2. 有 C11 编译器时，先运行 gcc -std=c11 vibration.c -lm -o vibration.exe
3. 运行 python verify.py vibration.exe。自行编译的 C 程序只收到两个中心和测试窗数据，收不到类别标签。

路径为采集 → 直接存储器访问（DMA）交接 → 去均值 → 快速傅里叶变换 → 两带平方和 → 分类。
采样率 1024 Hz，窗长 ${n}，步长 ${hop}，每窗假设用时 ${cost} ms。合成数据没有真实传感器噪声。
两带为 56～72 和 120～136 Hz，累加未归一化正频率格的模方，门槛 1e-12 仅适用于本例量级。
blind.csv 的批号 9～11 属 A，12～14 属 B。第 15 批是全零无效窗，单列为未判。按批分开后每批取一窗。
先看批号 11 和 13，再看 scores.csv。问号表示未判。两列损失各把漏报或误报权重设成 5，其余错误及未判算 1。
换速和等距只在验证批检查。80 Hz 与 160 Hz 都在固定频带外，干净合成窗没有带内信号，实机噪声可能让它误判。
budget.csv 未计 DMA、栈、队列；负余量表示长期积压。板上最慢耗时留空，需记录目标机、负载和测量条件。
windows.csv 另用连续的 64 Hz B 类理想振动演示第 12 周的时间基准，每窗覆盖整数个周期，高频占比按解析值 0.36 填入。
比对窗末年龄时用最后一个样本时刻，当步长短于耗时，观察排队积压。这里没有丢窗，默认队列足够长。
最后，把 C 的固定阈值从 0.20f 改成 0.18f，重新编译并复跑。应在批号 11 抓到判定差异，恢复后再验。
`
  };
}

function week12Files(params={}){
  // 仅带出课堂的三项实验设置。其余数据由本函数独立合成，不读取账号、记录或设备。
  const limit=Number.isInteger(params.limit)&&params.limit>=200&&params.limit<=2400?params.limit:1000;
  const change=[0,1,2,3].includes(params.change)?params.change:0;
  const report=params.report===0?0:1;
  const actions=['完全复跑','改缺失窗号','改位置时限','把读 A17 提前到写 A19 之前'];
  const python=String.raw`#!/usr/bin/env python3
"""第 12 周双场景回放。只读本目录教学表。所有年龄均为微秒，仅读取显式指定的文件。"""
import argparse
import csv
import json
from collections import deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
LIMIT, CHANGE, REPORT = ${limit}, ${change}, ${report}
SAMPLE = "共用时钟"


def table(path, keys):
    """缺整行由应收清单定位，残行、缺字段和错误表头则立即报告。"""
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = csv.DictReader(f)
        if not set(keys.split()).issubset(rows.fieldnames or []):
            raise ValueError(f"{path.name} 表头不符")
        result = list(rows)
        for i, row in enumerate(result, 2):
            if None in row or None in row.values():
                raise ValueError(f"{path.name} 第 {i} 行列数不符")
        return result


def position(row):
    """只从源字段计算年龄和位置。旧报告中的结论与缓存值不参与判定。"""
    t, rpm = int(row["采样_us"]), int(row["转速_rpm"])
    if not 0 <= rpm <= 3000 or row["CRC"] not in ("通过", "失败"):
        raise ValueError("位置表转速或校验标记错误")
    return dict(id=int(row["发送序号"]), start=t, end=t, use=int(row["到达_us"]),
                aligned=row.get("clock", SAMPLE) == SAMPLE and row.get("unit", "us") == "us",
                kind="位置", valid=row["CRC"] == "通过", value=rpm * 6 * t % 360000000 / 1e6)


def vibration(row):
    """第 11 周的两段频带能量，末点是第 255 个间隔，保留精度到最终显示。"""
    start, lo, hi = (int(row[k]) for k in ("start", "low", "high"))
    if min(lo, hi) < 0:
        raise ValueError("振动能量不能为负数")
    total = lo + hi
    return dict(id=int(row["id"]), start=start, end=start + 255 * 1e6 / 1024, use=int(row["use"]),
                aligned=row["clock"] == SAMPLE and row["unit"] == "us",
                kind="振动", valid=total > 1e-9, value=hi / total if total else None)


def audit(rows, expected, limit=None):
    """两类输入按原始到达顺序逐条处理。相同数值可能来自两次合法采集，按编号核对。"""
    seen, accepted, detail = set(), [], []
    for r in rows:
        n = r["id"]
        if n not in expected:
            raise ValueError(f"清单外编号 {n}")
        timed = r["aligned"] and r["use"] >= r["end"] >= r["start"] >= 0
        age = r["use"] - r["end"] if timed else None
        if n in seen:
            state = "重复"
        elif not r["valid"]:
            state = "坏帧" if r["kind"] == "位置" else "能量无效"
        elif not timed:
            state = "时间未知"
        elif accepted and n <= accepted[-1]["id"]:
            state = "乱序"
        elif limit is not None and age > limit:
            state = "超时"
        else:
            accepted.append(r)
            state = "接收"
            if r["kind"] == "振动":
                x = r["value"]
                state = "待判" if x == 0.18 else "A" if x < 0.18 else "B"
        detail.append({"编号": n, "判定": state, "末点年龄_us": age,
                       "首点年龄_us": r["use"] - r["start"] if timed else None,
                       "读数": r["value"] if state in ("接收", "A", "B", "待判") else None})
        seen.add(n)
    return {"缺号": sorted(expected - seen), "明细": detail}, accepted


def speed(good):
    """按首末两个接收样本测速。此教学序列已限定转角小于半圈。"""
    if len(good) < 2:
        return None
    a, b = good[0], good[-1]
    dt = b["end"] - a["end"]
    d = (b["value"] - a["value"] + 180) % 360 - 180
    return round(d * 1e6 / (6 * dt), 6) if dt > 0 and abs(d) < 180 else None


def replay(events, mode):
    """每次重建空队列。只有槽位重写前已经复制完成的值可以作为快照。"""
    memory, queue, out = {}, deque(), []
    for op, slot, n in events:
        if op == "W":
            memory[slot] = n
            queue.append((slot, n, memory[slot] if mode == "快照" else None))
        elif op == "R" and queue and queue[0][:2] == (slot, n):
            _, wanted, saved = queue.popleft()
            got = saved if mode == "快照" else memory[slot]
            if mode == "查版本" and got != wanted:
                got = None
            out.append([wanted, got])
        else:
            raise ValueError("事件不合法或缺通知，不能当作原始错配")
    return out


def dma_report(events):
    result = {}
    for policy in ("只存地址", "查版本", "快照"):
        deliveries = replay(events, policy)
        lost = [n for n, value in deliveries if value is None]
        wrong = [pair for pair in deliveries if pair[1] not in (None, pair[0])]
        result[policy] = {"正确": len(deliveries) - len(lost) - len(wrong),
                          "错交": wrong, "显式拒交": lost}
    return result


def full_run():
    """32 次写入、32 次读取。仅第 17 至 19 帧先写完再连续读取。"""
    events = []
    for n in range(1, 33):
        events.append(("W", "A" if n % 2 else "B", n))
        if n not in (17, 18):
            for j in (range(17, 20) if n == 19 else [n]):
                events.append(("R", "A" if j % 2 else "B", j))
    return events


def run(limit, change, week1):
    """基线与变式分别重读输入。第 1 周完整报告使用自己的时限及 99 至 103 清单。"""
    pos = table(week1 or HERE / "position.csv", "发送序号 采样_us 到达_us CRC 转速_rpm 时限_us" if week1
                else "发送序号 采样_us 到达_us CRC 转速_rpm clock unit")
    if week1:
        limits = {int(r["时限_us"]) for r in pos}
        if len(limits) != 1 or min(limits) < 0:
            raise ValueError("需要同一次实验的第 1 周报告")
        limit = limits.pop()
    wins = table(HERE / "vibration.csv", "id clock unit start use low high")
    events = [(r["op"], r["slot"], int(r["id"])) for r in table(HERE / "dma.csv", "op slot id")]
    if change == 1:
        # 用同一个采样计划的第 3 窗替代第 2 窗，不能只改序号而保留原时刻。
        if [r["id"] for r in wins] != ["1", "2", "4", "5"]:
            raise ValueError("变式 1 仅用于原始振动表")
        wins[1].update(id="3", start="250000", use="503000", low="64", high="36")
    if change == 2:
        limit = 2000 if limit < 2000 else 1000
    if change == 3:
        if len(events) != 4:
            raise ValueError("变式 3 仅用于四步反例")
        events[2], events[3] = events[3], events[2]
    position_table, good = audit(map(position, pos), set(range(99, 104)) if week1 else {100, 102}, limit)
    window_table, _ = audit(map(vibration, wins), set(range(1, 6)))
    return {"位置": position_table, "振动": window_table, "四步复现": dma_report(events),
            "位置时限_us": limit, "测速_rpm": speed(good), "原始32帧": dma_report(full_run()),
            "板上复制耗时_us": None}


def summary(report, detailed):
    late = [r["编号"] for r in report["位置"]["明细"] if r["判定"] == "超时"]
    gap = report["振动"]["缺号"]
    wrong = report["四步复现"]["只存地址"]["错交"]
    return (late, gap, wrong) if detailed else (len(late), len(gap), len(wrong))


def difference(a, b, path="报告"):
    """沿固定结构找第一处差别。跨文件比较按左侧键顺序，缺字段也算差别。"""
    if type(a) is type(b):
        if isinstance(a, dict) and set(a) == set(b):
            for key in a:
                msg = difference(a[key], b[key], path + "/" + key)
                if msg:
                    return msg
            return ""
        if isinstance(a, list) and len(a) == len(b):
            for i, (x, y) in enumerate(zip(a, b), 1):
                msg = difference(x, y, path + f"/第{i}项")
                if msg:
                    return msg
            return ""
        if a == b:
            return ""
    return f"{path}  {a} → {b}"


def self_test():
    """独立冻结的手算预期。改动算法后先运行这些反例，防止两遍同错。"""
    def check(label, got, want):
        if got != want:
            raise ValueError(f"{label}  得到 {got}，应为 {want}")
    for delay, expected in [(999, "接收"), (1000, "接收"), (1001, "超时")]:
        row = dict(id=1, kind="位置", start=0, end=0, aligned=True, use=delay, valid=True, value=36)
        check("边界", audit([row], {1}, 1000)[0]["明细"][0]["判定"], expected)
    first = dict(row, use=200)
    second = dict(first, id=2, start=1000, end=1000, use=1200)
    check("静止不删行", speed(audit([first, second], {1, 2}, 1000)[1]), 0)
    check("时钟未对齐", audit([dict(first, aligned=False)], {1}, 1000)[0]["明细"][0]["末点年龄_us"], None)
    check("坏帧不是缺行", audit([dict(first, valid=False)], {1, 2}, 1000)[0]["缺号"], [2])
    a = run(1000, 0, None)
    check("两类编号与失败特征", summary(a, True), ([102], [3], [[17, 19]]))
    check("末点年龄", a["振动"]["明细"][0]["末点年龄_us"], 3976.5625)
    check("振动", [r["判定"] for r in a["振动"]["明细"]], ["A", "A", "B", "能量无效"])
    check("同总数异编号", summary(run(1000, 1, None), True), ([102], [2], [[17, 19]]))
    check("放宽时限", summary(run(1000, 2, None), True), ([], [3], [[17, 19]]))
    check("改变事件顺序", summary(run(1000, 3, None), True), ([102], [3], []))
    for mode, want in [("只存地址", (31, [[17, 19]], [])), ("查版本", (31, [], [17])), ("快照", (32, [], []))]:
        r = a["原始32帧"][mode]
        check(mode, (r["正确"], r["错交"], r["显式拒交"]), want)
    print("手算基线、边界、三种变式和 32 帧回归均通过。板上指标未测。")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--limit", type=int, default=LIMIT, help="位置年龄上限，微秒，含等号")
    p.add_argument("--change", type=int, choices=range(4), default=CHANGE, help="0 复跑，1 改窗，2 改时限，3 改次序")
    p.add_argument("--week1", type=Path, help="第 1 周脚本导出的教学 CSV，使用文件内时限")
    p.add_argument("--out", type=Path, help="新建报告目录，拒绝覆盖")
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--compare", type=Path, nargs=2, help="对比两份 JSON 报告")
    args = p.parse_args()
    try:
        if args.self_test:
            self_test()
            return
        if args.compare:
            left, right = [json.loads(f.read_text(encoding="utf-8-sig")) for f in args.compare]
            msg = difference(left, right)
            print("首处差异  " + msg if msg else "两份完整报告一致。还要用 --self-test 验证正确性。")
            return int(bool(msg))
        if args.limit < 0:
            p.error("时限不能为负")
        pair = [run(args.limit, k, args.week1) for k in (0, args.change)]
        if args.out:
            args.out.mkdir(exist_ok=False)
        print("合成输入。按顺序查看位置超时、振动缺号和四步地址错交。")
        for suffix, report in zip("ab", pair):
            print(suffix, "明细" if REPORT else "总数", summary(report, REPORT))
            if args.out:
                dest = args.out / f"report-{suffix}.json"
                dest.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        msg = difference(*pair)
        print("完整报告首处差异  " + msg if msg else "完整报告一致，仍需核验独立预期。")
        print("32 帧原序列", pair[0]["原始32帧"])
    except (ValueError, OSError, csv.Error) as error:
        p.error(str(error))


if __name__ == "__main__":
    raise SystemExit(main())
`;
  return {
    'replay.py':python,
    'position.csv':'发送序号,采样_us,到达_us,CRC,转速_rpm,clock,unit\n100,10000,10200,通过,600,共用时钟,us\n102,12000,14000,通过,600,共用时钟,us\n',
    'vibration.csv':'id,clock,unit,start,use,low,high\n1,共用时钟,us,0,253000,100,0\n2,共用时钟,us,125000,380000,100,0\n4,共用时钟,us,375000,630000,64,36\n5,共用时钟,us,500000,753000,0,0\n',
    'dma.csv':'op,slot,id\nW,A,17\nW,B,18\nW,A,19\nR,A,17\n',
    'README-zh.txt':`第 12 周 · 双场景回放与失效复现
这是江河奔涌的合成教学记录。只用 Python 3.8 及以上标准库，无需联网或板卡。所有文件均为 UTF-8。

本包沿用页面参数。位置时限 ${limit} μs，控制台显示${report?'编号及错交对':'总数'}，第二遍采用“${actions[change]}”。完整报告始终保留编号。
先预测，再验证。选择新建空目录，解压本包后在此目录执行
  python --version
  python replay.py --out run1
  python replay.py --out run2
  python replay.py --compare run1/report-a.json run2/report-a.json
  python replay.py --self-test
每次都会重新读入三张表，a 为原样，b 只变一项。已有报告目录不会被覆盖。两遍相同只说明可复现。
--compare 同一报告返回 0，找到差异返回 1，参数或文件错误返回 2。复现指定反例本身是预期行为。

换一个实验
  python replay.py --limit 1000 --change 1 --out holes
  python replay.py --compare holes/report-a.json holes/report-b.json
位置使用共用时钟、到达即用。应收清单仅含 100 和 102，年龄等于时限仍可用。CRC 为上游模拟标记。角度按匀速合成，两个有效位置间转角假设小于半圈。测速样本不足或时间异常时报告 null。
振动应收 1～5，每秒 1024 点，每 128 点更新。256 点之间有 255 个间隔。首末年龄都以 μs 记录。low 和 high 是归一化频带能量，按 high/(low+high) 分类，0.18 待判，零能量无效。缺号与无效分开数。
--change 1 让两次都缺一窗，比较缺失编号。--change 2 只改变位置时限。--change 3 交换四步反例的最后两个事件。--change 0 完全复跑。

可选。将第 1 周原始脚本 feedback_lab.py 放在同一目录，生成五帧报告。第 1 周的时钟约定和单位固定，使用报告内时限，不再用 --limit。
  python feedback_lab.py --delay-us 2000 --csv week1.csv
  python replay.py --week1 week1.csv --out all5
打开 all5/report-a.json，检查 #99 乱序、#101 坏帧、#102 超时、#100 到 #103 测速 600 转/分。脚本只取造帧输入与 CRC 标志，绝不使用旧报告的缓存结论。

复盘与独立预期
1000 μs 时限下，两帧的年龄分别是 200 和 2000 μs。原表超时 #102、振动缺 #3，改窗后缺 #2。第 1 窗末点年龄 3976.5625 μs。
dma.csv 的 W 表示写入并入队，R 表示取队首。完整 32 帧在 full_run() 中生成。四步反例仅复现第 17 帧读成第 19 帧的故障特征，不能把一次读取当成 32 帧交付。
要求 32 帧全对，错交或拒交都失败。允许显式拒交 1 帧时，查版本可以通过本批数据，地址错交仍失败。模拟快照以覆盖前复制完毕为前提。
独立完成情况由本人填写。板上复制耗时、槽位所有权、峰值内存和实际丢帧均待测。带到百川汇流的问题是如何测出最慢的一次复制与下次回写间的安全余量。
`
  };
}
  const programs={1:week1Files,7:week7Files,8:p=>window.RiverLessons['8-6'].files(p),
    9:week9Files,11:week11Files,12:week12Files};
  const commands={
    1:'python check_five.py',7:'gcc -std=c11 speed.c replay.c -o speed.exe',
    8:'python reboot.py',9:'python motor.py --out run9',11:'python verify.py',12:'python replay.py --self-test'
  };
  const prompts=[
    '',
    '换第 102 帧的延迟，核对乱序、坏帧和超时会不会污染下一次读数。',
    '把第 1 课的排队时间线和参数请求逐项核对。用写后读回确认边界值，再注入旧应答。',
    '给谱峰表附上采样率、点数和测点。线路时延与转速分两次改变，避免把同时发生当作因果。',
    '先检查信号链有没有越界，再比较相同采样条件下三个窗口的噪声和九成响应。',
    '固定校正参数，回看每个留出角的有符号残差。不要用验证点反过来调参数。',
    '先遮住参考方向，根据位置和时刻判断转向。再核对过零、反向、重复时刻和冻结。',
    '按说明先编译正常程序，再故意改错单位。比较状态和数值，首处偏差比最终一行更重要。',
    '从空状态重放抢占和覆盖，分别检查中断、写入、提交、恢复；两份参数都坏时保留异常。',
    '先在相同时刻对比速度，再按实际更新次数对齐，分清漏拍和离散近似误差。',
    '按闭环曲线逐一核对峰值和恢复时限。观察期末仍未稳定时不能报成已达标。',
    '用保留批次检查误报、漏报与未判，再把更新周期和工作区带到板上核对。',
    '在空目录重跑两个场景和同一条失败序列，变更一个条件后再比较报告。'
  ];

  /** 周末使用当前面板的参数。前五课默认只选标准合成样例，可显式带入已保存的控制量。 */
  function collect(week,current,sessions){
    return Array.from({length:6},(_,i)=>{
      const id=week+'-'+(i+1),model=window.RiverLessons[id];
      if(!model)throw Error('第 '+id+' 课模型未加载');
      const params=paramsOf(model,i===5?current:sessions?.[id]?.params);
      const base=experiment(model,{},'默认条件');
      const runs=[base];
      if(!same(base.params,params))runs.push(experiment(model,params,i===5?'本次周末设置':'已保存的模拟设置',base));
      const fault=experiment(model,model.fault,'反例或边界条件',base);
      if(!runs.some(run=>same(run.params,fault.params)))runs.push(fault);
      else if(!same(fault.params,base.params))runs.at(-1).label+=' · 反例或边界条件';
      // 同一实验有多个视图时，以同一批设置补齐其余对照，避免用另一种输入替代缺失的视图。
      const viewKey={3:'view',6:'reveal',9:'align',10:'scenario',11:'view'}[week];
      if(i===5&&viewKey){
        const control=model.controls.find(c=>c.key===viewKey);
        control.options.forEach((choice,index)=>{
          const other={...params,[viewKey]:index};
          if(!runs.some(r=>same(r.params,other)))runs.push(experiment(model,other,'配套对照 · '+choice,base));
        });
      }
      return {id,name:model.name,question:model.question,goal:model.goal,trap:model.trap,next:model.next,params,runs};
    });
  }

  /** 导出前只对 6 个实验重算一次并把返回值共用于图、CSV 与机器可读清单。
   * 可运行脚本另附固定的独立校验输入，避免把实验模型自己的输出当验收真值。 */
  function files(week,current={},sessions={}){
    const data=collect(week,current,sessions);
    const course=window.RiverCourse[week-1],extra=programs[week]?.(data[5].params)||{};
    let plus='';
    if(week===4){
      const taps=[3,5,9],cfg=data[1].params,model=window.RiverLessons['4-2'];
      const variants=taps.map(t=>experiment(model,{...cfg,taps:t},t+' 点平均'));
      const rows=variants[0].rows.map((r,i)=>[r[0],r[1],...variants.map(v=>v.rows[i][2])]);
      const header=['时刻 / ms','输入 / mm',...taps.map(n=>n+' 点平均 / mm')];
      extra['windows.csv']=csv([header,...rows]);
      plus='<h2>采样链路和滤波对照</h2><p>输入电压 → 放大及偏置 → 电阻电容低通 → 模数转换 → 数字滤波</p>'+
        '<p>信号链逐级电压、码值及越界情况在第 4-6 节。以下使用第 4-2 节的时钟和静止噪声，固定首个阶跃点在 0 ms。</p>'+
        figure({rows,mark:-1,unit:'mm',threshold:190,lines:variants.map((v,i)=>({label:taps[i]+' 点平均',values:rows.map(r=>r[i+2])}))})+
        variants.map(v=>'<p>'+escape(v.label)+'　'+escape(v.verdict)+'</p>').join('');
    }
    const list=[];
    for(const item of data)for(const [i,run] of item.runs.entries()){
      const file='day-'+item.id+'-'+(i+1)+'.csv';
      extra[file]=csv([run.columns,...run.rows]);
      list.push(file+'　'+run.label+'　'+run.settings);
      if(run.aux){
        const auxFile=file.replace('.csv','-detail.csv');
        extra[auxFile]=csv([run.aux.columns,...run.aux.rows]);
        list.push(auxFile+'　'+run.aux.title);
      }
    }
    const start=['江河奔涌 · 第 '+week+' 周 · '+course.title,'练习目标　'+course.output,prompts[week],'',
      '先打开 report.html。它是独立静态读本，在离线浏览器里也可对照课内图表和逐行结果。',
      '仅使用教学合成数据，板上耗时、资源峰值和硬件误差须另测。文件生成不等于独立完成。',
      '复跑时用课程目录中的同一课号，先重置，按下表设置参数。从第 1 行对齐，核对关键行和结论。逐项参数和计算结果另见 cases.json。',
      programs[week]?'解压到空目录，在其中打开终端。完整步骤见 README-zh.txt。第一条命令为 '+commands[week]:'判断时请保留输入、首处偏差、适用边界和反例。用例表可以导入本地工具对照。','',...list];
    return {'START.txt':start.join('\r\n'),'report.html':report(week,data,plus),
      'cases.json':JSON.stringify({week,version:window.RiverAdaptive?.version||'1',source:'合成教学模拟',data},null,2),...extra};
  }
  function currentValues(get){
    return (typeof get==='function'?get():get)||{};
  }
  function mount(host,week,get){
    if(!host||host.querySelector('.rd-delivery'))return;
    const area=node('details',undefined,'w1-fold rd-delivery');
    const label=node('summary','带走本周实验 · '+(programs[week]?'代码与图表':'图表与复跑数据'));
    const intro=node('p',prompts[week]);
    const note=node('p','包含每一课的默认输入、反例和周末当前设置。只导出教学模拟，不含个人答案、日志或成绩。');
    const opt=node('label'),tick=node('input');tick.type='checkbox';
    opt.append(tick,' 同时带入前五课已保存的模拟参数');
    const seen=node('p');seen.hidden=true;
    tick.onchange=()=>{
      seen.hidden=!tick.checked;
      if(!tick.checked)return;
      const sessions=window.RiverAdaptive?.read().sessions;
      const items=[];
      for(let d=1;d<=5;d++){
        const id=week+'-'+d,model=window.RiverLessons[id],values=sessions?.[id]?.params;
        if(model&&values)items.push(id+'　'+describe(model,paramsOf(model,values)));
      }
      seen.textContent=items.join('。')||'本机没有这五课的模拟设置，使用默认合成输入。';
    };
    const actions=node('div',undefined,'cf-files'),downloadBtn=node('button','下载第 '+week+' 周复跑包 ↓');
    const msg=node('small');msg.setAttribute('role','status');
    downloadBtn.onclick=()=>{
      try{
        const all=files(week,currentValues(get),tick.checked?window.RiverAdaptive?.read().sessions:undefined);
        download('river-week-'+number(week)+'.zip',pack(all));
        msg.textContent='已生成 '+Object.keys(all).length+' 个文件。解压到空目录，先读 START.txt。';
      }catch(e){msg.textContent='本次未生成文件，请刷新后重试。'+e.message}
    };
    actions.append(downloadBtn);
    if(week===1){
      const script=node('a','下载造帧程序 feedback_lab.py ↓');
      script.href='feedback_lab.py';script.download='feedback_lab.py';actions.append(script);
    }
    area.append(label,intro,note,opt,seen,actions);
    if(commands[week]){
      const run=node('p','解压后在空目录复跑，第一步用 ');
      run.append(node('code',commands[week]));area.append(run);
    }
    area.append(msg);host.append(area);
  }

  // 单标签交接。保留上一笔明确交接的实验，切课和后台更新都不自动把草稿写进工程记录。
  const transferKey='river.course.handoff.v1';
  let carried;
  const questions={
    '12-4':'快照在下一次回写前能复制完吗？怎样用时序和版本证明复制时一直拥有这块缓冲？',
    '12-6':'换一台电脑复跑时，怎样确认两份报告捕获了同一条故障，而不仅是失败总数相同？'
  };
  function handoff(){
    if(carried!==undefined)return carried;
    try{
      const x=JSON.parse(sessionStorage.getItem(transferKey)||'null');
      if(x&&Object.hasOwn(questions,x.id)&&window.RiverLessons[x.id]&&typeof x.question==='string'){
        carried={id:x.id,params:paramsOf(window.RiverLessons[x.id],x.params),question:x.question.slice(0,240)};
      }
    }catch{}
    return carried||null;
  }
  function remember(item){
    carried=item;
    try{
      if(item)sessionStorage.setItem(transferKey,JSON.stringify(item));
      else sessionStorage.removeItem(transferKey);
    }catch{/* 浏览器限制存储时仍可在同一文档内来回查看。 */}
  }
  /** 只有点击“带入”才保存问题和数值参数。实际失败序列在接收页由同一模型重新生成。 */
  function bridge(host,id,get){
    if(!Object.hasOwn(questions,id)||host.querySelector('.rd-bridge'))return;
    const area=node('details',undefined,'w1-fold rd-bridge');
    const hint=node('summary','把失败样本与未解问题带到百川汇流');
    const label=node('label','这次还需要验证什么？');
    const ask=node('textarea');ask.rows=3;ask.maxLength=240;ask.autocomplete='off';
    ask.style.cssText='display:block;width:100%;font:inherit;resize:vertical;padding:10px;box-sizing:border-box';
    ask.value=handoff()?.id===id?carried.question:questions[id];
    label.append(ask);
    const tip=node('small','点击后替换本标签页的上一次交接，仅携带上面的文字和本课模拟设置。不会写进工程笔记或学习进度。');
    const btn=node('button','带入百川汇流 →','w1-next');
    btn.onclick=()=>{
      const params=paramsOf(window.RiverLessons[id],currentValues(get));
      remember({id,params,question:ask.value.trim().slice(0,240)||questions[id]});
      location.hash='#confluence-dma';
    };
    area.append(hint,label,tip,btn);host.append(area);
  }
  /** 课程约定可能不同于百川汇流固定的严格交付条件，两份结果分开展示。 */
  function showHandoff(host,project){
    host.replaceChildren();
    const item=project==='dma'&&handoff();
    host.hidden=!item;
    if(!item)return;
    host.style.cssText='margin:15px 0;padding:14px 18px;border-left:3px solid #177568;background:#eaf1ea;font-size:15px;line-height:1.8';
    const model=window.RiverLessons[item.id];
    const title=node('strong','第 '+item.id+' 课带来的问题');
    const content=node('div'),note=node('p',item.question);
    note.style.whiteSpace='pre-wrap';
    const settings=node('p','课内合成条件　'+describe(model,item.params));
    const result=node('p');
    const solve=()=>{
      const r=model.run({...item.params}),sample=r.caseData;
      result.textContent=(sample?sample.reduced.join(' → ')+'。'+sample.rule+'。'+
        (sample.failures.length?'异常记录为 '+sample.failures.join('、')+'。':''):'')+r.verdict;
    };
    solve();
    const caveat=node('p','下方参考实验固定要求 32 帧全部正确交付。请分别比较输入次序和交付约定，课内通过不证明板上复制耗时符合约束。');
    const actions=node('div','', 'cf-files');
    const back=node('a','回到第 '+item.id+' 课');back.href='#course-'+item.id;
    const replay=node('button','用课内条件复跑');
    const remove=node('button','移除本次交接');
    const state=node('small');state.setAttribute('role','status');
    replay.onclick=()=>{solve();state.textContent='已按上方条件重算，仅为浏览器模拟。'};
    remove.onclick=()=>{
      remember(null);
      host.replaceChildren();host.hidden=true;
      document.querySelector('#confluence-dma')?.focus({preventScroll:true});
    };
    actions.append(back,replay,remove);
    content.append(note,settings,result,caveat,actions,state);
    host.append(title,content);
  }
  function clearHandoff(){
    remember(null);
    const area=document.querySelector('#cf-handoff');
    if(area){area.replaceChildren();area.hidden=true}
  }
  window.RiverDelivery={mount,bridge,showHandoff,clearHandoff,files,pack};
})();
