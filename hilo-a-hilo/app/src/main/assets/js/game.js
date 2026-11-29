/* Hilo a Hilo — the puzzle itself (rules unchanged from v1.0).
   Draws to one canvas. Static parts (hoop, fabric, pockets, box) and stitch
   sprites are cached, so each frame is mostly drawImage calls. */
(function(H){
const PAL=H.PAL;
const MAX_SLOTS=7,BOOST_PRICE=30,MAX_PARTS=160;

let cv,ctx,cb={};
let L=null,slots=[],slotCap=5,threads=[],parts=[],needle=false,state='idle';
let lay=null,dpr=1,sizeKey='',staticLayer=null,sprites={},boostsUsed=0,endTimer=null,intro=1,flash=0;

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
  L=lvl;slotCap=L.cfg.slots;slots=Array(MAX_SLOTS).fill(null);threads=[];parts=[];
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
  dpr=Math.min(2.5,window.devicePixelRatio||1);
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
  buildStatic();buildSprites();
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
  // soft spotlight behind the hoop
  const sp=x.createRadialGradient(W/2,py+ph*.45,20,W/2,py+ph*.45,Math.max(W,ph)*.9);
  sp.addColorStop(0,'rgba(255,240,200,.16)');sp.addColorStop(1,'rgba(255,240,200,0)');
  x.fillStyle=sp;x.fillRect(0,0,W,Hh);
  // hoop: drop shadow, wood, grain, bevel
  x.save();x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=18;x.shadowOffsetY=8;
  x.fillStyle='#8d5a2f';rr(x,px-frame,py-frame,pw+2*frame,ph+2*frame,frame+8);x.fill();x.restore();
  const wood=x.createLinearGradient(0,py-frame,0,py+ph+frame);
  wood.addColorStop(0,'#e7ae74');wood.addColorStop(.5,'#c98a52');wood.addColorStop(1,'#a8693a');
  x.fillStyle=wood;rr(x,px-frame,py-frame,pw+2*frame,ph+2*frame-3,frame+8);x.fill();
  x.save();rr(x,px-frame,py-frame,pw+2*frame,ph+2*frame-3,frame+8);x.clip();
  x.strokeStyle='rgba(110,60,20,.18)';x.lineWidth=1;
  for(let i=0;i<14;i++){const yy=py-frame+((i*37)%(ph+2*frame));x.beginPath();x.moveTo(px-frame,yy);x.bezierCurveTo(px+pw*.3,yy-4,px+pw*.7,yy+5,px+pw+frame,yy-1);x.stroke()}
  x.strokeStyle='rgba(255,230,190,.55)';x.lineWidth=2;rr(x,px-frame+1.5,py-frame+1.5,pw+2*frame-3,ph+2*frame-6,frame+7);x.stroke();
  x.restore();
  // brass screw
  const sg=x.createLinearGradient(0,py-frame-9,0,py-frame+2);sg.addColorStop(0,'#f1dfa6');sg.addColorStop(1,'#a88a3f');
  x.fillStyle=sg;rr(x,W/2-14,py-frame-9,28,11,4);x.fill();
  x.fillStyle='rgba(0,0,0,.25)';x.fillRect(W/2-1,py-frame-8,2,9);
  // fabric (aida cloth): base, weave, holes, inner shadow
  x.fillStyle='#efe4cc';x.fillRect(px,py,pw,ph);
  x.fillStyle='rgba(150,120,80,.07)';
  for(let i=0;i<=L.cols*2;i++)x.fillRect(px+i*cs/2,py,1,ph);
  for(let i=0;i<=L.rows*2;i++)x.fillRect(px,py+i*cs/2,pw,1);
  x.fillStyle='rgba(110,85,50,.28)';
  for(let r=0;r<=L.rows;r++)for(let k=0;k<=L.cols;k++)x.fillRect(px+k*cs-1,py+r*cs-1,2,2);
  const ins=x.createLinearGradient(0,py,0,py+10);ins.addColorStop(0,'rgba(60,35,10,.28)');ins.addColorStop(1,'rgba(60,35,10,0)');
  x.fillStyle=ins;x.fillRect(px,py,pw,10);
  // slot pockets
  for(let i=0;i<slotCap;i++){const p=slotPos(i),s=lay.ss;
    x.fillStyle='rgba(6,30,28,.55)';rr(x,p.x-s/2,p.y-s/2,s,s,13);x.fill();
    x.fillStyle='rgba(255,255,255,.05)';rr(x,p.x-s/2,p.y-s/2+s*.55,s,s*.45,13);x.fill();
    x.setLineDash([5,4]);x.strokeStyle='rgba(255,248,234,.42)';x.lineWidth=1.8;rr(x,p.x-s/2+3.5,p.y-s/2+3.5,s-7,s-7,10);x.stroke();x.setLineDash([]);
  }
  // spool box
  const {tx,trayTop,tw,trayH}=lay,bw=tw*L.cfg.cols+20;
  x.save();x.shadowColor='rgba(0,0,0,.3)';x.shadowBlur=14;x.shadowOffsetY=6;
  x.fillStyle='#7b4f2a';rr(x,tx-10,trayTop,bw,trayH,20);x.fill();x.restore();
  const bx=x.createLinearGradient(0,trayTop,0,trayTop+trayH);bx.addColorStop(0,'#1a4a46');bx.addColorStop(1,'#123633');
  x.fillStyle=bx;rr(x,tx-4,trayTop+6,bw-12,trayH-12,15);x.fill();
  const bi=x.createLinearGradient(0,trayTop+6,0,trayTop+24);bi.addColorStop(0,'rgba(0,0,0,.35)');bi.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=bi;rr(x,tx-4,trayTop+6,bw-12,20,15);x.fill();
  staticLayer=c;
}
function buildSprites(){
  sprites={};const cs=lay.cs;
  for(const k in PAL){
    const [c,x]=makeCanvas(cs,cs+2),col=PAL[k],m=cs*.2,lw=Math.max(2,cs*.3);
    x.lineCap='round';x.lineWidth=lw;
    x.strokeStyle=shade(col,-.38);x.beginPath();x.moveTo(m,m+1.4);x.lineTo(cs-m,cs-m+1.4);x.moveTo(cs-m,m+1.4);x.lineTo(m,cs-m+1.4);x.stroke();
    x.strokeStyle=shade(col,-.06);x.beginPath();x.moveTo(m,m);x.lineTo(cs-m,cs-m);x.stroke();
    x.strokeStyle=col;x.beginPath();x.moveTo(cs-m,m);x.lineTo(m,cs-m);x.stroke();
    x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=Math.max(1,lw*.28);x.beginPath();x.moveTo(cs-m-lw*.15,m+lw*.1);x.lineTo(m+cs*.2,cs-m-cs*.2);x.stroke();
    sprites[k]=c;
  }
}

// ---------- drawing ----------
function drawSpool(x,y,s,color,count,o){
  o=o||{};
  const w=s*.56,h=s*.62,fw=s*.8,fh=s*.21;
  ctx.save();ctx.translate(x,y);
  if(o.scale!=null&&o.scale!==1)ctx.scale(o.scale,o.scale*(o.squash||1));
  ctx.globalAlpha=o.alpha==null?1:o.alpha;
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(0,h/2+fh*.6,fw*.55,fh*.42,0,0,7);ctx.fill();
  const col=o.hidden?'#8f9a99':PAL[color];
  ctx.fillStyle='#9a6234';ctx.beginPath();ctx.ellipse(0,h/2,fw/2,fh/2,0,0,7);ctx.fill();
  const g=ctx.createLinearGradient(-w/2,0,w/2,0);
  g.addColorStop(0,shade(col,-.28));g.addColorStop(.3,shade(col,.25));g.addColorStop(.55,col);g.addColorStop(1,shade(col,-.32));
  ctx.fillStyle=g;ctx.fillRect(-w/2,-h/2,w,h);
  ctx.strokeStyle=shade(col,-.35);ctx.lineWidth=1;ctx.globalAlpha*=.45;
  for(let i=1;i<6;i++){const yy=-h/2+i*h/6;ctx.beginPath();ctx.moveTo(-w/2,yy-2);ctx.lineTo(w/2,yy+2);ctx.stroke()}
  ctx.globalAlpha=o.alpha==null?1:o.alpha;
  const tg=ctx.createLinearGradient(0,-h/2-fh/2,0,-h/2+fh/2);tg.addColorStop(0,'#f0c08c');tg.addColorStop(1,'#c88a52');
  ctx.fillStyle=tg;ctx.beginPath();ctx.ellipse(0,-h/2,fw/2,fh/2,0,0,7);ctx.fill();
  ctx.fillStyle='#7a4a22';ctx.beginPath();ctx.ellipse(0,-h/2,fw*.13,fh*.22,0,0,7);ctx.fill();
  if(o.hidden){ctx.fillStyle='#fff';ctx.font=`700 ${Math.round(s*.36)}px Fredoka, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('?',0,2)}
  if(o.badge){
    ctx.font=`700 ${Math.round(s*.3)}px Fredoka, sans-serif`;
    const tw=ctx.measureText(String(count)).width+12,by=h/2+fh*.15;
    ctx.fillStyle='#0f2a28';rr(ctx,-tw/2,by,tw,s*.34,s*.17);ctx.fill();
    ctx.fillStyle='#fff8ea';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(count,0,by+s*.17+1);
  }
  if(o.glow){ctx.strokeStyle='rgba(245,192,74,.9)';ctx.lineWidth=2.5;ctx.setLineDash([4,3]);ctx.beginPath();ctx.ellipse(0,0,fw*.62,h*.82,0,0,7);ctx.stroke();ctx.setLineDash([])}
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
  ctx.fillStyle='rgba(255,248,234,.5)';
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
  if(flash>0){ctx.fillStyle=`rgba(255,248,234,${flash*.5})`;ctx.fillRect(0,0,W,Hh)}
}
function drawStar(x,y,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad)}ctx.closePath();ctx.fill()}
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
      sp.done=0;const p=slotPos(i);burst(p.x,p.y-8,'#f5c04a',12,2.6,true);
      H.audio.sfx('done');H.haptic(15);H.save.addCoins(1);emit();
    }
  }
  if(state!=='play')return;
  if(L.left===0&&!threads.length&&slots.every(s=>!s||s.done==null||s.done>=1)){
    state='ending';flash=1;
    for(let k=0;k<6;k++)burst(lay.px+Math.random()*lay.pw,lay.py+Math.random()*lay.ph,'#f5c04a',6,3,true);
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
    if(!useBoost('slot'))return false;slotCap++;sizeKey='';return true;
  }
  if(k==='needle'){needle=!needle;if(needle)cb.toast&&cb.toast('Toca cualquier carrete de la caja');emit();return true}
  if(k==='shuffle'){
    if(!useBoost('shuffle'))return false;
    const all=L.tray.flat();
    for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
    const ex=new Set();for(let c=0;c<L.cols;c++){const r=L.bottom[c];if(r>=0)ex.add(L.grid[r][c])}
    all.sort((a,b)=>(ex.has(b.color)?1:0)-(ex.has(a.color)?1:0));
    L.tray.forEach(c=>c.length=0);all.forEach((s,i)=>{s.hidden=false;L.tray[i%L.cfg.cols].push(s)});
    intro=.45;return true;
  }
  return false;
}
// Used by the defeat screen: one more pocket, keep playing.
function continueWithSlot(){
  if(state!=='over'||slotCap>=MAX_SLOTS)return false;
  state='play';
  if(!useBoost('slot')){state='over';return false}
  slotCap++;sizeKey='';return true;
}

// ---------- frame ----------
function frame(dt){
  if(!L||state==='idle')return;
  if(!ensureLayout())return;
  if(state!=='paused')step(dt);
  draw();
}

H.game={init,start,stop,pause,resume,frame,boost,continueWithSlot,
  state:()=>state,level:()=>L,
  progress:()=>L?1-L.left/L.total:0,
  canAddSlot:()=>slotCap<MAX_SLOTS,
  needle:()=>needle,
  BOOST_PRICE,
  _debug:()=>({L,slots,slotCap,lay,state,intro}),
};
})(window.Hilo);
