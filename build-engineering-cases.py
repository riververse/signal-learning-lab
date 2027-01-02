#!/usr/bin/env python3
"""Build the public engineering case studies from reviewed JSON, without network access.

Run after editing case content. Rebuild exploration only when its catalog changes.
The site is reading material only: this generator never runs vendor code or hardware.
"""
from pathlib import Path
from html import escape
from urllib.parse import urlsplit
from datetime import date
import json,re
ROOT=Path(__file__).resolve().parent
EXACT_SOURCES = {'https://ez.analog.com/dsp/sigmadsp/a/documents/DO26393/my-iir-filter-is-outputting-a-value-even-when-the-input-goes-to-zero-is-this-a-bug', 'https://onlinedocs.microchip.com/oxy/GUID-2B17BE2C-35EB-43A9-ACC2-59322EFEA913-en-US-2/GUID-A452CD6C-0CB9-41F3-AC16-AACEBE52FF15.html','https://look.ams-osram.com/m/e535639512ec7dc/original/AS5047D-DS000394.pdf#page=9','https://look.ams-osram.com/m/e535639512ec7dc/original/AS5047D-DS000394.pdf#page=11','https://look.ams-osram.com/m/e535639512ec7dc/original/AS5047D-DS000394.pdf#page=13','https://look.ams-osram.com/m/e535639512ec7dc/original/AS5047D-DS000394.pdf#page=15','https://look.ams-osram.com/m/79576b3b9afb399a/original/AS5x47y-DAEC-Dynamic-Angle-Error-Compensation-Details.pdf#page=5','https://www.st.com/resource/en/application_note/an5305-digital-filter-implementation-with-the-fmac-using-stm32cubeg4-mcu-package-stmicroelectronics.pdf#page=10', 'https://www.st.com/resource/en/application_note/an5305-digital-filter-implementation-with-the-fmac-using-stm32cubeg4-mcu-package-stmicroelectronics.pdf#page=21', 'https://www.st.com/resource/en/reference_manual/dm00355726.pdf#page=499', 'https://www.st.com/resource/en/reference_manual/dm00355726.pdf#page=500', 'https://infosys.beckhoff.com/content/1033/el5131/9693465611.html', 'https://infosys.beckhoff.com/content/1033/el5131/9695498635.html', 'https://infosys.beckhoff.com/content/1033/ethercatsystem/2469121419.html', 'https://download.beckhoff.com/download/document/io/ethercat-terminals/EL5131_en.pdf#page=1', 'https://raw.githubusercontent.com/zephyrproject-rtos/zephyr/v4.3.0/doc/services/storage/nvs/nvs.rst', 'https://onlinedocs.microchip.com/oxy/GUID-84DB5234-25BE-4966-B7FA-22A50FA88666-en-US-2/GUID-D5259539-BBD6-4C00-AF4B-C95E9864B76A.html'}
HOSTS={'ez.analog.com','look.ams-osram.com','www.st.com','infosys.beckhoff.com','download.beckhoff.com','raw.githubusercontent.com','onlinedocs.microchip.com','www.microchip.com','ww1.microchip.com','www.intel.com','www.nxp.com','mcuxpresso.nxp.com','community.nxp.com','www.analog.com','wiki.analog.com','www.ti.com','software-dl.ti.com','arm-software.github.io','www.keil.arm.com','docs.amd.com','download.ni.com','www.ni.com','helpfiles.keysight.com','docs.scipy.org','github.com','docs.px4.io','api.github.com','nvlpubs.nist.gov','www.nist.gov','www.onosokki.co.jp','www.mathworks.com'}
PAGES={'knowledge.html','simulation.html','hardware-filters.html','notes-iir-fir.html','engineering-cases.html','exploration.html'}
def txt(s):
    if not isinstance(s,str):raise ValueError('Text required')
    return escape(s,quote=True)
