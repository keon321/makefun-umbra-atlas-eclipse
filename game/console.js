(() => {
  'use strict';

  const flight = Expedition;
  const get = id => document.getElementById(id);
  const map = StarChart.makeMap(get('map'));
  const cockpit = Cockpit.makeView(get('cockpit'));
  const surface = Surface.makeView(get('surface'));
  const scope = get('scope');
  const targets = get('targets');
  const keys = new Set();
  const motion = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  let state = flight.newFlight();
  let audio;
  let paused = false;
  let sound = false;
  let cockpitActive = false;
  let lastLog;
  let lastPhase;
  let lastSequence = 0;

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
    if (!sound || !audio || audio.state !== 'running') return;
    frequencies.forEach((hz, index) => {
      const at = audio.currentTime + index * .11;
      const frequency = audio.createOscillator();
      const volume = audio.createGain();
      frequency.type = index === 0 ? 'sine' : 'triangle';
      frequency.frequency.setValueAtTime(hz, at);
      volume.gain.setValueAtTime(.001, at);
      volume.gain.exponentialRampToValueAtTime(.055, at + .036);
      volume.gain.exponentialRampToValueAtTime(.001, at + duration);
      frequency.connect(volume);
      volume.connect(audio.destination);
      frequency.start(at);
      frequency.stop(at + duration + .02);
    });
  }

  function select(id) {
    if (paused) return;
    const before = state.selected;
    flight.target(state, id);
    if (before !== state.selected || state.autopilot) tone([290, 436]);
    update();
  }

  function start() {
    flight.start(state);
    tone([196, 294, 392], .33);
    update();
  }

  function restart() {
    state = flight.newFlight();
    lastSequence = 0;
    keys.clear();
    paused = false;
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

  get('launch').addEventListener('click', start);
  get('restart').addEventListener('click', restart);
  get('pause').addEventListener('click', pause);
  function toggleView() {
    if (state.surface) return;
    cockpitActive = !cockpitActive;
    get('map').hidden = cockpitActive;
    get('cockpit').hidden = !cockpitActive;
    get('view').textContent = cockpitActive ? 'System map' : 'Cockpit view';
    get('view').setAttribute('aria-pressed', cockpitActive);
  }
  get('view').addEventListener('click', toggleView);
  function surfaceAction() {
    if (paused || state.phase !== 'flying') return;
    const changed = state.surface ? flight.takeoff(state) : flight.land(state);
    if (changed) keys.clear();
    update();
  }
  get('land').addEventListener('click', surfaceAction);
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
    sound = !sound;
    if (sound) {
      try {
        audio ??= new AudioContext();
        await audio.resume();
        tone([262, 392]);
      } catch {
        sound = false;
      }
    }
    get('sound').textContent = sound ? 'Audio on' : 'Audio off';
    get('sound').setAttribute('aria-pressed', sound);
  });
  targets.addEventListener('change', event => select(event.target.value));
  get('intercept').addEventListener('click', respondToRescue);
  get('rescue-fast').addEventListener('click', () => transfer(current => flight.linkLifeboat(current, true)));
  get('map').addEventListener('pointerdown', event => {
    const site = map.hit(event.clientX, event.clientY);
    if (site) select(site.id);
  });
  get('cockpit').addEventListener('pointerdown', event => {
    const site = cockpit.hit(event.clientX, event.clientY);
    if (site) select(site.id);
  });
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (motion.has(event.code) && event.target instanceof HTMLSelectElement) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement && !event.target.disabled) return;
    if (motion.has(event.code)) {
      if (state.phase === 'flying') {
        event.preventDefault();
        keys.add(event.code);
      }
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Escape') pause();
    if (event.code === 'KeyV' && !(event.target instanceof HTMLSelectElement)) toggleView();
    if (event.code === 'KeyL' && !(event.target instanceof HTMLSelectElement)) surfaceAction();
    if (event.code === 'KeyF') survey('remote');
    if (event.code === 'KeyC') survey('core');
    if (event.code === 'KeyE') transfer(flight.extract);
    if (event.code === 'KeyJ') transfer(flight.relay);
    if (event.code === 'KeyR') respondToRescue();
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function axes() {
    const pressed = (...names) => +names.some(name => keys.has(name));
    return {
      x: pressed('ArrowRight', 'KeyD') - pressed('ArrowLeft', 'KeyA'),
      y: pressed('ArrowDown', 'KeyS') - pressed('ArrowUp', 'KeyW'),
      brake: keys.has('Space'),
    };
  }

  function change(id, text) {
    const node = get(id);
    if (node.textContent !== text) node.textContent = text;
  }

  function respondToRescue() {
    if (paused || state.phase !== 'flying' || state.rescue.phase !== 'signal' || state.survey?.mode === 'rescue') return;
    if (flight.available(state, flight.rescueSite)) transfer(flight.linkLifeboat);
    else select(flight.rescueSite.id);
  }

  function updateRescue() {
    const active = state.phase === 'flying' && !state.surface && state.rescue.phase === 'signal';
    get('distress').hidden = !active;
    if (!active) return;
    const tether = state.survey?.mode === 'rescue' ? state.survey : null;
    const inRange = !state.surface && flight.available(state, flight.rescueSite);
    const enRoute = state.autopilot && state.selected === flight.rescueSite.id;
    const remaining = state.rescue.expires - state.elapsed;
    change('distress-time', clock(remaining));
    get('distress-bar').style.width = flight.clamp(remaining / flight.rescueWindow * 100, 0, 100) + '%';
    change('distress-task', tether ? 'Crew crossing · ' + tether.remaining.toFixed(1) + ' s' : 'Rescue the crew for an extra finding and 8 s to evacuate.');
    const button = get('intercept');
    if (!tether) change('distress-task', 'Standard transfer: 3.2 s, free. Fast transfer: 1.4 s, 8% fuel. Crew adds one finding and 8 s.');
    get('rescue-fast').hidden = !inRange || !!tether;
    get('rescue-fast').disabled = paused || state.fuel < 8;
    button.disabled = paused || !!tether || (enRoute && !inRange);
    change('intercept', tether ? 'Hold position' : inRange ? 'R · Deploy rescue tether' : enRoute ? 'Intercept underway' : 'R · Plot intercept');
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
    if (lastLog.kind === 'find') tone([330, 495, 624], .28);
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
    const close = flight.currentSite(state);
    const able = !paused && !state.surface && flight.available(state, close);
    const surveyed = close && state.findings.has(close.id);
    const sampling = state.survey;
    const choosing = able && close.id !== 'home' && close.kind !== 'rescue' && !surveyed && !sampling;
    const sweep = get('sweep');
    const core = get('core');
    const special = get('special');
    const land = get('land');
    land.hidden = state.phase !== 'flying' || (!state.surface && !(able && close.id === 'boreal' && !surveyed && !sampling));
    land.disabled = paused || state.phase !== 'flying' || (state.surface ? flight.distance(state.surface, flight.surfacePad) > 55 : state.fuel < 4);
    land.querySelector('span').textContent = state.surface ? 'Take off at landing pad' : 'Land on Boreal';
    land.querySelector('small').textContent = state.surface ? 'RETURN TO PAD' : '4% FUEL';
    sweep.disabled = !choosing || state.fuel < 2;
    core.disabled = !choosing || state.fuel < 7;
    const canJump = able && close.id === 'echo' && state.upgrades.has('relay') && !state.relayUsed;
    const canLeave = able && close.id === 'home' && state.findings.size >= 3;
    special.hidden = !sampling && !canJump && !canLeave;
    special.disabled = paused;
    if (sampling) {
      special.dataset.action = 'abort';
      change('special', sampling.mode === 'rescue' ? 'Release tether' : 'Abort survey');
    } else if (canJump || canLeave) {
      special.dataset.action = canJump ? 'relay' : 'leave';
      change('special', canJump ? 'J  ·  Jump to Haven Gate' : 'E  ·  Deliver findings');
    }
    let status = 'STANDBY';
    let hint = 'Hold near a world to survey.';
    if (state.surface) {
      status = 'SURFACE EXPEDITION';
      hint = state.surface.sample ? 'Return to the landing pad and press L to take off.' : 'Drive with WASD around ice ridges to the sample. Return to the pad.';
    } else if (sampling) {
      status = sampling.mode === 'rescue' ? 'TETHERED' : sampling.mode === 'core' ? 'CORING' : 'SWEEPING';
      hint = sampling.mode === 'rescue' ? 'Hold position for crew transfer.' : 'Sample acquiring · ' + Math.max(0, sampling.remaining).toFixed(1) + ' s';
    } else if (canLeave) {
      status = 'EXTRACTION OPEN';
      hint = 'Return the findings to complete this expedition.';
    } else if (canJump) {
      status = 'JUMP ONLINE';
      hint = 'One jump remains. You can keep exploring first.';
    } else if (choosing) {
      status = 'IN RANGE';
      hint = 'Sweep +' + close.value + ' science · Core +' + (close.value + 15) + ' and a deeper find.';
    } else if (surveyed) {
      status = 'CATALOGUED';
      hint = 'Choose your next destination.';
    } else if (able && close.kind === 'rescue') {
      status = 'RESCUE IN RANGE';
      hint = 'Deploy the tether before the beacon fails.';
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
    get('time-bar').style.width = Math.min(100, remainder / 132 * 100) + '%';
    change('science', String(state.science));
    change('science-detail', state.findings.size >= 3 ? state.findings.size + ' findings aboard' : state.findings.size + ' / 3 finds');

    const site = flight.byId(state.selected);
    for (const option of targets.options) {
      const lock = flight.locked(state, flight.byId(option.value));
      option.disabled = lock;
      if (option.value === 'archive') option.textContent = lock ? 'Uncharted signal' : 'Last Archive';
      if (option.value === flight.rescueSite.id) option.hidden = lock;
    }
    if (targets.value !== state.selected) targets.value = state.selected;
    targets.disabled = paused || !!state.surface || ['won', 'lost'].includes(state.phase);
    change('target-distance', Math.round(flight.distance(site, state.position) * 2.7) + ' KM');
    change('target-description', site.reward);
    const options = [];
    if (site.value) {
      options.push('SWEEP  2% / 1.9s / +' + site.value);
      options.push('CORE   7% / 4.4s / +' + (site.value + 15));
      if (site.id === 'boreal') options.push('ROVER  4% + driving / +45');
    }
    change('target-options', options.join('\n'));
    const berth = flight.berth(site);
    const separation = flight.distance(state.position, berth);
    const direction = flight.direction(state.position, berth);
    const closing = state.velocity.x * direction.x + state.velocity.y * direction.y;
    const inRange = flight.available(state, site);
    const estimatedSpeed = flight.clamp(90 + closing * .3, 55, 145);
    const eta = inRange ? 0 : Math.ceil(separation / estimatedSpeed + 1.5);
    const burnRate = state.upgrades.has('drive') ? 1.43 : 2.03;
    const fuelEstimate = inRange ? 0 : Math.ceil(eta * burnRate * .72);
    const risks = [];
    if (state.wave || state.nextFlare - state.elapsed <= eta) risks.push('flare');
    if (state.deadline - state.elapsed <= eta + 5) risks.push('collapse');
    if (site.id === 'meridian' && state.rescue.expires - state.elapsed <= eta + 3.2) risks.push('SOS expires');
    if (fuelEstimate > state.fuel) risks.push('low fuel');
    change('route-time', 'EST. ETA ~' + eta + 's');
    change('route-fuel', 'EST. FLIGHT FUEL ~' + fuelEstimate + '%');
    change('route-risk', risks.length ? 'RISK: ' + risks.join(' / ').toUpperCase() : 'RISK: NO IMMINENT ALERT');
    change('target-signal', state.findings.has(site.id) ? 'FINDING RECORDED' : site.tag.toUpperCase());

    const alert = !!state.wave;
    const sheltered = state.shadow?.id;
    get('flare').parentElement.dataset.alert = alert && !sheltered;
    change('flare', alert ? (sheltered ? 'FLARE · IN SHADOW' : 'FLARE FRONT ACTIVE') : 'FLARE IN ' + clock(state.nextFlare - state.elapsed));
    if (state.sequence !== lastSequence) {
      lastSequence = state.sequence;
      tone([106, 146, 106], .30);
    }
    const speed = Math.round(Math.hypot(state.velocity.x, state.velocity.y));
    let mode = state.phase === 'won' ? 'EVACUATION COMPLETE' : state.phase === 'lost' ? 'FLIGHT TERMINATED' : 'AT HAVEN GATE';
    if (state.phase === 'flying') {
      const control = state.survey?.mode === 'rescue' ? 'TETHERED' : state.survey ? 'SAMPLING' : state.autopilot ? 'GUIDANCE' : state.hold ? 'HOLDING' : 'MANUAL';
      mode = paused ? 'FLIGHT PAUSED' : control + '  ·  ' + speed + ' M/S' + (sheltered ? '  ·  SHADOW' : '');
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
        change('end-summary', state.end + ' ' + state.findings.size + ' findings · ' + state.science + ' science · ' + clock(state.elapsed) + ' flight time.');
        if (won) {
          const achievements = [];
          achievements.push('Hull ' + Math.ceil(state.hull) + '%, fuel ' + Math.ceil(state.fuel) + '%');
          achievements.push('Delivered: ' + Array.from(state.findings.keys(), id => flight.byId(id).name).join(', '));
          if (state.findings.get('boreal') === 'surface') achievements.push('Boreal glacier sample recovered');
          if (state.rescue.phase === 'aboard') achievements.push('Meridian crew rescued');
          if (achievements.length) get('end-summary').textContent += ' ' + achievements.join('. ') + '.';
        }
        get('restart').focus({ preventScroll: true });
      }
    }
    updateSurvey();
    updateRescue();
    updateLog();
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
    const onSurface = !!state.surface;
    change('view-title', onSurface ? 'Boreal \u00b7 Glacier expedition' : 'Helios system');
    get('surface').hidden = !onSurface;
    get('map').hidden = onSurface || cockpitActive;
    get('cockpit').hidden = onSurface || !cockpitActive;
    get('view').disabled = onSurface;
    if (onSurface) surface.render(state, pulse);
    else if (cockpitActive) cockpit.render(state, pulse);
    else map.render(state, pulse);
    StarChart.renderScope(scope, state, pulse);
    requestAnimationFrame(frame);
  }
  update();
  requestAnimationFrame(frame);
})();
