(() => {
  'use strict';
  // Shared, deterministic material functions. No external assets or render-time
  // pixel processing: the astronomical and terrain textures are cached.
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const hash=(x,y,seed)=>{
    let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,2246822519);
    n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
  };
  function noise(x,y,seed){
    const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy);
    return mix(mix(hash(ix,iy,seed),hash(ix+1,iy,seed),u),
      mix(hash(ix,iy+1,seed),hash(ix+1,iy+1,seed),u),v);
  }
  function fbm(x,y,seed,octaves=4){
    let value=0,amp=.53,total=0;
    for(let k=0;k<octaves;k++){
      value+=amp*noise(x,y,seed+k*131);total+=amp;
      const u=x*1.73-y*.99; y=x*.99+y*1.73; x=u;amp*=.49;
    }
    return value/total;
  }
  function sky(width,height){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),small=document.createElement('canvas');
    small.width=600;small.height=384;
    const c=small.getContext('2d'),im=c.createImageData(small.width,small.height);
    for(let y=0;y<small.height;y++)for(let x=0;x<small.width;x++){
      const u=x/small.width,v=y/small.height;
      const a=fbm(u*5,v*4,17),b=fbm(u*9+a*2,v*9,389,3);
      const spine=v-(.12+.48*u+.09*Math.sin(u*7));
      const envelope=Math.exp(-spine*spine*19);
      const knot=clamp((a*.58+b*.42-.29)*2.2);
      const cloud=envelope*knot*knot;
      const dust=1-.68*Math.pow(clamp((fbm(u*12+v*3,v*16,62,3)-.42)*2.8),1.8);
      const glow=cloud*dust;
      const warm=clamp((u-.17)*1.25+(.5-a)*.3);
      const core=Math.pow(glow,2)*1.6;
      const o=(y*small.width+x)*4;
      im.data[o]=5+glow*(20+warm*30)+core*37;
      im.data[o+1]=10+glow*(45-warm*12)+core*25;
      im.data[o+2]=20+glow*(65-warm*16)+core*34;
      im.data[o+3]=255;
    }
    c.putImageData(im,0,0);ctx.drawImage(small,0,0,width,height);
    for(let i=0;i<1350;i++){
      const x=hash(i,1,42)*width,y=hash(i,2,42)*height;
      const mag=hash(i,3,42),rad=.26+mag**8*1.55;
      const warm=hash(i,4,42)>.76;
      ctx.fillStyle=(warm?'rgba(250,209,160,':'rgba(189,224,255,')+(.13+mag**3*.68)+')';
      ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();
      if(mag>.986){
        const g=ctx.createRadialGradient(x,y,0,x,y,7);
        g.addColorStop(0,warm?'#fff0c8b0':'#dbf3ffb0');g.addColorStop(1,'#9dc8ff00');
        ctx.fillStyle=g;ctx.fillRect(x-7,y-7,14,14);
        ctx.fillStyle='#dbeaff66';ctx.fillRect(x-4,y-.35,8,.7);ctx.fillRect(x-.35,y-4,.7,8);
      }
    }
    return canvas;
  }
  function material(kind,u,v,seed){
    const a=fbm(u*5.2,v*5.2,seed,3),b=fbm(u*12.5+a*1.7,v*10.5,seed+43,3);
    const grain=noise(u*73,v*73,seed+71);
    if(kind==='gas'){
      const bands=Math.sin(v*37+1.8*a+2.3*noise(u*3,v*5,seed));
      const filament=Math.sin(v*115+b*3.6+a*2);
      const vortex=(u-.38)**2*10+(v+.11)**2*53;
      const storm=Math.exp(-vortex)*Math.sin(Math.atan2((v+.11)*2.3,u-.38)*2+vortex*9);
      return {factor:.81+.15*bands+.14*b+.045*filament+.09*storm,heat:.3+.5*b+.12*bands,detail:grain};
    }
    const seam=1-clamp(Math.abs(a-.49)*16);
    if(kind==='ice')return {factor:.55+.57*b+.16*seam,heat:.05+.18*a,detail:grain};
    if(kind==='lava')return {factor:.43+.38*b+.39*seam,heat:.26+.58*seam,detail:grain};
    if(kind==='opal')return {factor:.57+.54*b+.15*Math.sin(u*16+v*22+a*5),heat:.27+.29*a,detail:grain};
    return {factor:.53+.56*b+.17*seam,heat:.22+.25*a,detail:grain};
  }
  function metal(ctx,pts,hex,normal,light,emissive=false){
    if(emissive)return hex;
    const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const d=clamp(normal.x*light.x+normal.y*light.y+normal.z*light.z);
    const view=clamp(normal.z*.72+.28);
    const shine=Math.pow(clamp(.65*d+.35*view),8);
    const shade=.38+.66*d;
    const c=(strength,add)=>'rgb('+rgb.map((v,i)=>Math.round(clamp(v*strength+add*[1,.9,.72][i]+[4,8,14][i],0,255))).join(',')+')';
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    if(x1-x0+y1-y0<1)return c(shade,shine*35);
    const g=ctx.createLinearGradient(x0,y0,x1,y1);
    g.addColorStop(0,c(shade*1.13,shine*51));g.addColorStop(.24,c(shade*1.04,shine*18));
    g.addColorStop(.7,c(shade*.85,shine*10));g.addColorStop(1,c(shade*.71,0));
    return g;
  }
  globalThis.CelestialArt={noise,fbm,sky,material,metal,clamp};
})();
