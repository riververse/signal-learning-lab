/* Python 函数读本。每种条件固定一份短输入，同时生成读图、推导和本机可运行示例。
 * 页面只做示范计算，不执行 Python，也不读取读者的日志和设备。 */
(function(){
  'use strict';
  const libs={
    numpy:['NumPy','数值数组库，把整列采样交给同一个函数。'],
    scipy:['SciPy','科学计算库，signal 模块负责滤波、找峰与估计频谱。'],
    matplotlib:['Matplotlib','绘图库，决定读数如何落在坐标轴上。'],
    pandas:['pandas','表格分析库，保留每一列的含义与每行索引。'],
    pyserial:['pySerial','串口通信库，把连续字节读进电脑。'],
    'python-can':['python-can','CAN 通信库，按帧收发原始数据。'],
    cantools:['cantools','通信描述解析库，按协议把字节换成物理量。'],
    pytest:['pytest','测试框架，把验收条件变成可重复的检查。'],
    pyside6:['PySide6','Qt 的 Python 接口，用信号和槽驱动桌面交互。']
  };
  const fmt=x=>Number(x.toFixed(4));
  const list=v=>'['+v.map(fmt).join(', ')+']';
  const np='import numpy as np\n\n';
  const doc='https://numpy.org/doc/stable/reference/generated/numpy.';
  const base=[
    {
      id:'diff',lib:'numpy',fn:'np.diff',use:'看相邻的变化量',
      purpose:'沿指定轴，用后一个值减前一个值。五个时刻之间有四段间隔，单位仍是微秒。',
      control:'把第 3 个时间戳改为',steps:['500 μs','550 μs','250 μs'],initial:0,
      draw(i){
        const x=[0,250,[500,550,250][i],750,1000],y=x.slice(1).map((z,k)=>z-x[k]);
        return {input:'t = '+list(x),call:'np.diff(t)',output:list(y),from:x,to:y,fromName:'时间戳 · μs',toName:'相邻间隔 · μs',toKind:'bar',
          why:['500 − 250 = 250。相邻时间都走了同样长的一步。试着让中间那个时刻晚 50 μs。','550 − 250 = 300，750 − 550 = 200。只挪动一个点，左边变长，右边就变短。','第 2、3 个时刻相同，差为 0。紧接着出现 500 的间隔。就算平均间隔仍是 250，也不能说采样均匀。'][i],
          code:np+'t = np.array('+list(x)+', dtype=np.int64)\nprint(np.diff(t).tolist())'};
      },
      trap:'输入为无符号整数时，减出负数可能回绕成很大的正数。先转成足够宽的有符号数，再按实际计数器位宽区分回绕和乱序。',
      apply:'回放位置日志时，分别对采样时刻和主站到达时刻做差。若只有后者一长一短，优先核对传输排队。若采样时间也变了，再用帧号和独立时基区分缺采样与打戳抖动。',
      question:'为什么算出 500 μs，还不能说丢了一帧？',answer:'两次采样确实相隔 500 μs 和中间一行未被记录，都可能产生这个差值。要比对采样侧的触发计数和主站收到的帧号。',url:doc+'diff.html'
    },
    {
      id:'flatnonzero',lib:'numpy',fn:'np.flatnonzero',use:'找出满足条件的位置',
      purpose:'先把比较结果变成一列真假值，再取出为真的下标。下标从 0 开始，不带时间单位。',
      control:'间隔严格大于',steps:['250 μs','300 μs','500 μs'],initial:0,
      draw(i){
        const x=[250,300,200,500],limit=[250,300,500][i],y=x.map(n=>Number(n>limit)),idx=y.map((_,k)=>k).filter(k=>y[k]);
        return {input:'dt = np.array('+list(x)+')',call:'np.flatnonzero(dt > '+limit+')',output:list(idx),from:x,to:y,fromName:'间隔 · μs',toName:'比较结果 · 1 为真',toKind:'bar',why:idx.length?'第 '+idx.map(n=>n+1).join('、')+' 段超过门限。每段的右端点在原始时刻列中还要往后移一个下标。':'500 等于门限，严格大于的结果为空。换成 ≥ 就会选中最后一段。',
          code:np+'dt = np.array('+list(x)+')\nk = np.flatnonzero(dt > '+limit+')\nprint(k.tolist())'};
      },
      trap:'多通道矩阵会被按行展平。要分别得到通道与时刻，可改用 np.nonzero(mask)。',apply:'查采样断点时，把差分下标加 1 找缺口后的第一行。保留前后两帧、原序号和错误码，比单独导出异常间隔更容易找出首错。',
      question:'空下标能证明整段记录完整吗？',answer:'仅说明已有间隔均未触发规则。首尾截断没有跨缺口的相邻样本，必须对照起止帧号。',url:doc+'flatnonzero.html'
    },
    {
      id:'unwrap',lib:'numpy',fn:'np.unwrap',use:'让周期读数跨过零点',
      purpose:'逐对比较角度。跨过半个周期时，给后面的值补整圈，使相邻跳变变小。这里用度。',
      control:'每拍真实位移',steps:['+15°','−25°','+200°'],initial:0,
      draw(i){
        const v=[15,-25,200][i],x=[0,1,2,3,4].map(k=>(350+v*k)%360),y=x.map((_,k)=>350+(v>180?v-360:v)*k);
        return {input:'a = '+list(x),call:'np.unwrap(a, period=360)',output:list(y),from:x,to:y,fromName:'单圈读数 · °',toName:'展开角度 · °',why:['350° 到 5° 的原始差为 −345°，加 360° 得 +15°。','每步都在往小角度方向走，变化只有 25°，不必补圈。','每步真实前进 200°，也可解释成后退 160°。函数会选短弧，方向就反了。'][i],code:np+'a = np.array('+list(x)+')\nprint(np.unwrap(a, period=360).tolist())'};
      },trap:'默认周期为 2π，角度用度时显式传 360。正好 180° 无法唯一决定方向。',apply:'正余弦解算后要算速度，先用最高转速乘最长实际采样间隔。如果可能跨过半圈，先引入圈数或速度先验，不能把展开后的平滑曲线当成正确证据。',question:'偶尔丢帧也会让方向错吗？',answer:'会。正常每拍走 100°，漏掉一拍后两次有效读数之间走了 200°，最短弧就成了反方向。',url:doc+'unwrap.html'
    },
    {
      id:'mean',lib:'numpy',fn:'np.mean',use:'区分沿时间和沿通道求均值',
      purpose:'指定要消去的轴。两行代表两次采样，每行依次为 A、B 两路电压，输出仍是伏。',
      control:'求平均的范围',steps:['同一通道','同一时刻','全部'],initial:0,
      draw(i){
        const y=[[2,7],[3.5,5.5],[4.5]][i],call='np.mean(x, axis='+[0,1,'None'][i]+')';
        return {input:'x = [[1, 6], [3, 8]]',call,output:i===2?'4.5':list(y),from:[1,6,3,8],to:y,fromName:'逐行读入 · V',toName:'均值 · V',fromKind:'bar',toKind:'bar',
          why:['沿行向下，A 为 (1+3)/2，B 为 (6+8)/2。','沿列横向，第一拍为 (1+6)/2，第二拍为 (3+8)/2。','四个数共用一个均值。这个值已经不属于某个单独通道。'][i],code:np+'x = np.array([[1, 6], [3, 8]])\nprint('+call+'.tolist())'};
      },trap:'两个轴等长时，两种结果形状一样。用已知通道偏置做单元测试，别只检查数组长度。',apply:'采集两路静止信号做零偏校正。沿时间算均值，再按通道分别减去偏移。用另一批静止数据验证残差，防止把真正的慢变化也滤掉。',question:'每通道均值接近零就完成标定了吗？',answer:'这只能说明平均偏置小。增益不一致、相位偏差和局部非线性还要用多点参考去检验。',url:doc+'mean.html'
    },
    {
      id:'hanning',lib:'numpy',fn:'np.hanning',use:'看窗函数怎样改变首尾权重',
      purpose:'传入点数，得到一组对称汉宁窗权重。逐点相乘后，边缘被压低，中心保留较多。',
      control:'窗长度',steps:['5 点','6 点','9 点'],initial:0,
      draw(i){
        const n=[5,6,9][i],x=Array(n).fill(1),y=x.map((_,k)=>.5-.5*Math.cos(2*Math.PI*k/(n-1)));
        return {input:'M = '+n,call:'np.hanning(M)',output:list(y),from:x,to:y,fromName:'等权 · 1',toName:'窗权重 · 1',why:'首尾均为零，权重和为 '+fmt((n-1)/2)+'。'+(i===1?'中心落在两个采样点之间，最大值小于 1。':'正中有一个采样点，最大值是 1。'),code:np+'M = '+n+'\nprint(np.hanning(M).round(4).tolist())'};
      },trap:'对称窗与周期窗的权重不同。做幅值归一化需核对实际权重和，不能机械除以点数。',apply:'检测非整周期振动时，比较同一段数据加窗前后的远端泄漏和主峰宽度。若关注两条很近的谱线，主峰变宽可能让它们更难分开。',question:'加窗能消除所有泄漏吗？',answer:'窗在主瓣宽度与旁瓣高度之间取舍。要分辨更近的频率，还需足够长的有效观测时间。',url:doc+'hanning.html'
    },
    {
      id:'rfft',lib:'numpy',fn:'np.fft.rfft',use:'把实数样本变成一侧频谱',
      purpose:'对实数序列做傅里叶变换。8 个读数返回 5 个非负频率的复数系数，图中取系数的模。',
      control:'8 个点里包含',steps:['1 周期','2 周期','4 周期'],initial:0,
      draw(i){
        const k=[1,2,4][i],x=Array.from({length:8},(_,n)=>fmt(Math.cos(2*Math.PI*n*k/8))),y=[0,1,2,3,4].map(n=>n===k?k===4?8:4:0);
        return {input:'x = cos(2π × '+k+' × n/8)，n 取 0 到 7',call:'np.abs(np.fft.rfft(x))',output:list(y),from:x,to:y,fromName:'采样值 · V',toName:'系数模 · 未归一',toKind:'bar',
          why:k===4?'交替的 +1 和 −1 正好位于采样率一半。该格没有另一份独立负频率系数，恢复峰值用 8 ÷ 8。':'第 '+k+' 格的模是 4。这里是整周期、未加窗、非直流的普通格，峰值为 2 × 4 ÷ 8 = 1 V。',
          code:np+'n = np.arange(8)\nx = np.cos(2*np.pi*'+k+'*n/8)\nprint(np.abs(np.fft.rfft(x)).round(4).tolist())'};
      },trap:'取模会丢掉相位。直流与偶数点序列的末格不能套用乘二规则。',apply:'在振动信号里查转频分量，先用已知 1 V 单频校验幅值。再用相同采样率和点数生成频率轴，核对峰值到底落在哪个频率。',question:'采样率不知道，能说峰在多少 Hz 吗？',answer:'只能说每段有多少个周期。还需用可靠的采样间隔把频率格换到每秒。',url:doc+'fft.rfft.html'
    },
    {
      id:'rfftfreq',lib:'numpy',fn:'np.fft.rfftfreq',use:'给一侧频谱标频率刻度',
      purpose:'传入样本数和采样间隔 d，得到每个实数频谱格对应的频率。d 用秒，输出才是 Hz。',
      control:'保持 8 点，改变采样率',steps:['800 Hz','1000 Hz','1600 Hz'],initial:0,
      draw(i){
        const fs=[800,1000,1600][i],x=[0,1,2,3,4],y=x.map(n=>n*fs/8);
        return {input:'N, fs = 8, '+fs,call:'np.fft.rfftfreq(N, d=1/fs)',output:list(y),from:x,to:y,fromName:'频率格 · 序号',toName:'频率 · Hz',why:'相邻格差 '+fs+' ÷ 8 = '+fs/8+' Hz。第 2 格对应 '+y[2]+' Hz。点数固定时，提高采样率会令记录变短。',code:np+'N, fs = 8, '+fs+'\nprint(np.fft.rfftfreq(N, d=1/fs).round(4).tolist())'};
      },trap:'这里的 N 是时域样本数。把已经截半的复数系数数量传进去，会改变频率刻度与结果长度。',apply:'比较两块采集板的振动记录时，先按各自实测采样间隔标频。保持同一信号源，再核对两次的主峰频率差是否在预计误差内。',question:'补零把格距变小，能看清更近的两个峰吗？',answer:'补零只是把已有频谱采得更密。分开相邻谱线主要取决于原始记录长度、窗和信噪比。',url:doc+'fft.rfftfreq.html'
    }
  ];

const extra=[
    {
      id:'read_until',lib:'pyserial',fn:'port.read_until',use:'按终止符切出一条记录',
      purpose:'串口读到换行符、字节上限或超时就返回字节串。返回内容包括读到的终止符。',
      control:'单次读取上限',steps:['2 字节','3 字节','6 字节'],initial:0,
      draw(i){
        const n=[2,3,6][i],x=[49,50,10,51,52,10],y=x.slice(0,Math.min(3,n));
        return {input:"b'12\\n34\\n'",call:"port.read_until(b'\\n', size="+n+")",output:i?"b'12\\n'":"b'12'",from:x,to:y,fromName:'回环发送 · 字节值',toName:'本次取到 · 字节值',fromKind:'bar',toKind:'bar',
          why:['还没看到换行就达到上限。此时数字看似完整，实际还缺一个结束标记。','第三个字节值 10 就是换行，第一条记录完整。','虽然最多允许六字节，读到第一个换行已经结束，第二条留在缓冲区。'][i],
          code:"import serial\n\nwith serial.serial_for_url('loop://', timeout=0.2) as port:\n    port.write(b'12\\n34\\n')\n    print(port.read_until(b'\\n', size="+n+"))"};
      },trap:'超时可以返回半条记录。先检查终止符和最大长度，再决定拼接、丢弃还是交给解析器。',apply:'读取调试串口位置记录时，用回环先复现一条记录被截断。检查连续两次读取拼接后只有一条完整数据，且下一条未被吞掉。回环不会验证真实接线或波特率。',question:'二进制报文也能按换行分割吗？',answer:'若合法载荷可能含有 0x0A，直接切分会截断报文。改用协议规定的长度字段、转义或固定帧长。',url:'https://pyserial.readthedocs.io/en/latest/pyserial_api.html#serial.Serial.read_until'
    },
    {
      id:'set_filters',lib:'python-can',fn:'bus.set_filters',use:'只让指定标识符的帧进入接收端',
      purpose:'设置 CAN 接收过滤规则。掩码中为 1 的位必须与目标一致。调用改变过滤器，接收结果再从 recv 读取。',
      control:'目标 0x120，选择掩码',steps:['0x7FF','0x7FC','0x7F0'],initial:1,
      draw(i){
        const mask=[0x7ff,0x7fc,0x7f0][i],ids=[0x120,0x121,0x123,0x128,0x130],hex=v=>'0x'+v.toString(16).toUpperCase(),y=ids.map(n=>Number((n&mask)===0x120));
        return {input:ids.map(hex).join(' '),call:"bus.set_filters(filters)",output:ids.filter((_,k)=>y[k]).map(hex).join(' '),from:[0,1,3,8,16],to:y,fromName:'ID 与目标之差',toName:'通过 · 1 为是',fromKind:'bar',toKind:'bar',why:['11 位全比较，只有 0x120 通过。','最低两位不比较，范围覆盖 0x120 到 0x123。','最低四位不比较，0x128 也会进来，0x130 仍被挡住。'][i],
          code:"import can\n\nfilters = [{'can_id': 0x120, 'can_mask': "+hex(mask)+", 'extended': False}]\nconfig = dict(interface='virtual', channel='demo', ignore_config=True)\nwith can.Bus(**config) as tx, can.Bus(**config) as bus:\n    bus.set_filters(filters)\n    for num in [0x120, 0x121, 0x123, 0x128, 0x130]:\n        tx.send(can.Message(arbitration_id=num, is_extended_id=False))\n    while (msg := bus.recv(timeout=0.1)) is not None:\n        print(hex(msg.arbitration_id))"};
      },trap:'过滤只筛选帧，不检查载荷是否有效。示例只收标准帧，虚拟接口不模拟物理总线的仲裁。',apply:'联调多个节点时先把接收记录缩到关心的 ID。把过滤前的全量记录留作对照，确认报警、状态变化和心跳帧没有被规则误删。',question:'过滤掉的帧还会占用总线吗？',answer:'仍会占用。接收过滤在接收侧生效，不能改变发送侧流量。硬件过滤和软件过滤节省的主机开销也不同。',url:'https://python-can.readthedocs.io/en/stable/bus.html#can.BusABC.set_filters'
    },
    {
      id:'decode_message',lib:'cantools',fn:'db.decode_message',use:'把两个字节换成有单位的读数',
      purpose:'按 CAN 数据库文件 DBC 中的位序、符号、比例及偏置解码，返回以信号名为键的字典。',
      control:'同一报文定义，切换原始字节',steps:['02 01','01 02','00 00'],initial:0,
      draw(i){
        const b=[[2,1],[1,2],[0,0]][i],digits=['02 01','01 02','00 00'][i],raw=b[0]+256*b[1],v=raw*.5-10;
        return {input:'data = bytes.fromhex("'+digits+'")',call:'db.decode_message(0x123, data)',output:"{'Position': "+v.toFixed(1)+"}",from:b,to:[b[0],256*b[1]],fromKind:'bar',toKind:'bar',fromName:'低字节 / 高字节',toName:'权重贡献 · 计数',
          why:'这里规定低字节在前。'+b[0]+' + '+b[1]+' × 256 = '+raw+'。先乘 0.5 再减 10，位置为 '+v+' mm。',
          code:'import cantools\n\ndbc = \'\'\'\nBO_ 291 Demo: 2 MCU\n SG_ Position : 0|16@1+ (0.5,-10) [-10|32757.5] "mm" PC\n\'\'\'\ndb = cantools.database.load_string(dbc, database_format="dbc")\ndata = bytes.fromhex("'+digits+'")\nprint(db.decode_message(0x123, data))'};
      },trap:'帧号相同也可能对应不同版本的信号定义。要核对字节顺序、量纲和无效码。',apply:'验证上位机的位移换算时，在零点、已知距离和跨字节进位处各选一帧。把手算原码、程序值和参考位置一起对照，就能区分字节序错误与零点偏置。',question:'全零为什么也能得到负数？',answer:'本例原码是无符号数，物理量带 −10 mm 的偏置。原码和工程值的取值范围并不相同。',url:'https://cantools.readthedocs.io/en/latest/#cantools.database.can.Database.decode_message'
    },
    {
      id:'approx',lib:'pytest',fn:'pytest.approx',use:'把容差写成可以重复的判断',
      purpose:'生成一个用于近似相等比较的对象。用 == 比较后得到真假值。此处只设绝对容差，单位为 μs。',
      control:'允许偏差',steps:['0 μs','1 μs','2 μs'],initial:1,
      draw(i){
        const x=[249,250,251,252],y=x.map(n=>Number(Math.abs(n-250)<=i));
        return {input:'dt = '+list(x),call:'[t == pytest.approx(250, abs='+i+') for t in dt]',output:'['+y.map(v=>v?'True':'False').join(', ')+']',from:x.map(n=>n-250),to:y,fromName:'偏差 · μs',toName:'通过 · 1 为是',fromKind:'bar',toKind:'bar',why:'区间 ['+(250-i)+', '+(250+i)+'] 包含两个端点，共 '+y.filter(Boolean).length+' 个值落在允许范围内。',
          code:'import pytest\n\ndt = '+list(x)+'\nprint([t == pytest.approx(250, abs='+i+') for t in dt])'};
      },trap:'同时给出相对和绝对容差时，满足其中之一即可。单边时间上限应用 <= 直接比较。',apply:'对齐 Python 参考滤波器和板上浮点输出时，先按量化误差确定容差。再构造恰好合格与刚刚越界两组输入，验证判据能否拦住退化。',question:'靠近零点为什么要给绝对容差？',answer:'只按参考值的比例分配容差时，参考值为零会让相对误差的尺度消失。明确给出物理量允许的绝对偏差。',url:'https://docs.pytest.org/en/stable/reference/reference.html#pytest.approx'
    },
    {
      id:'signalblocker',lib:'pyside6',fn:'QSignalBlocker',use:'更新显示时临时阻止信号通知',
      purpose:'在 with 作用域内临时阻塞一个 Qt 对象的信号，退出时恢复先前状态。下面只看同步通知。',
      control:'三次发射，在哪段阻塞',steps:['不阻塞','中间一次','前两次'],initial:1,
      draw(i){
        const mask=[[0,0,0],[0,1,0],[1,1,0]][i],x=[10,20,30],y=x.filter((_,k)=>!mask[k]);
        return {input:'values = [10, 20, 30]',call:'with QSignalBlocker(obj): …',output:list(y),from:x,to:mask.map(n=>1-n),fromName:'尝试发送的数值',toName:'收到通知 · 1 为是',fromKind:'bar',toKind:'bar',why:['三次发送都触发了回调。','20 在阻塞期间发出。解除阻塞后只收到新的 30，不会补发 20。','只收到 30。未到达回调的值没有排队等待。'][i],
          code:'from PySide6.QtCore import QObject, Signal, QSignalBlocker\n\nclass Feed(QObject):\n    changed = Signal(int)\n\nobj = Feed()\nseen = []\nobj.changed.connect(seen.append)\nfor v, block in zip([10, 20, 30], '+list(mask)+'):\n    if block:\n        with QSignalBlocker(obj):\n            obj.changed.emit(v)\n    else:\n        obj.changed.emit(v)\nprint(seen)'};
      },trap:'这不提供线程互斥，也不会清掉此前已经排队的通知。Qt 的 destroyed 信号是例外。',apply:'配置工具收到设备回读值时，暂时阻塞控件本身再设置新值，防止回写逻辑重复下发。记录一次主动调整和一次设备回读，确认只有前者产生写请求。',question:'阻塞后能不能靠回调保存所有采样？',answer:'不能。需要完整保留的样本应先写入采集缓冲区，再按界面刷新节拍通知显示层。',url:'https://doc.qt.io/qtforpython-6/PySide6/QtCore/QSignalBlocker.html'
    }
  ];

  const scipy=[
  {
    id:'detrend',lib:'scipy',fn:'signal.detrend',use:'把慢漂移从波动里分开',
    purpose:'沿采样轴减去均值或最小二乘直线，返回等长残差，单位和输入一致。',
    control:'基线怎么取',steps:['整段均值','一条直线','分两段拟合'],initial:0,
    draw(i){
      const args=["type='constant'","type='linear'","type='linear', bp=4"][i];
      const from=[11,10,11,14,19,18,19,22],call='signal.detrend(x, '+args+')';
      // 对每段分别拟合 y = 均值 + 斜率 × 居中后的采样序号。
      const to=from.map((v,n)=>{
        const length=i===2?4:8,seg=from.slice(n-n%length,n-n%length+length),center=(length-1)/2;
        const avg=seg.reduce((a,b)=>a+b,0)/length;
        const slope=i?seg.reduce((a,b,j)=>a+b*(j-center),0)/seg.reduce((a,b,j)=>a+(j-center)**2,0):0;
        return +((v-avg-slope*(n%length-center)).toFixed(3));
      });
      return {input:JSON.stringify(from)+' mV',call,output:JSON.stringify(to)+' mV',from,to,fromName:'原始电压 · mV',toName:'残差 · mV',
        why:['所有点减去 15.5 mV。均值归零了，前低后高的结构还在。','一条直线要跨过中途的跳变。第 4 号点残差仍有 2.619 mV，不能直接把它当作噪声。','以第 4 号点为后半段起点。两段各自拟合后，都露出同一组 ±1 mV 波动。'][i],
        code:"import numpy as np\nfrom scipy import signal\nx = np.array("+JSON.stringify(from)+", dtype=float)\ny = "+call+"\nprint(y.round(3).tolist())"};
    },
    trap:'默认沿最后一维拟合。若每行是时刻、每列是通道，要指定 axis=0。断点 bp 用下标，不能直接填秒。',
    apply:'对传感器零点记录做噪声分析前，先核对切换量程的日志。只有确认基线确实在这里改变才分段。对照残差的低频能量和原始记录，防止把真实缓慢位移一并消掉。',
    question:'去掉均值就能消除漂移吗？',answer:'减均值只平移整条曲线，两点间的差完全不变。若怀疑线性漂移，可同时报告拟合斜率和残差，分别保留趋势与波动。',url:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.detrend.html'
  },
  {
    id:'welch',lib:'scipy',fn:'signal.welch',use:'读懂频谱的峰高和面积',
    purpose:'分段算频谱再平均。对以伏为单位的实信号，返回频率 Hz 和单边功率谱密度 V²/Hz。',
    control:'每段采样数',steps:['8 点','16 点','32 点'],initial:0,
    draw(i){
      const n=[8,16,32][i],from=Array.from({length:32},(_,j)=>[0,1,0,-1][j%4]);
      // 8 Hz 恰好落在频点中心，且用矩形窗。纯正弦的 0.5 V² 全落在该格。
      const bin=32/n,to=Array.from({length:n/2+1},(_,j)=>j===n/4?0.5/bin:0);
      const call="signal.welch(x, fs=32, nperseg="+n+", window='boxcar', noverlap=0, detrend=False)";
      return {input:'采样率 32 Hz，32 点，正弦峰值 1 V',call,output:'峰在 8 Hz，'+(0.5/bin)+' V²/Hz',from,to,fromName:'8 Hz 正弦 · V',toName:'0–16 Hz · 每格 '+bin+' Hz · V²/Hz',
        why:'32 ÷ '+n+' = '+bin+' Hz/格。谱峰高度 × 格宽 = '+(0.5/bin)+' × '+bin+' = 0.5 V²。'+(n===32?'现在只有一段，没有段间平均。':'现在有 '+(32/n)+' 个不重叠段。'),
        code:"import numpy as np\nfrom scipy import signal\nx = np.tile([0., 1., 0., -1.], 8)\nf, p = "+call+"\nk = p.argmax()\nprint(f[k], p[k])\nprint('V^2', p.sum() * (f[1] - f[0]))"};
    },
    trap:'此处用矩形窗且每段含整周期。换成其他窗或频率不对齐，能量会分布到多格，不能只用最高格估总均方值。',
    apply:'比较两台振动采集板的底噪时，先固定采样率、窗、频带与单位。把指定频带内各格密度之和乘格宽，再开平方得到有效值。用已知正弦验算后再换实测记录。',
    question:'点数翻倍，峰变高了，振动更强吗？',answer:'这个例子的频带缩窄一半，密度就翻倍，但输入始终相同。比较能量要积分同一物理频带，不能只比较两条曲线的最高点。',url:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html'
  },
  {
    id:'butter',lib:'scipy',fn:'signal.butter',use:'把截止频率变成滤波系数',
    purpose:'指定阶数和截止频率，设计巴特沃斯滤波器。选择 sos 后，每行返回一节的六个系数。',
    control:'低通截止频率',steps:['2 Hz','4 Hz','8 Hz'],initial:1,
    draw(i){
      const fc=[2,4,8][i],call="signal.butter(2, "+fc+", fs=32, output='sos')";
      // 双线性变换下二阶低通的稳态幅频响应，逐 Hz 对照 SciPy 的 freqz_sos。
      const k=Math.tan(Math.PI*fc/32),a=1+Math.SQRT2*k+k*k,b=k*k/a;
      const coeff=[b,2*b,b,1,2*(k*k-1)/a,(1-Math.SQRT2*k+k*k)/a].map(v=>+v.toFixed(5));
      const from=Array(17).fill(1),to=from.map((_,j)=>+(1/Math.sqrt(1+(Math.tan(Math.PI*j/32)/k)**4)).toFixed(5));
      return {input:'二阶低通，采样率 32 Hz',call,output:'sos[0] = '+JSON.stringify(coeff),from,to,fromName:'0–16 Hz 各频点输入幅值 · V',toName:'各频点稳态输出幅值 · V',
        why:'再用 freqz_sos 检查系数。8 Hz 输入峰值 1 V，输出峰值约 '+to[8]+' V。截止处幅值约为原来的 0.707 倍，功率减半。',
        code:"import numpy as np\nfrom scipy import signal\nsos = "+call+"\nprint(sos[0].round(5).tolist())\nf, h = signal.freqz_sos(sos, worN=np.arange(17), fs=32)\nprint('8 Hz', round(abs(h[8]), 5))"};
    },
    trap:'显式传 fs 后，截止频率按 Hz 填。六个数按 b0、b1、b2、a0、a1、a2 排列。图用完整精度计算，显示值仅供核对。freqz_sos 需 SciPy 1.15 或更高版本。',
    apply:'在降噪与跟随之间取舍时，先标明要保留的最高运动频率和干扰频率。分别代入求增益，再把设计系数交给 sosfilt 检查阶跃响应。仅凭稳态幅值无法断言实时延迟合格。',
    question:'系数算完，为什么还没有滤波后的波形？',answer:'butter 只负责设计。freqz_sos 计算各频率上的复增益，sosfilt 才按输入样本推进状态。三者分别回答用什么、会怎样和这段记录实际输出什么。',url:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.butter.html'
  },
  {
    id:'sosfilt',lib:'scipy',fn:'signal.sosfilt',use:'让分块滤波接得上',
    purpose:'用二阶节逐点滤波，返回同单位的输出。指定初态 zi 时还返回可传给下一块的末态。',
    control:'第 4 号点处',steps:['整段算','分块清零','分块接续'],initial:1,
    draw(i){
      const from=[0,0,2,2,2,2,2,2],to=[];
      let prev=0;
      for(let j=0;j<from.length;j++){if(i===1&&j===4)prev=0;prev=0.5*(from[j]+prev);to.push(prev);}
      const call=['signal.sosfilt(sos, x)','signal.sosfilt(sos, x[4:])','signal.sosfilt(sos, x[4:], zi=z)'][i];
      const run=['y = '+call,'y = np.r_[signal.sosfilt(sos, x[:4]), '+call+']','a, z = signal.sosfilt(sos, x[:4], zi=np.zeros((1, 2)))\nb, z = '+call+'\ny = np.r_[a, b]'][i];
      return {input:'[0,0,2,2 | 2,2,2,2] V',call,output:'合计 '+JSON.stringify(to)+' V',from,to,fromName:'两块输入 · V',toName:'拼接输出 · V',
        why:'本例每拍取当前输入与上次输出的平均值。'+(i===1?'第二块清零，第一点变成 (2 + 0) ÷ 2 = 1 V，凭空下跌。':'第 3 号点为 1.5 V。下一点是 (2 + 1.5) ÷ 2 = 1.75 V。') ,
        code:"import numpy as np\nfrom scipy import signal\nx = np.array([0.,0.,2.,2.,2.,2.,2.,2.])\nsos = np.array([[0.5,0,0,1,-0.5,0]])\n"+run+"\nprint(y.tolist())"};
    },
    trap:'这里用一阶递推演示一行二阶节的退化情形。内部末态是延迟单元，不能把最后一个输出值直接塞入 zi。多通道要各自保留状态。',
    apply:'把传感器数据按搬运块分开处理。用同一段原始记录对照整段与随机分块的输出，逐点比较首个差异。若真实记录存在缺口，先约定缺口后的状态处理，再讨论是否接续。',
    question:'块越大，能不能省掉传状态？',answer:'增大块只会降低出现边界的频率。只要上一个块结束时仍有非零状态，下一块清零仍会改变结果。比较边界附近几拍最容易看出。',url:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.sosfilt.html'
  },
  {
    id:'find_peaks',lib:'scipy',fn:'signal.find_peaks',use:'用最小间距筛选局部峰',
    purpose:'输入一维记录，返回峰的样本下标和属性字典。distance 指两个保留峰至少间隔多少个样本。',
    control:'最小间距',steps:['1 点','3 点','4 点'],initial:0,
    draw(i){
      const d=[1,3,4][i],call='signal.find_peaks(x, distance='+d+')',from=[0,3,0,5,1,0,2,0];
      const peaks=[[1,3,6],[3,6],[3]][i],to=from.map((v,j)=>peaks.includes(j)?v:0);
      return {input:'[0,3,0,5,1,0,2,0] V',call,output:'下标 '+JSON.stringify(peaks),from,to,fromName:'原始电压 · V',toName:'保留峰的电压 · 其余置零示意',
        why:['三个局部峰都保留。下标从 0 开始，第 3 号点电压最高，为 5 V。','第 1 与第 3 号点相隔 2 点，先去掉较矮的第 1 号点。第 6 号点恰隔 3 点，留下。','最高峰两侧的候选峰分别相距 2 和 3 点，都达不到 4 点。'][i],
        code:"import numpy as np\nfrom scipy import signal\nx = np.array([0,3,0,5,1,0,2,0])\nidx, props = "+call+"\nprint(idx.tolist())\nprint('V', x[idx].tolist())"};
    },
    trap:'函数返回的下标用于索引原始数组。图中置零只为了标出保留下来的峰。平台峰取中间下标，偶数长度向下取整。',
    apply:'转轴每转有一个主峰，振铃会带来次峰。若采样率为 1 kHz，最快两次真实主峰相隔 4 ms，可先试间距 4。拿独立转速参考逐圈比对漏检，检查高转速边界。',
    question:'间距过关就一定是真峰吗？',answer:'远离主峰的噪声同样能通过间距约束。再看峰高或相对周边基线的突出度 prominence，并用带标记的记录统计漏检与误检。',url:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.find_peaks.html'
  },
  {
    id:'correlate',lib:'scipy',fn:'signal.correlate',use:'对照互相关峰找延迟',
    purpose:'将两路记录错开并求重叠乘积和，返回相关序列。结合滞后轴找匹配最好的样本偏移。',
    control:'观测脉冲相对参考',steps:['提前 2 点','同时','迟到 2 点'],initial:2,
    draw(i){
      const shift=(i-1)*2,ref=[0,0,0,1,2,1,0,0,0],from=ref.map((_,j)=>ref[j-shift]||0);
      const to=Array.from({length:17},(_,k)=>from.reduce((s,v,j)=>s+v*(ref[j-(k-8)]||0),0));
      const call="signal.correlate(x, ref, mode='full')";
      return {input:'参考峰在第 4 号点，采样率 2 kHz',call,output:'峰值 6，滞后 '+shift+' 点',from,to,fromName:'观测记录 · 下标 0 至 8',toName:'互相关 · 滞后 −8 至 +8 点',
        why:'峰对齐时，1² + 2² + 1² = 6。相关序列的第 '+(8+shift)+' 号元素对应滞后 '+shift+' 点。每点 0.5 ms，估计延迟 '+(shift/2)+' ms。',
        code:"import numpy as np\nfrom scipy import signal\nref = np.array("+JSON.stringify(ref)+")\nx = np.array("+JSON.stringify(from)+")\nc = "+call+"\nlags = signal.correlation_lags(len(x), len(ref))\nk = c.argmax()\nprint(c[k], lags[k], lags[k] / 2000 * 1000)"};
    },
    trap:'这里观测放在第一个参数，交换输入会翻转滞后符号。argmax 返回数组下标，须通过 correlation_lags 转换成滞后。',
    apply:'对照触发参考和采集板记录做时延核查。先用单个宽带脉冲验证方向与单位，再换多段数据检查漂移。若只有周期波形，限制搜索的物理时延范围并核对多个候选峰。',
    question:'峰值 6 能解释成 600% 相关吗？',answer:'这里求的是乘积和，放大任一路都会改变峰高。要比较不同批次的相似度，还需明确去均值、归一化和最小重叠长度。',url:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.correlate.html'
  }
];

  const plots=[
  {
    id:'plot',lib:'matplotlib',fn:'plt.plot',use:'保留尖峰的波形图',
    purpose:'按输入顺序连接横纵坐标，返回折线对象列表。用原时间戳做横轴，就能保留真实采样间隔。',
    control:'传入点的间隔',steps:['每点','每 2 点取一','每 3 点取一'],initial:1,
    draw(i){
      const d=i+1,raw=[2,2,2,9,2,2,2],out=raw.filter((_,k)=>k%d===0);
      const call='plt.plot(t[::'+d+'], y[::'+d+'], "o-")';
      return {input:'t = 0…6 ms，y = [2, 2, 2, 9, 2, 2, 2] V',call,
        output:'画出 '+out.length+' 点，最大值 '+Math.max(...out)+' V',
        from:raw,to:out,fromKind:'scatter',fromName:'原始记录 · V',toName:'送入折线 · V',
        why:['7 个点全画，在 3 ms 处连接到 9 V。两点之间的线是示意，不能据此还原真实上升沿。',
          '切片仅保留 0、2、4、6 ms。绘图之前就丢了 3 ms 处的尖峰，所以图上最大值只有 2 V。',
          '保留 0、3、6 ms，刚好撞上尖峰。粗采样改变了相位覆盖，不能保证下一次也看见。'][i],
        code:'import matplotlib.pyplot as plt\nt = list(range(7))\ny = '+JSON.stringify(raw)+'\nline, = '+call+'\nz = line.get_ydata()\nprint(len(z), max(z))\nplt.xlabel("ms")\nplt.ylabel("V")\nplt.show()'};
    },
    trap:'省略横坐标时默认显示点序号。抽点之后，序号 1 对应的时刻会改变。',
    apply:'把长时间电压日志压到手机屏幕时，固定间隔抽点可能漏掉短尖峰。按屏幕像素列保留该时间段的最小值和最大值，再核对原记录最大电压及其时间。',
    question:'原始点太多，可以直接平滑吗？',answer:'如果要排查瞬时越限，均值会削弱短脉冲。先在全量记录判越限，绘图层单独简化。',
    url:'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.plot.html'
  },
  {
    id:'step',lib:'matplotlib',fn:'plt.step',use:'标清状态生效的时刻',
    purpose:'用阶梯线表示分段保持的状态，返回折线对象列表。where 决定两个记录之间沿用哪一边的值。',
    control:'下降沿时刻',steps:['2 ms','3 ms','4 ms'],initial:1,
    draw(i){
      const end=i+2,x=Array.from({length:6},(_,k)=>+(k>=1&&k<end)),call='plt.step(t, x, where="post")';
      return {input:'t = 0…5 ms，x = ['+x.join(', ')+']',call,output:'高电平宽度 '+(end-1)+' ms',
        from:x,to:x.slice(),fromKind:'scatter',toKind:'step',fromName:'写入值 · 0 或 1',toName:'写后保持 · 0 或 1',
        why:'1 ms 写高，直到 '+end+' ms 写低。post 向右保持，区间左闭右开，宽度为 '+end+' − 1 = '+(end-1)+' ms。',
        code:'import matplotlib.pyplot as plt\nt = list(range(6))\nx = '+JSON.stringify(x)+'\n'+call+'\nprint(sum((b-a)*v for a,b,v in zip(t, t[1:], x)))\nplt.xlabel("ms")\nplt.show()'};
    },
    trap:'默认 pre 会把新值画在时间戳的左边。若记录的是写入时刻，这会把边沿画早一段。',
    apply:'复盘片选与发送动作时，先把每次电平写入用阶梯线画出，再叠加字节发送时刻。抽查首字节是否落在有效片选区间，并用示波器核对实际边沿。',
    question:'最后一个点之后还能算保持时间吗？',answer:'要有记录结束时刻或下一次变化的时间。这里只累加已知的相邻区间。',
    url:'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.step.html'
  },
  {
    id:'bar',lib:'matplotlib',fn:'plt.bar',use:'比较各档耗时出现次数',
    purpose:'给每个类别画一根指定高度的柱，返回包含柱形对象的容器。耗时如何分档、每档有几次要先算好。',
    control:'超时门槛',steps:['40 μs','50 μs','60 μs'],initial:1,
    draw(i){
      const limit=[40,50,60][i],x=[30,40,55,45,60,70],n=x.filter(v=>v>limit).length,out=[x.length-n,n],call='plt.bar(["OK", "Late"], counts)';
      return {input:'耗时 [30, 40, 55, 45, 60, 70] μs',call,output:'按时 '+out[0]+' 次，超时 '+n+' 次',
        from:x,to:out,toKind:'bar',fromName:'六帧耗时 · μs',toName:'按时 / 超时 · 次',
        why:'把大于 '+limit+' μs 的记录放右柱，其余放左柱。两柱合计必须仍是 6 次。改变门槛只会改变分组。',
        code:'import matplotlib.pyplot as plt\nx = '+JSON.stringify(x)+'\nn = sum(t > '+limit+' for t in x)\ncounts = [len(x)-n, n]\n'+call+'\nprint(counts)\nplt.ylabel("frames")\nplt.show()'};
    },
    trap:'同一个类别名重复出现会让柱形重叠。传入未经统计的六行原始记录，柱高不会自动变成计数。',
    apply:'比较两个固件版本的实时性，保持超时门槛和测试负载一致。两组帧数不相等时，补上总帧数与超时比例，再回看最慢的一帧。',
    question:'用平均耗时一根柱可以吗？',answer:'均值回答总体负载，超时次数回答期限违约。即使平均低于门槛，最长一帧也可能已经迟到。',
    url:'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.bar.html'
  },
  {
    id:'read_csv',lib:'pandas',fn:'pd.read_csv',use:'只取需要核对的前几帧',
    purpose:'从文件或内存文本读取分隔数据，默认返回一张有列名的表。nrows 限制读取的数据行数。',
    control:'读取行数',steps:['2 行','4 行','全量'],initial:0,
    draw(i){
      const n=[2,4,6][i],x=[230,240,890,250,260,220],out=x.slice(0,n),call='pd.read_csv(src'+(i===2?'':', nrows='+n)+')';
      return {input:'age_us = ['+x.join(', ')+']',call,output:n+' 行 × 2 列，最大帧龄 '+Math.max(...out)+' μs',
        from:x,to:out,fromName:'文件中的帧龄 · μs',toName:'读入的帧龄 · μs',
        why:n===2?'默认把第一行当表头。读两行得到 230 和 240 μs，第 3 帧的 890 μs 还没读进来。':
          '第 3 帧 890 μs 已读入。'+(n===4?'第 5、6 帧仍在这次统计之外。':'这次没有限制行数，统计了全部 6 帧。'),
        code:'from io import StringIO\nimport pandas as pd\nsrc = StringIO("""seq,age_us\n'+x.map((v,k)=>(k+1)+','+v).join('\n')+'\n""")\ndf = '+call+'\nprint(df.shape, df["age_us"].max())'};
    },
    trap:'没有表头的日志要指定 header=None 并传入 names，否则首条记录可能被当成列名。',
    apply:'处理数十万帧的采集文件，先预读几行核对分隔符、时间单位和列类型。确认后分块扫描全文件，累加各块有效行数并取所有块的最大帧龄，最后核对发送清单。',
    question:'为什么表里有 6 行，最大值还可能不可信？',answer:'先检查缺失值和类型。数值列的 max 默认忽略空值，字符串列按字典顺序比较。保留原行号再定位转换失败的记录。',
    url:'https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html'
  },
  {
    id:'rolling',lib:'pandas',fn:'Series.rolling',use:'追踪窗口平均与响应延迟',
    purpose:'按行建立滚动窗口，接 mean() 得到与输入索引对齐的均值序列。整数窗宽以行计。',
    control:'参与平均的记录数',steps:['2 行','3 行','4 行'],initial:1,
    draw(i){
      const w=i+2,x=[0,0,0,0,12,12,12,12],out=x.slice(w-1).map((_,k)=>x.slice(k,k+w).reduce((a,b)=>a+b,0)/w),call='x.rolling('+w+').mean()';
      return {input:'每 1 ms 一行，电压由 0 跳到 12 V',call,output:'前 '+(w-1)+' 项缺失，有效值 ['+out.join(', ')+'] V',
        from:x,to:out,fromName:'原值 · V',toName:'从 '+(w-1)+' ms 起 · V',
        why:'4 ms 处读到首个 12 V，其余 '+(w-1)+' 行还是 0。此时均值为 12 ÷ '+w+' = '+(12/w)+' V，到 '+(w+3)+' ms 才完全跟上。',
        code:'import pandas as pd\nx = pd.Series('+JSON.stringify(x)+')\ny = '+call+'\nprint(y.to_list())\nprint(y.dropna().to_list())'};
    },
    trap:'这里图上只画满窗后的有效点，横轴起点随窗宽变化。不能直接按两张图的像素位置估算延迟。',
    apply:'比较测速滤波方案时，用同一段速度跃变记录，按原时间索引报告首次越过门槛的时刻，再比较平稳段波动。若帧间隔不均，先检查按行取窗是否覆盖了所需时间。',
    question:'把 min_periods 改成 1 能消除滞后吗？',answer:'它允许开头用不满窗的样本求均值。窗口装满后仍按同样的窗宽工作，后面这次跃变的响应不变。',
    url:'https://pandas.pydata.org/docs/reference/api/pandas.Series.rolling.html'
  },
  {
    id:'value_counts',lib:'pandas',fn:'Series.value_counts',use:'数清状态码背后的分母',
    purpose:'把不同取值作为索引，返回每个值的出现次数或相对频率。默认排除缺失值。',
    control:'如何统计',steps:['已知计数','全部计数','已知占比'],initial:0,
    draw(i){
      const call='x.value_counts(' + ['','dropna=False','normalize=True'][i] + ')',out=[[3,2],[3,2,1],[60,40]][i];
      return {input:'0 正常，1 超时，末行无状态',call,output:['正常 3，超时 2','正常 3，超时 2，未知 1','正常 60%，超时 40%'][i],
        from:[0,1,0,0,1],to:out,fromKind:'scatter',toKind:'bar',fromName:'前五帧状态码',toName:['正常 / 超时 · 次','正常 / 超时 / 未知 · 次','正常 / 超时 · %'][i],
        why:['默认忽略末行缺失值，所以两柱合计只有 5 次。','把缺失值单列，3 + 2 + 1 正好等于输入的 6 帧。','只在 5 帧已知状态中归一化，超时占 2 ÷ 5 = 40%。代码乘 100 后才是百分数。'][i],
        code:'import pandas as pd\nx = pd.Series([0, 1, 0, 0, 1, None], dtype="Int64")\ncounts = '+call+'\nprint('+(i===2?'counts * 100':'counts')+')'};
    },
    trap:'默认按频次降序，最常见的状态可能变。多个版本并排绘制时先按状态码对齐，再读取数量。',
    apply:'整理通信记录的超时率，分别报告已知帧的超时比例和未知帧数量。若采集软件在拥堵时漏记状态，单报 40% 可能掩盖最坏情况。先核对各类总数与原始记录行数。',
    question:'未知那一帧会改变多少？',answer:'若总共恰好这 6 帧，未知帧可能正常也可能超时。总体超时率在 2/6 和 3/6 之间。整行丢失还要另查序号。',
    url:'https://pandas.pydata.org/docs/reference/api/pandas.Series.value_counts.html'
  }
];

const items=base.concat(scipy,plots,extra);
  const make=(tag,cls,value)=>{
    const el=document.createElement(tag);
    if(cls)el.className='fd-'+cls;
    if(value!=null)el.textContent=value;
    if(tag==='button')el.type='button';
    return el;
  };
  const group=(cls,value)=>make('div',cls,value);
  // 只替换当前读本自己的节点，兼容没有 replaceChildren 的旧版 WebView。
  const fill=(el,...children)=>{el.textContent='';children.forEach(child=>el.appendChild(child))};
  const button=(title,fn,cls='btn')=>{
    const b=make('button',cls,title);
    b.addEventListener('click',fn);
    return b;
  };
  const more=(label,child)=>{
    const row=make('details','more');
    row.append(make('summary','label',label),child);
    return row;
  };
  /** 每幅图独立计算统一刻度。切换示例时保留同一侧的量程，输入与输出允许单位不同。 */
  function drawChart(key,rows,index,prefix='fd'){
    const values=rows[index][key],kind=rows[index][key+'Kind']||'line';
    // 次数和百分比属于不同量纲。只有同名、同单位的图才共用量程。
    const all=rows.reduce((arr,r)=>r[key+'Name']===rows[index][key+'Name']?arr.concat(r[key]):arr,[]);
    const lo=Math.min(...all,0),hi=Math.max(...all,0);
    const x=i=>values.length>1?9+i*152/(values.length-1):85;
    const y=v=>66-54*(v-lo)/(hi-lo||1);
    const box=group('graph');
    box.className=prefix+'-graph';
    const svg=(tag,data)=>{
      const s=document.createElementNS('http://www.w3.org/2000/svg',tag);
      Object.keys(data).forEach(k=>s.setAttribute(k,data[k]));
      return s;
    };
    const chart=svg('svg',{viewBox:'0 0 170 80','aria-hidden':'true'});
    const shape=(tag,data)=>chart.append(svg(tag,data));
    shape('path',{d:'M1 12H169 M1 39H169 M1 66H169',stroke:'#c7eade','stroke-opacity':'.22','stroke-dasharray':'2 4'});
    shape('path',{d:'M1 '+y(0)+'H169',stroke:'#9ebaba','stroke-opacity':'.6'});
    if(kind==='line'||kind==='step'){
      const d=values.map((v,k)=>k&&kind==='step'?'H'+x(k)+'V'+y(v):(k?'L':'M')+x(k)+' '+y(v)).join(' ');
      shape('path',{d,fill:'none',stroke:'currentColor','stroke-linejoin':'round','stroke-width':2.1,'stroke-linecap':'round',pathLength:1,class:prefix+'-line'});
    }
    values.forEach((v,k)=>{
      if(kind==='bar')shape('rect',{x:x(k)-Math.min(6,46/values.length),y:Math.min(y(v),y(0)),width:Math.min(12,92/values.length),height:Math.max(1.6,Math.abs(y(v)-y(0))),fill:'currentColor',rx:1.2});
      if(kind!=='bar'||!v)shape('circle',{cx:x(k),cy:y(v),r:values.length>16?1.8:3.2,fill:'currentColor',stroke:'#102e35','stroke-width':.6});
    });
    box.setAttribute('role','img');
    box.setAttribute('aria-label',rows[index][key+'Name']+'，依次为 '+list(values));
    const caption=group('caption',rows[index][key+'Name']);
    caption.className=prefix+'-caption';
    box.append(caption,chart);
    return box;
  }
  /** 双向续学把缺行和重复时间戳分成两种现象。仅启用新协议的读本采用新编号，
   * 原离线读本仍保留第三项为重复值的旧约定。 */
  const extendedDiff={...base[0],control:'第 3 个时间戳',steps:['500 μs','550 μs','移去一条','250 μs'],
    draw(i){
      if(i!==2)return base[0].draw(i===3?2:i);
      const from=[0,250,750,1000],to=from.slice(1).map((n,k)=>n-from[k]);
      return {input:'t = '+list(from),call:'np.diff(t)',output:list(to),from,to,
        fromName:'时间戳 · μs',toName:'相邻间隔 · μs',toKind:'bar',
        why:'拿掉第三条记录后只剩 4 个时刻，跨过缺口的一段是 750 − 250 = 500 μs。真实日志还要核对帧号，才能区分记录缺失和采样变慢。',
        code:np+'t = np.array('+list(from)+', dtype=np.int64)\nprint(np.diff(t).tolist())'};
    }
  };
  /** 在 host 内按 initialKey 挂载函数读本，只有用户选择时才调用 options.change(id,sample)。
   * options.sample 是初始示例下标。diffFour 启用续学版四种时间戳。
   * 返回的 select(key) 保留原跳转行为，restore(id,sample) 就地恢复，不滚动或回传。 */
  function mount(host,initialKey='numpy',options={}){
    if(!host)return;
    const choices=options.diffFour?[extendedDiff,...items.slice(1)]:items;
    const find=key=>choices.find(m=>[m.id,m.lib,m.fn.toLowerCase()].includes(String(key).toLowerCase()))||choices[0];
    const root=group('desk'),header=group('head'),selector=make('details','pick'),drawer=group('contents');
    const card=group('card'),active=make('summary','picker'),lib=make('span','library'),hint=make('span','note');
    const menu=group('menu'),listBox=group('list'),heading=make('div','function');
    let selected,restoreSample;
    active.append(lib,make('span','choose','换个函数'));
    selector.append(active,drawer);
    drawer.append(menu,listBox);
    header.append(selector,hint);
    root.append(header,card);fill(host,root);
    const current=(b,yes)=>b.setAttribute('aria-pressed',String(yes));
    // 按库列出内容，展开前始终只看到一个函数与本次输入。
    function catalog(key){
      fill(listBox);
      Object.keys(libs).forEach((name,i)=>{
        let b=menu.children[i];
        if(!b){b=button(libs[name][0],()=>catalog(name),'tab');menu.append(b)}
        current(b,key===name);
      });
      listBox.append(group('intent',libs[key][1]));
      choices.filter(m=>m.lib===key).forEach(m=>{
        const b=button('',()=>select(m,true,m.initial,true),'entry');
        b.append(make('code','name',m.fn),make('span','',m.use));
        current(b,m===selected);
        listBox.append(b);
      });
    }
    selector.addEventListener('toggle',()=>{
      card.hidden=hint.hidden=selector.open;
      if(selector.open)catalog(selected.lib);
    });
    selector.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&selector.open){selector.open=false;active.focus();e.stopPropagation()}
    });
    /** 提供系统剪贴板与手动选中两条路径，复制动作不触发执行。 */
    function snippet(){
      const text=make('code','source'),pre=make('pre','snippet'),area=group('codebox');
      const copy=button('复制代码',async()=>{
        try{await navigator.clipboard.writeText(text.textContent);copy.textContent='已复制'}
        catch(e){
          const range=document.createRange(),sel=window.getSelection();range.selectNodeContents(text);
          sel.removeAllRanges();sel.addRange(range);copy.textContent='代码已选中，请手动复制';
        }
      },'copy');
      pre.append(text);area.append(copy,pre);
      return {area,update(code){text.textContent=code;copy.textContent='复制代码';pre.scrollLeft=0}};
    }
    function select(m,scroll,sample,user=false){
      selected=m;
      root.dataset.function=m.id;
      selector.open=false;
      lib.textContent=libs[m.lib][0];
      hint.textContent=libs[m.lib][1];
      card.hidden=hint.hidden=false;
      fill(card);fill(heading);
      heading.append(make('code','title',m.fn),make('span','desc',m.use));
      const field=group('screen'),graphic=group('graphs'),input=make('code','input'),call=make('code','call'),output=make('code','output');
      const outLine=group('output-line'),why=group('why'),control=group('control'),steps=group('steps');
      const caption=group('cap');caption.append(make('span','',m.control),make('small','','模拟演示'));
      steps.setAttribute('role','group');steps.setAttribute('aria-label',m.control);
      control.append(caption,steps);
      outLine.append(make('span','', '→'),output);outLine.setAttribute('aria-live','polite');
      field.append(input,call,graphic,outLine);
      const snip=snippet(),body=group('body'),sheet=group('sheet'),next=group('next');
      const link=make('a','doc',libs[m.lib][0]+' 官方文档 ↗');
      link.href=m.url;link.target='_blank';link.rel='noopener noreferrer';
      body.append(group('application',m.apply),group('trap',m.trap),link);
      const rows=m.steps.map((_,k)=>m.draw(k));
      let index=m.initial;
      function change(i,notify=false){
        index=i;
        const r=rows[i];
        input.textContent=r.input;call.textContent=r.call;output.textContent=r.output;
        fill(graphic,drawChart('from',rows,i),drawChart('to',rows,i));
        why.textContent=r.why;
        Array.from(steps.children).forEach((b,j)=>current(b,j===i));
        snip.update(r.code);
        if(notify)options.change?.(m.id,i);
      }
      m.steps.forEach((name,i)=>steps.append(button(name,()=>change(i,true),'step')));
      restoreSample=i=>{if(index!==i)change(i)};
      change(Number.isInteger(sample)&&sample>=0&&sample<rows.length?sample:index);
      sheet.append(more('在 Python 里复现',snip.area),more('用在工作中，怎么检验？',body),more(m.question,group('application',m.answer)));
      if(window.RiverAsk)next.append(button('继续追问',()=>{
        const r=rows[index];
        window.RiverAsk.open({title:m.fn+' · '+m.use,section:libs[m.lib][0],context:['模拟示例',m.purpose,r.input,r.call+' → '+r.output,r.why].join('\n'),hints:[{question:m.question,answer:m.answer},{question:'这一步为什么得到这个结果？',answer:r.why},{question:'换成实际数据要留意什么？',answer:m.trap}]});
      },'ask'));
      const after=choices[(choices.indexOf(m)+1)%choices.length];
      next.append(button('下一个 · '+after.fn+' →',()=>select(after,true,after.initial,true),'forward'));
      card.append(heading,group('purpose',m.purpose),field,control,why,sheet,next);
      if(scroll){
        active.focus({preventScroll:true});
        const rect=root.getBoundingClientRect();
        if(rect.top<38||rect.top>140)root.scrollIntoView({block:'start',behavior:'auto'});
      }
      if(user)options.change?.(m.id,index);
    }
    select(find(initialKey),false,options.sample);
    return {
      select(key){select(find(key),true)},
      restore(id,sample){
        const m=choices.find(item=>item.id===id);
        if(!m||!Number.isInteger(sample)||sample<0||sample>=m.steps.length)return false;
        if(selected===m)restoreSample(sample);
        else select(m,false,sample);
        return true;
      }
    };
  }
  /** 提供只含名称和用途的搜索目录。读取时不计算示例、不修改断点。 */
  function catalog(){
    return items.map(({id,lib,fn,use})=>({id,lib:libs[lib][0],fn,use}));
  }
  /** 探索与知识目录共用的函数检索。query 是输入法提交后的纯文本。
   * 返回按名称、库与用途排序的公开目录项。全角输入和常用库别名归一到同一函数，
   * 不执行用户输入，也不调用示例、触发试算或改变选中的函数。 */
  const key=text=>String(text??'').normalize('NFKC').trim().toLowerCase()
    .replace(/\([^()]*\)$/,'').replace(/[\s.·_-]/g,'');
  let lookup;
  function search(query){
    const q=key(query);
    if(!q)return [];
    if(!lookup)lookup=catalog().map(item=>{
      const {id,lib,fn,use}=item;
      const full=fn.replace(/^np\./,'numpy.').replace(/^pd\./,'pandas.')
        .replace(/^plt\./,'matplotlib.pyplot.').replace(/^signal\./,'scipy.signal.');
      return {item,names:[id,fn,full].map(key),library:key(lib),description:key(use)};
    });
    const groups=[[],[],[],[]];
    for(const {item,names,library,description} of lookup){
      if(names.includes(q))groups[0].push(item);
      else if(names.some(name=>name.includes(q)))groups[1].push(item);
      else if(library.includes(q)||'python'.includes(q))groups[2].push(item);
      else if(description.includes(q))groups[3].push(item);
    }
    return groups.flat();
  }
  /** 选择公开示例时按函数编号取模型副本。未知编号返回空，禁止回落到另一组实验。
   * 图、说明和代码共用 draw 的结果。只在本地计算并绘制，不运行用户输入。 */
  function model(id,options={}){
    const item=id==='diff'&&options.diffFour?extendedDiff:items.find(m=>m.id===id);
    if(!item)return null;
    return {...item,lib:libs[item.lib][0],steps:item.steps.slice(),
      chart:(side,rows,index)=>drawChart(side,rows,index,'rpy')};
  }
  window.RiverFunctions={mount,catalog,search,model};
})();
