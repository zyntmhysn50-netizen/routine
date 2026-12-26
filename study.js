'use strict';
(()=>{
const KEY='study_v1',$=s=>document.querySelector(s);
const iso=d=>d.toLocaleDateString('sv-SE');
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const blank=()=>({sessions:[],plan:[],timer:{mode:'pomo',phase:'focus',start:0,acc:0,subject:''},focus:25,rest:5,remind:'',sent:{}});
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
let S=Object.assign(blank(),read(KEY));
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){alert('تعذّر الحفظ في المتصفح.')}};
const icons=()=>window.lucide&&lucide.createIcons();

/* المؤقت: يعتمد على الوقت الفعلي فلا يتأثر بتباطؤ المتصفح في الخلفية */
const T=()=>S.timer;
const elapsed=()=>T().acc+(T().start?Date.now()-T().start:0);
const target=()=>(T().phase==='focus'?S.focus:S.rest)*60000;
const fmt=ms=>{const s=Math.max(0,Math.round(ms/1000)),h=Math.floor(s/3600);
  return (h?h+':':'')+[Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')};
function record(ms){
  const min=Math.round(ms/60000);
  if(min>0)S.sessions.push({date:iso(new Date()),subject:T().subject||'عام',min});
}
const reset=()=>Object.assign(T(),{start:0,acc:0});
function tick(){
  const t=T();
  if(t.mode==='pomo'&&t.start&&elapsed()>=target()){
    const focus=t.phase==='focus';
    if(focus)record(target());
    reset();t.phase=focus?'rest':'focus';save();render();
    notify(focus?'انتهت جلسة التركيز':'انتهت الاستراحة',focus?'خذ استراحة قصيرة.':'ابدأ جلسة جديدة.');
  }
  $('#clock').textContent=fmt(t.mode==='pomo'?target()-elapsed():elapsed());
}

/* المخططات: SVG خفيف */
const hrs=m=>(m/60).toFixed(1)+' س';
function charts(){
  const week=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);
    return {d:d.getDay(),m:S.sessions.filter(s=>s.date===iso(d)).reduce((a,s)=>a+s.min,0)}});
  const max=Math.max(60,...week.map(x=>x.m));
  const cols=week.map((x,i)=>{const h=x.m/max*100,cx=i*50+25;
    return `<rect x="${cx-14}" y="${115-h}" width="28" height="${h}" rx="4" fill="var(--accent)"/>
    <text x="${cx}" y="${108-h}">${x.m?(x.m/60).toFixed(1):''}</text><text x="${cx}" y="134">${DAYS[x.d].replace('ال','')}</text>`}).join('');
  const by={};S.sessions.forEach(s=>by[s.subject]=(by[s.subject]||0)+s.min);
  const top=Math.max(1,...Object.values(by));
  const bars=Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([n,m])=>
    `<div class="bar"><span>${esc(n)}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none"><rect x="${100-m/top*100}" width="${m/top*100}" height="8" fill="var(--accent)"/></svg><b>${hrs(m)}</b></div>`).join('');
  return `<h2>ساعات آخر 7 أيام</h2><svg class="week" viewBox="0 0 350 140" role="img" aria-label="ساعات الدراسة اليومية" style="direction:ltr">${cols}</svg>
    <h2>مجموع كل مادة</h2>${bars||'<p class="empty">ابدأ مؤقتاً لتظهر ساعاتك.</p>'}`;
}

function render(){
  const t=T();
  document.querySelectorAll('[data-mode-btn]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.modeBtn===t.mode));
  $('#phase').textContent=t.mode==='pomo'?(t.phase==='focus'?'تركيز':'استراحة'):'مؤقت حر';
  $('#toggle').textContent=t.start?'إيقاف مؤقت':'ابدأ';
  $('#subject').value=t.subject;
  $('#subjects').innerHTML=[...new Set([...S.sessions,...S.plan].map(x=>x.subject))].map(n=>`<option value="${esc(n)}">`).join('');
  $('#focusMin').value=S.focus;$('#restMin').value=S.rest;$('#remindTime').value=S.remind;
  const plan=[...S.plan].sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time));
  $('#planList').innerHTML=plan.length?`<ul>${plan.map(p=>`<li class="row"><div class="grow">${esc(p.subject)}<small><span>${DAYS[p.day]}</span><span>${esc(p.time)}</span><span>${p.kind==='lecture'?'محاضرة':'مذاكرة'}</span></small></div><button type="button" class="ib" data-del="${esc(p.id)}" aria-label="حذف"><i data-lucide="trash-2"></i></button></li>`).join('')}</ul>`:'<p class="empty">أضف محاضرة أو موعد مذاكرة.</p>';
  $('#charts').innerHTML=charts();
  $('#notifyState').textContent=!('Notification' in window)?'المتصفح لا يدعم الإشعارات.':{granted:'الإشعارات مفعّلة.',denied:'الإشعارات محظورة، فعّلها من إعدادات المتصفح.',default:'الإشعارات غير مفعّلة بعد.'}[Notification.permission];
  icons();tick();
}

