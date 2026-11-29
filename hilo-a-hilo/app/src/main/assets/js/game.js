/* Hilo a Hilo — the board on screen.
   All rules live in rules.js; this file only animates them:
   every 75 ms rules.tick() runs and each pulled stitch becomes a flying thread.
   Static parts and every yarn ball / stitch are pre-rendered once per size,
   so a frame is mostly drawImage calls (60 fps on slow phones). */
(function(H){
var R=H.rules,PAL=H.PAL,TICK=75;

var cv,ctx,cb={};
var def=null,rs=null,state='idle',acc=0,needle=false,boostsUsed=0,endTimer=null;
var lay=null,dpr=1,sizeKey='',staticLayer=null,stitchSpr={},ballCache={},frameStyle=null;
var vis={},threads=[],parts=[],ghosts=[],intro=1,flash=0,hint=null,shakeT=0,dirty=true,lastKey='';
var MAX_PARTS=160;

var ease=function(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2};
var backOut=function(t){var c=1.6;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
function shade(hex,a){var n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255,f=a<0?0:255,t=Math.abs(a);
  r=Math.round(r+(f-r)*t);g=Math.round(g+(f-g)*t);b=Math.round(b+(f-b)*t);return 'rgb('+r+','+g+','+b+')'}
function rr(c,x,y,w,h,r){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else{c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}}
function srand(seed){var s=seed>>>0||1;return function(){s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}

// ---------- lifecycle ----------
function init(canvas,callbacks){cv=canvas;ctx=cv.getContext('2d');cb=callbacks||{};cv.addEventListener('pointerdown',onPointer)}
function start(n){
  stop();
  def=H.LEVELS[n-1];
  if(!def)throw new Error('El nivel '+n+' no existe');
  rs=R.create(def);
  if(!rs.total)throw new Error('El nivel '+n+' no tiene puntadas');
  vis={};threads=[];parts=[];ghosts=[];needle=false;boostsUsed=0;intro=0;dirty=true;flash=0;hint=null;acc=0;state='play';sizeKey='';
  frameStyle=H.economy?H.economy.frameStyle():null;
  emit();return def;
}
function stop(){clearTimeout(endTimer);endTimer=null;state='idle';needle=false;hint=null}
function pause(){if(state==='play'){state='paused';return true}return false}
function resume(){if(state==='paused')state='play'}
function emit(){dirty=true;if(cb.onChange)cb.onChange()}

// ---------- layout ----------
function ensureLayout(){
  var W=cv.clientWidth,Hh=cv.clientHeight;
  if(W<40||Hh<80||!rs)return false;
  dpr=Math.min(2,window.devicePixelRatio||1);
  var key=W+'x'+Hh+'@'+dpr+'/'+rs.slotCap+'/'+def.n;
  if(key===sizeKey)return true;
  computeLayout(W,Hh,key);
  ballCache={};buildStatic();buildStitches();
  return true;
}
// Layout: a big knitted board almost as wide as the screen, one row of pockets
// with a "+" pocket at the end, and the box as a grid of tiles on a dark panel.
var TRAY_ROWS=5,TRAY_PAD=10;
function computeLayout(W,Hh,key){
  sizeKey=key;
  cv.width=Math.round(W*dpr);cv.height=Math.round(Hh*dpr);
  var frame=8;
  var cs=Math.max(6,Math.floor((W-2*frame-6)/rs.cols));
  var rh=Math.max(5,Math.min(cs,Math.floor((Hh*.5-2*frame-10)/(rs.rows+.2))));
  if(rh<cs*.72){cs=Math.max(6,Math.floor(rh/.72));rh=Math.floor(cs*.72)}   // never squash rows too much
  var pw=cs*rs.cols,ph=rh*rs.rows,px=Math.round((W-pw)/2),py=frame+8;
  var plus=rs.slotCap<R.MAX_SLOTS?1:0;
  var ss=Math.min(50,(W-24)/(rs.slotCap+plus)-6),slotY=py+ph+frame+rh*.2+14;
  var tc=rs.tray.length,depth=1;rs.tray.forEach(function(c){depth=Math.max(depth,c.length)});
  var vr=Math.min(depth,TRAY_ROWS);
  var areaTop=slotY+ss+18,area=Math.max(60,Hh-areaTop-4);
  var t=Math.floor(Math.min(70,(W-40)/tc,(area-2*TRAY_PAD)/vr));
  var trayH=t*vr+2*TRAY_PAD,trayTop=areaTop+Math.max(0,(area-trayH)*.25);
  lay={W:W,H:Hh,cs:cs,rh:rh,px:px,py:py,pw:pw,ph:ph,frame:frame,slotY:slotY,ss:ss,plus:plus,trayTop:trayTop,trayH:trayH,tw:t,th:t,
    tx:Math.round((W-t*tc)/2),depth:vr};
}
function slotPos(i){var n=rs.slotCap+lay.plus,gap=6,w=n*lay.ss+(n-1)*gap,x0=(lay.W-w)/2;return {x:x0+i*(lay.ss+gap)+lay.ss/2,y:lay.slotY+lay.ss/2}}
function plusPos(){return slotPos(rs.slotCap)}
function trayPos(c,j){return {x:lay.tx+c*lay.tw+lay.tw/2,y:lay.trayTop+TRAY_PAD+j*lay.th+lay.th/2}}
function cellPos(r,c){return {x:lay.px+c*lay.cs+lay.cs/2,y:lay.py+r*lay.rh+lay.rh/2}}
function ballSize(){return lay.tw*.86}

// ---------- cached layers ----------
function makeCanvas(w,h){var c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*dpr));c.height=Math.max(1,Math.round(h*dpr));var x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);return [c,x]}
function buildStatic(){
  var L=lay,W=L.W,Hh=L.H,px=L.px,py=L.py,pw=L.pw,ph=L.ph,frame=L.frame,cs=L.cs;
  var fs=frameStyle||{a:'#a983ff',b:'#8054D9',c:'#5b37a8',edge:'#3b2380',lip:'#4a2c96'};
  var cx=makeCanvas(W,Hh),c=cx[0],x=cx[1],i;
  // board: thin rounded frame
  var rh=L.rh,fx0=px-frame,fy0=py-frame,fw=pw+2*frame,fh=ph+2*frame+rh*.2,fr=14;
  x.save();x.shadowColor='rgba(8,4,30,.5)';x.shadowBlur=18;x.shadowOffsetY=8;x.fillStyle=fs.edge;rr(x,fx0,fy0+3,fw,fh,fr);x.fill();x.restore();
  var g=x.createLinearGradient(fx0,0,fx0+fw,0);g.addColorStop(0,fs.c);g.addColorStop(.06,fs.a);g.addColorStop(.5,fs.b);g.addColorStop(.94,fs.a);g.addColorStop(1,fs.c);
  x.fillStyle=g;rr(x,fx0,fy0,fw,fh,fr);x.fill();
  x.strokeStyle='rgba(255,255,255,.3)';x.lineWidth=1.2;rr(x,fx0+.6,fy0+.6,fw-1.2,fh-1.2,fr-1);x.stroke();
  // empty knitting under the stitches (what shows when a stitch is pulled out)
  x.fillStyle='#2b2566';x.fillRect(px,py,pw,ph+rh*.2);
  x.strokeStyle='rgba(169,131,255,.22)';x.lineWidth=Math.max(1,cs*.06);x.lineCap='round';
  for(var r=0;r<rs.rows;r++)for(var k=0;k<rs.cols;k++){var ox=px+k*cs,oy=py+r*rh;
    x.beginPath();x.moveTo(ox+cs*.14,oy+rh*.18);x.lineTo(ox+cs*.5,oy+rh*.92);x.lineTo(ox+cs*.86,oy+rh*.18);x.stroke()}
  var ins=x.createLinearGradient(0,py,0,py+rh*.8);ins.addColorStop(0,'rgba(10,5,35,.45)');ins.addColorStop(1,'rgba(10,5,35,0)');x.fillStyle=ins;x.fillRect(px,py,pw,rh*.8);
  // pockets: one row, rounded wells
  for(i=0;i<rs.slotCap;i++){var p=slotPos(i),s=L.ss;
    x.fillStyle='rgba(10,6,40,.5)';rr(x,p.x-s/2,p.y-s/2,s,s,12);x.fill();
    var wg=x.createLinearGradient(0,p.y-s/2,0,p.y+s/2);wg.addColorStop(0,'rgba(0,0,0,.35)');wg.addColorStop(.4,'rgba(0,0,0,0)');wg.addColorStop(1,'rgba(255,255,255,.1)');
    x.fillStyle=wg;rr(x,p.x-s/2,p.y-s/2,s,s,12);x.fill();
    x.strokeStyle='rgba(190,170,255,.4)';x.lineWidth=1.4;rr(x,p.x-s/2+.7,p.y-s/2+.7,s-1.4,s-1.4,11);x.stroke()}
  // the "+" pocket at the end of the row (adds a pocket: the Hueco power-up)
  if(L.plus){var q=plusPos(),t=L.ss;
    x.fillStyle='#1E93B0';rr(x,q.x-t/2,q.y-t/2+3,t,t,12);x.fill();
    var pg=x.createLinearGradient(0,q.y-t/2,0,q.y+t/2);pg.addColorStop(0,'#8BE6F7');pg.addColorStop(1,'#37C9E8');
    x.fillStyle=pg;rr(x,q.x-t/2,q.y-t/2,t,t,12);x.fill();
    x.fillStyle='rgba(255,255,255,.35)';rr(x,q.x-t/2+4,q.y-t/2+3,t-8,t*.32,8);x.fill();
    x.strokeStyle='#ffffff';x.lineWidth=Math.max(3,t*.12);x.lineCap='round';
    x.beginPath();x.moveTo(q.x-t*.2,q.y);x.lineTo(q.x+t*.2,q.y);x.moveTo(q.x,q.y-t*.2);x.lineTo(q.x,q.y+t*.2);x.stroke()}
  // the box: dark panel with a grid of light tiles
  var tc=rs.tray.length,bw=L.tw*tc+2*TRAY_PAD;
  x.save();x.shadowColor='rgba(8,4,30,.5)';x.shadowBlur=18;x.shadowOffsetY=8;x.fillStyle='#1d1946';rr(x,L.tx-TRAY_PAD,L.trayTop,bw,L.trayH,20);x.fill();x.restore();
  x.strokeStyle='rgba(255,255,255,.12)';x.lineWidth=1.4;rr(x,L.tx-TRAY_PAD+.7,L.trayTop+.7,bw-1.4,L.trayH-1.4,19);x.stroke();
  for(var cc=0;cc<tc;cc++)for(var jj=0;jj<L.depth;jj++){var tp=trayPos(cc,jj),ts=L.tw-6,tx0=tp.x-ts/2,ty0=tp.y-ts/2;
    x.fillStyle='#b9addf';rr(x,tx0,ty0+3,ts,ts,10);x.fill();
    var tg=x.createLinearGradient(0,ty0,0,ty0+ts);tg.addColorStop(0,'#f4f1ff');tg.addColorStop(1,'#ddd5fa');
    x.fillStyle=tg;rr(x,tx0,ty0,ts,ts,10);x.fill();
    x.fillStyle='rgba(255,255,255,.7)';rr(x,tx0+3,ty0+2,ts-6,ts*.18,6);x.fill()}
  staticLayer=c;
}
// Knit stitch: two plump loops leaning into a V, lit from the top, with fibre
// lines; it is taller than its cell so each row overlaps the one above (like
// real knitting). The knot variant has a raised bobble.
var KNIT_H=1.34,KNIT_OY=.17;
function drawStitch(x,cs,col,knot,rh){
  rh=rh||cs;var oy=rh*KNIT_OY,sy=rh/cs;
  x.save();x.translate(0,oy);x.scale(1,sy);         // draw in a square cs x cs, stretched to the row height
  [-1,1].forEach(function(side){
    var cxp=cs*(.5+side*.235),cyp=cs*.5,rx=cs*.27,ry=cs*.6,rot=side*.36;
    x.save();x.translate(cxp,cyp+cs*.06);x.rotate(rot);
    x.fillStyle='rgba(10,5,35,.38)';x.beginPath();x.ellipse(0,cs*.04,rx,ry,0,0,7);x.fill();
    x.restore();
    x.save();x.translate(cxp,cyp);x.rotate(rot);
    var g=x.createLinearGradient(-rx,-ry,rx*.6,ry);g.addColorStop(0,shade(col,.36));g.addColorStop(.45,col);g.addColorStop(1,shade(col,-.32));
    x.fillStyle=g;x.beginPath();x.ellipse(0,0,rx,ry,0,0,7);x.fill();
    x.strokeStyle=shade(col,-.42);x.lineWidth=Math.max(.8,cs*.04);x.stroke();
    // twisted-yarn fibres along the loop
    x.strokeStyle='rgba(0,0,0,.14)';x.lineWidth=Math.max(.6,cs*.028);
    for(var f=-1;f<=1;f+=2){x.beginPath();x.ellipse(f*rx*.38,0,rx*.38,ry*.84,0,-1.25,1.25);x.stroke()}
    x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=Math.max(.9,cs*.055);
    x.beginPath();x.ellipse(-rx*.2,-ry*.1,rx*.45,ry*.66,0,Math.PI*1.08,Math.PI*1.52);x.stroke();
    x.restore();
  });
  if(knot){
    var kr=cs*.24,kc=cs*.42;
    x.fillStyle='rgba(10,5,35,.42)';x.beginPath();x.arc(cs/2,kc+2,kr,0,7);x.fill();
    var kg=x.createRadialGradient(cs/2-kr*.35,kc-kr*.35,kr*.1,cs/2,kc,kr);kg.addColorStop(0,shade(col,.5));kg.addColorStop(1,shade(col,-.2));
    x.fillStyle=kg;x.beginPath();x.arc(cs/2,kc,kr,0,7);x.fill();
    x.strokeStyle='rgba(0,0,0,.28)';x.lineWidth=1;x.beginPath();x.arc(cs/2,kc,kr*.6,.4,2.6);x.stroke();x.beginPath();x.arc(cs/2,kc,kr*.6,3.5,5.7);x.stroke();
  }
  x.restore();
}
function drawButton(x,cs){
  var r=cs*.42,c=cs/2;
  x.fillStyle='rgba(30,15,60,.35)';x.beginPath();x.arc(c,c+2,r,0,7);x.fill();
  var g=x.createRadialGradient(c-r*.4,c-r*.4,r*.1,c,c,r);g.addColorStop(0,'#fff6e8');g.addColorStop(.6,'#e6cfa8');g.addColorStop(1,'#a8845a');
  x.fillStyle=g;x.beginPath();x.arc(c,c,r,0,7);x.fill();
  x.strokeStyle='rgba(120,90,50,.55)';x.lineWidth=1.2;x.beginPath();x.arc(c,c,r*.72,0,7);x.stroke();
  x.fillStyle='#6b4a2a';[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(o){x.beginPath();x.arc(c+o[0]*r*.24,c+o[1]*r*.24,Math.max(1,r*.11),0,7);x.fill()});
  x.strokeStyle='#5b37a8';x.lineWidth=Math.max(1,cs*.07);x.beginPath();x.moveTo(c-r*.24,c-r*.24);x.lineTo(c+r*.24,c+r*.24);x.moveTo(c+r*.24,c-r*.24);x.lineTo(c-r*.24,c+r*.24);x.stroke();
}
function levelColors(){var seen={},out=[];for(var i=0;i<rs.cells.length;i++){var v=rs.cells[i];if(R.isStitch(v)&&!seen[v]){seen[v]=1;out.push(v)}}return out}
function buildStitchColor(k){
  var cs=lay.cs,rh=lay.rh,a=makeCanvas(cs,rh*KNIT_H+2);drawStitch(a[1],cs,PAL[k],false,rh);stitchSpr[k]=a[0];
  var b=makeCanvas(cs,rh*KNIT_H+2);drawStitch(b[1],cs,PAL[k],true,rh);stitchSpr[k+'!']=b[0];
}
function buildButtonSprite(){var cs=Math.min(lay.cs,lay.rh),bt=makeCanvas(cs,cs+2);drawButton(bt[1],cs);stitchSpr['#']=bt[0];
  var bl=makeCanvas(lay.cs,lay.rh+2);drawBlock(bl[1],lay.cs,lay.rh);stitchSpr['*']=bl[0]}
// Blocked cell: a dark darned patch with a small padlock. It opens for good
// once enough spools are finished (the number is drawn live on top).
function drawBlock(x,cs,rh){
  var g=x.createLinearGradient(0,0,0,rh);g.addColorStop(0,'#4a4380');g.addColorStop(1,'#2b2566');
  x.fillStyle=g;rr(x,1,1,cs-2,rh-1,Math.min(cs,rh)*.18);x.fill();
  x.save();rr(x,1,1,cs-2,rh-1,Math.min(cs,rh)*.18);x.clip();
  x.strokeStyle='rgba(255,255,255,.13)';x.lineWidth=1;
  for(var i=-rh;i<cs+rh;i+=Math.max(3,cs*.18)){x.beginPath();x.moveTo(i,0);x.lineTo(i+rh,rh);x.stroke();x.beginPath();x.moveTo(i+rh,0);x.lineTo(i,rh);x.stroke()}
  x.restore();
  x.strokeStyle='rgba(255,211,78,.55)';x.lineWidth=1.2;rr(x,1.5,1.5,cs-3,rh-2,Math.min(cs,rh)*.18);x.stroke();
}
function buildStitches(){stitchSpr={};levelColors().forEach(buildStitchColor);buildButtonSprite()}
// Ball of yarn: shaded sphere wrapped with strands in three directions, loose end.
function ballSprite(color,hidden,s){
  var key=color+(hidden?'?':'')+'@'+Math.round(s);
  if(ballCache[key])return ballCache[key];
  var W=s*1.05,Hc=s*1.1,a=makeCanvas(W,Hc),x=a[1],cxp=W/2,cyp=s*.5,r=s*.42;
  var col=hidden?'#7d80a8':PAL[color],rnd=srand((color.charCodeAt(0)*977+Math.round(s))|0);
  x.fillStyle='rgba(10,5,35,.35)';x.beginPath();x.ellipse(cxp,cyp+r*.95,r*.85,r*.22,0,0,7);x.fill();
  var g=x.createRadialGradient(cxp-r*.35,cyp-r*.4,r*.1,cxp,cyp,r*1.05);
  g.addColorStop(0,shade(col,.35));g.addColorStop(.55,col);g.addColorStop(1,shade(col,-.42));
  x.fillStyle=g;x.beginPath();x.arc(cxp,cyp,r,0,7);x.fill();
  x.save();x.beginPath();x.arc(cxp,cyp,r,0,7);x.clip();
  [[-.6,shade(col,.22)],[.75,shade(col,-.25)],[0.1,shade(col,.08)]].forEach(function(dir,di){
    x.save();x.translate(cxp,cyp);x.rotate(dir[0]);
    for(var i=-6;i<=6;i++){var off=i*r*.17+(rnd()-.5)*r*.05;
      x.strokeStyle=dir[1];x.globalAlpha=.55+rnd()*.35;x.lineWidth=Math.max(.8,r*.07);
      x.beginPath();x.ellipse(0,off*.35,r*1.05,Math.abs(off)+r*.18,0,Math.PI*(.05+rnd()*.1),Math.PI*(.95-rnd()*.1));x.stroke();}
    x.restore();
  });
  x.globalAlpha=1;
  // fibre fuzz
  for(var f=0;f<26;f++){var an=rnd()*6.283,d=r*(.2+rnd()*.75),fx=cxp+Math.cos(an)*d,fy=cyp+Math.sin(an)*d;
    x.strokeStyle=rnd()<.5?'rgba(255,255,255,.35)':'rgba(0,0,0,.18)';x.lineWidth=.7;x.beginPath();x.moveTo(fx,fy);x.lineTo(fx+(rnd()-.5)*r*.25,fy+(rnd()-.5)*r*.25);x.stroke()}
  var sh=x.createRadialGradient(cxp,cyp,r*.55,cxp,cyp,r);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(10,5,35,.35)');x.fillStyle=sh;x.fillRect(cxp-r,cyp-r,2*r,2*r);
  x.restore();
  x.fillStyle='rgba(255,255,255,.55)';x.beginPath();x.ellipse(cxp-r*.38,cyp-r*.45,r*.22,r*.13,-.6,0,7);x.fill();
  // loose end of yarn
  x.strokeStyle=shade(col,-.1);x.lineWidth=Math.max(1.4,r*.09);x.lineCap='round';
  x.beginPath();x.moveTo(cxp+r*.7,cyp+r*.55);x.quadraticCurveTo(cxp+r*1.05,cyp+r*.9,cxp+r*.8,cyp+r*1.05);x.stroke();
  if(hidden){x.fillStyle='#fff';x.font='700 '+Math.round(s*.38)+'px Fredoka, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('?',cxp,cyp+1)}
  return (ballCache[key]={c:a[0],W:W,Hc:Hc,oy:cyp});
}
function drawBall(x0,y0,s,color,o){
  o=o||{};var sp=ballSprite(color,!!o.hidden,s);
  ctx.save();ctx.translate(x0,y0);
  if(o.scale!=null&&o.scale!==1)ctx.scale(o.scale,o.scale*(o.squash||1));
  ctx.globalAlpha=o.alpha==null?1:o.alpha;
  ctx.drawImage(sp.c,-sp.W/2,-sp.oy,sp.W,sp.Hc);
  if(o.gauge!=null){   // thread left on this spool: a ring that empties as it is used
    var gr=s*.56,u=1/(o.scale||1);ctx.lineCap='round';
    ctx.strokeStyle='rgba(23,20,58,.75)';ctx.lineWidth=4*u;ctx.beginPath();ctx.arc(0,0,gr,0,7);ctx.stroke();
    ctx.strokeStyle=o.gauge>.5?'#37C9E8':o.gauge>.2?'#FFD34E':'#FF704D';ctx.lineWidth=3*u;
    ctx.beginPath();ctx.arc(0,0,gr,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(.001,o.gauge));ctx.stroke();ctx.lineCap='butt';
  }
  if(o.badge!=null){
    ctx.font='700 '+Math.round(s*.28)+'px Fredoka, sans-serif';
    var tw=Math.max(s*.42,ctx.measureText(String(o.badge)).width+12),by=s*.36,bh=s*.32;
    ctx.fillStyle='#17143A';rr(ctx,-tw/2,by,tw,bh,bh/2);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=1.3;rr(ctx,-tw/2,by,tw,bh,bh/2);ctx.stroke();
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(o.badge,0,by+bh/2+1);
  }
  if(o.lock){
    var lr=s*.2;ctx.fillStyle='#24204F';ctx.beginPath();ctx.arc(s*.3,-s*.28,lr,0,7);ctx.fill();
    ctx.strokeStyle='#FFD34E';ctx.lineWidth=2;ctx.beginPath();ctx.arc(s*.3,-s*.28,lr,0,7);ctx.stroke();
    ctx.fillStyle='#FFD34E';ctx.font='700 '+Math.round(s*.22)+'px Fredoka, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(o.lock,s*.3,-s*.27);
  }
  if(o.glow){ctx.strokeStyle=o.glow;ctx.lineWidth=2.5;ctx.setLineDash([4,3]);ctx.beginPath();ctx.arc(0,0,s*.52,0,7);ctx.stroke();ctx.setLineDash([])}
  ctx.restore();
}

// ---------- frame ----------
function draw(){
  var L=lay,W=L.W,Hh=L.H;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,Hh);
  var k=ease(Math.min(1,intro)),sx=shakeT>0?Math.sin(shakeT*60)*3*shakeT:0;
  ctx.save();ctx.globalAlpha=k;ctx.translate(sx,(1-k)*-24);
  ctx.drawImage(staticLayer,0,0,W,Hh);
  var cs=L.cs,r,c,i;
  for(r=0;r<rs.rows;r++)for(c=0;c<rs.cols;c++){i=r*rs.cols+c;var v=rs.cells[i];if(!v)continue;
    if(v==='*')ctx.drawImage(stitchSpr['*'],L.px+c*cs,L.py+r*L.rh,cs,L.rh+2);
    else if(v==='#'){var bsz2=Math.min(cs,L.rh);ctx.drawImage(stitchSpr['#'],L.px+c*cs+(cs-bsz2)/2,L.py+r*L.rh+(L.rh-bsz2)/2,bsz2,bsz2+2)}
    else ctx.drawImage(stitchSpr[rs.hp[i]===2?v+'!':v],L.px+c*cs,L.py+r*L.rh-L.rh*KNIT_OY,cs,L.rh*KNIT_H+2)}
  if(rs.blocked>0){   // how many spools are still needed to open the blocked cells
    var bl=null;for(i=0;i<rs.cells.length;i++)if(rs.cells[i]==='*'){if(!bl)bl={r:Math.floor(i/rs.cols),c0:i%rs.cols,c1:i%rs.cols};else if(Math.floor(i/rs.cols)===bl.r)bl.c1=i%rs.cols}
    if(bl){var need=Math.max(0,rs.blockOpen-rs.completed),bx=L.px+(bl.c0+bl.c1+1)/2*cs,by=L.py+bl.r*L.rh+L.rh/2,lr=Math.max(8,Math.min(cs,L.rh)*.62);
      ctx.fillStyle='#24204F';ctx.beginPath();ctx.arc(bx,by,lr,0,7);ctx.fill();ctx.strokeStyle='#FFD34E';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#FFD34E';ctx.font='700 '+Math.round(lr*1.05)+'px Fredoka, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(need,bx,by+1)}
  }
  ctx.fillStyle='rgba(55,201,232,.7)';
  for(c=0;c<rs.cols;c++){var col=R.exposedColor(rs,c);if(col){var p=cellPos(rs.bottom[c],c);ctx.fillRect(p.x-cs*.2,p.y+L.rh*.62,cs*.4,2.2)}}
  ctx.restore();
  // pockets
  var bs=L.ss*.92;
  for(i=0;i<rs.slotCap;i++){var s=rs.slots[i];if(!s)continue;var vv=visOf(s,i),q=slotPoint(i);
    var sq=vv.land<1?1-Math.sin(vv.land*Math.PI)*.12:1,wob=vv.pulse?Math.sin(vv.pulse*22)*.05:0;
    var frac=s.cap?s.count/s.cap:1;
    drawBall(q.x,q.y-6,bs,s.color,{badge:s.count,gauge:frac,scale:(.78+.22*frac)*(1+wob),squash:sq})}
  ghosts.forEach(function(g){var e=ease(Math.min(1,g.t));drawBall(g.x,g.y-6-e*18,bs,g.color,{scale:1+e*.35,alpha:1-e})});
  // box
  var bsz=ballSize();
  rs.tray.forEach(function(colm,c){
    var shown=Math.min(colm.length,L.depth);
    for(var j=shown-1;j>=0;j--){var sp=colm[j],p=trayPos(c,j),top=j===0,locked=R.isLocked(rs,sp);
      var pop=Math.min(1,Math.max(0,intro*2-.15*c-.1*j));if(pop<=0)continue;
      var hinted=hint&&hint.c===c&&j===0;
      drawBall(p.x,p.y-L.tw*.02,bsz,sp.color,{hidden:sp.hidden&&!top,badge:top&&!locked?sp.count:null,alpha:(top||needle)&&!locked?1:.55,
        scale:(top?1:.8)*backOut(pop)*(hinted?1+Math.sin(hint.t*8)*.08:1),
        lock:locked?(sp.lock-rs.completed):0,glow:hinted?'rgba(255,211,78,.95)':(needle&&!top&&!locked?'rgba(55,201,232,.95)':null)});
    }
    if(colm.length>L.depth){var q=trayPos(c,L.depth-1);   // more balls below the last visible tile
      ctx.fillStyle='#24204F';rr(ctx,q.x-L.tw*.22,q.y+L.tw*.2,L.tw*.44,L.tw*.24,L.tw*.12);ctx.fill();
      ctx.fillStyle='#fff';ctx.font='700 '+Math.round(L.tw*.18)+'px Fredoka, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('+'+(colm.length-L.depth),q.x,q.y+L.tw*.32)}
  });
  // "+" pocket: how many free extra pockets you have, or the price
  if(L.plus){var pq=plusPos(),have=H.save.get().boost.slot,lbl=have>0?String(have):String(H.economy.BOOSTS.slot.price);
    ctx.font='700 '+Math.round(L.ss*.24)+'px Fredoka, sans-serif';var bw2=Math.max(L.ss*.36,ctx.measureText(lbl).width+10),bh2=L.ss*.3;
    ctx.fillStyle=have>0?'#FFD34E':'#24204F';rr(ctx,pq.x+L.ss*.5-bw2*.8,pq.y-L.ss*.5-bh2*.45,bw2,bh2,bh2/2);ctx.fill();
    ctx.fillStyle=have>0?'#5a3d00':'#FFF0B3';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lbl,pq.x+L.ss*.5-bw2*.3,pq.y-L.ss*.5+bh2*.06)}
  // threads: twisted yarn from stitch to its ball
  threads.forEach(function(t){
    var q=slotPoint(t.slot),a=t.t,s=t.from,qx=q.x,qy=q.y-6;
    var mx=(s.x+qx)/2+t.bend,my=Math.min(s.y,qy)+Math.abs(qy-s.y)*.5;
    ctx.globalAlpha=a<.7?1:1-(a-.7)/.3;ctx.lineCap='round';
    ctx.strokeStyle=shade(PAL[t.color],-.25);ctx.lineWidth=3.4;ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.quadraticCurveTo(mx,my,qx,qy);ctx.stroke();
    ctx.strokeStyle=PAL[t.color];ctx.lineWidth=2.4;ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1;ctx.setLineDash([2,4]);ctx.lineDashOffset=-a*30;ctx.stroke();ctx.setLineDash([]);
    var u=Math.min(1,a*1.4);
    if(u<1){var bx=(1-u)*(1-u)*s.x+2*(1-u)*u*mx+u*u*qx,by=(1-u)*(1-u)*s.y+2*(1-u)*u*my+u*u*qy;ctx.fillStyle=PAL[t.color];ctx.beginPath();ctx.arc(bx,by,cs*.24,0,7);ctx.fill()}
    ctx.globalAlpha=1;
  });
  parts.forEach(function(f){ctx.globalAlpha=Math.max(0,1-f.t);ctx.fillStyle=f.c;
    if(f.star)star(f.x,f.y,f.r*(1-f.t*.5));else{ctx.beginPath();ctx.arc(f.x,f.y,f.r*(1-f.t*.6),0,7);ctx.fill()}});
  ctx.globalAlpha=1;
  if(flash>0){ctx.fillStyle='rgba(255,240,210,'+(flash*.45)+')';ctx.fillRect(0,0,W,Hh)}
}
function star(x,y,r){ctx.beginPath();for(var i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5,d=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)}ctx.closePath();ctx.fill()}
function burst(x,y,color,n,speed,isStar){
  for(var i=0;i<n&&parts.length<MAX_PARTS;i++){var a=Math.random()*Math.PI*2,v=(.4+Math.random())*speed;
    parts.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-speed*.6,r:isStar?5+Math.random()*3:2+Math.random()*2.5,c:color,t:0,life:500+Math.random()*400,star:isStar})}
}
// Visual state of a ball in a pocket (flight from the box, landing squash).
function visOf(s,i){var v=vis[s.id];if(!v){var p=slotPos(i);v=vis[s.id]={fly:1,fx:p.x,fy:p.y,land:1,pulse:0}}return v}
function slotPoint(i){
  var s=rs.slots[i],p=slotPos(i);if(!s)return p;var v=visOf(s,i);
  if(v.fly<1){var t=ease(v.fly);return {x:v.fx+(p.x-v.fx)*t,y:v.fy+(p.y-v.fy)*t-Math.sin(t*Math.PI)*46}}
  return p;
}

