/* 本机兴趣只影响排序。题库里的每个问题都有真实的章节、练习或案例地址。 */
(() => {
  'use strict';
  const settings=document.querySelector('.interests');
  if(!settings)return;
  const tags={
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
  const roots={signal:'/signal-learning-lab/',sensor:'/sensor-engineering-lab/',ai:'/ai-fieldnotes/',hardware:'/hardware-learning-lab/'};
  const bank={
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
  // 按读者本地日历轮换，用 UTC 换算日期序号以消除夏令时影响。刚打开过的条目排到后面。
  function day(){
    const d=new Date();
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  }
  const groups=[];
  for(const feed of document.querySelectorAll('[data-feed]')){
    const site=feed.dataset.feed;
    if(!bank[site])continue;
    const box=document.createElement('div');
    box.className='suggestions';
    box.innerHTML='<div><h4>猜你想问</h4><button type="button">换一组</button></div><ul aria-live="polite" aria-atomic="true"></ul>';
    const btn=box.querySelector('button');
    btn.setAttribute('aria-label',feed.parentElement.querySelector('h3').textContent+'，换一组问题');
    feed.after(box);
    let offset=0;
    const list=box.querySelector('ul');
    function paint(){
      const {score,sensor,seen}=interests();
      const pool=rows.filter(r=>r.site===site);
      function rank(r){
        const onPage=(site==='sensor'&&sensor?.route==='encoder'&&r.url.endsWith('#'+sensor.chapter))||
            (site==='hardware'&&r.url.endsWith('#'+seen?.chapter));
        const readPenalty=onPage||recent.slice(0,5).includes(r.id)?50:0;
        const position=((r.i-last)%pool.length+pool.length)%pool.length;
        const topic=Math.max(...r.labels.map(k=>score[k]||0));
        const core=site==='sensor'&&r.labels.includes('encoder')?2:0;
        return topic+core-position/pool.length-readPenalty;
      }
      pool.sort((a,b)=>rank(b)-rank(a));
      const pair=[pool[offset],pool[(offset+1)%pool.length]];
      list.replaceChildren(...pair.map(r=>{
        const li=document.createElement('li'),a=document.createElement('a');
        a.href=r.href||r.url;a.textContent=r.title;
        const mark=()=>{recent=[r.id,...recent.filter(id=>id!==r.id)].slice(0,12);persist()};
        a.onclick=mark;a.onauxclick=e=>{if(e.button===1)mark()};
        li.append(a);return li;
      }));
    }
    btn.onclick=()=>{
      offset=(offset+2)%bank[site].length;paint();
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches)list.animate?.([{opacity:.36,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});
    };
    groups.push(()=>{offset=0;paint()});
  }
  const choices=settings.querySelector('.interest-choices');
  function refresh(){
    for(const el of choices.children)el.setAttribute('aria-pressed',String(chosen.has(el.value)));
    groups.forEach(render=>render());
    // 只转交匹配后的兴趣标签和已读路径，不把问题、收藏或笔记交给任何远端服务。
    const {score,sensor,seen}=interests();
    const visited=recent.slice(0,4).map(id=>rows.find(r=>r.id===id)?.url);
    if(sensor?.route==='encoder')visited.push(roots.sensor+'encoder/#'+sensor.chapter);
    if(seen?.chapter)visited.push(roots.hardware+'#'+seen.chapter);
    document.dispatchEvent(new CustomEvent('river-learning-signals',{detail:{score,pinned:[...chosen],seen:visited}}));
  }
  for(const [id,[label]] of Object.entries(tags)){
    const button=document.createElement('button');
    button.value=id;button.type='button';button.textContent=label;
    button.onclick=()=>{
      if(chosen.has(id))chosen.delete(id);else chosen.add(id);
      message.textContent='已更新本周选题和四站问题。';persist();refresh();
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
  addEventListener('pageshow',e=>{if(e.persisted)renew()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&day()!==last)renew()});
  document.querySelectorAll('.weeks').forEach(list=>list.addEventListener('change',e=>{
    if(e.target.matches('input[type=checkbox]'))queueMicrotask(renew);
  }));
  refresh();
})();
