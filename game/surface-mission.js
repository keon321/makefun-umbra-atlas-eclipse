(() => {
  'use strict';

  const sites = {
    boreal: {
      name: 'Boreal · Fracture Shelf', material: 'Volatile Ice', upgrade: 'Propellant recycler',
      pad: { x: 170, y: 458 }, sample: { x: 810, y: 222 },
      walls: [[386, 359, 75, 142], [595, 189, 57, 94], [674, 466, 116, 51]],
      risk: { x: 518, y: 341, rx: 73, ry: 83, label: 'THIN ICE' },
    },
    ashen: {
      name: 'Ashen Crown · Signal Ruins', material: 'Archive Beacon', upgrade: 'Last Archive coordinates',
      pad: { x: 155, y: 417 }, sample: { x: 820, y: 400 },
      anchors: [
        { id: 'A', x: 211, y: 246 }, { id: 'B', x: 526, y: 148 }, { id: 'C', x: 872, y: 303 },
      ],
      walls: [[441, 394, 46, 153], [591, 259, 72, 48], [723, 440, 38, 83], [294, 166, 73, 30]],
      risk: { x: 572, y: 459, rx: 77, ry: 64, label: 'ABRASIVE DUST' },
    },
  };
  const landingCost = 8;
  const ascentCost = 4;
  const range = 56;
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= range;
  const inside = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;

  function deploy(id) {
    const terrain=sites[id];
    return { id, terrain, ...terrain.pad, heading: 0, stage: terrain.anchors?'triangulate':'scan',
      bearings:[], notice: '', moving: false, scanFlash: 0, flashTarget:null };
  }

  function move(mission, seconds, axes, fuel) {
    mission.scanFlash = Math.max(0, mission.scanFlash - seconds);
    const { walls, risk } = mission.terrain;
    const rough = inside(mission.x, mission.y, risk.x, risk.y, risk.rx, risk.ry);
    const input = Math.hypot(axes.x, axes.y);
    const rate = rough ? 1.3 : .56;
    const driveTime = input ? Math.min(seconds, Math.max(0, fuel - ascentCost) / rate) : 0;
    mission.moving = false;
    if (driveTime <= 0) return { fuel: 0, damage: 0 };
    const speed = rough ? 110 : 185;
    const legal = (x, y) => x >= 54 && x <= 946 && y >= 100 && y <= 553
      && !walls.some(([cx, cy, rx, ry]) => inside(x, y, cx, cy, rx + 14, ry + 14));
    const nextX = mission.x + axes.x / input * speed * driveTime;
    const nextY = mission.y + axes.y / input * speed * driveTime;
    mission.heading = Math.atan2(axes.y, axes.x);
    if (legal(nextX, mission.y)) {
      mission.moving ||= nextX !== mission.x;
      mission.x = nextX;
    }
    if (legal(mission.x, nextY)) {
      mission.moving ||= nextY !== mission.y;
      mission.y = nextY;
    }
    return { fuel: driveTime * rate, damage: rough ? seconds * (mission.id === 'ashen' ? 5 : 3) : 0 };
  }

  function objective(mission) {
    if(mission.stage==='return') return mission.terrain.pad;
    if(mission.stage==='triangulate'){
      return mission.terrain.anchors.filter(a=>!mission.bearings.includes(a.id))
        .sort((a,b)=>Math.hypot(a.x-mission.x,a.y-mission.y)-Math.hypot(b.x-mission.x,b.y-mission.y))[0];
    }
    return mission.terrain.sample;
  }

  function action(mission) {
    const { pad, sample, material } = mission.terrain;
    if(mission.stage==='triangulate'){
      const anchor=objective(mission);
      if(!near(mission,anchor)){
        mission.notice='Drive to any unrecorded signal tower.';
        return;
      }
      mission.bearings.push(anchor.id);
      mission.scanFlash=1.1;mission.flashTarget=anchor;
      if(mission.bearings.length===2){
        mission.stage='scan';
        mission.notice='Beacon triangulated. Drive to the revealed archive signal.';
        return 'triangulated';
      }
      mission.notice='Bearing '+anchor.id+' recorded. Visit any other signal tower.';
      return 'bearing';
    }
    if (mission.stage === 'return') {
      if (near(mission, pad)) return 'return';
      mission.notice = 'Drive back to the lander to launch.';
    } else if (!near(mission, sample)) {
      mission.notice = 'Drive into the marked sample ring.';
    } else if (mission.stage === 'scan') {
      mission.stage = 'collect';
      mission.scanFlash = 1.1;mission.flashTarget=sample;
      mission.notice = material + ' identified. Collect the sample.';
      return 'scan';
    } else {
      mission.stage = 'return';
      mission.scanFlash = 1.1;mission.flashTarget=sample;
      mission.notice = 'Sample secured. Return to the lander to upload.';
      return 'collect';
    }
  }

  globalThis.SurfaceMission = { sites, landingCost, ascentCost, range, near, deploy, move, objective, action };
})();
