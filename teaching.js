/* 例题各自列出可重复的输入、推算和反例。静态推算与可拖动实验共存，
 * 不读取用户参数，也不会因为展开答案把题目标成完成。 */
(()=>{
  'use strict';
  const courses={
    'course-title':['一条曲线，为什么能读出三种振动？','想象传感器每次只报一个数。按时间排成曲线就是波形。上图的模拟读数来自三种起伏，分别每秒重复 2 次、6 次、14 次。下面用初始设置，算一遍第 125 毫秒的读数。','慢波每隔半秒到达一次最高点。点「看频谱」，横轴从时间换成频率，三根线的高度分别表示各自的幅度。此时不再显示某个瞬间三者加起来的数。','把 2 Hz 的幅度减到零，再点看频谱。6 Hz、14 Hz 仍在，消失的是最慢的那一项。'],
    'wave-lab':['两条波的峰值能直接相加吗？','只看同一时刻的竖线。两路分量此刻是 +0.8 和 −0.3，第三路先取 0，合成线落在哪里？','+0.8 − 0.3 = +0.5。同号叠加，异号抵消。两路各自的最大值可能出现在不同的时刻。','调低其中一条分量。若它原本正在抵消另一条，局部的合成幅度反而可能更大。'],
    'encoder-speed':['3600 跳到 400，怎么还能是正转？','每电周期 4000 格，每转 20 个电周期。两帧相隔 1 ms，起点 3600，终点 400。','直接相减得 −3200。绕过零点只需向前走 800 格，折成机械转速是 800 ÷ (4000 × 20) × 1000 × 60 = 600 转/分。','最短路径法要求每步小于半个电周期。把速度调到 1500 转/分，正反方向都能走到对面的 2000 格，单凭两帧无法选择。'],
    'lesson-1':['先把抖动单独拿出来','砝码固定在 100 克。把游标放在 0 ms，电机开时是 106 克，关时是 100 克。这里的干扰量是多少？','106 − 100 = +6 克。这个差值在别的时刻可能为负。单看最大的一次读数，无法区分加重和振动。','把游标移到 150 ms 开关电机。此时两种振动都在低谷，读数从 94 克回到 100 克。'],
    'lesson-2':['窗口为什么叫“滑动”？','先拿 98、99、100、101、102 这五个整数试算。下一笔是 105，保持五点窗口，新平均是多少？','旧和为 500。去掉最早的 98，加上 105，得到 507。新平均为 101.4 克，只上升 1.4 克。','如果忘掉移出最老值，和就会越积越大。回到图上逐点播放，比较相邻窗口共用了哪四笔。'],
    'lesson-3':['20 ms 里为什么能读到三笔？','0 ms 已经读到第一个 100 克，后面每隔 10 ms 再读一次，之前的读数全为 0。到 20 ms 时，五点平均会过半吗？','0、10、20 ms 共三笔 100 克，五点窗口另外两笔为 0。300 ÷ 5 = 60 克，已过半。九点平均只有 300 ÷ 9 ≈ 33.3 克。','逐点走到 40 ms，九点窗口里已有五笔 100 克。它此刻才达到约 55.6 克。若砝码刚好在两次读数之间落下，延迟还要算上等下一笔的时间。'],
    transforms:['什么时候该用哪一种变换？','一段信号里叠加了 50 Hz 干扰，模拟电路接通后会缓慢爬升，单片机又用上一拍更新输出。三个问题分别问什么？','找重复频率用傅里叶变换。研究连续系统从接通到稳定的过程可用拉普拉斯变换。研究逐拍递推与延迟可用 Z 变换。','先说出你想求的量。问“50 Hz 有多强”与问“50 Hz 为什么被衰减”，需要的输入分别是信号记录与系统模型。'],
    fourier:['3 Hz 的正弦峰值是 2，均值却能为零？','连续看完整 1 秒的 2 sin(2π × 3t)。它有三个完整周期，正负面积相抵。怎样看见这个分量？','同频同相的正弦与它相乘得到 2 sin²(2π × 3t)，一秒平均为 1。在这种实正弦投影约定下再乘 2，就还原了峰值 2。','若信号换成同频余弦，只乘正弦会得到零。要同时检查两种投影，不能据一个零判定没有该频率。'],
    laplace:['时间常数换成一半，曲线怎样变？','一阶低通在输入从 0 跳到 1 后，输出为 1 − exp(−t/τ)。τ 是时间常数，exp 是指数函数。','在 t = 10 ms，若 τ 为 10 ms，输出约 0.632。把 τ 改为 5 ms，同一时刻输出约 0.865。','两条曲线最后都到 1。系统的极点 −1/τ 由 −100 变到 −200，变化的是接近目标的速度。'],
    ztransform:['z⁻¹ 为什么读成“上一拍”？','考虑从零开始、输入依次为 4、8、0 的序列。把它延迟一次，输出前三笔是什么？','0、4、8。把序列的每个元素往后挪一位，变换表达式里的每一项就多乘一个 z⁻¹。开头补零来自这里的初始条件。','如果每拍 1 ms，延迟一次就是 1 ms。把采样间隔改成 2 ms，z⁻¹ 仍代表一拍，实际等待时间却翻倍。'],
    'iir-fir':['只敲一下，哪种滤波器还记得？','把输入设成 1、0、0、0，之前的值全为零。甲取最近两点平均，乙把上次输出和这次输入各取一半。','甲输出 0.5、0.5、0、0，影响在两拍后结束，属于有限冲激响应（FIR）。乙为 0.5、0.25、0.125、0.0625，理想精度下仍保留更早的影响，属于无限冲激响应（IIR）。','把输入改成持续的 1，两者最终都接近 1。只看最终值，看不出它们记忆输入的方式。'],
    kalman:['为什么测得 110，融合后只到 102？','预测为 100、方差 1，独立测量为 110、方差 4。方差描述不确定度，越大越分散。这里取一维、直接测量、无偏差模型。','测量权重为 1 ÷ (1 + 4) = 0.2。先算测量与预测的差 10，再只修正其中两成，100 + 0.2 × 10 = 102。','交换两个方差，测量权重升至 0.8，得到 108。若传感器长期偏高，先解释偏差来源，降低随机方差无法消除固定偏差。'],
    control:['偏了两度，要调多少？','设目标 30°，当前 28°。比例控制器每差 1° 就给 0.5 个驱动单位，暂不考虑饱和。','偏差按目标减读数计算，为 +2°，控制量为 +1。若读到 31°，偏差改成 −1°，控制量变成 −0.5。','先核对正驱动是否真的让读数增加。方向接反会放大偏差。增益调大还会放大延迟对稳定性的影响。'],
    transfer:['输入翻倍，输出也翻倍吗？','某线性低通在 10 Hz 的幅度比是 0.8。用 1 V 峰值正弦作输入，等启动过程过去。','同频稳定输出的峰值为 0.8 V。换成 2 V 峰值，若仍在线性区，输出峰值为 1.6 V。传递函数还携带相位关系。','若电路只能摆动到 1 V 峰值，第二次就会削顶。此时小信号传递函数不能完整预报波形。'],
    pll:['锁相环怎么知道自己慢了？','数字锁相环（PLL）让内部振荡器跟踪输入。输入 50 Hz，本地 49 Hz，起初同相。0.1 秒后差多少？','输入走过 5 圈，本地走过 4.9 圈，相差 0.1 圈即 36°。相位检测器产生偏差信号，环路滤波后用于调整本地节拍。','若每隔整整 1 秒才看一次，两者又会落在同一角度。一次相位相等不能证明已经锁定。'],
    spectrum:['电机和风扇一起振动，为什么只看到一个峰？','桌上一台电机每秒振动 50 次，风扇每秒振动 52 次。传感器每毫秒只记下两者相加的一个数。按时间排好这些数得到波形。换个问题，每秒起伏多少次，各有多强？把频率排在横轴，用线的高度表示各自的幅度，就得到振幅谱。','一次拿来分析的连续一段记录叫采样窗。下面两种振动的幅度都设为 1，从最高点开始。先用短窗，再比较两种凑够 1000 点的办法。只画出 40 到 60 赫兹（Hz，每秒的重复次数）这一段。','如果每个读数占 2 字节，实采 1000 点要留 2000 字节。内存紧张时，先看旧数据能否在算完后让给下一步。贸然缩短采样窗，可能又把两个峰看成一个。这里是两路理想信号，实际结果还受噪声和截取方式影响。'],
    'filter-families':['通带里允许多少起伏？','输入 1 V 峰值，应用要求保留频段内输出至少为 0.98 V。若某设计最深衰减是 0.5 dB，够吗？','幅值比为 10^(−0.5/20) ≈ 0.944，不够。最低 0.98 对应衰减上限约 0.175 dB。','巴特沃斯低通追求低频附近幅度平坦，第一类切比雪夫允许通带起伏换取更急的过渡。先写出通带容差，再比较相同阶数的曲线。'],
    engineering:['把整段处理改成分块，为什么会冒出尖峰？','连续输入四个 10，用当前点和上一点的平均值输出，起始历史补零。现在每两笔调用一次函数。','保持历史时输出 5、10｜10、10。若每次调用都把历史清零，输出变成 5、10｜5、10，块首凭空多一个凹口。','用同一输入分别整段跑与随机分块跑，逐点比较。若差值总出现在块首，先查状态保存，再查系数。'],
    'hardware-filters':['同样是滤掉 900 Hz，先后顺序会改变结果吗？','假设只需要 100 Hz，却混入 900 Hz 干扰。每秒采 1000 点，900 Hz 每步前进 0.9 圈。','从相邻采样点看，前进 0.9 圈等价于后退 0.1 圈，干扰也落到 100 Hz。两个来源已经重叠，单靠采样后的频率筛选无法分离。','采样前先用模拟低通衰减 900 Hz，或在合适的模拟带宽下提高采样率。比较采样后 100 Hz 处的幅度变化。'],
    frequency:['为什么两点平均刚好消掉某一种振动？','每秒采 100 次。若 50 Hz 干扰在采样时依次为 +2、−2、+2、−2，叠加到恒定的 100 上，读数就成了 102、98、102、98。','每相邻两笔的平均都等于 100。因为每步正好走半个周期，当前点和上一点的干扰互为相反数。','把干扰移到 45 Hz，相邻两点就不再严格相反。消掉一个特定频率不能推断附近全都消失。'],
    simulation:['看实验结果，先保留哪三个数字？','假设稳定时显示值在 99 到 101 之间。目标从 100 变成 110 后，显示在 30 ms 时首次到 105，最后稳定在 109。','稳态峰峰差是 2，跨过一半变化量用时 30 ms，最终偏差是 −1。它们分别回答抖得多大、跟得多快、最后准不准。','固定同一段输入，一次只换一个参数。若噪声也随机重抽，单次峰峰差就可能误导比较。'],
    pressure:['压力忽然变大，滤波后会晚多久？','假设每 10 ms 采一次，稳定压力从 20 跳到 30，取最近四笔平均。','第一笔窗口为 20、20、20、30，输出 22.5。后续为 25、27.5、30。从首次采到变化到完全跟上，经过三个间隔即 30 ms。','改变窗口时分别记录过半时刻与完全跟上时刻，同一条曲线用两个标准会得到不同延迟。']
  };
  const examples={
    'nxp-magnetic-calibration':['只看均值能校准磁力计吗？','转一圈后，某轴最小为 −30、最大为 +50 μT。先假定只有固定偏移。','中心为 (−30+50)/2 = 10 μT。两端减去 10，就回到 ±40 μT。','换姿态复核。若只转过短弧，当前最大和最小值未必覆盖真实全幅。'],
    'adi-vibration-chain':['频率上限先看哪一级？','要找每秒重复 3000 次的振动，也就是 3 千赫兹（kHz）。假设传感器每秒只记 4000 个读数。能从这串数字还原原来的频率吗？','每个样本前进 0.75 圈，与反向走 0.25 圈等价，3 kHz 会折到 1 kHz。','提高采样率时也检查传感器和模拟电路的带宽，并留出抗混叠滤波的过渡空间。'],
    'ti-ultrasonic-level':['为什么往返时间要除以二？','声速假设为 340 m/s，发射后 2 ms 收到回波。','声波走了 340 × 0.002 = 0.68 m。到液面再回来走了两程，探头距液面 0.34 m。','假设探头距底部 1 m，则液面高度为 0.66 m。核对坐标起点和温度对声速的影响。'],
    'ti-fixed-point-fft':['谱峰小了八倍，是信号变弱了吗？','假设固定字长的快速傅里叶变换连续三级都将结果除以 2。','三次缩小后只剩 1/8。若读到 100，恢复到缩放前的标度约为 800。','先记录每一级的缩放，再统一比较相同归一化下的峰值。若中途已饱和，乘回来也补不回失真。'],
    'arm-biquad-state-precision':['为什么小尾巴消失得过早？','假设每拍状态减半，只能保留 0.1 的整数倍，正数向下截断。从 0.3 开始。','理想状态是 0.15、0.075，保存后却是 0.1、0。舍入误差进入下一拍运算。','分别增加状态精度和输出精度，观察尾部。只把最终显示多写几位，无法恢复已截掉的状态。'],
    'amd-cic-decimation-contract':['抽取之后每秒还有多少点？','积分梳状滤波器（CIC）用于改变采样率。输入每秒 64000 点，按 8 倍抽取。','每 8 笔得到一个新结果，稳态输出每秒 8000 点，间隔 125 μs。','稳态间隔不等于首次有效输出延迟。用单个脉冲检查首点位置和增益。'],
    'ni-psd-window-normalization':['谱密度怎么还原成频带内的均方值？','假设单边功率谱密度在连续 5 个频格上都为 2 V²/Hz，每格宽 0.5 Hz。','频带内均方值约为 5 × 2 × 0.5 = 5 V²。再开方得到有效值约 2.24 V。','频格宽度改变时比较同一物理频带的面积。直接把纵轴数值相加会漏掉 Hz。'],
    'px4-innovation-gating-contract':['同样差 6，为什么一次接受一次拒绝？','新息指测量减预测。假设以三倍新息标准差为门限，两次标准差分别为 1 和 3。','第一次 6 大于 3，第二次 6 小于 9。偏差需要结合预期的随机散布判断。','持续被拒绝时，检查模型和时间对齐。仅放宽门限会同时放过更多异常测量。'],
    'nxp-allan-averaging-contract':['相邻两段的平均值差多大？','把采样分成同样长度的三段，段均值为 10、12、10。','相邻差为 +2、−2，平方后平均为 4。按这种不重叠分段，艾伦方差再除以 2 得 2，偏差约为 1.41。','增大分段长度后重新计算，观察偏差趋势。三段只能示范算法，不能据此识别噪声类型。'],
    'adi-sampling-jitter-budget':['同样的时间抖动，什么时候影响更大？','1 V 峰值正弦在过零处斜率最大。采样时刻偏了 1 μs，比较 100 Hz 与 1 kHz。','用斜率乘小时间差估算，误差分别约为 2π × 100 × 0.000001 = 0.63 mV 和 6.28 mV。','换到波峰附近，局部斜率接近零。此处估算的是过零处单点误差，不能直接当作整段噪声。'],
    'ti-sincos-angle-interpolation':['什么时候只算正切会差半圈？','两个正余弦向量的横纵坐标为 (1,1)、(−1,−1)。','两者纵横比都是 1。保留两个符号后，双参数反正切 atan2 才能区分 45° 与 225°。','按四个象限各取一点，再查跨零点。电角度还需结合周期编号才能换成完整机械位置。'],
    'intel-median-stream-contract':['中值滤波为什么能去掉孤立尖峰？','窗口为 9、100、11。先把三个数从小到大排列。','中间数为 11。若取平均却得到 40，单个极端值拉高了输出。','换成 9、100、101，新的中值为 100。连续两个异常值已占多数。'],
    'microchip-lockin-continuity':['分块后相位从头开始会怎样？','锁相检测把输入乘参考再平均。假设输入为 +1、−1、+1、−1、+1、−1，每三笔一组。','同相参考相乘每项都是 +1。若第二块的参考又从 +1 开始，那一块乘积全为 −1，两块平均变成零。','保持参考相位贯穿分块，并用奇数长度的块检验连续性。'],
    'adi-interleaving-randomization':['两路轮流工作会留下什么规律？','输入恒定 100，两路转换器各有 +1、−1 的固定偏差。','交替输出为 101、99、101、99，每两点重复。偏差集中成采样率一半处的周期分量。','改变分配顺序可以打散规律，但偏差的能量不会因此自动消失。比较尖峰和整段误差。'],
    'ti-dtmf-validation-contract':['有两个频率峰就能判按键吗？','双音多频按键用一条低频组分量和一条高频组分量编码。假设检测到 697 Hz 与 770 Hz。','这两个频率都在低频组，无法组成标准的一行一列。','再用 697 Hz 和 1209 Hz 做对照。还需验证持续时间、幅度比例及附近频率的干扰。'],
    'ti-aec-double-talk-freeze':['暂停学习权重等于关掉消回声吗？','假设已有模型预估回声为 3，麦克风收到 8。近端说话时冻结参数更新，但继续使用当前模型。','仍然可以从 8 减去 3 得到 5。冻结的是系数的学习过程。','分别记录滤波输出和系数变化。只看最终音量无法确认系数有没有更新。'],
    'adi-rational-src-phase-contract':['从 8 kHz 到 12 kHz 要多几笔？','在 1 ms 内输入 8 笔，目标输出 12 笔。','速率比为 3/2。概念上先把速率乘 3 到 24 kHz，滤波后再每两笔取一笔。','分块时若每块只有一笔输入，每次都把 1.5 向下取整会越走越慢。保留余下的相位进度。'],
    'adi-vibration-velocity-band':['相同加速度，对应的速度相同吗？','正弦加速度峰值为 1 m/s²，频率分别为 10 Hz 和 100 Hz。','速度峰值为加速度峰值除以 2πf，分别约为 15.9 和 1.59 mm/s。','稳恒偏置积分后会持续累积。对照相同频带及相同峰值或有效值口径。'],
    'scipy-forward-backward-contract':['滤波来回各一次后还剩多少？','单次滤波在目标频率的幅度比为 0.8。对同一长记录再反向滤一次，取远离边界的稳定部分。','幅值比相乘得到 0.64。相位相消，幅度衰减却叠加了。','反向处理需要后续样本。在线系统不能把这种离线结果当成零等待输出。'],
    'ni-order-angle-resampling':['同一转动特征为何频率会跑？','每转出现三次冲击，轴从 600 转/分变到 1200 转/分。','每秒由 10 圈升至 20 圈，冲击频率从 30 Hz 升到 60 Hz。按转数归一后都为 3 阶。','把记录按相同角度间距重采样。转速基准若缺脉冲，换到角度域也可能产生假峰。'],
    'mathworks-fft-block-convolution':['为什么四个输入点要留六个位置？','四点输入与三点滤波核做线性卷积。最后一笔输入也会影响后面两个输出。','完整输出长度是 4+3−1=6。仅使用四点变换相乘再反变换，尾部可能绕回开头。','补零到至少六点再比较。连续分块时还需把上一块的尾部接到下一块。'],
    'ni-frf-coherence-acceptance':['相干度高就代表增益正确吗？','若输出通道误乘了 2，而且每次都稳定地乘了 2。','输入与输出仍可完全线性相关，相干度接近 1，读出的幅值比却多了一倍。','用已知幅值比的直通路径核对量程和单位，并保证有足够独立平均。'],
    'arm-fir-q15-headroom':['每个乘积都不到 1，为什么合起来溢出？','Q15 用有符号定点数表示约 −1 至小于 1 的小数。两个乘积都为 0.6。','累加为 1.2，即使中间累加器放得下，最终换回 Q15 仍会超范围。','用同号大输入检查最坏情况。保留累加位宽，同时核对输出缩放与饱和策略。'],
    'adi-static-tilt-calibration':['正放和反放能分离零点吗？','同一轴朝上读 +1.06 g，朝下读 −0.98 g，假设重力沿轴且没有其他加速度。','两值平均为 +0.04 g，估计固定偏差。两值之差的一半为 1.02 g，反映比例。','用第三个已知姿态验证。在运动中，额外加速度也会混入倾角估算。'],
    'ti-eqep-speed-freshness':['速度值没变，说明轴还在转吗？','上一次边沿间隔是 10 ms，此后已经 80 ms 没有新边沿。','按旧间隔算出的速度代表过去那一段。到现在它已经八个旧间隔没有更新。','同时记录读数年龄和信号有效性，区分低速、停转与输入中断。'],
    'mathworks-bearing-envelope-band':['为什么要先找载波附近的频带？','每秒 20 次冲击，每次激起短暂的 2000 Hz 振铃。','2000 Hz 是每次振铃内部的快变化。把振铃幅度随时间的外轮廓提出来，可能看到 20 Hz 的重复规律。','在相邻频带也做一次包络分析，检查结果是否只来自无关载波。'],
    'adi-harmonic-gain-compensation':['所有谐波能共用同一个补偿倍数吗？','基波经过系统后保留 0.9，三次谐波保留 0.6。','按基波统一除以 0.9，三次谐波仍只剩原来的 0.6/0.9 ≈ 67%。','按频率分别核对幅度和相位。幅度接近零的频段强行放大会同时抬高噪声。'],
    'arm-q15-biquad-unit-pole':['反馈系数刚好到 1 会怎样？','用一阶递推隔离这个现象，初始值 1，之后没有输入，每拍只将上次输出乘以反馈系数。','若系数为 0.99，100 拍后约剩 0.366。若有效系数变为 1，初值会一直留下。','对实际二阶节应从量化后的系数重新求极点。这个简化例子只说明边界附近为何敏感。'],
    'two-point-calibration-generation':['两次标定的参数能混用吗？','旧换算为 (原码 − 10)/2，新换算为 (原码 − 20)/4。取原码 60。','整套旧参数给 25，整套新参数给 10。若用旧零点搭新斜率则得到 12.5，两套都对不上。','把参数成对保存并带版本号，在块边界切换，复算时记录使用的是哪一版。'],
    'beckhoff-el5131-timestamp-epoch':['计时器回零一次，间隔怎么求？','用 8 位计数器演示，前值 250，后值 4。假设时间单调前进且间隔小于 256 拍。','绕回零点还要走 6 拍，再走 4 拍，共 10 拍。也就是 (4−250+256) mod 256。','如果间隔可能超过一圈，266 拍也给相同读数。先验证时间来源与间隔上界。'],
    'st-fmac-fir-output-age':['计算已经完成，控制为什么还在等？','采样起点记为 0 μs，硬件滤波在 12 μs 完成，控制任务只在 10、30、50 μs 取数。','10 μs 时结果还没好，要到 30 μs 才被读取。算完后仍在等 18 μs。','分别记录采样、结果就绪和实际使用时刻。把计算缩短至 11 μs 仍赶不上第一轮。']
  };
  // 题目、讲解与可复现的程序在同一位置。正文是合成样例，代码只供复制，不执行任意输入。
  const scripts = {
  "course-title": [
    "from math import sin, pi\nt = 125 / 1000\na = 1.00\nslow = a * sin(2*pi * 2*t)\nmid = 0.35 * sin(2*pi * 6*t)\nfast = 0.18 * sin(2*pi * 14*t)\nprint(round(slow + mid + fast, 2))",
    "0.47",
    "t 用秒计，125 毫秒要除以 1000。sin 算出这条波此刻到了起伏的哪个位置，再乘幅度。这里慢波取 +1，中间一条取 −0.35，快波取 −0.18。把 a 改成 0，会得到 −0.53。"
  ],
  "wave-lab": [
    "from math import sin, pi\nfor ms in (125, 375, 625):\n    turn = 2*pi * ms/1000\n    x = 0.53 * sin(2*turn)\n    x += 0.35 * sin(6*turn)\n    x += 0.18 * sin(14*turn)\n    print(ms, round(x, 2) + 0.0)",
    "125 0.0\n375 0.0\n625 0.0",
    "把慢波幅度定在 0.53。每次用 += 把另一条波同一时刻的读数累加。把 375 改成 250 仍会遇到三条波都过零的巧合，改成 200 再测一次，检验整段信号是否一直为零。"
  ],
  "encoder-speed": [
    "start, end = 3600, 400\ndelta = end - start\nif delta < -2000:\n    delta += 4000\nelif delta > 2000:\n    delta -= 4000\nif abs(delta) == 2000:\n    print(\"方向未知\")\nelse:\n    print(delta, delta * 60000 / 80000)",
    "800 600.0",
    "delta 是每毫秒走的格数。先补偿跨零，再乘每分钟 60000 毫秒，除以每圈 80000 格。前提是独立确认每步不到半周期，程序只能识别刚好半周的歧义。"
  ],
  "lesson-1": [
    "mass = 100\nfor reading in (106, 94, 100):\n    print(reading - mass)",
    "6\n-6\n0",
    "reading 依次代表电机开启时的两个读数和关停后的读数。逐个减去已知重量，正值偏重，负值偏轻。"
  ],
  "lesson-2": [
    "values = [98, 99, 100, 101, 102]\nnew = values[1:] + [105]\nprint(new)\nprint(sum(new) / len(new))",
    "[99, 100, 101, 102, 105]\n101.4",
    "列表从第 0 项开始编号。[1:] 取第 1 项直到末尾，正好丢掉最早的 98。sum 求和，len 数一下还剩几笔。"
  ],
  "lesson-3": [
    "for n in (5, 9):\n    for ms in range(0, 100, 10):\n        count = ms // 10 + 1\n        y = 100 * min(count, n) / n\n        if y >= 50:\n            print(n, ms, round(y, 1))\n            break",
    "5 20 60.0\n9 40 55.6",
    "每行依次是窗口点数、过半用时（毫秒）和克数。第一笔发生在 0 毫秒，所以笔数要加 1。min 限制窗口内最多只有 n 笔，break 让每种设置只报告第一次过半。"
  ],
  "transforms": [
    "from math import pi, cos, sin, hypot\nn = range(100)\nx = [3*cos(pi*i) for i in n]\nc = sum(x[i]*cos(pi*i) for i in n)\ns = sum(x[i]*sin(pi*i) for i in n)\nprint(round(hypot(c, s) / 100, 2))",
    "3.0",
    "先看重复成分。假设每秒取 100 点，50 Hz 的余弦每笔跨半圈，变成 +3、−3 交替。与同一余弦逐项相乘后都变成 +3，求平均就读出 3。这恰好是采样率一半的特殊频点，不能推断任意起始相位下的原始幅度。"
  ],
  "fourier": [
    "from math import pi, sin, cos\nref = [sin(2*pi*3*n/100) for n in range(100)]\nx = [2*v for v in ref]\ntotal = sum(x[i]*ref[i] for i in range(100))\nprint(round(sum(x)/100, 3) + 0.0)\nprint(round(2*total/100, 3))",
    "0.0\n2.0",
    "ref 是每秒起伏三次的参照波。两条曲线在负半周相乘也得正数，因此第二行能看见第一行平均时抵消掉的成分。"
  ],
  "laplace": [
    "from math import exp\nfor tau in (10, 5):\n    print(round(1 - exp(-10 / tau), 3))",
    "0.632\n0.865",
    "时间常数 tau 表示从 0 走完约 63% 路程所需的时间。这里两个时间都用毫秒，两者的比值没有单位。"
  ],
  "ztransform": [
    "x = [4, 8, 0]\ny = [0] + x[:-1]\nprint(y)",
    "[0, 4, 8]",
    "[:-1] 表示保留末项之前的所有输入，开头再补一个初值。若下一拍继续计算，还应保留刚刚收到的最后一笔。"
  ],
  "iir-fir": [
    "previous = output = 0\nfor x in (1, 0, 0, 0):\n    mean = (x + previous) / 2\n    output = (x + output) / 2\n    print(mean, output)\n    previous = x",
    "0.5 0.5\n0.5 0.25\n0.0 0.125\n0.0 0.0625",
    "每行代表一次更新。左边记住上一笔输入 previous，右边记住上次结果 output。把 previous 的更新挪到求平均之前，观察左列会失去哪一笔数据。"
  ],
  "kalman": [
    "prediction, reading = 100, 110\nfor p, r in ((1, 4), (4, 1)):\n    weight = p / (p + r)\n    estimate = prediction + weight * (reading - prediction)\n    print(weight, estimate)",
    "0.2 102.0\n0.8 108.0",
    "左边是给新测量的权重，右边是修正后的估计。p 表示预测误差的方差，r 表示测量噪声的方差。只做一步修正，连续使用还要更新预测和不确定度。"
  ],
  "control": [
    "target = 30\nfor angle in (28, 31):\n    error = target - angle\n    print(error, 0.5 * error)",
    "2 1.0\n-1 -0.5",
    "左列是还差多少度，右列是按差值给出的驱动量。过了目标就反向修正。这里仅计算指令，未模拟执行器的转动。"
  ],
  "transfer": [
    "for size in (1, 2):\n    expected = 0.8 * size\n    print(expected, min(1, expected))",
    "0.8 0.8\n1.6 1",
    "左列按固定比例估计，右列加入最大输出 1 伏的硬限制。第二次已无法保持原来的比例，只比较峰值就能发现这一点。"
  ],
  "pll": [
    "for seconds in (0.1, 1):\n    cycles = (50 - 49) * seconds\n    print(cycles, cycles * 360 % 360)",
    "0.1 36.0\n1 0",
    "左列是累计差了几圈，右列用 % 360 只保留一圈内的位置差。整圈差会丢失，所以只在整秒拍一次照片会错过中途漂移。"
  ],
  "filter-families": [
    "limit = 0.98\nratio = 10 ** (-0.5 / 20)\nprint(round(ratio, 3), ratio >= limit)",
    "0.944 False",
    "分贝（dB）用对数表示比例。** 表示乘方，这里把衰减 0.5 分贝换算为同类幅度的比。False 表示输出低于要求。"
  ],
  "engineering": [
    "for clear in (False, True):\n    prev = 0\n    y = []\n    for block in ([10, 10], [10, 10]):\n        if clear:\n            prev = 0\n        for x in block:\n            y.append((prev + x) / 2)\n            prev = x\n    print(y)",
    "[5.0, 10.0, 10.0, 10.0]\n[5.0, 10.0, 5.0, 10.0]",
    "第一遍让上一笔读数 prev 跨块保存，第二遍每到新块就重置。append 把每一步结果存起来，以便逐项比对。"
  ],
  "hardware-filters": [
    "from math import cos, pi\nfor f in (100, 900):\n    print([round(cos(2*pi*f*n/1000), 3)\n           for n in range(4)])",
    "[1.0, 0.809, 0.309, -0.309]\n[1.0, 0.809, 0.309, -0.309]",
    "看两条从峰值起步的余弦。n 是第几次采样，n/1000 是时刻。两行数完全相同，采样后再看这几笔，无法判断发生过哪一种振动。"
  ],
  "frequency": [
    "x = [102, 98, 102, 98]\nfor i in range(1, len(x)):\n    print((x[i-1] + x[i]) / 2)",
    "100.0\n100.0\n100.0",
    "每次取上一点和当前点。第一笔还没有搭档，从编号 1 的第二笔才开始输出，所以四笔读数得到三个平均值。"
  ],
  "simulation": [
    "before = [100, 99, 101]\nafter = [100, 102, 104, 105, 109]\nprint(max(before) - min(before))\nprint(after.index(105) * 10)\nprint(after[-1] - 110)",
    "2\n30\n-1",
    "假设每 10 毫秒一次，从第 0 毫秒开始记录。这里正好有一笔等于 105，index 找到首次相等的位置。一般应寻找第一个大于等于门槛的值，避免跳过门槛。"
  ],
  "pressure": [
    "x = [20, 20, 20]\nfor ms in (0, 10, 20, 30):\n    x.append(30)\n    print(ms, sum(x[-4:]) / 4)",
    "0 22.5\n10 25.0\n20 27.5\n30 30.0",
    "[-4:] 只取最后四笔。左列从采到第一次变化开始计时，右列是当前显示值。达到 25 和到达 30 的时刻不同。"
  ]
};
  const fieldScripts = {
  "nxp-magnetic-calibration": [
    "lo, hi = -30, 50\nbias = (lo + hi) / 2\nprint(bias, lo - bias, hi - bias)",
    "10.0 -40.0 40.0",
    "前一个数是整条读数向上偏了多少，后两个数是扣除偏移后的两端，单位都为微特斯拉。只转了半圈时，两端可能没测全。"
  ],
  "adi-vibration-chain": [
    "from math import cos, pi\n\ndef samples(hz):\n    return [round(cos(2*pi*hz*n/4000), 6) + 0.0\n            for n in range(8)]\n\nprint(samples(3000))\nprint(samples(3000) == samples(1000))",
    "[1.0, 0.0, -1.0, 0.0, 1.0, 0.0, -1.0, 0.0]\nTrue",
    "试用峰值为 1、从波峰出发的余弦波。n 是第几个采样点，n/4000 是经过的秒数。舍入后两串数完全相同，所以看到 1000 赫兹的峰还得排查更快的振动有没有混进来。"
  ],
  "ti-ultrasonic-level": [
    "seconds = 2 / 1000\ntrip = 340 * seconds\ngap = trip / 2\nprint(trip, gap, round(1 - gap, 2))",
    "0.68 0.34 0.66",
    "先把毫秒换成秒。三项依次是往返路程、探头到液面的空隙、液面到底部的高度，单位为米。最后一步假设探头距底部 1 米。"
  ],
  "ti-fixed-point-fft": [
    "peak = 100\nfor stage in range(3):\n    peak *= 2\n    print(peak)",
    "200\n400\n800",
    "每轮乘 2 撤销一次减半。最后的 800 是变换结果在原标度下的数值，换成输入电压还要知道电压刻度和变换的归一化方式。"
  ],
  "arm-biquad-state-precision": [
    "ideal = 0.3\ntenths = 3\nfor _ in range(2):\n    ideal /= 2\n    tenths //= 2\n    print(ideal, tenths / 10)",
    "0.15 0.1\n0.075 0.0",
    "右列用整数 3 表示 0.3，整除 2 只保留完整的十分之一。第二轮从 1 开始整除，结果为零。提高最后的打印精度也找不回前一轮丢掉的部分。"
  ],
  "amd-cic-decimation-contract": [
    "out_hz = 64000 // 8\ninterval_us = 1_000_000 / out_hz\nprint(out_hz, interval_us)",
    "8000 125.0",
    "一秒有一百万微秒，除以一秒的输出点数就是两点的间隔。这里只算输出节拍，实际抽取前还要处理会混进目标频段的高频成分。"
  ],
  "ni-psd-window-normalization": [
    "from math import sqrt\nbins = [2] * 5\nmean_square = sum(bins) * 0.5\nprint(mean_square, round(sqrt(mean_square), 2))",
    "5.0 2.24",
    "把每格看成一个小长方形，宽是 0.5 赫兹，高是每赫兹 2 伏平方。面积相加得到 5 伏平方，开方才得到这一段频带内的有效值。"
  ],
  "px4-innovation-gating-contract": [
    "error = 6\nfor spread in [1, 3]:\n    limit = 3 * spread\n    print(limit, abs(error) <= limit)",
    "3 False\n9 True",
    "每行先打印允许的最大偏差，再打印本次测量能否通过。abs 取绝对值，让高估和低估按同一个尺度比较。通过只说明这次没有超过门限。"
  ],
  "nxp-allan-averaging-contract": [
    "from math import sqrt\navg = [10, 12, 10]\ndiff = [b - a for a, b in zip(avg, avg[1:])]\nvar = sum(d*d for d in diff) / (2 * len(diff))\nprint(diff, var, round(sqrt(var), 2))",
    "[2, -2] 2.0 1.41",
    "zip 把相邻两段配成一对。先平方再平均能避免正负差抵消。输出依次是相邻差、艾伦方差和艾伦偏差，只有两个差值时还看不出长期稳定性。"
  ],
  "adi-sampling-jitter-budget": [
    "from math import pi\nfor hz in [100, 1000]:\n    slope = 2 * pi * hz\n    error_v = slope * 0.000001\n    print(hz, round(error_v * 1000, 2))",
    "100 0.63\n1000 6.28",
    "每行给出频率和近似误差，单位分别为赫兹、毫伏。峰值为 1 伏的正弦波在向上过零时变化最快。同样晚采一微秒，频率越高，读数就偏得越多。"
  ],
  "ti-sincos-angle-interpolation": [
    "from math import atan2, degrees\nfor x, y in [(1, 1), (-1, -1)]:\n    angle = degrees(atan2(y, x)) % 360\n    print(y / x, angle)",
    "1.0 45.0\n1.0 225.0",
    "第一列是相同的比值。第二列保留了两个分量各自的正负，先把弧度换成度，再把负角转到一圈内。实际求角只需 atan2，横坐标为零时不能照算第一列。"
  ],
  "intel-median-stream-contract": [
    "from statistics import median, mean\nfor row in [[9, 100, 11], [9, 100, 101]]:\n    print(sorted(row), median(row), mean(row))",
    "[9, 11, 100] 11 40\n[9, 100, 101] 100 70",
    "每行显示排好序的三笔数、中间值和平均值。第一组只混进一个大数，中间值还落在正常范围。第二组有两个大数，连中间值也被带高了。"
  ],
  "microchip-lockin-continuity": [
    "x = [1, -1] * 3\nreset = [1, -1, 1] * 2\nfor ref in [x, reset]:\n    p = [a*b for a, b in zip(x, ref)]\n    print(p, sum(p) / len(p))",
    "[1, 1, 1, 1, 1, 1] 1.0\n[1, 1, 1, -1, -1, -1] 0.0",
    "上行参考跟着输入交替变号。下行每三笔从正号重新开始，第四笔起方向全反。平均值变成零，输入却从未消失。"
  ],
  "adi-interleaving-randomization": [
    "offsets = [1, -1] * 3\nreadings = [100 + d for d in offsets]\nprint(readings, sum(readings) / len(readings))",
    "[101, 99, 101, 99, 101, 99] 100.0",
    "平均值恰好正确，但按时间排开就能看出每两点重复一次。先用恒定输入分别检查两路偏差，再判断频谱中的起伏是否来自被测物体。"
  ],
  "ti-dtmf-validation-contract": [
    "low = {697, 770, 852, 941}\nhigh = {1209, 1336, 1477, 1633}\nfor a, b in [(697, 770), (697, 1209)]:\n    print(a, b, a in low and b in high)",
    "697 770 False\n697 1209 True",
    "假设频率从小到大排列，而且正好落在标称值。第一对都在低频组，第二对才有一行一列。实际录音还有频率偏差和持续时间要求，这个判断只检查分组。"
  ],
  "ti-aec-double-talk-freeze": [
    "mic = 8\necho = 3\nprint(mic - echo, mic)",
    "5 8",
    "左边保留旧模型继续扣除回声，右边直接输出麦克风读数。若房间声学条件已经改变，旧估计也会有误，剩下的 5 仍可能混有回声。"
  ],
  "adi-rational-src-phase-contract": [
    "carry = 0\ncounts = []\nfor _ in range(8):\n    count, carry = divmod(carry + 3, 2)\n    counts.append(count)\nprint(counts, sum(counts))",
    "[1, 2, 1, 2, 1, 2, 1, 2] 12",
    "每笔输入增加三个半点，divmod 把整点数和余下的半点分开，余量带到下一轮。这里从零余量起算，只排输出数量，真正的波形还要靠滤波计算。"
  ],
  "adi-vibration-velocity-band": [
    "from math import pi\nfor hz in [10, 100]:\n    velocity = 1 / (2 * pi * hz)\n    print(hz, round(velocity * 1000, 2))",
    "10 15.92\n100 1.59",
    "第二列是速度峰值，乘 1000 把米每秒换成毫米每秒。加速度峰值相同，频率高十倍，速度峰值只有十分之一。这条换算针对单个稳定正弦分量。"
  ],
  "scipy-forward-backward-contract": [
    "gain = 0.8\nprint(gain, round(gain * gain, 2))",
    "0.8 0.64",
    "把目标频率的输入峰值设为 1，第一次剩 0.8，第二次只保留这 0.8 的八成。长记录的中段可以这样估算，首尾还会受边界处理影响。"
  ],
  "ni-order-angle-resampling": [
    "for rpm in [600, 1200]:\n    turns = rpm / 60\n    hz = 3 * turns\n    print(turns, hz, hz / turns)",
    "10.0 30.0 3.0\n20.0 60.0 3.0",
    "三列依次是每秒转数、每秒冲击次数、每转冲击次数。最后一列就是阶次。只有冲击跟随转轴同步重复时，才期望它在变速过程中保持不变。"
  ],
  "mathworks-fft-block-convolution": [
    "x = [1, 2, 3, 4]\nh = [1, 1, 1]\ny = [0] * (len(x) + len(h) - 1)\nfor i, a in enumerate(x):\n    for j, b in enumerate(h):\n        y[i+j] += a * b\nprint(y)",
    "[1, 3, 6, 9, 7, 4]",
    "用 1 到 4 作输入，三个系数都取 1。每个输入分别加到当前位置和后面两个位置。最后的 4 写到第六格，所以只留四格会丢掉尾部。"
  ],
  "ni-frf-coherence-acceptance": [
    "x = [1, 2, 3]\ny = [2*a for a in x]\nprint([b/a for a, b in zip(x, y)])",
    "[2.0, 2.0, 2.0]",
    "假设直通时三次输入的峰值分别为 1、2、3 伏。每次输出除以输入都等于 2，比例稳定却偏离期望的 1。这段代码检查增益，相干度还需用多段频谱估计。"
  ],
  "arm-fir-q15-headroom": [
    "scale = 2**15\nterm = round(0.6 * scale)\ntotal = term + term\nprint(total, scale - 1, total > scale - 1)",
    "39322 32767 True",
    "把乘积换到小数点后 15 位的整数刻度。每项约为 19661，相加已经超过最大正码 32767。Python 可以保留这个和，写回 16 位有符号结果前要另行处理越界。"
  ],
  "adi-static-tilt-calibration": [
    "up, down = 1.06, -0.98\nbias = (up + down) / 2\nscale = (up - down) / 2\nprint(round(bias, 2), scale)",
    "0.04 1.02",
    "上下翻转时，重力在这根轴上的方向反过来，固定偏移仍朝同一边。第一项给出以重力加速度为单位的偏移，第二项给出相对理想读数的比例。转动过程中不要拿这两点做校准。"
  ],
  "ti-eqep-speed-freshness": [
    "last_period_ms = 10\nage_ms = 80\nprint(age_ms / last_period_ms)",
    "8.0",
    "上次两个脉冲相隔 10 毫秒，已经等了相当于八个旧间隔的时间。这个比值只衡量数据有多旧，不能据此区分转速变慢、停转或信号中断。"
  ],
  "mathworks-bearing-envelope-band": [
    "gap_ms = 1000 / 20\ncycle_ms = 1000 / 2000\nprint(gap_ms, cycle_ms)",
    "50.0 0.5",
    "假设冲击等间隔出现。每隔 50 毫秒被敲一下，每次震起来后每 0.5 毫秒完成一次快振动。后一个数字只表示快振动周期，不能判断它能持续多久。"
  ],
  "adi-harmonic-gain-compensation": [
    "base = 0.9\nthird = 0.6\nprint(round(base / base, 3), round(third / base, 3))",
    "1.0 0.667",
    "假设输入的基波和三倍频分量峰值都为 1。用同一系数补偿，基波恢复到 1，三倍频仍少了约三分之一。这里比较峰值，未校正时间上的错位。"
  ],
  "arm-q15-biquad-unit-pole": [
    "for factor in [0.99, 1.0]:\n    y = 1.0\n    for _ in range(100):\n        y *= factor\n    print(factor, round(y, 3))",
    "0.99 0.366\n1.0 1.0",
    "每次把上次结果乘以反馈系数，连续做一百次。系数为 1 时初值一直保留。这里用浮点数演示有效系数的差异，实际硬件的定点编码和舍入需另算。"
  ],
  "two-point-calibration-generation": [
    "raw = 60\nfor zero, span in [(10, 2), (20, 4), (10, 4)]:\n    print((raw - zero) / span)",
    "25.0\n10.0\n12.5",
    "前两行各用完整的一套参数，第三行混用了旧零点和新除数。12.5 看起来也像正常数据，所以要核对两个参数是否取自同一个版本。"
  ],
  "beckhoff-el5131-timestamp-epoch": [
    "before, now = 250, 4\nelapsed = (now - before) % 256\nprint(elapsed, elapsed + 256)",
    "10 266",
    "百分号取除以 256 的余数。计数器每走 256 拍就回到原值，因此 10 拍和 266 拍都能从 250 走到 4。需要先确认两次读取间隔小于一圈。"
  ],
  "st-fmac-fir-output-age": [
    "for ready in [12, 11]:\n    used = next(t for t in [10, 30, 50] if t >= ready)\n    print(ready, used, used - ready)",
    "12 30 18\n11 30 19",
    "三列依次是算完、取走和等候的微秒数。next 找到算完后第一个能取数的时刻。提早一微秒算完仍然要到 30 微秒才取走，实际使用的数据没有变新。"
  ]
}
;

  function make(tag,text='',cls=''){
    const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;
  }
  /** 返回可更新代码与参考输出的面板。保留用户的键盘焦点，切换条件时重置复制状态。 */
  function notebook(host){
    const row=make('div','','signal-pair'),sheet=make('div','','signal-sheet');
    const head=make('div','','signal-cap'),copy=make('button','复制代码');
    copy.type='button';
    const pre=make('pre'),code=make('code'),out=make('samp');
    const explain=make('div'),right=make('div','','signal-trace');
    head.append(make('b','Python 3 · 无需第三方库'),copy);
    pre.append(code);sheet.append(head,pre);
    right.append(make('b','示例输出'),out,explain);row.append(sheet,right);host.append(row);
    copy.onclick=async()=>{
      const before=code.textContent;
      try{
        await navigator.clipboard.writeText(before);
        if(before===code.textContent)copy.textContent='已复制';
      }catch{
        window.getSelection()?.selectAllChildren(code);copy.textContent='已选中，请复制';
      }
    };
    return ([source,result,note])=>{
      code.textContent=source;out.textContent=result;explain.textContent=note;copy.textContent='复制代码';
    };
  }

  /** 用相同的两条波比较实采与补零。只计算 40 到 60 Hz 的正频率格，
   * 直流和采样率一半的频点不在此范围。幅度分母始终是实际采到的点数。 */
  function spectrum(host){
    const options=make('div','','signal-windows');
    options.setAttribute('role','group');options.setAttribute('aria-label','改变分析的数据');
    const live=make('div','','signal-observe');live.setAttribute('aria-live','polite');
    const story=make('div'),chart=make('div','','signal-stems'),why=make('div');
    live.append(story,chart,why);host.append(options,live);
    const render=notebook(host);
    const choices=[
      ['采 100 点',100,100,'只有 50 Hz 这一格接近两路振动。两路都在影响同一个读数，不能认定只有一种振动。'],
      ['100 点补零',100,1000,'给末尾添上 900 个零，图上多出很多条线。51 Hz 仍然很高，50 和 52 Hz 两根橙线之间没有出现低谷。'],
      ['实采 1000 点',1000,1000,'两路振动这次都恰好走完整圈。50 和 52 Hz 各出现一个峰，51 Hz 落到底部。传感器要多等 0.9 秒，也要多存 900 个读数。']
    ];
    function pick(index){
      const [,count,length,comment]=choices[index];
      [...options.children].forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
      const step=1000/length;
      story.textContent='实采 '+count+' 点 ÷ 每秒 1000 点 = '+(count/1000)+' 秒。图上每格相差 1000 ÷ '+length+' = '+step+' Hz。';
      const wave=Array.from({length:count},(_,n)=>Math.cos(2*Math.PI*50*n/1000)+Math.cos(2*Math.PI*52*n/1000));
      const values=[];
      for(let hz=40;hz<=60;hz+=step){
        let re=0,im=0;
        wave.forEach((x,n)=>{
          const turn=2*Math.PI*hz*n/1000;
          re+=x*Math.cos(turn);im-=x*Math.sin(turn);
        });
        values.push([hz,2*Math.hypot(re,im)/count]);
      }
      const readings=values.filter(([hz])=>hz>=50&&hz<=52);
      chart.setAttribute('role','img');
      chart.setAttribute('aria-label','40 到 60 赫兹振幅谱，'+readings.map(([hz,v])=>hz+' 赫兹幅度 '+v.toFixed(2)).join('，'));
      chart.replaceChildren(...values.map(([hz,v])=>{
        const stem=make('i');
        stem.style.left=(4+(hz-40)*4.6)+'%';stem.style.height=(v*44)+'%';
        if(hz===50||hz===52)stem.className='key';
        return stem;
      }));
      for(const hz of [40,50,60]){
        const label=make('span',hz+' Hz');
        label.style.left=(4+(hz-40)*4.6)+'%';chart.append(label);
      }
      why.textContent=comment;
      render([`from math import cos, sin
from math import pi, hypot
n = ${count}  # 实采点数
m = ${length}  # 分析点数
step = 1000 // m
for f in range(50,53,step):
    c = s = 0
    for i in range(n):
        p = 2*pi*i/1000
        x = cos(50*p)
        x += cos(52*p)
        c += x*cos(f*p)
        s += x*sin(f*p)
    amp = 2*hypot(c,s)/n
    print(f, round(amp,2))`,
        readings.map(([hz,v])=>hz+' '+v.toFixed(2).replace(/0$/,'')).join('\n'),
        '左列是频率，右列是线的高度。先算出频率间隔 step，再逐个检查频率 f。每笔读数 x 都与这个频率的余弦、正弦分别相乘，累加到 c 和 s。hypot 把两者合成长度。这里每个频率只画正半边，所以还要乘 2 再除以实采点数。补上的零不影响求和，只让能检查的频率更密。']);
    }
    choices.forEach(([label],index)=>{
      const button=make('button',label);button.type='button';
      button.onclick=()=>pick(index);options.append(button);
    });
    pick(0);
  }

  function build(key,[title,given,answer,compare]){
    const card=make('div','','quick-proof');
    card.dataset.proof=key;
    const label=make('div','','proof-caption');
    label.append(make('span','试算'),make('b',title));
    card.append(label,make('div',given));
    // 旧缓存或图片脚本未能加载时，保留文字、程序和结果。
    const scene=window.drawSignalLesson?.(key,make);
    if(scene)card.append(scene);
    if(key==='spectrum'){
      card.append(make('div',answer,'proof-answer'));
      spectrum(card);
    }else{
      card.append(make('div',answer,'proof-answer'));
      const specimen=scripts[key]||fieldScripts[key];
      if(specimen)notebook(card)(specimen);
    }
    card.append(make('div',compare,'proof-next'));
    return card;
  }
  /** 只给正在读的专题插题。电子秤三节共用一个容器，换课时同步更换代码与输出。 */
  function attach(){
    const root=document.getElementById('knowledge-overview');
    const topic=document.querySelector('.topic-panel:not([hidden])');
    const key=topic?.dataset.topic||root.dataset.screen;
    if(!Object.hasOwn(courses,key))return;
    // 桌面目录占右栏，正文固定在左栏。把示例放进当前正文开头，避免被网格挤到文末。
    const target=topic?.querySelector('.knowledge-body:not([hidden])')||root.querySelector(':scope > :not([hidden])');
    if(!target)return;
    const old=target.querySelector(':scope > .quick-proof');
    if(old?.dataset.proof===key)return;
    old?.remove();
    const before=target.querySelector(':scope > :is(.course-route,.lesson-foot,.knowledge-body,.rv-study)');
    const card=build(key,courses[key]);
    if(key==='wave-lab')card.classList.add('wrap');
    if(topic)target.prepend(card);
    else target.insertBefore(card,before);
  }
  const main=document.querySelector('main');
  if(!main||new URLSearchParams(location.search).get('embed')==='1')return;
  if(document.getElementById('knowledge-overview')){
    // 保持公式里的正负号、近似号与读屏描述不变。所有表头使用同一量程，
    // 条形以零线为中心，方向和长度直接来自波形绘图器这一刻的带符号读数。
    const wave=main.querySelector('.course-wave');
    const caption=wave?.querySelector('.mix-caption>span');
    if(caption){
      const names=['14 Hz','6 Hz','2 Hz','合成'];
      const instrument=document.createElement('div');
      instrument.className='plot-header';
      const mode=document.createElement('span'),guide=document.createElement('span');
      instrument.append(mode,guide);
      wave.prepend(instrument);
      const unfold=wave.querySelector('.course-unfold'),frequency=wave.querySelector('.wave-frequency');
      // 表头中的小窗共享同一条时间轴和满量程。中央的点对应下方读数，
      // 左右各留 125 ms，超出原图范围的时间留空，避免把缺失数据读成零。
      const strip=document.createElement('canvas');
      strip.className='sample-strip';
      strip.setAttribute('aria-hidden','true');
      caption.parentElement.append(strip);
      const pen=strip.getContext('2d');
      const amplitude=document.getElementById('river-amplitude');
      let pending=0;
      function scheduleStrip(){
        if(!pending)pending=requestAnimationFrame(drawStrip);
      }
      function drawStrip(){
        pending=0;
        const plot=document.querySelector('.mix-plot');
        const active=caption.children.length===4&&caption.classList.contains('live-sum');
        strip.hidden=!active;
        if(!active||!plot||!amplitude||!pen)return;
        const frame=strip.getBoundingClientRect();
        if(!frame.width)return;
        const dpr=Math.min(2,devicePixelRatio||1);
        const width=Math.round(dpr*frame.width),height=Math.round(dpr*frame.height);
        if(strip.width!==width||strip.height!==height){strip.width=width;strip.height=height}
        pen.setTransform(dpr,0,0,dpr,0,0);
        pen.clearRect(0,0,frame.width,frame.height);
        const ms=Number(plot.getAttribute('aria-valuenow'));
        const a=Number(amplitude.value);
        const cols=['#267467','#af562b','#2459ac','#193553'];
        Array.from(caption.children).forEach((label,i)=>{
          const box=label.getBoundingClientRect();
          const half=Math.min(58,Math.floor(box.width/2)-3);
          if(half<1)return;
          const x=box.x-frame.x+box.width/2,y=box.y-frame.y+16;
          const col=cols[i];
          pen.fillStyle=col+'32';pen.fillRect(x-half,y,2*half,1);pen.fillRect(x-.5,y-13,1,26);
          pen.beginPath();
          let value=0;
          for(let j=-half;j<=half;j++){
            const t=ms+j*125/half;
            if(t<0||t>1000)continue;
            const p=Math.PI*t/500;
            const v=.18*Math.sin(p*14),u=.35*Math.sin(p*6),s=a*Math.sin(p*2);
            const dy=6.4*(i===0?v:i===1?u:i===2?s:v+u+s);
            if(!j)value=dy;
            pen.lineTo(x+j,y-dy);
          }
          pen.strokeStyle=col;pen.lineWidth=1.6;pen.stroke();
          pen.beginPath();pen.arc(x,y-value,3.2,0,Math.PI*2);
          pen.fillStyle=col;pen.fill();pen.strokeStyle='#fff';pen.lineWidth=1;pen.stroke();
        });
      }
      new ResizeObserver(scheduleStrip).observe(caption);
      amplitude?.addEventListener('input',scheduleStrip);
      const timePlot=document.querySelector('.mix-plot');
      if(timePlot)new MutationObserver(scheduleStrip).observe(timePlot,{attributes:true,attributeFilter:['aria-valuenow']});
      function syncMode(){
        const flat=unfold?.getAttribute('aria-pressed')==='true';
        const spectrum=!flat&&frequency?.getAttribute('aria-pressed')==='true';
        wave.dataset.lens=spectrum?'spectrum':flat?'flat':'time';
        scheduleStrip();
        mode.textContent=spectrum?'频域':flat?'分量对齐':'三路正弦波';
        guide.textContent=spectrum?'横轴是频率，线高是幅度':flat?'同一时刻，三路读数相加':'横拖任一曲线，同步读数';
      }
      function syncMeters(){
        scheduleStrip();
        if(caption.children.length!==4)return;
        Array.from(caption.children).forEach((node,i)=>{
          const n=Number(node.textContent.replace(/[=≈+\s]/g,'').replace('−','-'));
          if(!Number.isFinite(n))return;
          if(!node.dataset.band)node.dataset.band=names[i];
          // 2 Hz 上限 1.5，另两项为 0.35 与 0.18。满量程对应三项之和。
          node.style.setProperty('--relative',String(Math.min(1,Math.max(-1,n/2.03))));
        });
      }
      const state=new MutationObserver(syncMode);
      for(const el of [unfold,frequency])if(el)state.observe(el,{attributes:true,attributeFilter:['aria-pressed']});
      new MutationObserver(syncMeters).observe(caption,{childList:true,subtree:true,characterData:true});
      syncMeters();syncMode();
    }
    attach();
    document.addEventListener('learning-topic-change',attach);
    return;
  }
  const file=location.pathname.split('/').pop().replace(/\.html$/,'');
  if(file==='engineering-cases'){
    for(const article of main.querySelectorAll('article.case-study[id]')){
      const item=examples[article.id];
      if(item)article.querySelector('.case-meta')?.after(build(article.id,item));
    }
  }else if(file==='transforms'){
    for(const panel of main.querySelectorAll('section[role="tabpanel"]')){
      const item=courses[panel.id];
      if(item)panel.prepend(build(panel.id,item));
    }
  }else{
    const key=file.replace(/^notes-/,'');
    if(!Object.hasOwn(courses,key))return;
    const card=build(key,courses[key]);
    const intro=main.querySelector(':scope > :is(section,article,.lab)');
    if(intro?.classList.contains('simulation-workspace')||intro?.classList.contains('hw-intro'))intro.after(card);
    else main.insertBefore(card,intro);
  }
})();
