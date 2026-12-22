"use strict";
const MadarClock = (() => {
  const defaults = Object.freeze({focus:25, short:5, long:15, goal:4, sound:true, musicVolume:55, musicMode:'focus'});
  const phases = ['focus','short','long'];
  const key = 'madar.focus.v1';
  function dayKey(time) {
    const date = new Date(time);
    return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
  }
  function freshTimer(settings,phase) {
    const duration = settings[phase]*60000;
    return {phase,status:'ready',duration,remaining:duration,endsAt:null};
  }
  function create() {
    return {settings:{...defaults}, timer:freshTimer(defaults,'focus'), alarm:null, completed:0, days:{}, tasks:[], activeId:null};
  }
  function restore(raw) {
    const state = create();
    if (!raw) return state;
    try {
      const data = JSON.parse(raw);
      for (const [name,max] of Object.entries({focus:180, short:60, long:120, goal:24})) {
        const value = data.settings?.[name];
        if (Number.isInteger(value) && value>=1 && value<=max) state.settings[name]=value;
      }
      if (typeof data.settings?.sound==='boolean') state.settings.sound=data.settings.sound;
      const volume=data.settings?.musicVolume, alarm=data.alarm;
      if (Number.isInteger(volume) && volume>=0 && volume<=100) state.settings.musicVolume=volume;
      if (['focus','ambient','off'].includes(data.settings?.musicMode)) state.settings.musicMode=data.settings.musicMode;
      if (alarm && phases.includes(alarm.phase) && Number.isSafeInteger(alarm.at) && typeof alarm.audible==='boolean') {
        state.alarm={phase:alarm.phase,at:alarm.at,audible:alarm.audible};
      }
      if (Number.isSafeInteger(data.completed) && data.completed>=0) state.completed=data.completed;
      for (const [date,entry] of Object.entries(data.days||{}).slice(-400)) {
        if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(date) && Number.isInteger(entry?.count) && entry.count>=0 && Number.isFinite(entry.minutes) && entry.minutes>=0) state.days[date]=entry;
      }
      state.tasks=Array.isArray(data.tasks)?data.tasks.slice(0,100).filter(task=>typeof task?.id==='string' && task.id.length<=80 && typeof task.title==='string' && task.title.trim().length>0 && typeof task.done==='boolean').map(task=>({...task,title:task.title.trim().slice(0,100)})):[];
      state.activeId=state.tasks.find(task=>task.id===data.activeId&&!task.done)?.id||null;
      const timer=data.timer;
      if (timer && phases.includes(timer.phase) && ['running','paused','ready'].includes(timer.status) && Number.isFinite(timer.duration) && timer.duration>=60000 && timer.duration<=10800000 && Number.isFinite(timer.remaining) && timer.remaining>=0 && timer.remaining<=timer.duration && (timer.status!=='running'||(Number.isSafeInteger(timer.endsAt)&&timer.endsAt>0))) state.timer=timer;
      else state.timer=freshTimer(state.settings,'focus');
    } catch {}
    return state;
  }
  function remaining(state,now) {
    const timer=state.timer;
    return timer.status==='running'?Math.min(timer.duration,Math.max(0,timer.endsAt-now)):timer.remaining;
  }
  function reset(state,phase=state.timer.phase) {
    state.timer=freshTimer(state.settings,phase);
  }
  function finishIfDue(state,now) {
    const timer=state.timer;
    if (timer.status!=='running'||timer.endsAt>now) return null;
    const finished=timer.phase;
    if (finished==='focus') {
      const date=dayKey(timer.endsAt);
      const entry=state.days[date]||(state.days[date]={count:0,minutes:0});
      entry.count++;
      entry.minutes+=timer.duration/60000;
      state.completed++;
    }
    state.alarm={phase:finished,at:timer.endsAt,audible:state.settings.sound};
    reset(state,finished==='focus'?(state.completed%4===0?'long':'short'):'focus');
    return finished;
  }
  function toggle(state,now) {
    const timer=state.timer;
    if (timer.status==='running') {
      timer.remaining=remaining(state,now);
      timer.endsAt=null;
      timer.status='paused';
    } else {
      timer.endsAt=now+timer.remaining;
      timer.status='running';
    }
  }
  return {key,create,restore,dayKey,remaining,reset,finishIfDue,toggle};
})();
