(function(){
'use strict';
// Nuevo ciclo independiente del archivo de estudio de noviembre.
const KEY='nico-hub-study-cycle-v1';
const PENAL=window.NICO_PENAL_PROGRAM_2026;
const PENAL2=window.NICO_PENAL2_PROGRAM_2026;
const PROGRAM_SECTIONS=window.NICO_OFFICIAL_UNIT_SECTIONS||{};
const EXAM_DATE='2027-02-16';
const EXAM2_DATE='2027-03-03';
const BREAK_START='2027-01-16',BREAK_END='2027-01-26';
function isVacation(date){return date>=BREAK_START&&date<=BREAK_END}
function isExam(date){return date===EXAM_DATE||date===EXAM2_DATE}
function allowedStudyDay(date){return within(date)&&!isVacation(date)&&!isExam(date)}
const LEVELS=['pendiente','en curso','dominada','reforzar'];
const TYPES=['Estudio','Repaso','Práctica oral','Caso práctico'];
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
const initCycle=()=>({start:'2026-12-03',end:EXAM2_DATE,courses:[],sessions:[],reviews:[],penalPresetApplied:false,penal2PresetApplied:false,holidayPlanVersion:2});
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
function presetSession(date,courseId,topicId,type,minutes,focus=''){
 if(!data.sessions.some(s=>s.date===date&&s.courseId===courseId&&s.topicId===topicId&&s.type===type&&String(s.focus||'')===focus)){
  data.sessions.push({id:uid(),created:data.sessions.length,date,courseId,topicId,type,minutes,focus,done:false,preset:true});
 }
}
function dateRange(start,end){
 const result=[];
 for(let day=start;day<=end;day=plusDays(day,1)){if(allowedStudyDay(day))result.push(day)}
 return result;
}
function applyInitialProgram(){
 if(data.penalPresetApplied||!PENAL?.topics?.length)return;
 data.start='2026-12-03';data.end=EXAM_DATE;
 let c=data.courses.find(x=>x.id===PENAL.courseId||/^(derecho\s+)?penal\s*(?:i|1)\b/i.test(x.name)||/^derecho\s+penal\s*(?:i|1)/i.test(x.name));
 if(!c){
  c={id:PENAL.courseId,name:PENAL.name,exam:EXAM_DATE,source:PENAL.source,topics:[]};
  data.courses.push(c);
 }
 c.exam=EXAM_DATE;
 c.source=PENAL.source;
 if(!Array.isArray(c.topics))c.topics=[];
 for(const [i,u] of PENAL.topics.entries()){
  const id='penal-u'+(i+1);
  if(c.topics.some(t=>t.id===id||t.title.toLocaleLowerCase('es').startsWith('unidad '+u.roman.toLocaleLowerCase('es')+':')))continue;
  c.topics.push({id,title:'Unidad '+u.roman+': '+u.title,details:u.details,pages:u.pages,weight:u.weight,status:'pendiente',lastStudied:null});
 }
 // Primera vuelta de Penal I terminada ANTES de las vacaciones del 16–26 de enero.
 // Se alterna con Penal II desde diciembre.
 const firstPass=dateRange('2026-12-03','2027-01-15').filter((_,i)=>i%2===0);
 for(const [i,u] of PENAL.topics.entries()){
  const t=c.topics.find(x=>x.id==='penal-u'+(i+1));if(!t||!firstPass[i])continue;
  presetSession(firstPass[i],c.id,t.id,'Estudio',u.weight===3?80:u.weight===2?60:40);
 }
 // Repaso final: dos unidades en días alternados; deja días disponibles
 // para la otra materia del usuario y sus propios repasos.
 const reviewDates=dateRange('2027-01-27','2027-02-15');
 for(const [i,u] of PENAL.topics.entries()){
  const t=c.topics.find(x=>x.id==='penal-u'+(i+1));
  // Dos unidades por sesión, repartidas a lo largo de las tres últimas semanas.
  const date=reviewDates[Math.round(Math.floor(i/2)*(reviewDates.length-1)/10)];
  if(t&&date)presetSession(date,c.id,t.id,'Repaso',u.weight===3?35:25);
 }
 for(const [date,index] of [['2027-02-08',8],['2027-02-12',11],['2027-02-14',16]]){
  const t=c.topics.find(x=>x.id==='penal-u'+(index+1));
  if(t)presetSession(date,c.id,t.id,'Práctica oral',40);
 }
 data.penalPresetApplied=true;
 persist();
}
applyInitialProgram();
function applySecondProgram(){
 if(data.penal2PresetApplied||!PENAL2?.topics?.length)return;
 if(data.start>'2026-12-03')data.start='2026-12-03';
 if(data.end<EXAM2_DATE)data.end=EXAM2_DATE;
 let c=data.courses.find(x=>x.id===PENAL2.courseId||/^(derecho\s+)?penal\s*(?:ii|2)(?!i)/i.test(x.name));
 if(!c){
  c={id:PENAL2.courseId,name:PENAL2.name,exam:EXAM2_DATE,source:PENAL2.source,prerequisite:PENAL2.prerequisite,topics:[]};
  data.courses.push(c);
 }
 c.exam=EXAM2_DATE;c.source=PENAL2.source;c.prerequisite=PENAL2.prerequisite;
 if(!Array.isArray(c.topics))c.topics=[];
 for(const [i,u] of PENAL2.topics.entries()){
  const id='penal2-u'+(i+1);
  if(c.topics.some(t=>t.id===id||t.title.toLocaleLowerCase('es').startsWith('unidad '+u.roman.toLocaleLowerCase('es')+':')))continue;
  c.topics.push({id,title:'Unidad '+u.roman+': '+u.title,details:u.details,pages:u.pages,weight:u.weight,status:'pendiente',lastStudied:null});
 }
 // Primera vuelta paralela: se prioriza Penal I y se distribuyen los capítulos
 // de Penal II sobre los días menos cargados, sin ocupar las vacaciones.
 const chunks=PENAL2.topics.flatMap((u,i)=>u.parts.map((focus,j)=>({
  topicId:'penal2-u'+(i+1),
  minutes:u.weight>=5?75:u.weight>=4?65:u.weight>=3?60:50,
  focus:'Parte '+(j+1)+'/'+u.parts.length+' · '+focus
 })));
 const dates=dateRange('2026-12-04','2027-02-10');
 let lastIndex=-1;
 for(let i=0;i<chunks.length;i++){
  const chunk=chunks[i],target=Math.round((i+0.4)*(dates.length-1)/chunks.length),room=chunks.length-i-1;
  let best=-1,score=Number.POSITIVE_INFINITY;
  for(let idx=lastIndex+1;idx<=dates.length-1-room;idx++){
   const day=dates[idx],current=data.sessions.filter(x=>x.date===day);
   const load=current.reduce((a,x)=>a+(Number(x.minutes)||0),0);
   const rank=Math.abs(idx-target)*3+load/9+(current.some(x=>x.courseId!==c.id)?4:0);
   if(rank<score){score=rank;best=idx}
  }
  if(best<0)break;
  const t=c.topics.find(x=>x.id===chunk.topicId);
  if(t)presetSession(dates[best],c.id,t.id,'Estudio',chunk.minutes,chunk.focus);
  lastIndex=best;
 }
 // Segunda vuelta después de Penal I: repaso de las dieciséis unidades,
 // casos que figuran en el anexo y prácticas de dos bolillas.
 const days=dateRange('2027-02-17','2027-03-02');
 for(const [i,u] of PENAL2.topics.entries()){
  const date=days[Math.floor(i*days.length/PENAL2.topics.length)];
  const t=c.topics.find(x=>x.id==='penal2-u'+(i+1));
  if(date&&t)presetSession(date,c.id,t.id,'Repaso',u.weight>=4?50:35,'Segunda vuelta · comparar figuras, requisitos y penas');
 }
 const practiceDates=['2027-02-17','2027-02-19','2027-02-21','2027-02-23','2027-02-25','2027-02-27','2027-02-28','2027-03-01'];
 for(const [i,pr] of PENAL2.practiceCases.entries()){
  const index=PENAL2.topics.findIndex(t=>t.roman===pr.unit);
  const t=c.topics.find(t=>t.id==='penal2-u'+(index+1));
  if(t)presetSession(practiceDates[i],c.id,t.id,'Caso práctico',40,pr.topic+' · '+pr.details);
 }
 for(const [date,index] of [['2027-02-24',4],['2027-02-28',10],['2027-03-02',14]]){
  const t=c.topics.find(t=>t.id==='penal2-u'+index);
  if(t)presetSession(date,c.id,t.id,'Práctica oral',40,'Simulacro oral: dos bolillas');
 }
 data.penal2PresetApplied=true;
 persist();
}
applySecondProgram();
// Reprogramar calendarios guardados con el error anterior de diciembre,
// conservando los datos académicos, las marcas de completado y los bloques manuales.
function migrateCorrectedVacation(){
 if(data.holidayPlanVersion===2)return;
 const oldPresets=data.sessions.filter(s=>s.preset);
 const sessionKey=s=>[s.courseId,s.topicId,s.type,s.focus||''].join('::');
 const oldLookup=new Map(oldPresets.map(s=>[sessionKey(s),s]));
 data.sessions=data.sessions.filter(s=>!s.preset);
 data.penalPresetApplied=false;
 data.penal2PresetApplied=false;
 applyInitialProgram();
 applySecondProgram();
 // Conservar la identidad y el estado de los bloques realizados.
 for(const session of data.sessions){
  if(!session.preset)continue;
  const original=oldLookup.get(sessionKey(session));
  if(!original)continue;
  session.id=original.id;
  session.done=Boolean(original.done);
  if(original.done&&!isVacation(original.date)&&!isExam(original.date))session.date=original.date;
  if(original.created!==undefined)session.created=original.created;
 }
 // Si el usuario agregó bloques manuales en enero durante las vacaciones,
 // trasladarlos al primer día con menor carga después del descanso.
 for(const session of data.sessions){
  if(session.preset||!isVacation(session.date))continue;
  const end=(data.courses.find(c=>c.id===session.courseId)?.exam||EXAM2_DATE);
  let chosen='',bestScore=Infinity,index=0;
  for(let date='2027-01-27';date<end;date=plusDays(date,1),index++){
   if(!allowedStudyDay(date))continue;
   const load=data.sessions.filter(s=>s.date===date).reduce((total,s)=>total+(Number(s.minutes)||0),0);
   const after=load+(Number(session.minutes)||0);
   // Preferir la primera semana posterior a vacaciones y evitar sobrecarga.
   const score=index*16+load/5+(after>180?1000+(after-180)*10:0);
   if(score<bestScore){bestScore=score;chosen=date;}
  }
  if(chosen)session.date=chosen;
 }
 // Evitar que los repasos generados antes del cambio queden en vacaciones.
 let i=0;
 for(const review of data.reviews){
  if(!isVacation(review.date))continue;
  let adjusted=plusDays('2027-01-27',i%7);i++;
  const end=data.courses.find(c=>c.id===review.courseId)?.exam||EXAM2_DATE;
  if(adjusted<end)review.date=adjusted;
  else review.date='2027-01-27';
 }
 data.holidayPlanVersion=2;
 persist();
}
migrateCorrectedVacation();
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
 return '<div class="cycle-session'+(s.done?' is-done':'')+'"><label class="cycle-session-main"><input type="checkbox" data-session-toggle="'+esc(s.id)+'" '+(s.done?'checked':'')+'><span><strong>'+esc(title)+'</strong><small>'+esc(s.type)+' · '+esc(s.minutes)+' min'+(s.done?' · Terminado':'')+'</small>'+(s.focus?'<small class="cycle-session-focus">'+esc(s.focus)+'</small>':'')+'</span></label><button type="button" class="cycle-icon-btn" data-session-remove="'+esc(s.id)+'" aria-label="Quitar bloque">×</button></div>';
}

// Agenda guiada de Hoy: los bloques no sustituyen el calendario de materias.
// Se almacenan sus marcas en el mismo ciclo, sin tocar Gimnasio ni Alimentación.
const RECEIVED_PENAL_I=new Set([1,2,3,4,5,6,7,20,21,22]);
const FIRST_UNIT_GUIDE={
 'penal-u1':{
  a:'Control social: concepto, control formal e informal; relación con el sistema penal.',
  b:'Derecho Penal objetivo y subjetivo; de fondo, procesal, disciplinario y administrativo; dogmática y criminología.',
  oral:'¿Qué es el control social? Diferenciá el formal del informal, y vinculalo con el sistema penal.'
 },
 'penal-u2':{
  a:'Derecho penal antiguo, romano, germánico, canónico y español; Ilustración.',
  b:'Codificación argentina desde el Proyecto Tejedor; escuelas clásica, positiva y corrientes dogmáticas.',
  oral:'Compará la escuela clásica con la positivista y ubicá los principales hitos del Código Penal argentino.'
 },
 'penal-u3':{
  a:'Constitución y tratados; legalidad penal: lex praevia, scripta, certa y stricta.',
  b:'Principio de reserva, lesividad, culpabilidad, proporcionalidad; Derecho Penal de hecho y de autor.',
  oral:'Explicá legalidad y reserva y justificá por qué se prohíbe la analogía penal perjudicial.'
 },
 'penal-u4':{
  a:'Fuentes de producción y conocimiento; ley penal y leyes penales en blanco.',
  b:'Estructura de la norma, tipos abiertos; métodos y límites de interpretación penal.',
  oral:'Explicá qué es una ley penal en blanco y su relación con el principio de legalidad.'
 },
 'penal-u5':{
  a:'Territorialidad, principio real, nacionalidad y universalidad; artículo 1 del Código Penal.',
  b:'Lugar de comisión y teoría de ubicuidad; extradición activa y pasiva, Ley 24.767.',
  oral:'Explicá la validez espacial de la ley penal y la diferencia entre extradición activa y pasiva.'
 },
 'penal-u6':{
  a:'Vigencia de la ley penal; irretroactividad; ley más benigna, artículo 2 del Código Penal.',
  b:'Leyes intermedias y temporarias; inmunidades, desafuero y privilegios funcionales.',
  oral:'Desarrollá la ley penal más benigna y diferenciá ultraactividad y retroactividad.'
 },
 'penal-u7':{
  a:'Objeto, función y método analítico de la teoría del delito; conceptos formal y dogmático.',
  b:'Evolución: causalismo, normativismo, finalismo y funcionalismo.',
  oral:'Definí delito desde la teoría analítica y compará causalismo y finalismo.'
 },
 'penal-u20':{
  a:'Penas y medidas de seguridad; finalidades, categorías y límites constitucionales.',
  b:'Régimen penal juvenil y mayores inimputables; separar las reglas históricas de la ley vigente.',
  oral:'Diferenciá pena y medida de seguridad y explicá sus presupuestos y garantías.'
 },
 'penal-u21':{
  a:'Ciencia penitenciaria; Ley nacional 24.660 y Ley provincial 8.465 de Mendoza.',
  b:'Régimen progresivo, salidas transitorias, libertad condicional y prisión domiciliaria.',
  oral:'Desarrollá las fases del régimen progresivo y sus finalidades.'
 },
 'penal-u22':{
  a:'Derecho, moral y ética; función social de la abogacía.',
  b:'Couture, Kelsen y Ossorio: ideas deontológicas fundamentales.',
  oral:'Relacioná ética profesional, deberes del abogado y función social de la abogacía.'
 }
};
function dailyMode(){
 const override=data.dailyModes?.[today()];
 return override==='full'||override==='light'?override:(new Date().getDay()===0?'light':'full');
}
function validDailyStart(value){return /^\d\d:\d\d$/.test(value)&&Number(value.slice(0,2))<24&&Number(value.slice(3))<60}
function dailyStart(){return validDailyStart(data.dailyStart)?data.dailyStart:'09:00'}
function timeAt(start,offset){
 const [h,m]=start.split(':').map(Number);
 const n=(h*60+m+offset)%1440;
 return pad(Math.floor(n/60))+':'+pad(n%60);
}
function formatDuration(n){return n>=60?Math.floor(n/60)+' h'+(n%60?' '+(n%60)+' min':''):n+' min'}
function topicDetails(s){return s?topic(s.courseId,s.topicId)?.details||'':''}
function splitDetails(s,half){
 if(!s)return '';
 const guide=FIRST_UNIT_GUIDE[s.topicId];
 if(guide)return half==='a'?guide.a:guide.b;
 if(s.focus){
  const chunks=s.focus.split(/;\s*/);
  if(chunks.length>1)return half==='a'?chunks.slice(0,Math.ceil(chunks.length/2)).join('; '):chunks.slice(Math.ceil(chunks.length/2)).join('; ');
  return s.focus;
 }
 const details=topicDetails(s).split(/;\s*/).filter(Boolean);
 if(details.length<=1)return topicDetails(s);
 const pivot=Math.ceil(details.length/2);
 return (half==='a'?details.slice(0,pivot):details.slice(pivot)).join('; ');
}
function materialState(s){
 if(!s)return '';
 if(s.courseId===PENAL?.courseId){
  const n=Number(String(s.topicId).replace('penal-u',''));
  return RECEIVED_PENAL_I.has(n)?'Apunte recibido en esta conversación':'Falta el apunte de esta unidad; solo está el programa';
 }
 if(s.courseId===PENAL2?.courseId)return 'Resumen original de las 16 unidades disponible en Drive → Estudio → penal 2 → resumenes (pendiente de revisión individual)';
 return 'Revisá la bibliografía y el apunte de esta materia';
}
function unitShort(s){return s?courseLabel(s.courseId)+' · '+topicLabel(s.courseId,s.topicId):'Sin tema asignado'}
// Extract only points printed in the two official UDA 2026 programs.
// The program contains historic references; this planner does not certify current law.
function unitSyllabus(cid,tid){return PROGRAM_SECTIONS?.[cid]?.[tid]||null}
function unitTranches(cid,tid){return unitSyllabus(cid,tid)?.tranches||[]}
function selectedFocusIndex(){return Math.max(0,Number(todayFocus()?.trancheIndex)||0)}
function currentProgramChoice(){
 const f=todayFocus();
 if(f)return {...f,trancheIndex:Math.min(selectedFocusIndex(),Math.max(0,unitTranches(f.courseId,f.topicId).length-1))};
 const session=sortSessions(data.sessions.filter(s=>s.date===today()&&s.type==='Estudio'))[0]||null;
 return session?{courseId:session.courseId,topicId:session.topicId,trancheIndex:0}:null;
}
function todaySessionScope(){
 const c=todayFocus();
 return c?c.courseId+':'+c.topicId+':tramo'+selectedFocusIndex():null;
}
function currentDailyNotes(){
 const scope=todaySessionScope();
 return scope?(data.dailyFocusNotes?.[today()]?.[scope]||''):(data.dailyNotes?.[today()]||'');
}
function programPointsLine(points){
 return points.map(x=>x.point).join(' · ');
}
function makeProgramAgenda(mode,phase,choice){
 const unit=unitSyllabus(choice.courseId,choice.topicId),tranches=unit?.tranches||[];
 if(!tranches.length)return null;
 const tranche=tranches[Math.min(Math.max(0,Number(choice.trancheIndex)||0),tranches.length-1)];
 if(!tranche?.items?.length)return null;
 const points=tranche.items,split=Math.ceil(points.length/2);
 const one=points.slice(0,split),two=points.slice(split);
 const second=two.length?two:one;
 const label=courseLabel(choice.courseId)+' · '+topicLabel(choice.courseId,choice.topicId);
 const steps=[];
 const add=(key,kind,min,title,desc,detail,items)=>steps.push({key,kind,min,title,desc,detail,points:items||[]});
 const pause=(key)=>steps.push({key,kind:'pause',min:10,title:'Descanso',desc:'Caminá, hidratate y despejá la mente. No hace falta marcarlo como estudiado.'});
 const last=tranches.length>1?'Es el tramo '+(Number(choice.trancheIndex||0)+1)+' de '+tranches.length+'; los restantes quedan para otras sesiones.':'Esta unidad tiene un solo tramo en el programa.';
 const initial='Sin mirar el apunte: ¿qué podés explicar sobre los temas que vas a estudiar hoy?';
 const oral='Explicá oralmente cada punto del tramo, con terminología jurídica; diferenciá conceptos relacionados y fundamentá con el material y la norma que corresponda.';
 const practiceCase=choice.courseId===PENAL2?.courseId?PENAL2?.practiceCases?.find(x=>x.unit===unit.roman):null;
 const exercise=practiceCase?'La cátedra incluye «'+practiceCase.topic+'» ('+practiceCase.details+'). Analizalo después de estudiar los puntos relacionados.':oral;
 if(mode==='light'){
  add('lr','review',15,'Activación de la unidad',label,initial,one);
  add('ls','new',40,'Programa: lectura y comprensión',label+' · puntos '+tranche.start+'–'+tranche.end, 'Leé los puntos de este tramo en el orden de la cátedra. '+last,points);
  pause('lp');
  add('lpra','practice',20,'Recuperación y oral',label,exercise,points.slice(0,Math.min(3,points.length)));
  add('lc','review',15,'Corregir y registrar errores',label,'Cerrá el apunte, comprobá errores y anotá qué cuestiones no pudiste explicar. '+last,points.slice(-2));
  return steps;
 }
 if(phase==='first'){
  add('r1','review',25,'Diagnóstico y lectura del temario',label,'Ubicá los conceptos centrales de los puntos elegidos; probá recordarlos antes de leer. '+last,one);
  add('n1','new',55,'Programa · bloque de estudio 1',label+' · primera mitad del tramo', 'Estudiá cada punto del programa en orden; definí conceptos y requisitos, sin copiar párrafos extensos.',one);
  pause('p1');
  add('n2','new',55,'Programa · bloque de estudio 2',label+' · segunda mitad del tramo', 'Completá estos puntos: identificá semejanzas, diferencias y, cuando corresponda, la norma aplicable.',second);
  pause('p2');
  add('p3','practice',45,'Práctica oral y aplicación',label,exercise,points);
  add('r2','review',30,'Repaso activo y autocorrección',label,'Explicá los puntos sin mirar, corregí errores y anotá lo que requiere refuerzo. '+last,points.slice(-3));
 }else if(phase==='middle'){
  add('r1','review',45,'Recuperación de conocimientos',label+' · primera mitad',initial+' Verificá conceptos y requisitos.',one);
  add('r3','review',45,'Repaso comparativo',label+' · segunda mitad','Explicá los puntos, encontrá diferencias y corregí las omisiones.',second);
  pause('p1');
  add('n1','new',60,'Completar vacíos del programa',label,'Estudiá o profundizá los puntos que todavía no puedas desarrollar sin ayuda. '+last,points);
  pause('p2');
  add('p3','practice',60,'Simulacro oral con corrección',label,exercise+' Cronometrá una exposición y cotejala con el temario.',points);
 }else{
  add('r1','review',50,'Repaso intensivo · primera mitad',label,'Desarrollá estos puntos sin consultar los apuntes y después verificá detalles.',one);
  add('n1','new',20,'Corregir un concepto difícil',label,'Elegí de este tramo la cuestión que no podés explicar y consultá su fuente exacta.',one);
  pause('p1');
  add('r3','review',50,'Repaso intensivo · segunda mitad',label,'Compará figuras o institutos y justificá los elementos que exige cada uno.',second);
  pause('p2');
  add('p3','practice',45,'Caso y argumentación',label,exercise,points);
  add('p4','practice',45,'Exposición oral y errores',label,'Explicá lo que estudiaste, corregí confusiones y registrá qué corresponde repasar. '+last,points.slice(-3));
 }
 return steps;
}
function renderProgramMap(choice){
 const box=el('cycle-daily-program-map');
 if(!choice||!allowedStudyDay(today())){
  box.hidden=true;return;
 }
 const syllabus=unitSyllabus(choice.courseId,choice.topicId);
 if(!syllabus?.tranches?.length){box.hidden=true;return}
 box.hidden=false;
 const tranches=syllabus.tranches,index=Math.max(0,Math.min(tranches.length-1,Number(choice.trancheIndex)||0));
 const current=tranches[index];
 el('cycle-daily-program-heading').textContent=topicLabel(choice.courseId,choice.topicId);
 el('cycle-daily-program-progress').textContent='Tramo '+(index+1)+' de '+tranches.length;
 el('cycle-daily-program-caption').textContent=courseLabel(choice.courseId)+' · puntos '+current.start+'–'+current.end+' del temario · '+current.items.length+' puntos para esta jornada.';
 el('cycle-daily-program-points').innerHTML=current.items.map(x=>'<div class="daily-program-point">'+(x.section!==x.point?'<span>'+esc(x.section)+'</span>':'')+'<strong>'+esc(x.point)+'</strong></div>').join('');
 el('cycle-daily-program-full').hidden=tranches.length===1;
 el('cycle-daily-program-all').innerHTML=tranches.map((part,i)=>'<div class="daily-program-section'+(i===index?' active':'')+'"><strong>Tramo '+(i+1)+' · puntos '+part.start+'–'+part.end+(i===index?' · HOY':' · pendiente de otra jornada')+'</strong><ul>'+part.items.map(p=>'<li>'+esc(p.point)+'</li>').join('')+'</ul></div>').join('');
}
function fillTodayTrancheOptions(preferred){
 const cid=el('cycle-today-course').value,tid=el('cycle-today-topic').value,field=el('cycle-today-tranche');
 const tranches=unitTranches(cid,tid);
 field.innerHTML=tranches.map((part,i)=>'<option value="'+i+'">Tramo '+(i+1)+' de '+tranches.length+' · puntos '+part.start+'–'+part.end+'</option>').join('');
 field.value=String(Math.min(tranches.length-1,Math.max(0,Number(preferred)||0)));
 field.disabled=tranches.length<=1||!allowedStudyDay(today());
}
function todayFocus(){
 const choice=data.dailyFocus?.[today()];
 return choice&&topic(choice.courseId,choice.topicId)?choice:null;
}
function todayFocusKey(){const f=todayFocus();return f?f.courseId+':'+f.topicId:null}
function currentDailyChecks(){
 const scope=todaySessionScope(),oldScope=todayFocusKey();
 return scope?(data.dailyFocusChecks?.[today()]?.[scope]||((selectedFocusIndex()===0&&oldScope)?data.dailyFocusChecks?.[today()]?.[oldScope]:null)||{}):(data.dailyChecks?.[today()]||{});
}
function dailyCandidates(){
 const day=today(),focus=todayFocus();
 const realPlans=sortSessions(data.sessions.filter(s=>s.date===day));
 const synthetic=focus?{id:'today-custom-focus',date:day,created:-1,courseId:focus.courseId,topicId:focus.topicId,type:'Estudio',minutes:55,focus:'Unidad elegida para hoy',temporary:true}:null;
 const plans=synthetic?[synthetic,...realPlans.filter(s=>s.type!=='Estudio')]:realPlans;
 const reviewDue=data.reviews.filter(r=>!r.done&&r.date<=day).sort((a,b)=>a.date.localeCompare(b.date));
 const studied=data.sessions.filter(s=>s.done&&s.date<day&&s.type==='Estudio').sort((a,b)=>b.date.localeCompare(a.date));
 const recent=studied[0]||null;
 return {plans,realPlans,manualFocus:synthetic,newOnes:plans.filter(s=>s.type==='Estudio'),reviews:plans.filter(s=>s.type==='Repaso'),practice:plans.filter(s=>s.type==='Caso práctico'||s.type==='Práctica oral'),reviewDue,recent};
}
function fillTodayUnitOptions(preferred){
 const cid=el('cycle-today-course').value,c=course(cid),field=el('cycle-today-topic');
 const old=preferred||field.value;
 field.innerHTML=(c?.topics||[]).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.title)+'</option>').join('');
 field.value=c?.topics.some(t=>t.id===old)?old:(c?.topics[0]?.id||'');
 fillTodayTrancheOptions(0);
}
function renderTodayFocusPicker(){
 const field=el('cycle-today-course'),focus=todayFocus(),old=field.value;
 const choices=data.courses.filter(c=>c.topics?.length&&(!c.exam||c.exam>today()));
 field.innerHTML=choices.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 const planned=sortSessions(data.sessions.filter(s=>s.date===today()&&s.type==='Estudio'&&choices.some(c=>c.id===s.courseId)))[0];
 const selected=focus?.courseId||((old&&choices.some(c=>c.id===old))?old:(planned?.courseId||choices[0]?.id));
 field.value=selected||'';
 fillTodayUnitOptions(focus?.topicId||planned?.topicId);
 fillTodayTrancheOptions(focus?.trancheIndex||0);
 const blocked=!allowedStudyDay(today());
 field.disabled=blocked;el('cycle-today-topic').disabled=blocked;
 el('cycle-today-apply').disabled=blocked||!field.value;
 el('cycle-today-restore').disabled=blocked||!focus;
 el('cycle-today-choice-status').textContent=blocked?'Las vacaciones y los exámenes están reservados.':focus?'Plan personalizado: '+courseLabel(focus.courseId)+' · '+topicLabel(focus.courseId,focus.topicId)+'. Tramo '+((Number(focus.trancheIndex)||0)+1)+'; las actividades y los cronómetros corresponden a esos puntos.':'Se usa la unidad programada. Elegí otra y se regenerará el plan entero con los puntos del programa de cátedra.';
}
function makeDailyAgenda(mode,phase,c){
 const first=c.newOnes[0]||null,second=c.newOnes[1]||c.newOnes[0]||null;
 const selectedReview=c.reviews[0]||c.recent||first||c.plans[0]||null;
 const practice=c.manualFocus||c.practice[0]||c.plans.find(s=>s.courseId===PENAL2?.courseId)||first||c.plans[0]||c.recent||null;
 const topicA=first||c.plans[0]||c.recent;
 const topicB=second||c.plans[1]||topicA;
 const due=c.reviewDue.slice(0,3).map(r=>topicLabel(r.courseId,r.topicId)).join(' · ');
 const reviewTarget=due||unitShort(selectedReview);
 const focusA=splitDetails(topicA,'a');
 const focusB=splitDetails(topicB,'b');
 const studyPrompt=first?unitShort(first):topicA?unitShort(topicA):'Elegí una unidad en Materias o Calendario';
 const practicePrompt=practice?unitShort(practice):'Elegí un tema ya trabajado';
 const oralPrompt=practice&&FIRST_UNIT_GUIDE[practice.topicId]?.oral;
 const steps=[];
 const add=(key,kind,min,title,desc,detail)=>steps.push({key,kind,min,title,desc,detail});
 const pause=(key,min)=>steps.push({key,kind:'pause',min,title:'Pausa',desc:'Levantate, hidratate y descansá la atención. No hace falta completar una casilla.'});
 if(mode==='light'){
  add('lr','review',15,'Recuperación activa','Sin mirar: explicá lo que recordás de '+reviewTarget+'.','Anotá hasta tres dudas y comprobá las respuestas.');
  add('ls','new',40,'Tema principal: lectura activa',studyPrompt+'.','Elegí un subtema concreto: '+(focusA||'ubicá requisitos, conceptos y diferencias del programa')+'. Cerrá los apuntes y explicalo con tus palabras.');
  pause('lp',10);
  add('lpra','practice',20,'Práctica oral corta',practicePrompt+'.',oralPrompt||'Hablá 4–6 minutos sin leer; respondé dos preguntas y justificá las diferencias.');
  add('lc','review',15,'Corrección y registro','Compará tus respuestas con el material y anotá errores.','Si completaste una unidad, marcala como hecha en «Materias para hoy» para activar sus repasos.');
  return steps;
 }
 if(phase==='first'){
  add('r1','review',25,c.reviewDue.length?'Repaso de unidades anteriores':'Diagnóstico y activación',c.reviewDue.length?'Recuperá sin leer: '+reviewTarget+'.':'Antes de abrir el apunte, intentá responder qué sabés sobre '+studyPrompt+'.','Escribí 3 preguntas de memoria; comprobá dónde te equivocaste.');
  add('n1','new',55,'Contenido nuevo · primera parte',topicA?unitShort(topicA):'Unidad pendiente de asignar',focusA||'Leé el programa, identificá los conceptos básicos y prepará un mapa de relaciones.');
  pause('p1',10);
  add('n2','new',55,'Contenido nuevo · segunda parte',topicB?unitShort(topicB):'Profundización del tema anterior',focusB||'Avanzá con los requisitos, diferencias y ejemplos del tema anterior. No copies el texto: explicalo.');
  pause('p2',10);
  add('p3','practice',45,'Oral y aplicación',practicePrompt+'.',oralPrompt||'Explicá el tema en voz alta, respondé preguntas comparativas y formulá un ejemplo o caso.');
  add('r2','review',30,'Autocorrección y repaso',c.reviewDue.length?'Contrastá el repaso anterior y revisá tus respuestas.':'Volvé a explicar el tema recién estudiado sin mirar.','Anotá 3 errores importantes y registrá la unidad estudiada para generar próximos repasos.');
 }else if(phase==='middle'){
  add('r1','review',45,'Repaso activo de Penal I',reviewTarget+'.','Explicá conceptos y requisitos sin apuntes; corregí inmediatamente al terminar.');
  add('r3','review',45,'Segunda vuelta y diferencias',unitShort(c.reviews[1]||selectedReview)+'.','Compará institutos y anotá las diferencias que suelen confundirse.');
  pause('p1',10);
  add('n1','new',60,'Penal II o vacíos de Penal I',topicA?unitShort(topicA):'Reforzar el tema de menor dominio',focusA||'Profundizá el subtema necesario antes del examen; consultá los artículos vigentes.');
  pause('p2',10);
  add('p3','practice',60,'Simulacro oral con corrección',practicePrompt+'.',oralPrompt||'Elegí dos bolillas, desarrollalas en voz alta y corregí omisiones, requisitos y ejemplos.');
 }else{
  add('r1','review',50,'Penal II · primera ronda',unitShort(c.reviews[0]||selectedReview)+'.','Definí la figura delictiva, bien jurídico, tipo objetivo/subjetivo y agravantes.');
  add('n1','new',20,'Corregir una laguna puntual',studyPrompt+'.',focusA||'Solo el concepto que no pudiste explicar. No empieces una unidad completa.');
  pause('p1',10);
  add('r3','review',50,'Penal II · segunda ronda',unitShort(c.reviews[1]||c.reviews[0]||selectedReview)+'.','Compará figuras próximas y recordá sus elementos sin mirar.');
  pause('p2',10);
  add('p3','practice',45,'Caso práctico',practicePrompt+'.',practice?.focus||'Identificá hechos, calificación jurídica, elementos del tipo y una conclusión fundada.');
  add('p4','practice',45,'Dos bolillas y autocorrección',practicePrompt+'.','Exponé oralmente dos temas de Penal II, revisá tus errores y anotá los puntos que necesitan otro repaso.');
 }
 return steps;
}
function renderDaily(){
 const day=today(),start=dailyStart(),mode=dailyMode();
 renderTodayFocusPicker();
 const modeFull=el('cycle-daily-full'),modeLight=el('cycle-daily-light');
 for(const [button,name] of [[modeFull,'full'],[modeLight,'light']]){
  const selected=mode===name;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',selected?'true':'false');
 }
 el('cycle-daily-start').value=start;
 el('cycle-daily-notes').value=currentDailyNotes();
 const c=dailyCandidates();
 const breakDay=isVacation(day),examDay=isExam(day),outside=!within(day);
 const stopped=breakDay||examDay||outside;
 const phase=day<'2027-01-16'?'first':day<'2027-02-17'?'middle':'last';
 const selected=currentProgramChoice();
 const official=selected?unitSyllabus(selected.courseId,selected.topicId):null;
 const generated=(!stopped&&official)?makeProgramAgenda(mode,phase,selected):null;
 const stage=stopped?[]:(generated||makeDailyAgenda(mode,phase,c));
 renderProgramMap(stopped?null:selected);
 const allWork=stage.filter(x=>x.kind!=='pause');
 const net=allWork.reduce((sum,x)=>sum+x.min,0);
 const span=stage.reduce((sum,x)=>sum+x.min,0);
 const status=currentDailyChecks();
 const completed=allWork.filter(x=>status[x.key]).length;
 const percent=allWork.length?Math.round(completed*100/allWork.length):0;
 el('cycle-daily-net').textContent=formatDuration(net);
 el('cycle-daily-span').textContent=formatDuration(span);
 el('cycle-daily-count').textContent=completed+' / '+allWork.length;
 el('cycle-daily-percent').textContent=percent+' %';
 el('cycle-daily-bar').style.width=percent+'%';
 el('cycle-daily-heading').textContent=stopped?(breakDay?'Hoy toca descansar':examDay?'Día de examen':'Fuera del período de estudio'):'Tu plan de '+(mode==='light'?'1 h 30 min':'3 h 30 min');
 el('cycle-daily-subtitle').textContent=stopped?'No se asignan actividades de estudio en este día.':'Bloques ordenados desde las '+start+' · '+(mode==='light'?'jornada liviana':'jornada completa')+' · descansos aparte';
 el('cycle-daily-start').disabled=stopped;
 el('cycle-daily-notes').disabled=stopped;
 modeFull.disabled=stopped;modeLight.disabled=stopped;
 const notice=el('cycle-daily-notice');
 notice.hidden=!(stopped||!c.plans.length);
 notice.textContent=breakDay?'Vacaciones del 16 al 26 de enero: no hay tareas programadas.':examDay?'Reservamos la fecha para rendir; no se programan bloques de estudio.':outside?'El ciclo va desde el 3 de diciembre de 2026 hasta el 3 de marzo de 2027.':!c.plans.length?'No hay una unidad asignada en el calendario. Elegí una unidad arriba para generar el temario de estudio.':'';
 const agenda=[];
 let elapsed=0;
 for(const b of stage){
  const time=timeAt(start,elapsed)+' – '+timeAt(start,elapsed+b.min);elapsed+=b.min;
  const isPause=b.kind==='pause',checked=!isPause&&Boolean(status[b.key]);
  agenda.push('<div data-daily-timer-block="'+esc(b.key)+'" data-daily-timer-seconds="'+(b.min*60)+'" class="daily-step '+(isPause?'daily-step-break':'daily-step-work daily-step-'+b.kind)+(checked?' is-checked':'')+'">'+
   (isPause?'<span class="daily-step-break-icon" aria-hidden="true">☕</span>':'<label class="daily-step-check"><input type="checkbox" data-daily-check="'+esc(b.key)+'"'+(checked?' checked':'')+' aria-label="Completar '+esc(b.title)+'"><span aria-hidden="true"></span></label>')+
   '<div class="daily-step-body"><div class="daily-step-top"><span class="daily-step-time">'+time+'</span><span class="daily-step-duration">'+b.min+' min</span></div>'+
   '<strong>'+esc(b.title)+'</strong><p>'+esc(b.desc)+'</p>'+(b.detail?'<small>'+esc(b.detail)+'</small>':'')+
   (b.points?.length?'<ul class="daily-step-program-points">'+b.points.map(p=>'<li>'+esc(p.point)+'</li>').join('')+'</ul>':'')+'</div></div>');
 }
 el('cycle-daily-agenda').dataset.timerScope=day+'|'+mode+'|'+(todaySessionScope()||'plan')+'|'+(selected?'unit:'+selected.courseId+':'+selected.topicId+':tramo'+(selected.trancheIndex||0):'sin-unidad');
 el('cycle-daily-agenda').innerHTML=agenda.length?agenda.join(''):'<div class="cycle-empty">No hay bloques de estudio para completar hoy.</div>';
 const source=selected?[{courseId:selected.courseId,topicId:selected.topicId}]:c.plans;
 const unique=[...new Map(source.map(x=>[x.courseId+':'+x.topicId,x])).values()];
 el('cycle-daily-materials').innerHTML=unique.length?unique.map(s=>'<div class="daily-material-item"><strong>'+esc(unitShort(s))+'</strong><span>'+esc(materialState(s))+'</span></div>').join(''):'<p class="cycle-note">Los apuntes originales están organizados en Drive: Penal I y Penal II → resumenes. Seleccioná una unidad para ver cuál consultar.</p>';
 el('cycle-daily-review-list').innerHTML=c.reviewDue.length?c.reviewDue.slice(0,4).map(r=>'<div class="daily-review-item"><span>'+esc(topicLabel(r.courseId,r.topicId))+'</span><button type="button" data-review-done="'+esc(r.id)+'" class="daily-review-btn">Repasado ✓</button></div>').join(''):'<p class="cycle-note">Los repasos aparecerán acá después de registrar las unidades estudiadas.</p>';
 const labels=source.map(s=>s.courseId===PENAL?.courseId?'Penal I':s.courseId===PENAL2?.courseId?'Penal II':courseLabel(s.courseId));
 const courses=[...new Set(labels)];
 const focusText=courses.length?courses.join(' + '):'Consolidación y recuperación';
 if(!stopped)el('cycle-daily-subtitle').textContent=(selected?topicLabel(selected.courseId,selected.topicId)+' · tramo '+((Number(selected.trancheIndex)||0)+1):focusText)+' · '+start+' · '+(mode==='light'?'90':'210')+' min efectivos + pausas';
}

