"use strict";
(() => {
  const byId = id=>document.getElementById(id);
  const fa = new Intl.NumberFormat('fa-IR');
  const dateLabel = new Intl.DateTimeFormat('fa-IR',{weekday:'long',day:'numeric',month:'long'});
  const clock = MadarClock;
  const names = {focus:'تمرکز',short:'استراحت کوتاه',long:'استراحت بلند'};
  const icons = {
    planet:'<g transform="rotate(-29 12 12)"><circle cx="12" cy="12" r="6.6"/><ellipse cx="12" cy="12" rx="10.5" ry="3.1"/></g>',
    orbit:'<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="5.5" transform="rotate(-35 12 12)"/><circle cx="18.8" cy="5.9" r="1.5" fill="currentColor"/>',
    timer:'<circle cx="12" cy="14" r="7.5"/><path d="M10 2h4m-2 0v3m6 2 1.5-1.5M12 14l2.9-3.1"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3.5 10.5h17"/>',
    sliders:'<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
    chart:'<path d="M4 19.5h16M6.5 16v-5m5.5 5V4m5.5 12V8"/>',
    list:'<path d="m3 6 1.6 1.6L7.5 4.5M11 6h10M3 13l1.6 1.6 2.9-3.1M11 13h10M4 20h3m4 0h10"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',plus:'<path d="M12 5v14M5 12h14"/>',
    reset:'<path d="M4 5v5h5M4.8 9a8 8 0 1 1-.2 6"/>',
    play:'<path d="M7 4.9c0-1 1.2-1.5 2-.9l11 7.1a1.1 1.1 0 0 1 0 1.8L9 20c-.8.6-2 .1-2-.9z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
    flag:'<path d="M5 21V4c5-4 9 4 14 0v9c-5 4-9-4-14 0"/>',
    sound:'<path d="M4 10h4l5-4v12l-5-4H4zM16 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/>',
    mute:'<path d="M4 10h4l5-4v12l-5-4H4zM16 10l5 5m0-5-5 5"/>',
    bell:'<path d="M6 10a6 6 0 1 1 12 0v4l2 3H4l2-3v-4m4 10a2.2 2.2 0 0 0 4 0M3 8a9 9 0 0 1 2-4m16 4a9 9 0 0 0-2-4"/>',
    wave:'<path d="M3 10v4m4-7v10m5-13v16m5-13v10m4-7v4"/>',
    headphones:'<path d="M4 14v-2a8 8 0 1 1 16 0v2"/><rect x="4" y="12" width="4" height="7" rx="1.5"/><rect x="16" y="12" width="4" height="7" rx="1.5"/>',
    box:'<rect x="4" y="4" width="16" height="16" rx="5"/>',
    checked:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8 12 2.6 2.6 5.4-5.4"/>'
  };
  const svg = name=>'<svg class="ico" viewBox="0 0 24 24" focusable="false" aria-hidden="true">'+icons[name]+'</svg>';
  document.querySelectorAll('[data-icon]').forEach(element=>{element.innerHTML=svg(element.dataset.icon)});
  const marks=Array.from({length:60},(_,index)=>'<line x1="130" y1="5" x2="130" y2="'+(index%5===0?14:10)+'" transform="rotate('+index*6+' 130 130)" stroke="'+(index%5===0?'var(--accent)':'#4b5076')+'" opacity="'+(index%5===0 ? .76 : .8)+'" stroke-width="'+(index%5===0?1.6:1)+'"/>');
  byId('ticks').innerHTML=marks.join('');
  let state=clock.create(), noticeTimeout, pendingAction=null, lastDisplay='', lastDay='';
  let musicPlaying=false, musicLoading=false, musicFailed=false, musicRequest=0;
  const sound=MadarSound.create(()=>{syncAlert();paintMusic()});
  let storageEnabled=true;
  const storageFail=()=>{storageEnabled=false;byId('storage-status').textContent='ذخیره در این مرورگر در دسترس نیست'};
  try { state=clock.restore(localStorage.getItem(clock.key)) } catch {storageFail()}
  function save(){if(storageEnabled){try{localStorage.setItem(clock.key,JSON.stringify(state))}catch{storageFail()}}}
  function notify(text){clearTimeout(noticeTimeout);byId('notice').textContent=text;noticeTimeout=setTimeout(()=>{byId('notice').textContent=''},4500)}
  function paintMusic(){
    const ducked=!!state.alarm?.audible && sound.ready();
    const canHear=musicPlaying && sound.ready() && state.settings.musicVolume>0 && !ducked;
    byId('soundscape').dataset.playing=String(canHear);
    const {musicMode,musicVolume}=state.settings;
    for(const button of document.querySelectorAll('[data-music]'))button.setAttribute('aria-pressed',button.dataset.music===musicMode);
    const label=musicMode==='off'?'موسیقی خاموش است.':musicFailed?'پخش نشد؛ دوباره امتحان کن.':musicLoading?'در حال آماده‌سازی…':!musicPlaying?'برای پخش، یک حالت انتخاب کن.':!sound.ready()?'برای ادامه‌ی پخش روی حالت موسیقی بزن.':ducked?'صدا کم شده تا زنگ شنیده شود.':musicVolume===0?'بلندی موسیقی روی صفر است.':(musicMode==='focus'?'در حال پخش · موسیقی تمرکزی':'در حال پخش · مدار پنهان');
    const status=byId('music-status');
    if(status.textContent!==label){status.textContent=label;status.title=label}
    const slider=byId('music-volume');
    slider.value=state.settings.musicVolume;slider.style.setProperty('--level',slider.value+'%');
    byId('volume-value').value=fa.format(state.settings.musicVolume)+'٪';
  }
  async function unlockSound(){
    try {
      if(!await sound.unlock())return false;
      sound.setVolume(state.settings.musicVolume);syncAlert();paintMusic();
      return true;
    }catch{return false}
  }
  function resetMusic(){
    ++musicRequest;musicPlaying=false;musicLoading=false;musicFailed=false;sound.stopMusic();
  }
  async function selectMusic(mode){
    if(mode!==state.settings.musicMode){resetMusic();state.settings.musicMode=mode;save()}
    if(mode==='off'){paintMusic();return}
    if(musicPlaying){if(!sound.ready())void unlockSound();return}
    if(musicLoading){void unlockSound();return}
    const request=++musicRequest;
    musicLoading=true;musicFailed=false;paintMusic();
    try {
      if(!await unlockSound())throw new Error('Audio not available');
      if(request!==musicRequest)return;
      const score=await sound.loadMusic(mode);
      if(request!==musicRequest)return;
      sound.playMusic(score);musicPlaying=true;
    }catch{
      if(request===musicRequest)musicFailed=true;
    }finally{
      if(request===musicRequest){musicLoading=false;paintMusic()}
    }
  }
  function syncAlert(){
    const {timer,alarm,settings}=state, dialog=byId('alarm');
    const deadline=alarm?(alarm.audible?alarm.at:null):settings.sound&&timer.status==='running'?timer.endsAt:null;
    sound.scheduleBell(deadline,!!alarm);
    if(!alarm){if(dialog.open)dialog.close();return}
    const waitingForAudio=alarm.audible&&!sound.ready();
    byId('alarm-title').textContent=alarm.phase==='focus'?'دور تمرکز تمام شد!':'استراحت تمام شد!';
    byId('alarm-detail').textContent=(timer.phase==='focus'?'دور تمرکز بعدی آماده است.':names[timer.phase]+' آماده است.')+(alarm.audible?' برای خاموش‌کردن صدا، «قطع زنگ» را بزن.':'');
    byId('alarm-stop-text').textContent=alarm.audible?'قطع زنگ':'باشه';
    byId('alarm-icon').innerHTML=svg(alarm.audible?'bell':'timer');
    byId('alarm-hint').hidden=!waitingForAudio;
    byId('alarm-hint').textContent=sound.supported?'اگر زنگ را نمی‌شنوی، صدایش را فعال کن.':'پخش صدا در این مرورگر در دسترس نیست.';
    byId('alarm-enable').hidden=!waitingForAudio||!sound.supported;
    if(!dialog.open){dialog.showModal();byId('alarm-stop').focus()}
  }
  function paintTime(now=Date.now()){
    const timer=state.timer, remaining=clock.remaining(state,now), seconds=Math.ceil(remaining/1000);
    const display=[Math.floor(seconds/60),seconds%60].map(value=>String(value).padStart(2,'0')).join(':');
    if(lastDisplay===display)return;
    lastDisplay=display;byId('clock').textContent=display;
    const progress=remaining/timer.duration;
    byId('ring').setAttribute('stroke-dasharray',Math.max(0,100*progress)+' 100');
    byId('pin').setAttribute('transform','rotate('+360*progress+' 130 130)');
    document.title=state.alarm?'زمان تمام شد! | مدار':timer.status==='ready'?'مدار | اتاق تمرکز':display+' · '+names[timer.phase]+' | مدار';
  }
  function paintTimer(){
    const {phase,status}=state.timer;
    document.body.dataset.phase=phase;document.body.dataset.running=String(status==='running');
    for(const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',button.dataset.mode===phase);
    byId('dial-kicker').textContent={focus:'FOCUS TIME',short:'SHORT BREAK',long:'LONG BREAK'}[phase];
    byId('phase-state').textContent={ready:'آماده‌ی شروع',paused:'مکث',running:phase==='focus'?'در حال تمرکز':'در حال استراحت'}[status];
    byId('toggle-text').textContent=status==='running'?'مکث':status==='paused'?'ادامه‌ی دور':'شروع '+(phase==='focus'?'تمرکز':'استراحت');
    byId('toggle-icon').innerHTML=svg(status==='running'?'pause':'play');
    const active=state.tasks.find(task=>task.id===state.activeId&&!task.done);
    byId('focus-caption').textContent=phase==='focus'?(active?'کار این دور: '+active.title:'هر چهار دور تمرکز، یک استراحت بلند.'):'چشم از صفحه بردار و چند نفس آرام بکش.';
    const onBreak=phase!=='focus', count=state.completed%4, filled=onBreak&&state.completed>0&&!count?4:count;
    byId('cycle-label').textContent=fa.format(filled)+' از ۴ کامل';
    Array.from(byId('cycle-dots').children).forEach((dot,index)=>{dot.className=index<filled?'filled':!onBreak&&index===filled?'current':''});
    lastDisplay='';paintTime();
  }
  function paintStats(){
    const now=Date.now(),today=clock.dayKey(now),entry=state.days[today]||{count:0,minutes:0};lastDay=today;
    byId('date').textContent=dateLabel.format(now);
    byId('stat-sessions').textContent=fa.format(entry.count);byId('stat-minutes').textContent=fa.format(entry.minutes);
    const goal=state.settings.goal, progress=Math.min(entry.count,goal),track=byId('goal-track');
    byId('goal-text').textContent=fa.format(entry.count)+' از '+fa.format(goal)+' دور';
    track.setAttribute('aria-valuemax',goal);track.setAttribute('aria-valuenow',progress);track.firstElementChild.style.width=(progress/goal*100)+'%';
    const weekStart=new Date(now);
    weekStart.setHours(12,0,0,0);
    weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+1)%7));
    const days=Array.from({length:7},(_,index)=>{
      const date=new Date(weekStart);
      date.setDate(weekStart.getDate()+index);
      const key=clock.dayKey(date.getTime());
      const isFuture=date.getTime()>new Date(now).setHours(23,59,59,999);
      return {date,key,count:isFuture?0:(state.days[key]?.count||0)};
    });
    const peak=Math.max(1,...days.map(day=>day.count));
    const total=days.reduce((sum,day)=>sum+day.count,0);
    byId('history-total').textContent=fa.format(total)+' دور';
    const week=byId('week-history');week.replaceChildren();
    const weekday=new Intl.DateTimeFormat('fa-IR',{weekday:'short'});
    for(const day of days){
      const item=document.createElement('div');item.className='history-day'+(day.key===today?' is-today':'');
      const track=document.createElement('span');track.className='history-bar-track';
      const bar=document.createElement('i');bar.className='history-bar';bar.style.setProperty('--bar-height',(day.count/peak*100)+'%');track.append(bar);
      const label=document.createElement('small');label.textContent=weekday.format(day.date);
      const value=document.createElement('strong');value.textContent=fa.format(day.count);
      item.title=weekday.format(day.date)+'؛ '+fa.format(day.count)+' دور تمرکز';item.append(track,label,value);week.append(item);
    }
  }
  function taskButton(className,label,icon){
    const element=document.createElement('button');element.type='button';element.className=className;
    element.setAttribute('aria-label',label);element.title=label;if(icon)element.innerHTML=svg(icon);return element;
  }
  function paintTasks(){
    const list=byId('task-list');list.replaceChildren();byId('queue-empty').hidden=state.tasks.length>0;
    for(const task of [...state.tasks].sort((first,second)=>Number(first.done)-Number(second.done))){
      const row=document.createElement('li');row.className='task-row';
      const check=taskButton('task-check',(task.done?'بازگرداندن کار: ':'پایان کار: ')+task.title,task.done?'checked':'box');
      check.setAttribute('aria-pressed',task.done);check.dataset.checkId=task.id;
      check.onclick=()=>{
        task.done=!task.done;
        if(state.activeId===task.id&&task.done)state.activeId=state.tasks.find(item=>!item.done)?.id||null;
        else if(!task.done&&!state.activeId)state.activeId=task.id;
        changeTasks();Array.from(list.querySelectorAll('[data-check-id]')).find(button=>button.dataset.checkId===task.id)?.focus();
      };
      const choose=taskButton('task-choose','انتخاب کار: '+task.title);choose.textContent=task.title;choose.dir='auto';choose.disabled=task.done;choose.dataset.chooseId=task.id;choose.setAttribute('aria-pressed',state.activeId===task.id);
      choose.onclick=()=>{
        state.activeId=task.id;changeTasks();
        Array.from(list.querySelectorAll('[data-choose-id]')).find(button=>button.dataset.chooseId===task.id)?.focus();
        notify('کار این دور انتخاب شد.');
      };
      row.append(check,choose);
      if(state.activeId===task.id){const active=document.createElement('span');active.className='task-label';active.textContent='این دور';row.append(active)}
      if(task.done){const remove=taskButton('task-undo','حذف کار انجام‌شده: '+task.title,'close');remove.onclick=()=>{state.tasks=state.tasks.filter(item=>item.id!==task.id);changeTasks();byId('task-input').focus()};row.append(remove)}
      list.append(row);
    }
  }
  function changeTasks(){save();paintTasks();paintTimer()}
  function tick(now=Date.now()){
    const finished=clock.finishIfDue(state,now);
    if(finished){
      if(byId('confirm').open){pendingAction=null;byId('confirm').close()}
      save();paintTimer();paintStats();syncAlert();paintMusic();
    }else paintTime(now);
    if(clock.dayKey(now)!==lastDay)paintStats();
    return !!finished;
  }
  function doToggle(){
    const now=Date.now();tick(now);if(state.alarm)return;
    if(state.timer.status!=='running' && state.settings.musicMode!=='off')void selectMusic(state.settings.musicMode);
    else if(state.settings.sound)void unlockSound();
    clock.toggle(state,now);save();paintTimer();syncAlert();
  }
  byId('toggle').onclick=doToggle;
  byId('alarm').addEventListener('cancel',event=>event.preventDefault());
  byId('alarm-stop').onclick=()=>{state.alarm=null;syncAlert();paintTimer();paintMusic();save()};
  byId('alarm-enable').onclick=async()=>{
    if(!await unlockSound() && state.alarm)byId('alarm-hint').textContent='مرورگر نتوانست صدا را پخش کند.';
    else if(state.alarm)byId('alarm-stop').focus();
  };
  document.querySelectorAll('[data-music]').forEach(button=>{button.onclick=()=>selectMusic(button.dataset.music)});
  byId('music-volume').oninput=event=>{
    state.settings.musicVolume=event.target.valueAsNumber;sound.setVolume(state.settings.musicVolume);paintMusic();
  };
  byId('music-volume').onchange=save;
  function requestReset(phase){
    tick();if(state.alarm)return;
    const apply=()=>{tick();if(state.alarm)return;clock.reset(state,phase);save();paintTimer();syncAlert()};
    if(state.timer.status==='ready'){apply();return}
    pendingAction=apply;byId('confirm').showModal();byId('keep').focus();
  }
  document.querySelectorAll('[data-mode]').forEach(button=>{button.onclick=()=>{if(state.timer.phase!==button.dataset.mode)requestReset(button.dataset.mode)}});
  byId('reset').onclick=()=>requestReset(state.timer.phase);
  byId('keep').onclick=()=>byId('confirm').close();
  byId('discard').onclick=()=>{const apply=pendingAction;byId('confirm').close();apply?.()};
  byId('confirm').addEventListener('close',()=>{pendingAction=null});
  byId('task-form').onsubmit=event=>{
    event.preventDefault();const input=byId('task-input'),title=input.value.trim();
    if(!title){input.value='';input.reportValidity();return}
    const task={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9), title,done:false};
    state.tasks.push(task);state.activeId||=task.id;input.value='';changeTasks();notify('کار به صف اضافه شد.');input.focus();
  };
  byId('settings-open').onclick=()=>{
    for(const name of ['focus','short','long','goal'])byId('set-'+name).value=state.settings[name];
    byId('set-sound').checked=state.settings.sound;byId('settings').showModal();byId('settings-close').focus();
  };
  byId('settings-close').onclick=()=>byId('settings').close();
  byId('settings-form').onsubmit=event=>{
    event.preventDefault();tick();if(state.alarm)return;
    for(const name of ['focus','short','long','goal'])state.settings[name]=byId('set-'+name).valueAsNumber;
    state.settings.sound=byId('set-sound').checked;if(state.settings.sound)void unlockSound();
    if(state.timer.status==='ready')clock.reset(state);
    save();paintTimer();paintStats();syncAlert();byId('settings').close();notify('تنظیمات ذخیره شد.');
  };
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.code!=='Space'||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||document.querySelector('dialog[open]')||event.target.closest('a[href],button,input,select,textarea,summary,[contenteditable]'))return;
    event.preventDefault();doToggle();
  });
  function syncPage(){if(!tick()){syncAlert();paintMusic()}}
  window.addEventListener('storage',event=>{
    let storage;try{storage=localStorage}catch{return}
    if(event.storageArea!==storage||(event.key!==clock.key&&event.key!==null))return;
    const mode=state.settings.musicMode;
    state=clock.restore(event.newValue);sound.setVolume(state.settings.musicVolume);
    if(mode!==state.settings.musicMode)resetMusic();
    paintTimer();paintTasks();paintStats();syncPage();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncPage()});
  window.addEventListener('pageshow',syncPage);
  paintTimer();paintTasks();paintStats();syncPage();setInterval(tick,1000);
  if('serviceWorker' in navigator && location.protocol==='https:'){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
  }
})();
