/* 本机兴趣只影响排序。题库里的每个问题都有真实的章节、练习或案例地址。 */
(() => {
  'use strict';
  const settings=document.querySelector('.interests');
  if(!settings)return;
  const tags={
    software:['软件原理与工程',/内存(管理|保护|复用)|指针|调用栈|递归|哈希|堆|编译器|字节码|寄存器分配|操作系统|调度|软件原理|DMA|双缓冲|内核|静态规划|并发|时钟漂移|形式化|虚拟机|RCU|SRAM|TinyML|Tock|MPU|MCU\s*软件/i],
    kitchen:['烹饪',/厨房|做菜|下厨|鸡翅|排骨|口水鸡|羊肉|鸡蛋|番茄|青椒|土豆|拌面|冰箱|炒菜|烹饪|火候|菜谱|收汁/],
    photo:['摄影',/摄影|拍照|照片|取景|曝光|镜头|构图|快门|感光度|白平衡|光圈|景深/],
    python:['Python 工具',/python|numpy|scipy|pandas|pyserial|pytest|pyside|matplotlib|cantools|时间戳|相邻差|采样间隔|自动化测试/i],
    biss:['BiSS-C',/bi[ -]?ss[ -]?c|crc[46]?|控制通信|协议桥/i],
    mns:['多码道解算',/M[\/、 ]?N[\/、 ]?S|三码道|多码道|游标|vernier/i],
    magnet:['多像素测磁',/磁传感|杂散磁|测磁|磁场|多像素|melexis|mlx90|magnetic/i],
    encoder:['编码器',/编码器|磁栅|光栅|码盘|测速|游标|M[\/、 ]?N[\/、 ]?S|vernier|encoder|biss|canopen|转速|正交/i],
    signal:['滤波与波形',/数字信号|滤波|抖动|波形|频谱|噪声|谐波|低通|高通|FFT|FIR|IIR|dsp|spectrum|filter/i],
    analog:['模拟电路',/运放|电路|电容|分压|阻抗|RC\b|opamp|divider|impedance|bode/i],
    sample:['采样与校准',/采样|标定|误差|校准|混叠|ADC|采集|calibration|sampling/i],
    agent:['智能体方法',/智能体|工作流|助手|agent|codex|claude|提示词|交接|验收|gpt/i],
    mcu:['嵌入式调试',/串口|调试|嵌入式|单片机|固件|日志|帧|中断|MCU|STM32|keil|firmware|uart/i]
  };
  const roots={signal:'/signal-learning-lab/',sensor:'/sensor-engineering-lab/',ai:'/ai-fieldnotes/',hardware:'/hardware-learning-lab/',plan:'/signal-learning-lab/start/',mcu:'/mcu-software-lab/',kitchen:'/culinary-learning-lab/',photo:'/photography-learning-lab/'};
  // 各题固定使用既有章节地址作为学习记录的标识。标题描述遇到的困境，
  // 第四项给出在该页可以复核的动作和判断，供每日任务和候选问题共用。
  const bank={
    mcu:[
      ...(window.RiverMethodPath?.groups||[]).filter(g=>g.week).map(g=>['#way-'+g.key,g.title,'software',g.task]),
      ['#dma','DMA 没停，为什么时间戳却配上了下一帧？','software sample','推迟处理双缓冲的通知，对比只排队指针和提前快照，找出复制也来不及的时刻。'],
      ['#arena','采样、计算和发报文，7 KiB 内存够吗？','software','把采样区 A 的最后读取从第 3 步推迟到第 4 步，看报文区何时失去复用空间。'],
      ['#reclaim','采样中断还在读，旧校准系数能覆盖吗？','software','把旧块的复用时刻从第 3 步移到第 5 步，找出读者不再混读两版系数的条件。'],
      ['#clock','两个核的日志越差越远，怎么对齐？','software','把频偏从 0 改成 −10 ppm，比较起点和十秒后的误差，分清初始偏移与漂移。'],
      ['#isolate','算法只读样本，为什么也会越界？','software','从偏移 240 先读 16 字节，再多读 1 字节，检查哪一次跨出了授权区。'],
      ['#replay','回放相同的采样值，为什么报警消失了？','software','保持输入不变，把平滑器初值从 0 改成 8，找出首次触发报警的帧。'],
      ['#check','旧请求超时后，迟到的回复会被误认吗？','software','在请求 2 发出后送回确认 1，比较只看确认和核对序号两种规则。'],
      ['#logical','采样数据与量程同时更新，该用哪组参数？','software','把增益调到 2，对照两种回调顺序。比较即时计算和按逻辑时间统一提交，哪种结果始终是 12？'],
      ['#budget','采样任务等着运行，插件能按时交还 CPU 吗？','software','把指令预算从 4 步增到 5 步，对照临时值与发布值，判断运算何时真正完成。']
    ],
    kitchen:[
      ['#fridge','下班只有二十分钟，冰箱里的菜能做什么？','kitchen','选手边的食材和人数，先看哪些能直接做，再把缺的用量放进补购清单。'],
      ['#tomato','番茄炒蛋汤汁太稀，先炒蛋还是先收汁？','kitchen','对照步骤图，先盛出蛋块，再把番茄炒出浓汁，最后让蛋块裹上汁。'],
      ['#potato','土豆丝老是粘在一起，怎样炒得清脆？','kitchen','切匀、漂洗、沥水，再分两次放入土豆和青椒，对照起锅时的口感。'],
      ['#noodles','一个人拌面，怎样把葱炸香又不发苦？','kitchen','把葱白与葱绿分开，观察小火下的颜色，再把葱油和调味汁拌进面里。'],
      ['#wings','可乐鸡翅怎样收汁才不发苦？','kitchen','鸡翅熟透后用铲背划过锅底，观察划痕是否约一秒合拢，练习在糖汁烧焦前离火。'],
      ['#ribs','排骨要炖软，土豆怎么才能不散？','kitchen','下土豆前先用筷子试骨边的肉，按软硬决定下锅时机，看看成菜还能否留住棱角。'],
      ['#chicken','口水鸡想保留嫩度，怎么判断鸡腿熟透了？','kitchen','按菜谱测鸡腿最厚处的中心温度，核对达温后保持的时间，再决定何时出锅。'],
      ['#lamb','葱爆羊肉一下锅就出水，怎么炒才香？','kitchen','把人数调到四人，按每锅能铺开的肉量算批次。分批摊开炒，留意锅底是否积水。']
    ],
    photo:[
      ['#compose','照片里有花也有蜂，怎样让人第一眼看见主体？','photo','选蜜蜂样片，先自己裁一版，再叠加视线和构图线，对照两种取舍。'],
      ['#exposure','拍雪峰时光圈收一档，怎么保住亮度？','photo','从 f/4 收到 f/5.6，再把快门从 1/250 秒放慢到 1/125 秒，看高光能否回到原位。'],
      ['#lens','站在湖边换长焦，远山和岸线会更近吗？','photo','机位不动，从 24 mm 拉到 70 mm，看画面边缘少了什么，再判断透视有没有变。'],
      ['#frame','拍山顶的云，给天空留多少位置？','photo','把山脊放到下三分线，换一次宽幅和方形，关掉辅助线看视线先落在哪里。'],
      ['#light','逆光拍树的剪影，该对哪里测光？','photo','先点测前景树林，再点测亮云，比较树的轮廓和天空的层次能否同时留下。'],
      ['#focus','拍近处的蜜蜂，光圈收小为何背景还虚？','photo','固定 200 mm，比较 f/4 与 f/11 的清晰范围，再把对焦距离从 3 米移到 8 米。'],
      ['#color','湖面晨光偏暖，白平衡要全调回来吗？','photo','找一块灰色参照，调节冷暖再拖动分界线，比较色彩还原和清晨氛围。']
    ],
    plan:[
      ['#py-signal','振动记录里的 600 Hz 干扰，怎么压下去又保住 80 Hz？','python signal sample','用 Python 查采样、画频谱，对照 5、9、21 点滑动平均的保真度和延迟。'],
      ['#py-numpy','采样日志缺一行，怎样用 NumPy 找到它？','python sample','删掉 500 微秒那条记录，用数值计算库算相邻时间差，找出翻倍的间隔。'],
      ['#py-matplotlib','电压曲线画成平线，就能排除尖峰吗？','python sample','在 Matplotlib 绘图示例中删掉波峰，看看平线上哪些位置有真实采样点。'],
      ['#py-pandas','日志断过一次，怎么找到恢复后的首条记录？','python mcu','用 pandas 表格库筛选超过 250 微秒的间隔，再回看上一条记录，确定缺口范围。'],
      ['#py-scipy','读数突然变大，SciPy 滤波要等多久才跟上？','python signal','输入从 0 跳到 9，切换两点和三点平均，数一数输出到达 9 各要等几拍。'],
      ['#py-pyserial','串口已经收到位置数字，为什么还要等？','python mcu','在 pySerial 串口回环示例里去掉换行符，对比字节数，判断超时返回能否当作完整行。'],
      ['#py-python-can','手边没有 CAN 设备，怎样先验证报文收发？','python mcu','用 python-can 建两个虚拟接口，交换 02 和 01，检查帧标识符和数据各有什么变化。'],
      ['#py-cantools','编码器报文交换两个字节，位置差多少？','python encoder','按数据库的小端约定手算 02 01，再用 cantools 解码 01 02，核对哪个字节权重更大。'],
      ['#py-pytest','日志漏一行，自动化测试能指出哪一段吗？','python mcu','在 pytest 示例里切到「制造失败」，核对报错的两个时间戳是否正好跨过缺口。'],
      ['#py-pyside6','上位机点一下按钮，位置读数怎么就变了？','python mcu','切换 PySide6 窗口的点击前后状态，沿按钮的点击信号找到改写文字的函数。']
    ],
    signal:[
      ['math-path.html#fourier','换了转速，怎样找出始终跟着轴转的峰？','encoder signal','把峰值频率除以每秒转数。若两次得到相同阶次，再沿着机械角检查。'],
      ['#encoder-speed','轴一直正转，编码器为什么报出负转速？','encoder mcu','在 600 和 1800 转/分各读一次相位码，对照逐帧解绕，找出短弧判断失效的条件。'],
      ['#wave-lab','三个波叠在一起，怎样让某一刻的读数归零？','signal','选「让波抵消」，停在 125 毫秒，调节 2 Hz 分量，用同一时刻的三个值验算。'],
      ['#lesson-2','电机一直开着，秤要平均几次才更稳？','signal sample','保持砝码不动，比较不平均、平均 5 次和 9 次的读数，找出起伏最小的一组。'],
      ['knowledge.html?topic=spectrum','两根频谱峰挤在一起，加密频率刻度就够吗？','signal sample','固定采样率，把记录点数翻倍，再比较只补零的做法，分清频点间距和实际分辨能力。'],
      ['knowledge.html?topic=iir-fir','滤波分两段跑，第二段开头要保留什么？','signal mcu','在 FIR 和 IIR 的差分式里圈出历史输入和输出，列出下一段接着算要保存的量。'],
      ['hardware-filters.html','高频干扰折进了低频，采样后还滤得掉吗？','sample analog','沿采样链找到模拟滤波和数字滤波各自的位置，判断哪一级还来得及防止混叠。'],
      ['#lesson-1','砝码没动，秤上的数字为什么一直跳？','sample signal','关掉旁边的电机，对照同一时刻的读数，分辨哪部分是重量，哪部分来自振动。']
    ],
    sensor:[
      ['encoder/#ripple','轴转得很稳，为什么每圈速度都有起伏？','encoder signal','分别注入偏心和通道幅差，数一圈里有几个峰，再核对校正后的残差。'],
      ['encoder/#mns','三码道编码器读错位置，是错一格还是一段？','encoder mns mcu','给 N、S 码道分别加 6.5° 偏差，看错了几个主道周期，定位出错的取整步骤。'],
      ['encoder/#vernier','码盘上两处主道读数相同，怎样分辨位置？','encoder mns','把轴拨到 11.25° 和 33.75°，比较 16 周期主道与 15 周期游标道的相位差。'],
      ['encoder/#optical','光栅亮度相同，读头怎么分辨正转和反转？','encoder signal','画出错开四分之一周期的两路波形，反向读图，检查 A、B 边沿谁先到。'],
      ['encoder/#magnetic','磁铁转一圈，两轴读数为何画不出圆？','encoder analog','以两轴磁场分量作图，比较圆心平移和单轴拉伸，区分偏置与增益误差。'],
      ['encoder/#inductive','电感式编码器的线圈里，位置藏在哪里？','encoder analog','从靶片追到两路解调信号，算一算四个重复扇区的线圈转多少度会给出同一读数。'],
      ['encoder/#phase','正余弦有偏置，角度误差会一直相同吗？','encoder sample','从「Y 幅值降低」切到「再加偏置」，转动输入角，观察误差随位置怎样变化。'],
      ['encoder/#validation','编码器慢转时突跳 0.35°，是选错周期吗？','encoder sample mcu','先算 1024 个周期里一格占多少度，再对照原始相位和帧序号，区分错格与丢帧。'],
      ['#lesson/adc','ADC 切换通道后，为什么第一笔读数不准？','sample analog','先把源阻抗从 47 kΩ 降到 1 kΩ，再单独延长采样时间，比较两种方法的剩余误差。'],
      ['#lesson/calibration','零点和满量程都标准了，中间读数还会偏吗？','sample','把弯曲误差调到 2 kPa，用没参与标定的 50% 量程点检查直线拟合的局限。'],
      ['encoder/#faults','编码器偶发跳数，先查脉冲还是报文？','encoder signal mcu','先认清接口，给 A/B 计数和位置报文各列一条应保留的证据，再选对应的故障案例。']
    ],
    ai:[
      ['#workbench','让智能体查固件，怎样避免它只给一句结论？','agent','选一个真实任务，复制核对模板，找出原文中需要你亲手复核的证据。'],
      ['#post/agent-evidence-loop','让智能体批量改名，怎么知道它遵守了约定？','agent','故意改坏样例表头，看看独立检查能否指出第二列，给换工具后的验收留一道测试。'],
      ['#post/mcu-log-replay-bench','串口日志少了三行，就能断定漏采三次吗？','mcu agent encoder','给同一份日志配上两组板内计数，让智能体区分无效采样和日志丢弃，再列出缺失的证据。'],
      ['#post/agent-final-hex-vector-check','合并固件后，实际烧录的中断入口还对吗？','mcu agent','让智能体从最终 HEX 还原向量，按绝对地址对照同次构建的预期值，分别报告缺失和错值。'],
      ['#post/mcu-agent-timing-alternatives','采样处理超时，改成事件通知就能赶上吗？','mcu sample','给两种方案同样的就绪时刻、阻塞时间和截止期限，让智能体标出第一帧超期的位置。'],
      ['#post/granite-docling-v2-table-column-link','AI 读对了寄存器数值，会不会配错单位？','agent analog','把提取的一个限值放回原表，逐项对照列标题、单位和测试条件，找出串列风险。'],
      ['#post/mcu-agent-clean-folder-build-inputs','Keil 交付包编译成功，还会依赖旧目录吗？','mcu agent','换到空目录重建，让智能体核对依赖清单里的头文件路径，找出未打包的配置。']
    ],
    hardware:[
      ['#chain/ripple','波形上多出 20 Hz，是轴在抖还是采样出了问题？','analog sample','保持 2 kHz 干扰不变，把采样率从 1980 改为 1940 Hz，看低频峰是否移到 60 Hz。'],
      ['#rc','RC 低通压住了干扰，信号边沿会慢多少？','analog encoder signal','固定电阻，把电容翻倍，拖动游标比较两次充到终值约 63% 所需的时间。'],
      ['#sampling','采样后冒出 1 kHz 峰，输入真有这个频率吗？','sample signal mcu','按每秒 8000 点取样，对照 7 kHz 与反相 1 kHz 的采样点，找出混叠的证据。'],
      ['#opamp','放大传感器信号时，运放的波峰为何变平？','analog encoder','先提高增益，再减小负载电阻，比较失真发生的条件，分清摆幅和驱动电流的限制。'],
      ['#divider','接上负载后，分压点为何从 1.65 V 掉下来？','analog sample','在等值的 10 kΩ 分压器下臂再并一只 10 kΩ 电阻，算出新电压并核对支路电流。'],
      ['#impedance','同一串电阻和电容，换个测点就成了高通？','signal analog','在电阻和电容两端切换输出，升高输入频率，判断哪一路保留了高频分量。'],
      ['#problem','开关合上，电容会立刻充到 3.3 V 吗？','analog','画出刚合闸和充电结束时的电压，用 10 kΩ 电阻算出起始电流，再对照曲线。'],
      ['#board','学习板上这么多电容，怎样看出各自的用途？','analog mcu','在原理图选一个位号，沿两端连线找到供电或信号节点，再预测改变容量的影响。']
    ]
  };
  const rows=Object.entries(bank).flatMap(([site,items])=>items.map(([path,title,topics,step],i)=>{
    const labels=topics.split(' ');
    return {site,id:site+':'+path,url:roots[site]+path,title,step,labels,i,keywords:labels.map(k=>tags[k][0]).join(' ')};
  }));
  document.dispatchEvent(new CustomEvent('river-questions',{detail:rows}));
  const key='river.interests.v1';
  function read(name){
    try{return JSON.parse(localStorage.getItem(name))}catch{return null}
  }
  function validEntries(list,accept){return Array.isArray(list)?list.filter(accept):[]}
  const saved=read(key);
  let chosen=new Set(validEntries(saved?.topics,k=>Object.hasOwn(tags,k)));
  let recent=validEntries(saved?.views,id=>rows.some(r=>r.id===id)).slice(0,12);
  const message=settings.querySelector('.result');
  function persist(){
    try{localStorage.setItem(key,JSON.stringify({topics:[...chosen],views:recent}))}
    catch{message.textContent='浏览器限制了本地保存，本页仍可调整兴趣。'}
  }
  function extract(text){return Object.keys(tags).filter(k=>tags[k][1].test(text))}
  // 学习进度仅读取已有记录中的公开章节名和完成标记，不读取笔记、搜索词或会话地址。
  function interests(){
    const score={};
    const add=(k,n)=>{score[k]=(score[k]||0)+n};
    const sensor=read('river.sensor.reading.v1');
    const algorithm=read('river.learning.progress.v1');
    const seen=read('river.hardware.reading.v1');
    const favorites=read('ai-fieldnotes-bookmarks-v1');
    const text=[sensor?.route,algorithm?.preferredTopic,seen?.chapter,
      ...Object.keys(algorithm?.completed||{}).slice(-5),
      sensor?.chapter,...validEntries(favorites,x=>typeof x==='string').slice(-4)];
    for(const k of extract(text.join(' ')))add(k,1);
    if(read('river.mcu-plan.completed.v1')?.length)add('mcu',1);
    recent.slice(0,4).forEach((id,n)=>rows.find(r=>r.id===id)?.labels.forEach(k=>add(k,1.5-n*.3)));
    chosen.forEach(k=>add(k,12));
    return {score,sensor,seen};
  }
  // 按北京时间轮换。刚打开过的条目排到后面。
  function day(){return Math.floor((Date.now()+28800000)/86400000)}
  // 今日规划单独展示问题，最近更新只保留按时间排列的文章。
  function mark(id){
    recent=[id,...recent.filter(v=>v!==id)].slice(0,12);
    persist();
  }
  const choices=settings.querySelector('.interest-choices');
  function refresh(){
    for(const el of choices.children)el.setAttribute('aria-pressed',String(chosen.has(el.value)));

    // 只转交匹配后的兴趣标签和已读路径，不把问题、收藏或笔记交给任何远端服务。
    const {score,sensor,seen}=interests();
    const visited=recent.slice(0,4).map(id=>rows.find(r=>r.id===id)?.url);
    if(sensor?.route==='encoder')visited.push(roots.sensor+'encoder/#'+sensor.chapter);
    if(seen?.chapter)visited.push(roots.hardware+'#'+seen.chapter);
    window.RiverToday?.recommend({rows,score,recent,extract,mark,chosen});
    document.dispatchEvent(new CustomEvent('river-learning-signals',{detail:{score,pinned:[...chosen],seen:visited}}));
  }
  for(const [id,[label]] of Object.entries(tags)){
    const button=document.createElement('button');
    button.value=id;button.type='button';button.textContent=label;
    button.onclick=()=>{
      if(chosen.has(id))chosen.delete(id);else chosen.add(id);
      message.textContent='已更新本周选题和今日推荐。';persist();refresh();
    };
    choices.append(button);
  }
  const field=settings.querySelector('textarea');
  settings.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const found=extract(field.value);
    field.value='';
    if(found.length)chosen=new Set(found);
    message.textContent=found.length?'已优先推荐'+found.map(k=>tags[k][0]).join('、')+'。':'没有匹配到主题，可直接点选上方兴趣。';
    persist();refresh();
  };
  settings.querySelector('.forget').onclick=()=>{
    field.value='';chosen.clear();recent=[];
    message.textContent='已清空手选主题和问题历史。';
    try{localStorage.removeItem(key)}catch{}
    refresh();
  };
  function wipe(){field.value=''}
  addEventListener('pagehide',wipe);
  settings.addEventListener('toggle',()=>{if(!settings.open)wipe()});
  let last=day();
  function renew(){last=day();refresh()}
  document.addEventListener("river-study-change",renew);
  addEventListener('pageshow',e=>{if(e.persisted)renew()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&day()!==last)renew()});
  document.querySelectorAll('.weeks').forEach(list=>list.addEventListener('change',e=>{
    if(e.target.matches('input[type=checkbox]'))queueMicrotask(renew);
  }));
  refresh();
})();