function renderHome(){
 const done=data.sessions.filter(s=>s.done).length;
 const p=progress();
 const reviewsDue=data.reviews.filter(r=>!r.done&&r.date<=today()).length;
 const daysToPenalI=Math.max(0,Math.ceil((fromISO(EXAM_DATE)-fromISO(today()))/86400000));
 const daysToPenalII=Math.max(0,Math.ceil((fromISO(EXAM2_DATE)-fromISO(today()))/86400000));
 const available=dateRange(today()>data.start?today():data.start,data.end).length;
 const sessions=sortSessions(data.sessions.filter(s=>s.date===today()));
 el('cycle-summary').innerHTML=[
  ['Materias',data.courses.length],['Temas dominados',p.mastered+' / '+p.total],['Bloques cumplidos',done+' / '+data.sessions.length],['Repasos pendientes',reviewsDue]
 ].map(x=>'<article class="cycle-metric"><span>'+x[0]+'</span><strong>'+x[1]+'</strong></article>').join('');
 el('cycle-period-name').textContent='Penal I: 16 feb. 2027 · Penal II: 3 mar. 2027';
 el('cycle-days-remaining').textContent=(daysToPenalI?'Penal I en '+daysToPenalI+' días · ':'Penal I: fecha alcanzada · ')+
   'Penal II en '+daysToPenalII+' días · '+available+' días disponibles para estudiar';
 const manual=todayFocus();
 el('cycle-today-list').innerHTML=isVacation(today())?'<div class="cycle-break-notice">Vacaciones · descanso del 16 al 26 de enero. Hoy no hay bloques de estudio.</div>':isExam(today())?'<div class="cycle-break-notice">Hoy es día de examen. No se programaron bloques.</div>':manual?
 '<div class="daily-focus-active"><strong>Unidad prioritaria elegida</strong><span>'+esc(courseLabel(manual.courseId)+' · '+topicLabel(manual.courseId,manual.topicId))+'</span><button type="button" class="cycle-primary" data-today-studied="1">Registrar unidad estudiada</button><small>El calendario original sigue guardado. Si completás esta unidad, se generan repasos.</small></div>'+
 (sessions.length?'<details class="daily-original-plan"><summary>Ver tareas originales de hoy ('+sessions.length+')</summary>'+sessions.map(sessionItem).join('')+'</details>':''):sessions.length?sessions.map(sessionItem).join(''):'<div class="cycle-empty">No hay bloques programados para hoy. Podés usar el día para recuperar temas o descansar.</div>';
 el('cycle-next-reviews').innerHTML=reviewsDue?'<strong>'+reviewsDue+' repaso'+(reviewsDue>1?'s':'')+' por hacer</strong><p>Podés resolverlos desde la pestaña Repasos.</p>':'<strong>Sin repasos atrasados</strong><p>Cuando estudies un tema, se programarán repasos a 1, 3 y 7 días.</p>';
 renderDaily();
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
  const valid=allowedStudyDay(date),vacation=isVacation(date),exam=isExam(date);
  const selected=date===selectedDate;
  const classes='cycle-day'+(!within(date)?' outside':'')+(vacation?' vacation':'')+(exam?' exam':'')+(list.length?' has-blocks':'')+(list.length&&done===list.length?' complete':'')+(selected?' selected':'')+(date===today()?' is-today':'');
  const examLabel=date===EXAM_DATE?'Penal I':date===EXAM2_DATE?'Penal II':'';
  const status=vacation?'Vacaciones':exam?examLabel:list.length?done+'/'+list.length+' bloques':'';
  cells.push('<button type="button" data-cycle-day="'+date+'" class="'+classes+'" '+(!valid?'disabled':'')+' aria-label="'+pretty(date)+(vacation?', vacaciones':exam?', examen '+examLabel:list.length?', '+done+' de '+list.length+' bloques terminados':'')+'"><strong>'+day+'</strong><span>'+status+'</span></button>');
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
 const filter=el('cycle-course-filter'),previous=filter.value;
 filter.innerHTML=data.courses.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 filter.value=data.courses.some(c=>c.id===previous)?previous:(data.courses[0]?.id||'');
 el('cycle-courses').innerHTML=data.courses.length?data.courses.filter(c=>c.id===filter.value).map(c=>{
  const count=c.topics.filter(t=>t.status==='dominada').length;
  return '<article class="cycle-course"><div class="cycle-course-top"><div><h3>'+esc(c.name)+'</h3><p>'+count+' / '+c.topics.length+' temas dominados</p></div><button type="button" class="cycle-subtle-danger" data-course-remove="'+esc(c.id)+'">Eliminar materia</button></div>'+
   '<div class="cycle-exam-field"><label>Fecha de examen (opcional) <input type="date" data-exam-date="'+esc(c.id)+'" value="'+esc(c.exam||'')+'"></label></div>'+
   '<div class="cycle-topic-list">'+(c.topics.length?c.topics.map(t=>'<div class="cycle-topic"><div class="cycle-topic-text"><span class="cycle-topic-title">'+esc(t.title)+'</span>'+(t.details?'<small>'+esc(t.details)+(t.pages?' · Programa, pág. '+esc(t.pages):'')+'</small>':'')+'</div><select aria-label="Estado del tema" data-topic-status="'+esc(c.id)+'/'+esc(t.id)+'">'+LEVELS.map(l=>'<option value="'+l+'" '+(t.status===l?'selected':'')+'>'+l+'</option>').join('')+'</select><button type="button" class="cycle-topic-studied" data-topic-studied="'+esc(c.id)+'/'+esc(t.id)+'" title="Registrar estudio y crear repasos">Estudié hoy</button><button type="button" class="cycle-icon-btn" data-topic-remove="'+esc(c.id)+'/'+esc(t.id)+'" aria-label="Eliminar tema">×</button></div>').join(''):'<div class="cycle-empty">Agregá los temas o unidades de esta materia.</div>')+'</div>'+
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
function oralPool(){
 const selected=el('cycle-oral-course')?.value;
 return allTopics().filter(x=>!selected||x.course.id===selected);
}
function drawOralPair(pool){
 const shuffled=pool.slice();
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
 return shuffled.slice(0,Math.min(2,shuffled.length));
}
function renderOral(){
 const selector=el('cycle-oral-course');
 const prev=selector.value;
 const candidates=data.courses.filter(c=>c.topics.length);
 selector.innerHTML=candidates.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 const chosen=candidates.some(x=>x.id===prev)?prev:(candidates.some(x=>x.id===PENAL?.courseId)?PENAL.courseId:candidates[0]?.id||'');
 selector.value=chosen;
 const pool=oralPool();
 el('cycle-oral-count').textContent=pool.length+' unidades o temas disponibles';
 if(!pool.length){el('cycle-oral-card').innerHTML='<div class="cycle-empty">Agregá materias y temas para usar el bolillero oral.</div>';return}
 if(!Array.isArray(oral)||oral.length!==Math.min(2,pool.length)||oral.some(x=>!topic(x.course.id,x.topic.id)||x.course.id!==chosen))oral=drawOralPair(pool);
 const items=oral.map((item,i)=>'<div class="cycle-oral-unit"><span>Bolilla '+(i+1)+'</span><p class="cycle-eyebrow">'+esc(item.course.name)+'</p><h3>'+esc(item.topic.title)+'</h3><small>'+esc(item.topic.details||'Explicá el concepto, los requisitos y un ejemplo.')+'</small><button type="button" class="cycle-secondary" data-topic-studied="'+esc(item.course.id)+'/'+esc(item.topic.id)+'">Estudié esta unidad</button></div>').join('');
 el('cycle-oral-card').innerHTML='<p class="cycle-eyebrow">Simulación de mesa oral · dos bolillas</p><div class="cycle-oral-pair">'+items+'</div><p>Explicá cada bolilla en voz alta, sin mirar el material. Después revisá los subtemas del programa oficial.</p><div class="cycle-oral-actions"><button type="button" class="cycle-primary" id="cycle-oral-next">Sacar dos nuevas bolillas</button></div>';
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
  let date=plusDays(day,gap);
  while(isVacation(date))date=plusDays(date,1);
  if(!allowedStudyDay(date)||date>=(course(cid)?.exam||data.end))continue;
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
 const addedId=uid();
 data.courses.push({id:addedId,name,exam:el('cycle-course-exam').value||'',topics:[]});
 el('cycle-course-filter').value=addedId;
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
 if(!allowedStudyDay(date)){alert('Este día está fuera del plan, es de vacaciones o corresponde a un examen. Elegí otro día.');return}
 if(!topic(cid,tid)){alert('Elegí una materia y un tema.');return}
 if(course(cid)?.exam&&date>=course(cid).exam){alert('No se pueden programar temas en la fecha del examen de esta materia ni después.');return}
 const minutes=Math.max(5,Math.min(240,Number(el('cycle-plan-minutes').value)||40));
 data.sessions.push({id:uid(),created:Date.now(),date,courseId:cid,topicId:tid,type:el('cycle-plan-type').value,minutes,done:false});
 selectedDate=date;calendarCursor=monthAnchor(date);
 persist();renderAll();
});
el('cycle-today-course').addEventListener('change',()=>fillTodayUnitOptions());
el('cycle-today-topic').addEventListener('change',()=>fillTodayTrancheOptions(0));
el('cycle-today-apply').addEventListener('click',()=>{
 const cid=el('cycle-today-course').value,tid=el('cycle-today-topic').value;
 if(!allowedStudyDay(today())||!topic(cid,tid))return;
 if(course(cid)?.exam&&today()>=course(cid).exam){alert('El examen de esta materia ya pasó.');return;}
 if(!data.dailyFocus)data.dailyFocus={};
 const trancheIndex=Number(el('cycle-today-tranche').value)||0;
 data.dailyFocus[today()]={courseId:cid,topicId:tid,trancheIndex};
 persist();renderAll();
});
el('cycle-today-restore').addEventListener('click',()=>{
 if(data.dailyFocus)delete data.dailyFocus[today()];
 persist();renderAll();
});
el('cycle-daily-notes').addEventListener('input',event=>{
 if(!data.dailyNotes)data.dailyNotes={};
 const scope=todaySessionScope(),note=String(event.target.value||'').slice(0,1800);
 if(scope){
  if(!data.dailyFocusNotes)data.dailyFocusNotes={};
  if(!data.dailyFocusNotes[today()])data.dailyFocusNotes[today()]={};
  data.dailyFocusNotes[today()][scope]=note;
 }else data.dailyNotes[today()]=note;
 const ok=persist();
 el('cycle-daily-notes-status').textContent=ok?'Guardado automáticamente.':'No se pudo guardar.';
});
el('cycle-daily-start').addEventListener('change',event=>{
 const val=event.target.value;
 if(!validDailyStart(val))return;
 data.dailyStart=val;persist();renderDaily();
});
document.querySelectorAll('[data-daily-mode]').forEach(button=>button.addEventListener('click',()=>{
 if(!data.dailyModes)data.dailyModes={};
 data.dailyModes[today()]=button.dataset.dailyMode;
 persist();renderDaily();
}));
el('cycle-plan-subject').addEventListener('change',fillTopics);
el('cycle-course-filter').addEventListener('change',renderCourses);
el('cycle-oral-course').addEventListener('change',()=>{oral=null;renderOral()});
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
 if(t.matches('input[data-daily-check]')){
  const date=today(),focusKey=todaySessionScope();
  if(focusKey){
   if(!data.dailyFocusChecks)data.dailyFocusChecks={};
   if(!data.dailyFocusChecks[date])data.dailyFocusChecks[date]={};
   if(!data.dailyFocusChecks[date][focusKey])data.dailyFocusChecks[date][focusKey]={};
   data.dailyFocusChecks[date][focusKey][t.dataset.dailyCheck]=t.checked;
  }else{
   if(!data.dailyChecks)data.dailyChecks={};
   if(!data.dailyChecks[date])data.dailyChecks[date]={};
   data.dailyChecks[date][t.dataset.dailyCheck]=t.checked;
  }
  persist();renderDaily();return;
 }
 if(t.matches('input[data-session-toggle]')){
  const s=data.sessions.find(x=>x.id===t.dataset.sessionToggle);
  if(s){
   s.done=t.checked;persist();
   if(t.checked&&s.type==='Estudio'&&s.date<=today()){studiedTopic(s.courseId,s.topicId);}
   else renderAll();
  }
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
 if(btn.dataset.todayStudied){const focus=todayFocus();if(focus)studiedTopic(focus.courseId,focus.topicId);return}
 if(btn.dataset.cycleDay){selectedDate=btn.dataset.cycleDay;renderCalendar();return}
 if(btn.id==='cycle-calendar-prev'){calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);renderCalendar();return}
 if(btn.id==='cycle-calendar-next'){calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);renderCalendar();return}
 if(btn.id==='cycle-calendar-today'){calendarCursor=monthAnchor(today());selectedDate=allowedStudyDay(today())?today():data.start;renderCalendar();return}
 if(btn.dataset.sessionRemove){data.sessions=data.sessions.filter(s=>s.id!==btn.dataset.sessionRemove);persist();renderAll();return}
 if(btn.dataset.topicStudied){const [cid,tid]=btn.dataset.topicStudied.split('/');studiedTopic(cid,tid);return}
 if(btn.dataset.topicRemove){const [cid,tid]=btn.dataset.topicRemove.split('/');removeTopic(cid,tid);return}
 if(btn.dataset.courseRemove){removeCourse(btn.dataset.courseRemove);return}
 if(btn.dataset.reviewDone){const r=data.reviews.find(r=>r.id===btn.dataset.reviewDone);if(r){r.done=true;persist();renderAll()}return}
 if(btn.id==='cycle-oral-next'){oral=null;renderOral();return}
 if(btn.dataset.cycleJump){setView(btn.dataset.cycleJump);return}
 if(btn.id==='cycle-export'){showBackup();return}
 if(btn.id==='cycle-reset'){
  if(!confirm('¿Reiniciar el ciclo actual? Las materias, bloques y repasos nuevos se borrarán. Los datos de noviembre, Gimnasio y Alimentación quedan intactos.'))return;
  data=initCycle();data.penalPresetApplied=true;data.penal2PresetApplied=true;persist();oral=null;selectedDate=today();calendarCursor=monthAnchor(today());el('cycle-period-start').value=data.start;el('cycle-period-end').value=data.end;renderAll();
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