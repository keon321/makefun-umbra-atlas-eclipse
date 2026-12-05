(() => {
  'use strict';
  // Passive listening exposes a signal strength, not its position. Two separated
  // active bearings reveal the actual derelict; all costs share the flight clock.
  const derelict = { id:'wraith', name:'Wraith Observatory', x:912, y:83, r:19,
    kind:'derelict', tint:'#d2c5ff', tag:'Unknown technology',
    reward:'Recover the observatory core. Choose a fuel reserve or a time stabilizer.',
    value:52, bonus:'relic' };
  const range=390, baseline=108, pingCost=3, pingTime=2.3;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function newSearch(){return {bearings:[],revealed:false,ping:null,salvage:'none'};}
  function strength(position){return Math.max(0,1-distance(position,derelict)/range);}
  function eligible(state){
    const s=state.signal;
    return state.phase==='flying'&&!state.surface&&!state.survey&&!s.ping&&!s.revealed
      &&state.fuel>=pingCost&&strength(state.position)>0
      &&Math.hypot(state.velocity.x,state.velocity.y)<36
      &&(!s.bearings.length||distance(state.position,s.bearings[0])>=baseline);
  }
  function begin(state){
    if(!eligible(state))return false;
    state.fuel-=pingCost;
    state.hold=true;state.autopilot=false;
    state.velocity.x*=.25;state.velocity.y*=.25;
    state.signal.ping={remaining:pingTime};
    return true;
  }
  function step(state,dt){
    const s=state.signal;
    if(!s.ping)return null;
    s.ping.remaining-=dt;
    if(s.ping.remaining>0)return null;
    s.ping=null;
    if(strength(state.position)<=0)return 'lost';
    const origin={...state.position};
    const angle=Math.atan2(derelict.y-origin.y,derelict.x-origin.x);
    if(s.bearings.length){
      if(distance(origin,s.bearings[0])<baseline)return 'baseline';
      if(Math.abs(Math.sin(angle-s.bearings[0].angle))<.16)return 'baseline';
    }
    s.bearings.push({...origin,angle});
    if(s.bearings.length>=2){
      s.revealed=true;
      return 'revealed';
    }
    return 'bearing';
  }
  function status(state){
    const s=state.signal;
    if(s.revealed)return 'OBSERVATORY LOCATED';
    if(s.ping)return 'LISTENING · '+Math.max(0,s.ping.remaining).toFixed(1)+' s';
    const level=strength(state.position);
    if(level<=0)return 'LISTEN FOR UNKNOWN SIGNALS';
    if(s.bearings.length&&distance(state.position,s.bearings[0])<baseline)
      return 'MOVE '+Math.ceil((baseline-distance(state.position,s.bearings[0]))*2.7)+' km FOR BASELINE';
    if(Math.hypot(state.velocity.x,state.velocity.y)>=36)return 'SIGNAL DETECTED · SLOW DOWN';
    return (s.bearings.length?'SECOND BEARING':'UNKNOWN SIGNAL')+' · '+Math.ceil(level*100)+'%';
  }
  function choose(state, choice){
    if(state.phase!=='flying'||state.signal.salvage!=='pending'||!['fuel','time'].includes(choice))return false;
    state.signal.salvage=choice;
    if(choice==='fuel')state.fuel=Math.min(100,state.fuel+28);
    else state.deadline+=22;
    return true;
  }
  globalThis.SignalSearch={derelict,range,baseline,pingCost,pingTime,newSearch,strength,eligible,begin,step,status,choose};
})();