// ---------- update ----------
function step(dt){
  intro=Math.min(1,intro+dt/520);
  if(flash>0)flash=Math.max(0,flash-dt/400);
  if(shakeT>0)shakeT=Math.max(0,shakeT-dt/400);
  if(hint){hint.t+=dt/1000;if(hint.t>3.5)hint=null}
  parts.forEach(function(f){f.t+=dt/f.life;f.x+=f.vx*dt/16;f.y+=f.vy*dt/16;f.vy+=.18*dt/16});parts=parts.filter(function(f){return f.t<1});
  threads.forEach(function(t){t.t+=dt/380});threads=threads.filter(function(t){return t.t<1});
  ghosts.forEach(function(g){g.t+=dt/320});ghosts=ghosts.filter(function(g){return g.t<1});
  for(var id in vis){var v=vis[id];if(v.fly<1){v.fly=Math.min(1,v.fly+dt/260);if(v.fly>=1){v.land=0;H.haptic(8)}}else if(v.land<1)v.land=Math.min(1,v.land+dt/180);if(v.pulse)v.pulse=Math.max(0,v.pulse-dt/1000)}
  if(state!=='play'&&state!=='ending')return;
  acc+=dt;
  while(acc>=TICK){acc-=TICK;applyEvents(R.tick(rs))}
  if(state!=='play')return;
  var busy=threads.length>0||ghosts.length>0;
  if(R.isWon(rs)&&!busy){
    state='ending';flash=1;
    for(var k=0;k<6;k++)burst(lay.px+Math.random()*lay.pw,lay.py+Math.random()*lay.ph,k%2?'#FFD34E':'#37C9E8',6,3,true);
    endTimer=setTimeout(function(){if(state!=='ending')return;state='over';if(cb.onWin)cb.onWin({n:def.n,stars:Math.max(1,3-boostsUsed),name:def.name,boostsUsed:boostsUsed})},750);
    return;
  }
  if(!busy&&R.isStuck(rs)){
    state='ending';shakeT=1;
    endTimer=setTimeout(function(){if(state!=='ending')return;state='over';if(cb.onLose)cb.onLose({n:def.n,reason:R.freeSlot(rs)<0?'full':'nospools',left:rs.left+rs.buttons})},500);
  }
}
var pullSound=0;
function applyEvents(ev){
  if(!ev.length)return;
  ev.forEach(function(e){
    if(e.type==='pull'){var s=rs.slots[e.slot],from=cellPos(e.r,e.c);
      threads.push({from:from,slot:e.slot,color:e.color,t:0,bend:(Math.random()-.5)*30});
      if(s){visOf(s,e.slot).pulse=.15}
      if(e.removed)burst(from.x,from.y,PAL[e.color],2,1.2);else burst(from.x,from.y,'#FFFFFF',4,1.4,false);
      if(H.economy)H.economy.track('stitch',1);
      if(++pullSound%2===0)H.audio.sfx('pull');
    }else if(e.type==='done'){var p=slotPos(e.slot);ghosts.push({x:p.x,y:p.y,color:e.color,t:0});burst(p.x,p.y-8,'#FFD34E',12,2.6,true);
      H.audio.sfx('done');H.haptic(15);if(cb.onSpoolDone)cb.onSpoolDone();
    }else if(e.type==='unblock'){var u=cellPos(e.r,e.c);burst(u.x,u.y,'#FFD34E',8,2.4,true);H.audio.sfx('done');H.haptic(20);
    }else if(e.type==='button'){var b=cellPos(e.r,e.c);burst(b.x,b.y,'#e6cfa8',10,2.2,false);H.audio.sfx('pick')}
  });
  emit();
}

