/* Hilo a Hilo — the puzzle itself (rules unchanged from v1.0).
   Draws to one canvas. Static parts (hoop, fabric, pockets, box) and stitch
   sprites are cached, so each frame is mostly drawImage calls. */
(function(H){
const PAL=H.PAL;
const MAX_SLOTS=7,BOOST_PRICE=30,MAX_PARTS=160;

let cv,ctx,cb={};
let L=null,slots=[],slotCap=5,threads=[],parts=[],needle=false,state='idle';
let pendingFx=null,lay=null,dpr=1,sizeKey='',staticLayer=null,sprites={},boostsUsed=0,endTimer=null,intro=1,flash=0;

const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const easeOutBack=t=>{const c=1.6;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
function shade(hex,a){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;
  const f=a<0?0:255,t=Math.abs(a);r=Math.round(r+(f-r)*t);g=Math.round(g+(f-g)*t);b=Math.round(b+(f-b)*t);return `rgb(${r},${g},${b})`}
function rr(c,x,y,w,h,r){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}}

// ---------- lifecycle ----------
function init(canvas,callbacks){
  cv=canvas;ctx=cv.getContext('2d');cb=callbacks||{};
  cv.addEventListener('pointerdown',onPointer);
}
function start(n){
  stop();
  const lvl=H.makeLevel(n);
  if(!lvl||!lvl.total||!lvl.tray.some(c=>c.length))throw new Error('El nivel '+n+' no tiene contenido');
  L=lvl;L.spoolTotal=L.tray.reduce((a,c)=>a+c.length,0);slotCap=L.cfg.slots;slots=Array(MAX_SLOTS).fill(null);threads=[];parts=[];
  needle=false;boostsUsed=0;intro=0;flash=0;state='play';sizeKey='';
  emit();
  return L;
}
function stop(){clearTimeout(endTimer);endTimer=null;state='idle';needle=false}
function pause(){if(state==='play'){state='paused';return true}return false}
function resume(){if(state==='paused')state='play'}
function emit(){cb.onChange&&cb.onChange()}

// ---------- layout ----------
function ensureLayout(){
  const W=cv.clientWidth,Hh=cv.clientHeight;
  if(W<40||Hh<80||!L)return false;                 // not visible yet: try next frame
  dpr=Math.min(2,window.devicePixelRatio||1);
  const key=W+'x'+Hh+'@'+dpr+'/'+slotCap+'/'+L.n;
  if(key===sizeKey)return true;
  sizeKey=key;
  cv.width=Math.round(W*dpr);cv.height=Math.round(Hh*dpr);
  const frame=Math.round(Math.max(10,Math.min(16,W*.032)));
  const hoopH=Hh*.47;
  const cs=Math.max(6,Math.floor(Math.min((W-2*frame-20)/L.cols,(hoopH-2*frame-14)/L.rows)));
  const pw=cs*L.cols,ph=cs*L.rows,px=Math.round((W-pw)/2),py=frame+14;
  const ss=Math.min(56,(W-16)/MAX_SLOTS-6);
  const slotY=py+ph+frame+16;
  const tc=L.cfg.cols,depth=Math.max(1,...L.tray.map(c=>c.length));
  const areaTop=slotY+ss+22,area=Math.max(60,Hh-areaTop-6);
  const tw=Math.min(74,(W-32)/tc),th=Math.min(tw*1.06,(area-22)/depth);
  // The box fits its spools (plus room for one more row) and sits centred in the space left.
  const trayH=Math.min(area,th*(depth+.6)+24);
  const trayTop=areaTop+Math.max(0,(area-trayH)*.35);
  lay={W,H:Hh,cs,px,py,pw,ph,frame,slotY,ss,trayTop,trayH,tw,th,tx:(W-tw*tc)/2};
  spoolCache={};buildStatic();buildSprites();
  return true;
}
function slotPos(i){const n=slotCap,gap=6,w=n*lay.ss+(n-1)*gap,x0=(lay.W-w)/2;return {x:x0+i*(lay.ss+gap)+lay.ss/2,y:lay.slotY+lay.ss/2}}
function trayPos(c,j){return {x:lay.tx+c*lay.tw+lay.tw/2,y:lay.trayTop+12+j*lay.th+lay.th/2}}
function stitchPos(r,c){return {x:lay.px+c*lay.cs+lay.cs/2,y:lay.py+r*lay.cs+lay.cs/2}}

// ---------- cached layers ----------
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*dpr));c.height=Math.max(1,Math.round(h*dpr));const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);return [c,x]}
function buildStatic(){
  const {W,H:Hh,px,py,pw,ph,frame,cs}=lay;
  const [c,x]=makeCanvas(W,Hh);
  // ambient glow behind the board
  const sp=x.createRadialGradient(W/2,py+ph*.45,10,W/2,py+ph*.45,Math.max(W,ph)*.85);
  sp.addColorStop(0,'rgba(160,120,255,.32)');sp.addColorStop(1,'rgba(160,120,255,0)');
  x.fillStyle=sp;x.fillRect(0,0,W,Hh);
  // board frame: glossy purple, drop shadow, top light, bottom edge
  const fx0=px-frame,fy0=py-frame,fw=pw+2*frame,fh=ph+2*frame,fr=frame+10;
  x.save();x.shadowColor='rgba(8,4,30,.55)';x.shadowBlur=22;x.shadowOffsetY=10;
  x.fillStyle='#3b2380';rr(x,fx0,fy0+4,fw,fh,fr);x.fill();x.restore();
  const g=x.createLinearGradient(0,fy0,0,fy0+fh);
  g.addColorStop(0,'#a983ff');g.addColorStop(.45,'#8054D9');g.addColorStop(1,'#5b37a8');
  x.fillStyle=g;rr(x,fx0,fy0,fw,fh,fr);x.fill();
  const hl=x.createLinearGradient(0,fy0,0,fy0+frame*1.6);hl.addColorStop(0,'rgba(255,255,255,.55)');hl.addColorStop(1,'rgba(255,255,255,0)');
  x.save();rr(x,fx0,fy0,fw,fh,fr);x.clip();x.fillStyle=hl;x.fillRect(fx0,fy0,fw,frame*1.6);x.restore();
  x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=1.5;rr(x,fx0+1,fy0+1,fw-2,fh-2,fr-1);x.stroke();
  // inner lip
  x.fillStyle='#4a2c96';rr(x,px-4,py-4,pw+8,ph+8,8);x.fill();
  // gold clasp
  const cg=x.createLinearGradient(0,fy0-10,0,fy0+4);cg.addColorStop(0,'#fff0b3');cg.addColorStop(.5,'#FFD34E');cg.addColorStop(1,'#c9971e');
  x.fillStyle=cg;rr(x,W/2-18,fy0-9,36,14,7);x.fill();
  x.fillStyle='rgba(120,80,0,.35)';rr(x,W/2-6,fy0-5,12,6,3);x.fill();
  // fabric: cream aida with weave, holes and inner shadow
  x.fillStyle='#f8f2e7';x.fillRect(px,py,pw,ph);
  x.fillStyle='rgba(120,100,160,.06)';
  for(let i=0;i<=L.cols*2;i++)x.fillRect(px+i*cs/2,py,1,ph);
  for(let i=0;i<=L.rows*2;i++)x.fillRect(px,py+i*cs/2,pw,1);
  x.fillStyle='rgba(90,70,130,.25)';
  for(let r=0;r<=L.rows;r++)for(let k=0;k<=L.cols;k++)x.fillRect(px+k*cs-1,py+r*cs-1,2,2);
  const ins=x.createLinearGradient(0,py,0,py+12);ins.addColorStop(0,'rgba(40,20,90,.3)');ins.addColorStop(1,'rgba(40,20,90,0)');
  x.fillStyle=ins;x.fillRect(px,py,pw,12);
  // pockets: deep rounded wells
  for(let i=0;i<slotCap;i++){const p=slotPos(i),s=lay.ss;
    x.fillStyle='rgba(10,6,40,.55)';rr(x,p.x-s/2,p.y-s/2,s,s,15);x.fill();
    const wg=x.createLinearGradient(0,p.y-s/2,0,p.y+s/2);wg.addColorStop(0,'rgba(0,0,0,.35)');wg.addColorStop(.35,'rgba(0,0,0,0)');wg.addColorStop(1,'rgba(255,255,255,.08)');
    x.fillStyle=wg;rr(x,p.x-s/2,p.y-s/2,s,s,15);x.fill();
    x.strokeStyle='rgba(190,170,255,.35)';x.lineWidth=1.5;rr(x,p.x-s/2+.75,p.y-s/2+.75,s-1.5,s-1.5,14);x.stroke();
  }
  // spool box: frosted glass panel
  const {tx,trayTop,tw,trayH}=lay,bw=tw*L.cfg.cols+20;
  x.save();x.shadowColor='rgba(8,4,30,.45)';x.shadowBlur=18;x.shadowOffsetY=8;
  x.fillStyle='rgba(44,34,104,.9)';rr(x,tx-10,trayTop,bw,trayH,22);x.fill();x.restore();
  const bg=x.createLinearGradient(0,trayTop,0,trayTop+trayH);bg.addColorStop(0,'rgba(255,255,255,.1)');bg.addColorStop(1,'rgba(255,255,255,.02)');
  x.fillStyle=bg;rr(x,tx-10,trayTop,bw,trayH,22);x.fill();
  x.strokeStyle='rgba(255,255,255,.16)';x.lineWidth=1.5;rr(x,tx-9.25,trayTop+.75,bw-1.5,trayH-1.5,21);x.stroke();
  const bi=x.createLinearGradient(0,trayTop,0,trayTop+18);bi.addColorStop(0,'rgba(255,255,255,.14)');bi.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=bi;rr(x,tx-10,trayTop,bw,18,22);x.fill();
  staticLayer=c;
}
function buildSprites(){
  sprites={};const cs=lay.cs;
  for(const k in PAL){
    const [c,x]=makeCanvas(cs,cs+2),col=PAL[k],m=cs*.19,lw=Math.max(2.2,cs*.32);
    x.lineCap='round';
    // contact shadow
    x.lineWidth=lw;x.strokeStyle='rgba(30,15,60,.28)';
    x.beginPath();x.moveTo(m,m+2);x.lineTo(cs-m,cs-m+2);x.moveTo(cs-m,m+2);x.lineTo(m,cs-m+2);x.stroke();
    // lower strand (darker) then upper strand (lit from top-left)
    x.strokeStyle=shade(col,-.22);x.beginPath();x.moveTo(m,m);x.lineTo(cs-m,cs-m);x.stroke();
    const gu=x.createLinearGradient(m,m,cs-m,cs-m);gu.addColorStop(0,shade(col,.28));gu.addColorStop(.55,col);gu.addColorStop(1,shade(col,-.18));
    x.strokeStyle=gu;x.beginPath();x.moveTo(cs-m,m);x.lineTo(m,cs-m);x.stroke();
    // fibre twist and specular
    x.strokeStyle='rgba(255,255,255,.42)';x.lineWidth=Math.max(1,lw*.24);
    x.beginPath();x.moveTo(cs-m-lw*.1,m+lw*.05);x.lineTo(cs*.56,cs*.44);x.stroke();
    x.fillStyle='rgba(255,255,255,.55)';x.beginPath();x.arc(cs*.47,cs*.45,Math.max(.8,lw*.13),0,7);x.fill();
    sprites[k]=c;
  }
}

