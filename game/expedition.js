(() => {
  'use strict';

  const center = { x: 366, y: 322 };
  const rescueSite = { id: 'meridian', name: 'Meridian Lifeboat', x: 904, y: 389, r: 17, kind: 'rescue', tint: '#f1af8c', tag: 'Distress signal', reward: 'Recover the survivors and their evacuation charts.' };
  const rescueWindow = 26;
  const couplingTime = 3.2;
  const chart = [
    { id: 'home', name: 'Haven Gate', x: 838, y: 527, r: 25, kind: 'gate', tint: '#9de4da', tag: 'Extraction', reward: 'Return with three findings to open the gate.' },
    { id: 'boreal', name: 'Boreal', x: 680, y: 441, r: 52, kind: 'ice', tint: '#9ecce1', tag: 'Propellant', reward: 'Recover frozen propellant from the ice shelf.', value: 16, bonus: 'fuel' },
    { id: 'echo', name: 'Echo Relay', x: 513, y: 502, r: 20, kind: 'relay', tint: '#e6bb81', tag: 'Shortcut', reward: 'A core sample activates a direct return jump.', value: 22, bonus: 'relay' },
    { id: 'vesper', name: 'Vesper', x: 640, y: 244, r: 70, kind: 'gas', tint: '#cd9986', tag: 'Flare refuge', reward: 'Sample the upper atmosphere to improve your drive efficiency.', value: 26, bonus: 'drive' },
    { id: 'anvil', name: 'Anvil Station', x: 824, y: 211, r: 22, kind: 'station', tint: '#c2c9ae', tag: 'Hull repair', reward: 'Recover maintenance drones from the abandoned yard.', value: 18, bonus: 'hull' },
    { id: 'cinder', name: 'Cinder', x: 466, y: 113, r: 43, kind: 'lava', tint: '#ec9567', tag: 'Heat shield', reward: 'A mantle core lets the hull withstand more radiation.', value: 34, bonus: 'shield' },
    { id: 'nacre', name: 'Nacre', x: 266, y: 509, r: 37, kind: 'opal', tint: '#b0a0df', tag: 'Time reserve', reward: 'A clock crystal extends the evacuation window.', value: 39, bonus: 'time' },
    { id: 'ashen', name: 'Ashen Crown', x: 160, y: 229, r: 40, kind: 'rock', tint: '#b3b5a8', tag: 'Deep survey', reward: 'An old instrument triangulates the hidden archive.', value: 43, bonus: 'archive' },
    { id: 'archive', name: 'Last Archive', x: 266, y: 100, r: 26, kind: 'archive', tint: '#eed6a4', tag: 'Lost signal', reward: 'Recover the last recording of the system before the flare.', value: 76, bonus: 'record' },
    rescueSite,
  ];

  const length = Math.hypot;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const distance = (a, b) => length(a.x - b.x, a.y - b.y);
  const direction = (a, b) => {
    const d = distance(a, b) || 1;
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  };
  const byId = id => chart.find(site => site.id === id);
  const locked = (state, site) => site.kind === 'rescue'
    ? state.rescue.phase !== 'signal'
    : site.id === 'archive' && !state.upgrades.has('archive') && state.findings.size < 4;

  function newFlight() {
    return {
      phase: 'ready', elapsed: 0, deadline: 132, nextFlare: 13, sequence: 0,
      wave: null, exposure: 0, shadow: null, hold: false, autopilot: false,
      position: { x: 896, y: 562 }, velocity: { x: 0, y: 0 }, heading: -2.6,
      power: 0, fuel: 100, hull: 100, science: 0, selected: 'boreal',
      findings: new Map(), upgrades: new Set(), survey: null, relayUsed: false,
      surface: null,
      rescue: { phase: 'silent', expires: 0 },
      log: [{ label: 'Flight plan loaded', text: 'Recover three findings and return to Haven Gate.', kind: 'nav', time: 0 }],
      path: [], lastTrail: -1, message: '', end: '',
    };
  }

  function log(state, label, text, kind = 'nav') {
    state.log.unshift({ label, text, kind, time: state.elapsed });
    if (state.log.length > 20) state.log.pop();
  }

  function start(state) {
    if (state.phase === 'ready') {
      state.phase = 'flying';
      log(state, 'Undocked from Haven', 'Automatic flare watch is active.');
    }
  }

  function target(state, id) {
    const site = byId(id);
    if (!site || locked(state, site) || state.surface || !['ready', 'flying'].includes(state.phase)) return;
    state.selected = id;
    if (state.phase === 'flying') {
      state.autopilot = true;
      state.hold = false;
      if (state.survey) cancelSurvey(state);
    }
  }

  function berth(site) {
    const out = direction(center, site);
    return { x: site.x + out.x * (site.r + 21), y: site.y + out.y * (site.r + 21) };
  }

  function shelterAt(position) {
    for (const site of chart) {
      if (site.r < 35) continue;
      const axis = direction(center, site);
      const x = position.x - site.x;
      const y = position.y - site.y;
      const downwind = x * axis.x + y * axis.y;
      const lateral = Math.abs(x * axis.y - y * axis.x);
      if (downwind > site.r * 0.43 && lateral < site.r * 0.91 + downwind * 0.07) return site;
    }
    return null;
  }

  function statsFor(site, mode) {
    return mode === 'core'
      ? { duration: 4.4, cost: 7, science: site.value + 15 }
      : { duration: 1.9, cost: 2, science: site.value };
  }

  function currentSite(state) {
    return chart.filter(site => !locked(state, site)).find(site => distance(state.position, site) < site.r + 36);
  }

  function available(state, site) {
    return state.phase === 'flying' && site && currentSite(state)?.id === site.id
      && length(state.velocity.x, state.velocity.y) < 36;
  }

  function beginSurvey(state, mode) {
    const site = currentSite(state);
    if (state.surface || !available(state, site) || site.id === 'home' || site.kind === 'rescue' || state.findings.has(site.id) || state.survey) return false;
    const stats = statsFor(site, mode);
    if (state.fuel < stats.cost) {
      state.message = 'Insufficient propellant for this survey.';
      return false;
    }
    state.fuel -= stats.cost;
    state.autopilot = false;
    state.hold = true;
    state.velocity.x *= 0.4;
    state.velocity.y *= 0.4;
    state.survey = { site, mode, ...stats, remaining: stats.duration };
    state.message = '';
    return true;
  }

  function cancelSurvey(state) {
    if (!state.survey) return;
    if (state.survey.mode === 'rescue') {
      log(state, 'Tether released', 'You can try again before the lifeboat signal fails.', 'hazard');
    } else {
      log(state, 'Survey aborted', 'Propellant spent on sampling is gone.', 'hazard');
    }
    state.survey = null;
  }

  function linkLifeboat(state, fast = false) {
    if (state.surface || state.rescue.phase !== 'signal' || !available(state, rescueSite) || state.survey) return false;
    if (fast && state.fuel < 8) { state.message = 'Fast transfer needs 8% propellant.'; return false; }
    if (fast) state.fuel -= 8;
    state.autopilot = false;
    state.hold = true;
    state.velocity.x *= .3;
    state.velocity.y *= .3;
    const duration = fast ? 1.4 : couplingTime;
    state.survey = { site: rescueSite, mode: 'rescue', science: 48, duration, remaining: duration };
    state.message = '';
    log(state, fast ? 'Fast tether deployed' : 'Tether deployed', fast ? 'Emergency transfer uses 8% propellant. Hold position.' : 'Hold position while the crew crosses. Manual thrust releases the tether.');
    return true;
  }

  const surfaceRocks = [
    { x: 345, y: 264, r: 66 }, { x: 480, y: 410, r: 65 },
    { x: 590, y: 190, r: 66 }, { x: 735, y: 345, r: 54 },
  ];
  const surfacePad = { x: 135, y: 470 };
  const surfaceSample = { x: 850, y: 160 };

  function land(state) {
    const boreal = byId('boreal');
    if (state.surface || state.survey || state.findings.has('boreal') || !available(state, boreal)) return false;
    if (state.fuel < 4) { state.message = 'Landing needs 4% propellant.'; return false; }
    state.fuel -= 4;
    state.autopilot = false;
    state.hold = true;
    state.velocity = { x: 0, y: 0 };
    state.surface = { x: surfacePad.x, y: surfacePad.y, sample: false, collisionCooldown: 0 };
    state.message = '';
    log(state, 'Boreal landing', 'Drive to the ice sample, then return to the landing pad.');
    return true;
  }

  function takeoff(state) {
    const rover = state.surface;
    if (state.phase !== 'flying' || !rover || distance(rover, surfacePad) > 55) return false;
    state.surface = null;
    state.message = '';
    if (rover.sample && !state.findings.has('boreal')) {
      state.survey = { site: byId('boreal'), mode: 'core', science: 45 };
      finalizeSurvey(state);
      state.findings.set('boreal', 'surface');
      log(state, 'Glacier sample delivered', 'The rover returned the sample aboard. Boreal core rewards applied.', 'find');
    } else log(state, 'Boreal ascent', 'Rover recovered without a sample.');
    return true;
  }

  function driveSurface(state, seconds, axes) {
    const rover = state.surface;
    rover.collisionCooldown = Math.max(0, rover.collisionCooldown - seconds);
    const magnitude = length(axes.x, axes.y);
    if (!magnitude || state.fuel <= 0) return;
    const next = {
      x: clamp(rover.x + axes.x / magnitude * 100 * seconds, 25, 975),
      y: clamp(rover.y + axes.y / magnitude * 100 * seconds, 65, 590),
    };
    const blocked = surfaceRocks.some(rock => distance(next, rock) < rock.r + 12);
    if (!blocked) { rover.x = next.x; rover.y = next.y; }
    else if (rover.collisionCooldown === 0) {
      state.hull = Math.max(0, state.hull - 2);
      rover.collisionCooldown = 1;
      state.message = 'Ice ridge impact: hull -2%. Find another route.';
    }
    state.fuel = Math.max(0, state.fuel - seconds * .28);
    if (!rover.sample && distance(rover, surfaceSample) < 35) {
      rover.sample = true;
      state.message = 'Sample secured. Return to the landing pad and press L.';
      log(state, 'Glacier sample secured', 'Bring the sample back to the landing pad.', 'find');
    }
  }

  function expireRescue(state) {
    state.rescue.phase = 'expired';
    if (state.survey?.mode === 'rescue') state.survey = null;
    if (state.selected === rescueSite.id) {
      state.selected = 'home';
      state.autopilot = false;
    }
    log(state, 'Meridian signal lost', 'The rescue window closed. The expedition continues.', 'hazard');
  }

  function finalizeSurvey(state) {
    const { site, mode, science } = state.survey;
    state.survey = null;
    state.science += science;
    state.findings.set(site.id, mode);
    if (mode === 'rescue') {
      state.rescue.phase = 'aboard';
      state.deadline += 8;
      if (state.selected === site.id) state.selected = 'home';
      log(state, 'Meridian crew aboard', 'Their timing charts add 8 seconds to the evacuation window.', 'find');
      return;
    }
    const full = mode === 'core';
    const findings = {
      fuel: () => { state.fuel = Math.min(100, state.fuel + (full ? 36 : 19)); return 'Propellant recovered.'; },
      hull: () => { state.hull = Math.min(100, state.hull + (full ? 55 : 23)); return 'Maintenance drones restored hull integrity.'; },
      relay: () => {
        if (full) { state.upgrades.add('relay'); return 'Return jump online. Press J while near the relay.'; }
        return 'The relay’s transmission has been charted.';
      },
      drive: () => {
        if (full) state.upgrades.add('drive');
        return full ? 'Drive efficiency improved for the rest of the flight.' : 'Mapped Vesper’s atmospheric shear.';
      },
      shield: () => {
        if (full) state.upgrades.add('shield');
        return full ? 'Ablative shield installed. Radiation damage reduced.' : 'Catalogued the mantle’s thermal signature.';
      },
      time: () => { state.deadline += full ? 23 : 9; return 'Evacuation window extended.'; },
      archive: () => { state.upgrades.add('archive'); return 'Last Archive coordinates added to the chart.'; },
      record: () => 'The archive’s last transmission is safe aboard.',
    };
    log(state, site.name + (full ? ' · core recovered' : ' · surveyed'), findings[site.bonus](), 'find');
  }

  function relay(state) {
    if (state.surface || !state.upgrades.has('relay') || state.relayUsed || !available(state, byId('echo')) || state.survey) return false;
    state.position = berth(byId('home'));
    state.velocity = { x: 0, y: 0 };
    state.shadow = shelterAt(state.position);
    state.exposure = 0;
    state.selected = 'home';
    state.autopilot = false;
    state.relayUsed = true;
    state.path = [];
    log(state, 'Return jump complete', 'Haven Gate is within range.', 'find');
    return true;
  }

  function extract(state) {
    if (state.surface || !available(state, byId('home')) || state.findings.size < 3) return false;
    state.phase = 'won';
    state.end = 'Findings delivered to Haven Gate.';
    log(state, 'Flight recovered', 'The survey archive is secured.', 'find');
    return true;
  }

  function flightVector(state, axes) {
    if (axes.x || axes.y) {
      if (state.survey) cancelSurvey(state);
      state.autopilot = false;
      state.hold = false;
      const lengthOfAxes = length(axes.x, axes.y);
      return { x: axes.x * 168 / lengthOfAxes, y: axes.y * 168 / lengthOfAxes };
    }
    if (!state.autopilot) {
      const brake = state.hold || axes.brake;
      return { x: brake ? -state.velocity.x * 6 : 0, y: brake ? -state.velocity.y * 6 : 0 };
    }
    const site = byId(state.selected);
    const point = berth(site);
    const vector = direction(state.position, point);
    const separation = distance(state.position, point);
    if (separation < 8 && length(state.velocity.x, state.velocity.y) < 16) {
      state.autopilot = false;
      state.hold = true;
      return { x: 0, y: 0 };
    }
    let ax = vector.x;
    let ay = vector.y;
    const aim = Math.min(154, separation * 2.65);
    for (const body of [{ ...center, r: 116 }, ...chart.filter(body => body.r >= 35)]) {
      const away = direction(body, state.position);
      const gap = distance(body, state.position) - body.r;
      const approaching = ax * away.x + ay * away.y;
      if (gap > 62 || approaching > -0.18) continue;
      const side = ax * away.y - ay * away.x > 0 ? 1 : -1;
      const steer = clamp((62 - gap) / 36, 0, 2.2);
      ax += steer * (away.x + away.y * side * 0.95);
      ay += steer * (away.y - away.x * side * 0.95);
    }
    const normal = Math.max(1, length(ax, ay));
    return { x: (ax / normal * aim - state.velocity.x) * 3.1, y: (ay / normal * aim - state.velocity.y) * 3.1 };
  }

  function move(state, seconds, axes) {
    const thrust = flightVector(state, axes);
    const weight = length(thrust.x, thrust.y);
    const power = state.fuel > 0 ? Math.min(1, weight / 174) : 0;
    const force = weight < 0.1 ? 0 : power * 174 / weight;
    state.power = power;
    if (power > 0.06 && !state.hold) {
      const desired = Math.atan2(thrust.y, thrust.x);
      const correction = Math.atan2(Math.sin(desired - state.heading), Math.cos(desired - state.heading));
      state.heading += correction * Math.min(1, seconds * 7);
    }
    state.fuel = Math.max(0, state.fuel - seconds * power * (state.upgrades.has('drive') ? 1.43 : 2.03));
    const velocity = state.velocity;
    const towardStar = direction(state.position, center);
    const gravity = Math.min(38, 120000 / Math.max(60, distance(state.position, center)) ** 2);
    velocity.x += (thrust.x * force + (state.hold ? 0 : gravity * towardStar.x)) * seconds;
    velocity.y += (thrust.y * force + (state.hold ? 0 : gravity * towardStar.y)) * seconds;
    const drag = Math.exp(-seconds * 0.12);
    velocity.x *= drag;
    velocity.y *= drag;
    state.position.x += velocity.x * seconds;
    state.position.y += velocity.y * seconds;
    const edges = { x: clamp(state.position.x, 22, 978), y: clamp(state.position.y, 24, 622) };
    if (edges.x !== state.position.x) velocity.x *= -0.38;
    if (edges.y !== state.position.y) velocity.y *= -0.38;
    state.position = edges;
    for (const body of [{ ...center, r: 99 }, ...chart.filter(site => site.r >= 35)]) {
      if (distance(body, state.position) >= body.r + 5) continue;
      const away = direction(body, state.position);
      const impact = -(velocity.x * away.x + velocity.y * away.y);
      state.position = { x: body.x + away.x * (body.r + 6), y: body.y + away.y * (body.r + 6) };
      if (impact > 0) {
        velocity.x += away.x * impact * 1.45;
        velocity.y += away.y * impact * 1.45;
      }
      if (body.x === center.x) state.hull -= 34 * seconds;
      else if (impact > 42) state.hull -= Math.min(18, impact * 0.14);
    }
    if (state.elapsed - state.lastTrail > 0.10) {
      state.lastTrail = state.elapsed;
      state.path.push({ ...state.position, power });
      if (state.path.length > 80) state.path.shift();
    }
  }

  function step(state, seconds, axes = { x: 0, y: 0, brake: false }) {
    if (state.phase !== 'flying') return;
    state.elapsed += seconds;
    if (state.surface) driveSurface(state, seconds, axes);
    else move(state, seconds, axes);
    state.shadow = shelterAt(state.position);
    if (state.elapsed >= state.nextFlare) {
      state.sequence++;
      state.wave = { started: state.elapsed, radius: 98 };
      state.nextFlare += 22;
      if (state.sequence === 1) {
        state.rescue.phase = 'signal';
        state.rescue.expires = state.elapsed + rescueWindow;
        log(state, 'Meridian SOS detected', 'The lifeboat beacon has ' + rescueWindow + ' seconds of power. Plot an intercept to answer.', 'hazard');
      }
    }
    if (state.wave) {
      state.wave.radius = 98 + (state.elapsed - state.wave.started) * 104;
      const inside = Math.abs(distance(center, state.position) - state.wave.radius) < 43;
      if (inside && !state.shadow) {
        state.exposure = Math.min(1, state.exposure + seconds * 4);
        state.hull -= seconds * (state.upgrades.has('shield') ? 7 : 21);
      }
      if (state.wave.radius > 1080) state.wave = null;
    }
    state.exposure = Math.max(0, state.exposure - seconds * 1.8);
    if (state.rescue.phase === 'signal' && state.elapsed >= state.rescue.expires) expireRescue(state);
    if (state.survey) {
      state.survey.remaining -= seconds;
      if (state.survey.remaining <= 0) finalizeSurvey(state);
    }
    if (state.elapsed >= state.deadline) {
      state.phase = 'lost';
      state.end = 'Helios collapsed before you reached Haven Gate.';
    } else if (state.hull <= 0) {
      state.hull = 0;
      state.phase = 'lost';
      state.end = 'Hull lost to radiation or collision.';
    } else if (state.fuel <= 0 && (state.surface || (!state.survey && length(state.velocity.x, state.velocity.y) < 8 && !available(state, byId('home'))))) {
      state.phase = 'lost';
      state.end = 'Flight stranded without propellant.';
    }
  }

  globalThis.Expedition = { chart, center, distance, direction, clamp, byId, locked, newFlight,
    start, target, berth, shelterAt, statsFor, currentSite, available, beginSurvey, cancelSurvey,
    rescueSite, rescueWindow, linkLifeboat, relay, extract, land, takeoff, surfaceRocks, surfacePad, surfaceSample, step };
})();
