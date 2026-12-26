'use strict';
(()=>{
const KEY='routine_v2';
const PERIODS={morning:['صباحي','sunrise'],evening:['مسائي','sunset'],sleep:['النوم','moon']};
const PRI={high:'عالية',med:'متوسطة',low:'منخفضة'};
const CAT={study:'دراسة',work:'عمل',personal:'شخصي',health:'صحة',other:'أخرى'};

const TONE={morning:'var(--gold)',evening:'var(--coral)',sleep:'var(--violet)'};
const filter={pri:'all',cat:'all'};

const $=s=>document.querySelector(s);
const iso=d=>d.toLocaleDateString('sv-SE');
const today=()=>iso(new Date());
const prev=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()-1);return iso(d)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const nice=s=>new Intl.DateTimeFormat('ar',{day:'numeric',month:'long',year:'numeric'}).format(new Date(s+'T12:00'));

/* ---------- التخزين ---------- */
const blank=()=>({steps:[],checks:{date:'',ids:[]},full:{},tasks:[]});

// استيراد لمرة واحدة من النسخة القديمة (لا يعدّلها)
function migrate(){
  const s=blank();
  try{
    const o=JSON.parse(localStorage.getItem('routine_v1'))||{};
    s.steps=(o.habits||[]).map(h=>({id:String(h.id),title:h.t,period:'morning',time:''}));
    s.tasks=(o.tasks||[]).map(t=>({
      id:String(t.id),title:t.t,cat:'study',
      pri:t.type==='urgent'?'high':'med',
      date:t.list==='back'?prev(today()):today(),
      doneAt:t.done?(t.at?iso(new Date(t.at)):prev(today())):null
    }));
  }catch(e){}
  return s;
}
function load(){
  try{
    const raw=localStorage.getItem(KEY);
    return raw?Object.assign(blank(),JSON.parse(raw)):migrate();
  }catch(e){ // بيانات تالفة: نحتفظ بنسخة منها قبل البدء من جديد
    try{localStorage.setItem(KEY+'_backup',localStorage.getItem(KEY))}catch(_){}
    return blank();
  }
}
let S=load();
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(S))}
  catch(e){alert('تعذّر الحفظ: التخزين ممتلئ أو محظور في المتصفح.')}
}

/* ---------- الحساب حسب التاريخ ---------- */
// لا ننقل المهام بين مصفوفات: مكان المهمة يُحسب من تاريخها،
// فيعمل الانتقال صحيحاً حتى لو أُغلق التطبيق عدة أيام.
const checked=()=>S.checks.date===today()?S.checks.ids:[];
const groups=()=>{
  const d=today(),T=S.tasks,rank={high:0,med:1,low:2};
  const sort=a=>a.sort((x,y)=>!!x.doneAt-!!y.doneAt||rank[x.pri]-rank[y.pri]);
  return {
    today:sort(T.filter(t=>t.doneAt===d||(!t.doneAt&&t.date===d))),
    later:T.filter(t=>!t.doneAt&&t.date>d).sort((a,b)=>a.date.localeCompare(b.date)),
    backlog:T.filter(t=>!t.doneAt&&t.date<d).sort((a,b)=>a.date.localeCompare(b.date)),
    archive:T.filter(t=>t.doneAt&&t.doneAt<d).sort((a,b)=>b.doneAt.localeCompare(a.doneAt))
  };
};
function streak(){
  let d=S.full[today()]?today():prev(today()),n=0;
  while(S.full[d]){n++;d=prev(d)}
  return n;
}
function markDay(){
  const ids=checked();
  if(S.steps.length&&S.steps.every(s=>ids.includes(s.id)))S.full[today()]=true;
  else delete S.full[today()];
}

/* ---------- العرض ---------- */
const icon=n=>`<i data-lucide="${n}"></i>`;
const btn=(act,id,ic,label)=>`<button type="button" class="ib" data-act="${act}" data-id="${esc(id)}" aria-label="${label}" title="${label}">${icon(ic)}</button>`;
const empty=t=>`<p class="empty">${t}</p>`;

function taskRow(t,mode){
  const done=!!t.doneAt;
  const date=mode==='archive'?`أُنجزت ${nice(t.doneAt)}`:nice(t.date);
  return `<li class="row${done?' done':''}">
    ${mode==='backlog'||mode==='archive'?'':`<input type="checkbox" data-act="task" data-id="${esc(t.id)}" ${done?'checked':''} aria-label="إنجاز: ${esc(t.title)}">`}
    <div class="grow"><span class="title">${esc(t.title)}</span>
      <small><b class="pri ${t.pri}">${PRI[t.pri]}</b><span class="tag cat-${CAT[t.cat]?t.cat:'other'}">${CAT[t.cat]||CAT.other}</span><span>${date}</span></small></div>
    ${mode==='backlog'?btn('resched',t.id,'calendar-clock','إعادة جدولة لليوم'):''}
    ${btn('delTask',t.id,'trash-2','حذف')}
  </li>`;
}
const list=(a,mode,msg)=>a.length?`<ul>${a.map(t=>taskRow(t,mode)).join('')}</ul>`:empty(msg);

