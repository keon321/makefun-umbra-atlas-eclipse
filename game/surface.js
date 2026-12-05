(() => {
  'use strict';

  const width = 1000;
  const height = 640;
  const { surfaceRocks, surfacePad, surfaceSample, distance } = Expedition;

  function makeView(canvas) {
    const ctx = canvas.getContext('2d');
    const landscape = document.createElement('canvas');
    landscape.width = width;
    landscape.height = height;
    const terrain = landscape.getContext('2d');
    const ground = terrain.createLinearGradient(0, 0, width, height);
    ground.addColorStop(0, '#294b5c');
    ground.addColorStop(.48, '#86b4c0');
    ground.addColorStop(1, '#33586c');
    terrain.fillStyle = ground;
    terrain.fillRect(0, 0, width, height);

    const grain = terrain.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const offset = (y * width + x) * 4;
        const layers = Math.sin(x * .026 + Math.sin(y * .017) * 3) + Math.sin(y * .043 + x * .008) * .6;
        const speckle = ((x * 73 + y * 151 + x * y * 13) % 29) / 29;
        const light = layers * 9 + speckle * 12;
        grain.data[offset] = 150 + light;
        grain.data[offset + 1] = 202 + light;
        grain.data[offset + 2] = 211 + light;
        grain.data[offset + 3] = 24 + Math.max(0, layers * 7);
      }
    }
    terrain.putImageData(grain, 0, 0);
    terrain.globalCompositeOperation = 'destination-over';
    terrain.fillStyle = ground;
    terrain.fillRect(0, 0, width, height);
    terrain.globalCompositeOperation = 'source-over';

    for (let fracture = 0; fracture < 27; fracture++) {
      const x = (fracture * 317 + 61) % width;
      const y = 65 + (fracture * 173) % 520;
      terrain.beginPath();
      terrain.moveTo(x, y);
      for (let part = 1; part <= 5; part++) {
        terrain.lineTo(x + part * 15, y + part * 4 + Math.sin(fracture * 3 + part * 2) * 8);
      }
      terrain.strokeStyle = '#163a4d70'; terrain.lineWidth = 4; terrain.stroke();
      terrain.strokeStyle = '#c9f4ee85'; terrain.lineWidth = 1; terrain.stroke();
    }

    for (let band = 0; band < 18; band++) {
      const y = 50 + band * 36;
      terrain.beginPath();
      terrain.moveTo(0, y);
      for (let x = 0; x <= width; x += 20) {
        terrain.lineTo(x, y + Math.sin(x * .008 + band * 1.7) * 18 + Math.sin(x * .021 + band) * 5);
      }
      terrain.strokeStyle = band % 3 === 0 ? '#d8f5ec25' : '#183c5040';
      terrain.lineWidth = band % 3 === 0 ? 7 : 2;
      terrain.stroke();
    }
    for (let index = 0; index < 330; index++) {
      const x = (index * 397 + 31) % width;
      const y = 55 + (index * 223 + 17) % 550;
      terrain.fillStyle = index % 3 ? '#e1fff732' : '#123c5145';
      terrain.fillRect(x, y, index % 7 === 0 ? 4 : 2, 1);
    }

    function ring(x, y, radius, color, lineWidth = 2) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    function ridge(rock, index) {
      const { x, y, r } = rock;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#16364770';
      ctx.beginPath(); ctx.ellipse(9, 12, r + 9, r * .9, 0, 0, Math.PI * 2); ctx.fill();
      const ice = ctx.createLinearGradient(-r, -r, r, r);
      ice.addColorStop(0, '#ddf6ef'); ice.addColorStop(.42, '#8ebdc5'); ice.addColorStop(1, '#244d60');
      ctx.fillStyle = ice;
      ctx.beginPath();
      for (let edge = 0; edge < 11; edge++) {
        const angle = edge / 11 * Math.PI * 2;
        const radius = r * (.91 + .07 * Math.sin(edge * 4 + index));
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (edge === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d1f3e7a8'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e3fff085';
      ctx.beginPath(); ctx.moveTo(-r * .7, -r * .22); ctx.lineTo(-r * .15, -r * .7); ctx.lineTo(r * .15, -r * .18); ctx.lineTo(-r * .28, .08 * r); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#21495c99'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r * .25, -r * .5); ctx.lineTo(r * .08, r * .08); ctx.lineTo(r * .65, r * .35); ctx.stroke();
      ctx.restore();
    }

    function pad() {
      const { x, y } = surfacePad;
      ctx.fillStyle = '#153442a8';
      ctx.beginPath(); ctx.arc(x, y, 48, 0, Math.PI * 2); ctx.fill();
      ring(x, y, 47, '#bee8d6', 3);
      ring(x, y, 36, '#7cadacaa', 1);
      ctx.strokeStyle = '#d7ead3'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - 11, y - 16); ctx.lineTo(x - 11, y + 16);
      ctx.moveTo(x + 11, y - 16); ctx.lineTo(x + 11, y + 16);
      ctx.moveTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.stroke();
      ctx.textAlign = 'center'; ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#e4f6e5';
      ctx.fillText('LANDING PAD', x, y + 65);
      ctx.save(); ctx.translate(x - 66, y - 48);
      ctx.fillStyle = '#19364480'; ctx.beginPath(); ctx.ellipse(5, 15, 29, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d0e8dd'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-15, 5); ctx.lineTo(-22, 15); ctx.lineTo(-28, 15);
      ctx.moveTo(15, 5); ctx.lineTo(22, 15); ctx.lineTo(28, 15); ctx.stroke();
      ctx.fillStyle = '#7d9a9a'; ctx.beginPath(); ctx.moveTo(-19, -7); ctx.lineTo(-10, -17);
      ctx.lineTo(10, -17); ctx.lineTo(19, -7); ctx.lineTo(15, 9); ctx.lineTo(-15, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c2d8c9'; ctx.fillRect(-11, -13, 22, 5);
      ctx.fillStyle = '#284e5d'; ctx.fillRect(-9, -5, 18, 7); ctx.restore();
    }

    function sample(pulse, collected) {
      const { x, y } = surfaceSample;
      if (collected) return;
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 52);
      glow.addColorStop(0, '#c7fff0a8'); glow.addColorStop(1, '#75d9dc00');
      ctx.fillStyle = glow; ctx.fillRect(x - 52, y - 52, 104, 104);
      ring(x, y, 26 + Math.sin(pulse * 3) * 3, '#dbfff0c9', 2);
      ctx.fillStyle = '#ddfff4';
      ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(x + 12, y - 4); ctx.lineTo(x + 7, y + 15);
      ctx.lineTo(x - 8, y + 15); ctx.lineTo(x - 13, y - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#65acb6';
      ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(x + 12, y - 4); ctx.lineTo(x + 7, y + 15); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b8f9f0';
      ctx.beginPath(); ctx.moveTo(x - 20, y + 10); ctx.lineTo(x - 15, y - 14); ctx.lineTo(x - 7, y + 9); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 10, y + 12); ctx.lineTo(x + 19, y - 11); ctx.lineTo(x + 23, y + 11); ctx.closePath(); ctx.fill();
      ctx.textAlign = 'center'; ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#ecfff1';
      ctx.fillText('ICE SAMPLE', x, y - 39);
    }

    function rover(position) {
      const { x, y } = position;
      ctx.save(); ctx.translate(x, y); ctx.scale(1.4, 1.4);
      ctx.fillStyle = '#102b3a80'; ctx.beginPath(); ctx.ellipse(5, 9, 24, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a2e38';
      for (const wheelX of [-21, 15]) for (const wheelY of [-14, 7]) ctx.fillRect(wheelX, wheelY, 7, 11);
      ctx.fillStyle = '#d3dfcd'; ctx.fillRect(-16, -15, 32, 30);
      ctx.fillStyle = '#728e8d'; ctx.fillRect(-12, -11, 24, 20);
      ctx.fillStyle = '#2f5965'; ctx.fillRect(-9, -8, 18, 9);
      ctx.fillStyle = '#a4e6dc'; ctx.fillRect(-6, -7, 12, 4);
      ctx.fillStyle = '#eabf7d'; ctx.fillRect(-12, 11, 24, 3);
      ctx.strokeStyle = '#dae9d8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(10, -10); ctx.lineTo(17, -20); ctx.lineTo(22, -20); ctx.stroke();
      ctx.fillStyle = '#ffe3a7'; ctx.fillRect(21, -22, 4, 4);
      ctx.restore();
    }

    let routeCache = null;
    function route(start, destination) {
      if (routeCache && routeCache.destination === destination && distance(start, routeCache.start) < 18) return routeCache.points;
      const nodes = [{ x: start.x, y: start.y }, destination];
      for (const rock of surfaceRocks) {
        for (let index = 0; index < 12; index++) {
          const angle = index * Math.PI / 6;
          const point = { x: rock.x + Math.cos(angle) * (rock.r + 23), y: rock.y + Math.sin(angle) * (rock.r + 23) };
          if (point.x >= 25 && point.x <= 975 && point.y >= 65 && point.y <= 590 &&
              surfaceRocks.every(other => distance(point, other) >= other.r + 14)) nodes.push(point);
        }
      }
      function clear(first, second) {
        const dx = second.x - first.x;
        const dy = second.y - first.y;
        const squared = dx * dx + dy * dy || 1;
        return surfaceRocks.every(rock => {
          const along = Math.max(0, Math.min(1, ((rock.x - first.x) * dx + (rock.y - first.y) * dy) / squared));
          return Math.hypot(first.x + along * dx - rock.x, first.y + along * dy - rock.y) >= rock.r + 14;
        });
      }
      const costs = nodes.map(() => Infinity);
      const previous = nodes.map(() => -1);
      const visited = new Set();
      costs[0] = 0;
      while (visited.size < nodes.length) {
        let nearest = -1;
        for (let index = 0; index < nodes.length; index++) {
          if (!visited.has(index) && (nearest < 0 || costs[index] < costs[nearest])) nearest = index;
        }
        if (nearest < 0 || !Number.isFinite(costs[nearest]) || nearest === 1) break;
        visited.add(nearest);
        for (let index = 1; index < nodes.length; index++) {
          if (visited.has(index) || !clear(nodes[nearest], nodes[index])) continue;
          const cost = costs[nearest] + distance(nodes[nearest], nodes[index]);
          if (cost < costs[index]) { costs[index] = cost; previous[index] = nearest; }
        }
      }
      const points = [];
      if (Number.isFinite(costs[1])) {
        for (let index = 1; index > 0; index = previous[index]) points.unshift(nodes[index]);
      }
      routeCache = { start: { x: start.x, y: start.y }, destination, points };
      return points;
    }

    function render(state, pulse) {
      const roverState = state.surface;
      if (!roverState) return;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(canvas.clientWidth * pixelRatio);
      const pixelHeight = Math.round(canvas.clientHeight * pixelRatio);
      if (!pixelWidth || !pixelHeight) return;
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth; canvas.height = pixelHeight;
      }
      const scale = Math.min(pixelWidth / width, pixelHeight / height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b1721'; ctx.fillRect(0, 0, pixelWidth, pixelHeight);
      ctx.setTransform(scale, 0, 0, scale, (pixelWidth - width * scale) / 2, (pixelHeight - height * scale) / 2);
      ctx.drawImage(landscape, 0, 0);
      const destination = roverState.sample ? surfacePad : surfaceSample;
      ctx.save(); ctx.setLineDash([5, 9]); ctx.lineWidth = 1.5; ctx.strokeStyle = '#efffeb8c';
      ctx.beginPath(); ctx.moveTo(roverState.x, roverState.y);
      for (const point of route(roverState, destination)) ctx.lineTo(point.x, point.y);
      ctx.stroke(); ctx.restore();
      surfaceRocks.forEach(ridge);
      pad(); sample(pulse, roverState.sample); rover(roverState);
      ctx.fillStyle = '#102834dd'; ctx.fillRect(255, 14, 490, 49);
      ctx.textAlign = 'center'; ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#e5f8ed';
      ctx.fillText(roverState.sample ? 'SAMPLE ABOARD - RETURN TO PAD' : 'BOREAL GLACIER - REACH THE ICE SAMPLE', 500, 34);
      ctx.font = '11px monospace'; ctx.fillStyle = '#b9dbd5';
      ctx.fillText('WASD DRIVE  |  AVOID RIDGES  |  L TAKE OFF AT PAD', 500, 52);
      ctx.textAlign = 'left'; ctx.fillStyle = '#eef9e9';
      ctx.fillText((roverState.sample ? 'PAD ' : 'SAMPLE ') + Math.round(distance(roverState, destination)) + ' M', 24, 610);
    }

    return { render };
  }

  globalThis.Surface = { makeView };
})();