/* الإشعارات */
async function notify(title,body){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  try{
    const reg=await navigator.serviceWorker?.getRegistration();
    const o={body,dir:'rtl',lang:'ar',tag:title+body};
    reg?await reg.showNotification(title,o):new Notification(title,o);
  }catch(e){}
}
function remind(){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  const now=new Date(),d=iso(now),m=now.getHours()*60+now.getMinutes();
  const due=time=>{const [h,n]=time.split(':').map(Number),x=m-h*60-n;return x>=0&&x<15};
  if(S.sent.date!==d)S.sent={date:d};
  const once=(id,title,body)=>{if(S.sent[id])return;S.sent[id]=1;save();notify(title,body)};
  S.plan.filter(p=>+p.day===now.getDay()&&due(p.time)).forEach(p=>once(p.id,p.kind==='lecture'?'موعد محاضرة':'موعد مذاكرة',p.subject));
  if(S.remind&&due(S.remind)){
    const n=(read('routine_v2')?.tasks||[]).filter(t=>!t.doneAt&&t.date<=d).length;
    if(n)once('tasks','تذكير المهام',`عدد المهام غير المنجزة: ${n}`);
  }
}

/* النسخ الاحتياطي */
const KEYS=['routine_v2','study_v1','routine_theme','routine_v1'];
function exportData(){
  const data={};KEYS.forEach(k=>{const v=localStorage.getItem(k);if(v)data[k]=v});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'routine',data})],{type:'application/json'}));
  a.download=`routine-backup-${iso(new Date())}.json`;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function valid(data){
  const r=JSON.parse(data.routine_v2),s=data.study_v1?JSON.parse(data.study_v1):blank();
  const day=x=>/^\d{4}-\d\d-\d\d$/.test(x);
  return r.tasks.every(t=>['high','med','low'].includes(t.pri)&&day(t.date)&&(!t.doneAt||day(t.doneAt)))
    &&r.steps.every(x=>['morning','evening','sleep'].includes(x.period)&&typeof x.time==='string')
    &&s.sessions.every(x=>Number.isFinite(x.min))&&s.plan.every(p=>DAYS[p.day]&&typeof p.time==='string');
}
$('#importFile').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const {app,data}=JSON.parse(await file.text());
    if(app!=='routine'||!valid(data))throw 0;
    if(confirm('سيحل محتوى النسخة محل بياناتك الحالية. متابعة؟')){
      KEYS.forEach(k=>typeof data[k]==='string'?localStorage.setItem(k,data[k]):localStorage.removeItem(k));
      location.reload();
    }
  }catch(err){alert('تعذّر الاستيراد: الملف ليس نسخة احتياطية صالحة.')}
  e.target.value='';
});

/* الأحداث */
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const t=T();
  if(b.dataset.modeBtn&&b.dataset.modeBtn!==t.mode){
    if(elapsed()&&!confirm('تجاهل الوقت الحالي وتبديل المؤقت؟'))return;
    reset();t.mode=b.dataset.modeBtn;t.phase='focus';
  }else if(b.id==='toggle'){
    if(t.start){t.acc=elapsed();t.start=0}else t.start=Date.now();
  }else if(b.id==='finish'){
    if(t.phase==='focus')record(elapsed());
    reset();t.phase='focus';
  }else if(b.dataset.del){S.plan=S.plan.filter(p=>p.id!==b.dataset.del)}
  else if(b.id==='export'){exportData();return}
  else if(b.id==='allow'){if('Notification' in window)await Notification.requestPermission()}
  else return;
  save();render();
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='subject')T().subject=value.trim();
  else if(id==='focusMin'||id==='restMin')S[id==='focusMin'?'focus':'rest']=Math.min(180,Math.max(1,+value||1));
  else if(id==='remindTime')S.remind=value;
  else return;
  save();render();
});
$('#planForm').addEventListener('submit',e=>{
  e.preventDefault();
  const f=Object.fromEntries(new FormData(e.target));
  if(!f.subject.trim())return;
  S.plan.push({...f,subject:f.subject.trim(),id:Date.now().toString(36)});
  save();render();e.target.reset();
});
addEventListener('storage',e=>{if(e.key===KEY){S=Object.assign(blank(),read(KEY));render()}});
setInterval(tick,500);
setInterval(remind,30000);
render();remind();
})();