function timeline(){
  const ids=checked();
  return Object.entries(PERIODS).map(([key,[name,ic]])=>{
    const steps=S.steps.filter(s=>s.period===key).sort((a,b)=>a.time.localeCompare(b.time));
    return `<div class="panel"><h2 class="head">${icon(ic)}${name}</h2>${steps.length?`<ol class="line">${steps.map(s=>`
      <li class="row${ids.includes(s.id)?' done':''}">
        <input type="checkbox" data-act="step" data-id="${esc(s.id)}" ${ids.includes(s.id)?'checked':''} aria-label="إنجاز: ${esc(s.title)}">
        <div class="grow"><span class="title">${esc(s.title)}</span>${s.time?`<small>${esc(s.time)}</small>`:''}</div>
        ${btn('delStep',s.id,'trash-2','حذف')}
      </li>`).join('')}</ol>`:empty('أضف أول خطوة لهذه الفترة.')}</div>`;
  }).join('');
}

/* ---------- الحلقات والبطاقات ---------- */
const pct=(n,total)=>total?Math.min(100,Math.round(n/total*100)):0;
function ring(label,value,note){
  return `<div class="ring-card"><div class="ring" role="img" aria-label="${label}: ${value}%">
    <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="43"/>${value?`<circle cx="50" cy="50" r="43" pathLength="100" style="--v:${value}"/>`:''}</svg>
    <span>${value}%</span></div><b>${label}</b><small>${note}</small></div>`;
}
// بيانات الدراسة يملكها study.js، وهنا نقرؤها فقط
function study(){
  let d={};
  try{d=JSON.parse(localStorage.getItem('study_v1'))||{}}catch(e){}
  const start=new Date();start.setDate(start.getDate()-start.getDay()); // الأسبوع يبدأ الأحد
  const from=iso(start),all=d.sessions||[];
  const sum=f=>all.filter(f).reduce((n,x)=>n+x.min,0);
  return {today:sum(x=>x.date===today()),week:sum(x=>x.date>=from&&x.date<=today()),goal:d.goal||10};
}
function renderTop(){
  const g=groups(),ids=checked(),st=study();
  const done=S.steps.filter(s=>ids.includes(s.id)).length;
  const tasksDone=g.today.filter(t=>t.doneAt).length;
  $('#rings').innerHTML=
    ring('الروتين',pct(done,S.steps.length),`${done} من ${S.steps.length}`)+
    ring('المهام',pct(tasksDone,g.today.length),`${tasksDone} من ${g.today.length}`)+
    ring('هدف الدراسة',pct(st.week,st.goal*60),`${(st.week/60).toFixed(1)} من ${st.goal} س`);
  $('#todayView').innerHTML=`<div class="panel stats">
    <div>${icon('flame')}<b>${streak()}</b><span>أيام متتالية</span></div>
    <div>${icon('clock')}<b>${st.today}</b><span>دقائق دراسة اليوم</span></div>
    <div>${icon('archive')}<b>${g.backlog.length}</b><span>مهام متراكمة</span></div></div>
    <div class="panel"><h2>مهام اليوم</h2>${list(g.today,'today','لا مهام لليوم. أضف مهمة من قسم المهام.')}</div>`;
  window.lucide&&lucide.createIcons();
}
function spotlight(g){
  const t=g.today.find(x=>!x.doneAt)||g.backlog.find(x=>x.pri==='high')||g.backlog[0];
  if(!t)return `<div class="spotlight">${icon(g.today.length?'party-popper':'sparkles')}<div class="grow"><b>${g.today.length?'أنجزت كل مهام اليوم!':'يومك صفحة بيضاء'}</b>
    <span>${g.today.length?'استمتع بإنجازك.':'أضف أول مهمة وانطلق.'}</span></div></div>`;
  return `<div class="spotlight">
    <input type="checkbox" data-act="task" data-id="${esc(t.id)}" aria-label="إنجاز: ${esc(t.title)}">
    <div class="grow"><small>${t.date<today()?'مهمة متراكمة تنتظرك':'أبرز مهمة الآن'}</small><b>${esc(t.title)}</b>
    <span class="pri ${t.pri}">${PRI[t.pri]}</span> <span class="tag cat-${CAT[t.cat]?t.cat:'other'}">${CAT[t.cat]||CAT.other}</span></div>${icon('target')}</div>`;
}
function streakBox(){
  const n=streak();
  return `<div class="streak">${icon('flame')}<div><b>${n}</b><div>أيام متتالية بروتين كامل</div>
    <small>${S.full[today()]?'اكتمل يومك، أحسنت!':n?'أكمل خطوات اليوم لتحافظ على سلسلتك.':'أكمل كل خطوات اليوم لتبدأ سلسلتك.'}</small></div></div>`;
}
function periodBars(){
  const ids=checked();
  return `<div class="panel">${Object.entries(PERIODS).map(([key,[name]])=>{
    const steps=S.steps.filter(s=>s.period===key),n=steps.filter(s=>ids.includes(s.id)).length;
    return `<div class="meter" style="--tone:${TONE[key]}"><div><span>${name}</span><span>${n}/${steps.length}</span></div>
      <div class="track"><div class="fill" style="--v:${pct(n,steps.length)}%"></div></div></div>`;
  }).join('')}</div>`;
}
function filters(){
  const group=(key,names,label)=>`<div class="seg" role="group" aria-label="${label}">${Object.entries({all:'الكل',...names}).map(([v,n])=>
    `<button type="button" data-act="filter" data-key="${key}" data-id="${v}" aria-pressed="${filter[key]===v}">${n}</button>`).join('')}</div>`;
  return `<div class="panel"><h2>الأولوية</h2>${group('pri',PRI,'تصفية حسب الأولوية')}<h2 style="margin-top:14px">التصنيف</h2>${group('cat',CAT,'تصفية حسب التصنيف')}</div>`;
}
const match=t=>(filter.pri==='all'||t.pri===filter.pri)&&(filter.cat==='all'||(CAT[t.cat]?t.cat:'other')===filter.cat);

