/* 第 1 周。每个小实验单独运行。数据均为合成样本，时间取整数微秒。
 * draw 接受本课 steps 中的一个条件，返回该条件下的图、算式和工程判断。 */
Object.assign(window.RiverWorkshops ||= {}, {
  'course-1-1': {
    title:'标定还差一点，留给调度的时间就少了一截',
    get intro(){return this.describe()},
    describe(queue=18){
      return '轴匀速 1200 转/分，锁存后通信 120 μs，再排队 '+queue+' μs。上方仪表只算运动滞后。这里再算标定残差，也就是轴停在已知角度，校正后读数仍有的偏差。两项可能同向，最坏情况要把运动滞后和覆盖整个工作区间的残差绝对值上界相加。总误差不超过 1° 就合格。';
    },
    axis:'残差上界',unit:'°',steps:[0,0.0064,0.01,0.1,0.14],initial:2,
    // 排队时间取自当前阅读会话，切换残差档位不会改变排队时间。
    draw(x,queue=18){
      // 用微度作整数比较，尤其要保留标定后连零排队都不够的情况。
      const residual=Math.round(x*1e6),left=1e6-residual;
      const wait=Math.floor(left/7200)-120;
      const motion=(120+queue)*7200,total=(motion+residual)/1e6;
      return {
        value:total.toFixed(4)+'°',label:'最坏总误差',kind:'bar',axisUnit:'°',
        lines:[['收齐时',0.864],['排队后',motion/1e6],['加上残差',total]],threshold:1,cap:1.2,
        math:'1200 × 360 ÷ 60 = 7200°/秒，每微秒转 0.0072°。通信 120 μs，再排队 '+queue+' μs，帧龄为 '+(120+queue)+' μs。仅运动滞后为 '+(motion/1e6).toFixed(4)+'°，加上残差上界 '+x+'° 得 '+total.toFixed(4)+'°。可用总时间为 '+(left/1e6)+' ÷ 0.0072 向下取整，得 '+(wait+120)+' μs。',
        explain:wait<0
          ?'即使收齐就用，误差也可能达到 1.004°。总时间比通信短 1 μs，光调任务优先级救不回来。可以缩短传输、降低最高转速或提高标定精度。'
          :'扣掉通信后最多排队 '+wait+' μs。'+(wait<queue?'当前排队还得缩短至少 '+(queue-wait)+' μs。若某次残差碰巧抵消了滞后，换个角度或反转时未必还会抵消。':motion===left?'现在恰好压线，多等 1 μs 就增加 0.0072°。':'合格，留给其余误差的余量为 '+((left-motion)/1e6).toFixed(4)+'°。')
      };
    },
    insight:'把样本中的最大残差当成全温度、全角度的保证会高估余量。先写明上界适用的工况，再用下面的程序找最后一个合格点和紧挨着的失败点。若只知道均方根误差，先补上最坏偏差的依据。',
    lang:'Python 3',
    code:`# 1° = 1_000_000 微度。逐个试整数等待时间，独立核对反算结果。
for residual in [0, 6400, 10000, 100000, 140000]:
    def error(wait):
        return 7200 * (120 + wait) + residual

    # 每微秒都多转 7200 微度，等到 139 μs 肯定已超限
    good = [t for t in range(140) if error(t) <= 1_000_000]
    if not good:
        print(residual, "微度，收齐就超限", error(0))
        continue
    last = good[-1]
    print(residual, "微度，最多等", last, "μs")
    assert error(last) <= 1_000_000 < error(last + 1)`
  },

  'course-1-2': {
    title:'九次触发，日志九行，为什么还可能少一个点？',
    intro:'每次采样触发都分配一个编号，从 0 到 8，间隔 250 μs。发送清单确认九次触发都存在。记录器按收到的顺序写文件，时间戳来自采样端。现在让同一条记录写两次，同时漏记另一条。光看文件行数、开始时刻和总时长，还能发现问题吗？',
    axis:'写入情况',unit:'',steps:['完整','漏一补一','先后调换','漏掉末行'],initial:1,
    draw(x){
      const ids={
        '完整':[0,1,2,3,4,5,6,7,8],
        '漏一补一':[0,1,1,3,4,5,6,7,8],
        '先后调换':[0,2,1,3,4,5,6,7,8],
        '漏掉末行':[0,1,2,3,4,5,6,7]
      }[x];
      const counts=Array.from({length:9},(_,i)=>ids.filter(id=>id===i).length);
      const indexOf=n=>counts.indexOf(n)<0?'无':'#'+counts.indexOf(n);
      const dt=ids.slice(1).map((id,i)=>(id-ids[i])*250);
      const explanation={
        '完整':'每个编号恰好一次，时间也单调。只能证明这批编号和间隔符合约定，数值有没有失真还要另查。',
        '漏一补一':'250 μs 被写了两次，500 μs 消失了。间隔 0 和 500 μs 的平均值仍是 250 μs。只比较平均采样率，这一对异常会互相抵消。',
        '先后调换':'编号一个都没少。先看到 500 μs，随后退回 250 μs。若读文件后立即排序，时间轴看似完好，却丢掉了记录乱序的证据。',
        '漏掉末行':'相邻差没有异常。只有把最后一行 1750 μs 与发送清单中的 2000 μs 比较，才知道尾部少了 #8。没有清单时不能断言它丢失了。'
      }[x];
      return {
        value:counts.filter(n=>n>0).length+' / 9',label:'不同触发数',
        kind:'flow',lines:[['文件',ids.length+' 行'],['缺号',indexOf(0)],['重复',indexOf(2)],['时间倒退',dt.some(d=>d<0)?'有':'无']],
        math:'前四行编号 '+ids.slice(0,4).join('、')+'，乘 250 得 '+ids.slice(0,4).map(id=>id*250).join('、')+' μs。后一行减前一行，依次得 '+dt.slice(0,3).join('、')+' μs。末行对应 '+ids[ids.length-1]*250+' μs。',
        explain:explanation
      };
    },
    insight:'先保留原行号。用 Counter 按编号计出现次数，再用 zip 把原序列与去掉第一行的序列配对。前者查覆盖，后者查先后。遇到编号回绕或设备重启，要先按批次分开，否则下一轮的 #0 也会被报成重复。',
    lang:'Python 3',
    code:`from collections import Counter

def inspect(rows):
    # 每行是一对整数 (触发编号, 采样时间戳)，保留记录器的写入顺序
    seen = Counter(seq for seq, stamp in rows)
    absent = [i for i in range(9) if seen[i] == 0]
    repeats = [i for i, n in seen.items() if n > 1]
    print("缺号", absent, "重复", repeats)
    # 第一个间隔连接第 1、2 行，从右端点第 2 行开始标
    for row, (a, b) in enumerate(zip(rows, rows[1:]), start=2):
        gap = b[1] - a[1]  # 按时间戳计算，编号连续也可能有异常间隔
        if gap != 250:
            print("第", row - 1, "到", row, "行", gap, "μs")

sent = [(i, i * 250) for i in range(9)]
inspect([sent[i] for i in [0, 1, 1, 3, 4, 5, 6, 7, 8]])
inspect([sent[i] for i in [0, 2, 1, 3, 4, 5, 6, 7, 8]])
inspect(sent[:-1])`
  },

  'course-1-3': {
    title:'第 11 拍已经读出 2，为什么界面还得显示旧值？',
    intro:'设寄存器上次确认的值为 7。只截取本课已对齐的一段读应答，每个控制周期积累 1 位。依次接收 3 位回显与起始、8 位数据、4 位循环冗余校验（CRC）和 1 位停止。位置走另一条判定路径，这次位置 1237 已通过自身校验且设备无错误。观察两个值各自何时能更新。',
    axis:'应答进度',unit:'',steps:['数据齐','校验齐','正常结束','校验受损'],initial:0,
    draw(x){
      const n={'数据齐':11,'校验齐':15,'正常结束':16,'校验受损':16}[x];
      const bad=x==='校验受损',accept=n===16&&!bad;
      return {
        value:accept?'2':'7',label:'最后确认的寄存器值',kind:'flow',
        lines:[['位置','1237'],['候选字节','2'],['读校验',n<15?'待收':bad?'不符':'相符'],['读事务',n<16?'未结束':bad?'拒收':'提交']],
        math:'总长 3 + 8 + 4 + 1 = 16 位。第 '+n+' 拍已收 101 ｜ 00000010'+(n>=15?' ｜ '+(bad?'1000':'1001'):'')+(n===16?' ｜ 0':'')+'。数据从高位开始，唯一的 1 在倒数第 2 位，权重为 2。'+(n<16?'剩 '+(16-n)+' 位。':'已收齐。'),
        explain:n===11?'此时只能在临时变量中解出 2。若现在通知上层，后面四位即使证明数据损坏，基于 2 发出的动作也可能无法撤销。':n===15?'这个字节的预期校验是 1001，已经对上。结束标记还没到，若线路停在这里，读事务必须留在等待状态并有超时出口。':bad?'这次收到了 1000，与预期 1001 差一位。结束标记只证明这段到头了。保留旧值 7 并上报读失败，同时保留本次独立合格的位置。':'校验和停止位都符合约定，这时才把临时值 2 连同成功状态一起交给界面。位置通道无需为这个字节多等。'
      };
    },
    insight:'给已有解析器补一个截断测试。把同一条合法应答从每一位截断一次，所有短前缀都不能产生提交事件。再翻转校验或停止位，确认错误和未完成有不同出口。下面用已知向量测试提交时机，只适用于本课这个字节。',
    lang:'Python 3',
    code:`# 已知向量的校验值来自本课逐位计算，只测试状态推进
def observe(bits):
    if len(bits) < 16:
        return "等待", 7
    if len(bits) != 16 or bits[:3] != "101" or bits[-1] != "0":
        return "边界错", 7
    if bits[3:11] != "00000010":
        raise ValueError("请先提供新字节的校验向量")
    if bits[11:15] != "1001":
        return "校验错", 7
    return "提交", int(bits[3:11], 2)

reply = "101" + "00000010" + "1001" + "0"
for n in range(16):
    assert observe(reply[:n]) == ("等待", 7)
for bits in [reply, reply[:11] + "10000", reply[:15] + "1"]:
    print(observe(bits))`,
    quiz:{
      prompt:'换一次读取。位置单帧的校验正确，设备错误位 nE 为 0（设备报错）。寄存器应答完整，独立校验与结束标记都正确。按这两条规则，更新哪一项？',
      choices:['位置和寄存器','仅寄存器','两项都保留旧值'],correct:1,
      feedback:['校验正确说明当前位串通过检查，里面恰好带着设备报错的状态。','位置值不可信，保留旧位置并标记本次无效。寄存器应答有自己的有效性证据。','位置报错只控制这次测量的提交。题目没有指出读事务失败，不能丢掉合格应答。'],back:'workshop'
    }
  },
  'course-1-4': {
    title:'同一帧能连续用几拍，取决于第一次读它的时刻',
    intro:'沿用第 102 帧。它在 12000 μs 采样，这次提前到 12420 μs 收齐并写入缓存。轴匀速 1200 转/分，允许滞后 5°，数据年龄不得超过 500 μs。控制任务每 25 μs 读一次，第一次可能恰好赶上写完，也可能等一段时间。假设没有新帧覆盖，观察最后一次能用的读数。',
    axis:'首次读取前等待',unit:'μs',steps:[0,5,6,20,25],initial:1,
    draw(wait){
      const first=420+wait;
      const count=1+Math.floor((500-first)/25);
      const last=first+(count-1)*25;
      return {
        value:count+' 次',label:'可连续取用',kind:'bar',axisUnit:'μs',threshold:500,cap:535,
        lines:[['写入',420],['首读',first],['末次合格',last],['首次过期',last+25]],
        math:'按角度最多允许 5 × 10⁶ ÷ 7200 ≈ 694.4 μs，取更严的 500 μs。首读年龄为 420 + '+wait+' = '+first+' μs。剩下 '+(500-first)+' μs，可走 '+(count-1)+' 个完整的 25 μs 周期，加上首读共 '+count+' 次。',
        explain:'各次读取的年龄依次为 '+Array.from({length:count},(_,i)=>first+25*i).join('、')+' μs。下一拍是 '+(last+25)+' μs，已过期。'+(wait===5?'第 4 拍正好压线。把首次等待拨到 6 μs，看同样的控制周期怎样少用一拍。':wait===6?'首读仅晚了 1 μs，原来的第 4 拍就从 500 变成了 501 μs。':'第 102 帧的最晚使用时刻始终是 12500 μs，读取次数不会改变它。')
      };
    },
    insight:'记录每次控制任务实际取值的时间，连同缓存里的采样时间一起导出。若连续读取同一编号时年龄不变，先查代码是否错误地把每次读取当成一次新采样。取用和更新在同一时刻时，还得约定谁先执行。',
    lang:'Python 3',
    code:`def usable_times(sample, received, wait, period, limit):
    # 所有时刻均来自同一时钟。先写完缓存，再允许读取
    if received < sample or wait < 0 or period <= 0:
        raise ValueError("时序或周期非法")
    first = received + wait
    last = sample + limit
    # range 不包含右端，整数微秒下加 1 才能覆盖恰好压线的读数
    return list(range(first, last + 1, period))

for wait in [5, 6, 81]:
    reads = usable_times(12000, 12420, wait, 25, 500)
    print(wait, "μs 后开始", reads, "共", len(reads), "次")
assert usable_times(12000, 12420, 81, 25, 500) == []`,
    quiz:{
      prompt:'另一帧采样时刻为 8000 μs，收到时为 8420 μs，第一次在 8440 μs 读，之后每 30 μs 读一次。只有 500 μs 年龄限制，等于上限可用，期间没有新帧。共能用几次？',
      choices:['2 次','3 次','17 次'],correct:1,
      feedback:['剩余 60 μs 足够再走两个周期，还得加上第一次读取。','8440、8470、8500 μs 都可用。下一次 8530 μs 已超过截止时刻。','从收齐时重新计满 500 μs 会延长有效期。通信已花掉其中 420 μs。'],back:'workshop'
    }
  },

  'course-1-5': {
    title:'上一次对时的结果，多久以后就不够用了？',
    intro:'发送钟采样读数 10800 μs，接收钟收齐读数 10200 μs。上次看同一个同步沿，测得发送钟读数比接收钟大 800 μs，初始偏差最多 ±5 μs。现在放宽两钟同速的假设，规定相对偏移每过一秒最多再变 10 μs。固定这对读数，换一个距上次对时的时长，判断能否保证不超过 220 μs。',
    axis:'距对时',unit:'秒',steps:[0.5,1,1.5,2,3],initial:2,
    draw(t){
      const err=5+10*t,lo=200-err,hi=200+err;
      return {
        value:hi<=220?'确定及时':'不能确认',label:'对时证据',kind:'bar',axisUnit:'μs',
        lines:[['最小年龄',lo],['中心估计',200],['最大年龄',hi]],threshold:220,cap:245,
        math:'先把采样读数换到接收钟，10800 − 800 = 10000 μs。中心年龄 10200 − 10000 = 200 μs。偏移误差上界为 5 + 10 × '+t+' = '+err+' μs，所以年龄在 '+lo+'～'+hi+' μs 之间。',
        explain:hi<=220?'即使采样实际比估计早 '+err+' μs，年龄也只有 '+hi+' μs。'+(hi===220?'恰好用尽 20 μs 余量。下次对时若再晚一点，这对读数就不能保证及时。':'在这组读数下，还能承受 '+(220-hi)+' μs 的额外不确定性。'):'年龄区间跨过 220 μs。同样的读数既可能及时，也可能超时。若控制要求保证及时，就暂停使用并请求重新对时。日志应记为时钟证据不足，不能直接判为链路变慢。'
      };
    },
    insight:'反推允许的同步间隔。给定中心年龄 200 μs，初始误差占 5 μs，最多还能漂移 15 μs，按每秒 10 μs 算只能撑 1.5 秒。若中心年龄偶尔更大，要用其上界重新算。记录同步批次和距对时的时间，重放时才能复现当时的判断。',
    lang:'Python 3',
    code:`def decide(sender, receiver, since_sync_ms, limit=220):
    center = receiver - sender + 800
    # 误差上界向上取整，以免只过了 1 ms 就被当成没有漂移
    error = 5 + (10 * since_sync_ms + 999) // 1000
    lo, hi = center - error, center + error
    if hi < 0:
        return lo, hi, "检查对时与时间戳"
    if lo > limit:
        return lo, hi, "确定超时"
    return lo, hi, "确定及时" if hi <= limit else "不能确认"

for elapsed in [1000, 1500, 1501, 2000]:
    print(elapsed, decide(10800, 10200, elapsed))
print(decide(10800, 10250, 1000))`,
    quiz:{
      prompt:'下一批数据的中心年龄为 208 μs，时限 220 μs，初始偏差最多 ±4 μs，相对偏移每秒最多再变 8 μs。等于时限允许使用。最多隔多久对时一次还能保证及时？',
      choices:['1.5 秒','2 秒','1 秒'],correct:2,
      feedback:['12 μs 余量还得先扣去初始误差。1.5 秒后上界会到 224 μs。','两秒内可能增加 16 μs 偏差，再加初始 4 μs，上界为 228 μs。','(220 − 208 − 4) ÷ 8 = 1 秒。此时最坏年龄为 220 μs。'],back:'workshop'
    }
  },

  'course-1-6': {
    title:'把“收下了”和“控制能用”写成两列验收结果',
    intro:'五帧回放到第 102 帧之前，最近接收的是第 100 帧，采样于 10000 μs。第 99 帧乱序，第 101 帧校验失败，都没改写缓存。第 102 帧采样于 12000 μs，内容和顺序正确。用同一只钟，收到即读。接收允许 1000 μs，控制还要求匀速 600 转/分时滞后不超过 1°。试着找到两个结论第一次分开的时刻。',
    axis:'第 102 帧传输',unit:'μs',steps:[200,277,278,1000,1001,2000],initial:2,
    draw(delay){
      const accepted=delay<=1000,stored=accepted?102:100;
      const stamp=accepted?12000:10000,now=12000+delay,age=now-stamp;
      const angle=(age*3600/1e6).toFixed(4),usable=age<=277;
      return {
        value:usable?'允许':'禁止',label:'控制取用',kind:'flow',
        lines:[['接收',accepted?'收下':'超时'],['缓存','#'+stored],['年龄',age+' μs'],['控制',usable?'可用':'无效']],
        math:'收齐时刻 12000 + '+delay+' = '+now+' μs。缓存年龄 '+now+' − '+stamp+' = '+age+' μs。每微秒转 600 × 6 ÷ 10⁶ = 0.0036°，滞后 '+age+' × 0.0036 = '+angle+'°。',
        explain:!accepted?'第 102 帧超时，先前的 #100 仍在缓存。它比这次候选早采了 2000 μs。拒收只保住了最后确认的数值，没保住它的时效。第 103 帧到达后再独立判断。':usable?'两条限制都满足。1 ÷ 0.0036 ≈ 277.78 μs，按整微秒计最后能用的是 277 μs。比较 277 与 278 μs，检查控制结果。':'接收端可以记下 #102 供诊断。控制端的年龄上限取整后是 277 μs，当前已超过。若先把角度保留两位再判断，278 μs 的 1.0008° 会显示成合格的 1.00°。'
      };
    },
    insight:'试验报告至少保留输入序号、接收结论、缓存序号、缓存年龄和控制决定。按顺序比较，先找第一列偏离预期的地方。若缓存编号正确而控制结果错了，就集中查取值时刻、角度单位和舍入顺序。下一周再把调度等待加回这条时间线。',
    lang:'Python 3',
    code:`# 100、99、101 已回放完。把第 102 帧的两道边界写成独立预期
cases = [
    # 传输时间，预期收下，缓存编号，缓存年龄，预期可用
    (277, True, 102, 277, True),
    (278, True, 102, 278, False),
    (1000, True, 102, 1000, False),
    (1001, False, 100, 3001, False),
]
for delay, *expected in cases:
    accepted = delay <= 1000
    seq, stamp = (102, 12000) if accepted else (100, 10000)
    age = 12000 + delay - stamp
    usable = 0 <= age <= 1000 and 3600 * age <= 1_000_000
    actual = [accepted, seq, age, usable]
    print(delay, actual)
    assert actual == expected, (delay, actual, expected)`,
    quiz:{
      prompt:'换成 900 转/分，接收上限仍为 1000 μs，控制上限仍为 1°。第 102 帧传输 180 μs，接收后又等 6 μs 再取用。各项校验都合格，期间没有新帧。该怎么判？',
      choices:['收下，但这次控制不可用','收下且控制可用','接收时就拒绝'],correct:0,
      feedback:['传输 180 μs 合格。读时年龄 186 μs，滞后 5400 × 186 ÷ 10⁶ = 1.0044°，超过控制上限。','只算传输能得到 0.972°，还得计入排队期间转过的 0.0324°。','接收上限为 1000 μs。控制任务后来排了队，不会追溯改变接收时的判定。'],back:'workshop'
    }
  }
});

