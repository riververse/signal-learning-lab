/* 本机兴趣只影响排序。题库里的每个问题都有真实的章节、练习或案例地址。 */
(() => {
  'use strict';
  const settings=document.querySelector('.interests');
  if(!settings)return;
  const tags={
    software:['MCU 软件',/内存(管理|保护|复用)|内核|静态规划|并发|时钟漂移|形式化|虚拟机|RCU|SRAM|TinyML|Tock|MPU|MCU\s*软件/i],
    kitchen:['烹饪',/厨房|做菜|下厨|鸡翅|排骨|口水鸡|羊肉|炒菜|烹饪|火候|菜谱|收汁/],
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
  const bank={
    mcu:[
      ['#arena','三块缓冲，能不能共用一片 SRAM？','software'],
      ['#reclaim','中断还在读，旧参数块何时能回收？','software'],
      ['#clock','两颗 MCU 的时间戳差了多少？','software'],
      ['#isolate','给算法一片内存，怎样划清权限？','software'],
      ['#replay','同一段输入，为什么模型复现不了？','software'],
      ['#check','迟到的确认，能让新请求误通过吗？','software'],
      ['#logical','同时到达的事件，谁该先被看见？','software'],
      ['#budget','给插件一笔预算，能按时交还 CPU 吗？','software']
    ],
     kitchen:[
      ['#wings','可乐鸡翅，什么时候该停火？','kitchen'],
      ['#ribs','土豆炖排骨，怎样让肉酥而土豆不散？','kitchen'],
      ['#chicken','口水鸡，怎么把鸡腿煮得嫩又熟透？','kitchen'],
      ['#lamb','葱爆羊肉，怎样炒出葱香又不出水？','kitchen']
    ],
     photo:[
      ['#exposure','光圈收一档，怎么把亮度补回来？','photo'],
      ['#lens','同一机位换长焦，远山会靠近吗？','photo'],
      ['#frame','地平线放在哪里，画面才稳？','photo'],
      ['#light','逆光拍剪影，该对哪一块测光？','photo'],
      ['#focus','光圈收到 f/13，背景怎么还会虚？','photo'],
      ['#color','调白平衡时，晚霞的暖色要留下多少？','photo']
    ],
    plan:[
      ['#py-numpy','时间戳少一行，NumPy 能找出缺口吗？','python sample'],
      ['#py-matplotlib','图上的连线能证明采样连续吗？','python sample'],
      ['#py-pandas','一万行日志里，哪一行之前出现了缺口？','python mcu'],
      ['#py-scipy','用 SciPy 滤波，读数要多等多久？','python signal'],
      ['#py-pyserial','串口收到几个字节，就能直接解析吗？','python mcu'],
      ['#py-python-can','没有 CAN 设备，怎么先试着收发报文？','python mcu'],
      ['#py-cantools','同样两个字节，为什么能解出两种位置？','python encoder'],
      ['#py-pytest','怎样故意让一次测试失败，检查它真能报错？','python mcu'],
      ['#py-pyside6','点击上位机按钮后，哪段程序在响应？','python mcu']
    ],
    signal:[
      ['#encoder-speed','编码器过零时，怎样避免算出反向速度？','encoder mcu'],
      ['#wave-lab','两个正弦波叠在一起，何时会互相抵消？','signal'],
      ['#lesson-2','平均窗口变长，读数要晚多久才跟上？','signal sample'],
      ['knowledge.html?topic=spectrum','频谱上挨得很近的两根峰，怎么分开？','signal sample'],
      ['knowledge.html?topic=iir-fir','同样是滤波，FIR 和 IIR 该怎么选？','signal mcu'],
      ['hardware-filters.html','哪些干扰应该在采样之前处理？','sample analog'],
      ['#lesson-1','秤上的数字一直跳，怎样找出干扰？','sample signal']
    ],
    sensor:[
      ['encoder/#mns','M、N、S 三条码道怎样拼出绝对位置？','encoder mcu'],
      ['encoder/#vernier','两条码道只差一周期，为什么能定位？','encoder'],
      ['encoder/#optical','光栅移动时，读头怎样分辨正反方向？','encoder signal'],
      ['encoder/#magnetic','磁场方向怎样变成角度读数？','encoder analog'],
      ['encoder/#inductive','没有光源，电感式编码器怎样测位置？','encoder analog'],
      ['encoder/#phase','正弦和余弦有偏置，解算角度会怎样？','encoder sample'],
      ['encoder/#validation','解算出的圈内位置，怎么验证才可靠？','encoder sample mcu'],
      ['#lesson/adc','换了采样通道，为什么第一笔读数不对？','sample analog'],
      ['#lesson/calibration','两点标定后，怎么检查中间量程？','sample'],
      ['encoder/#faults','编码器偶发跳数，第一步该查什么？','encoder signal mcu']
    ],
    ai:[
      ['#post/agent-evidence-loop','怎样让不同智能体交出同样可核验的结果？','agent'],
      ['#post/mcu-log-replay-bench','能让智能体重放串口日志，复现丢帧吗？','mcu encoder'],
      ['#post/agent-final-hex-vector-check','怎么核对最终烧录文件里的中断入口？','mcu agent'],
      ['#post/mcu-agent-timing-alternatives','轮询和事件通知，能用同一组时间戳比较吗？','mcu sample'],
      ['#post/granite-docling-v2-table-column-link','怎样确认 AI 读对了数据手册的表头？','agent analog'],
      ['#post/mcu-agent-clean-folder-build-inputs','换个空目录重编，能发现哪些隐藏依赖？','mcu agent']
    ],
    hardware:[
      ['#rc','RC 滤波能压住干扰，会不会也拖慢边沿？','analog encoder signal'],
      ['#sampling','采样率太低，为什么会看到一个假低频？','sample signal mcu'],
      ['#opamp','运放的增益算对了，波峰为什么削平？','analog encoder'],
      ['#divider','接上负载后，分压点的电压为何变了？','analog sample'],
      ['#impedance','同一组电阻电容，换个测点就成了高通？','signal analog'],
      ['#problem','开关闭合的瞬间，电容电压会突变吗？','analog'],
      ['#board','原理图上这么多电容，各自有什么用？','analog mcu']
    ]
  };
  const rows=Object.entries(bank).flatMap(([site,items])=>items.map(([path,title,topics],i)=>{
    const labels=topics.split(' ');
    return {site,id:site+':'+path,url:roots[site]+path,title,labels,i,keywords:labels.map(k=>tags[k][0]).join(' ')};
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
