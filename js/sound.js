const MadarSound = (() => {
  // Both scores and the chime are synthesized here; no streams or sound files are required.
  const Audio=window.AudioContext||window.webkitAudioContext;
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const rate=24000;
  function chime(ctx) {
    const clip=ctx.createBuffer(1,rate*2.4,rate), samples=clip.getChannelData(0);
    [660,880,1046.5].forEach((pitch,index)=>{
      const start=Math.round(rate*[0,.27,.56][index]), length=rate*.74;
      for(let i=0;i<length;i++) {
        const t=i/rate, p=2*Math.PI*pitch*t;
        const envelope=Math.min(1,t/.016,(.74-t)/.04)*Math.exp(-4.1*t);
        samples[start+i]+=.39*envelope*(Math.sin(p)+.2*Math.sin(2*p)+.09*Math.sin(3*p));
      }
    });
    return clip;
  }
  // «مدار پنهان»: a 64-second ambient composition with no fixed beat.
  async function renderOrbit() {
    const span=8, from=16, length=64, to=from+length, overlap=.6;
    const ctx=new Offline(2,Math.ceil(rate*(to+overlap+.02)),rate);
    const gain=value=>{const node=ctx.createGain();node.gain.value=value;return node};
    const hz=note=>440*2**((note-69)/12);
    function pan(source,position,destination){
      if(!ctx.createStereoPanner){source.connect(destination);return}
      const placement=ctx.createStereoPanner();placement.pan.value=position;
      source.connect(placement).connect(destination);
    }
    let seed=734923;
    const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
    const room=ctx.createConvolver(), impulse=ctx.createBuffer(2,rate*4.2,rate);
    // Filtered, decorrelated reflections; a short predelay preserves the original notes.
    for(let ch=0;ch<2;ch++){
      const samples=impulse.getChannelData(ch);
      let dull=0;
      for(let i=960;i<samples.length;i++){
        dull+=.17*(noise()-dull);
        samples[i]=dull*Math.exp(-6*(i-960)/samples.length)*Math.min(1,(i-960)/1200)*Math.min(1,(samples.length-i)/3600);
      }
    }
    room.buffer=impulse;
    room.connect(gain(.48)).connect(ctx.destination);
    const padBus=ctx.createBiquadFilter();padBus.type='lowpass';padBus.frequency.value=1260;padBus.Q.value=.28;
    padBus.connect(ctx.destination);padBus.connect(gain(.42)).connect(room);
    const signal=gain(1);signal.connect(gain(.62)).connect(room);
    for(const [time,side,level] of [[.47,.62,.21],[1.13,-.72,.12],[1.94,.78,.07]]){
      const echo=ctx.createDelay(2);echo.delayTime.value=time;
      signal.connect(echo);pan(echo.connect(gain(level)),side,ctx.destination);
    }
    function envelope(on,attack,hold,release,level){
      const node=gain(0), end=on+hold+release;
      node.gain.setValueAtTime(0,on);node.gain.linearRampToValueAtTime(level,on+attack);
      node.gain.linearRampToValueAtTime(level*.73,on+hold);node.gain.linearRampToValueAtTime(0,end);
      return node;
    }
    function oscillator(f,cents,type,on,end,destination){
      const tone=ctx.createOscillator();tone.frequency.value=f;tone.detune.value=cents;tone.type=type;
      tone.connect(destination);tone.start(on);tone.stop(end+.01);return tone;
    }
    function pad(note,on,side,level,slow){
      const attack=slow?3.5:2.8, hold=slow?8.1:7.5, release=slow?3.1:4.3;
      const swell=envelope(on,attack,hold,release,level), end=on+hold+release, f=hz(note);
      pan(swell,side,slow?ctx.destination:padBus);
      const drift=gain(slow?.8:3.6);
      for(const [type,multiple,mix,cents] of [['sine',1,.73,0],[slow?'sine':'triangle',slow?2:1,.22,slow?0:-8],['sine',2,.05,6]]){
        const tone=oscillator(f*multiple,cents,type,on,end,gainConnected(mix,swell));drift.connect(tone.detune);
      }
      oscillator(.12+(note%7)*.013,0,'sine',on,end,drift);
    }
    function gainConnected(level,destination){const node=gain(level);node.connect(destination);return node}
    function beacon(note,on,side,level){
      const f=hz(note);
      for(const [ratio,strength,fade] of [[1,1,2.75],[2.013,.18,1.48],[2.719,.09,.81],[4.083,.035,.44]]){
        const tail=envelope(on,.14,.21,fade,level*strength);
        oscillator(f*ratio,0,'sine',on,on+.21+fade,tail);
        pan(tail,side,signal);pan(tail,side,ctx.destination);
      }
    }
    const voicings=[[38,50,57,60,64],[38,50,53,57,63],[34,53,57,60,64],[36,55,58,62,65],
      [38,50,57,60,64],[38,53,56,60,63],[34,53,57,60,65],[33,52,55,58,62]];
    const motifs=[[[1.2,69,-.5],[4.9,76,.42]],[[3.1,75,.65]],[[2.2,72,-.52],[6.4,77,.38]],[],
      [[.9,76,-.36],[4.6,69,.55]],[[2.8,68,.4],[6.1,75,-.58]],[[3.4,77,.45]],[[1.8,70,-.47],[5.6,74,.2]]];
    for(let section=-2;section<=8;section++){
      const index=(section+8)%8, on=from+section*span, [bass,...notes]=voicings[index];
      pad(bass,on,0,.135,true);
      notes.forEach((note,i)=>pad(note,on+i*.24,[-.51,.46,-.28,.27][i],i===3?.037:.057,false));
      motifs[index].forEach(([time,note,side],i)=>beacon(note,on+time,side,i?.037:.051));
    }
    // A quiet, moving noise layer ties the distinct sections together.
    const air=ctx.createBuffer(1,Math.ceil(rate*(to+overlap+.02)),rate), samples=air.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=noise();
    const wind=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), breath=gain(.014), motion=gain(.007);
    wind.buffer=air;filter.type='bandpass';filter.frequency.value=510;filter.Q.value=.86;
    wind.connect(filter).connect(breath);pan(breath,-.28,padBus);wind.start();
    motion.connect(breath.gain);oscillator(3/length,0,'sine',0,to+overlap,motion);
    const buffer=await ctx.startRendering(), first=from*rate, end=to*rate, blend=Math.round(overlap*rate);
    // Blend the continuation into the beginning so oscillator phases can't click at the seam.
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const data=buffer.getChannelData(ch);
      for(let i=0;i<blend;i++){
        const weight=.5-.5*Math.cos(Math.PI*i/(blend-1));
        data[first+i]=data[end+i]*(1-weight)+data[first+i]*weight;
      }
    }
    return master(buffer,from,to,.76);
  }
  async function renderScore(mode) {
    if(!Offline)throw new Error('Offline audio not available');
    if(mode==='ambient')return renderOrbit();
    const beat=.8, bar=4*beat, bars=8;
    const leadIn=2*bar, length=bars*bar;
    const ctx=new Offline(2,Math.ceil(rate*(leadIn+length+.1)),rate);
    const chords=[[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62]];
    function voice(note,on,hold,attack,release,level,pan,soft=false) {
      const gain=ctx.createGain(), f=440*2**((note-69)/12);
      const tail=on+hold+release;
      gain.gain.setValueAtTime(.0001,on);
      gain.gain.linearRampToValueAtTime(level,on+attack);
      gain.gain.exponentialRampToValueAtTime(level*.65,on+hold);
      gain.gain.exponentialRampToValueAtTime(.0001,tail);
      if(typeof ctx.createStereoPanner==='function') {
        const placement=ctx.createStereoPanner();placement.pan.value=pan;
        gain.connect(placement).connect(ctx.destination);
      }else gain.connect(ctx.destination);
      for(const [factor,mix,type] of [[1,.78,'sine'],[soft?1.002:2,.22,soft?'triangle':'sine']]) {
        const tone=ctx.createOscillator(), blend=ctx.createGain();
        tone.type=type;tone.frequency.value=f*factor;blend.gain.value=mix;
        tone.connect(blend).connect(gain);tone.start(on);tone.stop(tail+.01);
      }
    }
    // Render the last two bars before the loop so that releases match at the seam.
    for(let n=-2;n<=bars;n++) {
      const step=(n+bars)%bars, notes=chords[Math.floor(step/2)], start=leadIn+n*bar;
      notes.slice(1).forEach((note,i)=>voice(note,start,bar*.84,.78,1.05,.077,(i%2?-1:1)*(.28+i*.08),true));
      voice(notes[0]-12,start,1.1,.24,1.15,.12,0,true);
      [0,2,1,step%2?2:0].forEach((degree,i)=>voice(notes[degree+1]+12,start+i*beat+.05,.23,.045,.65,i===0 ? .086 : .058,i%2 ? .25 : -.25));
    }
    return master(await ctx.startRendering(),leadIn,leadIn+length,.86);
  }
  function master(buffer,from,to,target){
    const first=Math.round(from*rate), last=Math.round(to*rate);
    const channels=Array.from({length:buffer.numberOfChannels},(_,channel)=>buffer.getChannelData(channel));
    let peak=0;
    for(const samples of channels)for(let i=first;i<last;i++)peak=Math.max(peak,Math.abs(samples[i]));
    if(!(peak>0))throw new Error('Empty music render');
    const scale=target/peak;
    for(const samples of channels)for(let i=first;i<last;i++)samples[i]*=scale;
    return {buffer,from,to};
  }
  function create(onStateChange) {
    let ctx, volume, duck, bellClip, bell, song;
    const scores=new Map();
    const ready=()=>ctx?.state==='running';
    async function unlock() {
      if(!Audio)return false;
      if(!ctx) {
        ctx=new Audio();volume=ctx.createGain();duck=ctx.createGain();
        volume.connect(duck).connect(ctx.destination);
        ctx.addEventListener('statechange',onStateChange);
      }
      if(!ready())await ctx.resume();
      return ready();
    }
    function setVolume(value) {
      if(ctx)volume.gain.setTargetAtTime(value/100,ctx.currentTime,.05);
    }
    function scheduleBell(at,active) {
      if(bell && bell.at===at && ready() && (!active || bell.when-ctx.currentTime<.08))return;
      if(!bell && (at===null || !ready()))return;
      const now=ctx.currentTime, wasRinging=bell && bell.when<=now;
      duck.gain.cancelScheduledValues(now);
      duck.gain.setValueAtTime(wasRinging ? .06 : 1,now);
      if(bell) {
        if(wasRinging && ready()) {
          bell.gain.gain.setTargetAtTime(0,now,.006);bell.node.stop(now+.03);
        }else bell.node.stop();
        bell=null;
      }
      if(at===null || !ready()){duck.gain.setTargetAtTime(1,now,.12);return}
      const when=now+(active?0:Math.max(0,(at-Date.now())/1000));
      const node=ctx.createBufferSource(), gain=ctx.createGain();
      bellClip??=chime(ctx);node.buffer=bellClip;node.loop=true;
      node.connect(gain).connect(ctx.destination);node.onended=()=>{node.disconnect();gain.disconnect()};node.start(when);
      duck.gain.setTargetAtTime(.06,when,.045);
      bell={node,gain,at,when};
    }
    function loadMusic(mode) {
      if(!scores.has(mode))scores.set(mode,renderScore(mode).catch(error=>{scores.delete(mode);throw error}));
      return scores.get(mode);
    }
    function stopMusic() {
      if(!song)return;
      const now=ctx.currentTime;
      song.gain.gain.cancelScheduledValues(now);
      song.gain.gain.setTargetAtTime(0,now,.042);
      song.node.stop(now+.22);
      song=null;
    }
    function playMusic({buffer,from,to}) {
      stopMusic();
      const now=ctx.currentTime, node=ctx.createBufferSource(), gain=ctx.createGain();
      node.buffer=buffer;node.loop=true;node.loopStart=from;node.loopEnd=to;
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+.6);
      node.connect(gain).connect(volume);node.onended=()=>{node.disconnect();gain.disconnect()};
      node.start(now,from);song={node,gain};
    }
    return {supported:!!Audio,ready,unlock,setVolume,scheduleBell,loadMusic,playMusic,stopMusic};
  }
  return {create};
})();
