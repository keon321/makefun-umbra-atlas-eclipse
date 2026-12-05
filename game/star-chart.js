(() => {
  'use strict';

  const { chart, center, direction, distance, clamp, byId, berth, locked, visible, currentSite } = Expedition;
  const TAU = Math.PI * 2;
  const wide = 1000;
  const tall = 640;
  const palette = {
    ice: [143, 190, 211], gas: [195, 132, 113], lava: [188, 90, 47],
    opal: [141, 116, 190], rock: [157, 147, 115],
  };

  const rnd = seed => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const circle = (ctx, x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
  };

  function surfaceLayer(width, height) {
    const bitmap = document.createElement('canvas');
    bitmap.width = width;
    bitmap.height = height;
    return bitmap;
  }

  function drawBackground() {
    const layer = surfaceLayer(wide, tall);
    const ctx = layer.getContext('2d');
    ctx.fillStyle = '#091620';
    ctx.fillRect(0, 0, wide, tall);
    const random = rnd(1837);
    const haze = [[180, 240, 290, '35,73,91'], [740, 230, 400, '35,84,101'],
      [580, 560, 280, '41,57,84'], [330, 330, 278, '90,61,51'], [790, 485, 260, '17,55,66']];
    for (const [x, y, radius, rgb] of haze) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, 'rgba(' + rgb + ',.36)');
      glow.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, wide, tall);
    }
    for (let i = 0; i < 1480; i++) {
      const x = random() * wide;
      const y = random() * tall;
      const strength = 0.16 + random() ** 4 * 0.68;
      const size = random() > 0.97 ? 1.1 : random() * 0.64 + 0.22;
      ctx.fillStyle = i % 7 === 0 ? 'rgba(228,181,125,' + strength + ')' : 'rgba(180,215,226,' + strength + ')';
      circle(ctx, x, y, size);
      ctx.fill();
      if (size > 1) {
        ctx.fillStyle = '#7aa6b153';
        ctx.fillRect(x - 3, y, 6, 0.75);
        ctx.fillRect(x, y - 3, 0.75, 6);
      }
    }
    ctx.strokeStyle = '#8dacb01e';
    ctx.lineWidth = 1;
    for (let x = 28; x < wide; x += 50) {
      ctx.beginPath(); ctx.moveTo(x, 65); ctx.lineTo(x, 604); ctx.stroke();
    }
    for (let y = 65; y <= 605; y += 45) {
      ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(975, y); ctx.stroke();
    }
    ctx.strokeStyle = '#60949e4f';
    ctx.font = '10px Consolas, monospace';
    ctx.fillStyle = '#87a9b296';
    for (let x = 28, i = 0; x < 980; x += 100, i++) {
      ctx.fillText('0' + i, x + 2, 397 + (x < 430 ? 182 : 205));
      for (let y = 110; y < 600; y += 90) {
        ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 4); ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(-0.22);
    for (const radius of [150, 224, 332, 452]) {
      ctx.beginPath();
      ctx.strokeStyle = '#abc4b741';
      ctx.setLineDash([2, 7]);
      ctx.ellipse(0, 0, radius, radius * 0.72, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    return layer;
  }

  const textureCache=new Map();
  function planetTexture(site){
    if(!palette[site.kind])return null;
    if(!textureCache.has(site.id))textureCache.set(site.id,planetSurface(site,chart.indexOf(site)+1));
    return textureCache.get(site.id);
  }

  function planetSurface(site, index) {
    const detail = 5; // Cache high-resolution planets once, then use the same world scale in both cameras.
    const size = Math.ceil((site.r + 5) * 2) * detail;
    const layer = surfaceLayer(size, size);
    const ctx = layer.getContext('2d');
    const pixels = ctx.createImageData(size, size);
    const sun = direction(site, center);
    const base = palette[site.kind];
    const seed = index * 819;
    const radius = site.r * detail;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x - size / 2) / radius;
        const ny = (y - size / 2) / radius;
        const squared = nx * nx + ny * ny;
        if (squared > 1) continue;
        const nz = Math.sqrt(1 - squared);
        const longitude = Math.atan2(nx, nz);
        const latitude = Math.asin(ny);
        const bias = 0.55 * Math.sin(8 * longitude + 6 * latitude + seed) +
          0.42 * Math.sin(12 * latitude - 21 * longitude + seed * 3) +
          0.17 * Math.sin(49 * longitude + 33 * latitude + seed) +
          0.08 * Math.sin(138 * longitude - 60 * latitude);
        const stratum = Math.sin(25 * latitude + 0.52 * Math.sin(longitude * 7) + bias * 0.64);
        let texture = 0.96 + bias * 0.20;
        if (site.kind === 'gas') {
          // Curved shear bands and nested eddies on the actual visible sphere.
          const eddy = Math.sin(longitude * 12 + latitude * 21 + .7 * Math.sin(longitude * 29 - latitude * 12));
          const shear = Math.sin(latitude * 28 + 1.5 * Math.sin(longitude * 7 + latitude * 8) + .38 * eddy);
          const clouds = Math.sin(latitude * 87 + longitude * 4 + 2.1 * Math.sin(longitude * 17 + latitude * 19));
          texture = .92 + shear * .19 + stratum * .10 + eddy * .055 + clouds * .047;
        }
        if (site.kind === 'lava') texture = 0.76 + bias * 0.12 + Math.max(0, 1 - Math.abs(bias - 0.25) * 14) * 0.65;
        if (site.kind === 'opal') texture = (0.79 + Math.abs(stratum) * 0.22) + Math.sin((longitude - latitude) * 32 + bias * 2) * 0.14;
        if (site.kind === 'ice') texture += Math.max(0, Math.sin((latitude + longitude) * 37 + bias * 11)) ** 7 * 0.20;
        const mat=CelestialArt.material(site.kind,longitude*.59,latitude*.88,seed);
        const light = clamp(nx * sun.x * .83 + ny * sun.y * .83 + .57*nz,0,1);
        const brightness=(.115+Math.pow(light,.74)*1.07)*(.28*texture+.72*mat.factor);
        const mist=Math.pow(1-nz,3.3)*(.055+light*.67);
        const grain=(mat.detail-.5)*5;
        const warm=mat.heat;
        const spec=Math.pow(clamp(.76*light+.24*nz,0,1),15)*(site.kind==='ice'?22:9);
        const offset=(y*size+x)*4;
        for(let c=0;c<3;c++){
          const tint=1+(c===0?.15:c===2?-.12:0)*(warm-.3);
          pixels.data[offset+c]=clamp(base[c]*brightness*tint+mist*[100,154,203][c]+grain+spec,0,255);
        }
        pixels.data[offset + 3] = clamp((1 - squared) * radius * 8, 0, 255);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return layer;
  }

  function drawSun(ctx, time) {
    const { x, y } = center;
    const halo = ctx.createRadialGradient(x, y, 35, x, y, 208);
    halo.addColorStop(0, '#e3ac5f');
    halo.addColorStop(.37, '#bd69428e');
    halo.addColorStop(.64, '#7f47282f');
    halo.addColorStop(1, '#96513800');
    ctx.fillStyle = halo;
    circle(ctx, x, y, 208);
    ctx.fill();
    const seed = rnd(19054);
    for (let i = 0; i < 205; i++) {
      const a = i / 205 * TAU + seed() * 0.05;
      const r = 77 + seed() * 20;
      const reach = 100 + seed() ** 3 * 80 + 4 * Math.sin(time * 0.9 + i);
      ctx.strokeStyle = i % 4 === 0 ? '#ffe39e38' : '#f5aa692d';
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.quadraticCurveTo(x + Math.cos(a + .07) * (r + 15), y + Math.sin(a + .07) * (r + 15),
        x + Math.cos(a + .18) * reach, y + Math.sin(a + .18) * reach);
      ctx.stroke();
    }
    const disk = ctx.createRadialGradient(x - 9, y - 15, 8, x, y, 88);
    disk.addColorStop(0, '#9f6745');
    disk.addColorStop(.69, '#885541');
    disk.addColorStop(.91, '#e6a45c');
    disk.addColorStop(.97, '#fff0bb');
    disk.addColorStop(1, '#f3ba77');
    circle(ctx, x, y, 88);
    ctx.fillStyle = disk;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const flecks = rnd(932);
    for (let i = 0; i < 440; i++) {
      const a = flecks() * TAU + time * .003;
      const rr = flecks() ** .5 * 88;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      ctx.strokeStyle = i % 2 ? '#ffdc9e29' : '#452b3937';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 2, py + 4, px + flecks() * 12 + 2, py - 1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#fff1c7';
    ctx.textAlign = 'center';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('Helios', x, y + 1);
    ctx.fillStyle = '#ffe5af';
    ctx.font = '9px Consolas, monospace';
    ctx.fillText('COLLAPSING STAR', x, y + 16);
  }

  function shade(ctx, site, shelter) {
    const u = direction(center, site);
    const normal = { x: -u.y, y: u.x };
    const width = site.r * 0.86;
    const far = 620;
    const growth = width + far * .07;
    const farX = site.x + u.x * far;
    const farY = site.y + u.y * far;
    const gradient = ctx.createLinearGradient(site.x, site.y, farX, farY);
    gradient.addColorStop(0, shelter ? '#173c46d4' : '#132835dd');
    gradient.addColorStop(.66, shelter ? '#132e39a5' : '#142634a8');
    gradient.addColorStop(1, '#0c172500');
    ctx.beginPath();
    ctx.moveTo(site.x + normal.x * width, site.y + normal.y * width);
    ctx.lineTo(farX + normal.x * growth, farY + normal.y * growth);
    ctx.lineTo(farX - normal.x * growth, farY - normal.y * growth);
    ctx.lineTo(site.x - normal.x * width, site.y - normal.y * width);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    if (!shelter) return;
    ctx.strokeStyle = '#9dd8ce45';
    ctx.setLineDash([4, 7]); ctx.stroke(); ctx.setLineDash([]);
  }

  function drawRing(ctx, site, from, to) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(-.37);
    for (let i = 0; i < 13; i++) {
      ctx.strokeStyle = i % 3 === 0 ? '#e2ba8876' : '#a4a7a74a';
      ctx.beginPath(); ctx.ellipse(0, 0, site.r * 1.08 + i * 2.8, site.r * .28 + i * .82, 0, from, to); ctx.stroke();
    }
    ctx.restore();
  }

  function drawStation(ctx, site) {
    const { x, y, r } = site;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(site.kind === 'archive' ? 0.66 : -0.45);
    ctx.strokeStyle = site.tint + '9e';
    ctx.lineWidth = 1.3;
    circle(ctx, 0, 0, r); ctx.stroke();
    circle(ctx, 0, 0, r + 5); ctx.setLineDash([2, 7]); ctx.stroke(); ctx.setLineDash([]);
    if (site.kind === 'gate') {
      ctx.strokeStyle = site.tint + 'ad';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(TAU / 4);
        ctx.strokeRect(-3, r - 7, 6, 13);
        ctx.fillStyle = site.tint;
        ctx.fillRect(-1, r - 4, 2, 4);
      }
    } else {
      ctx.strokeRect(-r * .64, -r * .21, r * 1.28, r * .42);
      ctx.strokeRect(-r * .16, -r * .64, r * .32, r * 1.28);
      ctx.fillStyle = site.tint + '5b'; ctx.fillRect(-r * .18, -r * .18, r * .36, r * .36);
    }
    ctx.restore();
  }

  function paintSite(ctx, site, state, textures) {
    const hidden = locked(state, site);
    const selected = state.selected === site.id;
    const visit = state.findings.has(site.id);
    const { x, y, r } = site;
    ctx.save();
    ctx.globalAlpha = hidden ? .53 : 1;
    if (textures.has(site.id)) {
      const glow = ctx.createRadialGradient(x, y, r - 5, x, y, r + 13);
      glow.addColorStop(0, site.tint + '73');
      glow.addColorStop(1, site.tint + '00');
      ctx.fillStyle = glow;
      circle(ctx, x, y, r + 13); ctx.fill();
      if (site.kind === 'gas') drawRing(ctx, site, Math.PI, TAU);
      const texture = textures.get(site.id);
      const diameter = (site.r + 5) * 2;
      ctx.drawImage(texture, x - diameter / 2, y - diameter / 2, diameter, diameter);
      if (site.kind === 'gas') drawRing(ctx, site, 0, Math.PI);
    } else {
      drawStation(ctx, site);
    }
    if (selected) {
      ctx.strokeStyle = '#b9f8dfba';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 4; i++) {
        const a = 0.32 + i * TAU / 4;
        ctx.beginPath(); ctx.arc(x, y, r + 9, a, a + 0.86); ctx.stroke();
      }
    }
    const baseline = y + r + (site.kind === 'gas' ? 20 : 17);
    const name = hidden ? 'Uncharted signal' : site.name;
    const info = visit ? '✓  ' + ({ core: 'CORE ABOARD', surface: 'SAMPLE ABOARD' }[state.findings.get(site.id)] || 'SURVEYED') : site.tag.toUpperCase();
    ctx.textAlign = 'center';
    ctx.font = (selected ? '600 ' : '400 ') + '17px Georgia, serif';
    ctx.strokeStyle = '#0b1722';
    ctx.lineWidth = 4;
    ctx.strokeText(name, x, baseline);
    ctx.fillStyle = selected ? '#ecfff0' : '#e4eddf';
    ctx.fillText(name, x, baseline);
    ctx.font = '700 9px Consolas, monospace';
    ctx.fillStyle = visit ? '#f1ca88' : site.tint;
    ctx.strokeText(info, x, baseline + 12);
    ctx.fillText(info, x, baseline + 12);
    ctx.restore();
  }

  function paintRoute(ctx, state) {
    const site = byId(state.selected);
    if (!site || locked(state, site)) return;
    const point = berth(site);
    if (distance(state.position, point) < 28) return;
    ctx.save();
    ctx.strokeStyle = state.autopilot ? '#b0efe1bb' : '#8fcdb86d';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(state.position.x, state.position.y);
    ctx.lineTo(point.x, point.y); ctx.stroke();
    ctx.setLineDash([]);
    circle(ctx, point.x, point.y, 5); ctx.stroke();
    ctx.fillStyle = '#b2dcd4';
    ctx.textAlign = 'center';
    ctx.font = '10px Consolas, monospace';
    const midX = (state.position.x + point.x) / 2;
    const midY = (state.position.y + point.y) / 2;
    ctx.strokeStyle = '#0b1722';
    ctx.lineWidth = 4;
    const text = Math.round(distance(state.position, point) * 2.7) + ' km';
    ctx.strokeText(text, midX, midY - 10); ctx.fillText(text, midX, midY - 10);
    ctx.restore();
  }

  function paintShip(ctx, state, pulse, closeView = false) {
    for (let i = 0; i < state.path.length; i++) {
      const crumb = state.path[i];
      ctx.fillStyle = 'rgba(138,211,210,' + (i / 80 * 0.45) + ')';
      circle(ctx, crumb.x, crumb.y, crumb.power > 0.12 ? 1.4 : 0.8); ctx.fill();
    }
    const { x, y } = state.position;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.heading);
    if(closeView) ctx.scale(1.38,1.38);
    // The Peregrine survey craft: twin engine pods, gold radiator fins, glazed cockpit.
    const shape=(points,fill,stroke='#183441',line=.85)=>{
      ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();
    };
    if (state.power > .06) {
      const jet = 16 + 36 * state.power + Math.sin(pulse * 46) * 5;
      for(const side of [-1,1]){
        const plasma=ctx.createLinearGradient(-jet-13,0,-12,0);
        plasma.addColorStop(0,'#40a5e900');plasma.addColorStop(.44,'#5dcbff45');
        plasma.addColorStop(.80,'#79e1ffdc');plasma.addColorStop(1,'#f1ffff');
        ctx.fillStyle=plasma;ctx.beginPath();ctx.moveTo(-12,side*7-2.2);
        ctx.quadraticCurveTo(-jet*.72,side*7-3.2,-jet-13,side*7);
        ctx.quadraticCurveTo(-jet*.7,side*7+3.2,-12,side*7+2.2);ctx.closePath();ctx.fill();
      }
    }
    for(const side of [-1,1]){
      shape([[5,side*3],[-5,side*6],[-12,side*16],[-18,side*15],[-15,side*6],[-4,side*1]],'#aabcc4');
      shape([[-3,side*6],[-12,side*14],[-17,side*13],[-12,side*7]],'#b58c55');
      const pod=ctx.createLinearGradient(0,side*4,0,side*11);
      pod.addColorStop(0,'#f0f0db');pod.addColorStop(.5,'#a2b3b8');pod.addColorStop(1,'#46616e');
      shape([[-18,side*4.3],[-5,side*4.3],[-2,side*7.2],[-6,side*10.2],[-19,side*10.2]],pod);
      ctx.fillStyle='#b4f4ff';ctx.fillRect(-18,side*7-1.4,3,2.8);
      ctx.fillStyle=side===1?'#e9b977':'#a4e8df';ctx.fillRect(-11,side*13-1,3,2);
    }
    const hull=ctx.createLinearGradient(0,-5,0,5);
    hull.addColorStop(0,'#f9f5df');hull.addColorStop(.42,'#d0dfdd');hull.addColorStop(1,'#66818e');
    shape([[22,0],[10,-4.5],[-7,-5.6],[-14,-2.3],[-14,2.3],[-7,5.6],[10,4.5]],hull);
    shape([[14,0],[7,-2.7],[1,-2.5],[-1,0],[1,2.5],[7,2.7]],'#16465b','#81d1e3',.6);
    ctx.fillStyle='#e9cb85';ctx.fillRect(-8,-1.5,4,3);
    ctx.strokeStyle='#e5f5e6b0';ctx.lineWidth=.65;
    ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(11,-2.1);ctx.stroke();
    ctx.restore();
    if(closeView){
      const speed=Math.hypot(state.velocity.x,state.velocity.y);
      ctx.save();ctx.strokeStyle='#a4e7d6b0';ctx.lineWidth=1;ctx.setLineDash([3,4]);
      if(speed>8){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+state.velocity.x*.35,y+state.velocity.y*.35);ctx.stroke();}
      ctx.setLineDash([]);ctx.font='700 7px Consolas, monospace';ctx.textAlign='center';
      ctx.fillStyle='#d2f0e6';ctx.strokeStyle='#10202c';ctx.lineWidth=2.5;
      ctx.strokeText('PEREGRINE',x,y+32);ctx.fillText('PEREGRINE',x,y+32);ctx.restore();
    }
    if (state.survey) {
      const progress = 1 - state.survey.remaining / state.survey.duration;
      circle(ctx, x, y, 17 + ((pulse * 32) % 38));
      ctx.strokeStyle = '#b5f5e180'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      ctx.lineWidth = 2; ctx.strokeStyle = '#edd395'; ctx.stroke(); ctx.lineWidth = 1;
    }
  }

  function paintWave(ctx, state) {
    if (!state.wave) return;
    const radius = state.wave.radius;
    const gradient = ctx.createRadialGradient(center.x, center.y, Math.max(0, radius - 41), center.x, center.y, radius + 13);
    gradient.addColorStop(0, '#fee4a000');
    gradient.addColorStop(.74, '#f2b57b36');
    gradient.addColorStop(.87, '#ffe3a9ba');
    gradient.addColorStop(1, '#fee4a000');
    circle(ctx, center.x, center.y, radius + 13); ctx.fillStyle = gradient; ctx.fill();
    circle(ctx, center.x, center.y, radius - 2); ctx.strokeStyle = '#f5be879b'; ctx.stroke();
  }

  function makeMap(canvas) {
    const ctx = canvas.getContext('2d');
    const sky = drawBackground();
    const textures = new Map(chart.filter(site=>palette[site.kind]).map(site=>[site.id,planetTexture(site)]));
    let frame = { ratio: 1, left: 0, top: 0 };
    let mini = null, lastState=null;
    function render(state, pulse, closeView = false) {
      lastState=state;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * scale);
      const h = Math.round(canvas.clientHeight * scale);
      if (!w || !h) return;
      if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w; canvas.height = h;
      }
      const base = Math.min(w / wide, h / tall);
      const zoom = closeView ? 2.35 : 1;
      const ratio = base * zoom;
      const ship = state.position, destination = byId(state.selected);
      const look = closeView ? {
        x: clamp(ship.x * .8 + destination.x * .2, wide / (2 * zoom), wide - wide / (2 * zoom)),
        y: clamp(ship.y * .8 + destination.y * .2, tall / (2 * zoom), tall - tall / (2 * zoom))
      } : { x: wide / 2, y: tall / 2 };
      frame = { ratio: ratio / scale, left: (w / 2 - look.x * ratio) / scale,
        top: (h / 2 - look.y * ratio) / scale };
      mini = null;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b1721'; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath(); ctx.rect((w-wide*base)/2,(h-tall*base)/2,wide*base,tall*base);ctx.clip();
      ctx.setTransform(ratio, 0, 0, ratio, frame.left * scale, frame.top * scale);
      ctx.beginPath(); ctx.rect(0, 0, wide, tall); ctx.clip();
      ctx.drawImage(sky, 0, 0);
      drawSun(ctx, pulse);
      paintWave(ctx, state);
      for (const site of chart) {
        if (site.r >= 35) shade(ctx, site, state.shadow?.id === site.id);
      }
      paintRoute(ctx, state);
      // A single bearing is a ray, not an exposed target coordinate.
      if(!state.signal.revealed){
        ctx.save();ctx.strokeStyle='#d2c5ffc0';ctx.lineWidth=1.5;ctx.setLineDash([6,7]);
        for(const b of state.signal.bearings){
          ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+Math.cos(b.angle)*900,b.y+Math.sin(b.angle)*900);ctx.stroke();
          circle(ctx,b.x,b.y,7);ctx.stroke();
        }
        ctx.restore();
      }
      for (const site of chart) if(visible(state,site)) paintSite(ctx, site, state, textures);
      paintShip(ctx, state, pulse, closeView);
      if (state.exposure > .08) {
        ctx.fillStyle = 'rgba(198,95,63,' + state.exposure * .24 + ')'; ctx.fillRect(0, 0, wide, tall);
      }
      ctx.restore();
      if(closeView) {
        // Real system chart stays accessible in the enlarged flight camera.
        ctx.setTransform(scale,0,0,scale,0,0);
        const width=w/scale,height=h/scale;
        const mw=Math.min(222,width*.31),mh=mw*tall/wide;
        const mx=width-mw-17,my=height-mh-61;
        mini={x:mx,y:my,w:mw,h:mh};
        ctx.fillStyle='#08141bea';ctx.fillRect(mx,my-24,mw,mh+24);
        ctx.strokeStyle='#6ea7b8';ctx.lineWidth=1;ctx.strokeRect(mx+.5,my-24+.5,mw-1,mh+23);
        ctx.fillStyle='#c8eee5';ctx.font='bold 11px Consolas, monospace';ctx.textAlign='left';
        ctx.fillText('SYSTEM CHART · CLICK',mx+9,my-8);
        ctx.save();ctx.translate(mx,my);ctx.scale(mw/wide,mh/tall);
        ctx.beginPath();ctx.rect(0,0,wide,tall);ctx.clip();
        ctx.drawImage(sky,0,0);
        circle(ctx,center.x,center.y,88);ctx.fillStyle='#ca925d';ctx.fill();
        for(const site of chart){
          if(!visible(state,site))continue;
          circle(ctx,site.x,site.y,Math.max(site.r,18));ctx.fillStyle=site.tint;ctx.fill();
          if(site.id===state.selected){circle(ctx,site.x,site.y,site.r+12);ctx.strokeStyle='#eaffcc';ctx.lineWidth=5;ctx.stroke();}
        }
        ctx.strokeStyle='#d6f0e3';ctx.lineWidth=5;ctx.setLineDash([18,13]);
        ctx.beginPath();ctx.moveTo(ship.x,ship.y);ctx.lineTo(destination.x,destination.y);ctx.stroke();ctx.setLineDash([]);
        circle(ctx,ship.x,ship.y,22);ctx.fillStyle='#eaffff';ctx.fill();
        ctx.strokeStyle='#a3e7d6';ctx.lineWidth=4;
        ctx.strokeRect(look.x-wide/zoom/2,look.y-tall/zoom/2,wide/zoom,tall/zoom);
        ctx.restore();
        ctx.textAlign='left';ctx.fillStyle='#10232ae8';ctx.fillRect(18,height-104,184,39);
        ctx.fillStyle='#d5f1e8';ctx.font='bold 13px Consolas, monospace';
        ctx.fillText(Math.round(Math.hypot(state.velocity.x,state.velocity.y))+' m/s  ·  '+(state.shadow?'SHELTER':'OPEN SPACE'),29,height-81);
      }
    }
    function hit(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX-rect.left, y = clientY-rect.top;
      const point = mini&&x>=mini.x&&x<=mini.x+mini.w&&y>=mini.y&&y<=mini.y+mini.h
        ? {x:(x-mini.x)*wide/mini.w,y:(y-mini.y)*tall/mini.h}
        : { x: (x - frame.left) / frame.ratio, y: (y - frame.top) / frame.ratio };
      return chart.filter(site => (!lastState||visible(lastState,site)) && distance(site, point) < Math.max(34, site.r + 12))
        .sort((a,b)=>distance(a,point)-distance(b,point))[0];
    }
    return { render, hit };
  }

  function renderScope(canvas, state, pulse) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const site = state.survey?.site || currentSite(state) || byId(state.selected);
    const tint = site.tint;
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#0d1b29'); gradient.addColorStop(1, '#142c32');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    const seed = chart.indexOf(site) * 2.73;
    for (let row = 0; row < 8; row++) {
      const base = 12 + row * 12;
      ctx.strokeStyle = tint + (row % 2 ? '70' : 'a1');
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const ridge = Math.exp(-(((x - w * .57) / 61) ** 2)) * (8 + row * .48);
        const signal = Math.sin(x * .047 + row * .42 + seed) * 4 + Math.cos(x * .104 + seed) * 2.6;
        const y = base - ridge + signal;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const progress = state.survey ? 1 - state.survey.remaining / state.survey.duration : 0;
    const scanX = state.survey ? clamp(progress, .04, 1) * w : ((pulse * 29) % w);
    const scan = ctx.createLinearGradient(scanX - 48, 0, scanX + 3, 0);
    scan.addColorStop(0, '#c7e8ee00'); scan.addColorStop(1, state.survey ? '#c7e8ee7f' : '#8ebbc930');
    ctx.fillStyle = scan; ctx.fillRect(scanX - 48, 0, 51, h);
    ctx.fillStyle = state.survey ? '#f9e6b0' : '#83b1b89a'; ctx.fillRect(scanX, 0, 1, h);
    ctx.fillStyle = '#0b1720c8'; ctx.fillRect(7, h - 22, 104, 15);
    ctx.fillStyle = '#c9e1d6'; ctx.font = '10px Consolas, monospace'; ctx.textAlign = 'left';
    const label = state.survey ? 'SAMPLE ' + Math.floor(progress * 100) + '%' : 'SPECTRAL RETURN';
    ctx.fillText(label, 10, h - 11);
  }

  globalThis.StarChart = { makeMap, renderScope, planetTexture };
})();
