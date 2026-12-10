/* Nico Hub: cronómetros por bloque y música con el reproductor oficial de Spotify.
   No requiere conexión de cuenta ni controla el playback de Spotify. */
(function(){
'use strict';
const agenda=document.getElementById('cycle-daily-agenda');
if(!agenda)return;
const KEY='nico-hub-study-timers-v1';
const SPOTIFY_KEY='nico-hub-study-spotify-v1';
const DEFAULT_SPOTIFY='https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ';
let timers={};
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved&&typeof saved==='object'&&!Array.isArray(saved))timers=saved}catch(e){}
function saveTimers(){try{localStorage.setItem(KEY,JSON.stringify(timers))}catch(e){}}
const fmt=t=>{t=Math.max(0,Math.ceil(Number(t)||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
function timerKey(step){return (agenda.dataset.timerScope||'daily')+'|'+step.dataset.dailyTimerBlock}
function initialDuration(step){return Math.max(1,Number(step.dataset.dailyTimerSeconds)||60)}
function getTimer(step){
 const key=timerKey(step),duration=initialDuration(step);
 const saved=timers[key];
 if(!saved||saved.duration!==duration||!Number.isFinite(saved.remaining)){
  timers[key]={duration,remaining:duration,running:false,startedAt:null};
 }
 return timers[key];
}
function remaining(s){
 if(!s.running)return Math.max(0,s.remaining);
 return Math.max(0,Math.ceil(s.remaining-Math.max(0,Date.now()-s.startedAt)/1000));
}
function ring(){
 try{
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
  const ctx=new Ctx(),osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type='sine';osc.frequency.value=740;gain.gain.value=0.045;
  osc.connect(gain);gain.connect(ctx.destination);
  osc.start();osc.stop(ctx.currentTime+0.24);
  osc.onended=()=>ctx.close();
 }catch(e){}
}
function finishExpired(){
 let any=false,visibleEnded=false;
 const visible=(agenda.dataset.timerScope||'daily')+'|';
 for(const [key,s] of Object.entries(timers)){
  if(s.running&&remaining(s)===0){
   s.running=false;s.remaining=0;s.startedAt=null;any=true;
   if(key.startsWith(visible))visibleEnded=true;
  }
 }
 if(any)saveTimers();
 if(visibleEnded)ring();
}
function ensureControls(){
 for(const step of agenda.querySelectorAll('[data-daily-timer-block]')){
  const body=step.querySelector('.daily-step-body');if(!body||body.querySelector('.daily-timer-controls'))continue;
  const controls=document.createElement('div');
  controls.className='daily-timer-controls';
  controls.innerHTML='<span class="daily-timer-clock" data-timer-clock aria-live="off">00:00</span>'+
   '<button type="button" class="daily-timer-start" data-timer-action="toggle">Iniciar</button>'+
   '<button type="button" class="daily-timer-reset" data-timer-action="reset">Reiniciar</button>'+
   '<button type="button" class="daily-timer-music" data-timer-action="music">♫ Música</button>'+
   '<small class="daily-timer-message" data-timer-message></small>';
  body.appendChild(controls);
 }
 refreshClocks();
}
function refreshClocks(){
 finishExpired();
 for(const step of agenda.querySelectorAll('[data-daily-timer-block]')){
  const state=getTimer(step),rem=remaining(state);
  const display=step.querySelector('[data-timer-clock]'),main=step.querySelector('[data-timer-action="toggle"]');
  const message=step.querySelector('[data-timer-message]');
  if(display)display.textContent=fmt(rem);
  if(main){
   main.textContent=state.running?'Pausar':rem===0?'Reiniciar':rem===state.duration?'Iniciar':'Reanudar';
   main.setAttribute('aria-label',main.textContent+' cronómetro: '+step.querySelector('.daily-step-body>strong')?.textContent);
  }
  step.classList.toggle('timer-running',Boolean(state.running));
  step.classList.toggle('timer-ended',!state.running&&rem===0);
  if(message)message.textContent=!state.running&&rem===0?'Tiempo cumplido · marcá el bloque cuando hayas terminado.':'';
 }
}
function pauseOtherTimers(except){
 for(const [key,s] of Object.entries(timers)){
  if(key===except||!s.running)continue;
  s.remaining=remaining(s);s.running=false;s.startedAt=null;
 }
}
agenda.addEventListener('click',event=>{
 const button=event.target.closest('button[data-timer-action]');if(!button)return;
 if(button.dataset.timerAction==='music'){
  document.getElementById('cycle-spotify-frame')?.scrollIntoView({behavior:'smooth',block:'center'});
  return;
 }
 const step=button.closest('[data-daily-timer-block]');if(!step)return;
 const key=timerKey(step),s=getTimer(step);
 if(button.dataset.timerAction==='reset'){
  s.running=false;s.remaining=s.duration;s.startedAt=null;
 }else if(s.running){
  s.remaining=remaining(s);s.running=false;s.startedAt=null;
 }else{
  if(remaining(s)===0)s.remaining=s.duration;
  pauseOtherTimers(key);
  s.running=true;s.startedAt=Date.now();
 }
 saveTimers();refreshClocks();
});
const obs=new MutationObserver(()=>ensureControls());
obs.observe(agenda,{childList:true});
ensureControls();
setInterval(refreshClocks,600);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshClocks()});
/* Spotify: only safe official share URLs; never accept HTML, javascript: or other hosts. */
const spotifyForm=document.getElementById('cycle-spotify-form');
const spotifyInput=document.getElementById('cycle-spotify-url');
const spotifyFrame=document.getElementById('cycle-spotify-frame');
const spotifyStatus=document.getElementById('cycle-spotify-status');
const spotifyOpen=document.getElementById('cycle-spotify-open');
function normalizeSpotify(raw){
 try{
  const u=new URL(String(raw).trim());
  if(u.protocol!=='https:'||u.hostname!=='open.spotify.com')return null;
  let parts=u.pathname.split('/').filter(Boolean);
  if(parts[0]?.startsWith('intl-'))parts.shift();
  if(parts[0]==='embed')parts.shift();
  const type=parts[0],id=parts[1];
  if(!['track','playlist','album','artist','show','episode'].includes(type)||!/^[a-zA-Z0-9]{22}$/.test(id||''))return null;
  return {url:'https://open.spotify.com/'+type+'/'+id,embed:'https://open.spotify.com/embed/'+type+'/'+id};
 }catch(e){return null}
}
function setSpotify(url,persist){
 const parsed=normalizeSpotify(url);
 if(!parsed){spotifyStatus.textContent='Pegá un enlace válido de Spotify: canción, álbum o playlist de open.spotify.com.';return false}
 spotifyInput.value=parsed.url;
 if(spotifyFrame.getAttribute('src')!==parsed.embed)spotifyFrame.setAttribute('src',parsed.embed);
 spotifyOpen.href=parsed.url;
 spotifyStatus.textContent='Guardado. Presioná ▶ dentro de Spotify para escuchar. La reproducción depende de Spotify y de tu sesión.';
 if(persist){try{localStorage.setItem(SPOTIFY_KEY,parsed.url)}catch(e){}}
 return true;
}
let existing='';try{existing=localStorage.getItem(SPOTIFY_KEY)||''}catch(e){}
setSpotify(normalizeSpotify(existing)?existing:DEFAULT_SPOTIFY,false);
spotifyForm.addEventListener('submit',event=>{
 event.preventDefault();setSpotify(spotifyInput.value,true);
});
document.getElementById('cycle-spotify-default').addEventListener('click',()=>setSpotify(DEFAULT_SPOTIFY,true));
})();