// ---------- drawing ----------
// Spools are pre-rendered once per colour and size (gradients are costly on phones).
let spoolCache={};
function spoolSprite(color,hidden,s){
  const key=color+(hidden?'?':'')+'@'+Math.round(s);
  if(spoolCache[key])return spoolCache[key];
  const W=s*.92,Hc=s*1.08,[c,x]=makeCanvas(W,Hc);
  const saved=ctx;ctx=x;ctx.save();ctx.translate(W/2,s*.46);
  const w=s*.56,h=s*.6,fw=s*.82,fh=s*.22;
  // ambient occlusion
  ctx.fillStyle='rgba(10,5,35,.35)';ctx.beginPath();ctx.ellipse(0,h/2+fh*.65,fw*.56,fh*.45,0,0,7);ctx.fill();
  const col=hidden?'#7d80a8':PAL[color];
  // bottom disc
  const bd=ctx.createLinearGradient(0,h/2-fh/2,0,h/2+fh/2);bd.addColorStop(0,'#e9e4ff');bd.addColorStop(1,'#9d95c9');
  ctx.fillStyle=bd;ctx.beginPath();ctx.ellipse(0,h/2+fh*.12,fw/2,fh/2,0,0,7);ctx.fill();
  // thread cylinder
  const g=ctx.createLinearGradient(-w/2,0,w/2,0);
  g.addColorStop(0,shade(col,-.35));g.addColorStop(.22,shade(col,.08));g.addColorStop(.36,shade(col,.42));g.addColorStop(.5,col);g.addColorStop(1,shade(col,-.4));
  ctx.fillStyle=g;ctx.fillRect(-w/2,-h/2,w,h);
  ctx.strokeStyle='rgba(0,0,0,.16)';ctx.lineWidth=1;
  for(let i=1;i<7;i++){const yy=-h/2+i*h/7;ctx.beginPath();ctx.moveTo(-w/2,yy-1.6);ctx.lineTo(w/2,yy+1.6);ctx.stroke()}
  // top disc with rim light
  const td=ctx.createLinearGradient(0,-h/2-fh/2,0,-h/2+fh/2);td.addColorStop(0,'#ffffff');td.addColorStop(1,'#c7c0ee');
  ctx.fillStyle='#8f86c2';ctx.beginPath();ctx.ellipse(0,-h/2+fh*.14,fw/2,fh/2,0,0,7);ctx.fill();
  ctx.fillStyle=td;ctx.beginPath();ctx.ellipse(0,-h/2,fw/2,fh/2,0,0,7);ctx.fill();
  ctx.fillStyle='#5b37a8';ctx.beginPath();ctx.ellipse(0,-h/2,fw*.12,fh*.22,0,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.8)';ctx.beginPath();ctx.ellipse(-fw*.2,-h/2-fh*.18,fw*.12,fh*.12,0,0,7);ctx.fill();
  if(hidden){ctx.fillStyle='#fff';ctx.font=`700 ${Math.round(s*.36)}px Fredoka, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('?',0,2)}
  ctx.restore();ctx=saved;
  return (spoolCache[key]={c,W,Hc,oy:s*.46});
}
function drawSpool(x,y,s,color,count,o){
  o=o||{};
  const sp=spoolSprite(color,!!o.hidden,s),h=s*.6,fh=s*.22,fw=s*.82;
  ctx.save();ctx.translate(x,y);
  if(o.scale!=null&&o.scale!==1)ctx.scale(o.scale,o.scale*(o.squash||1));
  ctx.globalAlpha=o.alpha==null?1:o.alpha;
  ctx.drawImage(sp.c,-sp.W/2,-sp.oy,sp.W,sp.Hc);
  if(o.badge){
    ctx.font=`700 ${Math.round(s*.29)}px Fredoka, sans-serif`;
    const tw=Math.max(s*.42,ctx.measureText(String(count)).width+12),by=h/2+fh*.2,bh=s*.33;
    ctx.fillStyle='#17143A';rr(ctx,-tw/2,by,tw,bh,bh/2);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=1.3;rr(ctx,-tw/2,by,tw,bh,bh/2);ctx.stroke();
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(count,0,by+bh/2+1);
  }
  if(o.glow){ctx.strokeStyle='rgba(55,201,232,.95)';ctx.lineWidth=2.5;ctx.setLineDash([4,3]);ctx.beginPath();ctx.ellipse(0,0,fw*.62,h*.85,0,0,7);ctx.stroke();ctx.setLineDash([])}
  ctx.restore();
}
function draw(){
  const {W,H:Hh}=lay;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,Hh);
  const k=ease(Math.min(1,intro));
  ctx.save();ctx.globalAlpha=k;ctx.translate(0,(1-k)*-24);
  ctx.drawImage(staticLayer,0,0,W,Hh);
  const {px,py,cs}=lay;
  for(let r=0;r<L.rows;r++){const row=L.grid[r];for(let c=0;c<L.cols;c++){const s=row[c];if(s)ctx.drawImage(sprites[s],px+c*cs,py+r*cs,cs,cs+2)}}
  // gentle marker under the pullable bottom edge
  ctx.fillStyle='rgba(55,201,232,.65)';
  for(let c=0;c<L.cols;c++){const r=L.bottom[c];if(r>=0){const p=stitchPos(r,c);ctx.fillRect(p.x-cs*.18,p.y+cs*.5-1,cs*.36,2)}}
  ctx.restore();
  // pockets
  for(let i=0;i<slotCap;i++){const sp=slots[i];if(!sp)continue;
    const p=slotPos(i);let x=p.x,y=p.y,sc=1,sq=1;
    if(sp.fly<1){const t=ease(sp.fly);x=sp.fx+(p.x-sp.fx)*t;y=sp.fy+(p.y-sp.fy)*t-Math.sin(t*Math.PI)*46}
    else if(sp.land<1){sq=1-Math.sin(sp.land*Math.PI)*.12}
    if(sp.done!=null)sc=1-ease(Math.min(1,sp.done));
    const wob=sp.pulse?Math.sin(sp.pulse*22)*.05:0;
    drawSpool(x,y-6,lay.ss*.96,sp.color,sp.count,{badge:sp.done==null,scale:(sc+wob)*(sp.done!=null?1+.3*Math.min(1,sp.done):1),squash:sq,alpha:sc});
  }
  // box
  const {tx,trayTop,tw,th,trayH}=lay;
  ctx.save();rr(ctx,tx-4,trayTop+6,tw*L.cfg.cols+8,trayH-12,15);ctx.clip();
  L.tray.forEach((col,c)=>{
    for(let j=col.length-1;j>=0;j--){const sp=col[j],p=trayPos(c,j),top=j===0;
      const pop=Math.min(1,Math.max(0,intro*2-.15*c-.1*j));
      if(pop<=0)continue;
      drawSpool(p.x,p.y,Math.min(tw,th)*.95,sp.color,sp.count,{hidden:sp.hidden&&!top,alpha:(top||needle)?1:.5,scale:(top?1:.9)*easeOutBack(pop),glow:needle&&!top});
    }
  });
  ctx.restore();
  // threads
  for(const t of threads){
    const a=t.t,p=slotPos(t.slot),q={x:p.x,y:p.y-6},s=t.from;
    const mx=(s.x+q.x)/2+t.bend,my=Math.min(s.y,q.y)+Math.abs(q.y-s.y)*.5;
    ctx.strokeStyle=PAL[t.color];ctx.lineWidth=2.4;ctx.globalAlpha=a<.7?1:1-(a-.7)/.3;
    ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.quadraticCurveTo(mx,my,q.x,q.y);ctx.stroke();
    const u=Math.min(1,a*1.4);
    if(u<1){const bx=(1-u)*(1-u)*s.x+2*(1-u)*u*mx+u*u*q.x,by=(1-u)*(1-u)*s.y+2*(1-u)*u*my+u*u*q.y;
      ctx.fillStyle=PAL[t.color];ctx.beginPath();ctx.arc(bx,by,lay.cs*.24,0,7);ctx.fill()}
    ctx.globalAlpha=1;
  }
  // particles
  for(const f of parts){ctx.globalAlpha=Math.max(0,1-f.t);ctx.fillStyle=f.c;
    if(f.star){drawStar(f.x,f.y,f.r*(1-f.t*.5))}else{ctx.beginPath();ctx.arc(f.x,f.y,f.r*(1-f.t*.6),0,7);ctx.fill()}}
  ctx.globalAlpha=1;
  if(flash>0){ctx.fillStyle=`rgba(255,240,210,${flash*.45})`;ctx.fillRect(0,0,W,Hh)}
}
function drawStar(x,y,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad)}ctx.closePath();ctx.fill()}
function sparkleTray(color){if(!lay)return;for(let i=0;i<18;i++)burst(lay.tx+Math.random()*lay.tw*L.cfg.cols,lay.trayTop+20+Math.random()*Math.min(lay.trayH-30,lay.th*3),color,1,1.6,true)}
function slotFx(){const p=slotPos(slotCap-1);for(let i=0;i<16;i++){const a=i/16*Math.PI*2;if(parts.length<MAX_PARTS)parts.push({x:p.x+Math.cos(a)*lay.ss*.5,y:p.y+Math.sin(a)*lay.ss*.5,vx:Math.cos(a)*1.5,vy:Math.sin(a)*1.5,r:3.5,c:'#37C9E8',t:0,life:600,star:i%2===0})}}
function burst(x,y,color,n,speed,star){
  for(let i=0;i<n&&parts.length<MAX_PARTS;i++){const a=Math.random()*Math.PI*2,v=(.4+Math.random())*speed;
    parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-speed*.6,r:star?5+Math.random()*3:2+Math.random()*2.5,c:color,t:0,life:500+Math.random()*400,star})}
}

// ---------- rules ----------
function exposedFor(color){const out=[];for(let c=0;c<L.cols;c++){const r=L.bottom[c];if(r>=0&&L.grid[r][c]===color)out.push(c)}return out}
function step(dt){
  intro=Math.min(1,intro+dt/520);
  if(flash>0)flash=Math.max(0,flash-dt/400);
  for(const f of parts){f.t+=dt/f.life;f.x+=f.vx*dt/16;f.y+=f.vy*dt/16;f.vy+=.18*dt/16}
  parts=parts.filter(f=>f.t<1);
  threads.forEach(t=>t.t+=dt/380);threads=threads.filter(t=>t.t<1);
  if(state!=='play'&&state!=='ending')return;
  for(let i=0;i<slotCap;i++){const sp=slots[i];if(!sp)continue;
    if(sp.fly<1){sp.fly=Math.min(1,sp.fly+dt/260);if(sp.fly>=1){sp.land=0;H.haptic(8)}continue}
    if(sp.land<1)sp.land=Math.min(1,sp.land+dt/180);
    if(sp.pulse)sp.pulse=Math.max(0,sp.pulse-dt/1000);
    if(sp.done!=null){sp.done+=dt/320;if(sp.done>=1){slots[i]=null;}continue}
    sp.cool-=dt;
    if(sp.count>0&&sp.cool<=0){
      const cands=exposedFor(sp.color);
      if(cands.length){const p=slotPos(i);
        cands.sort((a,b)=>Math.abs(stitchPos(0,a).x-p.x)-Math.abs(stitchPos(0,b).x-p.x));
        const c=cands[0],r=L.bottom[c],from=stitchPos(r,c);
        L.grid[r][c]=null;L.bottom[c]--;L.left--;sp.count--;sp.cool=75;sp.pulse=.15;
        threads.push({from,slot:i,color:sp.color,t:0,bend:(Math.random()-.5)*30});
        burst(from.x,from.y,PAL[sp.color],2,1.2);
        H.audio.sfx('pull');emit();
      }
    }
    if(sp.count===0&&sp.done==null&&!threads.some(t=>t.slot===i)){
      sp.done=0;const p=slotPos(i);burst(p.x,p.y-8,'#FFD34E',12,2.6,true);
      H.audio.sfx('done');H.haptic(15);H.save.addCoins(1);emit();
    }
  }
  if(state!=='play')return;
  if(L.left===0&&!threads.length&&slots.every(s=>!s||s.done==null||s.done>=1)){
    state='ending';flash=1;
    for(let k=0;k<6;k++)burst(lay.px+Math.random()*lay.pw,lay.py+Math.random()*lay.ph,k%2?'#FFD34E':'#37C9E8',6,3,true);
    endTimer=setTimeout(()=>{if(state!=='ending')return;state='over';
      const stars=Math.max(1,3-boostsUsed);cb.onWin&&cb.onWin({n:L.n,stars,name:L.cfg.design.name})},750);
    return;
  }
  const active=slots.slice(0,slotCap);
  if(active.every(s=>s&&s.fly>=1&&s.done==null)&&!threads.length&&active.every(s=>!exposedFor(s.color).length)){
    state='ending';
    endTimer=setTimeout(()=>{if(state!=='ending')return;state='over';cb.onLose&&cb.onLose({n:L.n})},500);
  }
}

// ---------- input ----------
function onPointer(e){
  if(state!=='play'||!lay)return;
  const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  for(let c=0;c<L.tray.length;c++)for(let j=0;j<L.tray[c].length;j++){
    const p=trayPos(c,j);
    if(Math.abs(x-p.x)<lay.tw/2&&Math.abs(y-p.y)<lay.th/2){
      if(j===0||needle)pick(c,j);
      else{cb.toast&&cb.toast('Ese carrete está tapado. Usa la aguja para sacarlo.');H.audio.sfx('locked')}
      return;
    }
  }
}
function pick(c,j){
  const col=L.tray[c],sp=col[j];if(!sp)return;
  const free=slots.findIndex((s,i)=>i<slotCap&&!s);
  if(free<0){cb.toast&&cb.toast('No quedan huecos libres');H.audio.sfx('error');H.haptic(30);return}
  if(j>0){if(!useBoost('needle'))return;needle=false}
  col.splice(j,1);if(col[0])col[0].hidden=false;
  const p=trayPos(c,j);
  slots[free]={color:sp.color,count:sp.count,fly:0,land:1,fx:p.x,fy:p.y,pulse:0,done:null,cool:0};
  H.audio.sfx('pick');H.haptic(10);emit();
}
function useBoost(k){
  const s=H.save.get();
  if(s.boost[k]>0){s.boost[k]--;H.save.write()}
  else if(!H.save.spend(BOOST_PRICE)){cb.toast&&cb.toast(`Necesitas ${BOOST_PRICE} monedas o comprar más en la tienda`);H.audio.sfx('error');return false}
  boostsUsed++;H.audio.sfx('boost');emit();return true;
}
function boost(k){
  if(state!=='play')return false;
  if(k==='slot'){
    if(slotCap>=MAX_SLOTS){cb.toast&&cb.toast('Ya tienes el máximo de huecos');return false}
    if(!useBoost('slot'))return false;slotCap++;sizeKey='';pendingFx='slot';return true;
  }
  if(k==='needle'){needle=!needle;if(needle){cb.toast&&cb.toast('Toca cualquier carrete de la caja');H.audio.sfx('tool');sparkleTray('#37C9E8')}emit();return true}
  if(k==='shuffle'){
    if(!useBoost('shuffle'))return false;
    const all=[].concat.apply([],L.tray);
    for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
    const ex=new Set();for(let c=0;c<L.cols;c++){const r=L.bottom[c];if(r>=0)ex.add(L.grid[r][c])}
    all.sort((a,b)=>(ex.has(b.color)?1:0)-(ex.has(a.color)?1:0));
    L.tray.forEach(c=>c.length=0);all.forEach((s,i)=>{s.hidden=false;L.tray[i%L.cfg.cols].push(s)});
    intro=.45;sparkleTray('#FFD34E');return true;
  }
  return false;
}
// Used by the defeat screen: one more pocket, keep playing.
function continueWithSlot(){
  if(state!=='over'||slotCap>=MAX_SLOTS)return false;
  state='play';
  if(!useBoost('slot')){state='over';return false}
  slotCap++;sizeKey='';pendingFx='slot';return true;
}

// ---------- frame ----------
function frame(dt){
  if(!L||state==='idle')return;
  if(!ensureLayout())return;
  if(pendingFx==='slot'){pendingFx=null;slotFx()}
  if(state!=='paused')step(dt);
  draw();
}

H.game={init,start,stop,pause,resume,frame,boost,continueWithSlot,
  state:()=>state,level:()=>L,
  progress:()=>L?1-L.left/L.total:0,
  canAddSlot:()=>slotCap<MAX_SLOTS,
  needle:()=>needle,
  spoolsLeft:()=>L?L.tray.reduce((a,c)=>a+c.length,0)+slots.slice(0,slotCap).filter(x=>x&&x.done==null).length:0,
  spoolsTotal:()=>L?L.spoolTotal:0,
  BOOST_PRICE,
  _debug:()=>({L,slots,slotCap,lay,state,intro}),
};
})(window.Hilo);
