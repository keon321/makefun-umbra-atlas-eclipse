(() => {
  'use strict';
  const {chart,center,byId,berth,visible,locked,direction,distance,clamp}=Expedition;
  const W=1000,H=640,TAU=Math.PI*2;
  const F=490, back=148, height=73, horizon=185;
  function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
  function arc(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,Math.max(.1,r),0,TAU);}
  function poly(ctx,points,fill,stroke){
    ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke();}
  }
  function txt(ctx,s,x,y,size=15,color='#d3e6e3',align='left'){
    ctx.font='600 '+size+'px Consolas,monospace';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y);
  }
  function plate(ctx,x,y,w,h){
    ctx.fillStyle='#09141edb';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#95c8cb55';ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  }

  // Every world object is projected through the same camera attached to the
  // actual flight position.  The simulation itself remains unchanged.
  function camera(state){
    const ship=state.position,target=byId(state.selected);
    let forward=direction(ship,target);
    if(distance(ship,target)<1)forward={x:Math.cos(state.heading),y:Math.sin(state.heading)};
    const right={x:-forward.y,y:forward.x};
    function project(x,y,z=0){
      const dx=x-ship.x,dy=y-ship.y;
      const depth=back+dx*forward.x+dy*forward.y;
      const lateral=dx*right.x+dy*right.y;
      if(depth<24)return null;
      return {x:W*.5+lateral*F/depth,y:horizon+(height-z)*F/depth,k:F/depth,depth};
    }
    return {project,forward,right,angle:Math.atan2(forward.y,forward.x)};
  }

  function nebula(){
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    const c=canvas.getContext('2d'), r=rng(92333);
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#060d1e');g.addColorStop(.5,'#101c2b');g.addColorStop(1,'#050c17');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    // A layered dust lane behind the flight field.
    for(let i=0;i<38;i++){
      const x=r()*W,y=90+x*.19+(r()-.5)*180,rad=70+r()*140;
      const a=c.createRadialGradient(x,y,1,x,y,rad);
      a.addColorStop(0,i%4===0?'#9b776b20':'#477a9e21');a.addColorStop(1,'#00000000');
      c.fillStyle=a;c.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    for(let n=0;n<1300;n++){
      const x=r()*W,y=r()*H,s=.3+r()**5*1.5;
      c.fillStyle='rgba(202,224,248,'+(.12+r()**2*.76)+')';
      arc(c,x,y,s);c.fill();
      if(s>1.5){c.fillStyle='#9ec4e840';c.fillRect(x-5,y-.4,10,.8);c.fillRect(x-.4,y-5,.8,10);}
    }
    return canvas;
  }

  function drawSun(ctx,p,r,pulse){
    const glow=ctx.createRadialGradient(p.x,p.y,r*.48,p.x,p.y,r*2.8);
    glow.addColorStop(0,'#ffce8fd0');glow.addColorStop(.22,'#ff9b4970');
    glow.addColorStop(.5,'#d35f3527');glow.addColorStop(1,'#9d402000');
    ctx.fillStyle=glow;arc(ctx,p.x,p.y,r*2.8);ctx.fill();
    const surface=ctx.createRadialGradient(p.x-r*.25,p.y-r*.25,r*.02,p.x,p.y,r);
    surface.addColorStop(0,'#c77638');surface.addColorStop(.72,'#eaa257');surface.addColorStop(.93,'#fff0bd');surface.addColorStop(1,'#f1b66c');
    ctx.fillStyle=surface;arc(ctx,p.x,p.y,r);ctx.fill();
    ctx.save();ctx.clip();
    const rand=rng(2461);
    for(let i=0;i<220;i++){
      const a=rand()*TAU, d=Math.sqrt(rand())*r, x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
      ctx.strokeStyle=i%3===0?'#603c4c4a':'#fff0ac46';ctx.lineWidth=Math.max(.5,r*.012);
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+r*.06,y-r*.06,x+r*.12,y+r*.015);ctx.stroke();
    }
    ctx.restore();
    for(let i=0;i<15;i++){
      const a=i*TAU/15+pulse*.012;
      ctx.strokeStyle='#facb7854';ctx.lineWidth=1.3;ctx.beginPath();
      ctx.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);
      ctx.bezierCurveTo(p.x+Math.cos(a+.16)*r*1.6,p.y+Math.sin(a+.16)*r*1.6,
        p.x+Math.cos(a+.32)*r*1.7,p.y+Math.sin(a+.32)*r*1.7,p.x+Math.cos(a+.44)*r,p.y+Math.sin(a+.44)*r);ctx.stroke();
    }
  }
  function ring(ctx,p,r,front){
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.24);
    for(let n=0;n<20;n++){
      ctx.strokeStyle=n%4===0?'#edc59d94':'#c9c1ad62';
      ctx.lineWidth=Math.max(.7,r*.008);
      ctx.beginPath();ctx.ellipse(0,0,r*(1.25+n*.032),r*(.24+n*.013),0,front?0:Math.PI,front?Math.PI:TAU);ctx.stroke();
    }
    ctx.restore();
  }
  function station(ctx,p,r,site,pulse){
    const x=p.x,y=p.y;
    ctx.save();ctx.translate(x,y);ctx.rotate(pulse*.08);
    ctx.strokeStyle=site.tint+'bb';ctx.lineWidth=Math.max(1.2,r*.065);
    ctx.beginPath();ctx.ellipse(0,0,r,r*.67,-.2,0,TAU);ctx.stroke();
    for(const a of [0,TAU/3,TAU*2/3]){
      ctx.save();ctx.rotate(a);
      const g=ctx.createLinearGradient(0,-r*.2,0,r*.2);
      g.addColorStop(0,'#e0ddc6');g.addColorStop(.65,'#607888');g.addColorStop(1,'#243846');
      poly(ctx,[{x:-r*.23,y:-r*.12},{x:r*.93,y:-r*.16},{x:r*1.2,y:0},{x:r*.93,y:r*.16},{x:-r*.23,y:r*.12}],g,'#94acaf');
      ctx.fillStyle=site.tint;ctx.fillRect(r*.68,-r*.08,r*.18,r*.16);ctx.restore();
    }
    arc(ctx,0,0,r*.3);ctx.fillStyle='#c9c5b6';ctx.fill();ctx.strokeStyle='#e4dfbc';ctx.stroke();
    ctx.restore();
    if(site.kind==='derelict'){
      const glow=ctx.createRadialGradient(x,y,0,x,y,r*1.7);
      glow.addColorStop(0,'#cbb4ff73');glow.addColorStop(1,'#ccb4ff00');
      ctx.fillStyle=glow;arc(ctx,x,y,r*1.7);ctx.fill();
    }
  }

  function body(ctx,site,p,r,pulse){
    if(site.kind==='sun'){drawSun(ctx,p,r,pulse);return;}
    const texture=StarChart.planetTexture(site);
    if(texture){
      const g=ctx.createRadialGradient(p.x,p.y,r*.84,p.x,p.y,r*1.18);
      g.addColorStop(0,site.tint+'00');g.addColorStop(.48,site.tint+'69');g.addColorStop(1,site.tint+'00');
      ctx.fillStyle=g;arc(ctx,p.x,p.y,r*1.18);ctx.fill();
      if(site.kind==='gas')ring(ctx,p,r,false);
      const scale=(site.r+5)/site.r;
      ctx.drawImage(texture,p.x-r*scale,p.y-r*scale,2*r*scale,2*r*scale);
      if(site.kind==='gas')ring(ctx,p,r,true);
    }else station(ctx,p,Math.max(7,r),site,pulse);
  }

  function shipMesh(ctx,state,cam,pulse){
    // Rear chase view of the same craft; actual heading controls its attitude.
    // World units intentionally enlarge the vessel for readability, not physics.
    const angle=state.heading, f={x:Math.cos(angle),y:Math.sin(angle)},r={x:-f.y,y:f.x};
    const p=(a,b,z)=>cam.project(state.position.x+f.x*a*1.6+r.x*b*1.6,state.position.y+f.y*a*1.6+r.y*b*1.6,z*1.3-5);
    const faces=[],details=[];
    const sun=direction(state.position,center);
    const light={x:(sun.x*f.x+sun.y*f.y)*.75,y:(sun.x*r.x+sun.y*r.y)*.75,z:.66};
    const face=(verts,color,edge='#435965',emissive=false)=>{
      const pts=verts.map(v=>p(...v));if(pts.some(v=>!v))return;
      const [a,b,c]=verts, u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
      let n={x:u[1]*v[2]-u[2]*v[1],y:u[2]*v[0]-u[0]*v[2],z:u[0]*v[1]-u[1]*v[0]};
      const len=Math.hypot(n.x,n.y,n.z)||1;
      if(n.z<0&&Math.abs(n.z)>Math.abs(n.x)+Math.abs(n.y))n={x:-n.x,y:-n.y,z:-n.z};
      n={x:n.x/len,y:n.y/len,z:n.z/len};
      faces.push({pts,depth:pts.reduce((s,v)=>s+v.depth,0)/pts.length,color,edge,n,emissive});
    };
    const seam=(verts,color='#2a3d4b90',width=.8)=>{
      const pts=verts.map(v=>p(...v));if(pts.some(v=>!v))return;
      details.push({pts,color,width});
    };
    // Twin swept wings and radiators, raised cockpit and articulated engines.
    for(const side of [-1,1]){
      const q=b=>side*b;
      face([[10,q(4),0],[-7,q(9),0],[-24,q(27),0],[-29,q(25),-3],[-13,q(4),-2]],'#647b8a');
      face([[10,q(4),0],[-7,q(9),2],[-24,q(27),1],[-29,q(25),1],[-13,q(4),0]],'#c5d6d5');
      face([[-8,q(11),2],[-24,q(25),2],[-27,q(23),2],[-15,q(12),2]],'#c5a16d');
      for(let n=0;n<4;n++)face([[-13-n*2.5,q(13+n*2),2.3],[-14-n*2.5,q(14+n*2),2.3],[-10-n*2.5,q(15+n*2),2.3]],'#654d40');
      face([[-19,q(4),-4],[-19,q(11),-4],[-19,q(11),4],[-19,q(4),4]],'#2c4758');
      face([[-19,q(11),4],[-7,q(11),4],[-2,q(7),1],[-19,q(4),4]],'#a5bbc5');
      face([[-19,q(11),-4],[-7,q(11),-4],[-7,q(11),4],[-19,q(11),4]],'#607b8a');
      face([[-19,q(5),-2],[-19,q(10),-2],[-19,q(10),2],[-19,q(5),2]],'#99ecff','#d8fcff',true);
      // Functional radiator ribs, access hatches and tip navigation lamps.
      for(let i=0;i<5;i++){
        const a=-10-i*2.5,b=11+i*2.55;
        seam([[a,q(b),2.5],[a-1.5,q(b+1.35),2.5],[a+1,q(b+2.1),2.5]],'#273e489c',.7);
      }
      face([[-25,q(25),1.1],[-29,q(25),1.1],[-28,q(23.2),1.1],[-24,q(23.5),1.1]],side>0?'#ffb37c':'#8be9d9','#dae2cb',true);
      seam([[-18,q(9.5),4.1],[-12,q(9.5),4.1],[-8,q(8.8),4.1]],'#233d4fbb',1);
      face([[-19,q(6),4.1],[-15,q(6),4.1],[-15,q(8),4.1],[-19,q(8),4.1]],'#b79a64');
    }
    face([[24,0,-1],[8,-5,-3],[-18,-5,-3],[-18,5,-3],[8,5,-3]],'#4b697d');
    face([[24,0,1],[8,-6,3],[-17,-5,4],[-19,0,1]],'#e8e5d7');
    face([[24,0,1],[8,6,3],[-17,5,4],[-19,0,1]],'#92acba');
    face([[24,0,1],[8,-6,3],[-2,0,8],[8,6,3]],'#eef2e5');
    face([[14,0,3],[6,-4,5],[-1,-3,8],[-7,0,8],[-1,3,8],[6,4,5]],'#23627f','#a7e3eb');
    face([[6,-4,5],[14,0,3],[3,0,6],[-1,-3,8]],'#83c6d8','#83c6d8');
    seam([[21,0,1.5],[10,-2.2,3.4],[8,-3.1,3.4]],'#d6dfd1b0',1.1);
    seam([[8,3.5,3.4],[-1,3.4,4.1],[-13,3,4.2]],'#293f4cbb',.9);
    seam([[-10,-3.4,4.2],[-10,3.4,4.2]],'#203c4c99',.8);
    face([[-14,-2,4.3],[-8,-2,4.3],[-8,2,4.3],[-14,2,4.3]],'#a18a59');
    face([[-13,-1.4,4.4],[-9,-1.4,4.4],[-9,1.4,4.4],[-13,1.4,4.4]],'#304d5b');
    if(state.power>.05){
      for(const side of [-1,1]){
        const origin=p(-19,side*7.5,0),tip=p(-25-19*state.power-2*Math.sin(pulse*42),side*7.5,0);
        if(!origin||!tip)continue;
        const g=ctx.createLinearGradient(origin.x,origin.y,tip.x,tip.y);
        g.addColorStop(0,'#f3ffff');g.addColorStop(.27,'#87e8ffb0');g.addColorStop(1,'#48b7ff00');
        ctx.lineWidth=Math.max(5,origin.k*4);ctx.lineCap='round';ctx.strokeStyle=g;
        ctx.beginPath();ctx.moveTo(origin.x,origin.y);ctx.lineTo(tip.x,tip.y);ctx.stroke();ctx.lineCap='butt';
      }
    }
    faces.sort((a,b)=>b.depth-a.depth);
    for(const v of faces)poly(ctx,v.pts,CelestialArt.metal(ctx,v.pts,v.color,v.n,light,v.emissive),v.emissive?v.edge:'#233a49b0');
    for(const d of details){
      ctx.beginPath();d.pts.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));
      ctx.strokeStyle=d.color;ctx.lineWidth=d.width;ctx.stroke();
    }
    const pos=p(0,0,0);
    if(pos){
      ctx.strokeStyle='#9de7dc82';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(pos.x,pos.y+26,69,17,0,.08,Math.PI-.08);ctx.stroke();
      txt(ctx,'PEREGRINE',pos.x,pos.y+65,12,'#c7dedc','center');
    }
  }
  function track(ctx,state,cam){
    const target=byId(state.selected),p=cam.project(state.position.x,state.position.y);
    const q=cam.project(...[berth(target).x,berth(target).y]);
    if(p&&q&&distance(state.position,berth(target))>14){
      ctx.strokeStyle='#a3e2d69b';ctx.lineWidth=1.5;ctx.setLineDash([9,12]);
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([]);
      arc(ctx,q.x,q.y,10);ctx.stroke();
    }
    const crumbs=state.path.map(v=>cam.project(v.x,v.y)).filter(Boolean);
    ctx.strokeStyle='#72bedb60';ctx.lineWidth=2;
    if(crumbs.length>1){ctx.beginPath();crumbs.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();}
  }
  function wave(ctx,state,cam){
    if(!state.wave)return;
    // The luminous arcs depict the true expanding wave in the flight plane.
    for(const [delta,alpha] of [[-37,.16],[0,.66],[13,.21]]){
      ctx.strokeStyle='rgba(255,176,105,'+alpha+')';ctx.lineWidth=delta===0?3:7;
      ctx.beginPath();let pen=false;
      for(let n=0;n<=160;n++){
        const a=n/160*TAU,r=state.wave.radius+delta,p=cam.project(center.x+Math.cos(a)*r,center.y+Math.sin(a)*r,0);
        if(!p||p.x<-1000||p.x>2000||p.y>1200){pen=false;continue;}
        if(pen)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);pen=true;
      }
      ctx.stroke();
    }
  }
  function minimap(ctx,state){
    const x=764,y=423,w=211,h=135;
    plate(ctx,x,y-23,w,h+23);txt(ctx,'SYSTEM · CLICK TO PLOT',x+8,y-7,11,'#c2e6df');
    ctx.save();ctx.translate(x,y);ctx.scale(w/1000,h/640);
    ctx.beginPath();ctx.rect(0,0,1000,640);ctx.clip();
    // The map's umbra cones use the same geometry as shelterAt in the simulation.
    for(const site of chart){
      if(!visible(state,site)||site.r<35)continue;
      const f=direction(center,site),r={x:-f.y,y:f.x},a=site.r*.43,b=1300;
      const point=(d,side)=>({x:site.x+f.x*d+r.x*side*(site.r*.91+d*.07),y:site.y+f.y*d+r.y*side*(site.r*.91+d*.07)});
      poly(ctx,[point(a,-1),point(a,1),point(b,1),point(b,-1)],
        state.shadow?.id===site.id?'#80b9b44a':'#73a9b124',null);
    }
    arc(ctx,center.x,center.y,88);ctx.fillStyle='#edaa68';ctx.fill();
    if(state.wave){arc(ctx,center.x,center.y,state.wave.radius);ctx.strokeStyle='#f3b17ce0';ctx.lineWidth=7;ctx.stroke();}
    for(const site of chart){
      if(!visible(state,site))continue;
      arc(ctx,site.x,site.y,Math.max(21,site.r));ctx.fillStyle=site.tint;ctx.fill();
      if(site.id===state.selected){arc(ctx,site.x,site.y,site.r+14);ctx.strokeStyle='#ecffe1';ctx.lineWidth=5;ctx.stroke();}
    }
    const q=byId(state.selected);
    ctx.setLineDash([15,9]);ctx.strokeStyle='#a2e8d7';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(state.position.x,state.position.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([]);
    arc(ctx,state.position.x,state.position.y,19);ctx.fillStyle='#f0ffef';ctx.fill();
    ctx.restore();
    const targetX=x+q.x*w/1000,targetY=y+q.y*h/640;
    const label=q.name.length>16?q.name.slice(0,15)+'…':q.name;
    ctx.font='700 11px Consolas,monospace';
    const labelWidth=ctx.measureText(label).width;
    const labelX=clamp(targetX+7,x+3,x+w-labelWidth-5);
    const labelY=clamp(targetY-9,y+13,y+h-9);
    ctx.fillStyle='#071520e8';ctx.fillRect(labelX-3,labelY-10,labelWidth+6,13);
    txt(ctx,label,labelX,labelY,11,'#eef6e6');
    txt(ctx,'UMBRA / FLARE FRONT',x+6,y+h+12,10,'#bdc5bc');
    return {x,y,w,h};
  }
  function make(canvas){
    const ctx=canvas.getContext('2d'),sky=CelestialArt.sky(W,H);
    let scale=1,left=0,top=0,map=null,hits=[],last=null;
    function render(state,pulse,quiet=false){
      last=state;const dpr=Math.min(window.devicePixelRatio||1,2);
      const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
      if(!w||!h)return;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const s=Math.min(w/W,h/H);scale=s/dpr;left=(w-W*s)/2/dpr;top=(h-H*s)/2/dpr;
      ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#07101d';ctx.fillRect(0,0,w,h);
      ctx.setTransform(s,0,0,s,left*dpr,top*dpr);
      ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
      ctx.drawImage(sky,0,0);
      // Starlight streaks are only visible when the craft actually accelerates.
      if(!quiet&&state.power>.05){
        ctx.save();const speed=Math.min(1,Math.hypot(state.velocity.x,state.velocity.y)/160);
        for(let i=0;i<58;i++){
          const a=i*2.399963,rad=90+((i*73+pulse*(40+speed*105))%430);
          const x=W*.5+Math.cos(a)*rad,y=245+Math.sin(a)*rad*.65;
          const length=(5+24*speed)*rad/520*state.power;
          ctx.strokeStyle='rgba(180,215,240,'+(.08+speed*.15)+')';
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*length,y+Math.sin(a)*length*.65);ctx.stroke();
        }
        ctx.restore();
      }
      const cam=camera(state), bodies=[{...center,id:'sun',name:'Helios',r:88,kind:'sun',tint:'#ffe4b8'},...chart.filter(b=>visible(state,b))];
      const projected=bodies.map(site=>({site,p:cam.project(site.x,site.y)}))
        .filter(o=>o.p&&o.p.depth>=back-12)
        .map(o=>({...o,r:Math.min(340,o.site.r*o.p.k)}))
        .filter(o=>o.p.x+o.r*2>0&&o.p.x-o.r*2<W&&o.p.y-o.r*2<H);
      projected.sort((a,b)=>b.p.depth-a.p.depth);
      // Navigation plane is part of this projection, with actual wave and course geometry.
      ctx.strokeStyle='#98b5d218';ctx.lineWidth=1;
      for(let n=40;n<460;n+=54){
        const f=cam.forward,r=cam.right, a=state.position;
        const p=cam.project(a.x+f.x*n-r.x*450,a.y+f.y*n-r.y*450),q=cam.project(a.x+f.x*n+r.x*450,a.y+f.y*n+r.y*450);
        if(p&&q){ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();}
      }
      wave(ctx,state,cam);
      for(const o of projected)body(ctx,o.site,o.p,o.r,pulse);
      FlightEffects.plasmaFront(ctx,state,cam,quiet?0:pulse);
      track(ctx,state,cam);
      hits=[];
      const dest=byId(state.selected);
      const labelBoxes=[];
      function placeLabel(name,x,y,size,color){
        ctx.font='600 '+size+'px Consolas,monospace';
        const width=ctx.measureText(name).width+10;
        const lx=clamp(x,width/2+10,W-width/2-10);
        for(const dy of [0,-20,20,-40,40]){
          const ly=y+dy,b={x:lx-width/2,y:ly-size-2,w:width,h:size+6};
          if(b.y<97||b.y+b.h>410||labelBoxes.some(a=>b.x<a.x+a.w&&b.x+b.w>a.x&&b.y<a.y+a.h&&b.y+b.h>a.y))continue;
          ctx.fillStyle='#09141caa';ctx.fillRect(b.x,b.y,b.w,b.h);
          txt(ctx,name,lx,ly,size,color,'center');labelBoxes.push(b);return true;
        }
        return false;
      }
      // Selected target owns the first label; only non-overlapping secondary labels survive.
      for(const {site,p,r} of [...projected].sort((a,b)=>Number(b.site.id===dest.id)-Number(a.site.id===dest.id)||b.r-a.r)){
        if(site.id==='sun'){
          if(p.x>55&&p.x<W-55)placeLabel('HELIOS · COLLAPSING',p.x,Math.max(112,p.y-r-10),12,'#ffe0b0');
          continue;
        }
        const selected=site.id===dest.id;
        if(p.x<-30||p.x>W+30)continue;
        const lx=clamp(p.x,110,890),ly=clamp(p.y-r-13,110,380);
        if(selected){
          ctx.strokeStyle='#a8ead7c0';ctx.lineWidth=1.5;
          ctx.beginPath();ctx.arc(p.x,p.y,r+13,.1,.7);ctx.stroke();
          ctx.beginPath();ctx.arc(p.x,p.y,r+13,Math.PI+.1,Math.PI+.7);ctx.stroke();
          ctx.strokeStyle='#a8ead765';ctx.beginPath();ctx.moveTo(lx,ly+6);ctx.lineTo(p.x,p.y-r-9);ctx.stroke();
        }
        placeLabel(locked(state,site)?'UNCHARTED SIGNAL':site.name.toUpperCase(),lx,ly,selected?18:12,selected?'#e1f8e4':site.tint);
        if(selected)placeLabel(Math.round(distance(state.position,site)*2.7)+' km · '+(state.findings.has(site.id)?'CATALOGUED':site.tag.toUpperCase()),lx,ly+23,11,'#d1e2d7');
        if(!locked(state,site))hits.push({site,x:p.x,y:p.y,r:Math.max(18,r)});
      }
      shipMesh(ctx,state,cam,pulse);
      if(state.survey){
        const p=cam.project(state.position.x,state.position.y,10),t=1-state.survey.remaining/state.survey.duration;
        if(p){
          arc(ctx,p.x,p.y,65);ctx.strokeStyle='#95e2d85c';ctx.lineWidth=2;ctx.stroke();
          ctx.beginPath();ctx.arc(p.x,p.y,65,-Math.PI/2,-Math.PI/2+TAU*t);ctx.strokeStyle='#f2d68c';ctx.lineWidth=4;ctx.stroke();
          txt(ctx,'SCANNING '+Math.floor(t*100)+'%',p.x,p.y-77,14,'#ffe6af','center');
        }
      }
      if(state.exposure>.05){ctx.fillStyle='rgba(218,95,58,'+state.exposure*.18+')';ctx.fillRect(0,0,W,H);}
      FlightEffects.viewportFeedback(ctx,state,W,H,pulse,quiet);
      plate(ctx,25,444,215,110);
      txt(ctx,'FLIGHT TELEMETRY',38,464,11,'#8ec1c6');
      txt(ctx,Math.round(Math.hypot(state.velocity.x,state.velocity.y))+' m/s',38,496,29,'#f1f3df');
      txt(ctx,state.shadow?'ECLIPSE SHELTER':'OPEN SPACE · RADIATION',38,519,11,state.shadow?'#a2e9c7':'#ffbf8d');
      txt(ctx,'THRUST '+Math.round(state.power*100)+'%',38,539,11,'#a2c7ce');
      ctx.fillStyle='#213847';ctx.fillRect(119,531,105,7);
      ctx.fillStyle='#8ce4e5';ctx.fillRect(119,531,105*state.power,7);
      map=minimap(ctx,state);
      txt(ctx,'W/S  APPROACH / RETREAT    A/D  STRAFE    SPACE  BRAKE',500,590,12,'#b5c7cc','center');
      ctx.restore();
    }
    function hit(clientX,clientY){
      if(!last)return null;
      const box=canvas.getBoundingClientRect(),x=(clientX-box.left-left)/scale,y=(clientY-box.top-top)/scale;
      if(map&&x>=map.x&&x<=map.x+map.w&&y>=map.y&&y<=map.y+map.h){
        const p={x:(x-map.x)*1000/map.w,y:(y-map.y)*640/map.h};
        return chart.filter(b=>visible(last,b)&&!locked(last,b)&&distance(b,p)<Math.max(35,b.r+12))
          .sort((a,b)=>distance(a,p)-distance(b,p))[0];
      }
      return hits.filter(h=>Math.hypot(h.x-x,h.y-y)<h.r)
        .sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]?.site;
    }
    return {render,hit};
  }
  globalThis.PilotView={make,camera};
})();
