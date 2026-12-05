(() => {
  'use strict';
  const f=Expedition, advance=f.step;
  const STEP=1/60, LIMIT=22;
  // Forecasts run the very same flight controller on an isolated copy.
  // No real fuel, time, rewards, log entries or input state can be changed.
  function copy(s){
    return {...s,position:{...s.position},velocity:{...s.velocity},
      wave:s.wave?{...s.wave}:null, findings:new Map(s.findings),
      upgrades:new Set(s.upgrades),catalog:new Map(s.catalog),encounters:new Map(s.encounters),
      log:s.log.slice(),path:s.path.map(p=>({...p})),
      survey:s.survey?{...s.survey}:null,surface:s.surface?JSON.parse(JSON.stringify(s.surface)):null,
      signal:JSON.parse(JSON.stringify(s.signal))};
  }
  function leg(source,id){
    const site=f.byId(id);
    if(!site||f.locked(source,site)||source.surface||!['ready','flying'].includes(source.phase))return null;
    const s=copy(source);
    f.start(s);
    const elapsed=s.elapsed,fuel=s.fuel,hull=s.hull;
    f.target(s,id);
    let steps=0;
    const arrived=()=>f.available(s,site)&&s.selected===id;
    while(!arrived()&&s.phase==='flying'&&steps<LIMIT/STEP){advance(s,STEP);steps++;}
    return {arrived:arrived(),seconds:s.elapsed-elapsed,fuel:Math.max(0,fuel-s.fuel),
      damage:Math.max(0,hull-s.hull),remaining:s.fuel,timeLeft:Math.max(0,s.deadline-s.elapsed),
      sheltered:!!s.shadow,reason:s.phase==='lost'?s.end:'Autopilot did not reach survey range in the estimate window.',state:s};
  }
  function route(source,id){
    const first=leg(source,id);
    if(!first)return null;
    const back=first.arrived&&id!=='home'?leg(first.state,'home'):null;
    // Return estimate assumes immediate departure, not future survey rewards.
    return {...first,back:back?{arrived:back.arrived,seconds:back.seconds,fuel:back.fuel,
      damage:back.damage,remaining:back.remaining,timeLeft:back.timeLeft}:null};
  }
  const rewards={
    fuel:{remote:'Recover up to 19% fuel',core:'Recover up to 36% fuel',surface:'Recover up to 44% fuel; 18% less flight burn'},
    hull:{remote:'Repair up to 23% hull',core:'Repair up to 55% hull'},
    relay:{remote:'Chart transmission',core:'Unlock one return jump'},
    drive:{remote:'Map atmospheric shear',core:'30% less flight fuel burn'},
    shield:{remote:'Map thermal signature',core:'Cut flare damage by two thirds'},
    time:{remote:'Add 9s to deadline',core:'Add 23s to deadline'},
    archive:{remote:'Unlock Last Archive',core:'Unlock Last Archive',surface:'Two tower bearings; unlock Last Archive'},
    record:{remote:'Save last transmission',core:'Save last transmission'},
    relic:{remote:'Recover transmission',core:'Choose +28% fuel or +22s time'},
  };
  const descriptions={remote:'Sweep',core:'Core',surface:'Rover sample'};
  function options(site){
    if(!site||site.id==='home')return [];
    const result=['remote','core'].map(mode=>({...f.statsFor(site,mode),mode,label:descriptions[mode],reward:rewards[site.bonus][mode]}));
    if(SurfaceMission.sites[site.id])result.push({mode:'surface',label:'Rover',cost:SurfaceMission.landingCost+SurfaceMission.ascentCost,
      science:site.value+28,duration:null,reward:rewards[site.bonus].surface});
    return result;
  }
  function entries(state){
    const rows=[];
    for(const site of f.chart){
      if(!f.visible(state,site))continue;
      const mode=state.findings.get(site.id),record=state.catalog.get(site.id);
      const sealed=f.locked(state,site);
      rows.push({id:site.id,name:sealed?'Uncharted archive signal':site.name,tint:site.tint,
        status:site.id==='home'?(state.findings.size>=3?'EXTRACTION OPEN':'NEEDS 3 FINDINGS'):sealed?'LOCKED':mode?'CATALOGUED':'UNSURVEYED',
        detail:sealed?'Investigate Ashen Crown or collect four findings.':record?record.detail+(state.encounters.has(site.id)?' '+state.encounters.get(site.id).detail:''):site.reward,
        tag:mode?descriptions[mode]+' · +'+(record?.science??site.value)+' science':site.tag,
        time:record?.time,selectable:!sealed,found:!!mode});
    }
    if(!state.signal.revealed)rows.push({id:null,name:'Unknown orbital transmission',tint:'#c8b1eb',status:'UNRESOLVED',
      detail:state.signal.bearings.length?'First bearing recorded. Move to a separated listening position.':'Listen near Vesper or Anvil when the instruments detect a signal.',
      tag:state.signal.bearings.length+'/2 bearings',selectable:false,found:false});
    return rows;
  }
  globalThis.AtlasPlanner={leg,route,options,entries};
})();
