/* 第 1 周精读。所有案例均为站内合成数据。顺序由 course-days.js 决定；
 * 这里只描述讲解、课堂实验和自测，唯一的完成依据仍是当天的原始勾选框。
 * 课程字符串为本文件中的固定教材，个人学习记录和 URL 不进入 HTML 模板。 */
(() => {
  'use strict';
  const lessons=[
    {
      name:'延迟与角度', title:'编码器报了 36°，轴现在在哪里？',
      lead:'轴每分钟匀速正转 600 圈。编码器在某一刻把角度记下来，控制程序稍后才读到它。先把等待时间拉长，看看同一个 36° 能差多少。',
      idea:'先分清三个时刻',
      notes:[
        ['采样决定这条数据描述哪一刻','把编码器想成一台相机。快门按下时轴在 36°，这是采样时刻。照片在路上花了 120 微秒（μs）才送到，随后还要等控制任务来读。两段时间里，轴都在转。'],
        ['用数据的那一刻才停止计时','采样在 10000 μs，到达在 10120 μs，使用在 10200 μs。只量通信会得到 120 μs，漏了排队的 80 μs。数据年龄等于使用时刻减采样时刻，这里是 200 μs。'],
        ['把转速换成一秒走过的角度','一分钟 60 秒，一圈 360°。600 ÷ 60 × 360 = 3600°/秒，所以每微秒走 0.0036°。乘以 200 得 0.72°，使用时已到 36.72°。把时间写成秒再乘，别把 2 毫秒当成 2 微秒。']
      ],
      lab:'把等待从 80 改成 1880 μs', action:'先保持转速不变，再只改转速。观察哪一段时间变了。',
      work:'给定角度预算，倒推时限',
      task:'把转速设成 1200 转/分。若只允许延迟带来 1° 误差，200 μs 还够快吗？写出允许的最大整数微秒数，再用多 1 μs 的情况检验边界。',
      solution:'1200 × 6 = 7200°/秒。1 ÷ 7200 秒约为 138.89 μs。138 μs 产生 0.9936°，139 μs 已经是 1.0008°，所以要向下取整到 138 μs。200 μs 对应 1.44°，不合格。若轴会变速，应按这段时间内的速度上界估计，不能用平均转速承诺最坏误差。',
      code:'rpm = 600\nsample, receive, use = 10000, 10120, 10200\nage_us = use - sample\nlag = rpm / 60 * 360 * age_us / 1_000_000\nprint(age_us, round(lag, 2))',
      explain:'等号把右边的结果存进左边的变量。除以一百万把微秒换成秒。输出 200 和 0.72。试把 use 改成 12000，观察为什么 receive 不变，结果也会变。', args:'--rpm 900',
      quiz:'任务提前了 50 μs，采样和到达都不变。600 转/分时还落后多少？',
      answers:[['0.18°','这是提前 50 μs 省下的角度，还要从原来的 0.72° 中减去它。'],['0.54°','现在的年龄是 120 + 30 = 150 μs，乘以 0.0036°/μs 就得到 0.54°。'],['0.72°','传输时间没变，但排队已缩短。试用 10150 减 10000。']], correct:1,
      goal:'能画出三个时刻，并从 1° 预算反算出时限。'
    },
    {
      name:'Python 查缺行', title:'日志少了一行，能断定传感器漏采吗？',
      lead:'编码器每隔 250 μs 记一次位置。日志里有几行位置完全相同，这可能只是轴转得慢。先用时间戳找到可疑区间，再决定去哪里排查。',
      idea:'从一列数字到第一张诊断图',
      notes:[
        ['先看记录节奏，再看位置','时间戳就是给每条记录写上的时刻。0、250、500、750、1000 这五个时刻有四段间隔。把后一项减前一项，得到 250、250、250、250 μs。删去 500，第二段就从 250 跨到了 750。'],
        ['让 Python 做重复的减法','Python 是编程语言。NumPy 是处理成列数字的 Python 库，数组可以理解成保留顺序的一列数。np.diff(t) 一次算完全部相邻差。结果中第 2 项指向原表的第 2 行和第 3 行，不代表第 2 行坏了。'],
        ['为什么要画两张图','Matplotlib 是 Python 绘图库。横轴用时间，纵轴先画位置点，再按每段的结束时刻画间隔。连线可能跨过缺口，让位置看着很平滑。间隔图里突出的那一点能直接带你回到两条原始记录。']
      ],
      lab:'删掉一条记录，找出变长的间隔',action:'先删 500 μs，再换成 1000 μs。看高柱出现在缺失时刻，还是下一次留下记录的时刻。',
      work:'区分漏采、漏记和计数回绕',
      task:'下表已放好九行模拟数据。切换到「删掉 500 μs」，把间隔列与上面的柱形图对照。记录缺口两端的时间，并检查末尾从 8191 变成 0 时，时间戳是否也有缺口。',
      solution:'缺口在 250 → 750 μs。最后一段仍隔 250 μs。这里一圈有 8192 个计数，8191 → 0 是正常跨零。若要定位丢失发生在哪一层，给采样、发送和写盘三处都记上同一采样序号。发送记录有该号、文件没有，先查接收和写盘；只有末端文件时，结论应停在“记录有缺口”。',
      code:'import numpy as np\nimport matplotlib.pyplot as plt\n\nt = np.arange(0, 2001, 250)\np = np.array([8190]*4 + [8191]*4 + [0])\nkeep = t != 500\nt, p = t[keep], p[keep]\ndt = np.diff(t)\nprint(dt.tolist())\nfig, ax = plt.subplots(2, sharex=True)\nax[0].plot(t, p, "o")\nax[0].set_ylabel("count")\nax[1].bar(t[1:], dt, width=120)\nax[1].set(xlabel="time (us)", ylabel="gap (us)")\nplt.show()',
      explain:'这段绘图代码需要 NumPy 和 Matplotlib。用同一组 keep 条件删掉时间和位置，防止错行。t[1:] 跳过首个时刻，让每段差值与右端点对齐。完整表有 8 个间隔，删行后有 7 个。下方随课脚本只用 Python 自带功能，在终端画图。',args:'--drop-us 1000',
      quiz:'只删最后一行 2000 μs。剩下的相邻差会怎样？',
      answers:[['全是 250 μs','末尾没有下一个点，差分看不到尾部缺失。还需要预定结束时间或应收条数。'],['最后会有 500 μs','只有缺口两侧都保留记录，才能跨出 500 μs 的间隔。'],['最后是 0 μs','0 表示两个时间戳相同。这里是少了一条记录。']],correct:0,
      goal:'能指出缺口的两端，并说出还需要哪一份记录。'
    },
    {
      name:'读帧与校验',title:'明明能解出 1233，为什么还要丢掉它？',
      lead:'编码器把一次位置读数拆成一串 0 和 1 发来，这一组数据叫一帧。先读出候选位置，再决定能否交给控制任务。试试只改动一位会发生什么。',
      idea:'从位流读到可信的位置',
      notes:[
        ['先按字段分开读','本课的 BiSS-C 教学帧高位在前。前 12 位 0100 1101 0101 分成三组，每组四位，分别是 4、13、5。按 16 进位，4 × 256 + 13 × 16 + 5 = 1237。左起第 10 位权重为 4，翻成 0 就少 4。'],
        ['复算循环冗余校验（CRC）','发送端按固定规则把位置和两个状态位算成 6 位校验值。接收端对收到的前 14 位做同样的计算，再和末尾 6 位比较。如果漏掉状态位，即使传输没错也会算出另一个值。'],
        ['校验一致还要读状态','接下来两位 nE、nW 分别表示错误与警告，0 表示该状态生效。选择“设备报错”，帧本身传得很完整，但设备已声明位置有错。本实验拒绝更新位置。保留旧值时也要保留原时间。']
      ],
      lab:'改一位，比较收到和复算的校验值',action:'每次从有效值 1236 开始。比较位翻转和设备报错的拒绝理由。',
      work:'一帧位置和一次寄存器读取差在哪里？',
      task:'从下面的单帧位置开始，逐步运行，记下有效值在哪一步才变。再选跨帧读寄存器。应答尾段是 101 | 00000010 | 1001 | 0，收到前 11 位就能交付数值 2 吗？',
      solution:'单帧的前四步依次写命令、等待、取回、校验，第五步提交后 1236 才变 1237。读寄存器时，命令从主站分多个周期发出，从站每周期回一个控制位。前 11 位只有回显、起始和 8 位数据，还缺 4 位校验和停止位。地址 0x60 的这次回答要等完整尾段并检查通过，才可把 0x01 更新成 0x02。位置通道的 CRC6 管不到这串应答。',
      code:'bits = "01001101010111110000"\nprint(int(bits[:12], 2))\nprint(bits[12:14], bits[14:])\nreg = 0\nfor bit in bits[:14]:\n    feedback = (reg >> 5) ^ int(bit)\n    reg = ((reg << 1) & 63) ^ (3 if feedback else 0)\nprint(format(reg ^ 63, "06b"))',
      explain:'[:12] 取前 12 位，int(..., 2) 按二进制读数。本例寄存器从全零开始，旧最高位与输入不同时，左移保留 6 位后翻转末两位。读完位置为 100011，再读两个 1 依次为 000110、001111。最终逐位取反得 110000。跨帧应答的数据字节另算 CRC4，00000010 对应 1001。',args:'--flip-bit 20',
      quiz:'如果翻转的只是第 20 位，解出的位置仍是 1237。应该怎么做？',
      answers:[['照常更新','位置看起来合理，也不能定位究竟是校验位还是数据位损坏。'],['改回校验位再收','直接改收到的校验值会把损坏的数据也变成“通过”。'],['拒绝本次更新','接收校验变成 110001，复算仍是 110000。保留旧值并检查它是否过期。']],correct:2,
      goal:'能区分候选值、通过校验和最终提交，并解释还缺哪些应答位。'
    },
    {
      name:'超时与乱序',title:'这帧不能用，上一次的还能用吗？',
      lead:'控制器只允许用 500 μs 以内的位置。先给第 102 帧多加 1 μs，看它什么时候被挡住。再回头查缓存里的旧位置还剩多少时间。',
      idea:'把接收和使用拆成两次判断',
      notes:[
        ['先查这帧可不可信','校验没通过，连帧内的时间戳也不能直接拿来用。校验通过后，在本课序号不回绕的前提下，把序号和上次接收的比较。先收到了 100，再收到 99，即使时限足够宽，位置也不能退回去。'],
        ['再看使用时刻','第 102 帧在 12000 μs 采样，这里假设收到就用。到达时刻 12500 减 12000，恰好 500 μs。约定包含等号，只有超过上限才算超时。若控制任务再等 1 μs，就得在使用前重算。'],
        ['拒收不等于能继续输出旧值','最后接收的第 100 帧采样于 10000 μs。到第 101 帧损坏被拒时已是 11200 μs，旧帧已有 1200 μs。即使它当初校验通过，在 500 μs 限制下也必须标无效，不能把“刚读过缓存”当成“刚采样”。']
      ],
      lab:'试一试刚好卡在边界的三帧',action:'每次独立回放，时限固定为 500 μs。只改变第 102 帧的耗时。',
      work:'给测试表补一列“当前可用”',
      task:'先看下表的第 99 和 101 帧，当前上限是 1000 μs。写出拒收原因、上次接收序号、旧帧年龄和能否使用。把上限放宽到 3000 μs，哪些结论会变？',
      solution:'99 到达时是 11000 μs，拒收原因是乱序。100 的年龄恰好 1000 μs，尚可用。101 到达时是 11200 μs，校验失败，100 已有 1200 μs，不能用。上限放宽后两次拒收原因不变，第二次缓存从不可用变为可用。把无效状态单独传给下游，因为 0° 也可能是一个真实位置。',
      code:'limit = 500\nfor age in (499, 500, 501):\n    accept = 0 <= age <= limit\n    print(age, accept)\n\nlast_sample = 10000\nprint(11200 - last_sample <= limit)',
      explain:'for 逐个代入三种年龄。True 表示年龄满足要求，False 表示不满足。把 <= 改成 <，中间那项就会失败。这段只测时间条件，随课脚本还会检查另外两关。',args:'--max-age-us 1000',
      quiz:'上限 500 μs。收到时 499 μs，排队 2 μs 才用，应该怎样判？',
      answers:[['仍然接收并使用','到达时通过了时限，判断使用资格还要算上等待。'],['使用时标无效','499 + 2 = 501 μs。一次接收成功无法保证后续每次读取都满足时限。'],['刷新成 2 μs','采样时刻由数据来源决定，复制或入队无法让样本变新。']],correct:1,
      goal:'能讲清边界等号、拒收原因和缓存的有效期。'
    },
    {
      name:'时钟对齐',title:'数据还没发出，怎么就收到了？',
      lead:'关节板写下 10800 μs，控制器收到时却只有 10200 μs。先不要把负数改成零。换一只慢钟，你会发现正的时间差也可能误导你。',
      idea:'把两个时刻放回同一把尺子',
      notes:[
        ['问清时间戳来自哪块板','周一用同一只钟，现在发送端和接收端各自从零计时。设两只钟走得一样快，只是起点不同。偏移定义为同一瞬间的发送端读数减接收端读数。快 800 μs 就是 +800 μs。'],
        ['只平移发送端的时刻','发送端记下 10800 μs，那一瞬间接收端的钟是 10800 − 800 = 10000 μs。收到时是 10200 μs，所以实际经过 200 μs。直接相减得到的 −600 μs 混进了两个起点之差。'],
        ['没有校准依据，就留作未知','这条记录本身无法同时告诉你偏移和传输时间。需要两端都能识别的同一事件作为参考。若两只钟走速不同，偏移还会随时间变化。隔一段时间再对齐一次，看看误差是否在累积。']
      ],
      lab:'让发送端走快，或把校准信息拿掉',action:'切换时保持同一次传输。先看直接相减，再看换到接收端时基后的结果。',
      work:'当校准本身有误差',
      task:'已知偏移约为 +800 μs，可能多或少 50 μs。用两端的极值各算一次年龄。系统要求最多 220 μs，能证明这帧一定没过期吗？',
      solution:'直接差是 −600 μs，再加上偏移 750～850 μs，年龄落在 150～250 μs。区间跨过 220 μs，不能证明满足时限，也不能认定一定超时。应标为不确定，并设法缩小同步误差。若其余条件不变，把偏差压到 ±20 μs，上界刚好满足要求。',
      code:'def age(sent, arrived, offset):\n    if offset is None:\n        return None\n    return arrived - (sent - offset)\n\nprint(age(10800, 10200, 800))\nprint(age(10800, 10200, None))',
      explain:'def 定义可重复调用的计算。None 在这里表示没有校准信息，和已经确认偏移为零不同。第一次打印 200，第二次保留未知状态。',args:'--offset-us -800',
      quiz:'发送端慢 800 μs，发出时记 9200，收到时记 10200。真实耗时是多少？',
      answers:[['200 μs','偏移为 −800，先把 9200 换成 10000，再从 10200 中减去它。'],['1000 μs','这是未校准的正数。慢钟把传输看长了 800 μs。'],['1800 μs','偏移的符号弄反了。慢钟的发送读数要加 800 才是接收端时刻。']],correct:0,
      goal:'能说清偏移方向，分清零偏移、已知偏移和未知偏移。'
    },
    {
      name:'交付报告',title:'只看校验会误收哪两帧？',
      lead:'周末把五天的判断写进一份能重复执行的报告。先切换两种接收策略，再用下面的五行报告检验。这组数据是模拟日志，不需要接开发板。',
      idea:'把结论变成可以复验的证据',
      notes:[
        ['先写期望，再跑程序','按到达顺序抄下 100、99、101、102、103。上限 1000 μs，第 102 帧耗时 2000 μs。给每行写下“收不收”和“还能用哪一帧”。这两列分别验证接收逻辑和缓存逻辑。'],
        ['固定输入，只换一条规则','这次两端共用时钟，收到就用，序号不回绕。先只检查校验，再加上序号和年龄。99 的内容完整却比上次旧，102 序号够新却来得太晚。第 101 帧两种策略都拒收，不能借机把旧值的时刻改成现在。'],
        ['看懂报告里的空白','在完整判定下，100 收到时有效。99 到达时 100 刚好 1000 μs。101 和 102 到达时，最后接收的仍是 100，但已经过期，所以“未超龄位置”两处应留空。直到 103 才恢复。表里的 0° 和空白不能混用。']
      ],
      lab:'同样五帧，换一条接收规则',action:'先找出绿色的接收项，切换到完整判定。观察 99 和 102 的变化。',
      work:'交付两份可对照的 CSV 和一个反例',
      task:'下表固定 600 转/分和 1000 μs 时限，先点「同条件重跑」，程序会逐列核对两份报告。再把第 102 帧的耗时从 2000 改成 1000 μs，找到变化的那行。需要保留结果时，可分别保存三个状态的表格。',
      solution:'同条件重跑，五行数据应相同。第三次第 102 帧从超时变为接收，位置滞后由 7.20° 变成 3.60°，旧缓存换成第 102 帧。其他四行相同。若两份相同条件的报告不一致，先比对参数、到达顺序和上轮缓存是否清空，再去查判定逻辑。仍要单独检查 3.60° 是否满足精度预算。',
      code:'from pathlib import Path\nimport csv\n\ndef read(name):\n    with Path(name).open(encoding="utf-8-sig", newline="") as f:\n        return list(csv.reader(f))\n\na = read("week-one-report.csv")\nb = read("week-one-report-2.csv")\nassert len(a) == 6 and a == b\nprint("五行记录和表头一致")',
      explain:'上面的重跑已在浏览器里完成。若要用 Python 复现，先保存原始与重跑两份报告，将这段另存为 compare.py，放在报告旁边。按你的实际文件名改 a、b 两行。assert 会在结论不成立时停止并报错。相同只能证明可复现，是否正确还要回到运行前手写的期望。',args:'--delay-us 1000',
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
      [['排队等待','80 μs','1880 μs'],['轴转速','600 转/分','1200 转/分']],
      [['模拟日志','九条完整','删 500 μs','删 1000 μs','删末行']],
      [['位置帧','正常','翻第 10 位','设备报错']],
      [['第 102 帧耗时','499 μs','500 μs','501 μs']],
      [['发送端时钟','快 800 μs','慢 800 μs','偏移未知']],
      [['判定策略','只查 CRC','校验、序号、年龄']]
    ][j];
    const state=sets.map(()=>0);
    function draw(){
      const [mode,fast]=state;
      let html='';
      if(j===0){
        const wait=mode?1880:80,age=120+wait,rpm=fast?1200:600,lag=rpm*6*age/1e6;
        html='<div class="w1-stamps">'+point('采样','10000')+point('到达','10120')+point('使用',10000+age)+'</div>'+
          '<div class="w1-bands" aria-hidden="true"><i></i><i style="width:'+wait/20+'%"></i></div>'+
          '<div class="w1-legend"><span>传输 120 μs</span><span>等待 '+wait+' μs</span><span>共 '+age+' μs</span></div>'+
          result('落后 '+lag.toFixed(2)+'°','使用时轴已转到 '+(36+lag).toFixed(2)+'°。'+(mode?'传输仍只花 120 μs，主要时间用在等控制任务。':'从采样算起，传输和等待都要计入。'));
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
        let bits=model.makeFrame(1237,mode===2?0:1);
        if(mode===1)bits=bits.slice(0,9)+'0'+bits.slice(10);
        const frame=model.parseFrame(bits);
        html='<div class="w1-stamps w1-bits">'+point('位置 · 12 位',bits.slice(0,9)+'<em>'+bits[9]+'</em>'+bits.slice(10,12))+point('状态',bits.slice(12,14))+point('校验',bits.slice(14))+'</div>'+
          result(frame.ok?'提交 '+frame.position:'保留 1236','候选位置 '+frame.position+'，复算 '+frame.check+'。'+(frame.ok?'校验一致，设备没有报错。':frame.reason==='CRC6'?'与收到的校验不符，丢弃本帧。':'校验一致，但错误位 nE 为 0。'));
      }else if(j===3){
        const age=499+mode,frame=window.RiverFreshness.replay(600,500,age)[3];
        html='<div class="w1-stamps">'+point('采样','12000')+point('截止','12500')+point('使用',12000+age)+'</div>'+
          result(frame.reason,'年龄 '+age+' μs，'+['还剩 1 μs 余量。','恰好踩线，允许等于上限。','超过 1 μs。上一次的第 100 帧已经有 '+frame.age+' μs，也不能用。'][mode]);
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
    // 综合回放在课表之后挂载，等它暴露同一套纯计算函数再初始化周四与周末。
    if(j===3||j===5)document.addEventListener('DOMContentLoaded',draw,{once:true});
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
      exportFile.download=weekend?['week-one-report.csv','week-one-report-2.csv','week-one-report-3.csv'][k]:'frame-limit-'+limit+'.csv';
      exportFile.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+[model.columns,...data.map(r=>r.fields)].map(row=>row.join(',')).join('\r\n')+'\r\n');
    }
    options(controls,weekend?['原始 2000 μs','同条件重跑','改为 1000 μs']:['时限 1000 μs','时限 3000 μs'],draw);
  }

  /** 在原每日任务中插入配套课堂。讲解可直接阅读，代码和核对过程按需展开。
   * 展开和作答都不写本地存储，只有原任务的完成框会触发 course.js 的保存。 */
  function teach(j,action){
    const d=lessons[j],n=j+1;
    const parts=j===5?[20,30,70,30]:[10,15,25,10];
    const step=(i,name)=>'<h5><span>0'+i+'</span>'+name+'<small>'+parts[i-1]+' 分钟</small></h5>';
    action.innerHTML='<p class="w1-lead">'+d.lead+'</p>'+
      '<div class="w1-lab">'+step(1,d.lab)+'<p>'+d.action+'</p><div class="w1-controls"></div><div class="w1-plot" role="status" aria-atomic="true"></div><small>合成教学数据 · '+['时间单位为微秒（μs）','同一份九行测速表','BiSS-C 单从站教学位流','时限 500 μs，允许相等','假定两只钟走速相同','上限 1000 μs，102 帧耗时 2000 μs'][j]+'</small></div>'+
      '<div class="w1-read">'+step(2,d.idea)+d.notes.map(([title,note])=>'<p><b>'+title+'</b>'+note+'</p>').join('')+'</div>'+
      '<div class="w1-work">'+step(3,d.work)+'<p>'+d.task+'</p></div>';
    experiment(action,j);
    const here=element('div','w1-local');
    if(j===1)chart(here);
    if(j===2)window.RiverCourseBits?.mount(here);
    if(j===3||j===5)document.addEventListener('DOMContentLoaded',()=>replayHere(here,j===5),{once:true});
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
      if(e.target.open)document.dispatchEvent(new Event('river-request-python-kit'));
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
