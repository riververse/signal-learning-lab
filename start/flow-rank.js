/* 百川汇流按已有课程与实践搭桥。输入来自当前浏览器，模块不访问存储、
 * 网络或日期，同一份材料始终得到相同的顺序。Node 测试与页面共用这段逻辑。 */
(function (root, create) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = create(require('./flow-notes.js'));
  else root.RiverFlowRank = create(root.RiverFlowNotes);
})(typeof window === 'object' ? window : globalThis, function (notes) {
  'use strict';
  const home = '/signal-learning-lab/start/';
  const math = '/signal-learning-lab/math-path.html#';
  const cases = '/signal-learning-lab/engineering-cases.html#';
  const mcu = '/mcu-software-lab/#';
  const post = '/ai-fieldnotes/#post/';

  // 每条支流依次列出名称、在工程中的职责、同一技能的若干公开课程。
  // 第一条用于回看。只把证据归给所练的技能，学过一门课不能点亮整个项目。
  const sources = {
    buffer: ['DMA 双缓冲', '核对写入的帧号和读出时的缓冲区版本。', mcu+'dma'],
    trace: ['时间戳', '排好采样、覆盖和读取的先后，找出记录缺口。', mcu+'clock', '#freshness', post+'mcu-log-replay-bench', cases+'beckhoff-el5131-timestamp-epoch'],
    replay: ['事件回放', '按原顺序重放，缩短到仍能复现同一错帧的片段。', mcu+'replay', post+'renode-replay-lab'],
    tests: ['回归测试', '把失败片段写成用例，分别核对错帧与丢帧。', '#py-pytest', '#regression', '#week-12'],
    timer: ['执行计时', '在相同输入下记录每帧耗时。内核支持时可用 DWT 计数。', '#week-10', '#firmware'],
    budget: ['时限检查', '在每个采样周期内核对完成时间，单列超期帧。', mcu+'budget', cases+'st-fmac-fir-output-age'],
    python: ['Python 分析', '按帧号对齐两次记录，比较平均耗时和最慢一帧。', '#py-numpy', '#py-pandas', '#week-1'],
    review: ['AI 复核', '请智能体提出可复查的耗时假设，用同一组输入复测。', post+'agent-evidence-loop', post+'mcu-agent-clean-folder-build-inputs'],
    sample: ['信号采集', '核对采样率和时间间隔，先排除混叠与漏采。', '/hardware-learning-lab/#sampling', math+'sample', cases+'adi-vibration-chain', '#week-9'],
    fft: ['FFT 频谱', '分解振动信号，比较总能量相同时的谐波占比。', math+'fourier', '/signal-learning-lab/knowledge.html?topic=spectrum', '#week-5', cases+'ni-psd-window-normalization', cases+'ni-order-angle-resampling'],
    classify: ['振动分类', '用训练组确定分类规则，留出另一批样本测试。', '#course-11-3', '#edge-ai', post+'sensor-unknown-state-gmm'],
    resource: ['内存规划', '清点采样窗、特征和模型同时驻留时需要的空间。', mcu+'arena'],
    speed: ['编码器测速', '按实际时间差还原速度，先检查跨零和丢帧。', '#practice', '#week-8', '/signal-learning-lab/#encoder-speed', math+'measure', cases+'ti-eqep-speed-freshness', '/sensor-engineering-lab/encoder/#ripple'],
    delay: ['滤波延迟', '测量反馈慢了几拍，再把相同延迟放进控制回路。', '/signal-learning-lab/#lesson-3', '#py-scipy', '#week-6', math+'filter', '/signal-learning-lab/knowledge.html?topic=iir-fir', cases+'scipy-forward-backward-contract'],
    plant: ['动态模型', '固定采样周期，从本拍输入算出下一拍速度。', '#course-9-6', math+'laplace', math+'z-transform', math+'state'],
    pi: ['PI 反馈', '根据当前和累积的速度差调节输出，观察转速会超过目标多少、多久能恢复。', '#course-10-2', '#control']
  };
  const projects = [
    ['dma', ['buffer','trace','replay','tests']],
    ['perf', ['timer','budget','python','review']],
    ['vibration', ['sample','fft','classify','resource']],
    ['control', ['speed','delay','plant','pi']]
  ];
  const routes = new Map();
  for (const [key, [, , ...links]] of Object.entries(sources)) {
    for (const link of links) routes.set(link, key);
  }

  // 新版主线与原来的 #week-N 锚点各自归因。例如旧第 8 周练测速，新第 8 周练调度。
  // 每行第一个词是全周的主要产出，后面六个分别对应五天和周末。
  // 留空的课题与这四个工程没有直接对应关系，不能仅因周次相邻就记为学过。
  const course = [
    ['replay', 'trace','python',null,'trace','trace','replay'],
    ['buffer', 'budget','budget','buffer',null,null,'tests'],
    ['fft', 'sample','fft','fft','trace','fft','sample'],
    ['delay', null,'delay','delay','sample','delay','sample'],
    [],
    ['speed', 'speed','speed','speed','speed','speed','speed'],
    ['python', 'speed','python',null,'trace','timer','tests'],
    ['budget', 'budget','budget','buffer',null,null,'tests'],
    ['plant', 'plant','plant','plant','plant','plant','plant'],
    ['pi', 'pi','pi','delay','pi',null,'pi'],
    ['classify', 'fft','fft','classify','classify','classify','resource'],
    ['tests', 'trace','python',null,'replay',null,'tests']
  ];
  course.forEach(([topic,...days], i) => {
    const week = '#course-' + (i+1);
    if (topic) routes.set(week,topic);
    days.forEach((key,d) => { if (key) routes.set(week+'-'+(d+1),key); });
  });

  // 旧版题库的题号不含具体主题。只允许站内课堂的少数明确标题补充「接触过」，
  // 不能凭标题向一门相近的技术转移独立实践或实测等级。
  const labels = [
    [/DMA\s*双缓冲|双缓冲.*帧号/i, 'buffer'],
    [/DWT|中断延迟|执行时间|性能回归/i, 'timer'],
    [/日志回放|事件回放|确定性回放/, 'replay'],
    [/编码器测速|速度估计/, 'speed'],
    [/FFT|傅里叶|频谱泄漏/i, 'fft'],
    [/滤波延迟|滤波.*响应时间/, 'delay'],
    [/振动分类|振动.*特征/, 'classify'],
    [/\bPI\s*控制|速度闭环/i, 'pi']
  ];
  function relatedTitle(url,title) {
    if (typeof title !== 'string' || !/^(?:#(?:exercise-\d+-(?:basic|\d{4}-\d{2}-\d{2})|course-\d+(?:-\d)?|week-\d+)|\/(?:ai-fieldnotes\/#post\/|signal-learning-lab\/engineering-cases\.html#|sensor-engineering-lab\/#(?:case|lesson)\/)[\w-]+)$/.test(url)) return;
    return labels.find(([pattern]) => pattern.test(title.slice(0,160)))?.[1];
  }

  /** 仅消费 RiverStudy.load 已验证的实践类型和公开课标识。不读取笔记、
   * 实践条件或结果正文。每个技能取最高等级，同类题数量不会叠加成实践证明。 */
  function collect(records,days) {
    const levels = new Map(), questions = new Set();
    function add(key,level) {
      if (key) levels.set(key,Math.max(levels.get(key)||0,level));
    }
    for (const day of days) {
      if (typeof day === 'string' && /^(?:[1-9]|1[0-2])-[1-6]$/.test(day)) add(routes.get('#course-'+day),1);
    }
    for (const row of records) {
      if (typeof row?.url !== 'string' || !['ask','review','done','resolved'].includes(row.state)) continue;
      const url = row.url.startsWith(home) ? row.url.slice(home.length) : row.url;
      const key = routes.get(url);
      if (!key) {
        add(relatedTitle(url,row.title),1);
        continue;
      }
      const proof = row.proof?.stage;
      const open = row.state === 'ask' || row.state === 'review';
      if (open) questions.add(key);
      add(key,proof === 'field' ? 4 : proof === 'solo' ? 3 : open || row.proofOnly ? 1 : 2);
    }
    return {levels,questions};
  }

  /** 读者已有的专题积累作为工程起点。收藏只影响兴趣顺序，具体记录按公开锚点匹配。
   *  已验证了采样，不等于已验证了速度闭环；单列知识点证据，不写回工程的技能等级。 */
  function noteEvidence(records,bookmarks){
    const saved=new Set(Array.isArray(bookmarks)?bookmarks:[]),marks=new Map();
    for(const row of records){
      if(typeof row?.url!=='string'||!['done','resolved','review','ask'].includes(row.state))continue;
      const url=row.url.startsWith(home)?row.url.slice(home.length):row.url;
      if(!/^note\.html#topic\/[a-z0-9_-]+\/\d+$/.test(url))continue;
      const mark=marks.get(url)||{level:0,question:false,review:false};
      mark.question ||= row.state==='ask';
      mark.review ||= row.state==='review';
      const level=row.proof?.stage==='field'?4:row.proof?.stage==='solo'?3:
        row.proofOnly||row.state==='ask'||row.state==='review'?1:2;
      mark.level=Math.max(mark.level,level);
      marks.set(url,mark);
    }
    return function(id,topics){
      const refs=(notes?.forProject(id,topics)||[]).map(point=>{
        const {level=0,question=false,review=false}=marks.get(point.href)||{};
        const savedTopic=saved.has(point.topic);
        const status=question?'有疑问':review?'想再练一次':level?['','接触过','已自评看懂','独立完成过','实际验证过'][level]:savedTopic?'已收藏专题':'';
        // 同等记录下，优先推荐在当前实验里直接用得上的笔记。
        const weight=(level+(question||review?1.5:0)+(savedTopic ? .2 : 0))*(point.extension ? .65 : 1);
        return {...point,status,weight,question,review};
      });
      // 开放问题优先出现在回看区，其他入口按证据与原来编排的先后排列。
      refs.sort((a,b)=>Number(b.question||b.review)-Number(a.question||a.review)||b.weight-a.weight);
      // 只取最强证据和有限的第二条线索，避免条目多的主题天然排在前面。
      const weights=refs.map(r=>r.weight).sort((a,b)=>b-a);
      return {refs,bonus:(refs.length ? .1 : 0)+(weights[0]||0)+Math.min(.75,(weights[1]||0)*.25)};
    };
  }
  function explain(skills,pending,following,archived,first){
    const lead=following?'正在跟进。':archived?'已归档。':'';
    const best=skills.reduce((a,b)=>b.level>a.level?b:a);
    if(pending)return lead+'「'+pending.name+'」还有疑问或需要再练。'+pending.role;
    if(first?.question||first?.review)return lead+'可以用这次实验回看「'+first.title+'」里'+(first.question?'留下的疑问。':'想再练的部分。');
    if(!best.level)return lead;
    const next=skills.find(s=>!s.level)||skills.find(s=>s.level<3);
    const proof=['','接触过','已自评看懂','有独立完成记录','有实际验证记录'][best.level];
    return lead+'「'+best.name+'」'+proof+'。'+(next?'接下来可以用「'+next.name+'」做对照。':'可以换一组输入复核原来的结论。');
  }

  /** 供首页在记录、勾选或跟进改变时调用。records 是 RiverStudy.load()，
   * days 为已勾选的「周-日」键。active 是手动跟进的工程 id，finished 为归档 id 列表。
   * topics 为公开专题目录，bookmarks 为本机收藏的专题键。返回每项工程的四项技能和回看入口。明确跟进优先，未归档其次，同分按固定顺序。 */
  function rank({records=[],days=[],active='',finished=[],topics=[],bookmarks=[]}={}) {
    const foundations=noteEvidence(Array.isArray(records)?records:[],bookmarks);
    const {levels,questions} = collect(Array.isArray(records)?records:[],Array.isArray(days)?days:[]);
    const archived = new Set(Array.isArray(finished)?finished:[]);
    const ranked = projects.map(([id,keys]) => {
      const {refs,bonus}=foundations(id,topics);
      const skills = keys.map(key => {
        const [name,role,href] = sources[key];
        return {name,role,href,level:levels.get(key)||0};
      });
      const pending = skills[keys.findIndex(key=>questions.has(key))];
      const reason = explain(skills,pending,id===active,archived.has(id),refs[0]);
      // 一份独立完成记录优先于多个勾选。同等基础下，已有待解问题的工程先给验证机会。
      const score = bonus+skills.reduce((sum,s) => sum+[0,1,3,6,8][s.level],0)+(pending?0.5:0);
      return {priority:id===active ? 2 : archived.has(id) ? 0 : 1,score,project:{id,reason,skills,refs}};
    });
    return ranked.sort((a,b)=>b.priority-a.priority || b.score-a.score).map(row=>row.project);
  }
  return {rank};
});
