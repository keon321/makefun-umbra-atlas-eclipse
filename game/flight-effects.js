(() => {
  'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const TAU=Math.PI*2;
  // The forecast is derived from the same wave radius/speed and shelter state
  // as Expedition.step; it does not introduce an extra damage mechanism.
  function forecast(state){
    const radius=Expedition.distance(Expedition.center,state.position);
    const gap=state.wave?radius-state.wave.radius:Infinity;
    const imminent=!!state.wave&&gap>=-43&&gap<43+104*3;
    const contact=!!state.wave&&Math.abs(gap)<43;
    const eta=contact?0:state.wave&&gap>=43?(gap-43)/104:
      Math.max(0,state.nextFlare-state.elapsed)+Math.max(0,radius-98-43)/104;
    const level=contact?1:imminent?clamp(1-(gap-43)/312):0;
    return {contact,imminent,eta,level,sheltered:!!state.shadow,
      label:contact?(state.shadow?'SHADOW HOLDING':'RADIATION IMPACT'):
        imminent?(state.shadow?'FLARE APPROACHING · SHELTERED':'FLARE ARRIVAL '+Math.ceil(eta)+'s'):
        'NEXT FRONT '+Math.ceil(eta)+'s'};
  }

  // A cached plasma ribbon in projection. Brightness and radius are tied to
  // the live wave, and the motion is purely visual.
  function plasmaFront(ctx,state,cam,pulse){
    if(!state.wave)return;
    const origin=Expedition.center, radius=state.wave.radius;
    const project=(a,r,z)=>cam.project(origin.x+Math.cos(a)*r,origin.y+Math.sin(a)*r,z);
    const n=144;
    ctx.save();
    for(let i=0;i<n;i++){
      const a=i/n*TAU,b=(i+1)/n*TAU;
      const ridge=13+8*Math.sin(a*13+pulse*4)+5*Math.sin(a*37-pulse*5);
      const p=project(a,radius-24,0),q=project(b,radius-24,0);
      const u=project(b,radius+6,18+ridge),v=project(a,radius+6,18+ridge);
      if(!p||!q||!u||!v)continue;
      if([p,q,u,v].some(o=>Math.abs(o.x)>2600||o.y>1600||o.y< -1600))continue;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.lineTo(u.x,u.y);ctx.lineTo(v.x,v.y);ctx.closePath();
      const alpha=.06+.08*(.5+.5*Math.sin(a*19+pulse*5));
      ctx.fillStyle='rgba(255,139,65,'+alpha+')';ctx.fill();
      ctx.strokeStyle='rgba(255,201,137,.36)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(v.x,v.y);ctx.lineTo(u.x,u.y);ctx.stroke();
    }
    // Moving filaments trace the actual expanding radius.
    for(let i=0;i<56;i++){
      const a=i/56*TAU+pulse*.028, z=13+10*Math.sin(i*3.7+pulse*5);
      const p=project(a,radius-12,z),q=project(a+.028,radius+4,z+6);
      if(!p||!q||Math.abs(p.x)>1800||p.y>1000)continue;
      ctx.strokeStyle=i%4?'#efab7d80':'#fff0bbd0';ctx.lineWidth=i%4?1:2;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
    }
    ctx.restore();
  }

  function viewportFeedback(ctx,state,width,height,pulse,quiet){
    const info=forecast(state);
    if(!info.imminent)return;
    const danger=info.sheltered?'86,205,182':'255,112,62';
    const strength=info.contact?.55:.12+info.level*.25;
    const grad=ctx.createRadialGradient(width*.5,height*.48,height*.26,width*.5,height*.48,width*.69);
    grad.addColorStop(0,'rgba('+danger+',0)');grad.addColorStop(.66,'rgba('+danger+',0)');
    grad.addColorStop(1,'rgba('+danger+','+(strength*(quiet?1:.9+.1*Math.sin(pulse*5)))+')');
    ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
  }

  // Optional synthesized soundscape: no downloaded assets or continuously
  // allocated nodes. Audio is enabled only after a real user gesture.
  function makeAudio(){
    let context=null,master=null,engine=null,engineGain=null,noiseGain=null,scanGain=null,scanOsc=null;
    let enabled=false,previousHull=100,previousSequence=0,warningAt=-100,previousElapsed=0;
    function init(){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      context=new Audio();master=context.createGain();master.gain.value=0;
      const compressor=context.createDynamicsCompressor();master.connect(compressor);compressor.connect(context.destination);
      engine=context.createOscillator();engine.type='triangle';engine.frequency.value=42;
      engineGain=context.createGain();engineGain.gain.value=0;engine.connect(engineGain);engineGain.connect(master);engine.start();
      const samples=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
      const data=samples.getChannelData(0);let seed=9817,last=0;
      for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;last=.88*last+.12*(seed/2147483648-1);data[i]=last;}
      const noise=context.createBufferSource();noise.buffer=samples;noise.loop=true;
      const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=720;
      noiseGain=context.createGain();noiseGain.gain.value=0;
      noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(master);noise.start();
      scanOsc=context.createOscillator();scanOsc.type='sine';scanOsc.frequency.value=240;
      scanGain=context.createGain();scanGain.gain.value=0;scanOsc.connect(scanGain);scanGain.connect(master);scanOsc.start();
      return true;
    }
    async function toggle(){
      try {
        if(!context&&!init())return false;
        enabled=!enabled;
        if(enabled)await context.resume();
        master.gain.setTargetAtTime(enabled?.42:0,context.currentTime,.045);
        return enabled;
      }catch{enabled=false;return false;}
    }
    function cue(notes,duration=.23,volume=.12){
      if(!enabled||!context||context.state!=='running')return;
      for(const [i,hz] of notes.entries()){
        const o=context.createOscillator(),g=context.createGain(),at=context.currentTime+i*.085;
        o.type=i===0?'sine':'triangle';o.frequency.setValueAtTime(hz,at);
        g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.035);
        g.gain.exponentialRampToValueAtTime(.0001,at+duration);
        o.connect(g);g.connect(master);o.start(at);o.stop(at+duration+.025);
        o.onended=()=>{o.disconnect();g.disconnect();};
      }
    }
    function update(state,paused){
      if(!enabled||!context||context.state!=='running')return;
      const active=state.phase==='flying'&&!paused,now=context.currentTime;
      if(state.elapsed<previousElapsed)warningAt=-100;
      previousElapsed=state.elapsed;
      const p=active?(state.surface?(state.surface.moving?.42:0):state.power):0;
      const info=forecast(state);
      engine.frequency.setTargetAtTime(40+67*p,now,.08);
      engineGain.gain.setTargetAtTime(active?.025+.105*p:0,now,.08);
      noiseGain.gain.setTargetAtTime(active?(.045*p+(info.contact&&!info.sheltered?.2:0)):0,now,.12);
      const scanning=active&&(!!state.survey||!!state.signal.ping);
      scanGain.gain.setTargetAtTime(scanning?.045:0,now,.06);
      if(scanning)scanOsc.frequency.setTargetAtTime(180+80*Math.sin(state.elapsed*5),now,.05);
      if(!active){previousHull=state.hull;previousSequence=state.sequence;return;}
      if(state.sequence!==previousSequence)cue([108,162,108],.3,.09);
      if(state.hull<previousHull-.5&&info.contact&&state.elapsed-warningAt>1.2){
        cue([95,72],.16,.12);warningAt=state.elapsed;
      }
      previousHull=state.hull;previousSequence=state.sequence;
    }
    return {toggle,cue,update};
  }
  globalThis.FlightEffects={forecast,plasmaFront,viewportFeedback,makeAudio};
})();
