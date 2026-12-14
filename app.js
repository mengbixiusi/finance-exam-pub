(function(){
 'use strict';
 const Catalog=window.ExamCatalog,C=window.FinanceCore,$=s=>document.querySelector(s),main=$('#main');
 const banks=Catalog?Catalog.build(window.FINANCE_BANK,window.FINANCE_EXTRA_BANK,window.LAW_BANK,window.TAX2_BANK):{};
 let rememberedSubject='finance';try{rememberedSubject=localStorage.getItem('finance26:subject')||'finance';}catch(e){}
 const selected=Catalog?.select(banks,location.search||('?subject='+encodeURIComponent(rememberedSubject)));
 let subject=selected?.id||'finance',B=selected?.bank;
 if(!B||!C){main.innerHTML='<div class="loading-error">题库未能加载，请确认 data/bank.js、core.js 与网页一起上传，然后刷新。</div>';return;}
 const LS='finance26:progress:v1';
 let Q=B.questions,byId=new Map(Q.map(q=>[q.id,q])),SS=subject==='finance'?'finance26:session:v1':'finance26:session:'+subject+':v1';
 const types={single:'单选题',multi:'多选题',calc:'计算题',comp:'综合分析题'};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let P=C.blank(),session=null,view='home',filter='all',search='',activeReport=null,toastTimer,confirmAction=null,storageOK=true;
 const chapterName=n=>B.chapters.find(c=>c.id===n)?.name||'综合练习';
 // Published chapter estimates in the supplied 2026 lecture notes, PDF pages 7–10.
 const chapterWeights=[6,6,6,8,5,4,2,3,9,12,15,6,15,4,15,10,5,4,2];
 const chapterOrdinals='一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九'.split(' ');
 function chapterPriority(id){
  if(subject!=='finance')return '';
  const points=chapterWeights[id-1];
  if(!points)return '';
  const stars=points>=10?3:points>=6?2:1;
  return `<span class="chapter-stars" aria-label="重点 ${stars} 星">${'★'.repeat(stars)}</span><span class="chapter-weight">讲义参考 ${points} 分</span>`;
 }
 let paperList=Catalog.papers(B);
 const subjectNames={finance:'财务与会计',law:'涉税服务相关法律',tax2:'税法Ⅱ'};
 function renderSubjectHeader(){
  const root=$('#subject-nav');if(root)root.innerHTML='<div class="subject-tabs" role="group" aria-label="切换科目">'+Object.entries(subjectNames).map(([id,name])=>'<button type="button" data-action="subject" data-id="'+id+'" aria-pressed="'+(subject===id)+'" title="'+name+'">'+(id==='law'?'涉税法律':name)+'</button>').join('')+'</div>';
  const title=$('#subject-title');if(title)title.textContent=B.title;document.title=B.title+' · 税务师练习';
 }
 function switchSubject(id,route='home'){
  if(id===subject)return;if(!Object.hasOwn(banks,id)){toast('该科目题库未加载，请刷新页面。');return;}
  syncShared();subject=id;B=banks[id];Q=B.questions;byId=new Map(Q.map(q=>[q.id,q]));primary=Q.filter(q=>q.kind!=='variant');paperList=Catalog.papers(B);SS=subject==='finance'?'finance26:session:v1':'finance26:session:'+subject+':v1';
  refreshQuestions();session=null;try{session=readSession(localStorage.getItem(SS));localStorage.setItem('finance26:subject',subject);}catch(e){}
  search='';filter='all';activeReport=null;
  if($('#source-dialog').open)$('#source-dialog').close();
  try{history.replaceState(null,'','?subject='+subject+'#'+route);}catch(e){location.hash='#'+route;}
  render();window.scrollTo({top:0,behavior:'instant'});
 }
 let primary=Q.filter(q=>q.kind!=='variant');
 const fmtDate=t=>new Date(t).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
 const pct=(a,b)=>b?Math.round(a/b*100):0;
 const tag=(s,cls='')=>`<span class="tag ${cls}">${esc(s)}</span>`;
 const button=(label,action,extra='',cls='')=>`<button class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
 try{const raw=localStorage.getItem(LS);if(raw)P=C.parseImport(raw);const theme=localStorage.getItem('finance26:theme');if(theme)document.documentElement.dataset.theme=theme;}catch(e){storageOK=false;setTimeout(()=>toast('本机记录未能读取，请保留备份文件；可继续做题。'),500);}
 refreshQuestions();
 function readSession(text){try{const raw=JSON.parse(text||'null');if(raw&&['practice','exam'].includes(raw.mode)&&Array.isArray(raw.ids)&&raw.ids.length>0&&raw.ids.length<=5000&&raw.ids.every(id=>byId.has(id))&&new Set(raw.ids).size===raw.ids.length&&Number.isInteger(raw.index)&&raw.index>=0&&raw.index<raw.ids.length&&raw.picks&&typeof raw.picks==='object'&&!Array.isArray(raw.picks)&&Object.entries(raw.picks).every(([id,p])=>raw.ids.includes(id)&&typeof p==='string'&&p===C.normalize(p))&&raw.submitted&&typeof raw.submitted==='object'&&!Array.isArray(raw.submitted)&&Object.entries(raw.submitted).every(([id,s])=>raw.ids.includes(id)&&s===true)&&Number.isFinite(raw.start)&&raw.start>0&&Number.isFinite(raw.deadline)&&typeof raw.title==='string'&&raw.title.length<200){raw.id=raw.id||'run-'+raw.start;if(!/^[a-zA-Z0-9:_-]{1,100}$/.test(raw.id))return null;return raw;}}catch(e){}return null;}
 try{session=readSession(localStorage.getItem(SS));}catch(e){}
 function syncShared(){try{const stored=localStorage.getItem(LS);if(stored)P=C.merge(P,C.parseImport(stored));refreshQuestions();const incoming=readSession(localStorage.getItem(SS));if(JSON.stringify(incoming)!==JSON.stringify(session)){session=incoming;return true;}}catch(e){}return false;}
 function toast(s){const el=$('#toast');el.textContent=s;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3500);}
 function status(){const el=$('#save-status');el.textContent=storageOK?'本机已保存':'保存失败 · 请导出';el.classList.toggle('error',!storageOK);}
 function save(){try{P=C.persistProgress(localStorage,LS,P);if(session)localStorage.setItem(SS,JSON.stringify(session));else localStorage.removeItem(SS);storageOK=true;}catch(e){storageOK=false;toast('浏览器未能保存，请及时导出进度文件。');}status();return storageOK;}
 function go(v){if(location.hash==='#'+v)render();else location.hash=v;window.scrollTo({top:0,behavior:'instant'});}
 function askConfirm(title,text,fn,label='确认'){confirmAction=fn;$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;$('#confirm-ok').textContent=label;$('#confirm-dialog').showModal();}
 function header(title,desc){return `<div class="page-heading"><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>`;}
 function blank(title,desc,btn=''){return `<div class="empty"><h2>${esc(title)}</h2><p>${esc(desc)}</p>${btn}</div>`;}
 function importZone(pack){
  const title=pack?'导入补强包':'导入进度';
  return button('<strong>↑ '+title+'</strong><span>拖入'+(pack?'补强包':'进度')+' JSON，或<u>点击选择文件</u></span>',pack?'import-pack':'import','data-drop="'+(pack?'pack':'progress')+'"','import-zone');
 }
 function backup(){return `<section class="panel backup"><div><h3>进度备份（含笔记和补强包）</h3><p>文件包含三科记录和个人讲解，请妥善保管。换电脑前导出，在另一台设备导入。每个人的记录独立保存在各自浏览器。</p></div><div class="actions">${button('↓ 导出进度','export')}</div>${importZone(false)}</section>`;}
 function noteHTML(q){
  const text=P.notes[q.id]?.text||'';
  return `<details class="question-note" data-note-id="${esc(q.id)}"><summary>✎ 记录疑问 / 做题感想 <span class="note-badge">${text.trim()?'已有笔记':''}</span></summary><label class="note-label" for="note-${esc(q.id)}">我的笔记（每题一份，可反复修改）</label><textarea id="note-${esc(q.id)}" data-note="${esc(q.id)}" maxlength="10000" rows="4" placeholder="例如：这题蒙对了；为什么这里用现值；解析哪一步没理解……">${esc(text)}</textarea><p class="note" data-note-status role="status">仅保存在本浏览器，随进度 JSON 导出；不会上传到公开站。</p></details>`;
 }
 function saveNote(field){
  const id=field.dataset.note;if(!byId.has(id))return;
  try{
   try{const raw=localStorage.getItem(LS);if(raw)P=C.merge(P,C.parseImport(raw));}catch(e){}
   C.setNote(P,id,field.value,Math.max(Date.now(),(P.notes[id]?.at||0)+1));
   P=C.persistProgress(localStorage,LS,P);storageOK=true;
   field.closest('.question-note').querySelector('[data-note-status]').textContent='笔记已保存 · 随进度 JSON 导出';
  }catch(e){storageOK=false;field.closest('.question-note').querySelector('[data-note-status]').textContent='保存失败，请保留当前文字并导出备份。';}
  field.closest('.question-note').querySelector('.note-badge').textContent=field.value.trim()?'已有笔记':'';status();
 }
 function comparisonTable(rows){
  if(!rows?.length)return '';
  const cells=(row,cell)=>row.map(value=>'<'+cell+'>'+esc(value)+'</'+cell+'>').join('');
  return '<div class="boost-table"><table><thead><tr>'+cells(rows[0],'th')+'</tr></thead><tbody>'+
   rows.slice(1).map(row=>'<tr>'+cells(row,'td')+'</tr>').join('')+'</tbody></table></div>';
 }
 function reinforcementHTML(q,detail=false){
  const r=q.reinforcement;if(!r)return detail?linkedTopics(q):'';
  const sources=(r.sourceIds||[]).filter(id=>byId.has(id));
  if(!detail)return '<p class="reinforcement-mark">'+tag('对应疑问已有解答','green')+' 主题：'+esc(r.topic||'考点辨析')+' · 提交后查看针对性讲解</p>';
  return `<section class="reinforcement-answer"><h3>针对疑问的解答：${esc(r.topic||'考点辨析')}</h3><div class="explanation">${esc(r.reply||'')}</div>${comparisonTable(r.comparison)}${(r.steps||[]).length?'<h3>逐步理解</h3><ol>'+r.steps.map(step=>'<li class="explanation">'+esc(step)+'</li>').join('')+'</ol>':''}${r.example?'<h3>用容易理解的例子说明</h3><div class="explanation">'+esc(r.example)+'</div>':''}${r.takeaway?'<h3>对比与判断方法</h3><div class="explanation">'+esc(r.takeaway)+'</div>':''}${sources.length?'<div class="source-links">'+sources.map(id=>button('回看关联原题 · '+esc(id),'related-original',`data-id="${esc(id)}"`,'small')).join('')+'</div>':''}<p class="note">已提供解答不代表已经掌握；仍有疑问可继续修改本题笔记。</p></section>`;
 }
 function refreshQuestions(){
  Q=B.questions.concat(P.packs.filter(p=>p.subject===subject).flatMap(C.packQuestions));
  byId=new Map(Q.map(q=>[q.id,q]));
  for(const q of Q)if(q.kind==='boost')q.chapter=byId.get(q.reinforcement.sourceIds[0])?.chapter;
 }
 function batchStats(qs){
  const s=C.stats(qs,P);
  return s.done+'/'+s.total+' 已练 · 最近答对 '+s.correct+' 题';
 }
 function topicButtons(qs){
  const remaining=qs.filter(q=>!P.q[q.id]),retry=qs.filter(q=>P.q[q.id]&&P.q[q.id].lastScore!==q.points);
  const action=(label,items,cls)=>button(label,'boost-start','data-ids="'+items.map(q=>q.id).join(',')+'"',cls);
  return '<div class="actions">'+action(!remaining.length?'重新练习':remaining.length===qs.length?'开始练习':'继续未做题',remaining.length?remaining:qs,'primary small')+
   (retry.length?action('重练错题 · '+retry.length,retry,'small'):'')+'</div>';
 }
 function boost(){
  const packs=P.packs.filter(p=>p.subject===subject);
  const intro=header('专项补强',B.title+' · 每次导入记一批，进度随作答更新。');
  const tools='<section class="panel boost-tools"><div><h2>本地补强包</h2><p class="note">选择收到的补强 JSON 文件。重复导入不会重置练习，内容仅保存在当前浏览器。</p></div>'+importZone(true)+'</section>';
  const history=P.packs.length?'<details class="panel boost-log"><summary>本地导入记录 · 三科共 '+P.packs.length+' 批</summary>'+P.packs.map(p=>
   '<div class="boost-log-row"><div><strong>'+esc(p.title)+'</strong><p class="note">'+subjectNames[p.subject]+' · '+esc(new Date(p.importedAt).toLocaleString('zh-CN'))+' · '+esc(p.id)+'</p></div><span>'+p.topics.length+' 个专题 · '+batchStats(C.packQuestions(p))+'</span></div>').join('')+'</details>':'';
  const cards=packs.map(p=>{
   const qs=C.packQuestions(p),s=C.stats(qs,P);
   return '<section class="panel boost-card"><div class="section-heading"><h2>'+esc(p.title)+'</h2>'+tag(C.dayKey(p.importedAt)+' 导入')+'</div>'+
    '<p class="note">'+p.topics.length+' 个专题 · '+batchStats(qs)+'</p><div class="progress-track"><i style="width:'+pct(s.done,s.total)+'%"></i></div>'+
    p.topics.map(t=>{
     const items=C.packQuestions({...p,topics:[t]});
     return '<div class="boost-topic"><div><h3>'+esc(t.topic)+'</h3><p class="note">'+batchStats(items)+'</p></div>'+topicButtons(items)+
      '<details><summary>查看专项讲解与关联原题</summary>'+reinforcementHTML(items[0],true)+'</details></div>';
    }).join('')+'</section>';
  }).join('');
  return intro+tools+history+(cards||blank('本科还没有补强专题','完成一阶段后，把导出的进度和笔记发给助手。收到补强包后，在这里导入并练习。'))+backup();
 }
 function linkedTopics(q){
  if(q.kind==='boost')return '';
  const groups=new Map();
  for(const item of Q)if(item.kind==='boost'&&item.reinforcement.sourceIds.includes(q.id)){
   const key=item.reinforcement;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(item);
  }
  return [...groups].map(([t,items])=>'<details class="boost-linked"><summary>已有专项解答 · '+esc(t.topic)+'</summary>'+reinforcementHTML(items[0],true)+topicButtons(items)+'</details>').join('');
 }
 async function importLocal(files,isPack){
  if(files.length!==1)return toast('请一次选择一个 JSON 文件'); const file=files[0];
  try{
   if(!/\.json$/i.test(file.name)&&file.type!=='application/json')throw Error('请选择 JSON 文件');if(file.size>10000000)throw Error('文件超过 10 MB');
   const raw=await file.text(),pack=isPack?C.parsePack(raw):null;
   syncShared();
   const incoming=pack?{...C.blank(),packs:[pack]}:C.parseImport(raw);
   C.checkSources(incoming,banks);
   const summary=pack?'专项补强包 · '+subjectNames[pack.subject]+' · '+pack.topics.length+' 个专题 · '+C.packQuestions(pack).length+' 道题':
    '进度备份 · '+Object.keys(incoming.q).length+' 道题的记录 · '+Object.keys(incoming.notes).length+' 条笔记记录 · '+incoming.packs.length+' 个补强包';
   if(!confirm('导入预览\n'+file.name+'\n'+summary+'\n\n确认将这份文件合并到当前浏览器吗？'))return;
   syncShared();
   const duplicate=pack&&P.packs.some(x=>x.id===pack.id);
   const merged=C.merge(P,incoming);
   try{P=C.persistProgress(localStorage,LS,merged);}
   catch(e){if(e.name==='QuotaExceededError')throw Error('浏览器空间不足，未导入，请先备份进度');throw e;}
   storageOK=true;refreshQuestions();
   if(pack){
    if(subject!==pack.subject)switchSubject(pack.subject,'boost');else go('boost');
    toast(duplicate?'该批次已导入，已保留原有进度':'已导入 '+pack.title+'，已写入本地记录');
   }else{render();toast('已合并进度、笔记和补强记录。');}
  }catch(err){toast('导入失败：'+err.message);}

 }
 function home(){
  const stats=C.stats(primary,P);
  const today=P.days[C.dayKey(Date.now())]?.attempts||0;
  const due=Q.filter(q=>C.isWrong(P.q[q.id])&&P.q[q.id].dueAt<=Date.now()).length;
  const resume=session?'<div class="notice row between"><span>未完成：'+esc(session.title)+'</span>'+button('继续作答','resume','','small')+'</div>':'';
  const wrongCount=Q.filter(q=>C.isWrong(P.q[q.id])).length;
  const boostQs=Q.filter(q=>q.kind==='boost');
  const shortcuts=[
   ['专项补强',boostQs.length?batchStats(boostQs):'导入补强包 · 查看本地记录','nav','data-view="boost"'],
   ['章节练习','按章节分批学习与巩固','nav','data-view="chapters"'],
   ['错题复习',wrongCount?'还有 '+wrongCount+' 题待巩固':'目前没有错题','nav','data-view="review"'],
   ['整卷模拟','按年度练习 · 完整卷限时 150 分钟','nav','data-view="papers"']
  ];
  const covered=B.chapters.filter(ch=>primary.some(q=>q.chapter===ch.id));
  return `${resume}<section class="panel overview">
   <div class="overview-heading"><div class="bank-count"><b>${primary.length}</b><span>原题</span></div><div><h1>《${esc(B.title)}》冲刺练习</h1><p>章节原题 ${Q.filter(q=>q.kind==='chapter').length} 道 · 历年真题 ${Q.filter(q=>q.kind==='past').length} 小题</p></div></div>
   <div class="overview-stats">
    <div><b>${stats.done}<small>/${stats.total}</small></b><span>已做小题</span></div>
    <div><b>${stats.done?pct(stats.correct,stats.done)+'%':'—'}</b><span>最近正确率</span></div>
    <div><b>${today}</b><span>今天做题（三科合计）</span></div>
    <div><b class="due-count">${due}</b><span>今天该复习</span></div>
   </div>
  </section>
  <section class="practice-shortcuts" aria-label="快捷练习">${shortcuts.map(([title,desc,action,extra])=>
   `<button class="panel" data-action="${action}" ${extra}><strong>${title}</strong><span>${desc}</span></button>`).join('')}</section>
  <section class="panel"><div class="section-heading"><h2>${subject==='finance'?'按章节':'按主题'}</h2>${subject==='finance'?'<span class="chapter-legend">星级按讲义参考分值：1–5 分 ★ · 6–9 分 ★★ · 10 分及以上 ★★★</span>':''}${button('全部章节','nav','data-view="chapters"','small')}</div>
   ${covered.map(ch=>{
    const current=C.stats(primary.filter(q=>q.chapter===ch.id),P);
    return `<div class="chapter-progress"><div class="chapter-caption"><strong>${subject==='finance'&&ch.id?'第'+(chapterOrdinals[ch.id-1]||ch.id)+'章 ':''}${esc(ch.name)}</strong> ${chapterPriority(ch.id)}</div><div class="chapter-meter"><div class="progress-track"><i style="width:${pct(current.done,current.total)}%"></i></div><span class="small muted num">${current.done}/${current.total} 已做</span></div>${button('练这章','start-chapter','data-id="'+ch.id+'"','small')}</div>`;
   }).join('')}
  </section>
  <section class="panel"><div class="section-heading"><h2>按题型</h2></div><div class="type-shortcuts">
   ${Object.entries(types).map(([type,name])=>`<button class="btn" data-action="start-type" data-id="${type}"><strong>${name}</strong><span>${primary.filter(q=>q.type===type).length} 小题</span></button>`).join('')}
  </div></section>
  ${Q.some(q=>q.kind==='variant')?'<section class="panel row between"><div><h2>举一反三</h2><p class="note">预生成的 AI 变式题</p></div>'+button('练变式','start-variants')+'</section>':''}
  ${examHistory()}${backup()}`;
 }
 function chapterCasePanel(){
  const groups=new Map();
  for(const question of primary){
   if(question.kind!=='chapter'||!question.group||!question.material)continue;
   if(!groups.has(question.group))groups.set(question.group,[]);
   groups.get(question.group).push(question);
  }
  if(!groups.size)return '';
  const rows=[...groups.entries()].map(([id,questions])=>{
   const first=questions[0];
   const done=questions.filter(q=>P.q[q.id]).length;
   return `<div class="list-item"><div><strong>${esc(chapterName(first.chapter))} · 原书 ${esc(first.chapter+'.'+first.number)}</strong><p class="list-meta">已做 ${done} / ${questions.length} 小题</p></div>${button('练这一组','start-chapter-case',`data-id="${esc(id)}"`,'small')}</div>`;
  }).join('');
  return `<details class="panel"><summary>章节材料题 · ${groups.size} 组</summary>${rows}</details>`;
 }
 function chapters(){
  const rows=B.chapters.map(ch=>{const qs=primary.filter(q=>q.chapter===ch.id),s=C.stats(qs,P),n=qs.filter(q=>q.kind==='chapter').length;return `<tr><td><div class="chapter-name"><span class="index-dot">${String(ch.id).padStart(2,'0')}</span><div><strong>${esc(ch.name)}</strong> ${chapterPriority(ch.id)}<div class="small muted mobile-only">${n?'章节题 '+n+' · ':''}真题 ${qs.length-n}</div></div></div></td><td class="hide-mobile num">${n||'—'} / ${qs.length-n}</td><td><span class="small muted num">${s.done}/${s.total}</span><div class="progress-track"><i style="width:${pct(s.done,s.total)}%"></i></div></td><td class="chapter-action">${button('练习 →','start-chapter',`data-id="${ch.id}" ${qs.length?'':'disabled'}`,'small')}</td></tr>`;}).join('');
  return `${header(subject==='finance'?'章节练习':'主题练习','按已整理题目归类；有题不代表全部知识点已覆盖。跨主题或暂不能可靠归类的题放在待归类，仍可按年份练习。')}${chapterCasePanel()}<section class="panel"><table class="chapter-table"><thead><tr><th>章节</th><th class="hide-mobile">章节题 / 真题</th><th>已练 / 收录</th><th></th></tr></thead><tbody>${rows}</tbody></table></section>`;
 }
 function papers(){return `${header('真题与整卷模拟',B.title+' · 按年度独立练习，完整卷可限时150分钟。')}<div class="notice">试卷年份为来源标签，机构整理版可能含更新，不代表2026年现行政策；有疑问可记笔记并查看原页。缺题或配对未通过的试卷仅提供已核对题目练习。</div>${paperList.map(p=>`<section class="paper-card"><div class="paper-year">${p.year}<small>历年真题</small></div><div><div class="row between"><h2>${esc(B.title)} · ${p.year}</h2>${tag(p.complete?'完整80小题':'已核对部分题目',p.complete?'green':'amber')}</div><div class="paper-meta"><span>${p.count} 小题</span><span>${p.points} 分</span></div><div class="actions">${button('本年真题练习 →','start-paper',`data-id="${p.year}"`,'primary')}${p.complete?button('限时模拟考试','start-exam',`data-id="${p.year}"`):''}</div></div></section>`).join('')}${session?.mode==='exam'?`<section class="panel row between"><div><h3>有一场考试尚未交卷</h3><p class="note">关闭页面后仍按原定截止时间计时。</p></div>${button('继续考试','resume','','primary')}</section>`:''}${examHistory()}`;}
 function currentExams(){return P.exams.filter(e=>e.ids.every(id=>byId.has(id)));}
 function examLabel(rec){const q=byId.get(rec.ids[0]);return B.title+' · '+(q?.year||'')+' 年真题';}
 function examHistory(){const exams=currentExams();if(!exams.length)return '';return `<section class="panel"><div class="section-heading"><h2>最近模拟成绩</h2><span class="small">当前科目</span></div>${exams.slice(0,5).map(e=>`<div class="quick-item"><div><h3>${esc(examLabel(e))} · ${fmtDate(e.at)}</h3><p>用时 ${Math.floor(e.seconds/60)} 分 ${e.seconds%60} 秒</p></div><strong class="num">${e.score} / ${e.max}</strong>${button('看报告','report',`data-id="${esc(e.id)}"`,'small')}</div>`).join('')}</section>`;}
 function review(){
  const tabs=[['all','待巩固错题'],['due','到期复习'],['star','我的收藏'],['mastered','已掌握'],['notes','我的笔记']];
  let qs=Q.filter(q=>filter==='notes'?P.notes[q.id]?.text.trim():filter==='star'?P.stars[q.id]?.value:filter==='mastered'?P.q[q.id]?.wrong>0&&P.q[q.id]?.streak>=3:filter==='due'?C.isWrong(P.q[q.id])&&P.q[q.id].dueAt<=Date.now():C.isWrong(P.q[q.id]));
  if(search)qs=qs.filter(q=>(q.stem+q.options.join('')+(filter==='notes'?P.notes[q.id]?.text||'':'')).includes(search));
  return `${header('错题与收藏','答错后 12 小时进入复习；连续答对后间隔拉长，连对 3 次标记为掌握。')}<div class="filters">${tabs.map(([k,t])=>`<button class="chip ${filter===k?'active':''}" data-action="review-filter" data-filter="${k}">${t}</button>`).join('')}<input class="search" id="review-search" type="search" placeholder="搜索题干或选项" value="${esc(search)}" aria-label="搜索错题或收藏"></div>${qs.length?`<section class="panel"><div class="section-heading"><span class="small muted">共 ${qs.length} 题</span>${button('开始这一组 →','review-start',`data-ids="${qs.map(q=>q.id).join(',')}"`,'primary small')}</div>${qs.map(q=>listRow(q)).join('')}</section>`:blank(filter==='notes'?'还没有题目笔记':filter==='star'?'还没有收藏的题':'这里暂时没有题目',filter==='notes'?'做题时展开“记录疑问 / 做题感想”，笔记会随进度 JSON 一起导出。':filter==='due'?'错题将在答错 12 小时后进入到期复习，也可以切换到“待巩固错题”立即练习。':'练习时收藏想回看的题；答错的题会自动进入错题本。',button('去练习 →','nav','data-view="chapters"','primary'))}`;
 }
 function listRow(q){const r=P.q[q.id];return `<div class="list-item"><div>${tag(types[q.type])} ${P.notes[q.id]?.text.trim()?tag('有笔记','green'):''} ${tag(q.kind==='past'?q.year+' 年真题':q.kind==='boost'?'专项补强':q.kind==='variant'?'AI 变式题':'章节练习')}<div class="list-stem">${esc(q.stem)}</div><div class="list-meta">${esc(chapterName(q.chapter))}${r?` · 已练 ${r.attempts} 次 · 连对 ${r.streak} 次`:''}</div></div>${button('重练','one',`data-id="${q.id}"`,'small')}</div>`;}
 function knowledge(){const cards=(B.knowledge||[]).filter(k=>!search||(k.title+k.body+(k.formula||'')).includes(search));return `${header('知识点',B.title+' · 根据所提供讲义、宝典与解析整理，原页可核对；不代表全课程已完整覆盖。')}<input class="search" id="kp-search" type="search" placeholder="搜索知识点、公式" value="${esc(search)}" aria-label="搜索知识卡片"><div class="knowledge-grid">${cards.map(k=>{const related=(k.related||[]).filter(id=>byId.has(id));return `<article class="kp-card">${tag(k.source?'2026 宝典整理':'知识整理','green')}<h2>${esc(k.title)}</h2><p>${esc(k.body)}</p>${k.formula?`<div class="formula">${esc(k.formula)}</div>`:''}${k.source?'<p class="note">'+esc(k.source.label)+' · PDF 第 '+esc(k.source.page)+' 页</p>':''}<div class="actions">${k.source?.images?.length?button('查看知识原页','knowledge-source',`data-id="${esc(k.id)}"`,'small'):''}${related.length?button('练相关题 →','kp-start',`data-id="${esc(k.id)}"`,'small'):''}</div></article>`;}).join('')}</div>${!cards.length?blank('没有匹配的知识点','试试更短的关键词。'):''}`;}
 function begin(ids,title,mode='practice'){
  syncShared();
  ids=[...new Set(ids)].filter(id=>byId.has(id));if(!ids.length){toast('这一组暂时没有可用题目。');return;}
  const start=()=>{session={id:'run-'+Date.now()+'-'+Math.random().toString(36).slice(2,10),mode,ids,index:0,picks:{},submitted:{},title,start:Date.now(),deadline:Date.now()+150*60000};save();go('practice');};
  if(session?.mode==='exam')askConfirm('替换当前考试？','当前考试尚未交卷，替换后本场未提交作答将丢弃。也可以取消并继续原考试。',start,'替换并开始');else start();
 }
 function current(){return session?byId.get(session.ids[session.index]):null;}
 function practice(){
  if(!session)return blank('还没有开始练习','选一个章节，或者做一套完整真题。',button('选择练习 →','nav','data-view="chapters"','primary'));
  const q=current(),exam=session.mode==='exam',done=!!session.submitted[q.id]&&!exam,pick=session.picks[q.id]||'',g=done?C.grade(q,pick):null;
  const selected=a=>pick.includes(a),isMulti=['multi','comp'].includes(q.type),answered=session.ids.filter(id=>session.picks[id]).length;
  const body=`<article class="question"><div class="question-meta"><span class="question-no">NO. ${String(session.index+1).padStart(2,'0')}</span>${tag(types[q.type],'green')}${tag(q.points+' 分')}${q.kind==='boost'?tag('专项补强','green'):q.kind==='variant'?tag('AI 变式 · 预生成','amber'):tag(q.kind==='past'?q.year+' 年真题':'2026 章节练习')}</div>${!exam?reinforcementHTML(q):''}${q.material?`<details class="material" open><summary>阅读材料 · ${q.type==='calc'?'计算题':'综合分析题'}</summary><div class="material-body">${esc(q.material)}</div>${q.kind==='chapter'&&q.group?'<div class="source-links">'+button('查看原题页','source',`data-id="${esc(q.id)}" data-source="question"`,'small')+'</div>':''}</details>`:''}<div class="stem">${esc(q.stem)}</div><div class="options" role="group" aria-label="答案选项">${q.options.map((o,i)=>{const a=String.fromCharCode(65+i);return `<button class="option ${selected(a)?'selected':''} ${done&&q.answer.includes(a)?'correct':''} ${done&&selected(a)&&!q.answer.includes(a)?'incorrect':''}" data-action="pick" data-letter="${a}" aria-pressed="${selected(a)}" ${done?'disabled':''}><span class="option-letter">${a}</span><span>${esc(o)}</span></button>`;}).join('')}</div><div class="question-actions"><button class="star-btn ${P.stars[q.id]?.value?'on':''}" data-action="star" aria-pressed="${!!P.stars[q.id]?.value}">${P.stars[q.id]?.value?'★ 已收藏':'☆ 收藏本题'}</button><div class="actions">${!done&&!exam?button('不会，查看解析','giveup','','small'):''}${!done&&!exam?button('提交答案','submit',pick?'':'disabled','primary'):button(session.index===session.ids.length-1?(exam?'检查并交卷':'查看练习小结'):'下一题 →',session.index===session.ids.length-1?(exam?'submit-exam':'summary'):'next','','primary')}</div></div><p class="keyboard-hint">${isMulti?'可选择多个选项。':'请选择一个选项。'}快捷键：A–E 选项 · Enter 提交 / 下一题 · ← → 切题</p>${done?resultHTML(q,pick,g):''}${exam?'<p class="note">考试中暂不显示学习笔记，交卷后可在解析中记录疑问。</p>':noteHTML(q)}</article>`;
  return `<div class="practice-top"><div><div class="eyebrow">${exam?'限时模拟':'逐题练习'}</div><div class="practice-title">${esc(session.title)}</div></div><div class="actions"><span class="practice-count">${session.index+1} / ${session.ids.length}</span>${button('← 返回','nav',`data-view="${exam?'papers':q.kind==='boost'?'boost':'chapters'}"`,'small')}</div></div><div class="practice-layout ${exam?'exam-layout':'study-layout'}"><div>${body}<div class="row between" style="margin-top:14px">${button('← 上一题','prev',session.index===0?'disabled':'')}${button('下一题 →','next',session.index===session.ids.length-1?'disabled':'')}</div></div><aside class="sidebar"><details ${exam?'open':''}><summary>${exam?'考试答题卡':'练习答题卡'}</summary>${exam?'<div id="clock" class="clock" aria-label="剩余时间"></div><p class="note">按原定截止时间计时<br>到时自动交卷</p>':`<p class="note">已提交 ${Object.keys(session.submitted).length} / ${session.ids.length} 题</p>`}<div class="answer-grid">${session.ids.map((id,i)=>{const graded=session.submitted[id]&&!exam?C.grade(byId.get(id),session.picks[id]):null;return `<button class="answer-cell ${i===session.index?'current':''} ${graded?graded.status==='correct'?'answered':graded.status==='partial'?'partial':'wrong':session.picks[id]?'answered':''}" data-action="jump" data-index="${i}" aria-label="第 ${i+1} 题${i===session.index?'，当前题':''}" ${i===session.index?'aria-current="step"':''}>${i+1}</button>`;}).join('')}</div><div class="legend"><span><i></i>${exam?'已作答':'已答对'}</span>${!exam?'<span><i class="red"></i>待巩固</span>':''}</div>${exam?`<p class="note" style="margin-top:15px">已作答 ${answered} / ${session.ids.length} 题</p>${button('交卷并查看成绩','submit-exam','','primary')}`:button('查看练习小结','summary')}<p class="note" style="margin-top:16px">作答自动保存在当前浏览器。<br>可以关闭页面后继续。</p></details></aside></div>`;
 }
 function resultHTML(q,pick,g){return `<section class="result ${g.status==='correct'?'':g.status==='partial'?'partial':'wrong'}"><div class="result-header"><strong>${g.status==='correct'?'✓ 回答正确':g.status==='partial'?'少选，获得部分分数':g.status==='blank'?'未作答':'需要再巩固'}</strong><span class="num">${g.score} / ${g.max} 分</span></div><div class="result-body"><div class="answer-values"><span>正确答案<strong>${esc(q.answer)}</strong></span><span>你的答案<strong>${esc(pick||'—')}</strong></span></div><h3>答案解析</h3><div class="explanation">${esc(q.explanation)}</div>${reinforcementHTML(q,true)}<p class="note" style="margin-top:15px">${q.kind==='boost'?esc(q.source.label):q.kind==='variant'?'AI 预生成变式题，已复算；不是历年真题。':esc(q.source.label)+' · 原题第 '+q.source.page+' 页 · 解析第 '+q.answerPage+' 页'}${q.kind==='past'?'<br>本题保留所提供整理版口径（可能含机构更新），请结合备考年度讲义及原页复习。':''}</p><div class="source-links">${!['variant','boost'].includes(q.kind)?button('查看原题页','source',`data-id="${q.id}" data-source="question"`,'small')+button('查看原书解析页','source',`data-id="${q.id}" data-source="answer"`,'small'):''}${button('再练一道类似题 →','similar',`data-id="${q.id}"`,'small')}${button('复制题目去问 AI','copy-question',`data-id="${q.id}" data-pick="${esc(pick||'')}"`,'small')}</div></div></section>`;}
 function questionPrompt(question, pick) {
  const sections = [
   '我正在备考税务师《'+B.title+'》，请帮助我理解下面这道题。',
   '题型：' + types[question.type],
   '来源：' + question.source.label
  ];
  if (question.material) sections.push('【材料背景】\n' + question.material);
  sections.push(
   '【题目】\n' + question.stem,
   '【选项】\n' + question.options.map((option, index) => String.fromCharCode(65 + index) + '. ' + option).join('\n'),
   '【标准答案】' + question.answer,
   '【我的答案】' + (pick || '未作答'),
   '【现有解析】\n' + question.explanation,
   '请先说明本题考查的知识点，再用初学者能理解的方式逐步解释。涉及计算时请列出公式、代入值、单位和每一步结果，并解释其他选项为什么错误。请核对原解析，如发现矛盾或不确定之处，明确指出，不要为了符合标准答案而编造理由。历年题请说明适用年度，结合备考年度时注明需要核实的变化。',
   '【我想追问的地方】\n' + (P.notes[question.id]?.text || '（请在这里补充你的疑问）')
  );
  return sections.join('\n\n');
 }
 async function copyQuestion(question, pick) {
  const text = questionPrompt(question, pick);
  try {
   if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
   await navigator.clipboard.writeText(text);
   toast('已复制，粘贴到 Codex 或 ChatGPT 后补充你的疑问。');
   return;
  } catch (error) {
   // Keep the complete text selectable when a mobile browser blocks clipboard access.
   const dialog = $('#source-dialog');
   $('#source-title').textContent = '复制题目去问 AI';
   $('#source-pages').innerHTML = '<p class="note">浏览器未允许自动复制，请长按下方文字全选并复制。</p><textarea id="question-copy-text" readonly aria-label="待复制的题目与解析" style="width:100%;min-height:50vh"></textarea>';
   if (!dialog.open) dialog.showModal();
   const field = $('#question-copy-text');
   field.value = text;
   field.focus();
   field.select();
   field.setSelectionRange(0, text.length);
   try {
    if (document.execCommand('copy')) {
     dialog.close();
     toast('已复制，粘贴到 Codex 或 ChatGPT 后补充你的疑问。');
    }
   } catch (error) { /* The selected text remains available for manual copying. */ }
  }
 }
 function choose(letter){const q=current();if(!q||session.submitted[q.id]&&session.mode!=='exam')return;const old=session.picks[q.id]||'';session.picks[q.id]=['single','calc'].includes(q.type)?letter:C.normalize(old.includes(letter)?old.replace(letter,''):old+letter);save();render(true);}
 function commit(giveup=false){const q=current();if(!q||session.mode==='exam'||session.submitted[q.id])return;if(!giveup&&!session.picks[q.id])return;if(giveup)session.picks[q.id]='';C.record(P,q,session.picks[q.id]||'');session.submitted[q.id]=true;save();render(true);}
 function move(i){if(!session)return;session.index=Math.min(session.ids.length-1,Math.max(0,i));save();render();window.scrollTo({top:0,behavior:'instant'});}
 function summary(){if(!session)return blank('没有进行中的练习','从章节练习开始。');if(session.mode==='exam')return practice();const qs=session.ids.filter(id=>session.submitted[id]).map(id=>byId.get(id));const score=qs.reduce((s,q)=>s+C.grade(q,session.picks[q.id]).score,0),max=qs.reduce((s,q)=>s+q.points,0),right=qs.filter(q=>C.grade(q,session.picks[q.id]).status==='correct').length;return `${header('练习小结',session.title,'本次练习 / SUMMARY')}<section class="panel"><div class="report-summary"><div><div class="muted small">本次已提交题目得分</div><div class="score-big">${score}<small> / ${max}</small></div><p class="note">已提交 ${qs.length}/${session.ids.length} 题 · 完全答对 ${right} 题</p></div><div class="actions">${button('继续练习','resume','','primary')}${button('重练本次错题','session-wrong')}${current()?.kind==='boost'?button('返回专项补强','nav','data-view="boost"'):''}</div></div></section><section class="panel"><h2>本次作答</h2>${qs.length?qs.map(q=>listRow(q)).join(''):'<p class="note" style="margin-top:15px">尚未提交题目。返回练习，选择选项后点击“提交答案”。</p>'}</section>`;}
 let submitting=false;
 function finishExam(auto=false){if(!session||session.mode!=='exam'||submitting)return;const expectedId=session.id;const act=()=>{
  const commitExam=()=>{syncShared();if(!session||session.mode!=='exam'||session.id!==expectedId){const rec=P.exams.find(e=>e.id===expectedId);if(rec){activeReport=rec.id;go('report');}else{render();toast('考试已在其他标签页更新，请查看当前状态。');}return;}
   const result=C.submitExam(P,session,Q);activeReport=result.record.id;session=null;save();if($('#confirm-dialog').open)$('#confirm-dialog').close();go('report');if(auto)toast('考试时间已到，已自动交卷。');};
  submitting=true;const job=navigator.locks?navigator.locks.request('finance26-exam-submit',commitExam):Promise.resolve().then(commitExam);job.catch(()=>toast('交卷未完成，请导出备份并重试。')).finally(()=>{submitting=false;});
 };if(auto)act();else{const left=session.ids.filter(id=>!session.picks[id]).length;askConfirm('确认交卷？',left?`还有 ${left} 题未作答，交卷后将按未答计 0 分。`:'所有题目均已作答，交卷后即可查看成绩和解析。',act,'交卷');}}
 function report(){const rec=currentExams().find(e=>e.id===activeReport)||currentExams()[0];if(!rec)return blank('还没有考试报告','完成一次限时考试后，报告会保存在这里。',button('选择真题','nav','data-view="papers"','primary'));const qs=rec.ids.map(id=>byId.get(id)).filter(Boolean),pass=rec.score>=rec.max*.6;const rows=Object.entries(types).map(([type,name])=>{const arr=qs.filter(q=>q.type===type);return `<div class="report-type">${name}<strong>${arr.reduce((s,q)=>s+C.grade(q,rec.picks[q.id]).score,0)} <small>/ ${arr.reduce((s,q)=>s+q.points,0)}</small></strong></div>`;}).join('');return `${header('考试成绩',examLabel(rec)+' · '+fmtDate(rec.at),'模拟考试 / REPORT')}<section class="panel"><div class="report-summary"><div><p class="muted small">本次成绩</p><div class="score-big">${rec.score}<small> / ${rec.max}</small></div><p class="note">用时 ${Math.floor(rec.seconds/60)} 分 ${rec.seconds%60} 秒 · ${pass?'达到本卷 60% 参考线':'继续巩固，再来一次'}</p></div>${button('重练本卷错题','report-wrong',`data-id="${rec.id}"`,'primary')}</div><div class="report-types">${rows}</div></section><section class="panel"><div class="section-heading"><h2>逐题回看</h2><span class="small">点击题目查看本次作答与解析</span></div>${qs.map(q=>{const g=C.grade(q,rec.picks[q.id]);return `<div class="list-item"><div>${tag(types[q.type])} ${tag(g.score+' / '+g.max+' 分',g.status==='correct'?'green':'red')}<p class="list-stem">${q.number}. ${esc(q.stem)}</p></div>${button('解析','report-detail',`data-exam="${rec.id}" data-id="${q.id}"`,'small')}</div>`;}).join('')}</section>`;}
 function showSource(q,kind){const images=Catalog.sourceImages(q,kind);$('#source-title').textContent=kind==='answer'?'原书答案与解析':'原书题目与材料';$('#source-pages').innerHTML='<p class="note">原页用于核对公式、表格和材料，可能含相邻题目。PDF页码见下方图片文件名。</p>'+images.map(path=>'<p class="small">'+esc(path.split('/').pop())+'</p><img src="'+esc(path)+'" alt="'+(kind==='answer'?'答案解析':'题目')+'原页" loading="lazy">').join('');$('#source-dialog').showModal();}
 function showReportDetail(rec,q){const pick=rec.picks[q.id]||'',g=C.grade(q,pick);$('#source-title').textContent='本次考试 · 第 '+q.number+' 题';$('#source-pages').innerHTML=`<div class="stem">${esc(q.stem)}</div>${q.material?`<details class="material"><summary>查看材料</summary><div class="material-body">${esc(q.material)}</div></details>`:''}<div class="options">${q.options.map((o,i)=>`<div class="option ${q.answer.includes(String.fromCharCode(65+i))?'correct':''}"><span class="option-letter">${String.fromCharCode(65+i)}</span><span>${esc(o)}</span></div>`).join('')}</div>${resultHTML(q,pick,g)}${noteHTML(q)}`;$('#source-dialog').showModal();}
 function render(keepScroll=false){renderSubjectHeader();const y=window.scrollY;const noteOpen=[...document.querySelectorAll('.question-note[open]')].map(el=>el.dataset.noteId);const cardOpen=document.querySelector('.study-layout .sidebar details')?.open;view=location.hash.slice(1)||'home';if(!['home','boost','chapters','papers','review','knowledge','practice','summary','report'].includes(view))view='home';document.querySelectorAll('[data-nav]').forEach(a=>{const active=a.dataset.nav===view||(view==='practice'||view==='summary')&&a.dataset.nav===(current()?.kind==='boost'?'boost':'chapters')||view==='report'&&a.dataset.nav==='papers';if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});const n=Q.filter(q=>C.isWrong(P.q[q.id])).length;$('#wrong-badge').hidden=!n;$('#wrong-badge').textContent=n;main.innerHTML=({home,boost,chapters,papers,review,knowledge,practice,summary,report}[view])();if(cardOpen&&view==='practice'){const card=document.querySelector('.study-layout .sidebar details');if(card)card.open=true;}document.querySelectorAll('.question-note').forEach(el=>{if(noteOpen.includes(el.dataset.noteId))el.open=true;});status();updateClock();if(keepScroll)window.scrollTo(0,y);}
 function updateClock(){if(!session||session.mode!=='exam')return;const left=Math.max(0,Math.ceil((session.deadline-Date.now())/1000)),el=$('#clock');if(el){el.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');el.classList.toggle('low',left<600);}if(!left)finishExam(true);}
 document.addEventListener('click',e=>{const t=e.target.closest('[data-action]');if(!t)return;const a=t.dataset.action,id=t.dataset.id;
  if(['pick','submit','giveup','next','prev','jump','star','summary','session-wrong','submit-exam'].includes(a)&&syncShared()){render(true);toast('已同步其他标签页的作答，请继续。');return;}
  switch(a){
   case 'subject':switchSubject(id,view==='boost'?'boost':'home');break;
   case 'nav':go(t.dataset.view);break;
   case 'theme':{const theme=document.documentElement.dataset.theme;const dark=theme?theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'light':'dark';try{localStorage.setItem('finance26:theme',dark?'light':'dark');}catch(e){}break;}
   case 'start-chapter':{const n=+id,qs=primary.filter(q=>q.chapter===n).sort((a,b)=>(a.kind==='chapter'?0:1)-(b.kind==='chapter'?0:1)||a.number-b.number);begin(qs.map(q=>q.id),subject==='finance'&&n?`第 ${n} 章 · ${chapterName(n)}`:chapterName(n));break;}
   case 'start-chapter-case':{
    const questions=primary.filter(q=>q.kind==='chapter'&&q.group===id);
    if(questions.length)begin(questions.map(q=>q.id),chapterName(questions[0].chapter)+' · 原书 '+questions[0].chapter+'.'+questions[0].number);
    break;
   }
   case 'start-type':begin(primary.filter(q=>q.type===id).map(q=>q.id),types[id]+' · 专项练习');break;
   case 'start-paper':{const p=paperList.find(p=>p.year===+(id||paperList[0]?.year));if(p)begin(p.questions.map(q=>q.id),p.year+' 年真题 · '+B.title);break;}
   case 'start-exam':{const p=paperList.find(p=>p.year===+(id||paperList[0]?.year));if(!p?.complete){toast('本卷尚不完整，暂不提供限时考试。');break;}askConfirm('开始 150 分钟模拟考试',B.title+' · '+p.year+' 年，本卷80小题、140分。开始后持续计时，交卷前不显示答案。',()=>begin(p.questions.map(q=>q.id),p.year+' 年真题 · '+B.title+' · 限时模拟','exam'),'开始考试');break;}
   case 'start-wrong':begin(Q.filter(q=>C.isWrong(P.q[q.id])).map(q=>q.id),'错题巩固');break;
   case 'start-variants':begin(Q.filter(q=>q.kind==='variant').map(q=>q.id),'AI 变式题 · 举一反三');break;
   case 'one':begin([id],'专项重练');break;
   case 'related-original':if($('#source-dialog').open)$('#source-dialog').close();begin([id],'补强关联 · 原题回看');break;
   case 'review-start':begin(t.dataset.ids.split(','),'错题与收藏 · 专项练习');break;
   case 'kp-start':{const k=B.knowledge.find(k=>k.id===id);begin(Q.filter(q=>k.related.includes(q.id)).map(q=>q.id),k.title+' · 专项练习');break;}
   case 'similar':{const q=byId.get(id),matches=Q.filter(x=>x.id!==id&&(x.related?.includes(id)||q.related?.includes(x.id)));const pool=matches.length?matches:Q.filter(x=>x.id!==id&&x.chapter===q.chapter&&x.type===q.type);if(!pool.length){toast('本题暂未收录类似题，后续补充。');break;}if($('#source-dialog').open)$('#source-dialog').close();begin([pool[Math.floor(Math.random()*pool.length)].id],matches.length?'相同考点 · 变式练习':'同章节同题型 · 补充练习');break;}
   case 'review-filter':filter=t.dataset.filter;render();break;
   case 'resume':go('practice');break;
   case 'pick':choose(t.dataset.letter);break;
   case 'submit':commit();break;
   case 'giveup':commit(true);break;
   case 'next':move(session.index+1);break;
   case 'prev':move(session.index-1);break;
   case 'jump':move(+t.dataset.index);break;
   case 'star':{const q=current();P.stars[q.id]={value:!P.stars[q.id]?.value,at:Date.now()};save();render(true);break;}
   case 'summary':go('summary');break;
   case 'session-wrong':{const ids=session.ids.filter(id=>session.submitted[id]&&C.grade(byId.get(id),session.picks[id]).status!=='correct');begin(ids,'本次错题重练');break;}
   case 'submit-exam':finishExam();break;
   case 'report':activeReport=id;go('report');break;
   case 'report-wrong':{const rec=P.exams.find(x=>x.id===id);begin(rec.ids.filter(id=>byId.has(id)&&C.grade(byId.get(id),rec.picks[id]).status!=='correct'),'模拟考试错题重练');break;}
   case 'report-detail':showReportDetail(P.exams.find(x=>x.id===t.dataset.exam),byId.get(id));break;
   case 'copy-question':copyQuestion(byId.get(id),t.dataset.pick||'');break;
   case 'source':showSource(byId.get(id),t.dataset.source);break;
   case 'knowledge-source':{const k=B.knowledge.find(k=>k.id===id);if(k)showSource(k,'question');break;}
   case 'close-source':$('#source-dialog').close();break;
   case 'cancel-confirm':$('#confirm-dialog').close();confirmAction=null;break;
   case 'export':{const blob=new Blob([C.exportProgress(P)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='税务师三科-进度-'+C.dayKey(Date.now())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);toast('已导出三科进度、笔记、考试报告和补强包。');break;}
   case 'import-pack':$('#pack-file').click();break;
   case 'boost-start':{
    if($('#source-dialog').open)$('#source-dialog').close();
    const ids=t.dataset.ids.split(',');
    begin(ids,'专项补强 · '+byId.get(ids[0]).reinforcement.topic);break;
   }
   case 'import':$('#import-file').click();break;
  }
 });
 $('#confirm-ok').addEventListener('click',()=>{const fn=confirmAction;confirmAction=null;$('#confirm-dialog').close();fn?.();});
 document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();
  const zone=e.target.closest('[data-drop]');
  e.dataTransfer.dropEffect=zone?'copy':'none';
  if(zone)zone.classList.add('dragging');
 });
 document.addEventListener('dragleave',e=>e.target.closest('[data-drop]')?.classList.remove('dragging'));
 document.addEventListener('drop',e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();
  const zone=e.target.closest('[data-drop]');
  if(!zone)return;
  zone.classList.remove('dragging');
  importLocal(e.dataTransfer.files,zone.dataset.drop==='pack');
 });
 function pickFile(input,pack){
  const files=Array.from(input.files);
  input.value='';
  if(files.length)importLocal(files,pack);
 }
 $('#import-file').addEventListener('change',e=>pickFile(e.target,false));
 $('#pack-file').addEventListener('change',e=>pickFile(e.target,true));

 let searchTimer;document.addEventListener('input',e=>{if(!['review-search','kp-search'].includes(e.target.id))return;search=e.target.value;const id=e.target.id,pos=e.target.selectionStart;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{render();const el=document.getElementById(id);el?.focus();try{el?.setSelectionRange(pos,pos);}catch(e){}},200);});
 document.addEventListener('input',e=>{if(e.target.matches('textarea[data-note]')&&!e.isComposing)saveNote(e.target);});
 document.addEventListener('compositionend',e=>{if(e.target.matches('textarea[data-note]'))saveNote(e.target);});
 document.addEventListener('keydown',e=>{if(view!=='practice'||!session||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(syncShared()){render(true);return;}const q=current(),k=e.key.toUpperCase();if(/^[A-E]$/.test(k)&&k.charCodeAt(0)-65<q.options.length){e.preventDefault();choose(k);}else if(e.key==='Enter'){e.preventDefault();if(session.mode!=='exam'&&!session.submitted[q.id])commit();else if(session.index<session.ids.length-1)move(session.index+1);}else if(e.key==='ArrowRight'){e.preventDefault();move(session.index+1);}else if(e.key==='ArrowLeft'){e.preventDefault();move(session.index-1);}});
 window.addEventListener('hashchange',()=>{search='';render();});
 window.addEventListener('storage',e=>{if(e.key===LS||e.key===SS){syncShared();const field=document.activeElement;if(field?.matches('textarea[data-note]')){const text=P.notes[field.dataset.note]?.text||'';if(field.value!==text){field.value=text;field.closest('.question-note').querySelector('.note-badge').textContent=text.trim()?'已有笔记':'';field.closest('.question-note').querySelector('[data-note-status]').textContent='已同步另一标签页的最新笔记。';}}else render(true);}});
 setInterval(updateClock,1000);render();
})();
