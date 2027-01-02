/* 第 1 周精读。所有案例均为站内合成数据。顺序由 course-days.js 决定；
 * 这里只描述讲解、课堂实验和自测，唯一的完成依据仍是当天的原始勾选框。
 * 课程字符串为本文件中的固定教材，个人学习记录和 URL 不进入 HTML 模板。 */
(() => {
  'use strict';
  const lessons=[
    {
      name:'延迟与角度', title:'延迟固定时，转速翻倍，滞后角也翻倍',
      lead:'最高转速从 600 提到 1200 转/分，通信抓包始终只有 120 μs，位置反馈却越过了 1° 的误差线。先复现这次越界，再给控制任务算出最晚可以在哪一刻读取 36°。',
      idea:'从精度要求倒推整条链的时间预算',
      notes:[
        ['把测量点选在真正的边界','本例的 36° 在 10000 μs 锁存，10120 μs 收完，10200 μs 才被控制任务取用。数据年龄是后两段时间之和，即 120 + 80 = 200 μs。若只在接收中断入口打时间戳，会把前面 120 μs 全部漏掉。传感器内部还有滤波时，要先确认锁存值对应哪个物理时刻。'],
        ['用转速上界约束角度误差','正向匀速时，每秒转过的角度是转速乘 6。600 转/分下，200 μs 内走过 3600 × 0.0002 = 0.72°，轴到 36.72°。若速度在变，只要这段时间内转速绝对值不超过 n，就能用 6n × 年龄（秒）给位移绝对值设上界。只凭首尾两次测速无法保证中间没有更高的峰值。'],
        ['先分预算，再给调度留余量','若 1° 全给延迟，600 转/分时，最大整数年龄为 277 μs，扣掉 120 μs 还剩 157 μs。若另有最多 0.2° 的标定误差且两种误差可能同向，只剩 0.8° 给延迟，年龄缩到 222 μs，排队只剩 102 μs。这里暂不做运动预测，也没有把执行器响应算入读取时限。']
      ],
      lab:'分离传输延迟与任务等待', action:'先固定 600 转/分，把排队从 80 增到 1880 μs。再恢复 80 μs，把转速加倍。两次都可能超出 1°，哪一次应该追调度日志？',
      work:'给定角度预算，倒推时限',
      task:'把转速设成 1200 转/分。若只允许延迟带来 1° 误差，200 μs 还够快吗？写出允许的最大整数微秒数，再用多 1 μs 的情况检验边界。',
      solution:'1200 × 6 = 7200°/秒。1 ÷ 7200 秒约为 138.89 μs。138 μs 产生 0.9936°，139 μs 已达 1.0008°。最大整数时刻是 10138 μs，收完只剩 18 μs。原来的 80 μs 等待必须至少缩短 62 μs。若再扣 0.2° 标定误差，总预算只剩 111 μs，传输本身已超过预算，单独提高任务优先级无法达标。',
      code:'rpm = 600\nsample, receive, use = 10000, 10120, 10200\nage_us = use - sample\nlag = rpm / 60 * 360 * age_us / 1_000_000\nprint(age_us, round(lag, 2))\n\n# 用整数微度比较，避免 1.0008° 显示为 1.00° 后误收\nfor rpm in (600, 1200):\n    deadline = 1_000_000 // (6 * rpm)\n    wait = deadline - (receive - sample)\n    assert 6 * rpm * deadline <= 1_000_000\n    assert 6 * rpm * (deadline + 1) > 1_000_000\n    print(rpm, deadline, wait)',
      explain:'第一行输出 200 和 0.72。随后两行的后两列分别是总预算与排队余量，应为 277、157 和 138、18。把固定传输改到 140 μs，第二组余量会变成 −2 μs。移植到 C 时让差值保留符号，防止负余量写入无符号变量后变成很大的正数。', args:'--rpm 900',
      quiz:'任务提前了 50 μs，采样和到达都不变。600 转/分时还落后多少？',
      answers:[['0.18°','这是提前 50 μs 省下的角度，还要从原来的 0.72° 中减去它。'],['0.54°','现在的年龄是 120 + 30 = 150 μs，乘以 0.0036°/μs 就得到 0.54°。'],['0.72°','传输时间没变，但排队已缩短。试用 10150 减 10000。']], correct:1,
      goal:'能画出三个时刻，并从 1° 预算反算出时限。'
    },
    {
      name:'Python 查缺行', title:'采样和写盘都可能造成日志缺行',
      lead:'昨天用 200 μs 作为样本年龄。今天拿到一段周期为 250 μs 的位置记录，其中有一处间隔变成 500 μs。一个是单帧在路上花的时间，一个是相邻两次采样的距离。把两者混用，会把漏行误报成传输超时。',
      idea:'沿采样、传输、写盘定位记录缺口',
      notes:[
        ['先核对时间戳的来源','假设采样端按固定周期锁存时刻。相邻采样间隔 500 μs 对应两个周期，中间有一个应出现的位置。若采样仍是 0、250、500 μs，而上位机到达时刻变成 120、620、630 μs，到达间隔就成了 500 和 10 μs。这组数据没有漏采，变化的是排队等待。'],
        ['保留索引，才能反查原始行','NumPy 是 Python 数值计算库。np.diff(t) 的第 i 项等于 t[i+1] − t[i]，所以异常区间要同时取第 i 与 i+1 项。先检查顺序与重复，再定位缺口。对无符号时间戳直接差分，倒退可能被解释为一个很大的正数。下面先转换成有符号整数，计数器回绕则需要按已知位宽另行处理。'],
        ['区分记录完整性与测量值变化','用 Python 绘图库 Matplotlib 画两幅共用时间轴的图。位置画离散点，避免跨缺口连线。间隔柱画在右端点。若已知此次采集应覆盖 0～2000 μs，两端均包含，就应有 9 行。差分能指出中间的缺口，额外核对预期时刻才能发现首尾缺行。']
      ],
      lab:'删掉一条记录，找出变长的间隔',action:'先删 500 μs，再换成 1000 μs。看高柱出现在缺失时刻，还是下一次留下记录的时刻。',
      work:'区分漏采、漏记和计数回绕',
      task:'下表已放好九行模拟数据。切换到「删掉 500 μs」，把间隔列与上面的柱形图对照。记录缺口两端的时间，并检查末尾从 8191 变成 0 时，时间戳是否也有缺口。',
      solution:'缺口在 250 → 750 μs，最后的 8191 → 0 仍隔 250 μs，符合一圈 8192 计数的跨零情形。要定位漏行，给预定触发、采样完成、发送、写盘四处关联同一触发编号。若完成与发送均有第 3 号，文件缺第 3 号，就沿接收与写盘排查。若序号只在成功发送后才递增，连续编号也掩盖得了漏采。保留独立计数器，确认诊断日志自己没有丢行。',
      code:'import numpy as np\nimport matplotlib.pyplot as plt\n\nexpected = np.arange(0, 2001, 250)\np = np.array([8190]*4 + [8191]*4 + [0])\nkeep = expected != 500\nt, p = expected[keep], p[keep]\ndt = np.diff(t.astype(np.int64))\nassert np.all(dt > 0), "时间倒退、重复或回绕"\nprint(dt.tolist())\nfor i in np.flatnonzero(dt != 250):\n    print("区间", t[i], t[i+1])\nprint("缺少时刻", np.setdiff1d(expected, t))\nfig, ax = plt.subplots(2, sharex=True)\nax[0].plot(t, p, "o")\nax[0].set_ylabel("count")\nax[1].bar(t[1:], dt, width=120)\nax[1].set(xlabel="time (us)", ylabel="gap (us)")\nplt.show()',
      explain:'同一组 keep 同步删除时间与位置，间隔柱用 t[1:] 对齐。把 500 改成 2000 后，异常区间消失，预期时刻差集仍报告缺失。精确差集只适用于这组无抖动的时刻表。实际采样有抖动时可改为核对触发编号，再单独统计偏离排程的时间。随课脚本还提供无第三方库的终端图。',args:'--drop-us 1000',
      quiz:'只删最后一行 2000 μs。剩下的相邻差会怎样？',
      answers:[['全是 250 μs','末尾没有下一个点，差分看不到尾部缺失。还需要预定结束时间或应收条数。'],['最后会有 500 μs','只有缺口两侧都保留记录，才能跨出 500 μs 的间隔。'],['最后是 0 μs','0 表示两个时间戳相同。这里是少了一条记录。']],correct:0,
      goal:'能指出缺口的两端，并说出还需要哪一份记录。'
    },
    {
      name:'读帧与校验',title:'校验失败时保留上次的有效位置',
      lead:'昨天发现位置日志缺了一行。现在总线分析仪证明传输已经完成，应用层却仍保留 1236。要让日志能解释这个缺口，需要区分传输损坏、设备主动报错，以及控制应答尚未结束三种状态。',
      idea:'把解码、校验和提交分开',
      notes:[
        ['先固定字段边界和位序','本课的 BiSS-C 单从站示例取已对齐的数据通道，位置 12 位、状态 2 位、校验 6 位，高位先行。位置 0100 1101 0101 对应 0x4D5，即 1237。左起第 10 位权重为 4，翻转后得到 1233。两者都在 12 位量程内，范围检查抓不到这次损坏。'],
        ['只改一个条件，区分两种拒收','循环冗余校验（CRC）覆盖位置和两个状态位。模拟传输中翻位时，保留原校验值 110000，接收端复算出 000000。模拟设备报错时，由发送端置 nE 为 0 并重算，双方都得到 110110。第一种是校验不符，第二种是内容传得完整，测量本身却不可用。'],
        ['定义提交时刻','本例 nE、nW 分别是低有效的错误、警告位。错误阻止提交，只有警告时按本例策略记录警告并接收。实际策略要核对器件约定。校验失败时不能再据状态位判定设备故障。发布位置时把原始采样时刻、序号与值作为同一份快照交接，拒收只更新诊断。']
      ],
      lab:'改一位，比较收到和复算的校验值',action:'每次从有效值 1236 开始。比较位翻转和设备报错的拒绝理由。',
      work:'单帧位置和跨帧寄存器读取的提交时刻',
      task:'从下面的单帧位置开始，逐步运行，记下有效值在哪一步才变。再选跨帧读寄存器。应答尾段是 101 | 00000010 | 1001 | 0，收到前 11 位就能交付数值 2 吗？',
      solution:'单帧的前四步依次写命令、等待、取回、校验，第五步提交后 1236 才变 1237。读寄存器时，命令从主站分多个周期发出，从站每周期回一个控制位。前 11 位只有回显、起始和 8 位数据，还缺 4 位校验和停止位。地址 0x60 的这次回答要等完整尾段并检查通过，才可把 0x01 更新成 0x02。位置通道的 CRC6 管不到这串应答。',
      code:'bits = "01001101010111110000"\nprint(int(bits[:12], 2))\nprint(bits[12:14], bits[14:])\nreg = 0\nfor bit in bits[:14]:\n    feedback = (reg >> 5) ^ int(bit)\n    reg = ((reg << 1) & 63) ^ (3 if feedback else 0)\nprint(format(reg ^ 63, "06b"))',
      explain:'本例 CRC6 初值为零，多项式 x⁶ + x + 1，寄存器只保留低 6 位。读完位置为 100011，再读两位状态，依次为 000110、001111。最终取反得 110000。若现场总是算错，先核对这三个中间量，区分位序、覆盖范围和末尾取反。跨帧应答的数据字节另算 CRC4，00000010 对应 1001。',args:'--flip-bit 20',
      quiz:'如果翻转的只是第 20 位，解出的位置仍是 1237。应该怎么做？',
      answers:[['照常更新','位置看起来合理，也不能定位究竟是校验位还是数据位损坏。'],['改回校验位再收','直接改收到的校验值会把损坏的数据也变成“通过”。'],['拒绝本次更新','接收校验变成 110001，复算仍是 110000。保留旧值并检查它是否过期。']],correct:2,
      goal:'能区分候选值、通过校验和最终提交，并解释还缺哪些应答位。'
    },
    {
      name:'超时与乱序',title:'位置帧收到时有效，使用时可能已过期',
      lead:'周三拒收坏帧后仍保留了旧位置。现在给通信层 500 μs 的接收上限。第 102 帧耗时 499 μs，控制任务再等 2 μs 才读，帧龄已经达到 501 μs，超过了使用时限。',
      idea:'接收成功和允许使用有不同的截止时间',
      notes:[
        ['按检查顺序归类故障','从今天起，回放改用包含序号、时刻和位置的自定义字节帧，采用 8 位校验。校验失败就不信任帧内字段。校验通过才判断序号，最后判断年龄。第 99 帧既迟到又过期，本模型先报乱序。序号在本窗口不回绕。若设备可能重启，要先识别新会话，再比较会话内的序号。'],
        ['用原始时间戳复核有效期','第 102 帧在 12000 μs 采样，12500 μs 是包含等号的截止时刻。即使到达时年龄为 499 μs，只要再等待 2 μs 就已超龄。第 101 帧损坏时，缓存中的第 100 帧采样于 10000 μs，用到时是 11200 μs，已有 1200 μs。复制、读取、重发都不能刷新采样时刻。'],
        ['通信时限不能替代控制精度','假设接收与使用都必须满足 500 μs 上限，控制还要求滞后不超过 1°。在周一的 1200 转/分下，使用时限应取两者较小值，即 138 μs。499、500、501 μs 这三种输入全都不能用于此时的控制。下面放宽通信上限，只用来观察协议层与缓存的变化。']
      ],
      lab:'检查接收与使用的两个边界',action:'每次独立回放，时限固定为 500 μs。先只改变第 102 帧的耗时，再让任务排队 2 μs。观察接收决定和使用资格是否同步变化。',
      work:'给测试表补一列“当前可用”',
      task:'先看下表的第 99 和 101 帧，当前上限是 1000 μs。写出拒收原因、上次接收序号、旧帧年龄和能否使用。把上限放宽到 3000 μs，哪些结论会变？',
      solution:'99 到达时是 11000 μs，拒收原因是乱序。100 的年龄恰好 1000 μs，尚可用。101 到达时是 11200 μs，校验失败，100 已有 1200 μs，不能用。上限放宽后两次拒收原因不变，第二次缓存从不可用变为可用。把无效状态单独传给下游，因为 0° 也可能是一个真实位置。',
      code:'limit = 500\nfor age in (499, 500, 501):\n    accept = 0 <= age <= limit\n    print(age, accept)\n    for wait in (0, 2):\n        fresh = accept and age + wait <= limit\n        precise = fresh and (age + wait) * 6 * 1200 <= 1_000_000\n        print(wait, fresh, precise)\n\nlast_sample = 10000\nassert not (0 <= 11200 - last_sample <= limit)',
      explain:'假设候选帧已通过校验和顺序检查。三轮接收结果应为真、真、假。第二层分别打印排队时间、是否未超龄和能否满足 1°。将判断中的等号删掉，500 μs 这行才能发现边界错误。若只检查最终精度，这个错误会被三次均不合格的结果掩盖。',args:'--max-age-us 1000',
      quiz:'上限 500 μs。收到时 499 μs，排队 2 μs 才用，应该怎样判？',
      answers:[['仍然接收并使用','到达时通过了时限，判断使用资格还要算上等待。'],['使用时标无效','499 + 2 = 501 μs。一次接收成功无法保证后续每次读取都满足时限。'],['刷新成 2 μs','采样时刻由数据来源决定，复制或入队无法让样本变新。']],correct:1,
      goal:'能讲清边界等号、拒收原因和缓存的有效期。'
    },
    {
      name:'时钟对齐',title:'两端时钟有偏移，直接相减会算错帧龄',
      lead:'周四直接用两个时间戳做差，隐含条件是它们来自同一时基。现在关节板记录采样时刻 10800 μs，控制器记录到达时刻 10200 μs。先把两个时间戳换到同一时基，再用校准误差算出帧龄上界，与 220 μs 的时限比较。',
      idea:'从校准误差推导年龄区间',
      notes:[
        ['标明两块板各自的计时起点','周一用同一只钟，现在发送端和接收端各自从零计时。设两只钟走得一样快，只是起点不同。偏移定义为同一瞬间的发送端读数减接收端读数。快 800 μs 就是 +800 μs。'],
        ['只平移发送端的时刻','发送端记下 10800 μs，那一瞬间接收端的钟是 10800 − 800 = 10000 μs。收到时是 10200 μs，所以实际经过 200 μs。直接相减得到的 −600 μs 混进了两个起点之差。'],
        ['用帧龄区间判断有效性','一条单向记录无法同时确定偏移和耗时。用两端都看得见的同一事件标定偏移，保留误差上界。年龄上界不超过时限才能保证新鲜，下界已超过时限才可确认超时。区间跨线时保留“不确定”。如果整段区间都小于零，先查时基和时间戳配对。'],
        ['校准结果也会过期','例如校准时最大偏差为 10 μs，两钟相对频率误差不超过百万分之 20，即每过一秒最多额外偏离 20 μs。名义年龄 200 μs 与时限 220 μs 相差 20 μs，扣掉初始 10 μs，最多还能等 0.5 秒再校准。这个估算假设没有时钟跳变，且时间戳量化等误差已计入。']
      ],
      lab:'让发送端走快，或把校准信息拿掉',action:'切换时保持同一次传输。先看直接相减，再看换到接收端时基后的结果。',
      work:'当校准本身有误差',
      task:'已知偏移约为 +800 μs，可能多或少 50 μs。用两端的极值各算一次年龄。系统要求最多 220 μs，能证明这帧一定没过期吗？',
      solution:'直接差是 −600 μs，再加上偏移 750～850 μs，年龄落在 150～250 μs。区间跨过 220 μs，不能证明满足时限，也不能认定一定超时。应标为不确定，并设法缩小同步误差。若其余条件不变，把偏差压到 ±20 μs，上界刚好满足要求。',
      code:'def age(sent, arrived, offset):\n    if offset is None:\n        return None\n    return arrived - (sent - offset)\n\ndef status(center, error, limit):\n    if center is None:\n        return "未知"\n    lo, hi = center - error, center + error\n    if hi < 0:\n        return "时基冲突"\n    if lo > limit:\n        return "超时"\n    return "可用" if hi <= limit else "不确定"\n\nt = age(10800, 10200, 800)\nprint(t, age(10800, 10200, None))\nfor e in (20, 21, 50):\n    print(e, status(t, e, 220))\nassert status(t, 20, 179) == "超时"',
      explain:'第一次输出为 200 和 None，分别代表已校准与偏移未知。假设采样必定早于到达，误差给出非负上界。把误差从 ±20 调到 ±21 μs，上界从 220 增到 221 μs，判定从可用变为不确定。最后一条断言用的是区间下界 180 μs。',args:'--offset-us -800',
      quiz:'发送端慢 800 μs，发出时记 9200，收到时记 10200。真实耗时是多少？',
      answers:[['200 μs','偏移为 −800，先把 9200 换成 10000，再从 10200 中减去它。'],['1000 μs','这是未校准的正数。慢钟把传输看长了 800 μs。'],['1800 μs','偏移的符号弄反了。慢钟的发送读数要加 800 才是接收端时刻。']],correct:0,
      goal:'能说清偏移方向，分清零偏移、已知偏移和未知偏移。'
    },
    {
      name:'交付报告',title:'只查校验会漏掉乱序和超时',
      lead:'把五天的判断串成一次验收。要求一是通信只接收完整、有序、未超龄的帧，要求二是控制任务只采用滞后不超过 1° 的位置。把第 102 帧压到通信时限以内，检查两份结论是否同时改变。',
      idea:'可重复、判定正确和满足精度要分别验证',
      notes:[
        ['先固定输入与独立期望','沿用周四的自定义帧。按到达顺序记录 100、99、101、102、103。上限 1000 μs，第 102 帧耗时 2000 μs。预期依次为接收、乱序、校验失败、超时、接收。保留原始顺序。若事先按序号排序，就把最想验证的乱序故障消掉了。'],
        ['固定输入，只换一条规则','这次两端共用时钟，收到就用，序号不回绕。先只检查校验，再加上序号和年龄。99 的内容完整却比上次旧，102 序号够新却来得太晚。第 101 帧两种策略都拒收，不能借机把旧值的时刻改成现在。'],
        ['区分最近接收与当前可用','接收序号应依次为 100、100、100、100、103。99 到达时，第 100 帧年龄恰好 1000 μs。101 和 102 到达时，第 100 帧已过期，“未超龄位置”要留空。直到 103 才恢复。这里空值表示无有效输出，0° 仍然是合法读数。'],
        ['用周一的精度要求再筛一次','600 转/分、允许 1° 滞后时，最大整数年龄是 277 μs。即使通信允许继续使用 1000 μs 的样本，控制仍只能在首尾两个时刻使用位置。把时钟校准误差上界和排队时间也计入，第 100 帧在到达时只剩 77 μs 的总余量。把这项约束带进第 2 周。']
      ],
      lab:'同样五帧，换一条接收规则',action:'先找出绿色的接收项，切换到完整判定。观察 99 和 102 的变化。',
      work:'交付两份可对照的 CSV 和一个反例',
      task:'下表固定 600 转/分和 1000 μs 时限，先点「同条件重跑」，程序会逐列核对两份报告。再把第 102 帧的耗时从 2000 改成 1000 μs，找到变化的那行。需要保留结果时，可分别保存三个状态的表格。',
      solution:'同条件重跑，五行数据应相同。第三次第 102 帧从超时变为接收，位置滞后由 7.20° 变成 3.60°，旧缓存换成第 102 帧。其他四行相同。若两份相同条件的报告不一致，先比对参数、到达顺序和上轮缓存是否清空，再去查判定逻辑。仍要单独检查 3.60° 是否满足精度预算。',
      code:'from pathlib import Path\nimport csv\n\ndef read(name):\n    with Path(name).open(encoding="utf-8-sig", newline="") as f:\n        return list(csv.reader(f))\n\na = read("week-one-report.csv")\nb = read("week-one-report-2.csv")\nassert len(a) == 6 and a == b\nprint("五行记录和表头一致")\nrows = [dict(zip(a[0], r)) for r in a[1:]]\nexpected = ["接收", "拒绝 · 乱序", "拒绝 · 校验失败",\n            "拒绝 · 超时", "接收"]\nassert [r["综合判定"] for r in rows] == expected\n\ndef within_budget(r, wait=0):\n    if r["未超龄位置_度"] == "":\n        return False\n    age = int(r["最近接收帧年龄_us"]) + wait\n    return 0 <= age <= min(1000, 1_000_000 // (6 * 600))\n\nassert [within_budget(r) for r in rows] == [True, False, False, False, True]\nassert within_budget(rows[0], 77) and not within_budget(rows[0], 78)',
      explain:'保存基线与同条件重跑的两份 CSV，把代码另存为 compare.py，放到同一目录运行。前两条断言分别检查复现性和独立期望，最后两条检查精度与排队边界。若把基线的第 102 帧耗时改为 1000 μs 并重跑两次，文件仍一致，判定断言却会失败。核对时限与输入后，只改对应期望值，再看精度测试是否仍通过。',args:'--delay-us 1000',
      quiz:'把 102 的耗时从 2000 降到 1000 μs，其他条件不变。哪些帧的接收决定会改变？',
      answers:[['99 和 102','99 在 102 之前到达，后面的变化不应改写历史。'],['没有变化','上限是 1000 μs，等于上限也可以接收。'],['只有 102','本行从超时变为接收，103 仍正常。若其他行也变了，查是否复用了上一次的状态。']],correct:2,
      goal:'能说明基线、重跑和边界三份报告每一处差异的原因。'
    }
  ];

  const element=(tag,cls,html='')=>{
    const el=document.createElement(tag);
    el.className=cls;el.innerHTML=html;
    return el;
  };
  const point=(label,value)=>'<span><small>'+label+'</small><b>'+value+'</b></span>';
  const result=(big,msg)=>'<div class="w1-result"><strong>'+big+'</strong><span>'+msg+'</span></div>';

  /** 每组按钮只改变自己的变量。重绘限制在结果区，焦点保留在原按钮上。
   * 显示值来自课表数据、位流模型、回放模型或当前输入，不从答题记录推断。 */
  function experiment(box,j) {
    const stage=box.querySelector('.w1-plot'),controls=box.querySelector('.w1-controls');
    const sets=[
      [['排队等待','80 μs','1880 μs','18 μs','19 μs'],['轴转速','600 转/分','1200 转/分']],
      [['模拟日志','九条完整','删 500 μs','删 1000 μs','删末行']],
      [['位置帧','正常','翻第 10 位','设备报错','仅警告']],
      [['第 102 帧耗时','499 μs','500 μs','501 μs'],['到达后等待','0 μs','2 μs']],
      [['发送端时钟','快 800 μs','慢 800 μs','偏移未知']],
      [['判定策略','只查 CRC','校验、序号、年龄']]
    ][j];
    const state=sets.map(()=>0);
    function draw(){
      const [mode,extra]=state;
      let html='';
      if(j===0){
        // 两档紧邻时限的输入在四舍五入后可能显示成同一个角度。按微度判断，再格式化展示。
        const wait=[80,1880,18,19][mode],age=120+wait,rpm=extra?1200:600,lag=rpm*6*age/1e6;
        const margin=Math.floor(1e6/(6*rpm))-age,digits=mode>=2?4:2;
        html='<div class="w1-stamps">'+point('采样','10000')+point('到达','10120')+point('使用',10000+age)+'</div>'+
          '<div class="w1-bands" aria-hidden="true"><i></i><i style="width:'+wait/20+'%"></i></div>'+
          '<div class="w1-legend"><span>传输 120 μs</span><span>等待 '+wait+' μs</span><span>共 '+age+' μs</span></div>'+
          result('落后 '+lag.toFixed(digits)+'°','使用时轴已转到 '+(36+lag).toFixed(digits)+'°。按 1° 预算，'+(margin<0?'至少要缩短 '+(-margin)+' μs。':margin?'还能等待 '+margin+' μs。':'再晚 1 μs 就超限。'));
      }else if(j===1){
        const rows=[...document.querySelectorAll('#samples tbody tr')].map(row=>Number(row.cells[0].textContent));
        const times=rows.filter(t=>!mode||t!==(mode===3?rows.at(-1):mode*500));
        const diff=times.slice(1).map((t,i)=>t-times[i]);
        const gap=diff.findIndex(n=>n>250);
        html='<div class="w1-bars" aria-label="每段的间隔与结束时刻">'+rows.slice(1).map(t=>{
          const n=diff[times.indexOf(t)-1];
          return '<span class="'+(n>250?'gap':'')+'"><b>'+(n||'缺')+'</b><i style="height:'+(n||0)/8+'px"></i><small>'+t+'</small></span>';
        }).join('')+'</div><div class="w1-legend">柱高是间隔，下方是结束时刻，单位均为 μs。</div>'+
          result(mode===3?'尾部少了一行':gap<0?'节奏均匀':times[gap]+' → '+times[gap+1]+' μs', times.length+' 个点，'+diff.length+' 段间隔。'+(gap<0?'每段相隔 250 μs。'+(mode===3?'最后只到 1750 μs。单看相邻差发现不了这次缺失。':''):'第 '+(gap+1)+' 段变成 500 μs，只能说明两条记录之间有缺口。'));
      }else if(j===2){
        const model=window.RiverBiss;
        let bits=model.makeFrame(1237,mode===2?0:1,mode===3?0:1);
        if(mode===1)bits=bits.slice(0,9)+'0'+bits.slice(10);
        const frame=model.parseFrame(bits);
        html='<div class="w1-stamps w1-bits">'+point('位置 · 12 位',bits.slice(0,9)+'<em>'+bits[9]+'</em>'+bits.slice(10,12))+point('状态',bits.slice(12,14))+point('校验',bits.slice(14))+'</div>'+
          result(frame.ok?'提交 '+frame.position:'保留 1236','候选位置 '+frame.position+'，复算 '+frame.check+'。'+(frame.ok?(frame.warning?'校验一致，nW 为 0，按本例约定记录警告并接收。':'校验一致，设备没有报错。'):frame.reason==='CRC6'?'与收到的校验不符，丢弃本帧。':'校验一致，但错误位 nE 为 0。'));
      }else if(j===3){
        const age=499+mode,frame=window.RiverFreshness.replay(600,500,age)[3],wait=extra*2;
        // 接收策略保持不动。使用方总是按缓存最后一次成功提交的时间复核。
        const held=frame.age+wait;
        html='<div class="w1-stamps">'+point('采样','12000')+point('到达',12000+age)+point('使用',12000+age+wait)+'</div>'+
          result(frame.reason,'截止时刻 12500 μs。使用时缓存第 '+frame.last.seq+' 帧已有 '+held+' μs，'+(held<=500?'未超龄。':'已超龄，禁止沿用。'));
      }else if(j===4){
        const offset=mode===2?null:mode===0?800:-800,sent=mode===1?9200:10800;
        const age=offset===null?null:10200-(sent-offset);
        html='<div class="w1-stamps">'+point('发送端记录',sent)+point('接收端记录',10200)+point('直接相减',10200-sent)+'</div>'+
          result(age===null?'年龄未知':age+' μs',age===null?'两端记录和快钟的例子一样，但这次没有校准依据。不能假定偏移为零。':'先把 '+sent+(offset>0?' − 800':' + 800')+' 换成 10000 μs，再算 10200 − 10000。');
      }else{
        const rows=window.RiverFreshness.replay(600,1000,2000);
        let accepted=0;
        html='<div class="w1-frames">'+rows.map(r=>{
          const take=mode?r.reason==='接收':r.valid;
          if(take)accepted++;
          return '<span class="'+(take?'take':'reject')+'"><b>'+r.seq+'</b>'+(take?'接收':!r.valid?'坏帧':r.reason.slice(5))+'</span>';
        }).join('')+'</div>'+result('接收 '+accepted+' 帧',mode?'第 99 帧乱序，第 102 帧超时。第 103 帧恢复输出。':'第 99 帧和 102 帧也通过了校验。它们的位置都能代表当前时刻吗？');
      }
      stage.innerHTML=html;
    }
    sets.forEach(([label,...items],k)=>{
      const group=element('div','w1-switch','<span>'+label+'</span>');
      group.setAttribute('role','group');group.setAttribute('aria-label',label);
      items.forEach((name,i)=>{
        const btn=element('button','',name);
        btn.type='button';btn.setAttribute('aria-pressed',String(i===0));
        btn.onclick=()=>{
          state[k]=i;
          group.querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
          draw();
        };
        group.append(btn);
      });
      controls.append(group);
    });
    // 既兼容首次载入，又允许读者在加载完成后第一次展开周四或周末的回放。
    if((j===3||j===5)&&!window.RiverFreshness)document.addEventListener('DOMContentLoaded',draw,{once:true});
    else draw();
  }

  /** 使用与课表同一份时间戳和位置，缺失的行仍留出位置，避免看起来像时间被压缩。 */
  function chart(box){
    const rows=[...document.querySelectorAll('#samples tbody tr')].map(r=>[+r.cells[0].textContent,+r.cells[1].textContent]);
    const table=element('div','w1-sample-grid');
    const csv=element('a','','下载这九行数据 ↓');
    csv.download='encoder-samples.csv';
    csv.href='data:text/csv;charset=utf-8,'+encodeURIComponent('time_us,position_count\r\n'+rows.map(r=>r.join(',')).join('\r\n')+'\r\n');
    const controls=element('div','cw-options');
    const caption=element('p','');caption.setAttribute('role','status');
    table.setAttribute('role','table');table.setAttribute('aria-label','时间戳与位置计数');
    box.append(controls,table,caption,csv);
    function paint(drop){
      const labels=element('div','w1-sample-line','<b>时刻 μs</b><b>位置</b><b>间隔 μs</b>');
      labels.setAttribute('role','row');table.replaceChildren(labels);
      let previous=null;
      for(const [t,x] of rows){
        const missing=t===drop,gap=previous===null?null:t-previous;
        const item=element('div','w1-sample-line'+(missing?' missing':gap>250?' late':''));
        item.setAttribute('role','row');
        item.innerHTML='<span>'+t+'</span><span>'+(missing?'已删':x)+'</span><span>'+(missing||gap===null?'—':gap)+'</span>';
        table.append(item);if(!missing)previous=t;
      }
      caption.textContent=drop<0?'第 8 行到第 9 行，位置从 8191 回到 0，时间仍隔 250 μs。':'第 3 行被删，750 μs 的上一条记录是 250 μs。间隔变成 500 μs，末尾跨零处仍是 250 μs。';
    }
    options(controls,['原始表','删掉 500 μs'],i=>paint(i?500:-1));
  }
  function options(host,names,draw){
    names.forEach((label,k)=>{
      const btn=element('button','',label);btn.type='button';
      btn.setAttribute('aria-pressed',String(!k));
      btn.onclick=()=>{
        for(const b of host.children)b.setAttribute('aria-pressed',String(b===btn));
        draw(k);
      };
      host.append(btn);
    });
    draw(0);
  }
  /** 第四天只改时限，周末只改测试帧耗时。每次从第一帧开始，绝不覆盖读者在其他实验里的设置。 */
  function replayHere(box,weekend){
    const controls=element('div','cw-options'),table=element('div','w1-log');
    const caption=element('p','');caption.setAttribute('role','status');
    const exportFile=element('a','','保存这五帧的报告 ↓');
    box.append(controls,table,caption,exportFile);
    const model=window.RiverFreshness;
    const base=model.replay(600,1000,2000);
    function draw(k){
      const limit=weekend||!k?1000:3000;
      const delay=weekend?(k===2?1000:2000):1100;
      const data=model.replay(600,limit,delay);
      const labels=['序号','这帧怎么处理','缓存年龄 μs','可用帧'];
      const cells=labels.map(label=>element('b','',label));
      for(const row of data){
        const usable=row.last&&row.state==='未超龄';
        cells.push(element('span','',row.seq),element('span',row.reason==='接收'?'':'reject',row.reason.replace('拒绝 · ','')),element('span','',row.age),element('span','',usable?row.last.seq:'无'));
      }
      table.replaceChildren(...cells);
      const changed=data.filter((r,i)=>r.fields.some((v,j)=>v!==base[i].fields[j]));
      caption.textContent=weekend?(k===0?'基线记录。第 102 帧虽然校验通过，使用时已落后 7.20°。':!changed.length?'重跑完成。逐项核对 5 行、15 列，全部一致。':'与基线不同的是第 '+changed.map(r=>r.seq).join('、')+' 帧。它现在刚好用了 1000 μs，符合上限。'):
        '第 101 帧到达时，缓存中的第 100 帧已有 1200 μs。'+(k?'放宽上限后旧帧可用，坏帧仍被拒收。':'超过 1000 μs，当前没有可用帧。');
      if(weekend){
        // 这是一项额外验收。沿用报告的缓存快照，不改动下载文件的原始字段。
        const trial=data[3],accurate=data.filter(row=>row.last&&row.state==='未超龄'&&row.age*6*600<=1e6);
        caption.textContent+=' 按 1° 精度复核，五次读取中只有 '+accurate.map(row=>'第 '+row.seq+' 帧到达时').join('、')+'能用。'+
          (trial.reason==='接收'?'第 102 帧通过通信验收，但滞后 '+trial.lag+'°，仍未通过控制验收。':'');
      }
      exportFile.download=weekend?['week-one-report.csv','week-one-report-2.csv','week-one-report-3.csv'][k]:'frame-limit-'+limit+'.csv';
      exportFile.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+[model.columns,...data.map(r=>r.fields)].map(row=>row.join(',')).join('\r\n')+'\r\n');
    }
    options(controls,weekend?['原始 2000 μs','同条件重跑','改为 1000 μs']:['时限 1000 μs','时限 3000 μs'],draw);
  }

  /** 在原每日任务中插入配套课堂。讲解可直接阅读，代码和核对过程按需展开。
   * 展开和作答都不写本地存储，只有原任务的完成框会触发 course.js 的保存。 */
  function teach(j,action){
    const d=lessons[j],n=j+1;
    // 补充读本是供按需回查的例题，实际课时由日课六个环节统一标注。
    const step=(i,name)=>'<h5><span>0'+i+'</span>'+name+'</h5>';
    action.innerHTML='<p class="w1-lead">'+d.lead+'</p>'+
      '<div class="w1-lab">'+step(1,d.lab)+'<p>'+d.action+'</p><div class="w1-controls"></div><div class="w1-plot" role="status" aria-atomic="true"></div><small>合成教学数据 · '+['时间单位为微秒（μs）','同一份九行测速表','BiSS-C 单从站教学位流','时限 500 μs，允许相等','假定两只钟走速相同','上限 1000 μs，102 帧耗时 2000 μs'][j]+'</small></div>'+
      '<div class="w1-read">'+step(2,d.idea)+d.notes.map(([title,note])=>'<p><b>'+title+'</b>'+note+'</p>').join('')+'</div>'+
      '<div class="w1-work">'+step(3,d.work)+'<p>'+d.task+'</p></div>';
    if(j===1||j===2){
      const links=j===1?[
        ['NumPy 相邻差与无符号类型','https://numpy.org/doc/stable/reference/generated/numpy.diff.html']
      ]:[
        ['BiSS BP3 编码器字段','https://biss-interface.com/wp-content/uploads/2025/07/BiSS_BP3_profile_A3en-19.pdf'],
        ['AN21 校验复算','https://biss-interface.com/wp-content/uploads/2025/07/BiSS_AN21_appnote_A1en.pdf'],
        ['AN11 寄存器应答','https://biss-interface.com/wp-content/uploads/2025/07/BiSS_AN11_appnote_BiSS_C_REGISTER_ACCESS_DETAILS_A3en.pdf']
      ];
      const refs=element('details','w1-fold','<summary>对照原始资料</summary>');
      for(const [label,href] of links){
        const a=element('a','',label+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';
        refs.append(a,document.createElement('br'));
      }
      action.querySelector('.w1-read').append(refs);
    }
    experiment(action,j);
    const here=element('div','w1-local');
    if(j===1)chart(here);
    if(j===2)window.RiverCourseBits?.mount(here);
    if(j===3||j===5){
      if(window.RiverFreshness)replayHere(here,j===5);
      else document.addEventListener('DOMContentLoaded',()=>replayHere(here,j===5),{once:true});
    }
    if([1,2,3,5].includes(j))action.append(here);
    const file='week-one.py '+n;
    const run=element('div','w1-run',
      '<div class="w1-proof"><b>怎样判断</b><p>'+d.solution+'</p></div>'+
      '<div class="w1-code"><b>Python · '+['公式换算','NumPy 与绘图','位运算','边界测试','处理未知值','逐列对比报告'][j]+'</b><p>'+d.explain+'</p><pre><code></code></pre></div>'+
      '<details class="w1-fold w1-offline"><summary>选做 · 下载脚本，在电脑上复现</summary>'+
      '<a href="week-one.py" download>下载六天共用的 Python 脚本 ↓</a>'+
      '<p>已有 Python 3，在保存文件的文件夹里打开终端，运行下方命令。随课脚本只用 Python 自带功能。'+(j===5?'每次在当前文件夹新建一份报告，重名自动编号。':'')+'</p>'+
      '<pre><code>python '+file+'</code></pre>'+
      '<b>Windows 电脑还没有 Python</b><div class="w1-download"><a class="pw-get" download hidden>检查环境包</a></div>'+
      '<p>将环境包全部解压，进入 RIVER 文件夹，双击「开始学习.cmd」。'+(location.hostname==='localhost'||location.hostname==='127.0.0.1'?'本机预览包已包含环境。':'首次运行会从 Python 官网和 PyPI 联网获取依赖。')+'把下载的 week-one.py 放在 RIVER 目录，在地址栏输入 cmd，按回车。第一行运行原例，第二行只改一个条件。</p>'+
      '<pre><code>runtime\\python.exe '+file+'\nruntime\\python.exe '+file+' '+d.args+'</code></pre>'+
      '<p>环境来自 Python 官方与 PyPI。<a href="python-sources.html" target="_blank" rel="noopener">查看原件出处和许可 ↗</a></p></details>');
    run.querySelector('.w1-offline').ontoggle=e=>{
      if(!e.target.open)return;
      // 工具页仅校验一次环境包。后打开的例题复用已显示的链接，不重复请求文件。
      const source=document.querySelector('#python-environment .pw-get[href]:not([hidden])');
      const target=e.target.querySelector('.pw-get');
      if(source){
        target.href=source.href;target.textContent=source.textContent;target.hidden=false;
      }else document.dispatchEvent(new Event('river-request-python-kit'));
    };
    const sample=run.querySelector('.w1-code code');
    sample.textContent=d.code;
    const copy=element('button','w1-copy','复制这段代码');
    copy.type='button';copy.setAttribute('aria-live','polite');
    copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(sample.textContent);
        copy.textContent='已复制';
      }catch{
        const selection=window.getSelection();
        selection.selectAllChildren(sample);
        copy.textContent='已选中，请手动复制';
      }
    };
    sample.parentElement.after(copy);
    action.append(run);
    return d;
  }
  window.RiverFirstWeek={teach};
})();