// ---------- input ----------
function onPointer(e){
  if(state!=='play'||!lay)return;
  var r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(lay.plus){var q=plusPos();if(Math.abs(x-q.x)<lay.ss/2&&Math.abs(y-q.y)<lay.ss/2){if(boost('slot')&&cb.onTool)cb.onTool('slot');return}}
  for(var c=0;c<rs.tray.length;c++)for(var j=0;j<Math.min(rs.tray[c].length,lay.depth);j++){
    var p=trayPos(c,j);
    if(Math.abs(x-p.x)<lay.tw/2&&Math.abs(y-p.y)<lay.th/2){tapSpool(c,j);return}
  }
}
function tapSpool(c,j){
  var sp=rs.tray[c][j];if(!sp)return;
  if(R.isLocked(rs,sp)){toast('Este ovillo se abre al terminar '+(sp.lock-rs.completed)+' ovillo'+((sp.lock-rs.completed)===1?'':'s')+' más');H.audio.sfx('locked');return}
  if(j>0&&!needle){toast('Ese ovillo está tapado. Usa la aguja para sacarlo.');H.audio.sfx('locked');return}
  if(R.freeSlot(rs)<0){toast('No quedan huecos libres');H.audio.sfx('error');H.haptic(30);shakeT=.6;return}
  if(j>0){if(!H.economy.useBoost('needle'))return;boostsUsed++;needle=false}
  var p=trayPos(c,j),i=R.place(rs,c,j),s=rs.slots[i];
  vis[s.id]={fly:0,fx:p.x,fy:p.y,land:1,pulse:0};
  hint=null;H.audio.sfx('pick');H.haptic(10);
  if(H.economy)H.economy.track('move',1);
  emit();
}
function toast(m){if(cb.toast)cb.toast(m)}

