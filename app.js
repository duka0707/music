const $ = id => document.getElementById(id);
const shapes = {
  play:'<path fill="currentColor" stroke="none" d="M6 3.8a1 1 0 0 1 1.5-.8l13 8.2a1 1 0 0 1 0 1.6L7.5 21a1 1 0 0 1-1.5-.8z"/>',
  pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  prev:'<path d="M5 5v14"/><path fill="currentColor" d="m18 5-10 7 10 7z"/>',
  next:'<path d="M19 5v14"/><path fill="currentColor" d="m6 5 10 7-10 7z"/>',
};
function icon(el,name){el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const audio=$('audio'), lines=$('lines');
let lyrics=[
 'Тише воды — там, где спит рассвет (тише)',
 'Только ветер знает дорогу домой',
 'Над озером меркнет последний огонь (вдали)',
 'И небо спускается к самой воде',
 'Выше облаков разливается свет',
 'Эхо наших слов затихает в ночи',
 'Тише воды — там, где спит рассвет (тише)',
 'До утра этот свет сохрани.'
];
function updateClock(){
 const now=new Date();
 $('clock').textContent=now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 $('day').textContent=now.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'});
}
updateClock();setInterval(updateClock,15000);
let active=-1;
const pad=n=>String(n).padStart(2,'0');
const format=(n,p=false)=>(p?pad(Math.floor(n/60)):Math.floor(n/60))+':'+pad(Math.floor(n%60));
const length=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:0;
function selectWidgets(){
 const variants=[null,'progressWidgets','timeWidgets'];
 let selected=Math.floor(Math.random()*variants.length);
 try{
  const previous=sessionStorage.getItem('efir-widget-pair');
  if(previous!==null)selected=(Number(previous)+1)%variants.length;
  sessionStorage.setItem('efir-widget-pair',String(selected));
 }catch{/* Storage can be unavailable in private browsing. */}
 const template=$(variants[selected]);
 if(template)document.querySelector('.widgets').replaceChildren(template.content.cloneNode(true));
}
selectWidgets();
const widgetValues=Object.fromEntries(Array.from(document.querySelectorAll('.widgets [data-value]'),el=>[el.dataset.value,el]));
const widgetProgress=document.querySelector('.widgets progress');
function updateWidgets(index,fraction,remaining){
 if(widgetProgress){
  widgetProgress.value=fraction*100;
  widgetValues.percent.textContent=Math.floor(fraction*100)+'%';
  widgetValues.line.textContent=pad(index+1);
  widgetValues.total.textContent='из '+lyrics.length;
 }
 if(widgetValues.remaining){
  widgetValues.remaining.textContent=format(remaining);
  widgetValues.state.textContent=audio.paused?'Пауза':'Играет';
 }
}
function jump(i){if(length())audio.currentTime=Math.max(0,Math.min(lyrics.length-1,i))*length()/lyrics.length;refresh()}
function buildLines(){
 lines.replaceChildren();
 lyrics.forEach((line,i)=>{
  const el=document.createElement('button');
  el.className='line';
  for(const part of line.split(/(\([^()]*\))/g)){
   if(part.startsWith('(')&&part.endsWith(')')){
    const accent=document.createElement('span');
    accent.className='accent';accent.textContent=part;el.append(accent);
   }else{el.append(document.createTextNode(part))}
  }
  el.onclick=()=>jump(i);lines.append(el);
 });
 active=-1;refresh();
}
function position(){
 const el=lines.children[active];if(el){
  lines.parentElement.style.setProperty('--active-height',el.offsetHeight+'px');
  const offset=Math.max(0,lines.parentElement.clientHeight*.46-el.offsetHeight/2);
  lines.style.transform='translateY('+(offset-el.offsetTop)+'px)';
 }
}
function refresh(){
 const d=length(),t=audio.currentTime||0,frac=d?t/d:0;
 $('time').textContent=format(t);$('duration').textContent='−'+format(Math.max(0,d-t));$('seek').value=frac*1000;
 $('elapsed').textContent=[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(pad).join(':');
 $('seek').style.setProperty('--progress',frac*100+'%');
 const i=Math.min(lyrics.length-1,Math.floor(frac*lyrics.length));
 updateWidgets(i,frac,Math.max(0,d-t));
 if(i!==active){lines.children[active]?.classList.remove('active');active=i;lines.children[i]?.classList.add('active');position()}
}
let timer;
function message(s){$('status').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',3800)}
function playState(){refresh();document.body.classList.toggle('playing',!audio.paused);icon($('play'),audio.paused?'play':'pause');$('play').ariaLabel=audio.paused?'Воспроизвести':'Пауза'}
audio.onloadedmetadata=buildLines;audio.ontimeupdate=refresh;audio.onplay=audio.onpause=playState;
audio.onerror=()=>message('Не удалось прочитать аудио. Выберите другой файл.');
$('play').onclick=async()=>{try{if(audio.paused)await audio.play();else audio.pause()}catch{message('Не удалось воспроизвести аудио. Проверьте файл.')}};
$('seek').oninput=e=>{if(length())audio.currentTime=e.target.value/1000*length();refresh()};
$('prev').onclick=()=>jump(active-1);$('next').onclick=()=>jump(active+1);
$('loop').onclick=()=>{audio.loop=!audio.loop;$('loop').setAttribute('aria-pressed',audio.loop)};
$('mute').onclick=()=>{audio.muted=!audio.muted;$('mute').setAttribute('aria-pressed',audio.muted)};
if(!document.fullscreenEnabled)$('screen').style.display='none';
$('screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{message('Полный экран недоступен')}};
let fileDetails={
 title:document.querySelector('[data-title]').textContent,
 artist:document.querySelector('[data-artist]').textContent
};
let customDetails=null;
function showDetails(){
 const {title,artist}=customDetails || fileDetails;
 document.querySelectorAll('[data-title]').forEach(label=>label.textContent=title);
 document.querySelectorAll('[data-artist]').forEach(label=>label.textContent=artist);
}
let db;
const ready=new Promise(resolve=>{
 try{
 const req=indexedDB.open('efir-studio',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('materials');
 req.onerror=()=>resolve();
 req.onsuccess=()=>{db=req.result;const store=db.transaction('materials').objectStore('materials');const cursor=store.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){apply(c.key,c.value);c.continue()}else resolve()};cursor.onerror=()=>resolve()};
 }catch{resolve()}
});
function apply(key,value){
 if(key==='details'){customDetails=value;showDetails();return}
 if(key==='text'){lyrics=value;buildLines();return}
 const el=key==='photo'?$('cover'):audio;
 if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);
 el.src=URL.createObjectURL(value);
 if(key==='audio'){
  audio.load();
  fileDetails={title:value.name.replace(/\.[^.]+$/,'')||'Мой трек',artist:'Своя музыка'};
  showDetails();
  playState();
 }
}
async function save(key,value){
 await ready;
 if(key==='audio')customDetails=null;
 apply(key,value);
 try{
  const tx=db.transaction('materials','readwrite');
  const store=tx.objectStore('materials');
  if(key==='audio')store.delete('details');
  store.put(value,key);
  tx.onabort=()=>message('Материал доступен до закрытия страницы.');
 }catch{message('Материал доступен до закрытия страницы.')}
}
$('settingsBtn').onclick=()=>$('settings').showModal();
$('closeSettings').onclick=()=>$('settings').close();
$('changeTrack').onclick=()=>$('audioFile').click();
$('changeCover').onclick=()=>$('photoFile').click();
for(const key of ['audio','photo']){
 const input=$(key+'File');$(key+'Btn').onclick=()=>{$('settings').close();input.click()};
 input.onchange=()=>{const file=input.files[0];if(file)save(key,file);input.value=''};
}
$('detailsBtn').onclick=async()=>{
 await ready;
 const current=customDetails || fileDetails;
 $('trackTitle').value=current.title;
 $('trackArtist').value=current.artist;
 $('trackTitle').setCustomValidity('');
 $('settings').close();
 $('details').showModal();
};
$('cancelDetails').onclick=()=>$('details').close();
$('trackTitle').oninput=()=>$('trackTitle').setCustomValidity('');
$('detailsForm').onsubmit=event=>{
 event.preventDefault();
 const title=$('trackTitle').value.trim();
 if(!title){
  $('trackTitle').setCustomValidity('Введите название трека');
  $('trackTitle').reportValidity();
  return;
 }
 save('details',{title,artist:$('trackArtist').value.trim()});
 $('details').close();
};
$('textBtn').onclick=async()=>{if($('settings').open)$('settings').close();await ready;$('draft').value=lyrics.join('\n');$('editor').showModal()};
$('cancel').onclick=()=>$('editor').close();
$('editor').querySelector('form').onsubmit=e=>{e.preventDefault();const value=$('draft').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!value.length){$('draft').focus();return}save('text',value);$('editor').close()};
buildLines();window.addEventListener('resize',position);
