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
const demoLyrics=lyrics.slice();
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
let previousPair='';
try{previousPair=sessionStorage.getItem('efir-last-widgets') || ''}catch{}
let widgetValues={};
let widgetProgress=null;
function selectWidgets(){
 const catalog=$('widgetCatalog').content.children;
 const pairs=[];
 for(let i=0;i<catalog.length;i++){
  for(let j=i+1;j<catalog.length;j++){
   if(i+','+j!==previousPair)pairs.push([i,j]);
  }
 }
 const pair=pairs[Math.floor(Math.random()*pairs.length)];
 previousPair=pair.join(',');
 try{sessionStorage.setItem('efir-last-widgets',previousPair)}catch{}
 if(Math.random()<.5)pair.reverse();
 const widgets=document.querySelector('.widgets');
 widgets.replaceChildren(...pair.map(i=>catalog[i].cloneNode(true)));
 widgetValues=Object.fromEntries(Array.from(widgets.querySelectorAll('[data-value]'),el=>[el.dataset.value,el]));
 widgetProgress=widgets.querySelector('progress');
}
function updateWidgets(index,fraction,remaining){
 if(widgetProgress){
  widgetProgress.value=fraction*100;
  widgetValues.percent.textContent=Math.floor(fraction*100)+'%';
 }
 if(widgetValues.line){
  widgetValues.line.textContent=pad(index+1);
  widgetValues.total.textContent='из '+lyrics.length;
 }
 if(widgetValues.remaining)widgetValues.remaining.textContent=format(remaining);
 if(widgetValues.state)widgetValues.state.textContent=audio.paused?'Пауза':'Играет';
 if(widgetValues.elapsed)widgetValues.elapsed.textContent=format(audio.currentTime || 0);
 if(widgetValues.duration)widgetValues.duration.textContent=format(length());
 if(widgetValues.nextCue){
  const next=cues[index+1];
  widgetValues.nextCue.textContent=Number.isFinite(next?.start) && next.start<=length()
   ?format(Math.ceil(Math.max(0,next.start-audio.currentTime))):'—';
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
const localMaterials={};
const ready=new Promise(resolve=>{
 try{
  const req=indexedDB.open('efir-studio',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('materials');
  req.onerror=()=>resolve();
  req.onsuccess=()=>{
   db=req.result;
   const cursor=db.transaction('materials').objectStore('materials').openCursor();
   cursor.onsuccess=()=>{
    const entry=cursor.result;
    if(entry){localMaterials[entry.key]=entry.value;entry.continue()}
    else resolve();
   };
   cursor.onerror=()=>resolve();
  };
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
  if(user)task(()=>uploadTrack(file));
  else save('audio',file);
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
 if(key==='text'){lyrics=value;$('addLyrics').hidden=lyrics.length>0;buildLines();return}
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
 if(currentTrack){
  const track=currentTrack;
  return task(async()=>{
   if(key==='details'){
    const updated={...track,...value};
    await puter.kv.set(trackKey+track.id,updated);
    currentTrack=updated;
   }else if(key==='photo'){
    const path='efir-cover-'+track.id;
    await puter.fs.write(path,value,{overwrite:true});
    await puter.kv.set('efir-photo-'+track.id,path);
   }else{
    await puter.kv.set('efir-text-'+track.id,value);
   }
   apply(key,value);
  });
 }
 await ready;
 if(key==='audio'){customDetails=null;delete localMaterials.details}
 localMaterials[key]=value;
 apply(key,value);
 try{
  const tx=db.transaction('materials','readwrite');
  const store=tx.objectStore('materials');
  if(key==='audio')store.delete('details');
  store.put(value,key);
  tx.onabort=()=>message('Материал доступен до закрытия страницы.');
 }catch{message('Материал доступен до закрытия страницы.')}
 return true;
}
const trackKey='efir-track-';
let user=null;
let currentTrack=null;
let working=false;
async function task(action){
 if(working)return;
 working=true;
 $('library').inert=true;
 $('playerScreen').inert=true;
 try{await action();return true}
 catch(error){
  const hint='Не удалось завершить действие. Проверь соединение и свободное место в аккаунте.';
  $('libraryStatus').textContent=hint;
  message(hint);
  console.warn('Library request failed',error?.code || error?.name || 'request');
  return false;
 }finally{
  working=false;
  $('library').inert=false;
  $('playerScreen').inert=false;
 }
}
function accountUI(){
 $('accountBtn').textContent=user?'Выйти':'Войти через Puter';
 $('accountNote').textContent=user?'Аккаунт: '+user.username:'Войди, чтобы слушать свою музыку с любого устройства.';
 $('addTrack').hidden=!user;
 $('importTrack').hidden=!user || !localMaterials.audio;
 $('openDemo').hidden=!!user;
 $('openDemo').textContent=localMaterials.audio?'Открыть трек с устройства':'Послушать демо ↗';
}
async function listTracks(){
 $('libraryStatus').textContent='Загрузка библиотеки…';
 $('retryLibrary').hidden=false;
 const entries=await puter.kv.list(trackKey+'*',true);
 const tracks=entries.map(entry=>entry.value).sort((a,b)=>b.created-a.created);
 const list=$('trackList');
 list.replaceChildren();
 for(const track of tracks){
  const row=document.createElement('button');
  row.className='library-row';
  const record=document.createElement('i');
  record.className='record';
  const labels=document.createElement('span'),title=document.createElement('strong'),artist=document.createElement('small');
  title.textContent=track.title;artist.textContent=track.artist;
  labels.append(title,artist);row.append(record,labels);
  row.onclick=()=>task(()=>openTrack(track));
  list.append(row);
 }
 $('emptyLibrary').hidden=tracks.length>0;
 $('libraryStatus').textContent='';
 $('retryLibrary').hidden=true;
}
function resetSource(element,url){
 if(element.src.startsWith('blob:'))URL.revokeObjectURL(element.src);
 element.src=url;
}
function enterPlayer(){
 selectWidgets();
 $('library').hidden=true;
 $('playerScreen').hidden=false;
 $('addLyrics').hidden=lyrics.length>0;
 buildLines();
 window.scrollTo(0,0);
}
async function openTrack(track){
 $('libraryStatus').textContent='Открываем трек…';
 const [audioFile,text,photoPath]=await Promise.all([
  puter.fs.read(track.path),puter.kv.get('efir-text-'+track.id),puter.kv.get('efir-photo-'+track.id)
 ]);
 const photo=photoPath?await puter.fs.read(photoPath):null;
 displayCloudTrack(track,audioFile,photo,text);
}
function displayCloudTrack(track,file,photo,text){
 currentTrack=track;
 resetSource(audio,URL.createObjectURL(audioBlob(file)));
 resetSource(cover,photo?URL.createObjectURL(photo):'assets/cover.jpg');
 customDetails={title:track.title,artist:track.artist};
 lyrics=text || [];
 showDetails();enterPlayer();audio.load();
 $('libraryStatus').textContent='';
}
async function uploadTrack(file,materials={}){
 const id=crypto.randomUUID();
 const extension=file.name.match(/\.[a-z0-9]{1,8}$/i)?.[0] || '';
 const track={id,path:'efir-audio-'+id+extension,title:file.name.replace(/\.[^.]+$/,'') || 'Мой трек',
  artist:'Своя музыка',created:Date.now(),...materials.details};
 $('libraryStatus').textContent='Сохраняем трек в аккаунте…';
 const written=[];
 try{
  await puter.fs.write(track.path,file);written.push(track.path);
  if(materials.text)await puter.kv.set('efir-text-'+id,materials.text);
  if(materials.photo){
   const path='efir-cover-'+id;
   await puter.fs.write(path,materials.photo);written.push(path);
   await puter.kv.set('efir-photo-'+id,path);
  }
 }catch(error){
  await Promise.allSettled(written.map(path=>puter.fs.delete(path)));
  throw error;
 }
 await puter.kv.set(trackKey+id,track);
 displayCloudTrack(track,file,materials.photo,materials.text);
}
async function openLocal(){
 await ready;
 currentTrack=null;customDetails=null;
 fileDetails={title:'Тише воды',artist:'Демо-трек'};
 lyrics=demoLyrics;
 resetSource(audio,'assets/demo.wav');resetSource(cover,'assets/cover.jpg');
 for(const key of ['audio','details','photo','text']){
  if(localMaterials[key])apply(key,localMaterials[key]);
 }
 showDetails();enterPlayer();
}
$('reloadSite').onclick=()=>location.reload();
$('backLibrary').onclick=()=>task(async()=>{
 audio.pause();currentTrack=null;
 $('playerScreen').hidden=true;$('library').hidden=false;
 window.scrollTo(0,0);
 accountUI();
 if(user)await listTracks();
});
$('openDemo').onclick=()=>task(openLocal);
$('retryLibrary').onclick=()=>task(user?listTracks:restoreAccount);
$('addTrack').onclick=()=>$('audioFile').click();
$('importTrack').onclick=()=>task(()=>uploadTrack(localMaterials.audio,localMaterials));
$('accountBtn').onclick=()=>task(async()=>{
 if(!window.puter)throw new Error('SDK unavailable');
 if(user){
  if(pendingAudio)pendingAudio();
  await puter.auth.signOut();location.reload();return;
 }
 await puter.auth.signIn({attempt_temp_user_creation:false,request_auth:true});
 await restoreAccount();
});
async function restoreAccount(){
 await ready;
 if(window.puter && puter.auth.isSignedIn()){
  user=await puter.auth.getUser();
  accountUI();await listTracks();
 }else accountUI();
}
task(restoreAccount);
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
$('detailsForm').onsubmit=async event=>{
 event.preventDefault();
 const title=$('trackTitle').value.trim();
 if(!title){
  $('trackTitle').setCustomValidity('Введите название трека');
  $('trackTitle').reportValidity();
  return;
 }
 if(await save('details',{title,artist:$('trackArtist').value.trim()}))$('details').close();
};
const draft=$('draft');
$('addLyrics').onclick=$('textBtn').onclick=async()=>{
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
$('editor').querySelector('form').onsubmit=async event=>{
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
 if(await save('text',rows))$('editor').close();
};
buildLines();window.addEventListener('resize',position);