// ---------- power-ups ----------
function sparkle(color,n){if(!lay)return;for(var i=0;i<(n||18);i++)burst(lay.tx+Math.random()*lay.tw*rs.tray.length,lay.trayTop+20+Math.random()*Math.min(lay.trayH-30,lay.th*3),color,1,1.6,true)}
function ringFx(p,color){for(var i=0;i<16;i++){var a=i/16*Math.PI*2;if(parts.length<MAX_PARTS)parts.push({x:p.x+Math.cos(a)*lay.ss*.5,y:p.y+Math.sin(a)*lay.ss*.5,vx:Math.cos(a)*1.5,vy:Math.sin(a)*1.5,r:3.5,c:color,t:0,life:600,star:i%2===0})}}
// Returns true when the power-up changed the board (and was paid for).
function boost(k){
  if(state!=='play')return false;
  var ok=false;
  if(k==='needle'){needle=!needle;if(needle){toast('Toca cualquier ovillo de la caja');sparkle('#37C9E8')}emit();return needle}
  // hint: a spool that still leads to a finish if one is found quickly, else the best-looking one
  if(k==='hint'){var sr=R.searchFrom(rs,{budget:600,width:3}),m=sr.ok&&sr.c!=null?{c:sr.c}:R.bestMove(rs);if(!m){toast('Ahora no hay un ovillo útil: libera un hueco');return false}
    if(!H.economy.useBoost('hint'))return false;hint={c:m.c,t:0};emit();return true}
  if(k==='slot'){if(rs.slotCap>=R.MAX_SLOTS){toast('Ya tienes el máximo de huecos');return false}
    if(!H.economy.useBoost('slot'))return false;R.addSlot(rs);sizeKey='';ok=true;ensureLayout();ringFx(slotPos(rs.slotCap-1),'#37C9E8')}
  else if(k==='undo'){var last=null;for(var h=rs.history.length-1;h>=0&&!last;h--)for(var i=0;i<rs.slotCap;i++)if(rs.slots[i]&&rs.slots[i].id===rs.history[h])last=i;
    if(last===null){toast('No hay ningún ovillo que devolver');return false}
    if(!H.economy.useBoost('undo'))return false;var from=slotPos(last),u=R.undo(rs);threads=threads.filter(function(t){return t.slot!==last});
    ringFx(from,'#A983FF');ok=!!u}
  else if(k==='shuffle'){if(!H.economy.useBoost('shuffle'))return false;R.shuffle(rs,Math.random);intro=.45;sparkle('#FFD34E');ok=true}
  else if(k==='scissors'){if(!rs.buttons&&!rs.knots){toast('Este bordado no tiene nudos ni botones');return false}
    if(!H.economy.useBoost('scissors'))return false;R.cut(rs);flash=.6;sparkle('#FF704D',24);ok=true}
  if(ok){boostsUsed++;H.audio.sfx('tool');emit()}
  return ok;
}
// Defeat screen: one more pocket and keep playing.
function continueWithSlot(){
  if(state!=='over'||rs.slotCap>=R.MAX_SLOTS)return false;
  if(!H.economy.useBoost('slot'))return false;
  R.addSlot(rs);sizeKey='';state='play';boostsUsed++;return true;
}
function continueWithUndo(){
  if(state!=='over')return false;
  state='play';if(!boost('undo')){state='over';return false}return true;
}

