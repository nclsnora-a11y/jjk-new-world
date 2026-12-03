(function(){
'use strict';
// Nuevo ciclo independiente del archivo de estudio de noviembre.
const KEY='nico-hub-study-cycle-v1';
const LEVELS=['pendiente','en curso','dominada','reforzar'];
const TYPES=['Estudio','Repaso','Práctica oral'];
const el=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const fromISO=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const plusDays=(s,n)=>{const d=fromISO(s);d.setDate(d.getDate()+n);return iso(d)};
const today=()=>iso(new Date());
const pretty=s=>new Intl.DateTimeFormat('es-AR',{day:'numeric',month:'short',year:'numeric'}).format(fromISO(s));
const monthName=d=>new Intl.DateTimeFormat('es-AR',{month:'long',year:'numeric'}).format(d);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const initCycle=()=>{
 const now=new Date();
 return {start:iso(new Date(now.getFullYear(),now.getMonth(),1)),end:iso(new Date(now.getFullYear(),now.getMonth()+2,0)),courses:[],sessions:[],reviews:[]};
};
function read(){
 try{
  const s=JSON.parse(localStorage.getItem(KEY)||'null');
  if(s&&typeof s==='object'&&Array.isArray(s.courses)&&Array.isArray(s.sessions)&&Array.isArray(s.reviews)&&s.start&&s.end)return s;
 }catch(e){}
 return initCycle();
}
let data=read(),active='hoy',selectedDate=today(),calendarCursor=new Date(fromISO(today()).getFullYear(),fromISO(today()).getMonth(),1),oral=null;
function persist(){
 try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch(e){alert('No pude guardar los cambios en este navegador.');return false}
}
function course(id){return data.courses.find(x=>x.id===id)}
function topic(cid,tid){return course(cid)?.topics?.find(x=>x.id===tid)}
function courseLabel(id){return course(id)?.name||'Materia eliminada'}
function topicLabel(cid,id){return topic(cid,id)?.title||'Tema eliminado'}
function allTopics(){return data.courses.flatMap(c=>c.topics.map(t=>({course:c,topic:t})))}
function progress(){
 const list=allTopics();return {total:list.length,mastered:list.filter(x=>x.topic.status==='dominada').length};
}
function within(date){return date>=data.start&&date<=data.end}
function sortSessions(s){return s.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created)}
function monthAnchor(date){const p=fromISO(date);return new Date(p.getFullYear(),p.getMonth(),1)}
function sessionItem(s){
 const title=courseLabel(s.courseId)+' · '+topicLabel(s.courseId,s.topicId);
 return '<div class="cycle-session'+(s.done?' is-done':'')+'"><label class="cycle-session-main"><input type="checkbox" data-session-toggle="'+esc(s.id)+'" '+(s.done?'checked':'')+'><span><strong>'+esc(title)+'</strong><small>'+esc(s.type)+' · '+esc(s.minutes)+' min'+(s.done?' · Terminado':'')+'</small></span></label><button type="button" class="cycle-icon-btn" data-session-remove="'+esc(s.id)+'" aria-label="Quitar bloque">×</button></div>';
}
function renderHome(){
 const done=data.sessions.filter(s=>s.done).length;
 const p=progress();
 const reviewsDue=data.reviews.filter(r=>!r.done&&r.date<=today()).length;
 const remaining=Math.max(0,Math.ceil((fromISO(data.end)-fromISO(today()))/86400000));
 const sessions=sortSessions(data.sessions.filter(s=>s.date===today()));
 el('cycle-summary').innerHTML=[
  ['Materias',data.courses.length],['Temas dominados',p.mastered+' / '+p.total],['Bloques cumplidos',done+' / '+data.sessions.length],['Repasos pendientes',reviewsDue]
 ].map(x=>'<article class="cycle-metric"><span>'+x[0]+'</span><strong>'+x[1]+'</strong></article>').join('');
 el('cycle-period-name').textContent='Plan: '+pretty(data.start)+' — '+pretty(data.end);
 el('cycle-days-remaining').textContent=remaining+' días hasta el cierre del ciclo';
 el('cycle-today-list').innerHTML=sessions.length?sessions.map(sessionItem).join(''):'<div class="cycle-empty">Todavía no programaste bloques para hoy. Agregá una materia y sus temas, después armá el calendario.</div>';
 el('cycle-next-reviews').innerHTML=reviewsDue?'<strong>'+reviewsDue+' repaso'+(reviewsDue>1?'s':'')+' por hacer</strong><p>Podés resolverlos desde la pestaña Repasos.</p>':'<strong>Sin repasos atrasados</strong><p>Cuando estudies un tema, se programarán repasos a 1, 3 y 7 días.</p>';
}
function renderCalendar(){
 const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth();
 const str=monthName(calendarCursor);
 el('cycle-calendar-month').textContent=str[0].toUpperCase()+str.slice(1);
 let cells=[],offset=(new Date(y,m,1).getDay()+6)%7;
 for(let i=0;i<offset;i++)cells.push('<span class="cycle-calendar-pad"></span>');
 const count=new Date(y,m+1,0).getDate();
 for(let day=1;day<=count;day++){
  const date=iso(new Date(y,m,day)),list=data.sessions.filter(s=>s.date===date);
  const done=list.filter(s=>s.done).length;
  const valid=within(date);
  const selected=date===selectedDate;
  const classes='cycle-day'+(!valid?' outside':'')+(list.length?' has-blocks':'')+(list.length&&done===list.length?' complete':'')+(selected?' selected':'')+(date===today()?' is-today':'');
  cells.push('<button type="button" data-cycle-day="'+date+'" class="'+classes+'" '+(!valid?'disabled':'')+' aria-label="'+pretty(date)+(list.length?', '+done+' de '+list.length+' bloques terminados':'')+'"><strong>'+day+'</strong><span>'+(list.length?done+'/'+list.length+' bloques':'')+'</span></button>');
 }
 el('cycle-calendar-grid').innerHTML=cells.join('');
 const daySessions=sortSessions(data.sessions.filter(s=>s.date===selectedDate));
 el('cycle-picked-date').textContent=pretty(selectedDate);
 el('cycle-day-sessions').innerHTML=daySessions.length?daySessions.map(sessionItem).join(''):'<div class="cycle-empty">No hay bloques programados para este día.</div>';
 el('cycle-plan-date').value=selectedDate;
 fillSubjects();
}
function fillSubjects(){
 const old=el('cycle-plan-subject').value;
 el('cycle-plan-subject').innerHTML='<option value="">Elegir materia</option>'+data.courses.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 if(course(old))el('cycle-plan-subject').value=old;
 fillTopics();
}
function fillTopics(){
 const id=el('cycle-plan-subject').value,old=el('cycle-plan-topic').value;
 const topics=course(id)?.topics||[];
 el('cycle-plan-topic').innerHTML='<option value="">Elegir tema</option>'+topics.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.title)+'</option>').join('');
 if(topics.some(t=>t.id===old))el('cycle-plan-topic').value=old;
}
function renderCourses(){
 el('cycle-courses').innerHTML=data.courses.length?data.courses.map(c=>{
  const count=c.topics.filter(t=>t.status==='dominada').length;
  return '<article class="cycle-course"><div class="cycle-course-top"><div><h3>'+esc(c.name)+'</h3><p>'+count+' / '+c.topics.length+' temas dominados</p></div><button type="button" class="cycle-subtle-danger" data-course-remove="'+esc(c.id)+'">Eliminar materia</button></div>'+
   '<div class="cycle-exam-field"><label>Fecha de examen (opcional) <input type="date" data-exam-date="'+esc(c.id)+'" value="'+esc(c.exam||'')+'"></label></div>'+
   '<div class="cycle-topic-list">'+(c.topics.length?c.topics.map(t=>'<div class="cycle-topic"><span class="cycle-topic-title">'+esc(t.title)+'</span><select aria-label="Estado del tema" data-topic-status="'+esc(c.id)+'/'+esc(t.id)+'">'+LEVELS.map(l=>'<option value="'+l+'" '+(t.status===l?'selected':'')+'>'+l+'</option>').join('')+'</select><button type="button" class="cycle-topic-studied" data-topic-studied="'+esc(c.id)+'/'+esc(t.id)+'" title="Registrar estudio y crear repasos">Estudié hoy</button><button type="button" class="cycle-icon-btn" data-topic-remove="'+esc(c.id)+'/'+esc(t.id)+'" aria-label="Eliminar tema">×</button></div>').join(''):'<div class="cycle-empty">Agregá los temas o unidades de esta materia.</div>')+'</div>'+
   '<form class="cycle-topics-form" data-topics-add="'+esc(c.id)+'"><label>Agregar temas (uno por línea)</label><textarea name="topics" rows="3" placeholder="Unidad 1 · Conceptos generales&#10;Unidad 2 · Tema siguiente" required></textarea><button type="submit" class="cycle-secondary">Agregar temas</button></form>'+
  '</article>';
 }).join(''):'<div class="cycle-empty">No hay materias cargadas. Escribí el nombre de la primera y agregá sus temas: el calendario se construye a partir de eso.</div>';
}
function renderReviews(){
 const byDate=(a,b)=>a.date.localeCompare(b.date);
 const pending=data.reviews.filter(x=>!x.done).sort(byDate);
 const finished=data.reviews.filter(x=>x.done).length;
 el('cycle-review-summary').textContent=pending.length+' pendientes · '+finished+' realizados';
 el('cycle-review-list').innerHTML=pending.length?pending.map(r=>'<div class="cycle-review'+(r.date<=today()?' overdue':'')+'"><div><strong>'+esc(courseLabel(r.courseId))+' · '+esc(topicLabel(r.courseId,r.topicId))+'</strong><small>'+pretty(r.date)+(r.date<today()?' · Pendiente desde esa fecha':'')+'</small></div><button type="button" class="cycle-secondary" data-review-done="'+esc(r.id)+'">Hecho ✓</button></div>').join(''):'<div class="cycle-empty">No hay repasos pendientes. Al marcar «Estudié hoy» en un tema, se crearán automáticamente tres repasos.</div>';
}
function renderOral(){
 const pool=allTopics();
 el('cycle-oral-count').textContent=pool.length+' temas disponibles';
 if(!pool.length){el('cycle-oral-card').innerHTML='<div class="cycle-empty">Agregá materias y temas para usar el bolillero oral.</div>';return}
 if(!oral||!topic(oral.course.id,oral.topic.id))oral=pool[Math.floor(Math.random()*pool.length)];
 el('cycle-oral-card').innerHTML='<p class="cycle-eyebrow">'+esc(oral.course.name)+'</p><h3>'+esc(oral.topic.title)+'</h3><p>Explicá el tema en voz alta, sin mirar el material. Después comprobá qué te faltó y registrá el estudio si corresponde.</p><div class="cycle-oral-actions"><button type="button" class="cycle-primary" id="cycle-oral-next">Sacar otro tema</button><button type="button" class="cycle-secondary" data-topic-studied="'+esc(oral.course.id)+'/'+esc(oral.topic.id)+'">Estudié hoy</button></div>';
}
function renderAll(){renderHome();renderCalendar();renderCourses();renderReviews();renderOral()}
function setView(name){
 active=name;
 document.querySelectorAll('.study-nav .nav-btn').forEach(btn=>btn.classList.toggle('active',btn.dataset.view===name));
 document.querySelectorAll('.cycle-view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));
 if(document.body.dataset.activeArea!=='gimnasio'&&document.body.dataset.activeArea!=='alimentacion')el('view-title').textContent=({hoy:'Hoy',calendario:'Calendario',unidades:'Materias',repasos:'Repasos',simulador:'Práctica oral'})[name]||'Estudio';
 renderAll();
}
function studiedTopic(cid,tid){
 const t=topic(cid,tid);if(!t)return;
 const day=today();
 t.lastStudied=day;
 if(t.status==='pendiente')t.status='en curso';
 for(const gap of [1,3,7]){
  const date=plusDays(day,gap);
  if(!data.reviews.some(r=>r.topicId===tid&&r.courseId===cid&&r.date===date)){
   data.reviews.push({id:uid(),courseId:cid,topicId:tid,date,done:false});
  }
 }
 persist();renderAll();
}
function removeCourse(id){
 const c=course(id);if(!c||!confirm('¿Eliminar '+c.name+' y sus temas del ciclo actual? Los datos archivados de noviembre no se borrarán.'))return;
 data.courses=data.courses.filter(x=>x.id!==id);
 data.sessions=data.sessions.filter(x=>x.courseId!==id);
 data.reviews=data.reviews.filter(x=>x.courseId!==id);
 persist();renderAll();
}
function removeTopic(cid,tid){
 if(!confirm('¿Eliminar este tema y sus bloques y repasos asociados?'))return;
 const c=course(cid);if(!c)return;
 c.topics=c.topics.filter(t=>t.id!==tid);
 data.sessions=data.sessions.filter(s=>s.topicId!==tid);
 data.reviews=data.reviews.filter(r=>r.topicId!==tid);
 persist();renderAll();
}
function showBackup(){
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=u;a.download='nico-hub-ciclo-estudio.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);
}
el('today-chip').textContent=pretty(today());
el('cycle-period-start').value=data.start;
el('cycle-period-end').value=data.end;
el('cycle-course-form').addEventListener('submit',e=>{
 e.preventDefault();
 const name=el('cycle-course-name').value.trim();
 if(!name)return;
 if(data.courses.some(c=>c.name.toLocaleLowerCase('es')===name.toLocaleLowerCase('es'))){alert('La materia ya existe.');return}
 data.courses.push({id:uid(),name,exam:el('cycle-course-exam').value||'',topics:[]});
 el('cycle-course-name').value='';el('cycle-course-exam').value='';
 persist();renderAll();
});
el('cycle-period-form').addEventListener('submit',e=>{
 e.preventDefault();
 const start=el('cycle-period-start').value,end=el('cycle-period-end').value;
 if(!start||!end||start>end){alert('Revisá el inicio y el cierre del período.');return}
 data.start=start;data.end=end;calendarCursor=monthAnchor(start);
 selectedDate=within(today())?today():start;
 persist();renderAll();el('cycle-period-note').textContent='Período guardado ✓';
});
el('cycle-plan-form').addEventListener('submit',e=>{
 e.preventDefault();
 const date=el('cycle-plan-date').value,cid=el('cycle-plan-subject').value,tid=el('cycle-plan-topic').value;
 if(!within(date)){alert('La fecha debe estar dentro del ciclo.');return}
 if(!topic(cid,tid)){alert('Elegí una materia y un tema.');return}
 const minutes=Math.max(5,Math.min(240,Number(el('cycle-plan-minutes').value)||40));
 data.sessions.push({id:uid(),created:Date.now(),date,courseId:cid,topicId:tid,type:el('cycle-plan-type').value,minutes,done:false});
 selectedDate=date;calendarCursor=monthAnchor(date);
 persist();renderAll();
});
el('cycle-plan-subject').addEventListener('change',fillTopics);
document.addEventListener('submit',e=>{
 const f=e.target.closest('[data-topics-add]');if(!f)return;
 e.preventDefault();
 const c=course(f.dataset.topicsAdd);if(!c)return;
 const titles=f.elements.topics.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 for(const title of titles){
  if(!c.topics.some(t=>t.title.toLocaleLowerCase('es')===title.toLocaleLowerCase('es')))c.topics.push({id:uid(),title,status:'pendiente',lastStudied:null});
 }
 persist();renderAll();
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.matches('input[data-session-toggle]')){
  const s=data.sessions.find(x=>x.id===t.dataset.sessionToggle);
  if(s){s.done=t.checked;persist();renderAll()}
  return;
 }
 if(t.matches('[data-topic-status]')){
  const [cid,tid]=t.dataset.topicStatus.split('/'),ref=topic(cid,tid);
  if(ref&&LEVELS.includes(t.value)){ref.status=t.value;persist();renderAll()}
 }
 if(t.matches('[data-exam-date]')){
  const c=course(t.dataset.examDate);if(c){c.exam=t.value;persist();renderAll()}
 }
});
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.classList.contains('nav-btn')&&btn.closest('.study-nav')){setView(btn.dataset.view);return}
 if(btn.dataset.cycleDay){selectedDate=btn.dataset.cycleDay;renderCalendar();return}
 if(btn.id==='cycle-calendar-prev'){calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);renderCalendar();return}
 if(btn.id==='cycle-calendar-next'){calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);renderCalendar();return}
 if(btn.id==='cycle-calendar-today'){calendarCursor=monthAnchor(today());selectedDate=within(today())?today():data.start;renderCalendar();return}
 if(btn.dataset.sessionRemove){data.sessions=data.sessions.filter(s=>s.id!==btn.dataset.sessionRemove);persist();renderAll();return}
 if(btn.dataset.topicStudied){const [cid,tid]=btn.dataset.topicStudied.split('/');studiedTopic(cid,tid);return}
 if(btn.dataset.topicRemove){const [cid,tid]=btn.dataset.topicRemove.split('/');removeTopic(cid,tid);return}
 if(btn.dataset.courseRemove){removeCourse(btn.dataset.courseRemove);return}
 if(btn.dataset.reviewDone){const r=data.reviews.find(r=>r.id===btn.dataset.reviewDone);if(r){r.done=true;persist();renderAll()}return}
 if(btn.id==='cycle-oral-next'){const pool=allTopics();if(pool.length){let next=pool[Math.floor(Math.random()*pool.length)];if(pool.length>1&&oral?.topic?.id===next.topic.id)next=pool[(pool.indexOf(next)+1)%pool.length];oral=next;renderOral()}return}
 if(btn.dataset.cycleJump){setView(btn.dataset.cycleJump);return}
 if(btn.id==='cycle-export'){showBackup();return}
 if(btn.id==='cycle-reset'){
  if(!confirm('¿Reiniciar el ciclo actual? Las materias, bloques y repasos nuevos se borrarán. Los datos de noviembre, Gimnasio y Alimentación quedan intactos.'))return;
  data=initCycle();persist();oral=null;selectedDate=today();calendarCursor=monthAnchor(today());el('cycle-period-start').value=data.start;el('cycle-period-end').value=data.end;renderAll();
 }
});
el('cycle-import').addEventListener('change',e=>{
 const file=e.target.files?.[0];if(!file)return;
 const reader=new FileReader();reader.onload=()=>{
  try{const val=JSON.parse(reader.result);if(!val||!Array.isArray(val.courses)||!Array.isArray(val.sessions)||!Array.isArray(val.reviews)||!val.start||!val.end)throw Error('Archivo inválido');
   data=val;persist();selectedDate=within(today())?today():data.start;calendarCursor=monthAnchor(selectedDate);
   el('cycle-period-start').value=data.start;el('cycle-period-end').value=data.end;oral=null;renderAll();alert('Plan importado.');
  }catch(err){alert('El archivo no tiene un plan de estudio válido.')}
 };reader.readAsText(file);e.target.value='';
});
renderAll();setView('hoy');
})();