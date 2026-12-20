/* 课前工程草图。只展示输入、对象和要比较的环节；不读取预测、考题或验收结果。
 * 图中文字和路径均来自下方固定图稿，用户输入、URL 和学习记录不拼入 SVG。 */
(() => {
  'use strict';
  const ink='#155b53', pencil='#719d91', fine='#a8c7b9', shade='#dcebe1', paper='#fffdf5',
    warm='#d76821', light='#ffe4b7', dark='#143e42';
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const path=(d,c=ink,w=1.4,f='none',extra='')=>`<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const box=(x,y,w,h,f=paper,c=ink,r=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${c}" stroke-width="1.3"/>`;
  const dot=(x,y,r=2,c=ink,b='none',width=1.2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${b}" stroke-width="${width}"/>`;
  const label=(x,y,text,size=11,c=dark)=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${c}">${text}</text>`;
  const dash=d=>path(d,pencil,1,'none','stroke-dasharray="3 4"');
  const group=(x,y,art,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
  const turn=(deg,art)=>`<g data-rs-turn="${deg}">${art}</g>`;
  const repeatAround=(n,art)=>repeat(n,i=>`<g transform="rotate(${i*360/n})">${art(i)}</g>`);
  const draw=(d,c=warm,w=2)=>path(d,c,w,'none','data-rs-draw="" pathLength="1" stroke-dasharray="1 1"');
  const trail=(d,x,y)=>path(d,warm,1.9,'none','data-rs-trail="" pathLength="1" stroke-dasharray="1 1"')+
    dot(x,y,4.2,warm,paper,1.3);
  const ground=(x,y,w)=>path(`M${x} ${y}h${w}`,pencil,1)+repeat(Math.floor(w/6),i=>path(`M${x+3+i*6} ${y}l-3 4`,fine,.8));
  const ticks=(x,y,size,count)=>path(`M${x} ${y}h${size}`,pencil,1)+
    repeat(count+1,i=>path(`M${x+i*size/count} ${y}v${i%5?3:6}`,pencil,1));
  const arrow=(x,y)=>path(`M${x-4} ${y-4}l4 4 -4 4`);
  const pin=(x,y)=>dot(x,y,3.2,paper,ink,1.4);
  const uncertain=(x,y)=>dot(x,y,9,paper,pencil)+label(x,y+4,'?',13);

  /** 码盘、读头与时序线。角位和刻度仅作部件示意，不把转轴动画的角度冒充计算值。 */
  function encoder(day){
    const dial=group(59,61,
      dot(0,0,40,shade,ink)+dot(0,0,36,paper,pencil)+
      turn(30,repeatAround(36,i=>path(i%3?'M0 -33V-28':'M0 -33V-24',i%3?pencil:ink,2.1))+
        dot(0,0,21,shade,pencil)+repeatAround(3,()=>dot(0,-15,3,paper,ink))+
        path('M0 -9V-32',warm,2.4)+dot(0,-32,3,warm))+
      dot(0,0,9,paper,ink)+dot(0,0,4,ink));
    const terminal=group(133,29,
      label(8,0,day===5?'时钟甲':'采样')+label(83,0,day===5?'时钟乙':'使用')+
      dash('M8 9V52M83 9V52')+ticks(0,58,95,15)+label(49,78,'时间  t')+
      trail('M-22 32H8V16H24V32H40V16H56V32H83',83,32)+pin(8,32));
    return dial+box(90,49,22,24,ink)+path('M97 55V67M102 55V67',light,1.3)+terminal;
  }

  /** 数据通路中留空等待区，避免在题面预先给出积压、丢弃和读出顺序。 */
  function queue(day){
    const pair=day===3 || day===4;
    const blocks=pair?['甲','乙']:['','','',''],width=pair?40:20;
    return ticks(18,99,213,30)+label(46,27,day===6?'写入':'到达')+
      label(125,27,pair?'缓冲区':'队列')+label(206,27,day===6?'读回':'处理')+
      repeat(3,i=>box(18+i*5,42+i*5,30,22,i===2?paper:shade)+
        (i===2?path('M33 59H53M33 65H45',pencil,1.1):''))+
      path('M57 63H80M168 63H190')+arrow(77,63)+arrow(189,63)+
      path('M82 42H168M82 83H168',ink,2)+
      repeat(blocks.length,i=>box(85+i*width,49,width-3,27,i===0?light:paper,pencil,2)+
        label(83.5+(i+.5)*width,67,blocks[i]))+
      dot(209,63,18,shade,ink)+repeatAroundAt(209,63,12)+
      group(209,63,turn(210,path('M0 -11V0L7 3',ink,1.8)))+dot(209,63,2)+
      trail('M43 75V89Q43 93 47 93H203Q209 93 209 87V82',209,82);
  }
  function repeatAroundAt(x,y,n){
    return group(x,y,repeatAround(n,()=>path('M0 -15V-13',pencil,1)));
  }
  /** 用示波器的小网格表现输入。没有物理刻度的波形是示意，不能读出候选频率。 */
  function scope(day){
    const signal='M28 64C42 20 56 20 70 64S98 108 112 64S140 20 154 64S182 108 196 64';
    const sample=i=>Math.round((64-33*Math.sin(i*Math.PI/4))*10)/10;
    return box(15,16,223,93,shade,ink,8)+box(22,23,180,79,paper,pencil,4)+
      repeat(9,i=>path(`M${28+i*21} 26V98`,shade,1))+
      repeat(5,i=>path(`M25 ${32+i*16}H199`,i===2?fine:shade,1))+
      draw(signal,ink,1.8)+repeat(17,i=>{
        const x=28+i*10.5,y=sample(i);
        return (day===4&&i>=7&&i<=9)?'':path(`M${x} 64V${y}`,fine,.8)+dot(x,y,2.4,warm,paper,.7);
      })+path('M209 33H230M209 37H230',ink,1)+dot(219.5,55,9,paper,ink)+
      group(219.5,55,turn(90,path('M0 0L4 -5',ink,2)))+
      repeat(3,i=>box(211,73+i*9,17,5,i===day%3?light:paper,pencil,1));
  }
  /** 先看输入，再由读者推导平滑后的输出。模拟前端改画电阻、电容和转换器。 */
  function filter(day){
    if(day>=4&&day!==5){
      return path('M21 47H45L49 39L57 55L65 39L73 55L81 39L89 55L93 47H148M113 47V71M100 71H126M100 77H126M113 77V91M102 91H124M106 96H120M110 101H116')+
        dot(113,47,2.5)+pin(21,47)+label(69,28,'R')+label(89,79,'C')+
        path('M148 22H182L197 47L182 72H148Z',ink,1.5,shade)+label(170,51,'ADC',12)+
        trail('M197 47H205V35H218V47H231',231,47)+path('M17 83Q34 50 51 83T85 83',pencil,1.3);
    }
    return label(40,23,'输入')+label(201,23,'输出')+
      ticks(18,97,215,25)+path('M16 78H41V51H73M64 47L69 51L64 55',ink,1.8)+
      repeat(5,i=>box(78+i*19,34,17,37,i===0?light:paper,i===0?warm:ink,2))+
      path('M78 76V82H171V76M178 52H195')+arrow(194,52)+uncertain(211,52)+
      trail('M41 78V51H71Q75 51 75 47V30Q75 24 81 24H165Q171 24 171 30',171,30);
  }

  /** 标定台左侧是可调基准，右侧只标测量平面，不画校正后的拟合曲线。 */
  function calibrate(day){
    const angle=[3,4,6].includes(day);
    const points=angle?
      repeat(12,i=>{
        const t=(i+(day===4 ? .5 : 0))*Math.PI/6;
        return pin(178+33*(.1+1.1*Math.cos(t)),60-33*(-.05+.9*Math.sin(t)));
      }):
      pin(138,87)+pin(173,day===2?65:59)+pin(208,31);
    return box(18,20,81,85,shade,ink,6)+box(24,26,69,34,paper,pencil,2)+
      path('M34 50Q58 21 82 50',pencil)+repeat(9,i=>group(58,60,
        `<g transform="rotate(${(i-4)*14})">${path('M0 -24V-21',ink,1)}</g>`))+
      group(58,57,turn(56,path('M0 0L10 -17',warm,2)))+dot(58,57,2.5,ink)+
      dot(43,81,13,paper,ink)+dot(43,81,9,shade,pencil)+path('M43 81L37 75')+
      pin(80,75)+pin(80,90)+trail('M80 90H96Q110 90 110 75V51Q110 38 123 38',123,38)+
      path('M128 99V25M124 30L128 25L132 30M128 99H225',ink,1.2)+arrow(225,99)+
      label(147,24,angle?'Y':day===5?'温度':'电压',10)+
      label(210,113,angle?'X':'读数',10)+
      (angle?dash('M128 60H225M178 24V99'):dash('M173 57V99M128 57H173'))+points;
  }

  /** 只把候选的两端标记出来；跨过零点时方向由读者判断。 */
  function tach(day){
    return group(64,65,
      repeatAround(24,()=>path('M-3 -38V-44H3V-38',ink,1.2,shade))+
      dot(0,0,38,paper,ink)+dot(0,0,33,shade,pencil)+
      repeatAround(6,()=>dot(0,-23,6,paper,pencil))+
      dot(0,0,13,paper,ink)+dot(0,0,6,ink)+
      path('M0 -44V-49',ink,1.5)+label(0,-52,'0')+
      draw('M-15 -26L-23 -40M15 -26L23 -40',warm,2.4))+
      label(132,24,'位置')+label(214,24,day===3?'单圈':'计数')+
      path('M119 31V94H228')+arrow(228,94)+
      dash('M125 38H222M125 84H222')+
      repeat(5,i=>path(`M${135+i*20} 94V98`,pencil,1))+
      pin(135,40)+pin(215,82)+
      path('M135 46V89M215 34V76',fine,1,'none','stroke-dasharray="2.5 3"')+
      uncertain(175,60)+label(173,110,'采样时刻',10);
  }
  function chip(x,y,side,text){
    const r=side/2;
    return group(x,y,
      repeatAround(4,()=>repeat(8,i=>path(`M${r*(i-3.5)/5} ${-r}v-6`,ink,2)))+
      box(-r,-r,side,side,ink,ink,3)+box(4-r,4-r,side-8,side-8,dark,pencil,1)+
      dot(9-r,9-r,1.8,light)+label(0,5,text,14,paper));
  }
  function port(day){
    const title=['乘法','参考','轴 A','上拍','进入','预期'][day-1];
    const below=['除法','输出','轴 B','本拍','退出','实收'][day-1];
    return box(19,24,95,74,paper,ink,5)+path('M19 39H114M48 39V98',pencil,1)+
      dot(28,32,2,ink)+dot(35,32,2,pencil)+dot(42,32,2,fine)+
      label(34,60,title,10)+label(34,86,below,10)+
      path('M58 50H85M66 56H100M58 62H80M58 76H76M66 82H91M58 88H84',pencil,1.8)+
      path('M114 50H140L145 45H155M114 83H140L145 89H155',pencil,1.2)+
      trail('M114 61H125L136 72H154',154,72)+chip(193,65,59,'C')+
      ground(165,106,56);
  }
  /** 时间线上强调两个候选事件与观察游标，不给出任务调度后的完成时刻。 */
  function schedule(day){
    const names=[['采样','测速'],['普通帧','慢帧'],['读','写'],['故障','恢复'],['请求','确认'],['写入','重启']][day-1];
    return ticks(59,94,171,25)+label(210,112,'时间  t',10)+
      label(32,43,names[0])+label(32,77,names[1])+
      path('M59 18V94M60 39H230M60 73H230',pencil,1)+
      box(68,29,42,19,shade,ink,2)+box(157,29,24,19,shade,ink,2)+
      box(92,63,57,19,light,warm,2)+
      repeat(6,i=>path(`M${95+i*8} 79l8 -13`,warm,.85))+
      uncertain(198,73)+dash('M123 17V94')+
      trail('M123 16V94',123,94)+path('M118 12H128L123 21Z',warm,1,light);
  }
  function fan(x,y,scale=1){
    const blade=path('M-4 -7C-12 -24 5 -35 15 -25Q20 -20 13 -17Q4 -14 5 -6Z',ink,1.25,shade);
    return group(x,y,
      box(-39,-39,78,78,paper,ink,8)+
      repeatAround(4,()=>dot(-32,-32,2,paper,pencil))+
      dot(0,0,33,paper,pencil)+turn(120,repeatAround(5,()=>blade)+
        dot(0,0,9,ink)+dot(0,-4,2.3,light)),scale);
  }
  /** 只画输入阶跃和采样刻度，不暗示数值近似与连续响应的大小关系。 */
  function plant(day){
    const thermometer=box(49,18,16,59,paper,ink,8)+dot(57,83,15,paper,ink)+
      path('M57 64V83',warm,5)+dot(57,83,8,warm)+
      repeat(8,i=>path(`M69 ${24+i*6}h${i%2?5:10}`,pencil,1.2));
    return (day===5?thermometer:fan(58,62))+
      path('M118 20V94H231M114 24L118 20L122 24')+arrow(231,94)+
      label(156,24,day===5?'温度':'速度')+label(203,109,'时间  t',10)+
      label(211,34,'目标',10)+
      trail('M104 94H136V40H225',225,40)+
      repeat(5,i=>path(`M${136+i*18} 90V98`,pencil,1.35))+
      (day===2||day===6?repeat(4,i=>path(`M${145+i*18} 94V99`,warm,1.2)):'')+
      uncertain(185,67);
  }
  function feedback(day){
    const measure=day===5?'测量':day===3?'反馈延迟':'反馈';
    return label(28,31,'目标')+label(101,24,'控制器')+
      path('M10 49H37M55 49H77M124 49H160')+arrow(35,49)+arrow(76,49)+arrow(160,49)+
      pin(12,49)+dot(46,49,9,shade,ink)+path('M41 44L51 54M41 54L51 44')+
      label(33,43,'+')+label(36,69,'−',14)+
      box(78,32,45,34,ink,ink,4)+label(100,53,'PI',14,paper)+fan(193,49,.74)+
      trail('M193 78V89Q193 96 186 96H54Q46 96 46 88V59',46,59)+
      path('M41 64L46 59L51 64',warm,1.6)+
      box(95,84,56,24,paper,pencil,3)+label(123,100,measure);
  }
  function vibration(day){
    const waveform=(y,mix)=>'M'+Array.from({length:97},(_,i)=>{
      const a=i*Math.PI/24;
      const value=mix ? .8*Math.sin(a)+.6*Math.sin(2*a) : Math.sin(a);
      return (134+i)+','+(y-value*10).toFixed(1);
    }).join('L');
    return fan(56,62,.82)+ground(17,97,77)+
      box(46,16,20,14,light,warm,2)+dot(56,23,2,warm)+
      path('M66 23H91Q102 23 102 35V65H112',pencil)+
      label(123,44,'A')+label(123,85,'B')+
      path('M133 40H231M133 81H231',fine,1)+
      draw(waveform(40,false),ink,1.55)+draw(waveform(81,true),warm,1.55)+
      label(182,19,day===3?'训练窗':'振动信号')+ticks(134,101,96,10);
  }
  function replay(day){
    const inputs=day===4?['A17','B18','A19']:day===3?['#3','#4','#5']:['位置','振动'];
    const y=i=>inputs.length===2?39+43*i:28+33*i;
    return repeat(inputs.length,i=>box(16,y(i)-12,55,24,i===0?light:paper,i===0?warm:ink,3)+
        label(43.5,y(i)+4,inputs[i])+path(`M71 ${y(i)}H91Q99 ${y(i)} 99 ${y(i)+(i? -6:6)}V61H131`,pencil,1.1))+
      trail('M99 61H127',127,61)+
      box(131,25,95,74,shade,ink,5)+box(137,31,83,49,paper,pencil)+
      path('M162 42L173 48L162 54Z',ink,1,ink)+
      path('M147 69H209',ink,1.5)+dot(182,69,3,warm)+label(181,52,'?',12)+
      repeat(9,i=>path(`M${143+9*i} 85V91`,pencil,1.3))+
      label(179,112,day===4?'取第 17 帧':'事件回放',10);
  }
  // 开场图名跟随日课；图中的橙线对应那天要追踪的量，绝不表示通过或失败。
  const plates=[
    [encoder,'编码器 / 位置时限','位置采样 / 文件行号','位置帧 / 读事务','缓存位置 / 使用时刻','时间戳 / 时钟偏移','五帧回放 / 接收条件'],
    [queue,'位置帧 / 等待时间','生产速率 / 队列容量','交替写入 / 读出时刻','参数版本 / 提交点','显示刷新 / 归档进度','参数写入 / 读回时刻'],
    [scope,'连续电压 / 采样时刻','观测时间 / 频率格','采样点数 / 窗函数','采样间隔 / 缺口','转速 / 干扰频率','频谱 / 线路时序'],
    [filter,'输入变化 / 五点窗口','位移阶跃 / 响应时限','输入分段 / 递推状态','模拟输入 / 采样频率','平滑窗口 / 延迟预算','增益与偏置 / 量程'],
    [calibrate,'基准电压 / 待定直线','留出样本 / 残差','双路读数 / 坐标平面','相位偏差 / 正交假设','温度探头 / 标定量程','参考角 / 跨零读数'],
    [tach,'计数零点 / 候选路径','位置刷新 / 观测窗口','两路信号 / 角度展开','位置差 / 时间差','变速轨迹 / 跟随时刻','正反转 / 有效样本'],
    [port,'中间量 / 类型上限','冻结预期 / 输出值','双轴输入 / 历史状态','计数时刻 / 更新条件','采集时间 / 程序耗时','测试向量 / 运行结果'],
    [schedule,'任务抢占 / 截止时间','逐帧耗时 / 交付时限','缓冲区 / 访问顺序','输入记录 / 恢复门槛','事务编号 / 回包时间','提交时刻 / 掉电位置'],
    [plant,'风扇电机 / 时间常数','目标转速 / 计算步长','指令 / 生效时刻','电机模型 / 更新间隔','温度探头 / 时间尺度','恒定输入 / 漏拍位置'],
    [feedback,'积分顺序 / 电机速度','积分开关 / 稳态目标','速度指令 / 延迟时长','输出限幅 / 积分状态','模型预测 / 测量时刻','控制参数 / 负载变化'],
    [vibration,'振动探头 / 两段输入','加速度 / 频带范围','训练样本 / 分类边界','风扇转速 / 数据批次','产品工况 / 判断成本','采样窗口 / 更新时间'],
    [replay,'两类记录 / 使用时间','输入清单 / 验收规则','请求编号 / 应答顺序','交替写入 / 取帧时刻','工作负载 / 交付规格','失败样本 / 重现条件']
  ];

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const visible=new Set();
  // display:none 后不能依赖 getAnimations() 找回已分离图元。保存本次画线的真实句柄。
  const flights=new WeakMap();
  const watch='IntersectionObserver' in window && new IntersectionObserver(entries=>{
    for(const entry of entries){
      const b=entry.target;
      if(!b.isConnected){watch.unobserve(b);continue}
      if(entry.isIntersecting&&entry.intersectionRatio>=.35){
        visible.add(b);
        if(!b.dataset.played&&!document.hidden)play(b);
      }else{
        visible.delete(b);stop(b);
      }
    }
  },{threshold:[0,.35]});
  function stop(b){
    flights.get(b)?.forEach(animation=>animation.cancel());
    flights.delete(b);
  }
  document.addEventListener('visibilitychange',()=>{for(const b of visible){
    if(document.hidden)stop(b);else if(!b.dataset.played)play(b);
  }});

  /** 同一条路径同时控制笔触和笔尖，按弧长均匀取点，避免交叉曲线的转弯处跳位。
   * 所有图元在 DOM 中的初始值都是完整静帧，中途取消无需补绘结果。 */
  function play(b){
    stop(b);
    b.dataset.played='1';
    if(reduced.matches||!b.animate||document.hidden)return;
    const playing=[];
    flights.set(b,playing);
    const timing={duration:1320,easing:'cubic-bezier(.28,.1,.21,1)',fill:'backwards'};
    b.querySelectorAll('[data-rs-turn]').forEach(g=>playing.push(g.animate(
      [{transform:'rotate('+(-Number(g.dataset.rsTurn))+'deg)'},{transform:'rotate(0deg)'}],timing)));
    b.querySelectorAll('[data-rs-draw],[data-rs-trail]').forEach((p,i)=>{
      const beat={...timing,delay:100+i*120};
      playing.push(p.animate([{strokeDashoffset:1},{strokeDashoffset:0}],beat));
      if(!p.hasAttribute('data-rs-trail'))return;
      const tip=p.nextElementSibling, length=p.getTotalLength(),end=p.getPointAtLength(length);
      const frames=Array.from({length:81},(_,k)=>{
        const at=p.getPointAtLength(length*k/80);
        return {transform:'translate('+(at.x-end.x)+'px,'+(at.y-end.y)+'px)'};
      });
      playing.push(tip.animate(frames,beat));
    });
  }
  // 读本会反复重建题面。随节点离场释放观察者，避免隐藏旧课继续绘制。
  class SketchFrame extends HTMLElement{
    connectedCallback(){
      const b=this.firstElementChild;
      this.configure=()=>{
        b.disabled=reduced.matches;
        b.setAttribute('aria-label',b.dataset.note+(b.disabled?'':'。重播示意动画'));
        if(b.disabled)stop(b);
      };
      this.configure();
      reduced.addEventListener?.('change',this.configure);
      if(watch)watch.observe(b);
      else play(b);
    }
    disconnectedCallback(){
      const b=this.firstElementChild;
      if(watch)watch.unobserve(b);
      visible.delete(b);stop(b);
      reduced.removeEventListener?.('change',this.configure);
    }
  }
  customElements.define('river-lesson-sketch',SketchFrame);

  /** 在日课场景旁挂载一次。id 仅查找固定的周次与课次，无效编号保留文字课文。 */
  function mount(host,id){
    const [w,d]=String(id).split('-').map(Number),plate=plates[w-1];
    if(!plate||!plate[d]||d<1)return;
    const el=document.createElement('river-lesson-sketch'),b=document.createElement('button');
    const [left,right]=plate[d].split(' / ');
    b.type='button';b.className='rs-plate';
    b.dataset.note=left+'与'+right+'的场景示意';
    b.innerHTML=`<svg viewBox="0 0 252 140" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
      ${plate[0](d)}
      ${label(60,130,left,12)}${label(188,130,right,12)}
      <g class="rs-again">${path('M237 11A5.5 5.5 0 1 1 236 17M237 7V12H242',pencil,1.4)}</g>
    </svg>`;
    b.onclick=()=>play(b);
    el.append(b);host.replaceChildren(el);
  }
  window.RiverSketch={mount};
})();
