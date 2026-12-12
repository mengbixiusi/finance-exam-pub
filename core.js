(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FinanceCore=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const DAY=86400000;
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const safeKey=k=>/^[a-zA-Z0-9:_-]{1,100}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k);
 const normalize=s=>[...new Set(String(s||'').toUpperCase().replace(/[^A-E]/g,''))].sort().join('');
 function blank(){return {q:{},stars:{},days:{},exams:[],notes:{},packs:[]};}
 function setNote(p,id,text,at=Date.now()){
  if(!safeKey(id)||typeof text!=='string'||text.length>10000||!number(at))throw Error('笔记格式不正确（最多10000字）');
  if(p.notes?.[id]&&at<=p.notes[id].at)throw Error('笔记更新时间必须较新');
  if(!p.notes)p.notes={};p.notes[id]={text,at};
 }
 function grade(q,pick){
  const p=normalize(pick),answer=normalize(q.answer),max=q.points;
  let score=0;
  if(p===answer)score=max;
  else if(p&&!['single','calc'].includes(q.type)&&[...p].every(a=>answer.includes(a)))score=0.5*p.length;
  return {score,max,status:score===max?'correct':score>0?'partial':p?'wrong':'blank'};
 }
 function dayKey(t){const d=new Date(t);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
 function record(p,q,pick,at=Date.now()){
  const g=grade(q,pick),old=p.q[q.id]||{attempts:0,correct:0,wrong:0,streak:0};
  const right=g.status==='correct',streak=right?old.streak+1:0;
  p.q[q.id]={attempts:old.attempts+1,correct:old.correct+(right?1:0),wrong:old.wrong+(right?0:1),streak,lastAt:at,lastScore:g.score,lastPick:normalize(pick),dueAt:at+(right?[2,4,7][Math.min(streak-1,2)]*DAY:DAY/2)};
  const day=dayKey(at),d=normalizeDay(p.days[day]||{attempts:0,correct:0,at:0});
  const events={...d.events,[`a-${at}-${Math.random().toString(36).slice(2,12)}`]:right};
  p.days[day]={attempts:d.attempts+1,correct:d.correct+(right?1:0),at,baseAttempts:d.baseAttempts,baseCorrect:d.baseCorrect,events};
  return g;
 }
 const isWrong=r=>!!r&&r.wrong>0&&r.streak<3;
 function normalizeDay(d){return d.events?d:{...d,baseAttempts:d.attempts,baseCorrect:d.correct,events:{}};}
 function stats(qs,p){return {total:qs.length,done:qs.filter(q=>p.q[q.id]).length,correct:qs.filter(q=>p.q[q.id]?.lastScore===q.points).length,wrong:qs.filter(q=>isWrong(p.q[q.id])).length,starred:qs.filter(q=>p.stars[q.id]?.value).length,attempts:qs.reduce((s,q)=>s+(p.q[q.id]?.attempts||0),0)};}
 function validatePack(pack){
  const check=(v,msg='补强包结构不正确')=>{if(!v)throw Error(msg);};
  const text=(x,n=10000)=>{check(typeof x==='string'&&x.trim()&&x.length<=n,'补强内容为空或过长');return x;};
  const list=(x,n,min=1)=>{check(Array.isArray(x)&&x.length>=min&&x.length<=n);return x;};
  check(obj(pack)&&typeof pack.id==='string'&&/^[a-z0-9][a-z0-9_-]{0,39}$/.test(pack.id)&&safeKey(pack.id));
  check(['finance','tax2','law'].includes(pack.subject)&&Number.isSafeInteger(pack.importedAt)&&pack.importedAt>0&&pack.importedAt<=8640000000000000);
  const ids=new Set();
  const topics=list(pack.topics,40).map(t=>{
   check(obj(t));
   const sourceIds=list(t.sourceIds,30).map(id=>{check(safeKey(text(id,100)));return id;});
   const questions=list(t.questions,50).map(q=>{
    check(obj(q)&&['single','multi'].includes(q.type));
    const id=text(q.id,32);
    check(/^[a-z0-9_-]+$/.test(id)&&!ids.has(id),'补强题编号重复或无效');ids.add(id);
    const options=list(q.options,5,4).map(o=>text(o,2000)),answer=text(q.answer,5);
    check(new Set(options.map(o=>o.trim())).size===options.length&&answer===normalize(answer)&&
     [...answer].every(a=>a.charCodeAt(0)-65<options.length)&&(q.type==='single'?answer.length===1:answer.length>=2),'请核对补强题选项和答案');
    return {id,type:q.type,stem:text(q.stem),options,answer,explanation:text(q.explanation)};
   });
   const comparison=list(t.comparison??[],20,0).map(row=>{
    check(Array.isArray(row)&&row.length===3,'对比表每行需要三列');
    return row.map(cell=>text(cell,1000));
   });
   check(comparison.length!==1,'对比表需要表头和内容');
   return {topic:text(t.topic,100),comparison,sourceIds,reply:text(t.reply),steps:list(t.steps??[],30,0).map(x=>text(x)),
    example:t.example===undefined||t.example===''?'':text(t.example),takeaway:text(t.takeaway),questions};
  });
  return {id:pack.id,subject:pack.subject,title:text(pack.title,100),topics,importedAt:pack.importedAt};
 }
 function parsePack(raw,at=Date.now()){
  const data=decode(raw);
  if(!obj(data)||data.app!=='finance26-pack'||data.version!==1)throw Error('请选择专项补强包，进度文件请用“导入进度”');
  return validatePack({...data,importedAt:at});
 }
 function mergePacks(items){
  const batches=new Map();
  for(const item of items){
   const current=batches.get(item.id);
   if(current&&JSON.stringify({...current,importedAt:0})!==JSON.stringify({...item,importedAt:0}))throw Error('批次编号相同但内容不同，请使用新编号');
   if(!current||item.importedAt<current.importedAt)batches.set(item.id,item);
  }
  return [...batches.values()].sort((a,b)=>b.importedAt-a.importedAt);
 }
 function packQuestions(pack){
  return pack.topics.flatMap(({questions,...reinforcement})=>questions.map(q=>({...q,
   id:'rb:'+pack.id+':'+q.id,kind:'boost',points:q.type==='single'?1.5:2,reinforcement,
   source:{label:'专项补强 · '+pack.title}})));
 }
 function checkSources(p,banks){
  for(const pack of p.packs){
   const ids=new Set(banks[pack.subject]?.questions.map(q=>q.id));
   if(pack.topics.some(t=>t.sourceIds.some(id=>!ids.has(id))))throw Error('找不到关联原题，请核对科目和题库版本');
  }
 }
 function validateProgress(p){
  if(!obj(p)||!obj(p.q)||!obj(p.stars)||!obj(p.days)||!Array.isArray(p.exams))throw Error('进度文件结构不完整');
  if(Object.keys(p.q).length>50000||Object.keys(p.stars).length>50000||p.exams.length>500)throw Error('进度文件过大');
  const out=blank();
  if(p.packs!==undefined){
   if(!Array.isArray(p.packs))throw Error('补强记录格式不正确');
   out.packs=mergePacks(p.packs.map(validatePack));
  }
  const notes=p.notes===undefined?{}:p.notes;
  if(!obj(notes)||Object.keys(notes).length>50000)throw Error('笔记记录格式不正确');
  for(const [key,r] of Object.entries(notes)){
   if(!safeKey(key)||!obj(r)||typeof r.text!=='string'||r.text.length>10000||!number(r.at))throw Error('笔记记录格式不正确');
   out.notes[key]={text:r.text,at:r.at};
  }
  for(const [key,r] of Object.entries(p.q)){
   if(!safeKey(key)||!obj(r)||!['attempts','correct','wrong','streak','lastAt','lastScore','dueAt'].every(k=>number(r[k]))||r.correct+r.wrong!==r.attempts||r.streak>r.correct||!Number.isInteger(r.attempts)||r.lastScore>2||typeof r.lastPick!=='string'||r.lastPick!==normalize(r.lastPick))throw Error('答题记录格式不正确');
   out.q[key]={attempts:r.attempts,correct:r.correct,wrong:r.wrong,streak:r.streak,lastAt:r.lastAt,lastScore:r.lastScore,lastPick:r.lastPick,dueAt:r.dueAt};
  }
  for(const [key,r] of Object.entries(p.stars)){
   if(!safeKey(key)||!obj(r)||typeof r.value!=='boolean'||!number(r.at))throw Error('收藏记录格式不正确');
   out.stars[key]={value:r.value,at:r.at};
  }
  for(const [key,r] of Object.entries(p.days)){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||!obj(r)||!number(r.attempts)||!number(r.correct)||!number(r.at)||r.correct>r.attempts)throw Error('学习统计格式不正确');
   const day=normalizeDay(r),events={};
   if(!obj(day.events)||!number(day.baseAttempts)||!number(day.baseCorrect)||day.baseCorrect>day.baseAttempts)throw Error('每日记录格式不正确');
   for(const [id,right] of Object.entries(day.events)){if(!safeKey(id)||typeof right!=='boolean')throw Error('每日作答标记不正确');events[id]=right;}
   if(day.baseAttempts+Object.keys(events).length!==day.attempts||day.baseCorrect+Object.values(events).filter(Boolean).length!==day.correct)throw Error('每日统计不一致');
   out.days[key]={attempts:r.attempts,correct:r.correct,at:r.at,baseAttempts:day.baseAttempts,baseCorrect:day.baseCorrect,events};
  }
  for(const r of p.exams){
   if(!obj(r)||!safeKey(r.id)||!number(r.at)||!number(r.score)||!number(r.max)||r.score>r.max||!number(r.seconds)||!Array.isArray(r.ids)||r.ids.length>500||r.ids.some(id=>!safeKey(id))||!obj(r.picks))throw Error('考试记录格式不正确');
   const picks={};for(const [id,pick] of Object.entries(r.picks)){if(!safeKey(id)||typeof pick!=='string'||pick!==normalize(pick))throw Error('考试作答格式不正确');picks[id]=pick;}
   out.exams.push({id:r.id,at:r.at,score:r.score,max:r.max,seconds:r.seconds,ids:[...r.ids],picks});
  }
  return out;
 }
 function exportProgress(p){return JSON.stringify({app:'finance26',version:1,exportedAt:new Date().toISOString(),progress:p},null,2);}
 function decode(text){
  if(typeof text!=='string'||text.length>10000000)throw Error('文件过大或无法读取');
  let d;try{d=JSON.parse(text,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('非法字段');return v;});}catch(e){throw Error('不是有效的进度 JSON 文件');}
  return d;
 }
 function parseImport(text){
  const d=decode(text);
  if(!obj(d)||d.app!=='finance26'||d.version!==1)throw Error('请选择本网站导出的进度文件');
  return validateProgress(d.progress);
 }
 function merge(local,incoming){
  const a=validateProgress(local),b=validateProgress(incoming);
  a.packs=mergePacks([...a.packs,...b.packs]);
  for(const [key,r] of Object.entries(b.notes))if(!a.notes[key]||r.at>a.notes[key].at)a.notes[key]=r;
  for(const [key,r] of Object.entries(b.q))if(!a.q[key]||r.lastAt>a.q[key].lastAt)a.q[key]=r;
  for(const [key,r] of Object.entries(b.stars))if(!a.stars[key]||r.at>a.stars[key].at)a.stars[key]=r;
  for(const [key,r] of Object.entries(b.days)){
   if(!a.days[key]){a.days[key]=r;continue;}
   const d=a.days[key],events={...d.events,...r.events},baseAttempts=Math.max(d.baseAttempts,r.baseAttempts),baseCorrect=Math.max(d.baseCorrect,r.baseCorrect);
   a.days[key]={attempts:baseAttempts+Object.keys(events).length,correct:baseCorrect+Object.values(events).filter(Boolean).length,at:Math.max(d.at,r.at),baseAttempts,baseCorrect,events};
  }
  const ex=new Map(a.exams.map(e=>[e.id,e]));b.exams.forEach(e=>{if(!ex.has(e.id)||e.at>ex.get(e.id).at)ex.set(e.id,e);});a.exams=[...ex.values()].sort((x,y)=>y.at-x.at).slice(0,100);
  return a;
 }
 function submitExam(p,s,questions,at=Date.now()){
  if(!safeKey(s.id))throw Error('考试实例无效');
  const existing=p.exams.find(e=>e.id===s.id);if(existing)return {record:existing,already:true};
  const map=new Map(questions.map(q=>[q.id,q]));if(!s.ids.length||s.ids.some(id=>!map.has(id)))throw Error('考试题目缺失');
  let score=0,max=0;for(const id of s.ids){const q=map.get(id),g=record(p,q,s.picks[id]||'',at);score+=g.score;max+=q.points;}
  const rec={id:s.id,at,score,max,seconds:Math.min(9000,Math.max(0,Math.floor((at-s.start)/1000))),ids:[...s.ids],picks:{...s.picks}};
  p.exams.unshift(rec);p.exams=p.exams.slice(0,100);return {record:rec,already:false};
 }
 function persistProgress(storage,key,p){
  let previous;
  const stored=storage.getItem(key);
  if(stored)try{previous=parseImport(stored);}catch(e){/* Allow recovery from a damaged backup. */}
  const result=previous?merge(p,previous):validateProgress(p);
  const raw=exportProgress(result);
  if(raw.length>3000000&&new TextEncoder().encode(raw).length>10000000)throw Error('合并后超过 10 MB，请先备份');
  storage.setItem(key,raw);return result;
 }
 return {parsePack,packQuestions,checkSources,blank,setNote,grade,record,isWrong,stats,normalize,dayKey,exportProgress,parseImport,merge,validateProgress,submitExam,persistProgress};
});
