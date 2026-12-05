(() => {
  'use strict';
  // Optional local encounters are driven by real discoveries and resource state.
  // They neither create fake findings nor interrupt automatic guidance.
  const stories={
    vesper:[
      {title:'A voice inside the storm',body:'The weather probe carries a final message from the abandoned weather station. Its battery is nearly exhausted.',
       choices:[{id:'record',label:'Preserve the voice',cost:{fuel:5},gain:{science:18},detail:'The final weather report was preserved for the archive.'},
                {id:'salvage',label:'Salvage its battery',cost:{hull:6},gain:{fuel:14},detail:'The probe powered your reserve tank. The voice fell silent.'}]},
      {title:'The eye of the storm',body:'A drifting probe has mapped a quiet pocket inside the gas giant’s turbulent atmosphere.',
       choices:[{id:'record',label:'Download storm record',cost:{fuel:5},gain:{science:18},detail:'The atmospheric record survived the collapse.'},
                {id:'salvage',label:'Recover coolant',cost:{hull:6},gain:{fuel:14},detail:'Recovered coolant was converted into propellant.'}]}
    ],
    anvil:[
      {title:'An unfinished evacuation',body:'An abandoned maintenance drone is still trying to send the dock workers’ last messages.',
       choices:[{id:'record',label:'Relay the messages',cost:{fuel:6},gain:{science:24},detail:'The dock workers’ final transmissions are aboard.'},
                {id:'salvage',label:'Recover repair drone',cost:{fuel:9},gain:{hull:22},detail:'The drone repaired damaged hull panels.'}]},
      {title:'The silent workshop',body:'A workshop’s emergency computer offers its engineering archive or its remaining repair supplies.',
       choices:[{id:'record',label:'Save engineering archive',cost:{fuel:6},gain:{science:24},detail:'The yard’s engineering knowledge was preserved.'},
                {id:'salvage',label:'Recover repair supplies',cost:{fuel:9},gain:{hull:22},detail:'The workshop supplies restored hull integrity.'}]}
    ],
    archive:[
      {title:'The last constellation',body:'The archive holds a map of every colony that once watched Helios. There is just enough power for one final transfer.',
       choices:[{id:'record',label:'Save the constellation',cost:{fuel:8},gain:{science:32},detail:'The names and positions of the lost colonies survive.'},
                {id:'salvage',label:'Recover reserve power',cost:{fuel:4},gain:{time:12},detail:'The archive’s reserve power stabilized the evacuation timer.'}]}
    ]
  };
  function offer(s){
    if(s.phase!=='flying'||s.surface||s.survey||s.signal.ping)return null;
    const site=Expedition.currentSite(s);
    if(!site||!Expedition.available(s,site)||!s.findings.has(site.id)||s.encounters.has(site.id)||!stories[site.id])return null;
    // Stable within a visit: discovery time and contract select a narrative
    // variation without consuming RNG in the route forecast.
    const variants=stories[site.id], record=s.catalog.get(site.id);
    const index=(Math.floor((record?.time||0)*10)+(s.contract==='courier'?1:0))%variants.length;
    return {site:site.id,...variants[index]};
  }
  function affordable(s,o){
    if(!o)return false;
    return s.fuel>(o.cost.fuel||0)&&s.hull>(o.cost.hull||0);
  }
  function resolve(s,siteId,choice){
    const e=offer(s);
    if(!e||e.site!==siteId)return null;
    const o=e.choices.find(v=>v.id===choice);
    if(!affordable(s,o))return null;
    const before={fuel:s.fuel,hull:s.hull,science:s.science,deadline:s.deadline};
    s.fuel=Math.min(100,s.fuel-(o.cost.fuel||0)+(o.gain.fuel||0));
    s.hull=Math.min(100,s.hull-(o.cost.hull||0)+(o.gain.hull||0));
    s.science+=o.gain.science||0;
    s.deadline+=o.gain.time||0;
    const result={title:e.title,choice:o.label,detail:o.detail,time:s.elapsed,
      delta:{fuel:s.fuel-before.fuel,hull:s.hull-before.hull,science:s.science-before.science,time:s.deadline-before.deadline}};
    s.encounters.set(siteId,result);
    return result;
  }
  function description(o){
    const names={fuel:'% fuel',hull:'% hull',science:' science',time:'s time'};
    return [...Object.entries(o.cost).map(([k,v])=>'−'+v+names[k]),
      ...Object.entries(o.gain).map(([k,v])=>'+'+(k==='fuel'||k==='hull'?'up to ':'')+v+names[k])].join(' · ');
  }
  globalThis.Encounters={offer,affordable,resolve,description};
})();