def url(s,external=False):
    if not isinstance(s,str) or any(c.isspace() or ord(c)<32 for c in s):raise ValueError('Invalid URL')
    u=urlsplit(s)
    if external:
        if u.scheme!='https' or u.hostname not in HOSTS or u.username or u.password or u.port is not None:raise ValueError('Invalid source URL')
        if u.hostname in {'ez.analog.com','look.ams-osram.com','www.st.com','infosys.beckhoff.com','download.beckhoff.com','raw.githubusercontent.com','onlinedocs.microchip.com'} and s not in EXACT_SOURCES:raise ValueError('Unapproved fixed source')
        if u.hostname in {'github.com','docs.px4.io','api.github.com'} and s not in {'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/Source/FilteringFunctions/arm_fir_fast_q15.c', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/Source/FilteringFunctions/arm_fir_q15.c', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/Source/FilteringFunctions/arm_fir_init_q15.c', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/LICENSE', 'https://github.com/PX4/PX4-Autopilot/blob/30e763b6780061d70a14894e3e8b06e6a656f9b8/src/modules/ekf2/EKF/ekf.h#L1182-L1221', 'https://github.com/scipy/scipy/blob/v1.16.0/LICENSE.txt', 'https://github.com/PX4/PX4-Autopilot/releases/tag/v1.15.0', 'https://github.com/PX4/PX4-Autopilot/blob/30e763b6780061d70a14894e3e8b06e6a656f9b8/src/modules/ekf2/EKF/ekf_helper.cpp#L369-L499', 'https://docs.px4.io/v1.15/en/advanced_config/tuning_the_ecl_ekf.html', 'https://api.github.com/repos/PX4/PX4-Autopilot/releases/tags/v1.15.0', 'https://github.com/PX4/PX4-Autopilot/blob/30e763b6780061d70a14894e3e8b06e6a656f9b8/LICENSE', 'https://docs.px4.io/v1.15/en/contribute/licenses.html'}:raise ValueError('Unapproved versioned source')
    elif u.scheme or u.netloc or u.path not in PAGES or '\\' in s:raise ValueError('Invalid learning URL')
    return txt(s)
def link(x,external=False):
    return '<a href="'+url(x['url'],external)+'"'+(' rel="noopener noreferrer"' if external else '')+'>'+txt(x.get('label',x.get('title','来源')))+'</a>'
def refs(ids,sources):
    return ' <span class="case-citations">'+ ' '.join('<a href="#source-'+txt(i)+'">['+str(list(sources).index(i)+1)+']</a>' for i in ids)+'</span>' if ids else ''
def blocks(values,sources):
    return ''.join('<section class="case-block"><h4>'+txt(v['title'])+'</h4><p>'+txt(v['text'])+refs(v.get('refs',[]),sources)+'</p></section>' for v in values)
def render(c,index):
    if not re.fullmatch('[a-z][a-z0-9-]+',c['id']):raise ValueError('Invalid ID')
    if c['status']!='待学习' or c['reproduction_status']!='未本站实物复现':raise ValueError('Cases cannot imply completion')
    date.fromisoformat(c['last_verified'])
    sources={s['id']:s for s in c['sources']}
    if len(sources)!=len(c['sources']):raise ValueError('Duplicate source IDs')
    for s in c['sources']:url(s['url'],True)
    source_items=''.join('<li id="source-'+txt(s['id'])+'">'+link(s,True)+'<span>'+txt(s['date'])+' · '+txt(s['kind'])+'</span></li>' for s in c['sources'])
    learn=''.join(link(s) for s in c['learning_links'])
    parts=''.join('<section class="case-section"><h3>'+title+'</h3>'+blocks(c[key],sources)+'</section>' for key,title in [('constraints','实际约束'),('decisions','工程选择'),('results','原始证据与结果'),('pitfalls','容易踩的坑')])
    return f'''<article class="case-study" id="{txt(c['id'])}" aria-labelledby="{txt(c['id'])}-title">
<header class="case-heading"><p class="case-kicker">案例 {index:02d} / {txt(c['vendor'])} <span>{txt(c['status'])}</span></p><h2 id="{txt(c['id'])}-title">{txt(c['title'])}</h2><p>{txt(c['subtitle'])}</p></header>
<dl class="case-meta"><div><dt>原始日期 / 版本</dt><dd>{txt(c['publication'])}</dd></div><div><dt>证据类型</dt><dd>{txt(c['evidence'])}</dd></div><div><dt>硬件 / 软件环境</dt><dd>{txt(c['environment'])}</dd></div></dl>
<ol class="project-chain case-chain" aria-label="{txt(c['vendor'])} 案例数据链">{''.join('<li>'+txt(s)+'</li>' for s in c['chain'])}</ol>
<section class="case-section"><h3>要解决的实际问题</h3><p>{txt(c['problem'])}</p></section>{parts}
<section class="case-section case-procedure"><h3>如果动手，怎样验证</h3><p class="case-boundary">{txt(c.get('reproduction_boundary','以下是本站拟议复现清单，尚未执行。先核对器件版本、设备额定值与实验安全条件。'))}</p><ol>{''.join('<li>'+txt(s)+'</li>' for s in c['reproduction'])}</ol></section>
<aside class="case-transfer"><h3>迁移回本站已有实验</h3><p>{txt(c['exercise'])}</p><div class="project-links">{learn}</div></aside>
<section class="case-sources"><h3>原始资料</h3><ol>{source_items}</ol><p>{txt(c['license'])}</p></section>
<footer class="case-footer">资料核验 <time datetime="{txt(c['last_verified'])}">{txt(c['last_verified'])}</time> · {txt(c['status'])} · {txt(c['reproduction_status'])}<a href="#cases-title">回到案例目录 ↑</a></footer></article>'''
def build():
    data=json.loads((ROOT/'engineering-cases.json').read_text())
    if data['schema_version']!=1:raise ValueError('Unsupported schema')
    date.fromisoformat(data['verified_at']);cases=data['cases']
    if len({c['id'] for c in cases})!=len(cases):raise ValueError('Duplicate case IDs')
    source=(ROOT/'index.html').read_text()
    header=re.search(r'<header class="lab-site-header architecture-header">.*?</header>',source,re.S).group(0)
    header=header.replace(' aria-current="page"','').replace('<a href="exploration.html">','<a href="exploration.html" aria-current="page">')
    jump=''.join('<a class="case-index-card" href="#'+txt(c['id'])+'"><span>'+str(i).zfill(2)+' / '+txt(c['vendor'])+'</span><strong>'+txt(c['catalog_title'])+'</strong><small>'+txt(c['chain'][0])+' → '+txt(c['chain'][-1])+'</small></a>' for i,c in enumerate(cases,1))
    html=f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>企业工程案例 · RIVER 信号实验室</title><meta name="description" content="从磁校准、振动采集、超声液位到定点 FFT、IIR 移植、CIC 抽取、噪声密度归一化、创新门控、Allan 偏差、采样时钟抖动、正余弦角度插值、中值去尖峰、同步检测、交织杂散随机化、DTMF接收验证、回声双讲冻结、多相重采样、振动速度积分、零相位离线边界、阶次角度重采样、FFT 分块卷积、频响相干度验收、Q15 FIR 累加余量、静态倾角校准、编码器测速新鲜度、轴承包络选带、谐波增益补偿、Q15 极点验收、两点标定恢复、时间戳回绕、FMAC 结果交付、角度展开缺口、加速度补偿、过采样相位、PWM 模拟输出预算、低幅噪声方差与定点 IIR 量化死区：沿真实约束、工程选择、测试条件与证据边界学习信号处理。">
<link rel="icon" type="image/png" href="favicon-rgb-8b14e515.png"><link rel="stylesheet" href="lab-shell.css?v=e1c8c0a2"><link rel="stylesheet" href="architecture.css?v=20261006-exploration"><link rel="stylesheet" href="exploration.css?v=20261006-radar-guide1"><link rel="stylesheet" href="engineering-cases.css?v=20261017">
<script src="architecture.js?v=20261006" defer></script><link rel="stylesheet" href="signal-design.css?v=20261016r3">
<link rel="stylesheet" href="signal-studio.css?v=20261019.8"><link rel="stylesheet" href="teaching.css?v=scene4">
<link rel="stylesheet" href="start/study.css?v=proof1">
<link rel="stylesheet" href="river-design.css?v=20261203-ui2"><link rel="stylesheet" href="river-reading.css?v=20261203-ui2"><link rel="stylesheet" href="river-experiments.css?v=20261212.5"><script src="river-study.js?v=20261212.5" defer></script><script defer src="teaching-scenes.js?v=scene4"></script><script defer src="teaching.js?v=scene4"></script>
<script defer src="start/study.js?v=proof1"></script>
</head><body class="lab-shell engineering-cases-page math-studio river-v2"><a class="site-skip" href="#main">跳到案例正文</a>{header}
<main class="cases-main" id="main"><a class="cases-back" href="exploration.html">返回探索</a><section class="cases-intro" aria-labelledby="cases-title"><p class="case-kicker">工程阅读 / {len(cases)} 个案例 · 待学习</p><h1 id="cases-title">公式到了现场，要多回答哪些问题？</h1><p class="cases-lede">从公开的企业技术资料里，追踪约束、选择和验证。读的是一条信号链如何成立，不只是一份代码仓库。</p><p>这里选取校准与融合、振动采集、超声测量、定点频谱处理、IIR 系数与状态移植、CIC 多速率抽取、窗函数 / PSD 归一化、观测门控、平均时间验收、采样时刻误差预算、正余弦角度插值、中值去尖峰时序合同、同步检测连续数据、交织杂散的噪声取舍、DTMF双音事件验证、回声双讲冻结、多相重采样计数、振动速度积分频带、前后滤波时间语义、阶次角度重采样、FFT 分块卷积接缝、频响相干度验收、Q15 FIR 累加余量、静态倾角校准、编码器测速新鲜度、轴承包络选带、谐波增益补偿、Q15 极点验收、两点标定恢复、时间戳回绕、FMAC 结果交付、角度展开缺口、加速度补偿、过采样相位、PWM 模拟输出预算、低幅噪声方差与定点 IIR 量化死区等不同问题。它们是工程阅读参考，不代表最新器件推荐、供应商排名或量产效果保证。所有案例均未本站实物复现。</p></section>
<nav class="case-index" aria-label="案例目录">{jump}</nav>
<aside class="cases-evidence"><h2>先认清证据，再看数字</h2><p>“厂商实测”只覆盖原报告的硬件和条件；“实现文档”说明代码怎样组织，不自动证明性能；“本站计算”只复算公开数值或明确写出的理想模型；“拟议复现”仍是待做步骤。本页未引入独立第三方实物测试，也没有运行外部候选代码。</p><p>发布日期、版本和本次核验日期分开记录。链接中的原始文件才是检查细节的入口；遇到口径、日期或资料可读性差异会保留说明。</p></aside>
{''.join(render(c,i) for i,c in enumerate(cases,1))}
<footer class="architecture-footer">RIVER 信号实验室 · 把理论连到实际约束，再用明确的测试检验它。</footer></main></body></html>'''
    # 显式使用仓库的 UTF-8 和 LF，保证 Windows 上重建后未修改的正文逐字节相同。
    (ROOT/'engineering-cases.html').write_bytes((html+'\n').encode('utf-8'))
    print(f'Rendered {len(cases)} engineering cases')
if __name__=='__main__':build()