// Something on the board is moving, so the next frame must be drawn.
function animating(){
  if(intro<1||flash>0||shakeT>0||hint||parts.length||threads.length||ghosts.length||state==='ending')return true;
  for(var id in vis){var v=vis[id];if(v.fly<1||v.land<1||v.pulse>0)return true}
  return state==='play'&&R.canPull(rs);
}
function frame(dt){
  if(!rs||state==='idle')return;
  if(!ensureLayout())return;
  if(state!=='paused')step(dt);
  else intro=Math.min(1,intro+dt/520);   // the board still appears behind a dialog
  // Redraw only when something changed: a still or paused board costs nothing,
  // which saves battery and keeps slow phones (and software rendering) responsive.
  if(sizeKey!==lastKey){lastKey=sizeKey;dirty=true}
  if(!dirty&&!animating())return;
  dirty=animating();
  draw();
}

// Level loading in steps, so the loading screen can show real progress and the
// screen never freezes for long. Each step is real work; weights are its relative cost.
function prepareSteps(n){
  var steps=[];
  steps.push({label:'Abriendo el bordado',weight:2,run:function(){start(n)}});
  steps.push({label:'Midiendo el bastidor',weight:1,run:function(){
    var W=cv.clientWidth,Hh=cv.clientHeight;
    if(W<40||Hh<80)throw new Error('La pantalla de juego no tiene tamaño');
    dpr=Math.min(2,window.devicePixelRatio||1);
    computeLayout(W,Hh,W+'x'+Hh+'@'+dpr+'/'+rs.slotCap+'/'+def.n);ballCache={};stitchSpr={};
  }});
  steps.push({label:'Montando el bastidor',weight:4,run:buildStatic});
  steps.push({label:'Cosiendo las puntadas',weight:1,run:buildButtonSprite});
  var cols=null;
  steps.push({label:'Cosiendo las puntadas',weight:0,run:function(){cols=levelColors()}});
  // one step per thread colour (the count is only known after start, so steps are added lazily)
  for(var i=0;i<8;i++)(function(i){steps.push({label:'Cosiendo las puntadas',weight:1.2,run:function(){if(cols[i])buildStitchColor(cols[i]);if(i===7)for(var j=8;j<cols.length;j++)buildStitchColor(cols[j])}})})(i);
  steps.push({label:'Enrollando los ovillos',weight:4,run:function(){
    var seen={},bs=ballSize(),ss=lay.ss*.92;
    rs.tray.forEach(function(col){col.forEach(function(s){
      if(!seen[s.color]){seen[s.color]=1;ballSprite(s.color,false,bs);ballSprite(s.color,false,ss)}
      if(s.hidden&&!seen['?'+s.color]){seen['?'+s.color]=1;ballSprite(s.color,true,bs)}
    })});
  }});
  steps.push({label:'¡Listo!',weight:1,run:function(){draw()}});
  return steps;
}
// Draws one ball of yarn on any canvas (menu emblem).
function paintBall(canvas,color){
  dpr=Math.min(2,window.devicePixelRatio||1);var size=canvas.width/dpr*.95,sp=ballSprite(color,false,size),c=canvas.getContext('2d');
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
  c.drawImage(sp.c,(canvas.width-sp.c.width)/2,(canvas.height-sp.c.height)/2+canvas.height*.04);
}
H.game={init:init,paintBall:paintBall,prepareSteps:prepareSteps,start:start,stop:stop,pause:pause,resume:resume,frame:frame,boost:boost,continueWithSlot:continueWithSlot,continueWithUndo:continueWithUndo,
  state:function(){return state},
  level:function(){return def},
  progress:function(){return rs?1-(rs.left+rs.buttons)/(rs.total+rs.totalButtons):0},
  goals:function(){return rs?{stitches:rs.left,knots:rs.knots,buttons:rs.buttons,spools:rs.tray.reduce(function(a,c){return a+c.length},0)+rs.slots.slice(0,rs.slotCap).filter(Boolean).length,total:rs.spoolTotal}:null},
  canAddSlot:function(){return !!rs&&rs.slotCap<R.MAX_SLOTS},
  canUndo:function(){return !!rs&&rs.slots.some(Boolean)},
  hasObstacles:function(){return !!rs&&(rs.buttons>0||rs.knots>0)},
  needle:function(){return needle},
  // test hooks: screen point of a ball in the box, and the live rules state
  trayPoint:function(c,j){if(!lay)return null;var p=trayPos(c,j),r=cv.getBoundingClientRect();return {x:r.left+p.x,y:r.top+p.y}},
  _debug:function(){return {rs:rs,def:def,state:state,lay:lay,intro:intro,anim:threads.length+ghosts.length}},
};
})(window.Hilo);
