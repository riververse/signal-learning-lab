'use strict';
// 本地知识库应用。输入只来自同目录的快照，页面没有文档编辑器或飞书写入通道。
const {topics, groups} = window.LIBRARY;
const $ = (s, p = document) => p.querySelector(s);
const all = (s, p = document) => Array.from(p.querySelectorAll(s));
const byId = new Map(topics.map(n => [n.key,n]));
const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 moon:'<path d="M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 folder:'<path d="M3 7V5a1 1 0 0 1 1-1h6l2 2h8a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 2h18"/>',
 out:'<path d="M6 18 18 6M7 6h11v11"/>', next:'<path d="m9 6 6 6-6 6"/>',
 arrow:'<path d="M3.5 12h17M14 5.5l6.5 6.5-6.5 6.5"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
 book:'<path d="M12 6C9 4 6 3.5 2 4.5v14C6 17.5 9 18 12 20c3-2 6-2.5 10-1.5v-14C18 3.5 15 4 12 6Zm0 0v14"/>',
 bookmark:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.5L5 21Z"/>',
 doc:'<path d="M13.5 2.5H6A1.5 1.5 0 0 0 4.5 4v16A1.5 1.5 0 0 0 6 21.5h12a1.5 1.5 0 0 0 1.5-1.5V8.5L13.5 2.5Zm0 0v6h6M8.5 12h7m-7 4H14"/>',
 stack:'<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
 sunrise:'<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 2v4M3 7l2.5 2.5M21 7l-2.5 2.5M2 13h1m18 0h1"/>',
 wind:'<path d="M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3"/>',
 mountain:'<path d="m1 19 8-15 8 15H1Zm12-8 3-5 7 13h-6M6 10l3 2 3-2"/>',
 c:'<path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path stroke-width="2.3" d="M15 9a4.3 4.3 0 1 0 0 6"/>',
 core:'<path d="m12 2 10 5.7v8.6L12 22 2 16.3V7.7Zm0 20V12L2 7.7M12 12l10-4.3M7 5l10 5v5l-5 2.6M7 10v5l5 2.6"/>',
 hardware:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v5l4 4v9m6-18v6l-2 2v4M3 17h4v-5l-4-4M21 14l-2 2v5"/><circle cx="15" cy="16" r="1.5"/><circle cx="11" cy="8" r="1.5"/>',
 algorithm:'<rect x="9" y="2" width="6" height="5" rx="1"/><path d="M12 7v10m-8 0v-5h16v5"/><rect x="1.5" y="17" width="5" height="5" rx="1"/><rect x="9.5" y="17" width="5" height="5" rx="1"/><rect x="17.5" y="17" width="5" height="5" rx="1"/>',
 mcu:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3M9 9h6v6H9Z"/>',
 linux:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m6 9 3 3-3 3m6 0h5"/>',
 design:'<path d="m12 2 5 3v5l-5 3-5-3V5Zm-5 8-5 3v6l5 3 5-3 5 3 5-3v-6l-5-3m-5 3v6m-10-6 5 3 5-3 5 3 5-3M7 16v6m10-6v6M7 5l5 3 5-3m-5 3v5"/>',
 rtos:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 1.5M9 2h6m-3 0v3m6 2 2-2"/>',
 libraries:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5M8 4.5l9 5v4"/>',
 osal:'<path d="M2 6c7 5 13-6 20 0M2 12c7 5 13-6 20 0M2 18c7 5 13-6 20 0"/>',
 protocol:'<circle cx="5" cy="6" r="3"/><circle cx="19" cy="18" r="3"/><path d="M8 6h11l-3-3m3 3-3 3m0 9H5l3-3m-3 3 3 3"/>',
 debug:'<rect x="6" y="6" width="12" height="15" rx="6"/><path d="M6 12h12m-6 0v9M8 7 6 3m10 4 2-4M3 7l3 3m12 0 3-3M2 14h4m12 0h4M3 21l4-3m10 0 4 3"/>',
 tools:'<path d="M21 7a6 6 0 0 1-8 7L6 21a2 2 0 0 1-3-3l7-7a6 6 0 0 1 7-8l-4 4 4 4Z"/>',
 equipment:'<rect x="2" y="4" width="20" height="15" rx="2"/><path d="M5 12h3l2-5 3 9 2-5h4M7 19v2m10-2v2"/>',
 power:'<path d="M5 19C-1 5 16 8 21 2c0 12-4 20-16 17Zm-3 3 13-12"/>',
 engineering:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>'
};
function icon(key) {
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>';
}
all('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon)});


let toastTimer;
function say(s){
 clearTimeout(toastTimer); $('#toast').textContent=s;
 toastTimer=setTimeout(()=>{$('#toast').textContent=''},2200);
}
// 本地偏好和收藏仅使用当前浏览器。禁用存储时仍可查阅，提示本次会话的范围。
const keyPrefix='river-read-v1-';
function get(key,def){try{return JSON.parse(localStorage.getItem(keyPrefix+key))??def}catch{return def}}
function set(key,value){try{localStorage.setItem(keyPrefix+key,JSON.stringify(value))}catch{say('浏览器限制本地存储，本次有效')}}
const saved=new Set([].concat(get('bookmarks',[])).filter(id=>byId.has(id)));
let dark=get('dark',false);
const themeButton=$('#theme');
const eclipse=window.RiverEclipse?.attach(themeButton,document.documentElement,next=>{
 dark=next;set('dark',dark);paintTheme(true);
});
function paintTheme(manual=false){
 document.documentElement.dataset.theme=dark?'dark':'light';
 if(eclipse){eclipse.sync(dark,false,manual);return}
 const el=$('#theme'); el.innerHTML=icon(dark?'sun':'moon');
 el.title=dark?'切换浅色模式':'切换深色模式'; el.setAttribute('aria-label',el.title);
}
if(!eclipse)themeButton.onclick=()=>{dark=!dark;set('dark',dark);paintTheme()};
paintTheme();
const mark=(id)=>'<button class="square save" data-save="'+id+'" aria-pressed="'+saved.has(id)+'" aria-label="'+(saved.has(id)?'取消收藏':'收藏')+' '+escapeHTML(byId.get(id).label)+'" title="'+(saved.has(id)?'取消收藏':'收藏')+'">'+icon('bookmark')+'</button>';
const tone=['jade','blue','ochre','plum','jade','blue','ochre','plum','jade','blue','ochre','jade','blue','ochre','plum','jade','jade'];
const badge=i=>'<span class="badge '+tone[i]+'">'+icon(topics[i].key)+'</span>';

const e=escapeHTML;
const main=$('main'),search=$('#search'), query=$('#query');
const goTopic=i=>'#topic/'+topics[i].key;
const crumb=(s,t)=>`<div class="crumb"><a href="./index.html#chapter-0">知识总览</a>${t?icon('next')+'<a href="./index.html#chapter-'+t.group+'">'+groups[t.group]+'</a>':''}${icon('next')}${e(s)}</div>`;
// 例题均为独立设定。用专题键和知识点标题对应，调整专题或知识点顺序时不会错放例子。
// 把答案与边界放在同一个展开区，不从浏览历史推断掌握程度。
const workedNotes = {
 c:{
  '类型与内存布局':['一个结构体先放 1 字节标记，再放 4 字节计数。计数必须从 4 的倍数偏移处开始，结构体也按 4 字节对齐。总共多大？','标记占偏移 0，偏移 1～3 留空，计数占 4～7，一共 8 字节。用 sizeof 看整体大小，用 offsetof 看成员偏移。换编译器或对齐选项后重新检查。'],
  '指针与参数传递':['调用前 x 为 3，y 为 8。把 x 的地址交给函数形参 p，先执行 *p = 5，再执行 p = &y。返回后 x、y 各是多少？','第一次沿地址写入 x，所以 x 变为 5。第二次只让形参指向 y，未写入 y，所以 y 仍为 8。若再执行 *p = 9，y 才会变化。'],
  '编译、链接与启动':['两个全局整数，一个初值为 7，另一个没有写初值。假设程序从只读存储器启动，变量在内存中运行。进入 main 时应该读到什么？','按常见启动流程，先复制含初值 7 的数据段，再清零另一个变量所在的区域，进入 main 时分别读到 7 和 0。用链接映射表核对位置，显式保留的免初始化区要另查启动约定。']
 },
 core:{
  '指令与地址空间':['假设内存单元和模拟外设的状态寄存器都存着 5，后者规定读后清零。两处分别连读两次，会看到什么？','内存读到 5、5，状态寄存器读到 5、0。第二个 0 来自前一次读取的副作用。先查寄存器定义，连调试窗口自动刷新也可能改变观察结果。'],
  '中断与现场保存':['外部事件发生在 10 μs，处理函数入口记录为 13 μs，退出记录为 21 μs。能说处理用了 11 μs 吗？','从事件到入口等了 3 μs，入口到退出用了 8 μs。原任务要等现场恢复后才能继续。入口和退出标记无法单独测出硬件保存与恢复各用了多久。'],
  '上下文与任务切换':['任务甲记录到第 4 步，任务乙上次停在第 7 步。一次中断唤醒乙，调度器决定先运行乙。接下来的任务记录会是什么？','假设每步完成后都保存下一步的位置。先恢复乙的现场，就看到乙第 8 步。恢复甲时才是甲第 5 步。若调度器仍选甲，单有中断不会使任务切换。']
 },
 hardware:{
  '元件与信号':['3 V 电源接两个串联的 10 kΩ 电阻，中点空载时几伏？再从中点并一个 10 kΩ 到地呢？','空载时上下阻值相同，中点为 1.5 V。接入负载后，下方两个电阻并联等效为 5 kΩ，中点变成 3 × 5 ÷ (10 + 5) = 1 V。分压比还取决于后级输入阻抗。'],
  '供电与稳压':['把 5 V 降到 3 V，负载 0.2 A。假设线性稳压器静态电流可忽略，另一个降压器在此处效率为 90%，各损耗多少？','线性方案损耗约 (5 − 3) × 0.2 = 0.4 W。降压器输出 0.6 W，损耗约 0.6 ÷ 0.9 − 0.6 = 0.067 W。换负载后要重新查效率，纹波也要单独测。'],
  '原理图与 PCB':['电源和芯片之间的供电线与回路线合计 0.2 Ω。负载从 0.1 A 增至 0.4 A，芯片两端电压预计少多少？','在电源端恒压的前提下，走线压降从 20 mV 增至 80 mV，芯片端减少 60 mV。用各自的本地地线成对测量。快速跳变时还要考虑寄生电感。']
 },
 algorithm:{
  '数组、链表与栈':['已有 A、B、C 三项。要把 D 插到最前面，连续数组和单向链表各需要改动什么？如果依次压栈 A、B、C，又会先取到谁？','假设数组末尾有余量，先向后搬 3 项。链表已有新节点时，只需让 D 指向 A，再把头指向 D。压栈后最先取到 C，取出顺序由栈的规则决定。'],
  '队列与环形缓冲区':['四个槽位编号 0～3，约定空出一格判满。读指针在 2，下一写入位置也在 2。连续写 A、B、C 后还能写 D 吗？','前三项依次放到 2、3、0。写指针来到 1，再进一步就会撞上读指针 2，所以队满。若策略是拒收，D 要等读出 A 才能写。用额外计数判满时容量会不同。'],
  '排序与查找':['同一批数据，排序耗时 60 μs，顺序查找每次 8 μs，排好后二分查找每次 2 μs。查几次开始节省时间？','查 10 次时，两者都是 80 μs。查 11 次时，顺序查找用 88 μs，先排序共用 82 μs。若数据经常改变，维护顺序的开销也要计入。']
 },
 mcu:{
  '启动与时钟':['定时器实际收到 48 MHz 时钟。先除以 48，再从 0 数到 999 后重来，每次循环多长？','分频后每秒 100 万次，每次 1 μs。0 到 999 一共 1000 次，所以周期为 1 ms。若每次循环翻转一次引脚，完整方波周期是 2 ms。实际分频值先查时钟树。'],
  '触发与采样':['假设定时器在 20 μs 触发，采样从 21 μs 持续到 23 μs，转换在 27 μs 完成。若只把触发提前 5 μs，采样窗口在哪里？','其余延迟不变时，采样窗口移到 16～18 μs，转换在 22 μs 完成。仅看结果就绪时刻会把采样位置估晚。若触发时转换器仍忙，要先查是否接受了新触发。'],
  'DMA 与缓冲区':['循环缓冲区能放 8 个样本，每毫秒搬入 1 个。前 4 个写完后开始处理这一半，保守地留给程序多少时间？','硬件填写后半区需要 4 ms。按写指针回到前半区之前交还的规则，通知延迟和处理时间合计应小于 4 ms。若通知已晚 1 ms，就只剩不到 3 ms。']
 },
 linux:{
  '终端与文件路径':['在 /lab/run 目录读取 ../data/a.csv，再切换到 /lab 运行同一命令。两次查找的是同一个位置吗？','在没有符号链接的例子里，第一次退一级到 /lab，找 /lab/data/a.csv。第二次退到根目录，找 /data/a.csv。先用 pwd 查看工作目录，再与实际文件路径核对。'],
  '文件描述符':['进程打开记录 A 得到编号 3，关闭它，再打开记录 B 又得到 3。向当前编号 3 写入一行，应该在哪个文件检查？','假设第二次打开允许写入，数据进入 B。编号跟随当前打开的资源，关闭后可以复用。另一个进程也有编号 3，单凭数字无法判断是否指向同一文件。'],
  '进程与通信':['父进程通过管道读取子进程发来的两个字节。子进程已经关闭写端，父进程自己仍留着一份写端。读完两字节后再阻塞读取，会立刻结束吗？','管道已经空了，但还有写端存在，读操作可能一直等待。父进程关闭多余写端后，若没有其他写者，再读才返回 0 表示结束。非阻塞读取的表现另有约定。']
 },
 design:{
  '对象与接口':['温度通道甲的原始值是 235，每格 0.1 ℃。通道乙的原始值是 2350，每格 0.01 ℃。怎样让上层不用判断型号？','让两个实例的读取函数各自按比例换算，对外都返回 23.5 ℃。上层统一判断是否超过 25 ℃。接口还要单独返回读取状态，断线时不能拿 0 ℃ 充当有效值。'],
  '状态机与事件':['按键在 100 ms 按下，长按阈值为 600 ms。约定到达阈值就发一次长按。若在 750 ms 松开，会再发一次短按吗？','700 ms 已到阈值，发出长按并标记为已触发。750 ms 松开只复位状态。若改为 650 ms 松开，持续 550 ms，才发短按。这里的事件都已消抖。'],
  '桥接与观察者':['显示和记录两个模块都订阅温度。模拟传感器连续上报 3 次，换传感器型号后又上报 1 次。用计数器怎么验证边界？','底层读取接口换实现，业务订阅保持不动。假设没有合并或丢弃事件，两个模块应各收到 4 次。取消记录订阅，再上报一次，只有显示计数变成 5。']
 },
 rtos:{
  '任务状态与调度':['单核抢占式调度中，高优先级任务等消息，低优先级任务一直就绪。第 5 ms 消息到达，之前谁运行？','前 5 ms 高优先级任务处于阻塞状态，低优先级任务可以运行。消息到达后高优先级任务变为就绪，满足切换条件时抢占。实际开始时刻还受中断和临界区影响。'],
  '队列与任务通知':['接收者忙时依次到达 11、12、13 三个读数。若只用“有新数据”这一个标志位提醒它，能还原三个读数吗？','同一个位设三次，最终仍只表示有更新。容量至少为 3 的空队列逐项存值，才能按顺序读出 11、12、13。计数通知能保留次数，仍需别处保存每个读数。'],
  '信号量与互斥锁':['甲在 2 ms 取得总线互斥锁，乙于 3 ms 申请。4 ms 设备完成并发出信号，甲在 6 ms 释放锁。乙最早何时能取得锁？','设备完成信号只告诉甲传输结束，互斥锁仍由甲持有。乙最早到 6 ms 才能取得，至少等了 3 ms。这里假设乙没有超时，也没有其他竞争者。']
 },
 libraries:{
  'LVGL 与显示刷新':['一个 20 × 10 像素的矩形需要刷新，每像素 2 字节，传输速率为每毫秒 100 字节。何时能再次写这块绘图缓冲区？','总共 400 字节，单传数据至少 4 ms。异步发送刚提交时还不能覆盖缓冲区，等驱动确认不再读取后才能复用。命令、行填充和总线等待可能增加耗时。'],
  'FatFs 与存储驱动':['文件按 512 字节的逻辑扇区读取。假设从文件开头读 700 字节，数据没有缓存，文件起点对齐。至少涉及几个数据扇区？','第一扇区提供 512 字节，还需要第二扇区的 188 字节。文件系统负责把文件偏移映射到实际扇区。目录和分配表也可能产生读取，两个数据扇区不一定物理相邻。'],
  '单元测试与日志':['约定转换公式为原始值乘 2 再加 1。主机输入 4 得到 9，板上记录的原始值为 3、结果为 7。能直接判定乘法错了吗？','把板上输入 3 回放到主机，同样得到 7。先对照采集或解码前后的数据，找到 4 变成 3 的位置。两组输入一致通过，还不能覆盖溢出等边界。']
 },
 osal:{
  '系统时基与定时器':['定时器在 2 ms 启动，设定等待 10 ms。系统在 12 ms 已标记到期，任务到 15 ms 才开始处理。多出的时间在哪里？','理论到期时刻是 2 + 10 = 12 ms。标记没有迟到，从标记到执行又等了 3 ms。只记处理函数的时间，会把调度等待误算成时基偏差。'],
  '消息队列与重试':['模拟一个容量为 2、成功后才出队的队列。A、B 已入队，A 首次处理失败并留在队头，此时 C 能加入吗？','两个位置仍由 A 和 B 占用，C 暂时进不去。A 重试成功出队后才能放入 C，下一条应先处理 B。若 A 长期失败，要另外约定重试上限与失败去向。'],
  '任务与平台移植':['旧平台每次节拍为 1 ms，新平台为 2 ms。把等待 20 个节拍的代码直接搬过去，示波器上会看到怎样的变化？','按完整节拍计算，等待从 20 ms 变成 40 ms。若目标仍为 20 ms，新平台只需 10 个节拍。统一由移植层换算，并检查不能整除时的舍入及任务唤醒延迟。']
 },
 protocol:{
  '接口与数据接收':['模拟协议首字节表示后面还要读几字节。先收到 03 AA，再收到 BB CC 01 DD。按十六进制读，能拼出几帧？','第一批还缺两个字节，保留 03 AA。第二批到后得到 03 AA BB CC 和 01 DD 两帧。这个练习没有校验字段，真实协议还需检查长度合法性和校验结果。'],
  '报文与应用对象':['两套模拟接口都报告温度，一套寄存器读数为 235，单位 0.1 ℃，另一套对象读数为 2350，单位 0.01 ℃。它们一致吗？','先按各自的单位换算，都是 23.5 ℃。再核对符号、无效值和采样时刻。两个地址或索引的对应关系需查设备说明，不能按数字相同直接配对。'],
  '周期交换与诊断':['设备在 0 ms 上电，12 ms 进入周期交换，随后在 12、14、16、20 ms 收到数据，17 ms 另有报警。要先查哪处？','按 2 ms 周期，预计 18 ms 还有一帧。先检查 16 到 20 ms 的接收记录和设备诊断。上电后的 12 ms 属于启动过程，报警恰好接近缺口也不能证明它造成丢帧。']
 },
 debug:{
  '复现条件与证据':['模拟连续触发 100 次，内部有效计数为 100，接收端保存了 100 帧，文本日志只有 96 行。能报告丢了 4 帧吗？','先对齐同一时间段和帧号。如果接收的 100 帧连续且不重复，只能确认少了 4 行日志。再检查输出队列和限流。只有总数相同，仍可能存在重复帧抵消缺帧。'],
  '异常栈帧与回溯':['模拟异常记录中的程序计数器为 0x104A。同一版构建的映射表显示函数甲覆盖 0x1040～0x105F。怎样缩小检查范围？','0x104A − 0x1040 = 0x0A，即距函数入口 10 字节。先对照该位置附近的反汇编，再检查调用者和异常状态。记录位置未必就是最初引起故障的指令。'],
  '断点、日志与验证':['程序须在 100 μs 内完成。原路径耗时 85 μs，加入两次各 10 μs 的同步日志后出现超时。怎么验证猜想？','加入日志后估计为 105 μs，超过预算 5 μs。把日志换成两次各 1 μs 的内存标记，用同一输入重测。若仍超时，继续查等待和抢占。单次恢复正常不能证明问题消失。']
 },
 tools:{
  '版本与构建':['同一源代码分别生成调试版和优化版，两个镜像的校验摘要不同。设备回读同一区域的摘要只与优化版相符，该加载哪份符号？','先选和优化版一起生成的符号文件，并核对构建记录。源代码版本一致也可能因为编译选项不同而改变地址。比对前确认两个摘要覆盖的字节范围完全相同。'],
  '源码与调用关系':['初始化时把回调设为函数 A，切换模式后改为 B。第一次事件发生在切换前，后两次发生在切换后。直接调用回调时应看到什么？','分别在 A、B 入口计数，预期 A 为 1 次、B 为 2 次。若回调被延后执行，要确认队列保存的是当时的函数地址，还是执行时才读取当前地址。'],
  '日志与实时追踪':['同一时钟记录事件发生于 5 ms，任务在 8 ms 开始，9 ms 把日志送入队列，到 15 ms 才显示。任务等了多久才开始？','从 5 到 8 ms 等了 3 ms。日志排队到显示又花了 6 ms，不能把总共 10 ms 都算成调度等待。若显示来自另一台电脑，先同步时间基准。']
 },
 equipment:{
  '调试器与程序现场':['两次独立暂停都看到同一条等待语句，但计数器从 7 变为 12。程序一直卡在这一行吗？','假设计数只在该任务完成一次循环时增加，且没有回绕。两次暂停之间至少完成了 5 次循环。若计数由另一个中断更新，单靠它不能证明该任务有进展。'],
  '示波器与模拟波形':['波形最低 0 V，最高 3 V。上升沿在第 12 ns 穿过 0.3 V，在第 20 ns 穿过 2.7 V。按 10% 到 90% 计算，上升时间是多少？','两个阈值分别是满幅的 10% 和 90%，相减得到 8 ns。比较不同波形时保持阈值定义一致。探头与仪器带宽不足会让观测边沿变慢。'],
  '逻辑分析与协议时序':['数据在 95 ns 变稳，时钟在 100 ns 采样。假设接收方要求采样前至少稳定 6 ns，有多少余量？','实际稳定了 100 − 95 = 5 ns，比要求少 1 ns。即使这次解码正确也要继续核查。若记录分辨率只有 10 ns，就不能用它确认这 1 ns 的差异。']
 },
 power:{
  '内核休眠与唤醒':['下一个事件到来后，要求在 80 μs 内交付结果。唤醒要 35 μs，恢复时钟要 20 μs，计算要 30 μs。这个模式合适吗？','假设三段顺序执行，共需 85 μs，超出 5 μs。即使平均电流较低也不符合时限。比较其他模式时先确认所需的唤醒源仍然可用。'],
  '芯片模式与状态保留':['假设某休眠模式保留内存，但外设计数器清零。休眠前软件累计为 120，硬件寄存器为 30。唤醒后多来两个脉冲，会直接读到 32 吗？','按设定，重新启用后只会读到 2。若 120 尚未包括之前的 30，应在休眠前先结算成 150，再加 2 得 152。休眠期间漏计的脉冲无法靠恢复寄存器补回。'],
  '系统节拍与空闲窗口':['一个 100 ms 周期内，处理器运行 10 ms 时电流为 10 mA，其余时间为 1 mA。若周期唤醒额外占用 5 ms 运行时间，平均电流怎样变？','原来平均为 (10 × 10 + 90 × 1) ÷ 100 = 1.9 mA。运行变成 15 ms 后为 2.35 mA。这里只用两档电流估算，切换瞬间和外设消耗还需实测。']
 },
 engineering:{
  '工程目录与职责':['一套采集程序由板级配置、传感器驱动和报警规则组成。换板后连接引脚改变，报警阈值也从 40 改到 45。应分别改哪里？','先只改板级映射，回放读数 42，应仍然报警。再把业务阈值改为 45，同一输入应不报警。传感器协议未变时，驱动解析结果应保持一致。'],
  '接口与调用约定':['异步发送接口约定完成前借用调用方的缓冲区。0 ms 提交成功，1 ms 写入下一批数据，3 ms 才收到完成通知。风险在哪？','从提交到完成，发送方可能仍在读原缓冲区。1 ms 改写会让两批数据混在一起。改用第二块缓冲区或等 3 ms 的通知。若接口明确在提交时复制，归属规则才不同。'],
  '分层与变化范围':['按键低电平表示按下，持续 1 秒触发长按。现在换成高电平按下，并把长按动作从翻页换成返回。如何分别验证？','先把新电平映射为统一的按下事件。分别回放 0.3 秒和 1.2 秒，识别层仍应输出短按和长按。再检查业务层仅把长按映射为返回。这里假定输入已消抖。']
 },
 stack:{
  '应用场景与约束':['两个通道各每秒采 2000 点，每点 2 字节。要保留最近 0.5 秒原始数据，只有 4096 字节可用，够吗？','纯样本占 2 × 2000 × 2 × 0.5 = 4000 字节，只剩 96 字节。若每对样本再附 4 字节时间戳，总计变成 8000 字节。先列完整记录格式再选内存。'],
  '任务拆分与协作':['界面刷新连续占用处理器 8 ms，采样任务每 2 ms 就要开始一次。单循环里把两件事顺序执行会发生什么？','假设刷新在 0 ms 启动，到 8 ms 才返回。2、4、6 ms 的采样都不能准时开始。可把刷新切小块，或让采样抢占刷新。若两者共用一条被锁住的总线，拆任务仍可能等待。'],
  'RTOS 与 Linux 取舍':['两套模拟方案都要在 2 ms 内响应，还要支持现有显示驱动。方案甲最慢测到 1.2 ms，但缺驱动。方案乙驱动齐全，最慢测到 3 ms。能直接选哪套？','甲还要验证移植驱动后能否保持时限，乙已经出现超时。先在相同显示负载下重测，必要时拆开实时采集与显示。这里比较的是两组假设条件，不能据此给操作系统排快慢。']
 }
};
function notePractice(key,title,index){
 const example=workedNotes[key]?.[title];
 if(!example)return '';
 const id='example-'+index;
 return `<section class="note-practice" aria-label="${e(title)}例题">
 <p><b>试一试</b>　${e(example[0])}</p>
 <button type="button" aria-expanded="false" aria-controls="${id}" data-check-note>核对思路${icon('next')}</button>
 <p id="${id}" hidden>${e(example[1])}</p></section>`;
}
// 单独展开推导，避免把“看过答案”计入掌握状态。专题跳转重绘后仍由同一个事件入口处理。
main.addEventListener('click',event=>{
 const btn=event.target.closest('button[data-check-note]');
 if(!btn)return;
 const solution=document.getElementById(btn.getAttribute('aria-controls'));
 solution.hidden=!solution.hidden;
 btn.setAttribute('aria-expanded',String(!solution.hidden));
 btn.firstChild.nodeValue=solution.hidden?'核对思路':'收起思路';
});
// 原理和例题之后给一个能动手验证的工程。使用公共映射，链接不携带任何自评或追问。
function engineeringLinks(topic,title,index){
 const works=window.RiverWorks?.forPoint(topic,title)||[];
 const examples=window.RiverFlowNotes?.forPoint(topic,title)||[];
 return [...works,...examples].map(({id,label,why,extension},i)=>
   '<div class="note-engineering"><a href="./#confluence-'+id+'/'+e(topic)+'/'+index+'">'+(i<works.length?'组合工程':'参考实验')+' · '+e(label)+(extension?' · 延伸练习':'')+' →</a><p>'+e(why)+'</p></div>'
 ).join('');
}
function subject(i,point){
 const t=topics[i], selected=/^[012]$/.test(point)?Number(point):-1;
 main.innerHTML=`<div class="wrap directory">
 ${crumb(t.label,t)}
 <div class="page-title">${badge(i)}<h1>${e(t.label)}</h1>${mark(t.key)}</div>
 <div class="thesis"><h2>${e(t.question)}</h2><p>${e(t.summary)}</p></div>
 <div class="study"><section class="concepts"><h2>核心知识点</h2>
 ${t.points.map(([title,q,answer],j)=>`
 <details id="point-${j}" ${selected===-1||selected===j?'open':''} class="${selected===j?'chosen':''}">
 <summary><span class="seq">0${j+1}</span>${e(title)}${icon('next')}</summary>
 <div><h3>${e(q)}</h3><p>${e(answer)}</p>${notePractice(t.key,title,j)}${engineeringLinks(t.key,title,j)}</div></details>`).join('')}
 </section><aside><section class="connections"><h2>关联专题</h2>
 ${t.links.map(([dest,why])=>`<a href="${goTopic(dest)}"><strong>${badge(dest)}${e(topics[dest].label)}${icon('arrow')}</strong><p>${e(why)}</p></a>`).join('')}
 </section>
 <a class="return-path" href="./index.html#knowledge">回到知识脉络</a>
 </aside></div></div>`;
 if(selected!==-1)requestAnimationFrame(()=>{
  const item=$('#point-'+selected);
  if(item&&item.getBoundingClientRect().bottom>window.innerHeight-25)item.scrollIntoView({block:'center'});
 });
}
// 只搜本地导读与知识点。让大小写、空格和连字符不影响检索，保留原目录别名。
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s_·—–-]+/g,'');
function renderSearch(){
 const q=norm(query.value);
 const found=topics.map((t,i)=>{
  const title=norm(t.label+'|'+t.alias).includes(q);
  let j=t.points.findIndex(p=>norm(p[0]).includes(q));
  if(j===-1)j=t.points.findIndex(p=>norm(p.join('|')).includes(q));
  if(j===-1)j=t.points.findIndex(([label])=>norm((workedNotes[t.key]?.[label]||[]).join('|')).includes(q));
  const other=norm([t.summary,t.question,...t.links.map(l=>l[1])].join('|')).includes(q);
  if(!title&&j<0&&!other)return null;
  const point=title||j<0?-1:j;
  return {rank:title?0:j>=0?1:2,html:`<a class="topic-hit" href="${goTopic(i)}${point>=0?'/'+point:''}">${badge(i)}<span>${e(t.label)}${point>=0?'<small>'+e(t.points[j][0])+'</small>':''}</span>${icon('next')}</a>`};
 }).filter(Boolean).sort((a,b)=>a.rank-b.rank);
 $('#hits').innerHTML=found.length?'<h3>'+(q?'匹配的专题与知识点':'全部专题')+'</h3><div class="hit-topics">'+found.map(o=>o.html).join('')+'</div>':'<div class="empty">未找到相关知识点。试试“指针”“中断”或“队列”。</div>';
 $('#hits').scrollTop=0;
}
function find(){query.value='';renderSearch();search.showModal();query.focus()}
$('#find').onclick=find;
query.oninput=renderSearch;
query.onkeydown=ev=>{
 if(ev.isComposing)return;
 if(ev.key==='Enter')$('#hits .topic-hit')?.click();
 if(ev.key==='ArrowDown'){ev.preventDefault();$('#hits .topic-hit')?.focus()}
};
document.addEventListener('keydown',ev=>{
 if((ev.key==='/'&&!ev.target.matches('input,textarea'))||((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k')){
  ev.preventDefault();if(!search.open)find();else query.focus();
 }
});
function render(){
 const [view,param,pt]=location.hash.slice(1).split('/');
 const i=topics.findIndex(t=>t.key===param),sub=view==='topic'&&i>=0;
 if(!sub){ location.replace('./index.html#knowledge');return; }
 subject(i,pt);
 document.title=(topics[i].points[Number(pt)]?.[0] || topics[i].label)+' · 天见其明 · 江河奔涌';
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('a,button,dialog');
 if(!el)return;
 if(el===search){
  const b=el.getBoundingClientRect();
  if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)search.close();
  return;
 }
 if(el.matches('[data-close]')){search.close();return}
 if(el.dataset.save){
  const key=el.dataset.save;
  if(saved.has(key))saved.delete(key);else saved.add(key);
  say(saved.has(key)?'已收藏到本机':'已取消收藏');set('bookmarks',[...saved]);
  el.setAttribute('aria-pressed',saved.has(key));el.title=saved.has(key)?'取消收藏':'收藏';
  el.setAttribute('aria-label',el.title+' '+byId.get(key).label);

  return;
 }
 if(el.matches('a[href^="#"]')){
  search.close();
  if(el.hash===location.hash&&el.hash!=='#main'){ev.preventDefault();render();scrollTo(0,0)}
 }
});
window.addEventListener('hashchange',ev=>{
 search.close();
 clearTimeout(toastTimer);$('#toast').textContent='';
 if(location.hash==='#main'){main.focus();return}
 scrollTo(0,0);
 render();
});
render();