/* ---------- العرض ---------- */
let shownDay=today();
function render(){
  const g=groups(),filtered=filter.pri!=='all'||filter.cat!=='all';
  renderTop();
  $('#focusTask').innerHTML=spotlight(g);
  $('#streakBox').innerHTML=streakBox();
  $('#periodBars').innerHTML=periodBars();
  $('#routineView').innerHTML=timeline();
  $('#taskFilters').innerHTML=filters();
  $('#taskView').innerHTML=`<div class="panel"><h2>اليوم</h2>${list(g.today.filter(match),'today',filtered?'لا نتائج لهذا الفلتر.':'لا مهام لليوم.')}</div>
    <div class="panel"><h2>القادمة</h2>${list(g.later.filter(match),'later',filtered?'لا نتائج لهذا الفلتر.':'لا مهام مجدولة.')}</div>`;
  $('#archiveView').innerHTML=`<div class="panel"><h2>المتراكمة (${g.backlog.length})</h2>${list(g.backlog,'backlog','لا يوجد شيء متراكم.')}</div>
    <div class="panel"><h2>المنجزة (${g.archive.length})</h2>${list(g.archive,'archive','تظهر المهام هنا في اليوم التالي لإنجازها.')}</div>`;
  $('#date').textContent=new Intl.DateTimeFormat('ar',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  window.lucide&&lucide.createIcons();
}

/* ---------- الأحداث ---------- */
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(!el)return;
  const {act,id}=el.dataset,t=S.tasks.find(x=>x.id===id);
  if(act==='filter'){
    const {key}=el.dataset;filter[key]=id;render();
    $(`[data-act=filter][data-key="${key}"][data-id="${id}"]`).focus();
    return;
  }
  if(act==='step'){
    const ids=checked().filter(x=>x!==id);
    if(el.checked)ids.push(id);
    S.checks={date:today(),ids};markDay();
  }
  if(act==='task'&&t)t.doneAt=el.checked?today():null;
  if(act==='resched'&&t)t.date=today();
  if(act==='delTask'){if(!confirm('حذف هذه المهمة؟'))return;S.tasks=S.tasks.filter(x=>x.id!==id)}
  if(act==='delStep'){if(!confirm('حذف هذه الخطوة؟'))return;S.steps=S.steps.filter(x=>x.id!==id);markDay()}
  save();render();
});

function onSubmit(form,add){
  $(form).addEventListener('submit',e=>{
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.target));
    f.title=f.title.trim();
    if(!f.title)return;
    add(f);save();render();
    e.target.elements.title.value='';
  });
}
onSubmit('#stepForm',f=>{S.steps.push({id:uid(),...f});markDay()});
onSubmit('#taskForm',f=>{
  filter.pri=filter.cat='all'; // حتى لا تختفي المهمة الجديدة خلف فلتر
  S.tasks.push({id:uid(),...f,date:f.date||today(),doneAt:null});
});

/* ---------- تغيّر اليوم والمزامنة ---------- */
const dateInput=$('#taskForm').elements.date;
dateInput.value=dateInput.min=today();
function checkDay(){
  if(today()===shownDay)return;
  if(dateInput.value===shownDay)dateInput.value=today();
  shownDay=dateInput.min=today();
  render();
}
setInterval(checkDay,30000);
document.addEventListener('visibilitychange',checkDay);
addEventListener('storage',e=>{
  if(e.key===KEY){S=load();render()}
  else if(e.key==='study_v1')renderTop();
});
addEventListener('study-change',renderTop);

save();render();
})();
