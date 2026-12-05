(() => {
  'use strict';
  // Optional expedition contracts. The default flight is unchanged.
  const modes=Object.freeze({
    standard:{name:'Pathfinder',time:132,fuel:100,hull:100,flare:13,interval:22,goal:'Recover three findings and return safely.'},
    courier:{name:'Emergency courier',time:94,fuel:72,hull:85,flare:9,interval:19,goal:'Return with three findings, at least 25% fuel and 20 seconds remaining.'},
    archive:{name:'Deep archivist',time:150,fuel:90,hull:100,flare:12,interval:20,goal:'Return with both rover samples and at least five findings.'}
  });
  function config(id){return modes[id]||modes.standard;}
  function objective(s){
    const count=s.findings.size;
    const surfaces=[...s.findings.values()].filter(v=>v==='surface').length;
    const left=Math.max(0,s.deadline-s.elapsed);
    if(s.contract==='courier')return {met:count>=3&&s.fuel>=25&&left>=20,text:count+'/3 finds · '+Math.floor(s.fuel)+'/25% fuel · '+Math.floor(left)+'/20s reserve'};
    if(s.contract==='archive')return {met:count>=5&&surfaces>=2,text:count+'/5 finds · '+surfaces+'/2 rover samples'};
    return {met:count>=3,text:count+'/3 findings'};
  }
  // Personal records are optional and local. Failure to access storage never
  // affects a flight; failed expeditions cannot overwrite a successful record.
  const storageKey='umbra-atlas-records-v1';
  function read(){
    try{const v=JSON.parse(localStorage.getItem(storageKey)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}
    catch{return {};}
  }
  function record(s){
    if(s.phase!=='won')return null;
    const r={science:s.science,findings:s.findings.size,seconds:Math.round(s.elapsed*10)/10,met:objective(s).met};
    const records=read(), old=records[s.contract];
    const better=!old||(r.met&&!old.met)||(r.met===old.met&&(r.science>old.science||(r.science===old.science&&r.seconds<old.seconds)));
    if(better){records[s.contract]=r;try{localStorage.setItem(storageKey,JSON.stringify(records));}catch{}}
    return {best:better?r:old,improved:better};
  }
  function hint(s){
    if(s.phase!=='flying')return '';
    if(s.surface)return '';
    if(s.findings.size>=3)return 'Three findings secured. Select Haven Gate to evacuate, or continue exploring.';
    if(s.survey||s.signal.ping)return 'Keep position until the instrument finishes. Moving cancels the operation.';
    if(!s.findings.size){
      if(!s.autopilot&&!s.hold)return 'Click Boreal or select a destination to engage guidance.';
      const site=Expedition.currentSite(s);
      if(Expedition.available(s,site)&&site.id!=='home')return 'In survey range: F for a quick discovery, C for a core, L to land when available.';
      return 'Guidance flies automatically. Planetary shadows shield you from flares.';
    }
    return '';
  }
  globalThis.Challenges={modes,config,objective,record,read,hint};
})();
