/* Hilo a Hilo — screens, dialogs and navigation.
   Rules that keep the player from getting stuck:
   - exactly one screen is active at a time (go());
   - leaving the game always stops it, which cancels pending win/lose timers;
   - every dialog can be closed, and Back always has somewhere to go. */
(function(H){
const $=s=>document.querySelector(s);
const S=()=>H.save.get();
let screen=null,stack=[],selected=null,toastT=null;

// ---------- navigation ----------
function go(name,opts){
  if(name!=='game'&&H.game.state()!=='idle')H.game.stop();
  closeSheet(true);
  document.querySelectorAll('.screen').forEach(el=>el.classList.toggle('active',el.id==='scr-'+name));
  screen=name;
  if(name==='menu')renderMenu();
  if(name==='map')renderMap(opts||{});
  refresh();
}
function curtain(fn){
  const c=$('#curtain');c.classList.add('on');
  setTimeout(()=>{try{fn()}finally{requestAnimationFrame(()=>c.classList.remove('on'))}},200);
}
// The only way into a level. Returns false (and says why) if it can't start.
function playLevel(n){
  n=Number(n);
  if(!H.save.isUnlocked(n)){toast(`Completa el nivel ${n-1} para desbloquear el nivel ${n}`);H.audio.sfx('locked');return false}
  closeAll();
  curtain(()=>{
    try{
      H.game.start(n);
      go('game');
      const L=H.game.level();
      $('#gLevel').textContent='Nivel '+n;$('#gName').textContent=L.cfg.design.name;
      refresh();
      if(!S().seenHelp){S().seenHelp=true;H.save.write();H.game.pause();open('help',{resumeGame:true})}
    }catch(err){
      console.error(err);H.game.stop();go('map');
      toast('No se pudo abrir el nivel. Inténtalo de nuevo.');
    }
  });
  return true;
}

// ---------- shared refresh ----------
function refresh(){
  const s=S();
  document.querySelectorAll('[data-coins]').forEach(el=>el.textContent=s.coins);
  document.querySelectorAll('[data-continue]').forEach(el=>el.textContent='Nivel '+s.unlocked);
  document.querySelectorAll('[data-map-play]').forEach(el=>el.textContent='Jugar nivel '+s.unlocked);
  document.querySelectorAll('[data-boost]').forEach(el=>{const k=el.dataset.boost,c=s.boost[k];
    el.innerHTML=c>0?String(c):`<i class="coin"></i>${H.game.BOOST_PRICE}`});
  const nb=$('#bNeedle');if(nb)nb.classList.toggle('on',H.game.needle());
  const pct=Math.round(H.game.progress()*100),bar=$('#gBar');
  if(bar){bar.style.width=pct+'%';bar.parentElement.setAttribute('aria-valuenow',pct)}
}
let lastCoins=null;
function onGameChange(){
  const c=S().coins;
  if(lastCoins!=null&&c>lastCoins)document.querySelectorAll('#scr-game .coins').forEach(el=>{el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')});
  lastCoins=c;refresh();
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),1800)}

// ---------- menu ----------
function renderMenu(){refresh()}

// ---------- map ----------
function thumb(canvas,design){
  const m=design.map;canvas.width=m[0].length;canvas.height=m.length;
  const c=canvas.getContext('2d');
  m.forEach((row,r)=>[...row].forEach((k,x)=>{c.fillStyle=H.PAL[k];c.fillRect(x,r,1,1)}));
}
function starsHTML(n,cls){let h='';for(let i=0;i<3;i++)h+=H.icon('star',i<n?'on':'');return `<span class="${cls||'stars'}">${h}</span>`}
function renderMap(opts){
  const s=S(),inner=$('#mapInner'),scroller=$('#mapScroll');
  const cur=s.unlocked,total=Math.max(cur+8,16),gap=112,pad=110;
  const width=Math.max(280,Math.min(440,scroller.clientWidth||360));
  const chapterGap=70;
  // y positions, leaving room for a chapter banner before each new design cycle
  const ys=[];let y=pad;
  for(let n=1;n<=total;n++){if(H.chapter(n).first&&n>1)y+=chapterGap;ys[n]=y;y+=gap}
  const Hh=y+pad-gap+40;
  const amp=Math.min(108,width/2-62);
  const pos=n=>({x:width/2+Math.sin(n*.95)*amp,y:Hh-ys[n]});
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const pts=[];for(let n=1;n<=total;n++)pts.push(pos(n));
  const seg=(a,b)=>{let d=`M${pts[a].x},${pts[a].y}`;for(let i=a+1;i<=b;i++){const p=pts[i-1],q=pts[i],my=(p.y+q.y)/2;d+=` C${p.x},${my} ${q.x},${my} ${q.x},${q.y}`}return d};
  const path=(d,stroke,w,dash,op)=>{const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',stroke);
    p.setAttribute('stroke-width',w);p.setAttribute('stroke-linecap','round');if(dash)p.setAttribute('stroke-dasharray',dash);if(op)p.setAttribute('opacity',op);svg.appendChild(p)};
  path(seg(0,total-1),'#0b2624',9,null,.35);
  path(seg(0,total-1),'rgba(255,248,234,.4)',4,'10 9');
  if(cur>1){path(seg(0,cur-1),'#8f221c',8);path(seg(0,cur-1),'#e2453c',5,'15 4')}
  const frag=document.createDocumentFragment();frag.appendChild(svg);
  for(let n=1;n<=total;n++){
    const ch=H.chapter(n);
    if(ch.first){const b=document.createElement('div');b.className='chapter';b.style.top=(Hh-ys[n]+(n>1?(gap+chapterGap)/2:gap*.62))+'px';
      b.innerHTML=`<small>Bastidor ${ch.index+1}</small>${ch.name}`;frag.appendChild(b)}
    const p=pos(n),st=n<cur?'done':n===cur?'current':'locked';
    const b=document.createElement('button');
    b.className='node '+st;b.dataset.level=n;b.style.left=p.x+'px';b.style.top=p.y+'px';
    b.innerHTML=`<span class="face"></span><span class="num">${n}</span>`+
      (st==='locked'?`<span class="lock">${H.icon('lock')}</span>`:'')+
      (st==='done'?starsHTML(H.save.stars(n),'mini'):'');
    b.setAttribute('aria-label',st==='locked'?`Nivel ${n}, bloqueado`:st==='done'?`Nivel ${n}, completado con ${H.save.stars(n)} estrellas`:`Nivel ${n}, disponible`);
    frag.appendChild(b);
    if(st==='current'){const d=H.levelConfig(n).design,pk=document.createElement('div'),left=p.x>width/2;
      pk.className='peek'+(left?' left':'');pk.style.left=(left?p.x-60:p.x+60)+'px';pk.style.top=p.y+'px';
      const c=document.createElement('canvas');thumb(c,d);pk.appendChild(c);pk.appendChild(document.createTextNode(d.name));frag.appendChild(pk)}
  }
  inner.style.width=width+'px';inner.style.height=Hh+'px';inner.replaceChildren(frag);
  const target=Math.max(0,pos(opts.focus||cur).y-scroller.clientHeight*.62);
  if(opts.animate){scroller.scrollTop=Math.min(target+gap*1.2,Hh);requestAnimationFrame(()=>scroller.scrollTo({top:target,behavior:'smooth'}))}
  else scroller.scrollTop=target;
}
function onNode(btn){
  const n=Number(btn.dataset.level);
  if(!H.save.isUnlocked(n)){
    btn.classList.remove('shake');void btn.offsetWidth;btn.classList.add('shake');
    H.audio.sfx('locked');H.haptic(40);
    toast(`Completa el nivel ${n-1} para desbloquear este nivel`);return;
  }
  H.audio.sfx('tap');H.haptic(10);
  document.querySelectorAll('.node.selected').forEach(x=>x.classList.remove('selected'));
  void btn.offsetWidth;btn.classList.add('selected');
  openSheet(n);
}
function openSheet(n){
  selected=n;const cfg=H.levelConfig(n),ch=H.chapter(n);
  thumb($('#sheetThumb'),cfg.design);
  $('#sheetChapter').textContent=`Bastidor ${ch.index+1} · ${ch.name}`;
  $('#sheetTitle').textContent='Nivel '+n;
  $('#sheetName').textContent=cfg.design.name;
  $('#sheetStars').outerHTML=starsHTML(H.save.stars(n)).replace('class="stars"','class="stars" id="sheetStars"');
  $('#sheetDiff').textContent=H.difficulty(n);
  $('#sheet').classList.add('open');$('#sheet').setAttribute('aria-hidden','false');
}
function closeSheet(silent){const s=$('#sheet');if(!s.classList.contains('open'))return false;s.classList.remove('open');s.setAttribute('aria-hidden','true');selected=null;if(!silent)H.audio.sfx('tap');return true}

// ---------- dialogs ----------
const panels={
  pause:()=>`
    <div class="badge-ic">${H.icon('pause')}</div>
    <h2>Pausa</h2><p>Nivel ${H.game.level()?.n||''} · ${Math.round(H.game.progress()*100)} % deshecho</p>
    <div class="actions">
      <button class="btn btn-primary btn-lg" data-act="resume">${H.icon('play')}Continuar</button>
      <div class="btn-row">
        <button class="btn btn-wood" data-act="restart">${H.icon('restart')}Repetir</button>
        <button class="btn btn-wood" data-act="settings">${H.icon('gear')}Ajustes</button>
      </div>
      <button class="btn btn-ghost" data-act="tomap">${H.icon('map')}Salir al mapa</button>
    </div>`,
  win:(d)=>`
    <h2>¡Bordado deshecho!</h2>
    <div class="win-stars">${[0,1,2].map(i=>H.icon('star',i<d.stars?'on':'')).join('')}</div>
    <canvas class="win-thumb" id="winThumb"></canvas>
    <p>Nivel ${d.n} · ${d.name}${d.unlockedNew?`<br><b>¡Nivel ${d.n+1} desbloqueado!</b>`:''}</p>
    <div class="reward"><i class="coin"></i>+${d.reward}</div>
    <div class="actions">
      <button class="btn btn-primary btn-lg" data-act="next">Siguiente nivel${H.icon('next')}</button>
      <div class="btn-row">
        <button class="btn btn-wood" data-act="restart">${H.icon('restart')}Repetir</button>
        <button class="btn btn-wood" data-act="tomap">${H.icon('map')}Mapa</button>
      </div>
    </div>`,
  lose:()=>{const s=S(),can=H.game.canAddSlot()&&(s.boost.slot>0||s.coins>=H.game.BOOST_PRICE);
    return `
    <div class="badge-ic red">${H.icon('slot')}</div>
    <h2>Sin huecos libres</h2>
    <p>Ningún carrete puede jalar los puntos de abajo. Agrega un hueco para seguir o vuelve a intentarlo.</p>
    <div class="actions">
      <button class="btn btn-primary btn-lg" data-act="revive" ${can?'':'disabled'}>${H.icon('slot')}Hueco extra · ${s.boost.slot>0?s.boost.slot+' gratis':H.game.BOOST_PRICE+' monedas'}</button>
      <div class="btn-row">
        <button class="btn btn-wood" data-act="restart">${H.icon('restart')}Repetir</button>
        <button class="btn btn-wood" data-act="tomap">${H.icon('map')}Mapa</button>
      </div>
    </div>`},
  settings:()=>{const st=S().settings;return `
    <button class="icon-btn x" data-act="close" aria-label="Cerrar">${H.icon('close')}</button>
    <h2>Ajustes</h2>
    <div class="setting">${H.icon('music')}<label for="volMusic">Música</label><input id="volMusic" type="range" min="0" max="100" step="5" value="${Math.round(st.music*100)}" style="--v:${st.music*100}%"><output for="volMusic">${Math.round(st.music*100)}</output></div>
    <div class="setting">${H.icon('sound')}<label for="volSfx">Efectos</label><input id="volSfx" type="range" min="0" max="100" step="5" value="${Math.round(st.sfx*100)}" style="--v:${st.sfx*100}%"><output for="volSfx">${Math.round(st.sfx*100)}</output></div>
    <div class="setting">${H.icon('vibrate')}<label id="vibLbl">Vibración</label><button class="switch" role="switch" aria-labelledby="vibLbl" aria-checked="${st.vibrate}" data-act="toggle-vibrate"></button></div>
    <div class="actions">
      <button class="btn btn-wood" data-act="help">${H.icon('help')}Cómo jugar</button>
      <button class="link-btn" data-act="reset-ask">Borrar mi progreso</button>
    </div>`},
  reset:()=>`
    <div class="badge-ic red">${H.icon('restart')}</div>
    <h2>¿Borrar progreso?</h2>
    <p>Se pierden los niveles desbloqueados, las estrellas, las monedas y las ayudas. No se puede deshacer.</p>
    <div class="actions">
      <button class="btn btn-red" data-act="reset-yes">Sí, borrar todo</button>
      <button class="btn btn-ghost" data-act="close">Cancelar</button>
    </div>`,
  shop:()=>{const s=S(),P=H.game.BOOST_PRICE,items=[
      ['slot','Hueco extra','Un lugar más para carretes durante el nivel.'],
      ['needle','Aguja','Saca cualquier carrete, aunque esté tapado.'],
      ['shuffle','Revolver','Mezcla la caja y sube los colores útiles.']];
    return `
    <button class="icon-btn x" data-act="close" aria-label="Cerrar">${H.icon('close')}</button>
    <h2>Tienda</h2>
    <div class="coins"><i class="coin"></i><b data-coins>${s.coins}</b></div>
    <div class="shop-list">${items.map(([k,t,d])=>`
      <div class="shop-item"><span class="si-ic">${H.icon(k)}</span><div><b>${t}</b><small>${d}</small><span class="owned">Tienes ${s.boost[k]}</span></div>
      <button class="buy" data-act="buy-${k}" ${s.coins<P?'disabled':''} aria-label="Comprar ${t} por ${P} monedas"><i class="coin"></i>${P}</button></div>`).join('')}
    </div>
    <p style="font-size:14px;margin:0">Ganas monedas al terminar cada carrete y cada nivel.</p>`},
  help:()=>`
    <button class="icon-btn x" data-act="close" aria-label="Cerrar">${H.icon('close')}</button>
    <h2>Cómo jugar</h2>
    <ol class="steps">
      <li>Toca un carrete de la fila de arriba de la caja para ponerlo en un hueco.</li>
      <li>Cada carrete jala los puntos de su color que están en la orilla de abajo del bordado.</li>
      <li>Cuando un carrete se vacía, se va y libera su hueco.</li>
      <li>Deshaz todo el dibujo sin llenar los huecos. Si te atoras, usa las ayudas.</li>
    </ol>
    <button class="btn btn-primary" data-act="close">Entendido</button>`,
};
function render(){
  const top=stack[stack.length-1],ov=$('#overlay'),panel=$('#panel');
  if(!top){ov.classList.remove('open');ov.setAttribute('aria-hidden','true');panel.classList.remove('in');return}
  panel.innerHTML=panels[top.name](top.data||{});
  panel.classList.remove('in');void panel.offsetWidth;panel.classList.add('in');
  ov.classList.add('open');ov.setAttribute('aria-hidden','false');
  if(top.name==='win'){
    const c=$('#winThumb');if(c&&H.game.level())thumb(c,H.game.level().cfg.design);
    panel.querySelectorAll('.win-stars .ic').forEach((el,i)=>setTimeout(()=>{el.classList.add('show');if(el.classList.contains('on'))H.audio.sfx('coin')},250+i*220));
  }
  const first=panel.querySelector('.btn');if(first)first.focus({preventScroll:true});
}
function open(name,data){stack.push({name,data});H.audio.sfx('open');render()}
function close(){
  const top=stack.pop();
  render();
  if(top&&top.data&&top.data.resumeGame&&!stack.length)H.game.resume();
  if(top&&top.name==='settings'&&!stack.length&&screen==='game'&&H.game.state()==='paused')H.game.resume();
}
function closeAll(){stack=[];render();fx.stop()}
const isOpen=n=>stack.some(s=>s.name===n);

// ---------- confetti (win) ----------
const fx=(()=>{let cv,cx,ps=[],on=false;
  function start(){cv=$('#fx');cx=cv.getContext('2d');const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);
    cv.width=r.width*d;cv.height=r.height*d;cx.setTransform(d,0,0,d,0,0);
    const cols=Object.values(H.PAL);ps=[];
    for(let i=0;i<110;i++)ps.push({x:r.width/2+(Math.random()-.5)*80,y:r.height*.32,vx:(Math.random()-.5)*9,vy:-4-Math.random()*8,
      w:5+Math.random()*6,h:8+Math.random()*8,a:Math.random()*6,va:(Math.random()-.5)*.3,c:cols[i%cols.length],life:1});
    on=true;}
  function frame(dt){if(!on)return;const r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height);let alive=0;
    for(const p of ps){if(p.life<=0)continue;p.vy+=.25*dt/16;p.vx*=.99;p.x+=p.vx*dt/16;p.y+=p.vy*dt/16;p.a+=p.va;if(p.y>r.height*.75)p.life-=dt/700;
      if(p.y>r.height+20)p.life=0;if(p.life<=0)continue;alive++;
      cx.save();cx.globalAlpha=Math.min(1,p.life);cx.translate(p.x,p.y);cx.rotate(p.a);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.a*2)));cx.restore()}
    if(!alive)stop();}
  function stop(){on=false;if(cx){const r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height)}}
  return {start,frame,stop};
})();

