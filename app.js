const $ = id => document.getElementById(id);
const shapes = {
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  lines:'<path d="M4 5h16M4 10h12M4 15h15M4 20h8"/>',
  disc:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
  edit:'<path d="m4 15 11-11a2 2 0 0 1 4 4L8 19l-5 1zM14 6l4 4"/>',
  repeat:'<path d="m16 2 4 4-4 4M4 11V9a3 3 0 0 1 3-3h12M8 22l-4-4 4-4m12-1v2a3 3 0 0 1-3 3H5"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 3.8a1 1 0 0 1 1.5-.8l13 8.2a1 1 0 0 1 0 1.6L7.5 21a1 1 0 0 1-1.5-.8z"/>',
  pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  prev:'<path d="M5 5v14"/><path fill="currentColor" d="m18 5-10 7 10 7z"/>',
  next:'<path d="M19 5v14"/><path fill="currentColor" d="m6 5 10 7-10 7z"/>',
  volume:'<path d="m11 4-6 5H2v6h3l6 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  music:'<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.3"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
  type:'<path d="M3 7V4h18v3M12 4v16m-4 0h8"/>',
  plus:'<path d="M12 5v14M5 12h14"/>'
};
function icon(el,name){el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
for(const h of [9,18,28,19,10]){const bar=document.createElement('b');bar.style.height=h+'px';document.querySelector('.brandmark').append(bar)}
const audio=$('audio'), lines=$('lines');
let lyrics=['Тише воды,','Выше облаков,','Там, где спит рассвет','У дальних берегов.','Ветер унесёт','Эхо наших слов.','Тише воды,','Выше облаков.'];
const bars=Array.from({length:90},(_,i)=>{
 const b=document.createElement('b');
 b.style.height=(12+84*Math.abs(Math.sin(i*1.37+.4)*Math.cos(i*.17)*.73+Math.sin(i*.08)*.27))+'%';
 $('wave').append(b);return b;
});
let active=-1;
const pad=n=>String(n).padStart(2,'0');
const format=(n,p=false)=>(p?pad(Math.floor(n/60)):Math.floor(n/60))+':'+pad(Math.floor(n%60));
const length=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:0;
function jump(i){if(length())audio.currentTime=Math.max(0,Math.min(lyrics.length-1,i))*length()/lyrics.length;refresh()}
function buildLines(){
 lines.replaceChildren();
 lyrics.forEach((line,i)=>{
  const el=document.createElement('button'),stamp=document.createElement('span');
  el.className='line';stamp.className='stamp';stamp.textContent=format(i*length()/lyrics.length,true);
  el.append(stamp,document.createTextNode(line));el.onclick=()=>jump(i);lines.append(el);
 });
 active=-1;refresh();
}
function position(){
 const el=lines.children[active];if(el)lines.style.transform='translateY('+(Math.min(55,lines.parentElement.clientHeight*.18)-el.offsetTop)+'px)';
}
function refresh(){
 const d=length(),t=audio.currentTime||0,frac=d?t/d:0;
 $('time').textContent=format(t);$('duration').textContent=format(d);$('seek').value=frac*1000;
 bars.forEach((b,i)=>b.classList.toggle('on',i<=frac*(bars.length-1)));
 const i=Math.min(lyrics.length-1,Math.floor(frac*lyrics.length));
 if(i!==active){lines.children[active]?.classList.remove('active');active=i;lines.children[i]?.classList.add('active');position();$('count').textContent=pad(i+1)+' / '+pad(lyrics.length)}
}
let timer;
function message(s){$('status').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',3800)}
function playState(){icon($('play'),audio.paused?'play':'pause');$('play').ariaLabel=audio.paused?'Воспроизвести':'Пауза'}
audio.onloadedmetadata=buildLines;audio.ontimeupdate=refresh;audio.onplay=audio.onpause=playState;
audio.onerror=()=>message('Не удалось прочитать аудио. Выберите другой файл.');
$('play').onclick=async()=>{try{if(audio.paused)await audio.play();else audio.pause()}catch{message('Не удалось воспроизвести аудио. Проверьте файл.')}};
$('seek').oninput=e=>{if(length())audio.currentTime=e.target.value/1000*length();refresh()};
$('prev').onclick=()=>jump(active-1);$('next').onclick=()=>jump(active+1);
$('loop').onclick=()=>{audio.loop=!audio.loop;$('loop').setAttribute('aria-pressed',audio.loop)};
$('mute').onclick=()=>{audio.muted=!audio.muted;icon($('mute'),audio.muted?'mute':'volume');$('mute').ariaLabel=audio.muted?'Включить звук':'Выключить звук'};
if(!document.fullscreenEnabled)$('screen').style.display='none';
$('screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{message('Полный экран недоступен')}};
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
 if(key==='text'){lyrics=value;buildLines();return}
 const el=key==='photo'?$('cover'):audio;
 if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);
 el.src=URL.createObjectURL(value);
 if(key==='audio'){audio.load();$('title').textContent=value.name.replace(/\.[^.]+$/,'')||'Мой трек';$('artist').textContent='Своя музыка';playState()}
}
async function save(key,value){
 await ready;apply(key,value);
 try{const tx=db.transaction('materials','readwrite');tx.objectStore('materials').put(value,key);tx.onabort=()=>message('Материал доступен до закрытия страницы.')}catch{message('Материал доступен до закрытия страницы.')}
}
for(const key of ['audio','photo']){
 const input=$(key+'File');$(key+'Btn').onclick=()=>input.click();
 input.onchange=()=>{const file=input.files[0];if(file)save(key,file);input.value=''};
}
$('editTop').onclick=$('textBtn').onclick=async()=>{await ready;$('draft').value=lyrics.join('\n');$('editor').showModal()};
$('cancel').onclick=()=>$('editor').close();
$('editor').querySelector('form').onsubmit=e=>{e.preventDefault();const value=$('draft').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!value.length){$('draft').focus();return}save('text',value);$('editor').close()};
buildLines();window.addEventListener('resize',position);
