(() => {
  'use strict';

  // Terrain uses the very same coordinates as SurfaceMission's collisions.
  const W = 1000, H = 640, TAU = 2 * Math.PI;
  const palettes = {
    boreal: { floor: [43, 83, 109], light: '#c7f4ff', dark: '#142c47',
      rim: '#6fbed6', glow: '#75eaff', hazard: '#fbb575', name: 'FRACTURED ICE SHELF' },
    ashen: { floor: [89, 65, 53], light: '#edc89c', dark: '#302131',
      rim: '#b48274', glow: '#ffc779', hazard: '#f0a878', name: 'ANCIENT SIGNAL RUINS' },
  };
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function ellipse(ctx, x, y, rx, ry, angle = 0) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  }
  function polygon(ctx, vertices) {
    ctx.beginPath();
    vertices.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
  }
  function label(ctx, x, y, title, color, align = 'center', size = 15) {
    ctx.save();
    ctx.textAlign = align; ctx.font = '700 ' + size + 'px Consolas, monospace';
    ctx.lineWidth = 5; ctx.strokeStyle = '#101923';
    ctx.strokeText(title, x, y); ctx.fillStyle = color; ctx.fillText(title, x, y);
    ctx.restore();
  }
  function plate(ctx,x,y,w,h,fill='#0a1420e8',stroke='#6396a38a') {
    ctx.fillStyle=fill; ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=stroke; ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  }

  function terrainTexture(id, site) {
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const ctx = layer.getContext('2d');
    const p = palettes[id], icy = id === 'boreal';
    const rnd = random(icy ? 871233 : 8427);
    const pixels = ctx.createImageData(W,H);
    // A deterministic relief map, with directional normals rather than flat color noise.
    const heights=new Float32Array(W*H);
    const crack=new Float32Array(W*H);
    const seed=icy?317:911;
    const ridgeAt=(x,y)=>{
      const broad=CelestialArt.fbm(x*.009,y*.009,seed,4);
      const layers=CelestialArt.noise(x*.017+broad*1.8,y*.021,seed+71);
      return (broad-.5)*3.4+(layers-.5)*.9+.22*Math.sin(x*.081+y*.064+broad*7);
    };
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const ridge=ridgeAt(x,y), i=y*W+x;
      const vein=Math.abs(Math.sin(x*.019-y*.014+2.1*ridge+1.8*CelestialArt.noise(x*.009,y*.009,seed+33)));
      const fissure=Math.max(0,1-vein/.105);
      crack[i]=fissure;
      heights[i]=ridge*(icy?13:10)-fissure*(icy?9:5)
        +4*Math.sin(x*.003+y*.005)+1.2*Math.sin(x*.31+y*.27);
    }
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const i=y*W+x, o=i*4;
      const dx=heights[y*W+Math.min(W-1,x+1)]-heights[y*W+Math.max(0,x-1)];
      const dy=heights[Math.min(H-1,y+1)*W+x]-heights[Math.max(0,y-1)*W+x];
      const normal=Math.hypot(dx,dy,3.5);
      const light=Math.max(0,(-dx*.53-dy*.58+2.17)/normal);
      const basin=.87+heights[i]*.014;
      const fine=(rnd()-.5)*6+(CelestialArt.noise(x*.17,y*.17,seed+71)-.5)*15;
      const rim=icy?Math.max(0,1-Math.abs(crack[i]-.28)/.22)*12:0;
      for(let k=0;k<3;k++){
        const shadow=crack[i]*(icy?20:12);
        const skyBounce=[5,10,16][k],sunTint=[1.08,1.02,.94][k];
        pixels.data[o+k]=p.floor[k]*basin*(.41+1.02*light*sunTint)+skyBounce+fine+rim-shadow;
      }
      pixels.data[o+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    // Large-scale cold illumination and distant warm terminator add spatial depth.
    const wash=ctx.createLinearGradient(80,0,860,640);
    wash.addColorStop(0,icy?'#c1eaff32':'#f5cf962d');
    wash.addColorStop(.46,'#00000000');wash.addColorStop(1,'#04101e42');
    ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
    // Strata and small surface debris give the terrain a consistent physical scale.
    for(let i=0;i<450;i++){
      const x=rnd()*W,y=rnd()*H,s=1+rnd()*5;
      ctx.fillStyle=i%4===0?p.light+'33':p.dark+'88';
      polygon(ctx,[[x-s,y],[x,y-s*.8],[x+s,y+s*.2],[x+s*.3,y+s*.65]]);
      ctx.fill();
    }
    for(let i=0;i<32;i++){
      const x=rnd()*W,y=rnd()*H,r=14+rnd()*48;
      if(icy){
        ctx.beginPath();ctx.moveTo(x-r,y-r*.4);
        for(let j=0;j<5;j++)ctx.lineTo(x-r+j*r*.45,y-r*.4+j*r*.18+(rnd()-.5)*r*.28);
        ctx.strokeStyle='#8ad8ef3a';ctx.lineWidth=1.1;ctx.stroke();
      }else{
        ellipse(ctx,x,y,r,r*.48,-.2);ctx.fillStyle='#1b1b2744';ctx.fill();
        ctx.strokeStyle='#bca08742';ctx.lineWidth=2;ctx.stroke();
      }
    }
    // Traversable boundary is visible; rock geometry never hides a hidden wall.
    ctx.strokeStyle=p.rim+'65';ctx.lineWidth=2;ctx.setLineDash([12,10]);
    ctx.strokeRect(54,100,892,453);ctx.setLineDash([]);
    for(const [i,[x,y,rx,ry]] of site.walls.entries()){
      const verts=[], crown=[], count=19;
      for(let k=0;k<count;k++){
        const a=k/count*TAU,m=.78+rnd()*.19;
        verts.push([x+Math.cos(a)*rx*m,y+Math.sin(a)*ry*m]);
        const ridge=.46+rnd()*.17;
        crown.push([x+Math.cos(a)*rx*ridge-10,y+Math.sin(a)*ry*ridge-18]);
      }
      // Layered cliffs: the footprint remains tied to the collision ellipse.
      for(let q=4;q>=0;q--){
        ellipse(ctx,x+12+q*2,y+18+q*3,rx+q*3,ry+q*3);
        ctx.fillStyle='rgba(3,12,20,'+(.10+(.04*(4-q)))+')';ctx.fill();
      }
      polygon(ctx,verts);ctx.fillStyle=p.dark;ctx.fill();
      for(let k=0;k<count;k++){
        const next=(k+1)%count,a=verts[k],b=verts[next],c=crown[next],d=crown[k];
        const angle=(k+.5)/count*TAU,light=.5+.5*Math.cos(angle+2.35);
        polygon(ctx,[a,b,c,d]);
        ctx.fillStyle=icy?'rgba(123,192,218,'+(.19+.66*light)+')'
                         :'rgba(195,145,103,'+(.19+.59*light)+')';
        ctx.fill();ctx.strokeStyle=p.dark+'90';ctx.lineWidth=.9;ctx.stroke();
        for(let j=1;j<=4;j++){
          const t=j/5;
          ctx.beginPath();ctx.moveTo(a[0]+(d[0]-a[0])*t,a[1]+(d[1]-a[1])*t);
          ctx.lineTo(b[0]+(c[0]-b[0])*t,b[1]+(c[1]-b[1])*t);
          ctx.strokeStyle=icy?'#c4edff35':'#e8c49337';ctx.stroke();
        }
      }
      const summit=ctx.createLinearGradient(x-rx,y-ry,x+rx,y+ry);
      summit.addColorStop(0,icy?'#a0dce8':'#b8a084');summit.addColorStop(.55,icy?'#6199b4':'#826950');
      summit.addColorStop(1,icy?'#2f526e':'#584334');
      polygon(ctx,crown);ctx.fillStyle=summit;ctx.fill();ctx.strokeStyle=p.light+'60';ctx.lineWidth=1.2;ctx.stroke();
      ctx.save();ctx.clip();
      for(let j=0;j<32;j++){
        const xx=x+(rnd()-.5)*rx*1.4, yy=y+(rnd()-.5)*ry*1.4;
        ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+4+rnd()*14,yy+3+rnd()*7);
        ctx.strokeStyle=j%2?p.light+'44':p.dark+'70';ctx.stroke();
      }
      ctx.restore();
      if(icy){
        for(let k=0;k<5;k++){
          const px=x+(rnd()-.5)*rx, py=y+(rnd()-.5)*ry;
          const len=13+rnd()*29;
          polygon(ctx,[[px-6,py],[px+4,py+5],[px+len*.3,py-len],[px-3,py-len*.7]]);
          ctx.fillStyle=k%2?'#7bc2daba':'#c0edffc0';ctx.fill();
          ctx.strokeStyle='#c2f2ff90';ctx.stroke();
        }
      }else{
        // Eroded masonry: only inside the registered obstacle footprint.
        ctx.save();ctx.translate(x,y);ctx.rotate(-.13+i*.24);
        for(let j=0;j<3;j++){
          const w=rx*.52,h=ry*.33,yy=(j-1)*h*.83;
          ctx.fillStyle='#4c382e';ctx.fillRect(-w+6,yy-h*.35+8,w*2,h*.7);
          const stone=ctx.createLinearGradient(-w,yy-h*.35,w,yy+h*.35);
          stone.addColorStop(0,'#c7ac89');stone.addColorStop(.48,'#8f7962');stone.addColorStop(1,'#655041');
          ctx.fillStyle=stone;ctx.fillRect(-w,yy-h*.35,w*2,h*.7);
          ctx.fillStyle='#d9bb91';ctx.fillRect(-w,yy-h*.35,w*2,3);
          ctx.strokeStyle='#4c392e';ctx.strokeRect(-w,yy-h*.35,w*2,h*.7);
          for(let k=1;k<5;k++){
            const xx=-w+2*w*k/5;ctx.beginPath();ctx.moveTo(xx,yy-h*.35);ctx.lineTo(xx-3,yy+h*.35);ctx.stroke();
          }
          ctx.strokeStyle='#f4d39b94';ctx.beginPath();ctx.moveTo(-w*.6,yy);ctx.lineTo(-w*.25,yy-4);ctx.lineTo(0,yy+4);ctx.lineTo(w*.38,yy-4);ctx.stroke();
        }
        ctx.restore();
      }
      // Thin contour exactly outlines the obstacle's physical exclusion.
      ellipse(ctx,x,y,rx+14,ry+14);ctx.strokeStyle=p.rim+'78';
      ctx.lineWidth=1.3;ctx.setLineDash([4,6]);ctx.stroke();ctx.setLineDash([]);
    }
    const {risk}=site;
    ellipse(ctx,risk.x,risk.y,risk.rx,risk.ry);
    ctx.fillStyle=p.hazard+'28';ctx.fill();
    ctx.save();ctx.clip();
    ctx.strokeStyle=p.hazard+'3a';ctx.lineWidth=2;
    for(let x=risk.x-risk.rx-risk.ry;x<risk.x+risk.rx+risk.ry;x+=15){
      ctx.beginPath();ctx.moveTo(x,risk.y-risk.ry);ctx.lineTo(x+risk.ry*2,risk.y+risk.ry);ctx.stroke();
    }
    ctx.restore();
    ellipse(ctx,risk.x,risk.y,risk.rx,risk.ry);
    ctx.strokeStyle=p.hazard;ctx.setLineDash([6,7]);ctx.stroke();ctx.setLineDash([]);
    label(ctx,risk.x,risk.y+5,risk.label,p.hazard,'center',12);
    return layer;
  }

  function drawLander(ctx, pad, active, p) {
    const {x,y}=pad;
    ellipse(ctx,x,y,SurfaceMission.range,SurfaceMission.range);
    ctx.fillStyle=active?'#b4f4c91c':'#0c172b44';ctx.fill();
    ctx.strokeStyle=active?'#c1fbe0':p.rim;
    ctx.lineWidth=2;ctx.setLineDash([9,6]);ctx.stroke();ctx.setLineDash([]);
    ctx.save();ctx.translate(x,y);
    ellipse(ctx,7,9,30,22);ctx.fillStyle='#06131a9e';ctx.fill();
    for(const a of [.78,2.36,3.92,5.50]){
      ctx.strokeStyle='#a4b5b8';ctx.lineWidth=5;
      ctx.beginPath();ctx.moveTo(Math.cos(a)*12,Math.sin(a)*12);
      ctx.lineTo(Math.cos(a)*33,Math.sin(a)*28);ctx.stroke();
      ellipse(ctx,Math.cos(a)*34,Math.sin(a)*29,7,5);
      ctx.fillStyle='#d3d4ca';ctx.fill();
    }
    polygon(ctx,[[-20,-17],[20,-17],[26,1],[17,23],[-17,23],[-26,1]]);
    const g=ctx.createLinearGradient(-25,-22,25,24);
    g.addColorStop(0,'#f1e9cf');g.addColorStop(.53,'#a1b8b5');g.addColorStop(1,'#415864');
    ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#d9e9df';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#244e5c';ctx.fillRect(-12,-15,24,9);
    ctx.fillStyle='#f6c16f';ctx.fillRect(-5,12,10,9);
    ctx.restore();
    label(ctx,x,y+75,'LANDER',active?'#c1fbe0':p.light);
  }

  function drawAnchors(ctx,m,p) {
    const anchors=m.terrain.anchors;
    if(!anchors)return;
    const recorded=anchors.filter(a=>m.bearings.includes(a.id));
    if(recorded.length){
      ctx.strokeStyle='#e5cb8390';ctx.lineWidth=2;ctx.setLineDash([7,6]);
      for(const a of recorded){
        const b=m.terrain.sample, dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
        ctx.beginPath();ctx.moveTo(a.x,a.y);
        if(m.stage==='triangulate')ctx.lineTo(a.x+dx/len*1250,a.y+dy/len*1250);
        else ctx.lineTo(b.x,b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    const goal=SurfaceMission.objective(m);
    for(const a of anchors){
      const done=m.bearings.includes(a.id),active=m.stage==='triangulate'&&goal.id===a.id;
      const tint=done?'#b6f2ce':active?p.glow:'#a5a29c';
      ellipse(ctx,a.x,a.y,SurfaceMission.range,SurfaceMission.range);
      ctx.strokeStyle=tint+'b0';ctx.lineWidth=active?2.5:1.2;ctx.setLineDash([7,6]);ctx.stroke();ctx.setLineDash([]);
      ctx.save();ctx.translate(a.x,a.y);
      ellipse(ctx,7,8,21,13);ctx.fillStyle='#09111a99';ctx.fill();
      polygon(ctx,[[-15,9],[-10,-13],[0,-27],[10,-13],[15,9]]);
      ctx.fillStyle='#bcae8b';ctx.fill();ctx.strokeStyle='#655749';ctx.stroke();
      ctx.fillStyle=tint;ctx.fillRect(-4,-19,8,17);
      ctx.strokeStyle=tint;ctx.beginPath();ctx.arc(0,-21,19,-Math.PI*.88,-Math.PI*.12);ctx.stroke();
      ctx.restore();
      label(ctx,a.x,a.y-48,'TOWER '+a.id+(done?' ✓':''),tint,'center',14);
    }
  }

  function drawSample(ctx, mission,p) {
    const {x,y}=mission.terrain.sample, icy=mission.id==='boreal';
    if(mission.stage==='triangulate'){
      // Unknown location: no revealed sample marker until two readings actually exist.
      return;
    }
    const done=mission.stage==='return', ready=mission.stage==='collect';
    const tint=done?'#92b8ac':p.glow;
    const glow=ctx.createRadialGradient(x,y,3,x,y,64);
    glow.addColorStop(0,tint+'70');glow.addColorStop(1,tint+'00');
    ctx.fillStyle=glow;ctx.fillRect(x-64,y-64,128,128);
    ellipse(ctx,x,y,SurfaceMission.range,SurfaceMission.range);
    ctx.strokeStyle=tint;ctx.lineWidth=2.5;ctx.setLineDash([8,5]);ctx.stroke();ctx.setLineDash([]);
    ctx.save();ctx.translate(x,y);
    if(icy){
      for(const [cx,cy,r,h] of [[-12,10,14,32],[12,6,10,28],[0,-4,18,54]]){
        polygon(ctx,[[cx-r,cy],[cx-r*.4,cy-h],[cx+r*.4,cy-h-3],[cx+r,cy],[cx,cy+9]]);
        ctx.fillStyle=done?'#517783':'#65bcd3';ctx.fill();ctx.strokeStyle='#c7f1fa';ctx.lineWidth=1.2;ctx.stroke();
        polygon(ctx,[[cx,cy+9],[cx-r*.4,cy-h],[cx+r*.4,cy-h-3],[cx+r,cy]]);
        ctx.fillStyle='#d3f5ff65';ctx.fill();
      }
    }else{
      for(let i=0;i<3;i++){
        ellipse(ctx,0,7,22-i*5,11-i*2);
        ctx.fillStyle=['#6a554f','#a48c73','#c3a583'][i];ctx.fill();
      }
      polygon(ctx,[[-10,9],[-13,-27],[0,-41],[13,-27],[10,9]]);
      ctx.fillStyle='#c7b28b';ctx.fill();ctx.strokeStyle='#f1d59a';ctx.stroke();
      ctx.strokeStyle=tint;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-3,-29);ctx.lineTo(4,-15);ctx.lineTo(-4,-2);ctx.stroke();
    }
    ctx.restore();
    label(ctx,x,y-69,done?'SAMPLE SECURED':ready?'SIGNATURE VERIFIED':mission.terrain.material.toUpperCase(),tint,'center',15);
  }

  function drawRover(ctx,m,p) {
    ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.heading);
    ellipse(ctx,4,5,27,19);ctx.fillStyle='#06131aa8';ctx.fill();
    for(const y of [-14,9]) for(const x of [-17,4]){
      ctx.fillStyle='#17242b';ctx.fillRect(x,y,14,8);
      ctx.strokeStyle='#829aa3';ctx.lineWidth=1;ctx.strokeRect(x,y,14,8);
      for(let n=0;n<3;n++){ctx.fillStyle='#405963';ctx.fillRect(x+n*4+1,y+1,2,6);}
    }
    if(m.moving){
      ctx.fillStyle='#d5f5f660';
      for(let n=0;n<7;n++){
        ellipse(ctx,-24-n*4,Math.sin(n*2)*8,2+n*.55,1.6);ctx.fill();
      }
    }
    polygon(ctx,[[-21,-9],[10,-10],[21,-4],[21,5],[10,10],[-21,9]]);
    const g=ctx.createLinearGradient(-18,-10,18,10);
    g.addColorStop(0,'#b9c9bf');g.addColorStop(.5,'#fbecce');g.addColorStop(1,'#7298a3');
    ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#203e49';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#204c62';ctx.fillRect(4,-5,11,10);
    ctx.fillStyle='#e9b969';ctx.fillRect(-15,-5,10,10);
    ctx.strokeStyle='#ebf8e1';ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(-13,-12);ctx.stroke();
    ellipse(ctx,-13,-12,3,3);ctx.fillStyle='#b5ffdc';ctx.fill();
    ctx.fillStyle='#d4f6ff';ctx.fillRect(19,-7,4,4);ctx.fillRect(19,3,4,4);
    ctx.restore();
    ellipse(ctx,m.x,m.y,30,30);ctx.strokeStyle=p.light+'70';ctx.lineWidth=1;ctx.stroke();
    label(ctx,m.x,m.y+43,'ROVER',p.light,'center',14);
  }

  function drawObjective(ctx,m,p) {
    const returning=m.stage==='return', triangulating=m.stage==='triangulate';
    const goal=SurfaceMission.objective(m);
    const range=SurfaceMission.near(m,goal);
    ctx.strokeStyle=p.light+'88';ctx.lineWidth=1.5;ctx.setLineDash([5,8]);
    ctx.beginPath();ctx.moveTo(m.x,m.y);ctx.lineTo(goal.x,goal.y);ctx.stroke();ctx.setLineDash([]);
    const dist=Math.round(Math.hypot(m.x-goal.x,m.y-goal.y));
    plate(ctx,61,568,878,43,'#0a1621ee',p.rim+'80');
    ctx.font='700 14px Consolas, monospace';ctx.textAlign='left';
    ctx.fillStyle=p.light;ctx.fillText(m.terrain.anchors?'01  BEARINGS '+m.bearings.length+'/2':'01  LOCATE',80,594);
    ctx.fillStyle=m.stage==='collect'||returning?p.glow:'#8099a6';ctx.fillText('02  COLLECT',265,594);
    ctx.fillStyle=returning?p.glow:'#8099a6';ctx.fillText('03  RETURN',443,594);
    ctx.textAlign='right';ctx.fillStyle=range?'#eaffcf':p.light;
    ctx.fillText(range ? (returning?'F  ·  ASCEND':triangulating?'F  ·  BEARING '+goal.id:m.stage==='scan'?'F  ·  SCAN':'F  ·  COLLECT')
                        : dist+' m TO '+(returning?'LANDER':triangulating?'TOWER '+goal.id:'SIGNAL'),920,594);
    if(range){
      const x=Math.max(155,Math.min(845,m.x-78));
      const y=Math.min(534,Math.max(115,m.y+61));
      label(ctx,x,y,returning?'READY FOR ASCENT':triangulating?'RECORD BEARING':m.stage==='scan'?'SCAN IN RANGE':'COLLECT SAMPLE','#fff0cb','center',14);
    }
  }

  function make(canvas) {
    const ctx=canvas.getContext('2d'), maps=new Map();
    function render(mission,exposure) {
      const p=palettes[mission.id];
      const dpr=Math.min(window.devicePixelRatio||1,2);
      const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
      if(!w||!h)return;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const ratio=Math.min(w/W,h/H);
      ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0b1721';ctx.fillRect(0,0,w,h);
      ctx.setTransform(ratio,0,0,ratio,(w-W*ratio)/2,(h-H*ratio)/2);
      ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
      if(!maps.has(mission.id))maps.set(mission.id,terrainTexture(mission.id,mission.terrain));
      ctx.drawImage(maps.get(mission.id),0,0);
      drawLander(ctx,mission.terrain.pad,mission.stage==='return',p);
      drawAnchors(ctx,mission,p);drawSample(ctx,mission,p);drawObjective(ctx,mission,p);drawRover(ctx,mission,p);
      if(mission.scanFlash>0){
        const progress=1-mission.scanFlash/1.1;
        const target=mission.flashTarget||mission.terrain.sample;
        ctx.save();ctx.globalAlpha=mission.scanFlash/1.1;
        for(let n=0;n<3;n++){
          ellipse(ctx,target.x,target.y,20+progress*105+n*9,20+progress*105+n*9);
          ctx.strokeStyle=p.glow;ctx.lineWidth=2;ctx.stroke();
        }
        ctx.restore();
      }
      if(exposure>.08){ctx.fillStyle='rgba(232,107,67,'+exposure*.19+')';ctx.fillRect(0,0,W,H);}
      ctx.restore();
    }
    return {render,renderScope};
  }
  function renderScope(canvas,m) {
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,p=palettes[m.id];
    ctx.fillStyle='#101e29';ctx.fillRect(0,0,w,h);
    const goal=SurfaceMission.objective(m);
    const dist=Math.hypot(m.x-goal.x,m.y-goal.y), close=dist<=SurfaceMission.range;
    ctx.strokeStyle=p.rim+'45';ctx.lineWidth=1;
    for(let x=0;x<w;x+=16){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=0;y<h;y+=16){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    const cx=39,cy=46,a=Math.atan2(goal.y-m.y,goal.x-m.x);
    for(const r of [12,23,34]){ellipse(ctx,cx,cy,r,r);ctx.stroke();}
    ctx.strokeStyle=p.glow;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*29,cy+Math.sin(a)*29);ctx.stroke();
    ellipse(ctx,cx+Math.cos(a)*29,cy+Math.sin(a)*29,3,3);ctx.fillStyle=p.glow;ctx.fill();
    ctx.textAlign='left';ctx.font='700 13px Consolas, monospace';ctx.fillStyle=p.light;
    ctx.fillText(m.stage==='return'?'RETURN VECTOR':m.stage==='triangulate'?'BEARING '+goal.id:'SAMPLE VECTOR',82,25);
    ctx.font='22px Consolas, monospace';ctx.fillStyle=close?'#c7ffd6':p.glow;
    ctx.fillText(Math.round(dist)+' m',82,54);
    ctx.font='11px Consolas, monospace';ctx.fillStyle=p.light;
    ctx.fillText(close?'IN RANGE':'DRIVE TO MARKER',82,78);
  }
  globalThis.SurfaceRenderer={make};
})();