// ---------- game events ----------
function onWin(r){
  const reward=10+r.stars*5;
  H.save.addCoins(reward);
  const unlockedNew=H.save.complete(r.n,r.stars);
  H.audio.sfx('win');H.haptic([20,40,20]);
  open('win',{...r,reward,unlockedNew});
  fx.start();refresh();
}
function onLose(){H.audio.sfx('lose');H.haptic(60);open('lose')}

// ---------- actions ----------
const act={
  continue:()=>playLevel(S().unlocked),
  map:()=>go('map'),
  menu:()=>go('menu'),
  shop:()=>open('shop'),
  settings:()=>{if(screen==='game')H.game.pause();open('settings')},
  help:()=>open('help'),
  close:()=>close(),
  'sheet-close':()=>closeSheet(),
  'play-selected':()=>{if(selected)playLevel(selected)},
  pause:()=>{if(H.game.pause())open('pause')},
  resume:()=>{closeAll();H.game.resume()},
  restart:()=>{const L=H.game.level();if(L)playLevel(L.n)},
  next:()=>{const L=H.game.level();if(L)playLevel(L.n+1)},
  tomap:()=>{const n=H.game.level()?.n;closeAll();curtain(()=>go('map',{animate:true,focus:S().unlocked>n?S().unlocked:n}))},
  revive:()=>{if(H.game.continueWithSlot()){closeAll();refresh()}else refresh()},
  'boost-slot':()=>{H.game.boost('slot');refresh()},
  'boost-needle':()=>{H.game.boost('needle');refresh()},
  'boost-shuffle':()=>{H.game.boost('shuffle');refresh()},
  'toggle-vibrate':(el)=>{const st=S().settings;st.vibrate=!st.vibrate;H.save.write();el.setAttribute('aria-checked',st.vibrate);H.haptic(20)},
  'reset-ask':()=>open('reset'),
  'reset-yes':()=>{H.save.reset();closeAll();go('menu');toast('Progreso borrado')},
};
for(const k of ['slot','needle','shuffle'])act['buy-'+k]=()=>{
  if(!H.save.spend(H.game.BOOST_PRICE)){toast('No tienes monedas suficientes');return}
  S().boost[k]++;H.save.write();H.audio.sfx('coin');render();refresh();
};

