/* 将函数练习放到工具课和读本开篇。原课内实验使用原来的节点，
 * 保留来源、下载、练习状态及每一个已收藏的小节地址。 */
(()=>{
  'use strict';

  const entry=document.getElementById('desk-functions');
  if(entry){
    // 手册还可从离线包打开。组件缺失时保留可抄写、可手算的例子。
    window.RiverFunctions?.mount(entry,'numpy');
    // 在阅读位置直接试算，避免读者为看一个函数来回跳转。只在首次展开时绘图。
    if(window.RiverFunctions)for(const note of document.querySelectorAll('.bk-primer[data-try]')){
      const fold=document.createElement('details'),title=document.createElement('summary');
      const tryHere=document.createElement('div');
      fold.className='bk-demo';title.textContent=note.dataset.demo;
      fold.append(title,tryHere);note.after(fold);
      fold.addEventListener('toggle',()=>{
        if(fold.open&&!tryHere.firstChild)window.RiverFunctions.mount(tryHere,note.dataset.try);
      });
    }
    // 只带入公开课文和当前章节；不读取练习记录、选区或任何外部输入。
    const answers={
      start:['曲线变平了，怎么知道有没有损失有用信号？','用已知振幅的单一正弦分别测两次。先输入 80 Hz，看保留了多少目标，再输入 600 Hz，看还剩多少干扰。比较同一采样率、同一有效区间内的稳态振幅，还要量峰值推迟了多久。'],
      csv:['每一段间隔都对，为什么还可能缺行？','只看差分，删掉第一行或最后一行都不会产生长间隔。再核对计划采集的首末编号和总条数。如果每隔一帧才保存一次，时间间隔也会完全一致，只是变成了标称值的两倍。'],
      fft:['同样的幅值，为什么有时要乘 2？','实数正弦在正负频率各有一份对应分量。只画正频率时，幅值要把负频率那份算回来。直流和偶数长度下的最高频点没有另一份，不能乘 2。先用整周期、无窗的已知正弦核对倍率。'],
      filter:['9 点平均到底要等 1 ms 还是 2 ms？','从第一拍到第九拍要跨 8 个间隔，启动要等 2 ms 才能凑齐窗口。之后每拍都能输出，窗口中心落在当前点之前 4 个间隔，低频通带内的群延迟为 1 ms。把启动时间和连续运行时的延迟分开验收。'],
      blocks:['怎样区分分块丢状态和某个输入点损坏？','固定输入数组，只把块长从 64 改成 37。若首次偏差从第 64 号点移至第 37 号点，优先检查边界状态。若偏差留在同一输入位置，回查原始记录和该段计算。这个试验只能缩小范围，还要用连续状态重跑验证。'],
      board:['先看首错还是先看最大误差？','使输入与有效标志对齐后，再看第一处超差。前面一点状态错误，可能经过递推放大，直到后面才出现最大误差。首错适合定位起因，最大值用于评估影响，两者都应保留。'],
      reference:['只有一个频谱峰，怎么判断是否混叠？','保持模拟输入稳定，只改采样率，并重建频率轴。3.4 kHz 的正弦在 4 kHz 采样时折到 600 Hz，换为 5 kHz 则折到 1.6 kHz。真实的 600 Hz 仍会停在原处。还需核查输入带宽和采样时钟。']
    };
    if(window.RiverAsk)for(const chapter of document.querySelectorAll('.spread main>section:not(#functions)')){
      const ask=document.createElement('button');
      ask.type='button';ask.textContent='追问这一节';ask.className='bk-ask';
      ask.onclick=()=>{
        const read=s=>chapter.querySelector(s)?.textContent||'';
        const [question,answer]=answers[chapter.id]||['这一步的结论从哪里来？',read('.ps-summary')+' '+read('.ps-learn')];
        window.RiverAsk.open({
          title:read('h2,h3')||chapter.dataset.title,section:'Python 信号处理手册',
          hints:[{question,answer}],
          context:Array.from(chapter.querySelectorAll(':scope>p,.ps-intro,.ps-lead,.ps-summary'))
            .slice(0,3).map(p=>p.textContent).join('\n')
        });
      };
      chapter.append(ask);
    }
    return;
  }

  const page=document.getElementById('python');
  if(!page||!window.RiverFunctions||page.querySelector('.de-host'))return;
  const parts=Array.from(page.children);
  const start=page.querySelector(':scope>h2');
  const intro=page.querySelector(':scope>.lead');
  const samples=document.getElementById('py-signal');
  const kit=document.getElementById('python-environment');
  const labs=document.getElementById('python-methods');
  const test=document.getElementById('regression');
  const sections=[
    [samples,'处理一段振动信号','检查采样、读频谱、比较滤波器，用脚本核对结果。'],
    [labs,'对照九个工具的完整示例','从串口、报文到自动化测试，改输入，读结果，下载代码。'],
    [test,'把检查写成回归测试','用同一套判据核对两版 CANopen 编码器的行为。'],
    [kit,'准备 Windows 环境','查看练习包、安装说明、官方来源和校验方法。'],
    [intro,'读本、源码与原版练习','下载离线读本，回看第一周的日志和绘图作业。']
  ];
  // 保持兼容旧页面与缓存。只要某组缺失，就让原工具课正常展开。
  if(!parts.includes(start)||sections.some(([node])=>!parts.includes(node)))return;

  const line=document.createElement('div'),host=document.createElement('div');
  line.className='de-line';host.className='de-host';
  const book=document.createElement('a');
  book.href='signal-book.html';book.textContent='查阅手册 ↗';
  line.append(book);start.before(line);line.prepend(start);
  line.after(host);
  const boundaries=sections.map(([node])=>parts.indexOf(node)).sort((a,b)=>a-b);
  for(const [node,name,hint] of sections){
    const begin=parts.indexOf(node),end=boundaries.find(i=>i>begin);
    const fold=document.createElement('details'),title=document.createElement('summary');
    fold.className='de-fold';
    const label=document.createElement('span'),blurb=document.createElement('small');
    label.textContent=name;blurb.textContent=hint;
    title.append(label,blurb);
    fold.append(title,...parts.slice(begin,end));
    page.append(fold);
  }

  let ready=false;
  function mount(){
    if(ready||page.hidden)return;
    window.RiverFunctions.mount(host,'numpy');
    ready=true;
  }

  // 计划目录使用 pushState，在它计算焦点和滚动位置前需展开相应的内容。
  // 只展开目标所在的组。返回前一组时保留读者打开的示例、选择与代码。
  function reveal(target){
    if(!target||!page.contains(target))return;
    const group=target.closest('.de-fold');
    if(group)group.open=true;
    mount();
  }
  const direct=()=>reveal(document.getElementById(location.hash.slice(1)));
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');
    if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    reveal(document.getElementById(a.hash.slice(1)));
  },true);
  addEventListener('hashchange',direct,true);
  document.addEventListener('river-show-exercise',e=>reveal(e.target),true);
  // 首页的其它课程无需构建这套组件。首次进入时才运行图表和代码的生成逻辑。
  if(page.hidden){
    const observe=new MutationObserver(()=>{
      if(!page.hidden){mount();observe.disconnect()}
    });
    observe.observe(page,{attributes:true,attributeFilter:['hidden']});
  }else mount();
  direct();
})();
