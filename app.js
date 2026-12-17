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
const cover=$('cover');
function updateCoverColors(){
 const canvas=document.createElement('canvas');
 canvas.width=32;
 canvas.height=32;
 const context=canvas.getContext('2d');
 let dominant;
 if(context && cover.naturalWidth){
  try{
   context.drawImage(cover,0,0,32,32);
   const pixels=context.getImageData(0,0,32,32).data;
   const groups=new Map();
   for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2],alpha=pixels[i+3]/255;
    if(alpha===0)continue;
    const key=((r>>6)<<4)|((g>>6)<<2)|(b>>6);
    const group=groups.get(key) || {weight:0,r:0,g:0,b:0};
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    const weight=alpha*(1+chroma/128);
    group.weight+=weight;
    group.r+=r*weight;
    group.g+=g*weight;
    group.b+=b*weight;
    groups.set(key,group);
    if(!dominant || group.weight>dominant.weight)dominant=group;
   }
  }catch{/* A browser may restrict canvas access for local files. */}
 }
 const root=document.documentElement.style;
 if(dominant){
  const channels=[dominant.r,dominant.g,dominant.b].map(sum=>sum/dominant.weight);
  const tint=(scale,base)=>'rgb('+channels.map(value=>Math.round(value*scale+base)).join(',')+')';
  root.setProperty('--cover-glow',tint(.38,8));
  root.setProperty('--cover-base',tint(.16,4));
 }else{
  root.removeProperty('--cover-glow');
  root.removeProperty('--cover-base');
 }
 document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--cover-base').trim();
}
cover.addEventListener('load',updateCoverColors);
cover.addEventListener('error',updateCoverColors);
if(cover.complete)updateCoverColors();
let lyrics=[
 '[00:00.00] Тише воды — там, где спит рассвет (тише)',
 '[00:05.50] Только ветер знает дорогу домой',
 '[00:12.00] Над озером меркнет последний огонь (вдали)',
 '[00:19.50] И небо спускается к самой воде',
 '[00:28.00] Выше облаков разливается свет',
 '[00:35.00] Эхо наших слов затихает в ночи',
 '[00:42.50] Тише воды — там, где спит рассвет (тише)',
 '[00:50.00] До утра этот свет сохрани.'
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
const timePrefix=/^\[(\d+):([0-5]\d)(?:[.,](\d{1,3}))?\]\s*/;
function stampTime(seconds){
 const ticks=Math.floor(seconds*100);
 return pad(Math.floor(ticks/6000))+':'+pad(Math.floor(ticks/100)%60)+'.'+pad(ticks%100);
}
function parseCues(rows,validate=false){
 const duration=length();
 const timed=rows.some(row=>/^\[\d+:/.test(row));
 let previous=-1;
 return rows.map((row,index)=>{
  const match=row.match(timePrefix);
  if(match){
   const start=Number(match[1])*60+Number(match[2])+Number('0.'+(match[3]||0));
   const text=row.slice(match[0].length).trim();
   if(validate && (!text || start<=previous || !Number.isFinite(start))){
    throw new Error('Строка '+(index+1)+': добавь текст и укажи время позже предыдущей метки.');
   }
   previous=start;
   return {start,text};
  }
  if(validate && timed)throw new Error('Строка '+(index+1)+': укажи метку в формате [00:12.50].');
  const start=index>0 && !duration ? Infinity : index*duration/rows.length;
  return {start,text:row};
 });
}
let cues=[];
let cueTimer;
function jump(index){
 const cue=cues[Math.max(0,Math.min(cues.length-1,index))];
 if(cue && length())audio.currentTime=Math.min(length(),cue.start);
 refresh();
}
function buildLines(){
 lines.replaceChildren();
 cues=parseCues(lyrics);
 cues.forEach(({text:line},i)=>{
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
 active=-2;refresh();
}
function position(){
 const el=lines.children[Math.max(0,active)];if(el){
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
 if($('editor').open)$('previewTime').value=stampTime(t);
 let low=0,high=cues.length;
 while(low<high){
  const mid=Math.floor((low+high)/2);
  if(cues[mid].start<=t)low=mid+1;
  else high=mid;
 }
 const i=low-1;
 clearTimeout(cueTimer);
 if(!audio.paused && cues[low] && cues[low].start<=d){
  cueTimer=setTimeout(refresh,Math.max(25,(cues[low].start-t)*1000/audio.playbackRate));
 }
 updateWidgets(i,frac,Math.max(0,d-t));
 if(i!==active){lines.children[active]?.classList.remove('active');active=i;lines.children[i]?.classList.add('active');position()}
}
let timer;
function message(s){$('status').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',3800)}
function playState(){$('previewPlay').textContent=audio.paused?'Слушать':'Пауза';refresh();document.body.classList.toggle('playing',!audio.paused);icon($('play'),audio.paused?'play':'pause');$('play').ariaLabel=audio.paused?'Воспроизвести':'Пауза'}
audio.onseeked=audio.onratechange=refresh;audio.onloadedmetadata=buildLines;audio.ontimeupdate=refresh;audio.onplay=audio.onpause=playState;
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
function audioBlob(file){
 // Let the media decoder inspect files with generic or missing type information.
 return file.type==='application/octet-stream' ? file.slice(0,file.size,'') : file;
}
let pendingAudio=null;
function chooseAudio(file){
 if(pendingAudio)pendingAudio();
 const probe=document.createElement('audio');
 const url=URL.createObjectURL(audioBlob(file));
 function cleanup(){
  probe.onloadedmetadata=null;
  probe.onerror=null;
  probe.removeAttribute('src');
  probe.load();
  URL.revokeObjectURL(url);
  pendingAudio=null;
 }
 pendingAudio=cleanup;
 probe.preload='metadata';
 probe.onloadedmetadata=()=>{
  cleanup();
  save('audio',file);
 };
 probe.onerror=()=>{
  cleanup();
  message('Браузер не смог открыть этот файл. Выбери другую аудиозапись.');
 };
 probe.src=url;
 probe.load();
}
function apply(key,value){
 if(key==='details'){customDetails=value;showDetails();return}
 if(key==='text'){lyrics=value;buildLines();return}
 const el=key==='photo'?$('cover'):audio;
 if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);
 el.src=URL.createObjectURL(key==='audio'?audioBlob(value):value);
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
 input.onchange=()=>{
  const file=input.files[0];
  input.value='';
  if(!file)return;
  if(key==='audio')chooseAudio(file);
  else save(key,file);
 };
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
const draft=$('draft');
$('textBtn').onclick=async()=>{
 $('settings').close();
 await ready;
 draft.value=lyrics.join('\n');
 draft.setCustomValidity('');
 draft.setSelectionRange(0,0);
 $('editor').showModal();
 refresh();
};
$('previewPlay').onclick=()=>$('play').click();
$('stamp').onclick=()=>{
 const pos=draft.selectionStart;
 const start=pos===0?0:draft.value.lastIndexOf('\n',pos-1)+1;
 const next=draft.value.indexOf('\n',pos);
 const end=next<0?draft.value.length:next;
 const line=draft.value.slice(start,end).trimStart().replace(timePrefix,'');
 const stamped='['+stampTime(audio.currentTime||0)+'] '+line;
 draft.setRangeText(stamped,start,end,'end');
 const cursor=start+stamped.length+(next<0?0:1);
 draft.setSelectionRange(cursor,cursor);
 draft.setCustomValidity('');
};
draft.oninput=()=>draft.setCustomValidity('');
$('cancel').onclick=()=>$('editor').close();
$('editor').querySelector('form').onsubmit=event=>{
 event.preventDefault();
 const rows=draft.value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 try{
  if(!rows.length)throw new Error('Добавь хотя бы одну строку.');
  parseCues(rows,true);
 }catch(error){
  draft.setCustomValidity(error.message);
  draft.reportValidity();
  return;
 }
 save('text',rows);
 $('editor').close();
};
buildLines();window.addEventListener('resize',position);
