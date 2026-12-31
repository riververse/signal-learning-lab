/* 认知课独立设置页。只在主动确认后改变同步范围。所有列表均从本机快照读取，
 * 访客打开链接不会触发授权、补交或打开第三方网址。 */
(() => {
  'use strict';
  const actions={
    enable:['启用私密保存','之后提交的题目、必要快照和提示顺序将发往已配对的私人数据库。未提交草稿和过去只存本机的记录不会自动上传。'],
    resume:['恢复认知课同步','按原授权恢复，继续重试本机待办。技术课若仍暂停，需先在设备设置中恢复。'],
    teach:['同意教学投递','所选已提交答案、提示前后的差别及必要题目依据会进入个人 GitHub 私库。即使覆盖文件或撤回，旧提交和备份仍可能保留原文。尚未接通点评时不会显示虚构反馈。'],
    personal:['仅用私人数据库','关闭后不再发送新的教学材料。私库已经接收的内容及历史可能仍保留。'],
    disable:['关闭认知课授权','停止这台设备的认知课同步。等待服务确认期间不发送新答案。保留已保存的记录，不影响技术课配对。'],
    clear:['清除本机提交副本','本机已提交的答案、点评与待发作答将被清除，无法在本机撤销。保留草稿、阅读位置、云端记录及待确认的撤回、删除操作。设备仍有授权时可以收到后续变更。'],
    cancel:['取消待发','只取消这一次还没有发出的作答，保留已有的上一版。'],
    withdraw:['撤回这份作答','本条不再用于后续评估，原有点评失效。等私人数据库确认后生效。此操作保留已保存的原文。'],
    remove:['删除云端原文','删除私人数据库里的提交原文并停止后续评估。保留防止旧请求恢复答案的标记。此操作不清理本机草稿、历史备份或私库提交历史。']
  };
  /** 与主界面共享页面生命周期。只显示课程、修订和回执，正文留在对应的题目里。 */
  async function mount(host,{active}){
    const client=window.RiverCognitionSync, M=window.RiverMobile;
    const courses=new Map(RiverCognition.map(x=>[x.id,x.title]));
    let busy=false,prompt=null,last='',summary='';
    const ui=(tag,text,cls)=>{
      const el=document.createElement(tag);
      if(text)el.textContent=text;
      if(cls)el.className=cls;
      return el;
    };
    const link=(href,text)=>{const a=ui('a',text+' ›');a.href=href;return a};
    const root=ui('div','','pad cog-settings');
    host.append(root);
    if(!client){root.append(ui('p','认知课同步组件未加载。课文仍可阅读。'),link('cognition.html#contents','阅读课程'));return}
    await client.ready;
    if(!active())return;
    function button(id,label,row){
      const b=ui('button',label||actions[id][0]);
      b.type='button';b.dataset.cogAction=id;b.disabled=busy;
      b.onclick=()=>act(id,row);
      return b;
    }
    const options=()=>ui('div','','cog-buttons');
    function confirmAction(key,row){
      prompt={key,row};
      const box=ui('section','','cog-consent');
      box.tabIndex=-1;
      box.setAttribute('role','group');box.setAttribute('aria-label',actions[key][0]);
      box.append(ui('h3',actions[key][0]),ui('p',actions[key][1]));
      if(row)box.append(ui('p',courses.get(row.lessonId)+' · 第 '+row.revision+' 版'));
      const buttons=options();buttons.append(button('dismiss','返回'),button('confirm','确认'+(key==='teach'?'投递':actions[key][0])));
      box.append(buttons);root.replaceChildren(box);box.focus();
    }
    async function act(id,row){
      if(busy)return;
      if(id==='dismiss'){prompt=null;draw(true);return}
      if(actions[id]){confirmAction(id,row);return}
      const command=id==='confirm'?prompt.key:id, entry=prompt?.row;
      if(entry&&!client.list().some(r=>r.submissionId===entry.submissionId&&r.revision===entry.revision&&r.status===entry.status)){
        last='这份作答的状态有变化，请重新核对。';prompt=null;draw(true);return;
      }
      busy=true;root.setAttribute('aria-busy','true');
      for(const btn of root.querySelectorAll('button'))btn.disabled=true;
      try{
        const ok=command==='pair'?(await M.sync(),true):
          ['enable','resume','teach','personal'].includes(command)?
          await client.enable({teaching:command==='teach'||command==='resume'&&client.status().teaching}):
          await client[command](entry?.submissionId);
        last=ok?({pause:'已暂停，保留待发记录。',clear:'本机提交副本已清除。',cancel:'已取消待发。',withdraw:'已记录撤回请求，请以列表回执为准。',remove:'已记录删除请求，请以列表回执为准。',refresh:'已核对同步状态。'}[command]||'设置已更新。'):'尚未完成，请核对下方状态。';
      }catch{last='未能完成这次操作，稍后可重试。'}
      finally{root.removeAttribute('aria-busy');busy=false;prompt=null;draw(true)}
    }
    function draw(force=false){
      if(!active()||prompt||busy)return;
      const s=client.status(), rows=client.list();
      // 不因轮询造成焦点丢失。用于比对的字段不包含任何个人作答。
      const key=JSON.stringify([s.configured,s.paired,s.available,s.paused,s.teaching,s.enabled,s.closing,s.blocked,s.mode,s.feedbackMode,s.error,s.pending,rows.map(r=>[r.submissionId,r.revision,r.status,r.label,r.canCancel])]);
      if(!force&&key===summary)return;
      summary=key;
      const state=!s.available?'本机存储不可用':!s.configured?'仅存本机':!s.paired?'尚未配对':s.closing?'关闭待确认':s.blocked?'待核对授权':s.paused?'本机已暂停':s.enabled?'私密保存已开启':'认知课未授权';
      const lead=ui('div','','cog-lead');
      lead.append(ui('small','认知课答案与个性化教学'),ui('h2',state),ui('p',!s.available?'请先检查本机存储。':!s.configured?'此版本未接入私人中转。可在本机答题和回看，教学任务无法读取这些内容。':!s.paired?'先在进度与同步中配对，再单独决定是否发送认知课答案。':!s.enabled?'技术课配对不会授权读取认知课。提交的答案先保存在本机。':'只同步你明确提交的题目与相关证据。草稿和阅读位置留在这台设备上。'));
      const a=options();
      if(s.configured&&!s.paired)a.append(button('pair','进度与同步'));
      if(s.paired&&s.available){
        if(!s.enabled&&!s.closing)a.append(button('enable'));
        if(s.enabled&&!s.closing)a.append(s.blocked?button('resume','重新验证授权'):s.paused?button('resume'):button('pause','暂停本机同步'));
        a.append(button('refresh','重新检查'));
      }
      lead.append(a);root.replaceChildren(lead);
      const info=ui('p',last,'cog-info');info.setAttribute('role','status');root.append(info);
      if(s.error)root.append(ui('p',s.error,'cog-warning'));
      root.append(ui('h3','点评与下一课'));
      root.append(ui('p',!s.teaching?'未开启教学投递。课内参考思路供自行核对。':s.mode!=='live'?'已确认意愿，教学读取未接通。':s.feedbackMode!=='live'?'按批次投递。点评回传未接通，请以私聊结果为准。':'个人教学通道已配置。只有收到匹配本题和版本的点评，才会在原题下方显示。'));
      if(s.enabled&&!s.paused&&!s.closing){
        const t=options();t.append(s.teaching?button('personal'):button('teach','设置教学投递'));root.append(t);
      }
      root.append(link('cognition.html#contents','查看认知课与本机草稿'));
      root.append(ui('h3','本机提交记录'+(s.pending?' · '+s.pending+' 项待确认':'')));
      if(!rows.length)root.append(ui('p','提交后，在这里查看保存和点评进度。'));
      for(const row of rows){
        const item=ui('section','','cog-submission');
        if(courses.has(row.lessonId))item.append(link('cognition.html#'+row.lessonId,courses.get(row.lessonId)));
        item.append(ui('p','第 '+row.revision+' 版 · '+row.label));
        const controls=options();
        if(row.canCancel)controls.append(button('cancel','取消待发',row));
        if(s.paired&&!['local','deleted','deleting','cancelled'].includes(row.status)){
          if(!['withdrawn','withdrawing','conflict'].includes(row.status))controls.append(button('withdraw','撤回',row));
          if(row.status!=='conflict')controls.append(button('remove','删除云端原文',row));
        }
        if(controls.childNodes.length)item.append(controls);
        root.append(item);
      }
      const manage=options();
      if(s.enabled||s.closing)manage.append(button('disable',s.closing?'重试关闭授权':'关闭认知课授权'));
      if(rows.length)manage.append(button('clear'));
      root.append(manage);
    }
    draw();
    const unsubscribe=client.subscribe(()=>draw());
    const cleanup=()=>{prompt=null;unsubscribe()};
    cleanup.back=()=>{if(!prompt||busy)return false;prompt=null;draw(true);return true};
    return cleanup;
  }
  window.RiverCognitionPanel=Object.freeze({mount});
})();