function onClick(e){
  H.audio.unlock();
  const node=e.target.closest('.node');if(node){onNode(node);return}
  const sheet=e.target.closest('#sheet');
  if(sheet&&!e.target.closest('.sheet-card')){closeSheet();return}
  const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  const fn=act[el.dataset.act];if(!fn)return;
  if(!/^boost-|^buy-|toggle/.test(el.dataset.act))H.audio.sfx('tap');
  H.haptic(8);fn(el);
}
function onInput(e){
  const t=e.target;if(t.type!=='range')return;
  const v=Number(t.value)/100,st=S().settings;
  if(t.id==='volMusic')st.music=v;if(t.id==='volSfx')st.sfx=v;
  t.style.setProperty('--v',t.value+'%');const o=t.nextElementSibling;if(o)o.textContent=t.value;
  H.audio.apply();
}
function onChange(e){if(e.target.type==='range'){H.save.write();if(e.target.id==='volSfx')H.audio.sfx('pick')}}

// Android Back / browser back. Returns true when handled, false to let the app close.
function back(){
  if(stack.length){
    const top=stack[stack.length-1].name;
    if(top==='win'||top==='lose'){act.tomap();return true}
    if(top==='pause'){act.resume();return true}
    close();return true;
  }
  if(closeSheet())return true;
  if(screen==='game'){act.pause();return true}
  if(screen==='map'){go('menu');return true}
  return false;
}
// Something threw inside the game: never leave a blank screen.
function recover(err){
  console.error('Recuperado de un error:',err);
  try{H.game.stop()}catch(e){}
  stack=[];render();
  go('map');toast('Algo falló en el nivel. Volviste al mapa.');
}

function init(){
  H.paintIcons();
  document.addEventListener('click',onClick);
  document.addEventListener('input',onInput);
  document.addEventListener('change',onChange);
  document.addEventListener('pointerdown',()=>H.audio.unlock(),{once:true});
}

H.ui={init,go,playLevel,refresh,onGameChange,onWin,onLose,toast,back,recover,fx,
  pauseForBackground(){if(screen==='game'&&H.game.pause())open('pause')},
  screen:()=>screen,dialog:()=>stack.length?stack[stack.length-1].name:null};
})(window.Hilo);
