/* 将函数练习放到工具课和读本开篇。原课内实验使用原来的节点，
 * 保留来源、下载、练习状态及每一个已收藏的小节地址。 */
(()=>{
  'use strict';

  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    el.className=cls;el.textContent=text;
    if(tag==='button')el.type='button';
    return el;
  };

  /** 在旧函数台上保留目录、曲线与代码，增加可点选的间隔。
   * 只从公开模型取固定输入和输出。索引对应输出，输入取同位置及其后一项。
   * 选中项变化时复用按钮，避免键盘焦点落回页首。 */
  function intervals(host,sample,index,choose){
    const row=window.RiverFunctions.model('diff',{diffFour:true}).draw(sample);
    const screen=host.querySelector('.fd-screen');
    let line=screen.querySelector('.de-intervals');
    if(!line){
      line=node('div','de-intervals','');
      line.setAttribute('role','group');line.setAttribute('aria-label','点选相邻间隔，回看两个采样时刻');
      const sum=node('div','de-equation','');
      sum.setAttribute('aria-live','polite');screen.append(line,sum);
    }
    if(line.childElementCount!==row.to.length){
      line.replaceChildren(...row.to.map((_,i)=>{
        const b=node('button','de-interval','');
        b.onclick=()=>choose(i);
        return b;
      }));
    }
    const input=screen.querySelector('.fd-input');
    input.replaceChildren('t = [');
    row.from.forEach((value,i)=>{
      if(i)input.append(', ');
      input.append(i===index||i===index+1?node('mark','de-sample',value):String(value));
    });
    input.append(']');
    row.to.forEach((t,i)=>{
      const b=line.children[i];
      b.textContent=t+' μs';
      b.setAttribute('aria-label','第 '+(i+1)+' 段，'+t+' μs');
      b.setAttribute('aria-pressed',String(i===index));
    });
    screen.querySelectorAll('.fd-graph:first-child circle').forEach((dot,i)=>
      dot.classList.toggle('de-point',i===index||i===index+1));
    screen.querySelectorAll('.fd-graph:last-child rect').forEach((bar,i)=>
      bar.classList.toggle('de-bar',i===index));
    line.nextElementSibling.textContent='第 '+(index+1)+' 段　'+row.from[index+1]+' − '+row.from[index]+' = '+row.to[index]+' μs';
    // 示例仍能整段复制。下标和预期结果都从当前公开输入推得，不执行任何外来代码。
    const snippet=host.querySelector('.fd-source');
    snippet.replaceChildren(row.code+'\n',node('mark','de-sample',
      'print(t['+(index+1)+'] - t['+index+'])  # '+row.to[index]+' μs'));
    host.querySelector('.fd-copy').textContent='复制代码';
  }

  /** 主函数台打开上次的函数与示例。随文试算只恢复同名函数，避免把别章示例带入。
   * 用户主动点函数、条件或间隔才写实验断点。远端更新由续学入口提示，
   * 保留正在查阅的曲线、目录和代码选区。学习事实仍由原判题入口处理。 */
  function mountDesk(host,initial){
    const F=window.RiverFunctions,R=window.RiverResume,L=window.RiverLabs;
    if(!F?.model||!L||!R){F?.mount(host,initial||'numpy');return}
    const latest=R.current()?.key;
    const kind=initial?(initial==='diff'?'diff':'python'):
      latest==='lab/diff'?'diff':latest==='lab/python'?'python':L.lastFunction();
    const point=R.get('lab/'+kind);
    let fn=initial||(kind==='python'&&point?.fn)||'diff';
    let sample=point&&(fn==='diff'||fn===point.fn)?point.sample:F.model(fn)?.initial||0;
    let index=fn==='diff'?point?.index||0:0;
    function show(){
      if(fn!=='diff')return;
      intervals(host,sample,index,i=>{index=i;save()});
    }
    function save(){
      const key=fn==='diff'?'lab/diff':'lab/python';
      R.set(key,fn==='diff'?{sample,index}:{fn,sample});
      R.focus(key);
      show();
    }
    F.mount(host,fn,{diffFour:true,sample,change(id,i){
      // 缺一条时只有三段，切换后将已不存在的第四段收回至最末一段。
      index=id==='diff'?Math.min(index,F.model(id,{diffFour:true}).draw(i).to.length-1):0;
      fn=id;sample=i;save();
    }});
    show();
  }

  /** 手册并未挂载完整站的路由。只把白名单中的公开编号映射成桌面深链。
   * 不把服务返回的字符串当网址，也不将草稿、题目作答或阅读选区带入地址。 */
  function handoff(){
    const R=window.RiverResume,L=window.RiverLabs;
    if(!R||!L)return;
    const box=node('div','bk-session',''),status=node('span','bk-location','');
    const link=node('a','bk-continue','');
    box.append(status,link);
    document.querySelector('#bk-index strong').after(box);
    const phases=['回忆','猜想','观察','理解','实现','迁移'];
    const experiments={filter:'滑动平均',angle:'轴角与排队时限',travel:'直线运动的帧龄预算',
      diff:'采样间隔',python:'函数试算',perf:'性能回归'};
    const observation={'course-1-1':'angle','course-1-2':'diff','course-4-2':'filter'};
    let filterRequested=false;
    /** 窗口长度随实验恢复。只在确实要显示滑动平均时才取正式模型。
     * 资源未到时先列出已保存的条件，不根据默认五点计算或冒充实测。 */
    function summary(name,value){
      if(name==='filter'&&!window.RiverFilterWindow&&!filterRequested){
        filterRequested=true;
        const script=document.createElement('script');
        script.src='adaptive-w04.js?v=trio3';script.onload=render;
        document.head.append(script);
      }
      return L.summary(name,value);
    }
    function render(){
      const current=R.current();
      if(!current?.value||R.get('paused')){box.hidden=true;return}
      const {key,value,meta}=current;
      const hit=/^(lab|quiz|read|day)\/([a-z][a-z0-9-]{0,79})$/.exec(key);
      if(!hit){box.hidden=true;return}
      const [,kind,id]=hit;
      const article=window.RiverReaderCore?.lesson(id);
      let label,source=meta;
      if(kind==='lab'&&L.defaults(id))label=experiments[id]+' · '+summary(id,value);
      else if(article){
        const action=kind==='day'?phases[value.step]:kind==='quiz'?'短测':kind==='lab'?'观察':'阅读';
        label=action+' · '+article.title;
        if(kind==='read'){
          const exact=R.get('reader/'+id),where=R.meta('reader/'+id);
          const part=article.sections.find(s=>s.id===(exact?.sectionId||value.section));
          if(part)label+=' · '+part.title;
          if(where.at>meta.at)source=where;
        }else if(kind==='day'&&value.step===2){
          const name=observation[id];
          const saved=name==='filter'&&R.get('window/filter')||name&&R.get('lab/'+name);
          if(saved)label+=' · '+summary(name,saved);
        }
      }
      if(!label){box.hidden=true;return}
      if(status.textContent!==label)status.textContent=label;
      link.href='index.html#'+(kind==='day'?'':kind+'-')+id;
      link.textContent=source?.remote&&source.label==='手机'?'继续手机上的进度 →':'继续上次学习 →';
      box.hidden=false;
    }
    R.subscribe(render);render();
    window.addEventListener('pageshow',render);
    // 深链都由首页实验和读本接管。浏览手册本身不会替换今日课程或实验。
    for(const [chapter,key,course] of [['functions','python','1-2'],['csv','diff','1-2'],['filter','filter','4-2']]){
      const tools=node('div','de-tools','');
      const lab=node('a','de-related',{python:'打开函数实验室',diff:'试算采样间隔',filter:'逐拍看滑动平均'}[key]);
      const read=node('a','de-related','返回第 '+course.replace('-',' 周第 ')+' 课');
      lab.href='index.html#lab-'+key;read.href='index.html#read-course-'+course;
      tools.append(lab,read);
      const section=document.getElementById(chapter);
      (section.querySelector('.bk-demo')||section.querySelector('h1,h2')).after(tools);
    }
  }

  const entry=document.getElementById('desk-functions');
  if(entry){
    // 离线文件不拉取站点资源。网络版脚本不可用时仍可查阅每个原例。
    if(window.RiverBookReady)window.RiverBookReady.then(ok=>{
      if(ok){mountDesk(entry);handoff()}
      else{
        window.RiverFunctions?.mount(entry,'numpy');
        entry.before(node('p','bk-offline','暂时无法加载续学功能。可以继续查手册，当前试算仅在本页显示。'));
      }
    });
    else window.RiverFunctions?.mount(entry,'numpy');
    // 在阅读位置直接试算，避免读者为看一个函数来回跳转。只在首次展开时绘图。
    if(window.RiverFunctions)for(const note of document.querySelectorAll('.bk-primer[data-try]')){
      const fold=document.createElement('details'),title=document.createElement('summary');
      const tryHere=document.createElement('div');
      fold.className='bk-demo';title.textContent=note.dataset.demo;
      fold.append(title,tryHere);note.after(fold);
      fold.addEventListener('toggle',()=>{
        if(fold.open&&!tryHere.firstChild)mountDesk(tryHere,note.dataset.try);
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
  if(window.RiverResume&&window.RiverLabs){
    const tools=node('div','de-tools','');
    const resume=node('button','de-related','继续上次学习');
    resume.dataset.rdContinue='';resume.hidden=true;tools.append(resume);
    for(const [key,label] of [['lab/python','函数实验室'],['lab/diff','相邻间隔试算'],['read/course-1-2','回到采样间隔课文']]){
      const b=node('button','de-related',label);b.dataset.rdOpen=key;tools.append(b);
    }
    host.before(tools);
  }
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
    mountDesk(host);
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
