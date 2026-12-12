(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ExamCatalog=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function build(finance,extra,law,tax2){
  const banks={};
  if(finance){const questions=[...finance.questions,...(extra?.questions||[])];if(new Set(questions.map(q=>q.id)).size!==questions.length)throw Error('题目ID重复');
   const chapters=[...finance.chapters];if(questions.some(q=>q.chapter===0)&&!chapters.some(c=>c.id===0))chapters.push({id:0,name:'待归类真题'});
   banks.finance={...finance,chapters,questions,knowledge:[...(finance.knowledge||[]),...(extra?.knowledge||[])],notes:[...(finance.notes||[]),...(extra?.notes||[])]};}
  if(law)banks.law=law;if(tax2)banks.tax2=tax2;return banks;
 }
 function select(banks,search=''){
  const requested=new URLSearchParams(search).get('subject')||'finance';
  const id=['finance','law','tax2'].includes(requested)?requested:'finance';return {id,bank:banks[id]};
 }
 function papers(bank){
  const groups=new Map();for(const q of bank.questions.filter(q=>q.kind==='past')){if(!groups.has(q.year))groups.set(q.year,[]);groups.get(q.year).push(q);}
  return [...groups].map(([year,qs])=>{const sorted=[...qs].sort((a,b)=>a.number-b.number),points=qs.reduce((n,q)=>n+q.points,0);
   const complete=sorted.length===80&&points===140&&sorted.every((q,i)=>q.number===i+1)&&qs.filter(q=>q.type==='single').length===40&&qs.filter(q=>q.type==='multi').length===20;
   return {year,questions:sorted,count:qs.length,points,complete};}).sort((a,b)=>b.year-a.year);
 }
 function sourceImages(q,kind){
  const explicit=kind==='answer'?q.answerImages:q.source?.images;
  if(explicit){if(!Array.isArray(explicit)||explicit.some(path=>!/^assets\/source\/[a-zA-Z0-9_-]+\.jpg$/.test(path)))throw Error('原页路径无效');return explicit;}
  if(q.kind==='variant')return [];
  const prefix=q.kind==='chapter'?'chapter':'past',start=kind==='answer'?q.answerPage:(q.materialPage||q.source.page),end=kind==='answer'?Math.min(q.answerEndPage||start,start+1):q.source.page;
  if(!Number.isInteger(start)||!Number.isInteger(end)||end<start)return [];
  return Array.from({length:end-start+1},(_,i)=>`assets/source/${prefix}-${kind==='answer'?'a':'q'}-${String(start+i).padStart(3,'0')}.jpg`);
 }
 return {build,select,papers,sourceImages};
});
