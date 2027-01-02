/* 手机、网页和构建工具使用同一套课表、锚点和词条。这个模块不接触用户状态，
 * 目录或临时查阅不会对主线产生写入。只在首次调用时解析目录和词汇。 */
(() => {
  'use strict';
  const W = window;
  const clean = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[\s_\-.。·、，,\/()（）:;!?！？“”‘’「」]/g,'');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let raw, list, byId, index;
  let terms, names, pattern;
  const opening = {
    async:'读函数返回后，温度样本何时才可使用？',
    contract:'超时以后，谁还能向接收区写数据？',
    bridge:'换一块板，怎样保留原来的光照换算？',
    inject:'在第 99 微秒与第 101 微秒之间复现一次超时',
    capacity:'一批报告同时到达，还要给队列留几个位置？',
    priority:'控制任务优先级最高，为什么仍会等日志？',
    'method-1207':'重放时漏算了哪段等待？'
  };
  const captions = {scene:'原始工况',principle:'推导和术语',example:'算例与代码',workshop:'对照实验'};
  const old42 = {scene:'first-update',principle:'first-sample',example:'window-tradeoff',workshop:'window-choice'};
  const target42 = {start:'first-update',clock:'first-sample',timing:'first-sample',filter:'first-sample',step:'first-sample',response:'threshold',compare:'window-tradeoff',python:'python-crossing',mcu:'running-sum',challenge:'window-choice'};
  const keyOf = (id, part) => id === 'course-4-2' && Object.hasOwn(target42,part) ? target42[part] : part;
  // 语义兼容表独立于目录顺序。原讲义的 section 则由构建期逐项核对并生成 legacy 列表。
  // 后续改稿如果只是改名，在此保留先前的块名。若原意变化则不登记，按删除处理。
  const blockAliases = Object.freeze({
    'course-4-2/first-sample/filter-lab':'lab',
    'course-4-2/first-sample/sampling-control':'lab',
    'course-1-1/queue-boundary/angle-lab':'lab',
    'course-1-2/clock-difference/diff-lab':'lab'
  });

  /** 把原文字段折入相应教学段，保留旧代码、来源以及控件容器。所有 ID 的映射结果
   * 会进入生成的课程目录，移动端只装当前周即可按旧地址读回，无需加载上一版课件。 */
  function sections(id, legacy = []) {
    const notes = W.RiverNotes?.[id];
    const parts = rawSections(id, legacy);
    if (!notes) return parts;
    // 独立锚点保证插入段落后，之前的场景、公式、代码和收藏仍可准确定位。
    return parts.map((s,i)=>({...s, title:notes.headings[s.id] || s.title,
      html:(!i ? '<p data-block-id="worked-intro">'+esc(notes.bridge)+'</p>' : '')+s.html}));
  }
  function rawSections(id, legacy) {
    const chapters = W.RiverChapters?.[id];
    if (!chapters?.length) return legacy.map(s => ({
      ...s, title:s.title || (id.startsWith('course-')?'看清采样条件和目标':
        opening[id] || W.RiverMethodPath?.units?.[id.slice(7)]?.name || '找出冲突发生的条件'),
      terms:s.terms || [], workshop:s.id === 'workshop'
    }));
    const out = chapters.map(s => ({...s, terms:s.terms || [], legacy:[]}));
    for (const old of legacy) {
      const match = out.find(s => s.id === old.id);
      if (!match && !Object.hasOwn(captions,old.id)) {
        out.push({...old,terms:old.terms || [],legacy:[]});
        continue;
      }
      const aim = id === 'course-4-2' ? old42[old.id] : null;
      const row = match || out.find(s => s.id === aim) ||
        (old.id === 'scene' ? out[0] : old.id === 'principle' ? out[1] || out[0] :
         old.id === 'example' ? out.find(s => /<(?:code|pre)[> ]/.test(s.html)) || out.at(-1) : out.at(-1));
      row.legacy.push(old.id);
      if (old.id === 'workshop') row.workshop = true;
      const label = captions[old.id] || '原课补充';
      const title = old.title && !/[?？]|为什么|怎么|如何|什么|哪|为何|多久|几拍|是否|能否|怎样|多少|谁|何时|几次|何处|多长|几份|还是|会不会|有没有|要不要/.test(old.title) ? ' · '+esc(old.title) : '';
      row.html += '<details class="rc-source" data-legacy-section="'+esc(old.id)+'" data-block-id="legacy-'+esc(old.id)+'"><summary>'+
        label+title+'</summary>'+old.html+'</details>';
    }
    return out;
  }

  /** 目录只含小节题名、摘要和别名，无课件求值、图表代码、练习答案及设备状态。 */
  function lessons() {
    if (!list || raw !== W.RiverReaderMap) {
      raw = W.RiverReaderMap;
      list = (raw?.rows || []).map(([id,title,topic,aliases,parts]) => {
        const [,w,d] = /^course-(\d+)-(\d+)$/.exec(id) || [];
        return {id,title,week:Number(w)||0,day:Number(d)||0,topic,aliases,contentVersion:raw.version,
          sections:parts.map(([id,title,context,terms,legacy=[],originals=[]]) =>
            ({id,title,context,terms,legacy,originals}))};
      });
      byId = new Map(list.map(item => [item.id,item]));
      index = null;
    }
    return list;
  }
  const lesson = id => { lessons(); return byId.get(id) || null; };
  const pathOf = a => (a.week?'第 '+a.week+' 周 · '+(a.day === 6?'周末实践':'第 '+a.day+' 课'):a.topic || '软件专题')+' · '+a.title;
  /** 只在真正检索时编一次归一化的标题、别名和短上下文。按课聚合同名结果，课内
   * 精确命中的术语优先。输入法组词由界面监听，关键词不会交给外部搜索服务。 */
  function search(query) {
    const q = clean(query);
    if (!q) return [];
    const data = lessons();
    // 课号和可见节序仅作这次导航的查询条件，返回值始终是正式小节标识。
    const number = String(query).normalize('NFKC').trim()
      .replace(/^第\s*(\d+)\s*周\s*(?:[·、 ]\s*)?第?\s*(\d+)\s*课(?:\s*第?\s*(\d+)\s*节)?$/,(_,w,d,s)=>w+'.'+d+(s?'.'+s:''))
      .match(/^(?:course-)?(\d{1,2})[.\-\/](\d)(?:[.\-\/](\d{1,2}))?$/i);
    if (number) {
      const a = lesson('course-'+Number(number[1])+'-'+Number(number[2]));
      if (!a) return [];
      const chosen = number[3] ? [a.sections[Number(number[3])-1]].filter(Boolean) : a.sections;
      return chosen.map(s=>({lessonId:a.id,sectionId:s.id,title:s.title,path:pathOf(a),context:s.context}));
    }
    if (!index) index = data.map(a => ({
      lesson:a,heading:clean(a.title),aliases:a.aliases.map(clean),
      items:a.sections.map(s => ({section:s,title:clean(s.title),keys:s.terms.map(clean),text:clean(s.context),
        originals:s.originals.map(([id,title,context])=>({id,title,context,key:clean(title),text:clean(context)}))}))
    }));
    const groups = [];
    for (const {lesson:a,heading,aliases,items} of index) {
      const matches = [];
      for (const {section:s,title,keys,text,originals} of items) {
        // 旧标题仍指向折叠资料本身。sectionId 给目录编号和位置高亮，targetId 专供点击
        // 后跳转，交由 resolve 转到原资料块，避免只显示外层新标题。
        for (const old of originals) {
          const rank = old.key===q ? 95 : old.key.includes(q) ? 75 : old.text.includes(q) ? 38 : 0;
          if (rank) matches.push({s,rank,old});
        }
        const rank = title === q ? 100 : title.includes(q) ? 80 : keys.includes(q) ? 70 :
          keys.some(k=>k.includes(q)) ? 50 : text.includes(q) ? 40 : 0;
        if (!rank) continue;
        const target = q==='采样周期' && a.id==='course-4-2' && s.id==='first-sample' ||
          q==='fft' && a.id==='course-3-2' && s.id==='fft-peaks';
        matches.push({s,rank:rank+(target?60:0)});
      }
      // 课名本身包含关键词时要提供开篇入口。例如查“滑动平均”先看五个原始值，
      // 再选后面的降噪和选窗算例。精确的小节题名仍然排在课名片段前。
      if (heading.includes(q) || aliases.includes(q)) {
        const first=matches.find(m=>!m.old&&m.s===a.sections[0]);
        const rank=heading===q ? 100 : aliases.includes(q) ? 90 : 78;
        if(first)first.rank=Math.max(first.rank,rank);
        else matches.push({s:a.sections[0],rank});
      } else if (!matches.length && aliases.some(k=>k.includes(q))) {
        matches.push({s:a.sections[0],rank:35});
      }
      if (!matches.length) continue;
      matches.sort((a,b)=>b.rank-a.rank);
      groups.push({rank:matches[0].rank + (heading===q?75:0),rows:matches.map(({s,old}) => {
        if(old)return {lessonId:a.id,sectionId:s.id,targetId:old.id,title:old.title,path:pathOf(a),
          context:old.context||s.context};
        const term = s.terms.find(t=>clean(t).includes(q));
        const prefix = term && !clean(s.context).includes(q) ? term+' · ' : '';
        return {lessonId:a.id,sectionId:s.id,title:s.title,path:pathOf(a),context:prefix+s.context};
      })});
    }
    return groups.sort((a,b)=>b.rank-a.rank).flatMap(group=>group.rows);
  }

  /** 合并标准词和常用别名，长词优先。只标注正文段落，不处理按钮、代码、控件和旧资料。 */
  function dictionary() {
    if (terms === W.RiverTerms && names) return;
    terms = W.RiverTerms || {};
    names = new Map(Object.keys(terms).map(k => [k.toLowerCase(),k]));
    for (const [key,item] of Object.entries(terms)) {
      for (const alias of item.aliases || []) if (alias && !names.has(alias.toLowerCase())) names.set(alias.toLowerCase(),key);
    }
    const options = Array.from(names.keys()).filter(k=>k.length>1).sort((a,b)=>b.length-a.length)
      .map(k=>k.replace(/[.*+?^$()|[\]\\]/g,'\\$&'));
    pattern = options.length ? new RegExp(options.join('|'),'giu') : null;
  }
  function term(key,params={}) {
    dictionary();
    const name = names.get(String(key).toLowerCase());
    if (!name) return null;
    const item = terms[name], next = lesson(item.lessonId);
    const target = next?.sections.find(s=>s.terms.includes(name)) || next?.sections[0];
    return {...item,name,sectionId:item.sectionId || target?.id,
      example:typeof item.example==='function'?item.example(params || {}):item.example};
  }

  /** 把固定算例贴在提问旁，独立于下面的可变实验。插入原语义块内部，
   * 不改变旧节号、历史锚点，也不发作答、进度或实验事件。 */
  function illustrate(body,id){
    if(id!=='first-update'&&id!=='sample-age')return;
    const filter=id==='first-update';
    const at=body.querySelector(filter?'[data-block-id="reasoning"]':'[data-block-id="scenario"]');
    if(!at||at.querySelector('.rc-sketch'))return;
    const box=body.ownerDocument.createElement('span');
    box.className='rc-sketch';
    box.setAttribute('role','img');
    box.setAttribute('aria-label',filter?'五次读数从旧到新为四个 100 和一个 200 毫米，屏幕显示平均值 120 毫米。':'从采样到控制器使用经过 2 毫秒。编码器读数仍是 30 度，轴已转到 37.2 度。');
    // 同一个 100–200 mm 标尺上比较输入和显示值；另一个图逐度标注轴角，避免靠示意图猜比例。
    const diagram=filter?
      `<text x="13" y="22">参与平均的五次读数</text><text x="287" y="22" text-anchor="end">单位 mm</text>
       ${[100,100,100,100,200].map((v,i)=>`<g transform="translate(${12+i*56} 32)">
        <rect width="51" height="28" rx="6" fill="${i===4?'#086658':'currentColor'}" opacity="${i===4?1:.09}"/>
        <text x="25" y="19" text-anchor="middle" font-weight="600" fill="${i===4?'white':'currentColor'}">${v}</text></g>`).join('')}
       <path d="M16 90H284" stroke="currentColor" opacity=".3"/>
       <path d="M16 90H69.6" stroke="currentColor" stroke-width="3"/>
       <g fill="currentColor"><circle cx="16" cy="90" r="2.5"/><circle cx="69.6" cy="90" r="4"/><circle cx="284" cy="90" r="4"/></g>
       <text x="12" y="112">100</text><text x="69.6" y="81" text-anchor="middle" font-weight="600">显示 120</text>
       <text x="288" y="81" text-anchor="end" font-weight="600">原始 200</text><text x="288" y="112" text-anchor="end">差 80 mm</text>`:
      `<text x="14" y="22">锁存时 · 0 ms</text><text x="287" y="22" text-anchor="end">使用时 · 2 ms</text>
       <text x="14" y="47" font-weight="650" font-size="19">30°</text><text x="287" y="47" text-anchor="end" font-size="19" font-weight="650">37.2°</text>
       <path d="M18 68H282" stroke="currentColor" opacity=".35"/>
       <path d="M18 68H255.6" stroke="currentColor" stroke-width="2.5"/>
       ${Array.from({length:9},(_,i)=>`<path d="M${18+i*33} 62v13" stroke="currentColor" opacity=".5"/>`).join('')}
       <g fill="currentColor"><circle cx="18" cy="68" r="4.5"/><circle cx="255.6" cy="68" r="4.5"/></g>
       <path d="M255.6 57v-5" stroke="currentColor"/>
       <text x="14" y="102">每小格 1°</text><text x="287" y="102" text-anchor="end">匀速转过 7.2°</text>`;
    box.innerHTML='<svg viewBox="0 0 300 124" width="300" height="124" aria-hidden="true" fill="currentColor" style="display:block;width:100%;height:auto;font:13px system-ui,sans-serif">'+diagram+'</svg>';
    box.style.cssText='display:block;margin:16px auto 4px;max-width:420px;border:1px solid currentColor;border-radius:14px;background:var(--mint,transparent);color:inherit;overflow:hidden';
    at.append(box);
  }

  // 只把短数值和它的量纲放在同一行，保留空格与原始文本，搜索、复制和代码均不改变。
  // 不对整条等式做禁止换行，以免 320 像素或放大字体时需要来回横拖。
  const quantity=/(?:[−+-]?\d{1,7}(?:\.\d{1,6})?) (?:转\/分|弧度\/秒|纳秒|微秒|毫秒|秒|毫米|微米|[μµmkn]?s|[kMG]?Hz|[μµmc]?m(?:\/s)?|[mμµ]?V|dB|KiB|MiB|rpm|rad\/s|°C|°|%)(?![a-zA-Z0-9/])/g;
  function units(parent,source){
    const doc=parent.ownerDocument, piece=doc.createDocumentFragment();
    let from=0;
    for(const hit of source.matchAll(quantity)){
      if(hit.index>from)piece.append(source.slice(from,hit.index));
      const run=doc.createElement('span');
      run.className='rc-quantity';run.textContent=hit[0];
      piece.append(run);from=hit.index+hit[0].length;
    }
    if(from<source.length)piece.append(source.slice(from));
    parent.append(piece);
  }

  /** 已编写的周稿带有作者确定的块标识。旧软件讲义按正文角色标记，折叠的历史材料
   * 自成一个语义块，不把位置数字、像素或任何读者文字用作键。 */
  function decorate(body,section) {
    if (!body || body.dataset.rcDecorated) return;
    const used = new Set(['lab','title']);
    const roles = {PRE:'code',BLOCKQUOTE:'callout',FIGURE:'figure',DETAILS:'supplement',TABLE:'table',UL:'list',OL:'steps',DIV:'demo',H3:'heading'};
    const prose = ['scenario','basis','derive','check','boundary','transfer','proof','review','conclusion','more'];
    let after = false;
    for (const el of body.children) {
      let key = el.dataset.blockId;
      if (!key || used.has(key)) {
        let root = roles[el.tagName] || (after?'result':'scenario');
        if (el.tagName === 'P' && used.has(root)) root = prose.find(name=>!used.has(name)) || 'further';
        key = root;
        while (used.has(key)) key = 'extra-'+key;
        el.dataset.blockId = key;
      }
      used.add(key);
      if (el.tagName==='PRE') after = true;
    }
    dictionary();
    if (!pattern) return;
    body.dataset.rcDecorated = 'true';
    illustrate(body,section?.id);
    const seen = new Set(), doc = body.ownerDocument;
    const it = doc.createTreeWalker(body,4);
    const nodes = [];
    while (it.nextNode()) {
      const text = it.currentNode;
      if (!text.parentElement.closest('p, li, blockquote, dd') || text.parentElement.closest('a,button,pre,code,summary,details,svg,label,.rw-content,[contenteditable],textarea')) continue;
      nodes.push(text);
    }
    for (const node of nodes) {
      const source = node.data;
      let last = 0;
      pattern.lastIndex = 0;
      const fragment = doc.createDocumentFragment();
      for (const match of source.matchAll(pattern)) {
        const word = match[0], key = names.get(word.toLowerCase()), pos = match.index;
        if (seen.has(key) || !key) continue;
        if (/^[a-z\d]/i.test(word) && /[a-z\d_]/i.test(source[pos-1]||'')) continue;
        if (/[a-z\d]$/i.test(word) && /[a-z\d_]/i.test(source[pos+word.length]||'')) continue;
        const b = doc.createElement('button');
        b.type='button'; b.className='rc-term'; b.dataset.term=key; b.textContent=word;
        b.setAttribute('aria-label','查看术语解释，'+word);
        units(fragment,source.slice(last,pos));fragment.append(b);
        last=pos+word.length; seen.add(key);
      }
      if (last || source.search(quantity)!==-1) {units(fragment,source.slice(last));node.replaceWith(fragment)}
    }
  }

  /** 第一次只看目录；正文挂载后再传正文元素校验块。失效时只返回导航建议，绝不覆写
   * 原断点。旧实验和原讲义的锚点指向保留的资料块，由调用方负责展开和恢复焦点。 */
  function resolve(id,sectionId,blockId,body) {
    const row = lesson(id);
    if (!row) return {sectionId,blockId,notice:'本机没有这篇课文，原阅读位置已保留。请更新教材后重试。'};
    const mapId = keyOf(id,sectionId);
    const old = row.sections.find(s=>s.legacy.includes(sectionId));
    const current = row.sections.find(s=>s.id===mapId);
    let item = current || old;
    let block = blockAliases[id+'/'+mapId+'/'+blockId] || blockId || 'title', notice = '';
    if (old && (!current || !blockId)) block = 'legacy-'+sectionId;
    if (!item) {
      item = row.sections[0]; block='title';
      if (sectionId) notice = '原小节已调整，暂时停在本课开头。旧断点仍保留。';
    }
    if (body && block !== 'title' && !Array.from(body.querySelectorAll('[data-block-id]')).some(el=>el.dataset.blockId===block)) {
      block='title'; notice='原段落已调整，暂时停在本节标题。旧断点仍保留。';
    }
    return {sectionId:item.id,blockId:block,notice};
  }
  W.RiverReaderCore = Object.freeze({lessons,lesson,sections,search,term,decorate,resolve,blockAliases,units});
})();
