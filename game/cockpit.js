(() => {
  'use strict';

  const { chart, center, distance, locked } = Expedition;
  const width = 1000;
  const height = 640;
  const horizon = 295;
  const focal = 410;
  const cameraHeight = 48;

  function makeView(canvas) {
    const ctx = canvas.getContext('2d');
    let targets = [];
    let labels = [];
    let frame = { scale: 1, left: 0, top: 0 };
    const surfaces = new Map();

    function surface(site) {
      if (surfaces.has(site.id)) return surfaces.get(site.id);
      const size = 192;
      const layer = document.createElement('canvas');
      layer.width = size;
      layer.height = size;
      const texture = layer.getContext('2d');
      const pixels = texture.createImageData(size, size);
      const color = [1, 3, 5].map(offset => parseInt(site.tint.slice(offset, offset + 2), 16));
      const seed = chart.findIndex(item => item.id === site.id) + 1;
      for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
          const nx = (column + .5 - size / 2) / (size / 2);
          const ny = (row + .5 - size / 2) / (size / 2);
          const squared = nx * nx + ny * ny;
          if (squared >= 1) continue;
          const depth = Math.sqrt(1 - squared);
          const longitude = Math.atan2(nx, depth);
          const latitude = Math.asin(ny);
          const terrain = Math.sin(longitude * 8 + latitude * 5 + seed) * .5 +
            Math.sin(longitude * 19 - latitude * 14 + seed * 2) * .28 +
            Math.sin(longitude * 43 + latitude * 31 + seed * 4) * .14 +
            Math.sin(longitude * 103 - latitude * 71) * .06;
          const bands = Math.sin(latitude * 28 + terrain * 1.5 + Math.sin(longitude * 5));
          let detail = .87 + terrain * .24;
          if (site.kind === 'gas') detail = .89 + bands * .18 + Math.sin(latitude * 65 + terrain * 3) * .06;
          if (site.kind === 'ice') detail += Math.max(0, Math.sin((latitude + longitude) * 34 + terrain * 8)) ** 8 * .24;
          if (site.kind === 'lava') detail = .68 + terrain * .16 + Math.max(0, 1 - Math.abs(terrain - .16) * 12) * .7;
          if (site.kind === 'opal') detail = .82 + Math.abs(bands) * .15 + Math.sin((longitude - latitude) * 28 + terrain) * .1;
          const rim = (1 - depth) ** 3;
          const pixel = (row * size + column) * 4;
          for (let channel = 0; channel < 3; channel++) {
            pixels.data[pixel + channel] = color[channel] * detail + rim * (channel === 2 ? 40 : 24);
          }
          pixels.data[pixel + 3] = Math.min(255, (1 - squared) * size * 255);
        }
      }
      texture.putImageData(pixels, 0, 0);
      surfaces.set(site.id, layer);
      return layer;
    }

    function project(point, state) {
      const dx = point.x - state.position.x;
      const dy = point.y - state.position.y;
      const forward = dx * Math.cos(state.heading) + dy * Math.sin(state.heading);
      const sideways = -dx * Math.sin(state.heading) + dy * Math.cos(state.heading);
      if (forward < 5) return null;
      return {
        x: width / 2 + focal * sideways / forward,
        y: horizon + focal * cameraHeight / forward,
        scale: focal / forward,
        depth: forward,
      };
    }

    function circle(x, y, radius) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }

    function sky(state) {
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#07121f');
      gradient.addColorStop(.48, '#1b3948');
      gradient.addColorStop(1, '#0a1825');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      for (let cloud = 0; cloud < 7; cloud++) {
        const bearing = cloud * .91 + .35;
        const angle = Math.atan2(Math.sin(bearing - state.heading), Math.cos(bearing - state.heading));
        if (Math.abs(angle) > 1.35) continue;
        const x = width / 2 + Math.tan(angle) * focal;
        const y = 95 + (cloud % 3) * 73;
        const glow = ctx.createRadialGradient(x, y, 2, x, y, 230);
        glow.addColorStop(0, cloud % 2 ? '#9f83751b' : '#4a86952a');
        glow.addColorStop(.5, cloud % 2 ? '#8e6b8511' : '#466b8116');
        glow.addColorStop(1, '#102c3900');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 230, y - 230, 460, 460);
      }
      for (let index = 0; index < 145; index++) {
        const azimuth = (index * 2.399963 + 1.2) % (Math.PI * 2);
        const angle = Math.atan2(Math.sin(azimuth - state.heading), Math.cos(azimuth - state.heading));
        if (Math.abs(angle) > 1.08) continue;
        const x = width / 2 + Math.tan(angle) * focal;
        const y = 15 + ((index * 137) % 235);
        ctx.fillStyle = index % 9 ? '#b4d5d180' : '#f9dba5b0';
        ctx.fillRect(x, y, index % 9 ? 1.2 : 2, index % 9 ? 1.2 : 2);
      }
      ctx.fillStyle = '#84b3ae25';
      ctx.fillRect(0, horizon, width, 1);
      for (let dust = 0; dust < 70; dust++) {
        const world = { x: (dust * 337 % 1300) - 150, y: (dust * 521 % 950) - 150 };
        const point = project(world, state);
        if (!point || point.x < 0 || point.x > width || point.y > height) continue;
        const size = Math.min(3, Math.max(.5, point.scale * .7));
        ctx.fillStyle = '#b4dad15c';
        ctx.fillRect(point.x, point.y, size, size);
      }
    }

    function lifeboat(x, y, radius, pulse) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(radius / 18, radius / 18);
      ctx.fillStyle = '#243d49';
      ctx.fillRect(-29, -5, 12, 10);
      ctx.fillRect(17, -5, 12, 10);
      ctx.strokeStyle = '#a5c4bd';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-29, -5, 12, 10);
      ctx.strokeRect(17, -5, 12, 10);
      ctx.fillStyle = '#a77d6c';
      ctx.beginPath();
      ctx.moveTo(-18, -8); ctx.lineTo(-11, -14); ctx.lineTo(10, -14);
      ctx.lineTo(20, -7); ctx.lineTo(20, 7); ctx.lineTo(10, 13);
      ctx.lineTo(-11, 13); ctx.lineTo(-18, 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f2c5a2'; ctx.stroke();
      ctx.fillStyle = '#e8d6b7'; ctx.fillRect(-11, -9, 21, 4);
      ctx.fillStyle = '#284650'; ctx.fillRect(-10, -3, 18, 7);
      ctx.fillStyle = '#a6ded4'; ctx.fillRect(-7, -2, 5, 3); ctx.fillRect(2, -2, 5, 3);
      ctx.fillStyle = Math.sin(pulse * 5) > 0 ? '#ffcf9a' : '#ad6d5c';
      circle(14, 0, 2.5); ctx.fill();
      ctx.restore();
    }

    function planet(site, x, y, radius, state) {
      if (site.kind === 'sun') {
        const corona = ctx.createRadialGradient(x, y, radius * .4, x, y, radius * 1.6);
        corona.addColorStop(0, '#fff0c7'); corona.addColorStop(.62, '#f9b56b'); corona.addColorStop(1, '#e9744a00');
        ctx.fillStyle = corona; circle(x, y, radius * 1.6); ctx.fill();
        return;
      }
      ctx.save();
      circle(x, y, radius); ctx.clip();
      ctx.drawImage(surface(site), x - radius, y - radius, radius * 2, radius * 2);
      const towardSunX = center.x - site.x;
      const towardSunY = center.y - site.y;
      const sunDistance = Math.hypot(towardSunX, towardSunY) || 1;
      const right = (-towardSunX * Math.sin(state.heading) + towardSunY * Math.cos(state.heading)) / sunDistance;
      const towardCamera = -(towardSunX * Math.cos(state.heading) + towardSunY * Math.sin(state.heading)) / sunDistance;
      const lightX = Math.max(-.85, Math.min(.85, right));
      const shade = ctx.createLinearGradient(x - radius, y, x + radius, y);
      const leftDark = Math.max(.05, .52 + lightX * .38 - towardCamera * .12);
      const rightDark = Math.max(.05, .52 - lightX * .38 - towardCamera * .12);
      shade.addColorStop(0, 'rgba(4,13,25,' + Math.min(.9, leftDark) + ')');
      shade.addColorStop(.5, 'rgba(4,13,25,' + Math.max(.06, .22 - towardCamera * .1) + ')');
      shade.addColorStop(1, 'rgba(4,13,25,' + Math.min(.9, rightDark) + ')');
      ctx.fillStyle = shade; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      const rim = ctx.createRadialGradient(x - lightX * radius * .12, y - radius * .2, radius * .22, x, y, radius);
      rim.addColorStop(0, '#ffffff12'); rim.addColorStop(.76, '#10203100'); rim.addColorStop(1, '#0916218c');
      ctx.fillStyle = rim; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      ctx.restore();
      circle(x, y, radius); ctx.strokeStyle = '#a7d8d154'; ctx.lineWidth = 1; ctx.stroke();
    }

    function wave(state) {
      if (!state.wave) return;
      ctx.save();
      ctx.strokeStyle = '#ffd39b';
      ctx.shadowColor = '#f19e69';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 4;
      ctx.beginPath();
      let drawing = false;
      for (let index = 0; index <= 240; index++) {
        const angle = index / 240 * Math.PI * 2;
        const point = project({ x: center.x + Math.cos(angle) * state.wave.radius, y: center.y + Math.sin(angle) * state.wave.radius }, state);
        if (!point || point.x < -5000 || point.x > 6000 || point.y > 4000) {
          drawing = false;
          continue;
        }
        if (drawing) ctx.lineTo(point.x, point.y);
        else ctx.moveTo(point.x, point.y);
        drawing = true;
      }
      ctx.stroke();
      ctx.restore();
    }

    function body(site, point, state, pulse) {
      const radius = Math.min(360, Math.max(site.kind === 'rescue' ? 8 : 4, site.r * point.scale));
      const y = point.y - radius * .82;
      if (point.x + radius < -100 || point.x - radius > width + 100 || y - radius > height) return;
      if (site.kind === 'rescue') {
        lifeboat(point.x, y, radius, pulse);
      } else if (site.kind === 'station' || site.kind === 'relay' || site.kind === 'gate' || site.kind === 'archive') {
        ctx.save();
        ctx.translate(point.x, y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = site.tint;
        ctx.lineWidth = Math.max(1.5, Math.min(4, radius / 5));
        ctx.strokeRect(-radius * .65, -radius * .65, radius * 1.3, radius * 1.3);
        ctx.beginPath();
        ctx.moveTo(-radius * 1.2, 0); ctx.lineTo(radius * 1.2, 0);
        ctx.moveTo(0, -radius * 1.2); ctx.lineTo(0, radius * 1.2);
        ctx.stroke();
        ctx.restore();
      } else {
        planet(site, point.x, y, radius, state);
      }
      if (site.id === state.selected || site.kind === 'rescue') {
        labels.push({ site, x: point.x, y: y - radius - 12 });
        if (site.kind === 'rescue') {
          ctx.strokeStyle = '#ffb38b';
          circle(point.x, y, radius + 9 + Math.sin(pulse * 5) * 3);
          ctx.stroke();
        }
      }
      targets.push({ site, x: point.x, y, radius: Math.max(24, radius) });
    }

    function drawLabels(state) {
      labels.sort((first, second) => Number(second.site.id === state.selected) - Number(first.site.id === state.selected));
      const occupied = [];
      for (const label of labels) {
        const x = Math.max(115, Math.min(width - 115, label.x));
        let y = Math.max(100, Math.min(height - 190, label.y));
        while (occupied.some(box => Math.abs(box.x - x) < 215 && Math.abs(box.y - y) < 48) && y < height - 235) y += 48;
        if (occupied.some(box => Math.abs(box.x - x) < 215 && Math.abs(box.y - y) < 48)) continue;
        occupied.push({ x, y });
        ctx.fillStyle = '#0b1a24e8'; ctx.fillRect(x - 105, y - 18, 210, 39);
        ctx.strokeStyle = label.site.kind === 'rescue' ? '#e8a78c' : '#b7d5c6';
        ctx.strokeRect(x - 105, y - 18, 210, 39);
        ctx.fillStyle = label.site.kind === 'rescue' ? '#ffd0ad' : '#f5e5b8';
        ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
        ctx.fillText(label.site.name.toUpperCase(), x, y - 3, 200);
        ctx.font = '11px monospace';
        ctx.fillText(Math.round(distance(label.site, state.position) * 2.7) + ' KM', x, y + 13);
      }
      if (!labels.some(label => label.site.id === state.selected)) {
        const selected = Expedition.byId(state.selected);
        const angle = Math.atan2(selected.y - state.position.y, selected.x - state.position.x) - state.heading;
        const right = Math.sin(angle) >= 0;
        const x = right ? width - 18 : 18;
        ctx.textAlign = right ? 'right' : 'left'; ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#f5d9a3';
        ctx.fillText((right ? '' : '< ') + selected.name.toUpperCase() + (right ? ' >' : ''), x, 150);
      }
    }

    function ship(state) {
      const speed = Math.hypot(state.velocity.x, state.velocity.y);
      ctx.save();
      ctx.translate(width / 2, height);
      if (state.power > .05) {
        for (const engineX of [-20, 20]) {
          const exhaust = ctx.createLinearGradient(0, -45, 0, 35);
          exhaust.addColorStop(0, '#d5fff4e8');
          exhaust.addColorStop(.3, '#6dcfdac0');
          exhaust.addColorStop(1, '#5bbbd000');
          ctx.fillStyle = exhaust;
          ctx.beginPath();
          ctx.moveTo(engineX - 7, -45); ctx.lineTo(engineX, 8 + state.power * 35);
          ctx.lineTo(engineX + 7, -45); ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = '#263d49';
      ctx.strokeStyle = '#789f9f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -125); ctx.lineTo(25, -61); ctx.lineTo(96, -25);
      ctx.lineTo(48, -30); ctx.lineTo(31, -13); ctx.lineTo(-31, -13);
      ctx.lineTo(-48, -30); ctx.lineTo(-96, -25); ctx.lineTo(-25, -61);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#667c7b';
      ctx.beginPath(); ctx.moveTo(0, -125); ctx.lineTo(-25, -61); ctx.lineTo(-76, -33); ctx.lineTo(-25, -46); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#344f5a';
      ctx.beginPath(); ctx.moveTo(0, -125); ctx.lineTo(25, -61); ctx.lineTo(76, -33); ctx.lineTo(25, -46); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#839795';
      ctx.beginPath(); ctx.moveTo(0, -114); ctx.lineTo(-19, -56); ctx.lineTo(0, -35); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#496773';
      ctx.beginPath(); ctx.moveTo(0, -114); ctx.lineTo(19, -56); ctx.lineTo(0, -35); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#153441';
      ctx.beginPath(); ctx.moveTo(0, -97); ctx.lineTo(9, -72); ctx.lineTo(0, -61); ctx.lineTo(-9, -72); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a2d7ce';
      ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(5, -74); ctx.lineTo(0, -68); ctx.lineTo(-5, -74); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d4b486';
      ctx.fillRect(-59, -38, 13, 2); ctx.fillRect(46, -38, 13, 2);
      ctx.fillStyle = '#132935'; ctx.fillRect(-27, -48, 14, 8); ctx.fillRect(13, -48, 14, 8);
      ctx.fillStyle = state.power > .05 ? '#abf2ea' : '#597f80';
      ctx.fillRect(-24, -46, 8, 4); ctx.fillRect(16, -46, 8, 4);
      ctx.restore();
      ctx.fillStyle = '#b9d6ce';
      ctx.font = '11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('HEADING ' + String(Math.round(((state.heading * 180 / Math.PI) + 360) % 360)).padStart(3, '0') + '?', 24, height - 76);
      ctx.fillText('SPEED ' + Math.round(speed) + ' M/S', 24, height - 59);
      ctx.fillText('WASD ? CHART DIRECTIONS', 24, height - 42);
    }

    function render(state, pulse) {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * pixelRatio);
      const h = Math.round(canvas.clientHeight * pixelRatio);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const scale = Math.min(w / width, h / height);
      frame = { scale: scale / pixelRatio, left: (w - width * scale) / (2 * pixelRatio), top: (h - height * scale) / (2 * pixelRatio) };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#07121f'; ctx.fillRect(0, 0, w, h);
      ctx.setTransform(scale, 0, 0, scale, frame.left * pixelRatio, frame.top * pixelRatio);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, width, height); ctx.clip();
      sky(state);
      wave(state);
      targets = [];
      labels = [];
      const visible = [...chart.filter(site => !locked(state, site)), { ...center, id: 'sun', name: 'Helios', r: 99, kind: 'sun', tint: '#ffd297' }]
        .map(site => ({ site, point: project(site, state) }))
        .filter(item => item.point)
        .sort((first, second) => second.point.depth - first.point.depth);
      for (const item of visible) body(item.site, item.point, state, pulse);
      drawLabels(state);
      targets = targets.filter(item => item.site.id !== 'sun');
      if (state.survey?.mode === 'rescue') {
        const rescue = targets.find(item => item.site.id === 'meridian');
        const direction = Math.atan2(Expedition.rescueSite.y - state.position.y, Expedition.rescueSite.x - state.position.x) - state.heading;
        const endX = rescue ? rescue.x : (Math.sin(direction) < 0 ? 40 : width - 40);
        const endY = rescue ? rescue.y : horizon + 30;
        ctx.save();
        ctx.strokeStyle = '#b9ede0'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(width / 2, height - 105); ctx.lineTo(endX, endY); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = '#d5fff0'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
        ctx.fillText('CREW TRANSFER ' + Math.ceil((1 - state.survey.remaining / state.survey.duration) * 100) + '%', width / 2, height - 145);
        ctx.restore();
      }
      ship(state);
      if (state.exposure > .08) {
        ctx.fillStyle = 'rgba(198,95,63,' + state.exposure * .24 + ')';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    function hit(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left - frame.left) / frame.scale;
      const y = (clientY - rect.top - frame.top) / frame.scale;
      return [...targets].reverse().find(item => Math.hypot(item.x - x, item.y - y) < item.radius)?.site;
    }

    return { render, hit };
  }

  globalThis.Cockpit = { makeView };
})();