// 第 2 周 · 采样到交付。全部为可复算的教学记录，每个 Python 片段都能单独运行。
Object.assign(window.RiverWorkshops ||= {},{
  'course-2-1':{
    title:'首帧多占了 1 ms，第几帧能追回来？',
    intro:'同一时钟下每 1 000 μs 到一帧。第一帧连同初始化共用 2 000 μs，此后每帧耗时相同。按顺序处理，任务不中断。图里只画从到达到开工之间的等待。从第 2 帧开始，试着让第 5 帧一到就能开工。',
    axis:'后续单帧耗时', unit:'μs', steps:[600,666,667,750,1000,1100], initial:3,
    draw(x){
      // 第 2 帧已经欠下 1 000 μs。其后的每个间隔至多消化一个周期的余量。
      const waits=[0,1000];
      while(waits.length<5) waits.push(Math.max(0,waits[waits.length-1]+x-1000));
      const slack=1000-x;
      const cleared=slack>0?2+Math.ceil(1000/slack):null;
      return {
        kind:'bar', lines:waits.map((w,i)=>['第 '+(i+1)+' 帧',w]), axisUnit:'μs', cap:1400,
        value:waits[4]+' μs',label:'第 5 帧等待',
        math:'第 2 帧等 2 000 − 1 000 = 1 000 μs。到第 5 帧有 3 个间隔，等待 = max(0, 1 000 + 3 × ('+x+' − 1 000)) = '+waits[4]+' μs。',
        explain:slack>0
          ? '每个间隔能追回 '+slack+' μs。1 000 ÷ '+slack+' 向上取整是 '+(cleared-2)+'，第 '+cleared+' 帧才首次恢复零等待。'+(cleared<=5?'空闲时间不能攒到下一帧。':'继续按这个节奏输入，就能核对恢复帧号。')
          : slack===0?'后面每帧恰好占满一个周期。队列没再变长，但从第 2 帧起，所有帧都得先等 1 000 μs。':'每个周期又多欠 '+(-slack)+' μs。即使把初始化挪出采样任务，等待仍会增长。'
      };
    },
    insight:'把 666 和 667 μs 各跑一遍。要在第 5 帧前消化 1 000 μs，三个间隔每个至少要空出 333⅓ μs。按整数微秒做预算，上限要向下取整。检查真实日志时，先找一次长耗时，再逐帧核对等待是否按预计速度下降。',
    lang:'Python 3',
    code:`# 输入为两次到达之间的间隔，以及前一帧的执行时间，单位 μs。
for cost in (666, 667, 750, 1000, 1100):
    waits = [0]
    for prev in (2000, cost, cost, cost):
        waits.append(max(0, waits[-1] + prev - 1000))
    # 第 5 帧在 4000 μs 到达，响应还要加上自身的执行时间。
    print(cost, waits, "第 5 帧交付", 4000 + waits[-1] + cost)`,
    quiz:{
      prompt:'仍每 1 000 μs 到一帧。首帧耗时 1 600 μs，其余均为 800 μs。哪一帧最先恢复零等待？',
      choices:['第 4 帧','第 5 帧','第 6 帧'], correct:1,
      feedback:['到第 2 帧才开始消化积压，第 4 帧还欠 200 μs。','第 2～5 帧依次等 600、400、200、0 μs。','第 5 帧到达时上一帧正好结束，同刻即可开工。'],back:'workshop'
    }
  },
  'course-2-2':{
    title:'队列多留一个位置，准时交付反而少了多少帧？',
    intro:'把采样延长到 100 帧，间隔 1 000 μs，每帧串行处理 1 500 μs。从到达到处理结束最多允许 4 000 μs，恰好到点算通过。另有一个执行位，同刻先释放，等待区满就丢新帧。已接收的帧即使迟到也会做完。比较 1 个和 2 个等待位。',
    axis:'等待位',unit:'个',steps:[0,1,2,3,33],initial:2,
    draw(k){
      // 固定耗时、无抢占。剩余工时向上除以单帧耗时，等于尚未完成的帧数。
      let free=0, dropped=0, late=0, longest=0, first=0;
      for(let i=0;i<100;i++){
        const t=i*1000, work=Math.max(0,free-t);
        if(work>k*1500){dropped++; if(!first) first=i+1; continue;}
        const response=work+1500;
        free=t+response;
        longest=Math.max(longest,response);
        if(response>4000) late++;
      }
      const good=100-dropped-late;
      return {kind:'bar',lines:[['准时完成',good],['超时完成',late],['入口丢弃',dropped]],axisUnit:'帧',cap:100,
        value:good+' / 100',label:'准时交付',
        math:'准时最多可等 4 000 − 1 500 = 2 500 μs。本轮最长等待 '+(longest-1500)+' μs。100 − '+dropped+' 次丢弃 − '+late+' 次超时 = '+good+' 帧准时。',
        explain:(first?'第 '+first+' 帧首次被丢弃。':'这批 100 帧全收下了。')+(k===0?'没有等待位，任务忙时到达的帧直接丢弃。在本例里恰好隔一帧接一帧。':k===1?'第 5 帧到达时第 3 帧还在执行，第 4 帧已占等待位。丢掉第 5 帧也就没有为它花掉后面的计算时间。':'第 7 帧在 6 000 μs 到达，前面还有 3 000 μs 的工作。等它做完已经用去 4 500 μs，多留的空间允许这种过期任务继续占用处理器。')
      };
    },
    insight:'把到达时尚未做完的工作量记作 W。每帧固定耗时 1 500 μs 时，W ÷ 1 500 向上取整就是未完成数。若允许丢旧数据，可在入口再检查 W + 1 500 是否超时，另记主动拒收数。归档要求逐帧完整时，应改处理吞吐或采样节奏，再核对缺号。',
    lang:'Python 3',
    code:`# 只在每帧耗时相同且无抢占时，才能用剩余工时代替队列。
def replay(slots, check_deadline):
    free = full = refused = late = 0
    for t in range(0, 100000, 1000):
        work = max(0, free - t)
        if work > slots * 1500:
            full += 1
        elif check_deadline and work + 1500 > 4000:
            refused += 1
        else:
            free = t + work + 1500
            late += int(free - t > 4000)
    return 100 - full - refused - late, full, refused, late

# 依次输出准时、队满、提前拒收、超时四种帧数。
for k in (0, 1, 2, 3, 33):
    print(k, replay(k, False), replay(k, True))`,
    quiz:{
      prompt:'改为 2 个等待位、每帧 900 μs、时限 2 000 μs。到达时还要做 1 200 μs 才能轮到新帧。只按容量接收会怎样？',
      choices:['队满拒绝','接下且准时','接下但超时'],correct:2,
      feedback:['还有 2 帧没做完，其中 1 帧在执行，等待区还空 1 位。','1 200 μs 只算了等待，别漏掉自己的 900 μs。','未完成数是 2，小于总容量 3。响应时间为 2 100 μs，超过时限 100 μs。'],back:'workshop'
    }
  },
  'course-2-3':{
    title:'复制只花 1.2 ms，为什么仍保不住原帧？',
    intro:'直接存储器访问（DMA）每 4 000 μs 写满一块，按甲、乙、甲循环。把甲区写完的瞬间定为 0，此后硬件写乙区。任务等到处理器空闲才复制甲区。复制全程占 1 200 μs，期间源区不能被改写。移动开工时刻，找出最晚能开工的那一微秒。',
    axis:'等到开工',unit:'μs',steps:[200,2000,2799,2800,3100,6800],initial:3,
    draw(wait){
      const end=wait+1200, margin=4000-end;
      const buffers=Math.floor(end/4000)+2;
      return {kind:'bar',axisUnit:'μs',lines:[['等待结束',wait],['复制结束',end],['甲区重写',4000]],threshold:4000,cap:8000,
        label:'双缓冲时间余量', value:margin+' μs',
        math:'复制结束 = '+wait+' + 1 200 = '+end+' μs。甲区可独占 4 000 μs，余量 = 4 000 − '+end+' = '+margin+' μs。',
        explain:(margin>0?'副本先完成。即使任务晚些再取，也能从独占副本读到原帧。':margin===0?'复制结束与重写开始同刻，日志无法分辨最后一次读与第一次写的先后。保守判定无法保证完整。':wait>=4000?'开工时甲区已被硬件重新占用。通知里即便保留着原地址，也取不回旧数据。':'复制过程中硬件已经开始回写。复制结果可能混有两次采样，事后检查版本最多能拒绝交付。')+'固定这次等待和复制时长，循环缓冲至少要 '+buffers+' 块。'
      };
    },
    insight:'N 块轮转时，当前块写满后还有 N − 1 块可写，所以要求 (N − 1) × 4 000 严格大于等待加复制时长。实际测量需记录写满、开始复制、复制结束和再次启写四个时刻。若积压持续增大，再多一块也只能多争取一个周期。',
    lang:'Python 3',
    code:`# 从写满算起。把最坏等待、复制耗时和测量误差一起计入。
def required(wait, copy, guard, period=4000):
    span = wait + copy + guard
    blocks = span // period + 2
    return blocks, (blocks - 1) * period - span

for wait in (2799, 2800, 6800):
    print(wait, "块数与余量", required(wait, 1200, 0))
    print(wait, "再留 10 μs", required(wait, 1200, 10))`,
    quiz:{
      prompt:'每块写 3 ms，等 4 ms 才开工，复制再用 2 ms。同刻先后未知，至少要几块轮转？',
      choices:['4 块','3 块','2 块'],correct:0,
      feedback:['4 块能独占 9 ms，给 6 ms 的等待和复制留下 3 ms。','3 块只有 6 ms，恰好撞上回写边界。','2 块只给 3 ms，连开工都赶不上。'],back:'workshop'
    }
  },
  'course-2-4':{
    title:'把增益切换向前“搬”了几拍？',
    intro:'第 5 拍开始，增益从第 7 版的 1 mV/格切到第 8 版的 2 mV/格。用恒定的 6 格输入做对照。记录已带采样拍号，但换算任务要晚几拍才运行。假如它总读运行当时的全局增益，哪几帧会被算高？图里按采样拍号画出多算的电压。',
    axis:'换算滞后',unit:'拍',steps:[0,1,2,3,4],initial:2,
    draw(lag){
      // 以原采样拍为横向对照依据，同拍更新在采样与换算前生效。
      const gain=t=>t>=5?2:1;
      const errors=[1,2,3,4,5].map(t=>['第 '+t+' 拍',6*(gain(t+lag)-gain(t))]);
      const count=errors.filter(([,v])=>v!==0).length;
      const t=lag?5-lag:5;
      return {kind:'bar',lines:errors,cap:6,axisUnit:'mV',value:count+' 帧',label:'错用增益',
        math:'第 '+t+' 拍采样，第 '+(t+lag)+' 拍换算。应为 6 × '+gain(t)+' = '+6*gain(t)+' mV。读全局值算到 6 × 2 = 12 mV，多算 '+6*(2-gain(t))+' mV。',
        explain:lag?'按采样时间重排，错误的换算值从第 '+t+' 拍就升到 12 mV，比约定提前 '+lag+' 拍。图中这几拍各多出 6 mV。增加队列延迟，事后按采样时刻重画的台阶反而更早。原始读数没有变化，先查换算依据。':'同步换算时两种做法读到同一版，恰好都算对。把滞后改为 1 拍，专看切换前最后一帧。'
      };
    },
    insight:'每帧保留原始值和采样时生效的版本，再用不可变的版本表复算。若历史参数会被覆盖，随帧保存实际系数。把输入改成 0 格，比较数值看不出差异，比较版本仍能抓到错配。拿这样的序列做频谱分析前，先按版本标出切换点。',
    lang:'Python 3',
    code:`# 采样时保存的版本不随换算延迟变化。
gain = {7: 1, 8: 2}
records = [(1, 7), (2, 7), (3, 7), (4, 7), (5, 8)]
lag = 2
for raw in (6, 0):
    for tick, saved in records:
        live = 8 if tick + lag >= 5 else 7
        expected = raw * gain[saved]
        actual = raw * gain[live]
        if live != saved:
            print("采样拍", tick, "原值", raw, "误差", actual - expected, "mV")`,
    quiz:{
      prompt:'第 8 拍起增益从 3 降到 2 mV/格。第 7 拍采到 5 格，延后 2 拍仍读取全局增益。记录比正确结果差多少？',
      choices:['多 5 mV','少 5 mV','相同'],correct:1,
      feedback:['更新后增益变小了，先用实际值减去应有值。','采样时应算 15 mV，到第 9 拍却算成 10 mV，误差为 −5 mV。','原始格数没变，但第 9 拍已切换增益。'],back:'workshop'
    }
  },
  'course-2-5':{
    title:'暂停时刚好装下 5 帧，恢复后还能装得下吗？',
    intro:'每 1 ms 采一帧。7.5 ms 恢复时，第 4～8 帧都在归档区，采样时刻为 3～7 ms。显示立即取第 8 帧，归档从第 4 帧按序连续写。把输入延长到第 12 帧，观察到 11.5 ms。每帧写完才释放一个位置，同刻先释放。先假设空间足够，看实际需要多少。',
    axis:'写一帧用时',unit:'μs',steps:[500,800,1000,1200,1500],initial:2,
    draw(cost){
      // 从恢复起的 4 ms 内最多能写完 8 帧。对这组参数，写完下一帧前始终有活可做。
      const times=[0,500,1500,2500,3500,4000];
      const levels=times.map((t,i)=>5+Math.min(i,4)-Math.floor(t/cost));
      const peak=Math.max(...levels),done=Math.floor(4000/cost);
      return {kind:'bar',lines:levels.slice(1).map((w,i)=>[(7.5+times[i+1]/1000)+' ms',w]),axisUnit:'帧',threshold:5,cap:8,
        value:peak+' 个',label:'所需总位置',
        math:'8 ms 时已写完 '+Math.floor(500/cost)+' 帧，新到 1 帧，占用 '+levels[1]+' 个位置。到 11.5 ms，4 000 ÷ '+cost+' 向下取整是 '+done+'，还占 5 + 4 − '+done+' = '+levels[5]+' 位。',
        explain:cost===500?'第一帧正好在 8 ms 写完，先释放再接收，5 个位置够用。首屏只落后 0.5 ms，归档首帧却已经等了 4.5 ms。':cost<1000?'平均写得比采得快，但刚恢复只有 500 μs 就来了第一帧新数据。旧帧还占着位置，短时峰值仍超过 5。':cost===1000?'每个周期收一帧、写一帧，原有积压并未消失。每次新帧都比下一次释放早 500 μs，所以总得多留一个位置。':'写一帧比采一帧慢。这里算出的容量只覆盖这 4 ms，继续采下去，占用还会增加。'
      };
    },
    insight:'把两个验收项分开记。显示记录恢复时所选帧的年龄，归档记录按编号交齐的帧数和占用峰值。若写入前会复制到独立区，等待位可以提前释放，但计算总内存时仍要把写入中的副本加回来。',
    lang:'Python 3',
    code:`# 时间相对恢复时刻，单位 μs。负数表示恢复前就已到达。
arrivals = list(range(-4500, 3501, 1000))
for cost in (500, 800, 1000, 1200, 1500):
    free = 0
    ends = []
    for t in arrivals:
        free = max(t, free) + cost
        ends.append(free)
    # 已到达数减去已写完数。完成恰好同刻也释放位置。
    for t in (0, 500, 1500, 2500, 3500, 4000):
        used = sum(a <= t for a in arrivals) - sum(e <= t for e in ends)
        print(cost, t, used)`,
    quiz:{
      prompt:'另一段记录恢复时占满 3 位，700 μs 后来新帧，之后每 1 000 μs 到一帧。写一帧用 750 μs，写完才释放。最少要几个总位置？',
      choices:['3 个','5 个','4 个'],correct:2,
      feedback:['开始的 700 μs 内一帧都没写完，第一帧新数据就会溢出。','首次到达后，每个间隔至少够写完一帧，峰值不会再升。','第一帧新数据到达时占用升到 4 位。后续写得比采得快，峰值止于此。'],back:'workshop'
    }
  },
  'course-2-6':{
    title:'上一笔没写进去，下一笔拒绝正确，测试该怎么判？',
    intro:'用教学对象字典验证三笔请求。初值 1，范围 1～10。先写上限 10，再写越界值 11，最后恢复 1。测试台给每笔应答加来源编号，并逐笔读回。只让一处出错，对照两条线索看哪一步开始偏离。一条问本次操作有没有按规则执行，另一条问整段状态是否符合原计划。',
    axis:'注入条件',unit:'',steps:['正常','漏写上限','旧应答','漏恢复'],initial:1,
    draw(mode){
      const first=mode==='漏写上限'?1:10;
      const second=first, final=mode==='漏恢复'?second:1;
      const foreign=mode==='旧应答';
      return {kind:'flow',lines:[['写 10','成功 · '+first],['写 11',foreign?'旧应答 · '+second:'拒绝 · '+second],['恢复 1','成功 · '+final]],
        value:mode==='正常'?'通过':foreign?'未确认':'未通过',label:'整段验收',
        math:'读回预期 10 → 10 → 1。实际 '+first+' → '+second+' → '+final+'。第 2 笔前后的变化 = '+second+' − '+first+' = 0 格。',
        explain:mode==='正常'?'第二笔收到了属于自己的拒绝应答，原值 10 保持不变。恢复后又读到 1，三笔证据齐全。':foreign?'第二笔窗口只等到第一笔的旧成功应答。读回没变既可能是拒绝，也可能是请求没送达。缺本笔应答，不能认定正确拒绝。':mode==='漏恢复'?'前两笔都满足约定。最后一笔虽回复成功，实际仍是 10。若下一组默认从 1 开始，后续结果会被这次遗留状态干扰。':'第一笔成功应答后仍读到 1，偏差从这里开始。第二笔拒绝并保持 1，就本次操作而言正确，但整条轨迹仍偏离预期 10。分别记录，避免把一个故障统计成两个。'
      };
    },
    insight:'将请求、应答来源、操作前值、读回值和独立推演的预期值分栏保存。下次遇到失败，先找首个偏离点，再单独检查恢复。模拟编号来自测试台。实际接口若无法证明应答归属，即使读回碰巧吻合也只能记为未确认。',
    lang:'Python 3',
    code:`# 每行是请求值、应答来源、是否成功、操作后的独立读回。
rows = [(10, 1, True, 1), (11, 2, False, 1), (1, 3, True, 1)]
expected = before = 1
for i, (x, source, accepted, after) in enumerate(rows, 1):
    valid = 1 <= x <= 10
    # 两条比较基准。整段预期不能跟着错误的读回跑。
    expected = x if valid else expected
    local = x if valid else before
    verdict = "未确认"
    if source == i:
        ok = accepted == valid and after == local
        verdict = "符合" if ok else "不符"
    print(i, "单笔", verdict, "整段预期", expected, "读回", after)
    before = after`,
    quiz:{
      prompt:'初值 4，写入合法值 7。测试窗口内没有本笔应答，独立读回为 7。哪一句可以直接写进报告？',
      choices:['读回符合，响应未确认','写入与应答均已通过','设备明确拒绝了写入'],correct:0,
      feedback:['读回值能证明观测时的状态，本笔应答仍然缺失。','状态符合预期不能补齐缺失的应答证据。','没有收到回应与收到明确拒绝是两种结果。'],back:'workshop'
    }
  }
});
