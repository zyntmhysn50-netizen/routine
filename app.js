'use strict';
(()=>{
const KEY='routine_v2';
const PERIODS={morning:['صباحي','sunrise'],evening:['مسائي','sunset'],sleep:['النوم','moon']};
const PRI={high:'عالية',med:'متوسطة',low:'منخفضة'};
const CAT={study:'دراسة',work:'عمل',personal:'شخصي',health:'صحة',other:'أخرى'};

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
      <small><b class="pri ${t.pri}">${PRI[t.pri]}</b><span>${CAT[t.cat]||CAT.other}</span><span>${date}</span></small></div>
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

let shownDay=today();
function render(){
  const g=groups(),ids=checked();
  const done=S.steps.filter(s=>ids.includes(s.id)).length;
  const stats=`<div class="panel stats">
    <div>${icon('flame')}<b>${streak()}</b><span>أيام متتالية</span></div>
    <div>${icon('repeat')}<b>${done}/${S.steps.length}</b><span>الروتين</span></div>
    <div>${icon('list-checks')}<b>${g.today.filter(t=>t.doneAt).length}/${g.today.length}</b><span>مهام اليوم</span></div></div>`;
  $('#todayView').innerHTML=stats+`<div class="panel"><h2>مهام اليوم</h2>${list(g.today,'today','لا مهام لليوم. أضف مهمة من قسم المهام.')}</div>`;
  $('#routineView').innerHTML=stats+timeline();
  $('#taskView').innerHTML=`<div class="panel"><h2>اليوم</h2>${list(g.today,'today','لا مهام لليوم.')}</div>
    <div class="panel"><h2>القادمة</h2>${list(g.later,'later','لا مهام مجدولة.')}</div>`;
  $('#archiveView').innerHTML=`<div class="panel"><h2>المتراكمة</h2>${list(g.backlog,'backlog','لا يوجد شيء متراكم.')}</div>
    <div class="panel"><h2>المنجزة</h2>${list(g.archive,'archive','تظهر المهام هنا في اليوم التالي لإنجازها.')}</div>`;
  $('#date').textContent=new Intl.DateTimeFormat('ar',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  window.lucide&&lucide.createIcons();
}

/* ---------- الأحداث ---------- */
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(!el)return;
  const {act,id}=el.dataset,t=S.tasks.find(x=>x.id===id);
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
onSubmit('#taskForm',f=>S.tasks.push({id:uid(),...f,date:f.date||today(),doneAt:null}));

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
addEventListener('storage',e=>{if(e.key===KEY){S=load();render()}});

save();render();
})();
