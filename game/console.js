(() => {
  'use strict';

  const flight = Expedition;
  const get = id => document.getElementById(id);
  const map = StarChart.makeMap(get('map'));
  const terrain = SurfaceRenderer.make(get('surface'));
  const pilot = PilotView.make(get('pilot'));
  const scope = get('scope');
  const targets = get('targets');
  const keys = new Set();
  const motion = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  let state = flight.newFlight();
  const audio=FlightEffects.makeAudio();
  let paused = false;
  let closeView = false, pilotView = false;
  let sound = false;
  let lastLog;
  let lastPhase;
  let lastUpgradeKey = '';
  let coachEnabled=true;
  let encounterOpen=false,encounterSite='',encounterKey='';
  function updateEncounter(){
    const offer=Encounters.offer(state),panel=get('encounter-panel');
    panel.hidden=!offer||atlasOpen;
    if(!offer){encounterOpen=false;encounterSite='';encounterKey='';return;}
    if(encounterSite!==offer.site){encounterSite=offer.site;encounterOpen=false;encounterKey='';}
    get('encounter-toggle').setAttribute('aria-expanded',String(encounterOpen));
    change('encounter-toggle',encounterOpen?'Y · Close':'Y · Open');
    get('encounter-body').hidden=!encounterOpen;
    if(!encounterOpen)return;
    const key=JSON.stringify([offer.site,offer.title,paused,offer.choices.map(o=>Encounters.affordable(state,o))]);
    if(key===encounterKey)return;
    encounterKey=key;
    change('encounter-title',offer.title);
    change('encounter-story',offer.body);
    get('encounter-options').replaceChildren(...offer.choices.map(o=>{
      const button=el('button',undefined,'encounter-choice');
      button.type='button';button.dataset.choice=o.id;
      button.disabled=paused||!Encounters.affordable(state,o);
      button.append(el('strong',o.label),el('small',Encounters.description(o)));
      button.addEventListener('click',()=>{if(!paused){transfer(s=>flight.resolveEncounter(s,offer.site,o.id));}});
      return button;
    }));
  }
  function toggleEncounter(){
    if(atlasOpen||!Encounters.offer(state))return;
    encounterOpen=!encounterOpen;encounterKey='';keys.clear();update();
  }
  let atlasOpen=false,atlasFilter='all',atlasKey='',forecastKey='',compareOpen=false,compareKey='';
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function toggleAtlas(open=!atlasOpen){
    atlasOpen=open;keys.clear();atlasKey='';
    get('atlas-panel').hidden=!open;
    get('atlas-toggle').setAttribute('aria-expanded',String(open));
    if(open){updateAtlas();get('atlas-close').focus({preventScroll:true});}
    else get('atlas-toggle').focus({preventScroll:true});
  }
  function updateAtlas(){
    if(!atlasOpen)return;
    const rows=AtlasPlanner.entries(state);
    const key=JSON.stringify([atlasFilter,state.selected,state.phase,paused,!!state.surface,rows]);
    if(key===atlasKey)return;
    atlasKey=key;
    change('atlas-progress',state.findings.size+' discoveries aboard · '+state.science+' science · '+(state.signal.revealed?'Orbital signal resolved':state.signal.bearings.length+'/2 orbital bearings'));
    const shown=rows.filter(r=>atlasFilter==='all'||(atlasFilter==='found'?r.found:!r.found));
    get('atlas-entries').replaceChildren(...shown.map(row=>{
      const card=el('article',undefined,'atlas-entry');
      card.dataset.found=String(row.found);card.style.setProperty('--site-tint',row.tint);
      const title=el('div',undefined,'atlas-entry-title');
      title.append(el('h3',row.name),el('span',row.status,'atlas-status'));
      card.append(title,el('p',row.detail),el('small',row.tag+(row.time===undefined?'':' · T+'+clock(row.time))));
      if(row.selectable){
        const btn=el('button',row.id===state.selected?'Plot / replot course':'Plot course');
        btn.type='button';btn.disabled=paused||!!state.surface||!['ready','flying'].includes(state.phase);
        btn.dataset.site=row.id;btn.addEventListener('click',()=>{select(row.id);toggleAtlas(false);});
        card.append(btn);
      }
      return card;
    }));
    if(!shown.length)get('atlas-entries').append(el('p','No discoveries yet. Recover your first sample.','atlas-empty'));
  }
  function updatePlan(site){
    const panel=get('route-plan');
    panel.hidden=!!state.surface||!['ready','flying'].includes(state.phase);
    if(panel.hidden){forecastKey='';return;}
    const key=[site.id,Math.floor(state.elapsed*1.25),state.phase,state.upgrades.size,state.signal.salvage].join(':');
    if(key===forecastKey)return;
    forecastKey=key;
    const r=AtlasPlanner.route(state,site.id);
    const value=(n,unit)=>n.toFixed(1)+unit;
    change('route-time',r&&r.arrived?value(r.seconds,'s'):'—');
    change('route-fuel',r&&r.arrived?value(r.fuel,'%'):'—');
    change('route-hull',r&&r.arrived?value(r.damage,'%'):'—');
    const risk=!r||!r.arrived?'NO SAFE ETA':r.damage>8?'HIGH LOSS':r.damage>.15?'EXPOSURE':'CLEAR';
    panel.dataset.risk=risk;
    change('route-risk',risk);
    change('route-return',!r||!r.arrived?'Course unavailable within estimate window.':site.id==='home'?'Direct guidance estimate; no future inputs.':r.back?.arrived?'Immediate return: '+value(r.back.seconds,'s')+' · '+value(r.back.remaining,'%')+' fuel left':'Return not assured. Refuel or change course.');
  }
  function updateCompare(site){
    const actual=flight.currentSite(state);
    if(actual&&flight.available(state,actual)&&actual.id!=='home')site=actual;
    const has=site.id!=='home'&&!state.surface&&!state.findings.has(site.id)&&!flight.locked(state,site)&&!['won','lost'].includes(state.phase);
    get('compare-toggle').hidden=!has;
    get('survey-comparison').hidden=!has||!compareOpen;
    if(!has||!compareOpen)return;
    const key=site.id;
    if(compareKey===key)return;
    compareKey=key;
    get('survey-comparison').replaceChildren(...AtlasPlanner.options(site).map(o=>{
      const row=el('div',undefined,'survey-option');
      row.append(el('strong',o.label+' · +'+o.science+' science'),
        el('span',o.mode==='surface'?o.cost+'% launch/ascent + driving fuel · variable time':o.cost+'% fuel · '+o.duration+'s'),
        el('p',o.reward));
      return row;
    }));
  }

  for (const site of flight.chart) {
    const option = document.createElement('option');
    option.value = site.id;
    option.textContent = site.name;
    targets.append(option);
  }

  function clock(seconds) {
    const rounded = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(rounded / 60)).padStart(2, '0') + ':' + String(rounded % 60).padStart(2, '0');
  }

  function tone(frequencies, duration = .22) {
    audio.cue(frequencies,duration);
  }

  function select(id) {
    if (paused) return;
    const before = state.selected;
    flight.target(state, id);
    if (before !== state.selected || state.autopilot) tone([290, 436]);
    update();
  }

  function updateContract(){
    const cfg=Challenges.config(state.contract);
    change('contract-brief',cfg.goal+' '+cfg.time+'s · '+cfg.fuel+'% fuel · '+cfg.hull+'% hull.');
    const best=Challenges.read()[state.contract];
    change('personal-best',best?'Personal best: '+best.science+' science · '+best.seconds+'s · '+(best.met?'contract fulfilled':'safe return'):'No completed expedition yet.');
  }
  get('contract').addEventListener('change',event=>{
    if(state.phase!=='ready')return;
    state=flight.newFlight(event.target.value);forecastKey='';compareKey='';
    updateContract();update();
  });
  function start() {
    flight.start(state);
    tone([196, 294, 392], .33);
    update();
  }

  function restart() {
    state = flight.newFlight(get('contract').value);
    lastUpgradeKey = '';forecastKey='';compareKey='';compareOpen=false;
    encounterOpen=false;encounterSite='';encounterKey='';
    updateContract();
    get('compare-toggle').setAttribute('aria-expanded','false');
    if(atlasOpen)toggleAtlas(false);
    keys.clear();
    paused = false;
    closeView = false;
    pilotView = false;
    update();
    get('launch').focus();
  }

  function pause() {
    if (state.phase !== 'flying') return;
    paused = !paused;
    keys.clear();
    update();
  }

  function survey(mode) {
    if (paused) return;
    if (flight.beginSurvey(state, mode)) tone(mode === 'core' ? [147, 220, 294] : [329, 440]);
    update();
  }

  function transfer(action) {
    if (paused) return;
    if (action(state)) tone([260, 392, 523], .35);
    update();
  }

  function toggleView() {
    if (state.surface || state.phase !== 'flying') return;
    if (pilotView) { pilotView=false; closeView=false; }
    else closeView = !closeView;
    update();
  }
  function togglePilot() {
    if (state.surface || state.phase !== 'flying') return;
    pilotView = !pilotView;
    keys.clear();
    update();
  }

  get('encounter-toggle').addEventListener('click',toggleEncounter);
  get('atlas-toggle').addEventListener('click',()=>toggleAtlas());
  get('atlas-close').addEventListener('click',()=>toggleAtlas(false));
  for(const button of document.querySelectorAll('[data-atlas-filter]')){
    button.addEventListener('click',()=>{
      atlasFilter=button.dataset.atlasFilter;
      for(const b of document.querySelectorAll('[data-atlas-filter]'))b.setAttribute('aria-pressed',String(b===button));
      updateAtlas();
    });
  }
  get('compare-toggle').addEventListener('click',()=>{
    compareOpen=!compareOpen;compareKey='';
    get('compare-toggle').setAttribute('aria-expanded',String(compareOpen));
    updateCompare(flight.byId(state.selected));
  });
  get('camera').addEventListener('click', toggleView);
  get('pilot-camera').addEventListener('click', togglePilot);
  get('listen').addEventListener('click',()=>transfer(flight.listen));
  get('relic-fuel').addEventListener('click',()=>transfer(s=>flight.chooseRelic(s,'fuel')));
  get('relic-time').addEventListener('click',()=>transfer(s=>flight.chooseRelic(s,'time')));
  get('pilot').addEventListener('pointerdown',event=>{
    const site=pilot.hit(event.clientX,event.clientY);
    if(site)select(site.id);
  });
  get('land').addEventListener('click', () => transfer(flight.land));
  get('rover-action').addEventListener('click', () => transfer(flight.surfaceAction));
  get('rover-abort').addEventListener('click', () => transfer(flight.abortSurface));
  get('launch').addEventListener('click', start);
  get('restart').addEventListener('click', restart);
  get('pause').addEventListener('click', pause);
  get('sweep').addEventListener('click', () => survey('remote'));
  get('core').addEventListener('click', () => survey('core'));
  get('special').addEventListener('click', () => {
    if (paused) return;
    const action = get('special').dataset.action;
    if (action === 'abort') {
      flight.cancelSurvey(state);
      update();
    } else {
      transfer(action === 'relay' ? flight.relay : flight.extract);
    }
  });
  get('sound').addEventListener('click', async () => {
    sound = await audio.toggle();
    if(sound)tone([262,392]);
    get('sound').textContent = sound ? 'Audio on' : 'Audio off';
    get('sound').setAttribute('aria-pressed', sound);
  });
  targets.addEventListener('change', event => select(event.target.value));
  get('map').addEventListener('pointerdown', event => {
    const site = map.hit(event.clientX, event.clientY);
    if (site) select(site.id);
  });
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if(event.code==='KeyT'&&!event.repeat){event.preventDefault();toggleAtlas();return;}
    if(atlasOpen){if(event.code==='Escape'){event.preventDefault();toggleAtlas(false);}return;}
    if(event.code==='KeyY'&&!event.repeat){event.preventDefault();toggleEncounter();return;}
    // Arrow keys retain native destination selection; WASD always controls the craft.
    if (event.target instanceof HTMLSelectElement && (event.code.startsWith('Arrow') || event.code === 'Space')) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement && !event.target.disabled && state.phase !== 'flying') return;
    if (motion.has(event.code)) {
      if (state.phase === 'flying') {
        event.preventDefault();
        keys.add(event.code);
      }
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Escape') pause();
    if (event.code === 'KeyV') toggleView();
    if (event.code === 'KeyQ') togglePilot();
    if (event.code === 'KeyR') transfer(flight.listen);
    if (event.code === 'KeyL') transfer(flight.land);
    if (event.code === 'KeyF' && state.surface) transfer(flight.surfaceAction);
    else if (event.code === 'KeyF') survey('remote');
    if (event.code === 'KeyC') survey('core');
    if (event.code === 'KeyE') transfer(flight.extract);
    if (event.code === 'KeyJ') transfer(flight.relay);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function axes() {
    const pressed = (...names) => +names.some(name => keys.has(name));
    const x=pressed('ArrowRight','KeyD')-pressed('ArrowLeft','KeyA');
    const y=pressed('ArrowDown','KeyS')-pressed('ArrowUp','KeyW');
    if(pilotView&&!state.surface){
      const cam=PilotView.camera(state);
      return {x:cam.right.x*x-cam.forward.x*y,y:cam.right.y*x-cam.forward.y*y,brake:keys.has('Space')};
    }
    return {x,y,brake:keys.has('Space')};
  }

  function change(id, text) {
    const node = get(id);
    if (node.textContent !== text) node.textContent = text;
  }

  function percent(id, number) {
    const node = get(id);
    const text = String(Math.ceil(number));
    if (node.firstChild.nodeValue !== text) node.firstChild.nodeValue = text;
    get(id + '-bar').style.width = number + '%';
  }

  function updateLog() {
    if (lastLog === state.log[0]) return;
    lastLog = state.log[0];
    if (lastLog.kind === 'find') {
      tone([330, 495, 624], .28);
      change('discovery-title', lastLog.label);
      change('discovery-detail', lastLog.text);
    }
    change('log-count', String(state.log.length).padStart(2, '0') + (state.log.length === 1 ? ' EVENT' : ' EVENTS'));
    get('log').replaceChildren(...state.log.map(item => {
      const line = document.createElement('li');
      const time = document.createElement('time');
      const details = document.createElement('div');
      const title = document.createElement('strong');
      const text = document.createElement('p');
      line.dataset.kind = item.kind;
      time.textContent = clock(item.time);
      title.textContent = item.label;
      text.textContent = item.text;
      details.append(title, text);
      line.append(time, details);
      return line;
    }));
  }

  function updateSurvey() {
    const surface = state.surface;
    const roverAction = get('rover-action');
    const roverAbort = get('rover-abort');
    get('sweep').hidden = get('core').hidden = !!surface;
    roverAction.hidden = roverAbort.hidden = !surface;
    const land = get('land');
    const signal=state.signal, listening=get('listen'), signalStatus=get('signal-status');
    const detected=!signal.revealed&&(SignalSearch.strength(state.position)>0||signal.bearings.length>0||!!signal.ping);
    listening.hidden=!!surface||state.phase!=='flying'||!detected;
    listening.disabled=paused||!SignalSearch.eligible(state);
    signalStatus.hidden=listening.hidden;
    if(!signalStatus.hidden)change('signal-status',SignalSearch.status(state));
    get('relic-choice').hidden=!!surface||state.phase!=='flying'||signal.salvage!=='pending';
    get('relic-fuel').disabled=get('relic-time').disabled=paused;
    if (surface) {
      land.hidden = get('special').hidden = true;
      const returning = surface.stage === 'return';
      const triangulating = surface.stage === 'triangulate';
      const destination = SurfaceMission.objective(surface);
      const inRange = SurfaceMission.near(surface, destination);
      roverAction.disabled = paused || state.phase !== 'flying' || !inRange;
      roverAbort.disabled = paused || state.phase !== 'flying';
      change('rover-action', returning ? 'F · Launch from lander' : triangulating ? 'F · Record bearing ' + destination.id : surface.stage === 'scan' ? 'F · Scan sample' : 'F · Collect sample');
      change('survey-status', returning ? 'RETURN TO LANDER' : triangulating ? 'BEARINGS ' + surface.bearings.length + '/2' : surface.stage === 'scan' ? 'LOCATE SAMPLE' : 'SAMPLE IDENTIFIED');
      change('transfer-message', surface.notice || 'Drive with WASD or arrows. Keep 4% fuel for ascent. Clock and radiation remain active.');
      return;
    }
    const close = flight.currentSite(state);
    const able = !paused && flight.available(state, close);
    const surveyed = close && state.findings.has(close.id);
    const sampling = state.survey;
    const choosing = able && close.id !== 'home' && !surveyed && !sampling && !signal.ping;
    const planned=choosing?close:flight.byId(state.selected);
    const opts=AtlasPlanner.options(planned);
    const label=o=>o?o.cost+'% · +'+o.science:'—';
    change('sweep-cost',label(opts[0]));
    change('core-cost',label(opts[1]));
    change('land-cost',opts[2]?'12%+ · +'+opts[2].science:'8% FUEL');
    const sweep = get('sweep');
    const core = get('core');
    const special = get('special');
    land.hidden = !close || !SurfaceMission.sites[close.id] || surveyed || !!sampling;
    land.disabled = paused || !flight.canLand(state, close);
    sweep.disabled = !choosing || state.fuel < 2;
    core.disabled = !choosing || state.fuel < 7;
    const canJump = able && close.id === 'echo' && state.upgrades.has('relay') && !state.relayUsed;
    const canLeave = able && close.id === 'home' && state.findings.size >= 3;
    special.hidden = !sampling && !canJump && !canLeave;
    special.disabled = paused;
    if (sampling) {
      special.dataset.action = 'abort';
      change('special', 'Abort survey');
    } else if (canJump || canLeave) {
      special.dataset.action = canJump ? 'relay' : 'leave';
      change('special', canJump ? 'J  ·  Jump to Haven Gate' : 'E  ·  Deliver findings');
    }
    let status = 'STANDBY';
    let hint = 'Hold near a world to survey.';
    if (signal.ping) {
      status='LISTENING';
      hint='Hold position. Signal acquisition · '+Math.max(0,signal.ping.remaining).toFixed(1)+' s';
    } else if (sampling) {
      status = sampling.mode === 'core' ? 'CORING' : 'SWEEPING';
      hint = 'Sample acquiring · ' + Math.max(0, sampling.remaining).toFixed(1) + ' s';
    } else if (canLeave) {
      status = 'EXTRACTION OPEN';
      hint = 'Return the findings to complete this expedition.';
    } else if (canJump) {
      status = 'JUMP ONLINE';
      hint = 'One jump remains. You can keep exploring first.';
    } else if (choosing) {
      status = 'IN RANGE';
      hint = (!land.hidden && land.disabled ? 'Rover needs 17% propellant. ' : '') + 'Sweep +' + close.value + ' science · Core +' + (close.value + 15) + ' and a deeper find.';
    } else if (surveyed) {
      status = 'CATALOGUED';
      hint = 'Choose your next destination.';
    } else if (close?.id === 'home' && state.phase === 'flying') {
      hint = 'Deliver three findings to open Haven Gate.';
    }
    change('survey-status', status);
    change('transfer-message', state.message || hint);
  }

  function update() {
    percent('fuel', state.fuel);
    percent('hull', state.hull);
    const remainder = Math.max(0, state.deadline - state.elapsed);
    change('time', clock(remainder));
    get('time-bar').style.width = Math.min(100, remainder / state.initialDeadline * 100) + '%';
    const hint=coachEnabled&&state.contract==='standard'&&!paused&&!atlasOpen&&!encounterOpen?Challenges.hint(state):'';
    get('flight-coach').hidden=!hint;
    if(hint)change('coach-text',hint);
    change('science', String(state.science));
    change('science-detail', state.findings.size >= 3 ? state.findings.size + ' findings aboard' : state.findings.size + ' / 3 finds');
    const latestFind = state.log.find(item => item.kind === 'find');
    const toast = get('discovery-toast');
    toast.hidden = state.phase !== 'flying' || !!state.surface || !latestFind || state.elapsed - latestFind.time > 4.8;
    if (!toast.hidden) {
      change('discovery-title', latestFind.label);
      change('discovery-detail', latestFind.text);
    }
    change('mission-goal', state.surface
      ? (state.surface.stage === 'return' ? 'Sample secured · Return to lander' : state.surface.stage === 'triangulate' ? 'Record any 2 of 3 signal bearings · ' + state.surface.bearings.length + '/2' : 'Locate signal · Scan · Recover sample')
      : state.findings.size >= 3 ? 'Haven Gate open · Explore further or evacuate'
      : 'Recover ' + (3-state.findings.size) + ' more ' + (state.findings.size === 2 ? 'finding' : 'findings') + ' · Return to Haven Gate');

    if(state.phase==='flying'&&state.contract!=='standard'&&!state.surface){
      change('mission-goal',Challenges.config(state.contract).name+' · '+Challenges.objective(state).text);
    }
    const site = flight.byId(state.selected);
    for (const option of targets.options) {
      const lock = flight.locked(state, flight.byId(option.value));
      option.disabled = lock;
      option.hidden = !flight.visible(state, flight.byId(option.value));
      if (option.value === 'archive') option.textContent = lock ? 'Uncharted signal' : 'Last Archive';
    }
    if (targets.value !== state.selected) targets.value = state.selected;
    targets.disabled = paused || !!state.surface || ['won', 'lost'].includes(state.phase);
    change('target-distance', state.surface ? 'ON SURFACE' : Math.round(flight.distance(site, state.position) * 2.7) + ' KM');
    const landing = SurfaceMission.sites[site.id];
    change('target-description', landing && !state.findings.has(site.id) ? site.reward + ' Land for ' + landing.upgrade.toLowerCase() + '.' + (landing.anchors ? ' Triangulate two towers.' : '') : site.reward);
    const piloting=pilotView&&!state.surface&&state.phase==='flying';
    get('surface').hidden = !state.surface;
    get('map').hidden = !!state.surface||piloting;
    get('pilot').hidden = !piloting;
    get('camera').hidden = get('pilot-camera').hidden = !!state.surface || state.phase !== 'flying';
    get('camera').setAttribute('aria-pressed', closeView&&!pilotView);
    get('pilot-camera').setAttribute('aria-pressed',piloting);
    change('camera', closeView||piloting ? 'V · System chart' : 'V · Flight view');
    change('pilot-camera',piloting?'Q · Exit pilot':'Q · Pilot view');
    change('view-label', state.surface ? 'SURFACE OPERATIONS' : piloting?'PEREGRINE · LIVE FLIGHT':closeView && state.phase === 'flying' ? 'FLIGHT CAMERA' : 'NAVIGATION');
    change('view-title', state.surface?.terrain.name || ((piloting||closeView) && state.phase === 'flying' ? 'Approach to ' + site.name : 'Helios system'));
    change('target-signal', state.findings.has(site.id) ? 'FINDING RECORDED' : site.tag.toUpperCase());

    const alert = !!state.wave, forecast=FlightEffects.forecast(state);
    const sheltered = state.shadow?.id;
    get('flare').parentElement.dataset.alert = alert && !sheltered;
    change('flare', alert ? (sheltered ? 'FLARE · IN SHADOW' : 'FLARE FRONT ACTIVE') : 'FLARE IN ' + clock(state.nextFlare - state.elapsed));
    const meter=get('radiation-meter');
    meter.hidden=state.phase!=='flying';
    meter.dataset.safe=String(!!sheltered);
    meter.dataset.contact=String(forecast.contact);
    change('radiation-status',forecast.label);
    change('radiation-detail',sheltered?'Umbra of '+state.shadow.name:forecast.imminent?'Seek planetary shadow':'Estimated arrival at current range');
    get('radiation-bar').style.width=(forecast.imminent?Math.max(7,forecast.level*100):0)+'%';
    const upgrades=[...state.upgrades].filter(x=>['recycler','drive','shield','relay','archive'].includes(x));
    if(state.signal.salvage==='fuel'||state.signal.salvage==='time')upgrades.push(state.signal.salvage==='fuel'?'reserve':'stabilizer');
    const upgradeKey=upgrades.join(',');
    if(upgradeKey!==lastUpgradeKey || (!upgradeKey&&!get('installed-upgrades').hidden)){
      lastUpgradeKey=upgradeKey;
      const labels={recycler:'Fuel recycler',drive:'Efficient drive',shield:'Heat shield',relay:'Relay jump',archive:'Archive chart',reserve:'Reserve cell',stabilizer:'Time stabilizer'};
      const panel=get('installed-upgrades');
      panel.hidden=!upgrades.length;
      panel.replaceChildren(...upgrades.map(id=>{const tag=document.createElement('span');tag.textContent=labels[id];return tag;}));
    }
    audio.update(state,paused);
    const speed = Math.round(Math.hypot(state.velocity.x, state.velocity.y));
    let mode = state.phase === 'won' ? 'EVACUATION COMPLETE' : state.phase === 'lost' ? 'FLIGHT TERMINATED' : 'AT HAVEN GATE';
    if (state.phase === 'flying') {
      const control = state.surface ? 'ROVER' : state.survey ? 'SAMPLING' : state.autopilot ? 'GUIDANCE' : state.hold ? 'HOLDING' : 'MANUAL';
      mode = paused ? 'FLIGHT PAUSED' : state.surface ? 'WASD · DRIVE   /   F · INTERACT' : control + '  ·  ' + speed + ' M/S' + (sheltered ? '  ·  SHADOW' : '');
    }
    change('mode', mode);
    const pauseButton = get('pause');
    change('pause', paused ? 'Resume' : 'Pause');
    pauseButton.disabled = state.phase !== 'flying';
    pauseButton.setAttribute('aria-pressed', paused);

    if (lastPhase !== state.phase) {
      lastPhase = state.phase;
      get('brief').hidden = state.phase !== 'ready';
      get('end-panel').hidden = !['won', 'lost'].includes(state.phase);
      if (['won', 'lost'].includes(state.phase)) {
        const won = state.phase === 'won';
        const rating = state.science >= 170 ? 'DEEP ATLAS' : state.science >= 110 ? 'SENIOR SURVEY' : 'FLIGHT RECOVERED';
        change('end-eyebrow', won ? rating : 'SIGNAL LOST');
        change('end-title', won ? 'The atlas is home.' : 'Expedition ended.');
        change('end-summary', state.end);
        const values=[['FINDINGS',String(state.findings.size)],['SCIENCE',String(state.science)],['TIME LEFT',clock(state.deadline-state.elapsed)]];
        get('debrief-stats').replaceChildren(...values.map(([label,value])=>{
          const cell=document.createElement('div'),title=document.createElement('span'),number=document.createElement('strong');
          title.textContent=label;number.textContent=value;cell.append(title,number);return cell;
        }));
        const atlas=get('debrief-atlas');
        const heading=document.createElement('p');heading.textContent=won?'ATLAS DELIVERED · '+Math.ceil(state.fuel)+'% FUEL · '+Math.ceil(state.hull)+'% HULL':'FINDINGS LOST WITH THE EXPEDITION';
        const findings=document.createElement('div');
        for(const [id,type] of state.findings){
          const tag=document.createElement('span');
          tag.textContent=flight.byId(id).name+' · '+({surface:'Sample',core:'Core',remote:'Sweep'}[type]||type);
          findings.append(tag);
        }
        atlas.replaceChildren(heading,findings);
        const objective=Challenges.objective(state),record=Challenges.record(state);
        change('contract-result',Challenges.config(state.contract).name+' · '+(won?(objective.met?'CONTRACT FULFILLED':'SAFE RETURN · BONUS GOAL INCOMPLETE'):'CONTRACT FAILED')+(record?.improved?' · PERSONAL BEST':''));
        get('end-panel').dataset.won=String(won);
        get('restart').focus({ preventScroll: true });
      }
    }
    updateSurvey();
    updateLog();
    updatePlan(site);
    updateCompare(site);
    updateAtlas();
    updateEncounter();
  }

  let previous = performance.now();
  let pulse = 0;
  let sinceUpdate = 0;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  function frame(now) {
    const seconds = Math.min(.07, (now - previous) / 1000);
    previous = now;
    if (!paused) {
      if (!quiet.matches || state.phase === 'flying') pulse += seconds;
      if (seconds) {
        const inputs = axes();
        for (let slice = 0; slice < 3; slice++) flight.step(state, seconds / 3, inputs);
      }
    }
    sinceUpdate += seconds;
    if (sinceUpdate > .08) {
      update();
      sinceUpdate = 0;
    }
    if (state.surface) terrain.render(state.surface, state.exposure);
    else if(pilotView&&state.phase==='flying')pilot.render(state,pulse,quiet.matches);
    else map.render(state, pulse, closeView && state.phase === 'flying');
    if (state.surface) terrain.renderScope(scope, state.surface);
    else StarChart.renderScope(scope, state, pulse);
    requestAnimationFrame(frame);
  }
  updateContract();
  update();
  requestAnimationFrame(frame);
})();
