/* 与网站、离线读本共用同一套参数和算例。 */
(()=>{
  'use strict';
  const items=[...[
{
  id:'clock',
  title:'内部 RC 与外部晶体的计时误差',
  intro:'同样设成 8 MHz，快 0.8% 的时钟每分钟多走 480 ms。沿着时钟源、分频器和计数器追踪这段误差。',
  tags:'时钟源 晶振 内部晶振 外部晶振 晶体振荡器 频偏 ppm MCU 定时器 采样率 HSI HSE PLL 校准',
  sections:[
    ['一分钟后的两块秒表',
     '两块板都用定时器做秒表，程序写着每数够 8000 个时钟周期就加 1 ms。按标称 8 MHz 计算，一秒恰好有 800 万个周期，除以 8000，秒表正好加 1000 次。',
     '用独立计时器量出整整 60 秒。假设两块板从同一时刻开始计数，第一块板显示 60.480 秒，第二块显示 60.001 秒。把时间拉长，差距还会继续增大。',
     '图中纵轴画的是板上时间减去参考时间。频偏表示频率比标称值快或慢了多少，1 ppm 表示百万分之一。试着把内部 RC 的频偏从正数调到负数。这里假设频偏恒定，画出连续时间误差。实际毫秒计数器只显示走完的整毫秒。'],
    ['片内 RC 与外接晶体的起振原理',
     '片内 RC 振荡器利用电阻和电容形成充放电过程，电压到达阈值就切换状态，反复产生节拍。温度、供电和元件差异都可能改变充放电时间。部分芯片支持微调，可以用更准的参考给它校准。',
     '外接无源石英晶体时，芯片内的放大电路维持振荡，晶体的机械谐振决定主要频率。晶体也有初始偏差，还受负载电容、温度和老化影响。外部有源振荡器则自带振荡电路，给芯片输入时钟信号。选器件时要分清这两种接法。'],
    ['把频率偏差换成毫秒',
     '相对频偏等于实际频率与标称频率的差，再除以标称频率。这里选两组假设值，方便算清数量级。具体器件要查工作温度和供电范围内的保证值。',
     '=0.8% = 0.008 = 8000 ppm',
     '=8 MHz × 1.008 = 8.064 MHz',
     '第一块板每秒收到 8064000 个周期，除以 8000 就有 1008 次更新。每秒多走 8 ms，60 秒累计多走 480 ms。第二块板假设快 20 ppm，先把一分钟换成 60000 ms，再乘偏差比例。',
     '=60000 ms × 20 ÷ 1000000 = 1.2 ms',
     '若两块板都把时钟用锁相环倍频 15 倍，标称主频就成了 120 MHz。第一块板实际是 8.064 × 15 = 120.96 MHz。多出的 0.96 MHz 除以 120 MHz 仍是 0.8%。'],
    ['采样周期也会跟着变',
     '即使没有串口、无线或 USB，时钟误差也会进入采样和测速。假设定时器直接使用 8 MHz 时钟，每 800 个周期取一点，设计值是 100 µs。时钟偏快时，凑齐 800 个周期所需的真实时间反而缩短。',
     '=800 ÷ 8064000 秒 ≈ 99.206 µs',
     '若允许每秒误差最多 1 ms，可分配的总相对误差就是 1 ÷ 1000 = 0.1%，即 1000 ppm。把时钟源、分频取整和测量误差都列进去，再决定是否需要外部晶体或在线校准。'],
    ['用独立基准测出真频率',
     '先查时钟树，确认定时器输入频率和实际分频比。让定时器硬件每数满 8000 个输入周期就输出一个完整脉冲周期，再用有独立时基的频率计测量。标称应为 1000 Hz，若读到 1008 Hz，便可反推输入是 1008 × 8000 = 8064000 Hz。',
     '再做一次冷热对照，分别记录上电时和温度稳定后的读数。用同一时钟源驱动的另一个定时器测量时，两个计数器可能一起偏快，彼此的比值仍然正确。这样的自测会漏掉共同的频率偏差。']
  ],
  labAfter:0,
  controls:[['内部 RC 频偏','ppm',-10000,10000,100,8000],['外部晶体频偏','ppm',-100,100,1,20]],
  calc(values){
    const [a,b]=values.map(Number);
    const signed=n=>(n>0?'+':n<0?'−':'')+Number(Math.abs(n).toFixed(2));
    const err=ppm=>ppm*60/1000;
    const y=ppm=>(110-err(ppm)*0.1).toFixed(2);
    const note=(name,p)=>name+(name.endsWith('RC')?' ':'')+(p===0?'与基准同步':(p>0?'快 ':'慢 ')+Number(Math.abs(err(p)).toFixed(2))+' ms');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 207" role="img" aria-label="相对独立参考计时器，60 秒后${note('内部 RC',a)}，${note('外部晶体',b)}" font-size="12" fill="currentColor">
      <g stroke="var(--field-grid)" fill="none">
        <path d="M47 50H304 M47 170H304 M47 50V170 M111 50V170 M175 50V170 M239 50V170 M303 50V170"/>
      </g>
      <path d="M47 110H304" stroke="currentColor" opacity=".58" stroke-dasharray="2 3"/>
      <g text-anchor="end"><text x="40" y="54">+600</text><text x="40" y="114">0</text><text x="40" y="174">−600</text></g>
      <g text-anchor="middle"><text x="47" y="191">0</text><text x="111" y="191">15</text><text x="175" y="191">30</text><text x="239" y="191">45</text><text x="298" y="191">60 s</text></g>
      <g fill="var(--field-accent)"><circle cx="11" cy="17" r="4"/><text x="21" y="21">内部 RC　${signed(err(a))} ms</text><path d="M47 110L303 ${y(a)}" stroke="var(--field-accent)" fill="none" stroke-width="2.6"/><circle cx="303" cy="${y(a)}" r="4.5"/></g>
      <g fill="var(--field-blue)"><rect x="166" y="13" width="8" height="8"/><text x="181" y="21">晶体　${signed(err(b))} ms</text><path d="M47 110L303 ${y(b)}" stroke="var(--field-blue)" fill="none" stroke-width="2.5" stroke-dasharray="6 3"/><rect x="300" y="${Number(y(b))-3}" width="6" height="6"/></g>
    </svg>`;
    return {svg,caption:`参考时间走过 60 秒，${note('内部 RC',a)}，${note('外部晶体',b)}。两块板的累计读数相差 ${Number(Math.abs(err(a)-err(b)).toFixed(2))} ms，图上贴近零线的微小偏差请看上方读数。`};
  }
},
{
  id:'bandwidth',
  title:'信号带宽与低通电路的响应速度',
  intro:'1 kHz 截止的一阶低通，输入 1 kHz 正弦时只剩 70.7% 的幅值。用同一组参数把幅值损失算到上升时间。',
  tags:'信号带宽 通带 截止频率 低通滤波器 RC 时间常数 幅频响应 相位延迟 上升时间 −3 dB 采样率',
  sections:[
    ['同样的输入幅值，两种输出',
     '把信号发生器接到一阶低通电路。先送入峰值 1 V、频率 100 Hz 的正弦波，输出峰值约 0.995 V。保持输入峰值不变，频率升到 1 kHz，输出只剩 0.707 V，波峰还向右移了一段。',
     '图中始终显示两个完整周期。先保持电路截止频率为 1000 Hz，改变输入频率，再把两个频率一起放大一倍。观察输出的峰值和时间刻度，区分相同的波形比例与不同的实际用时。'],
    ['信号占用的范围与电路能通过的范围',
     '把一段波形分解成不同频率的正弦分量，就能在频谱上看出它占了多宽的频段。带宽通常取上边界减下边界。边界怎样选，取决于要保留哪些成分、允许忽略多少能量。',
     '例如，要保留从直流到 200 Hz 的变化，所需的基带宽度是 200 Hz。另一段信号集中在 900 至 1100 Hz，宽度也是 200 Hz，却需要电路能传过 1100 Hz。理想单频正弦只有一条正频率谱线，1 kHz 指它的位置。',
     '电路带宽描述的是电路传递不同频率的能力。这里用低通电路从直流到幅值降至低频值 1/√2 的范围。用分贝表示，20 × log₁₀(1/√2) 约为 −3.01 dB。超过这个边界，信号仍会通过，只是越来越弱。'],
    ['从充放电算出幅值损失',
     '设信号源内阻可忽略，串联电阻 R 后接一只电容 C 到地，从电容两端读输出，后级几乎不取电流。电容电压变化越快，需要的电流越大。电流流过电阻产生压降，输入电压等于这段压降加上输出电压。',
     '对频率为 f 的正弦波，每秒转过 2πf 弧度。电容电流等于 C 乘电压变化率，所以电阻压降的峰值是输出峰值的 2πfRC 倍。电压到达波峰时变化率恰好为零，两者相差四分之一周期。',
     '把两者画成互相垂直的两条边。设输出峰值为 1，按勾股定理，输入峰值就是 √[1 + (2πfRC)²]。所以输出除以输入的幅值比为',
     '=幅值比 = 1 ÷ √[1 + (2πfRC)²]',
     '当 2πfRC = 1，幅值比恰好降到 1/√2。这时的频率叫截止频率，记为 fc。把等式两侧都除以 2πRC，就得到 fc = 1 ÷ (2πRC)。因此根号里的 2πfRC 可以直接换成 f ÷ fc。',
     '=100 Hz 时，1 ÷ √(1 + 0.1²) ≈ 0.995',
     '=1 kHz 时，1 ÷ √(1 + 1²) ≈ 0.707'],
    ['从同一组参数算出上升时间',
     '将输入改成从 0 V 跳到 1 V 的台阶。电阻与电容的乘积 RC 叫时间常数，记作 τ，单位为秒。截止频率为 1000 Hz 时，τ = 1 ÷ (2π × 1000) ≈ 159.15 µs。',
     '电容充电经过时间 t 后，剩余电压差占初始差距的比例为 exp(−t/τ)。输出到达目标的 10% 时还剩 90%，到达 90% 时还剩 10%。取自然对数 ln 即可解出两个时间点。',
     '=到 10% 用时 −τ × ln(0.9) ≈ 16.8 µs',
     '=到 90% 用时 −τ × ln(0.1) ≈ 366.5 µs',
     '两者相减得到约 350 µs。保留精确式，10% 到 90% 的上升时间为 τ × ln(9)，约等于 0.35 ÷ fc。这条换算适用于这里的一阶低通模型。'],
    ['按允许损失选择带宽',
     '若要保留 200 Hz 分量，峰值损失不超过 5%，就要求幅值比至少为 0.95。将幅值比公式两边取倒数再平方，得到 1 + (200 ÷ fc)² ≤ 1 ÷ 0.95²。移去 1，再开平方，得到 200 ÷ fc ≤ 0.3287，故 fc 至少约 609 Hz。',
     '验证时固定输入峰值，依次测低频、200 Hz 和截止点，记录输出峰值与输入峰值之比。再切到方波，留足充放电时间，测 10% 到 90% 的上升时间。若两种测法差距很大，检查探头负载、信号源内阻和后级是否还引入了另一层滤波。']
  ],
  labAfter:0,
  controls:[['输入频率','Hz',100,5000,100,1000],['截止频率','Hz',100,5000,100,1000]],
  calc(values){
    const [f,fc]=values.map(Number),r=f/fc,mag=1/Math.hypot(1,r),lag=Math.atan(r);
    const rise=1e6*Math.log(9)/(2*Math.PI*fc);
    const wave=(amplitude,phase)=>Array.from({length:193},(_,i)=>`${i?'L':'M'}${(38+268*i/192).toFixed(2)} ${(105-56*amplitude*Math.sin(4*Math.PI*i/192-phase)).toFixed(2)}`).join('');
    const ms=n=>Number((n*1000/f).toFixed(3));
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 205" role="img" aria-label="正弦输入 1 V，输出 ${mag.toFixed(3)} V，输出滞后 ${(lag*180/Math.PI).toFixed(1)} 度" fill="currentColor" font-size="12">
      <path d="M38 49H306 M38 161H306 M38 49V161 M105 49V161 M172 49V161 M239 49V161 M306 49V161" stroke="var(--field-grid)" fill="none"/>
      <path d="M38 105H306" stroke="currentColor" opacity=".47"/>
      <g text-anchor="end"><text x="32" y="53">1 V</text><text x="32" y="109">0</text><text x="32" y="165">−1 V</text></g>
      <text x="38" y="185" text-anchor="middle">0</text><text x="172" y="185" text-anchor="middle">${ms(1)} ms</text><text x="310" y="185" text-anchor="end">${ms(2)} ms</text>
      <g fill="var(--field-blue)"><path d="M12 19h24 ${wave(1,0)}" fill="none" stroke="var(--field-blue)" stroke-dasharray="5 3" stroke-width="2.2"/><text x="43" y="23">输入 1.000 V</text></g>
      <g fill="var(--field-accent)"><path d="M166 19h24 ${wave(mag,lag)}" fill="none" stroke="var(--field-accent)" stroke-width="2.5"/><text x="197" y="23">输出 ${mag.toFixed(3)} V</text><circle cx="${(71.5+67*lag/Math.PI).toFixed(2)}" cy="${(105-56*mag).toFixed(2)}" r="3.5"/></g>
    </svg>`;
    return {svg,caption:`输入频率是截止频率的 ${Number(r.toFixed(2))} 倍，输出保留 ${(100*mag).toFixed(1)}% 的峰值，波峰滞后 ${(lag*180/Math.PI).toFixed(1)}°。换成阶跃输入，输出从 10% 升到 90% 需要约 ${rise.toFixed(1)} µs。`};
  }
}
],...[
  {
    id:'impedance',
    title:'输出阻抗决定了接上负载后的电压降',
    intro:'同样空载读到 3 V，接入 9 kΩ 后，一路还有 2.97 V，另一路只剩 2.70 V。差别来自信号源内部。',
    tags:'输出阻抗 输入阻抗 高阻 低阻 负载 分压 戴维南 内阻 电压跟随器 ADC 采样电容',
    sections:[
      ['从接收端看这 3 V',
        '把传感器接上高输入阻抗的电压表，读数接近 3 V。再并上一个 9 kΩ 电阻，读数落到 2.70 V。取下电阻，电压又回到 3 V。即使传感器测到的物理量一直没变，接收电路也能改变这根线上的电压。',
        '先把传感器内部等效成一个理想电压源串联一个电阻。理想源始终提供 3 V，串联电阻代表它在供电流时损失电压的程度。输出端接到地的电阻代表外部负载。',
        '先固定负载，把输出电阻从 1 kΩ 调到 0.1 kΩ。再把它调回 1 kΩ，逐渐增大负载电阻。观察下方的 3 V 在两段电阻之间如何分配。'],
      ['用同一股电流算两处压降',
        '把开路时的电压记为 U₀，输出电阻记为 Rₛ，负载电阻记为 Rₗ。回路只有一条，电流 I 先流过 Rₛ，再流过 Rₗ。默认的两段电阻合计 1 + 9 = 10 kΩ。用伏特除以千欧，得到毫安。',
        '=I = U₀ ÷ (Rₛ + Rₗ) = 3 ÷ 10 = 0.30 mA',
        '这股电流在内部损失 0.30 mA × 1 kΩ = 0.30 V，端口便只剩 3 − 0.30 = 2.70 V。也可以从外部验算，0.30 mA × 9 kΩ 恰好也是 2.70 V。',
        '=端口电压 = U₀ × Rₗ ÷ (Rₛ + Rₗ)',
        '换成输出电阻 0.1 kΩ 的信号源，电流变为 3 ÷ 9.1 ≈ 0.330 mA，内部只损失约 0.033 V。两路空载电压相同，带上同一个负载才看出驱动能力的差别。'],
      ['把允许误差换成接收端的要求',
        '相对压降等于内部损失除以开路电压。把分压式代入，开路电压被约掉，剩下 Rₛ ÷ (Rₛ + Rₗ)。要求压降不超过 1%，总电阻就至少要有输出电阻的 100 倍。',
        '=Rₛ + Rₗ ≥ 100 Rₛ，故 Rₗ ≥ 99 Rₛ',
        '输出电阻为 1 kΩ 时，接收端至少需要 99 kΩ。拖到 99 kΩ，电流降到 0.03 mA，端口达到 2.97 V。传递电压时，低输出阻抗可以减少内部压降，高输入阻抗可以减少接收端索取的电流。'],
      ['用两个读数估算输出电阻',
        '在信号稳定且负载电流处于器件允许范围内时，先用高阻表测开路近似值，再接已知负载测端口电压。用负载电压除以负载电阻得到电流，再用前后电压差除以它。',
        '=Rₛ ≈ (3.00 − 2.70) V ÷ 0.30 mA = 1 kΩ',
        '换一个允许的负载再算一次。若结果差很多，检查表的输入电阻是否也在分流、输出级是否进入限流。上述模型只描述近似线性的直流工作区。'],
      ['ADC 采样时还要看充电时间',
        '交流下，电容和电感会让电压与电流的比例和相位随频率变化，这时用阻抗描述。ADC 在采样开关闭合的短时间内需要给内部电容充电，静态漏电很小也可能出现采样偏差。',
        '例如总充电电阻 10 kΩ、采样电容 20 pF，时间常数为 0.2 µs。若只给 0.2 µs，初始电压差还剩约 37%。保持输入固定，延长采样时间再比较读数。若读数逐渐收敛，可进一步核对采样电容、开关电阻和信号源的驱动能力。']
    ],
    labAfter:0,
    controls:[['输出电阻','kΩ',0.1,5,0.1,1],['负载电阻','kΩ',1,100,1,9]],
    calc(values){
      const [rs,rl]=values.map(Number);
      const i=3/(rs+rl),u=rl*i,drop=rs*i,split=12+296*drop/3;
      return {
        svg:`<svg viewBox="0 0 320 225" role="img" aria-label="3 伏电源和串联输出电阻驱动负载，端口电压 ${u.toFixed(3)} 伏">
          <g stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M40 66V38H86M150 38H244V60M244 108V136H40V102M232 136H256M237 141H251M241 146H247"/>
            <circle cx="40" cy="84" r="18"/><path d="M36 77H44M40 73V81M36 92H44"/>
            <rect x="86" y="31" width="64" height="14" stroke="var(--field-accent)"/>
            <rect x="237" y="60" width="14" height="48" stroke="var(--field-blue)"/>
            <path d="M244 38H302M157 64H209L203 59M209 64L203 69"/>
            <circle cx="244" cy="38" r="3" fill="currentColor"/>
          </g>
          <g font-size="13" fill="currentColor" text-anchor="middle">
            <text x="40" y="22">3 V</text>
            <text x="118" y="20" fill="var(--field-accent)">输出 ${rs.toFixed(1)} kΩ</text>
            <text x="256" y="20" fill="var(--field-blue)">端口 ${u.toFixed(3)} V</text>
            <text x="177" y="87">${i.toFixed(3)} mA</text>
            <text x="284" y="79">负载</text><text x="284" y="98">${rl} kΩ</text>
          </g>
          <g fill="var(--field-accent)">
            <text x="12" y="176" font-size="13">内部压降 ${drop.toFixed(3)} V</text>
            <rect x="12" y="187" width="${split-12}" height="13"/>
          </g>
          <g fill="var(--field-blue)">
            <text x="308" y="176" font-size="13" text-anchor="end">负载电压 ${u.toFixed(3)} V</text>
            <rect x="${split}" y="187" width="${308-split}" height="13"/>
          </g>
          <text x="160" y="219" text-anchor="middle" fill="currentColor" font-size="12">两段电压相加始终为 3 V</text>
        </svg>`,
        caption:`接入负载后，端口电压下降了 ${(100*drop/3).toFixed(2)}%。若把压降限制在 1% 以内，这个信号源需要至少 ${Number((rs*99).toFixed(1))} kΩ 的负载。`
      };
    }
  },
  {
    id:'pwm',
    title:'PWM 经过 RC 低通后的纹波与响应时间',
    intro:'把 3.3 V 方波变成约 1.65 V 的控制电压，目标是纹波小于 20 mV，调节后 12 ms 内稳定。',
    tags:'PWM RC 电阻 电容 纹波 低通 滤波 时间常数 占空比 模拟电压 仿真 充放电',
    sections:[
      ['方波翻转时，电容电压仍在连续变化',
        '把 MCU 输出脚通过电阻 R 接到控制端，再从控制端接一只电容 C 到地。示波器一路看输出脚，另一路看电容两端。高电平期间电容通过 R 充电，低电平期间又通过 R 放电。',
        '当这个过程每周期重复时，电容电压在两个值之间来回摆动。最高值减最低值，叫峰峰纹波。图中下半幅自动放大这段摆动，比较时以标出的电压为准。',
        '先把占空比从 50% 调到 25%，观察平均值。再恢复到 50%，把电容减半，比较纹波和稳定时间。这里假定输出脚为理想的 0/3.3 V 方波，后级输入阻抗足够高。'],
      ['先分清平均值和纹波',
        '频率 f = 20 kHz，表示每秒重复 20000 次。一个周期 T = 1 ÷ 20000 秒 = 50 µs。占空比 D 表示高电平占整个周期的比例。D = 0.5 时，充电和放电各持续 25 µs。',
        '稳定后，每周期电容净增加的电荷为零，流过串联电阻的平均电流也为零。因此电阻的平均压降为零，电容电压的平均值就等于输入方波的平均值。',
        '=平均值 = 3.3 × 0.5 + 0 × 0.5 = 1.65 V',
        '这个平均值没有说明上下摆幅。若目标纹波为 20 mV，就要继续算一个高电平期间电容究竟充进多少电。'],
      ['从纹波要求估算 RC 的下限',
        '把时间常数记为 τ = R × C。若纹波足够小，充电时电容电压始终接近 1.65 V，电阻两端也约为 3.3 − 1.65 = 1.65 V。电流约为 1.65 ÷ R，持续 25 µs。电荷增量等于电流乘时间，电压增量等于电荷增量除以电容。',
        '=纹波 ≈ 1.65 V × 25 µs ÷ τ',
        '要让纹波小于 0.020 V，估算 τ 需要大于 1.65 × 25 ÷ 0.020 = 2062.5 µs，约 2.06 ms。这里用小纹波近似挑选元件，最后还要按指数曲线复核。'],
      ['从调节速度算出上限',
        '改变占空比后，将实际输出与新稳态波形在同一相位比较，差距随时间 t 按 e 的负指数衰减。把稳定定义为差距降至初始差距的 1%。',
        '=e^(−t/τ) = 0.01',
        '=t = −τ × ln(0.01) ≈ 4.605 τ',
        '要求 12 ms 内稳定，τ 的上限是 12 ÷ 4.605 ≈ 2.61 ms。结合纹波下限，先选 10 kΩ 和 220 nF，相乘得到 2.20 ms。预计达到 1% 需要 4.605 × 2.20 ≈ 10.13 ms。'],
      ['按实际充放电曲线复核',
        '把最低、最高电压记为 L、H。高电平结束时，离 3.3 V 还剩的差距比例为 a。低电平结束时，离 0 V 还剩的比例为 b。默认两段等长，所以 a = b = e^(−25/2200) ≈ 0.988701。',
        '=H = 3.3 − (3.3 − L) × a',
        '=L = H × b',
        '把第二式代入第一式，展开得 H = 3.3 × (1 − a) + H × a × b。把含 H 的项移到同一侧，提取 H，得到下式。',
        '=H = 3.3 × (1 − a) ÷ (1 − a × b)',
        '代入未舍入的系数，H ≈ 1.659375 V，L ≈ 1.640625 V。两者相减得 18.75 mV。改变占空比后，高低电平时长分别换成 D × T 和 (1 − D) × T，图中也按这两个时长重算。'],
      ['留出元件偏差，再测两条波形',
        '电阻若偏小 1%、电容偏小 10%，τ 只有 2.20 × 0.99 × 0.90 ≈ 1.96 ms，纹波约 21.04 mV。若定时器分辨率允许，将 PWM 提到 25 kHz，同一偏差下纹波约 16.83 mV，稳定时间不变。',
        '实测时先固定占空比，放大电容波形看峰峰值。再切换占空比，在相同 PWM 相位读取电压，比较它与新稳态的差距。若平均值也偏低，检查后级负载和输出脚内阻形成的分压。']
    ],
    labAfter:0,
    controls:[['频率','kHz',5,100,1,20],['占空比','%',5,95,5,50],['电阻','kΩ',1,20,0.1,10],['电容','nF',10,470,10,220]],
    calc(values){
      const [f,duty,r,c]=values.map(Number);
      const d=duty/100,T=1000/f,tau=r*c,charge=T*d,release=T-charge;
      const H=3.3*Math.expm1(-charge/tau)/Math.expm1(-T/tau);
      const L=H*Math.exp(-release/tau),mean=3.3*d,pp=H-L;
      const y=v=>202-78*(v-L)/pp;
      const fixed=n=>n.toFixed(2).replace(/\.?0+$/,'');
      let pulse='M66 77',wave='M66 202',ticks='',edges='';
      for(let n=0;n<=3;n++){
        const x=66+80*n;
        ticks+=`<path d="M${x} 33V82M${x} 119V207" stroke="var(--field-grid)"/><text x="${x}" y="223" font-size="12" fill="currentColor" text-anchor="middle">${fixed(n*T)}</text>`;
        if(n===3)break;
        const edge=x+80*d;
        pulse+=` V36 H${edge} V77 H${x+80}`;
        edges+=`<path d="M${edge} 78V124" stroke="var(--field-grid)" stroke-dasharray="3 4"/>`;
        for(let k=1;k<=48;k++){
          const z=k/48;
          wave+=` L${(x+80*d*z).toFixed(2)} ${y(3.3-(3.3-L)*Math.exp(-charge*z/tau)).toFixed(2)}`;
        }
        for(let k=1;k<=48;k++){
          const z=k/48;
          wave+=` L${(edge+80*(1-d)*z).toFixed(2)} ${y(H*Math.exp(-release*z/tau)).toFixed(2)}`;
        }
      }
      return {
        svg:`<svg viewBox="0 0 320 235" role="img" aria-label="三个 PWM 周期的输入与电容电压，最低 ${L.toFixed(4)} 伏，最高 ${H.toFixed(4)} 伏">
          ${ticks}${edges}
          <path d="M66 36H306M66 77H306M66 124H306M66 202H306" stroke="var(--field-grid)"/>
          <g font-size="12" fill="currentColor">
            <text x="4" y="18" fill="var(--field-accent)">输入方波</text>
            <text x="310" y="18" text-anchor="end">周期 ${fixed(T)} µs</text>
            <text x="4" y="104" fill="var(--field-blue)">电容电压</text>
            <text x="310" y="104" text-anchor="end">虚线均值 ${mean.toFixed(3)} V</text>
            <g text-anchor="end"><text x="57" y="40">3.3 V</text><text x="57" y="81">0 V</text>
              <text x="57" y="128">${H.toFixed(4)} V</text><text x="57" y="206">${L.toFixed(4)} V</text>
              <text x="47" y="223">µs</text>
            </g>
          </g>
          <path d="${pulse}" fill="none" stroke="var(--field-accent)" stroke-width="2"/>
          <path d="M66 ${y(mean)}H306" fill="none" stroke="currentColor" stroke-dasharray="4 4"/>
          <path d="${wave}" fill="none" stroke="var(--field-blue)" stroke-width="2" stroke-linejoin="round"/>
        </svg>`,
        caption:`时间常数 ${fixed(tau)} µs，峰峰纹波 ${(1000*pp).toFixed(2)} mV，达到 1% 约需 ${(tau*Math.log(100)/1000).toFixed(2)} ms。${pp<0.02?(tau*Math.log(100)<=12000?'两项指标都满足。':'纹波达标，缩短 RC 时间常数能加快调节。'):(tau*Math.log(100)<=12000?'纹波偏大，试着提高 PWM 频率。':'两项都超限，可先提高频率，再缩短时间常数。')}`
      };
    }
  }
]];
  function mount(host, name) {
    const M=window.RiverMobile, esc=M.esc;
    const pos=items.findIndex(x=>x.id===name);
    const article=items[pos];
    const n=i=>String(i+1).padStart(2,'0');
    const menu=article?'<button class="field-menu" data-field="index">全部四篇</button>':'';
    M.subhead('硬件精讲',menu);
    const menuButton=document.querySelector('#head .field-menu');
    if(menuButton)menuButton.onclick=()=>M.hardware('index',true);
    const link=(a,i)=>'<button class="field-link" data-field="'+a.id+'"><span>'+n(i)+'</span><strong>'+esc(a.title)+'</strong>'+M.icon('right',17)+'<small>'+esc(a.intro)+'</small></button>';
    if(!article){
      host.innerHTML='<main class="field-book"><div class="field-kicker">硬件基础 · 4 篇可调算例</div>'+
        '<h1>从时钟到模拟信号</h1><p class="field-deck">从一个读数出发，调一次参数，再用公式和仪器复核。四篇可以独立阅读，图中的数值来自各篇给出的电路模型。</p>'+
        '<nav aria-label="硬件文章">'+items.map(link).join('')+'</nav></main>';
    }else{
      const a=article;
      const intro='<div class="field-kicker">硬件基础 · '+n(pos)+' / 04</div><h1>'+esc(a.title)+'</h1><p class="field-deck">'+esc(a.intro)+'</p>';
      const toc='<details class="field-outline"><summary>本篇目录'+M.icon('down',16)+'</summary>'+a.sections.map(([title],i)=>
        '<button data-jump="'+i+'">'+n(i)+'　'+esc(title)+'</button>').join('')+'</details>';
      const lab='<figure class="field-lab"><div class="field-bar"><h3>调参数，看变化</h3><button data-reset>恢复示例</button></div>'+
        '<div class="field-graph"></div><figcaption aria-live="polite"></figcaption>'+
        a.controls.map(([title,unit,min,max,step,value],i)=>'<label for="field-val-'+i+'">'+esc(title)+'<output for="field-val-'+i+'"></output></label>'+
        '<input type="range" id="field-val-'+i+'" step="'+step+'" min="'+min+'" max="'+max+'" value="'+value+'">').join('')+
        '<small>滑块只改变图中结果。下文沿用初始参数。</small></figure>';
      const sections=a.sections.map(([title,...paras],i)=>'<section><h2 tabindex="-1">'+esc(title)+'</h2>'+
        paras.map(p=>p.startsWith('=')?'<p class="field-math">'+esc(p.slice(1))+'</p>':'<p>'+esc(p)+'</p>').join('')+
        (i===a.labAfter?lab:'')+'</section>').join('');
      host.innerHTML='<article class="field-book">'+intro+toc+sections+
        '<footer>'+(items[pos+1]?'<div class="field-kicker">下一篇</div>'+link(items[pos+1],pos+1):'')+
        '<button class="field-return" data-field="index">回到硬件目录</button></footer></article>';
      const inputs=Array.from(host.querySelectorAll('.field-lab input'));
      const outputs=host.querySelectorAll('.field-lab output');
      function draw(){
        const values=inputs.map((el,i)=>{
          outputs[i].textContent=el.value+' '+a.controls[i][1];
          return Number(el.value);
        });
        const {svg,caption}=a.calc(values);
        host.querySelector('.field-graph').innerHTML=svg;
        host.querySelector('figcaption').textContent=caption;
      }
      inputs.forEach(el=>el.oninput=draw);
      host.querySelector('[data-reset]').onclick=()=>{inputs.forEach((el,i)=>el.value=a.controls[i][5]);draw()};
      draw();
      host.querySelectorAll('[data-jump]').forEach(el=>el.onclick=()=>{
        host.querySelector('details').open=false;
        const h=host.querySelectorAll('section h2')[Number(el.dataset.jump)];
        h.focus({preventScroll:true});h.scrollIntoView({block:'start'});
      });
    }
    host.querySelectorAll('[data-field]').forEach(el=>el.onclick=()=>M.hardware(el.dataset.field,!!article));
    document.title=(article?.title||'硬件精讲')+' · 江河奔涌';
  }
  window.RiverHardware={items,mount};
})();
