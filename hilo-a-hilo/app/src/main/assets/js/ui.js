/* Hilo a Hilo — screens, dialogs and navigation.
   Rules that keep the player from getting stuck:
   - exactly one screen is active at a time (go());
   - leaving the game always stops it, which cancels pending win/lose timers;
   - every dialog can be closed, and Back always has somewhere to go.
   ES5-style syntax so it also runs on older Android WebViews. */
(function(H){
var $=function(s){return document.querySelector(s)};
var S=function(){return H.save.get()};
var E=function(){return H.economy};
var GIFT=25;
var screen=null,stack=[],selected=null,toastT=null,shopTab='packs',afterWin=null;
function levelN(){var L=H.game.level();return L?L.n:0}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

// ---------- navigation ----------
function go(name,opts){
  if(name!=='game'&&H.game.state()!=='idle')H.game.stop();
  closeSheet(true);
  document.querySelectorAll('.screen').forEach(function(el){el.classList.toggle('active',el.id==='scr-'+name)});
  screen=name;
  try{console.info('HILO pantalla='+name)}catch(e){}   // visible in Android logcat (used by the device test)
  applyWorldTheme(name==='game'&&H.game.level()?H.game.level().w:(name==='map'?H.worldOf(Math.min(300,S().unlocked)).id:1));
  if(name==='map')renderMap(opts||{});
  refresh();
}
function applyWorldTheme(w){var W=H.WORLDS[w-1];var app=$('#app');app.style.setProperty('--world-top',W.top);app.style.setProperty('--world-glow',W.glow);app.style.setProperty('--world-accent',W.accent)}
// Screen-to-screen cover. Starts the work right away (no fixed wait) and
// lifts on the next frame, so there is never a black or empty frame between screens.
function curtain(fn){
  var c=$('#curtain');c.classList.add('on');
  requestAnimationFrame(function(){try{fn()}finally{requestAnimationFrame(function(){c.classList.remove('on')})}});
}
// The only way into a level. Returns false (and says why) if it can't start.
function playLevel(n){
  n=Number(n);
  if(!H.save.isUnlocked(n)){toast(n>300?'Completaste los 300 niveles':'Completa el nivel '+(n-1)+' para desbloquear el nivel '+n);H.audio.sfx('locked');return false}
  closeAll();
  loadLevel(n);
  return true;
}
// Level loading. The work is split into steps (game.prepareSteps) and run in
// slices of at most 12 ms per frame, so the screen keeps animating. The loading
// card only appears if it takes long enough to be noticed (no fixed waits).
var LOADER_AFTER=250,loadToken=0,loading=null;
function loadLevel(n){
  var token=++loadToken,c=$('#curtain'),t0=performance.now(),steps,total=0,done=0,i=0,shown=false;
  c.classList.add('on');c.classList.remove('show-card','failed');setLoadProgress(0,'Abriendo el bordado');
  $('#clTitle').textContent='Nivel '+n;$('#clName').textContent=H.level(n)?H.level(n).name:'';
  loading={n:n};
  try{steps=H.game.prepareSteps(n)}catch(err){return loadFailed(n,err)}
  steps.forEach(function(s){total+=s.weight});
  function slice(){
    if(token!==loadToken)return;                 // cancelled (Back) or replaced
    var t=performance.now();
    while(i<steps.length&&performance.now()-t<12){
      try{steps[i].run()}catch(err){return loadFailed(n,err)}
      done+=steps[i].weight;i++;
    }
    var label=i<steps.length?steps[i].label:'¡Listo!';
    setLoadProgress(total?done/total:1,label);
    if(!shown&&performance.now()-t0>LOADER_AFTER){shown=true;c.classList.add('show-card')}
    if(i<steps.length){requestAnimationFrame(slice);return}
    loading=null;
    go('game');
    var L=H.game.level();
    $('#gLevel').textContent='Nivel '+n;$('#gName').textContent=L.name;
    refresh();
    requestAnimationFrame(function(){if(token===loadToken)c.classList.remove('on','show-card')});
    if(!S().seenHelp){S().seenHelp=true;H.save.write();H.game.pause();open('help',{resumeGame:true})}
    else if(L.intro&&!S().seenIntro[L.intro]){S().seenIntro[L.intro]=true;H.save.write();H.game.pause();open('intro',{key:L.intro,resumeGame:true})}
  }
  requestAnimationFrame(slice);
}
function setLoadProgress(f,label){
  var pct=Math.round(f*100);
  $('#clBar').style.width=pct+'%';$('#clPct').textContent=pct+' %';$('#clMsg').textContent=label;
  $('#curtain').setAttribute('aria-valuenow',pct);
}
function loadFailed(n,err){
  console.error('No se pudo preparar el nivel',n,err);
  loading={n:n,failed:true};
  try{H.game.stop()}catch(e){}
  var c=$('#curtain');c.classList.add('on','show-card','failed');
  $('#clErrText').textContent='No se pudo preparar el nivel '+n+'. Tu progreso está a salvo.';
  H.audio.sfx('error');
}
function cancelLoading(toMap){
  loadToken++;var was=loading;loading=null;
  var c=$('#curtain');c.classList.remove('on','show-card','failed');
  if(toMap){go('map',{focus:was&&was.n})}
}

// ---------- shared refresh ----------
function refresh(){
  var s=S(),eco=E();
  document.querySelectorAll('[data-coins]').forEach(function(el){el.textContent=s.coins});
  var cont=Math.min(300,s.unlocked);
  document.querySelectorAll('[data-continue]').forEach(function(el){el.textContent=H.save.isCompleted(300)?'Todos completados':'Nivel '+cont});
  document.querySelectorAll('[data-map-play]').forEach(function(el){el.textContent='Jugar nivel '+cont});
  document.querySelectorAll('[data-gift-dot]').forEach(function(el){el.hidden=!(H.save.giftReady())});
  var claimable=eco.dailyToday().some(function(d){return d.done&&!d.claimed})||eco.pendingChests().length>0;
  document.querySelectorAll('[data-daily-dot]').forEach(function(el){el.hidden=!claimable});
  document.querySelectorAll('[data-event]').forEach(function(el){el.hidden=!eco.weekend()});
  document.querySelectorAll('[data-world-progress]').forEach(function(el){el.textContent=H.save.totalStars()+' / 900 estrellas'});
  document.querySelectorAll('[data-boost]').forEach(function(el){var k=el.dataset.boost,c=s.boost[k];
    el.innerHTML=c>0?String(c):'<i class="coin"></i>'+eco.BOOSTS[k].price});
  var nb=$('#bNeedle');if(nb)nb.classList.toggle('on',H.game.needle());
  var sc=$('#bScissors');if(sc)sc.classList.toggle('off',!H.game.hasObstacles());
  var pct=Math.round(H.game.progress()*100),bar=$('#gBar');
  if(bar){bar.style.width=pct+'%';bar.parentElement.setAttribute('aria-valuenow',pct)}
  var gp=$('#gPct');if(gp)gp.textContent=pct+' %';
  renderGoals();
}
function renderGoals(){
  var el=$('#gGoals'),g=H.game.goals();if(!el||!g)return;
  var h='<span class="goal g-teal" title="Ovillos por usar">'+H.icon('yarn')+'<b>'+g.spools+'</b><small>ovillos</small></span>'+
    '<span class="goal">'+H.icon('target')+'<b>'+g.stitches+'</b><small>puntadas</small></span>';
  if(H.game.level().goals.knots)h+='<span class="goal g-coral'+(g.knots?'':' done')+'">'+H.icon('knot')+'<b>'+g.knots+'</b><small>nudos</small></span>';
  if(H.game.level().goals.buttons)h+='<span class="goal g-gold'+(g.buttons?'':' done')+'">'+H.icon('button')+'<b>'+g.buttons+'</b><small>botones</small></span>';
  el.innerHTML=h;
}
var lastCoins=null;
function bumpCoins(){document.querySelectorAll('.screen.active .coins').forEach(function(el){el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')})}
function onGameChange(){var c=S().coins;if(lastCoins!=null&&c>lastCoins)bumpCoins();lastCoins=c;refresh()}
function toast(msg){var t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show')},2100)}

// ---------- drawing helpers ----------
function thumb(canvas,rows){
  canvas.width=rows[0].length;canvas.height=rows.length;
  var c=canvas.getContext('2d');
  rows.forEach(function(row,r){row.split('').forEach(function(k,x){c.fillStyle=k==='#'?'#e6cfa8':k==='*'?'#3a3373':H.PAL[k];c.fillRect(x,r,1,1)})});
}
function starsHTML(n,cls,id){var h='';for(var i=0;i<3;i++)h+=H.icon('star',i<n?'on':'');return '<span class="'+(cls||'stars')+'"'+(id?' id="'+id+'"':'')+'>'+h+'</span>'}
var KIND_ICON={reward:'gem',hard:'bolt',boss:'crown'};

// ---------- map: 300 levels in ten world sections ----------
var GAP=108,PAD=70,HEAD=150;
function nodeX(n,width){var amp=Math.min(104,width/2-64);return width/2+Math.sin(n*.95)*amp}
function renderMap(opts){
  var s=S(),inner=$('#mapInner'),scroller=$('#mapScroll');
  var cur=Math.min(300,s.unlocked),width=Math.max(280,Math.min(440,scroller.clientWidth||360));
  var frag=document.createDocumentFragment(),ns='http://www.w3.org/2000/svg';
  for(var w=10;w>=1;w--){
    var W=H.WORLDS[w-1],first=(w-1)*30+1,last=w*30,secH=HEAD+PAD*2+29*GAP;
    var sec=document.createElement('section');sec.className='world'+(cur<first?' world-locked':'');sec.dataset.world=w;
    sec.style.height=secH+'px';sec.style.setProperty('--wa',W.accent);sec.style.setProperty('--wg',W.glow);
    var y=function(n){return secH-PAD-((n-first)*GAP)};
    // road through the nodes, continuing to the neighbour worlds at the edges
    var pts=[{x:(nodeX(first,width)+nodeX(first-1,width))/2,y:secH}];
    for(var n=first;n<=last;n++)pts.push({x:nodeX(n,width),y:y(n)});
    pts.push({x:(nodeX(last,width)+nodeX(last+1,width))/2,y:HEAD-10});
    var seg=function(a,b){var d='M'+pts[a].x+','+pts[a].y;for(var i=a+1;i<=b;i++){var p=pts[i-1],q=pts[i],my=(p.y+q.y)/2;d+=' C'+p.x+','+my+' '+q.x+','+my+' '+q.x+','+q.y}return d};
    var svg=document.createElementNS(ns,'svg');
    var path=function(d,stroke,wd,dash,op){var p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',stroke);
      p.setAttribute('stroke-width',wd);p.setAttribute('stroke-linecap','round');if(dash)p.setAttribute('stroke-dasharray',dash);if(op)p.setAttribute('opacity',op);svg.appendChild(p)};
    path(seg(0,pts.length-1),'#0E0B2A',18,null,.55);path(seg(0,pts.length-1),'#3A3480',12);path(seg(0,pts.length-1),'rgba(255,255,255,.28)',3,'2 12');
    var reach=Math.min(Math.max(cur,first)-first+1,pts.length-1);
    if(cur>first){var upto=cur>last?pts.length-1:reach;path(seg(0,upto),'rgba(255,211,78,.28)',22);path(seg(0,upto),'#FFD34E',10);path(seg(0,upto),'#FFF0B3',3,'14 10')}
    sec.appendChild(svg);
    // world header card
    var stars=0;for(n=first;n<=last;n++)stars+=H.save.stars(n);
    var done=!!s.best[last],claimed=!!s.claimed.world[w];
    var head=document.createElement('div');head.className='world-head';
    head.innerHTML='<span class="wh-ic">'+H.icon(W.icon)+'</span><div class="wh-txt"><small>Mundo '+w+' · niveles '+first+'–'+last+'</small><b>'+esc(W.name)+'</b>'+
      '<span class="wh-stars">'+H.icon('star','on')+stars+' / 90</span></div>'+
      '<span class="wh-chest'+(done?(claimed?' opened':' ready'):'')+'" title="Cofre del mundo">'+H.icon('chest')+'</span>';
    sec.appendChild(head);
    for(n=first;n<=last;n++){
      var st=n<cur||H.save.isCompleted(n)?'done':n===cur?'current':'locked';
      if(n===cur&&H.save.isCompleted(n))st='done';
      var L=H.level(n),b=document.createElement('button');
      b.className='node '+st+(L.kind!=='normal'?' k-'+L.kind:'');b.dataset.level=n;
      b.style.left=nodeX(n,width)+'px';b.style.top=y(n)+'px';
      b.innerHTML='<span class="face"></span><span class="num">'+n+'</span>'+
        (st==='locked'?'<span class="lock">'+H.icon('lock')+'</span>':'')+
        (st==='done'?starsHTML(H.save.stars(n),'mini'):'')+
        (L.kind!=='normal'?'<span class="kind">'+H.icon(KIND_ICON[L.kind])+'</span>':'');
      b.setAttribute('aria-label','Nivel '+n+(L.kind!=='normal'?', '+H.KIND[L.kind]:'')+(st==='locked'?', bloqueado':st==='done'?', completado con '+H.save.stars(n)+' estrellas':', disponible'));
      sec.appendChild(b);
      if(n===cur&&st==='current'){var left=nodeX(n,width)>width/2,pk=document.createElement('div');
        pk.className='peek'+(left?' left':'');pk.style.left=(left?nodeX(n,width)-66:nodeX(n,width)+66)+'px';pk.style.top=y(n)+'px';
        var c=document.createElement('canvas');thumb(c,L.rows);pk.appendChild(c);
        var t=document.createElement('span');t.innerHTML='<small>Siguiente</small>';t.appendChild(document.createTextNode(L.name));pk.appendChild(t);sec.appendChild(pk)}
    }
    frag.appendChild(sec);
  }
  inner.style.width=width+'px';
  while(inner.firstChild)inner.removeChild(inner.firstChild);
  inner.appendChild(frag);
  var focus=opts.focus||cur,node=inner.querySelector('.node[data-level="'+focus+'"]');
  if(node){var target=Math.max(0,node.offsetTop+node.parentNode.offsetTop-scroller.clientHeight*.6);
    if(opts.animate){scroller.scrollTop=target+GAP*1.3;requestAnimationFrame(function(){smoothScroll(scroller,target)})}else scroller.scrollTop=target}
}
function smoothScroll(el,to){var from=el.scrollTop,t0=performance.now(),dur=650;(function step(t){var k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.scrollTop=from+(to-from)*e;if(k<1)requestAnimationFrame(step)})(t0)}
function onNode(btn){
  var n=Number(btn.dataset.level);
  if(!H.save.isUnlocked(n)){
    btn.classList.remove('shake');void btn.offsetWidth;btn.classList.add('shake');
    H.audio.sfx('locked');H.haptic(40);toast('Completa el nivel '+(n-1)+' para desbloquear este nivel');return;
  }
  H.audio.sfx('select');H.haptic(12);
  document.querySelectorAll('.node.selected').forEach(function(x){x.classList.remove('selected')});
  void btn.offsetWidth;btn.classList.add('selected');
  var r=document.createElement('span');r.className='ring-burst';r.style.left=btn.style.left;r.style.top=btn.style.top;
  btn.parentNode.appendChild(r);setTimeout(function(){if(r.parentNode)r.parentNode.removeChild(r)},600);
  setTimeout(function(){openSheet(n)},160);
}
function openSheet(n){
  selected=n;var L=H.level(n),W=H.worldOf(n),done=H.save.isCompleted(n);
  thumb($('#sheetThumb'),L.rows);
  $('#sheetChapter').textContent='Mundo '+W.id+' · '+W.name;
  $('#sheetTitle').textContent='Nivel '+n;
  $('#sheetName').textContent=L.name;
  $('#sheetStars').outerHTML=starsHTML(H.save.stars(n),'stars','sheetStars');
  $('#sheetDiff').textContent=H.difficulty(n);
  var k=$('#sheetKind');k.hidden=L.kind==='normal';k.textContent=H.KIND[L.kind]||'';k.className='chip chip-kind k-'+L.kind;
  var g='<span>'+H.icon('yarn')+L.moves+' ovillos</span><span>'+H.icon('slot')+L.slots+' huecos</span>';
  if(L.goals.knots)g+='<span>'+H.icon('knot')+L.goals.knots+' nudos</span>';
  if(L.goals.buttons)g+='<span>'+H.icon('button')+L.goals.buttons+' botones</span>';
  g+='<span class="sg-coins"><i class="coin"></i>'+(S().paid[n]?'Cobrado':'+'+L.coins)+'</span>';
  $('#sheetGoals').innerHTML=g;
  $('#sheetPlay').textContent=done?'Jugar otra vez':'Jugar';
  $('#sheet').classList.add('open');$('#sheet').setAttribute('aria-hidden','false');
}
function closeSheet(silent){var s=$('#sheet');if(!s.classList.contains('open'))return false;s.classList.remove('open');s.setAttribute('aria-hidden','true');selected=null;if(!silent)H.audio.sfx('tap');return true}

// ---------- dialogs ----------
function boostRow(k,owned){var b=E().BOOSTS[k];return '<span class="mini-boost '+b.tone+'">'+H.icon(b.icon)+(owned!=null?'<b>×'+owned+'</b>':'')+'</span>'}
var panels={
  pause:function(){return ''+
    '<div class="ribbon">Pausa</div>'+
    '<p>Nivel '+levelN()+' · '+Math.round(H.game.progress()*100)+' % deshecho</p>'+
    '<div class="actions">'+
      '<button class="btn btn-coral btn-lg" data-act="resume">'+H.icon('play')+'Continuar</button>'+
      '<div class="btn-row"><button class="btn btn-purple" data-act="restart">'+H.icon('restart')+'Repetir</button><button class="btn btn-purple" data-act="settings">'+H.icon('gear')+'Ajustes</button></div>'+
      '<button class="btn btn-soft" data-act="tomap">'+H.icon('map')+'Volver al mapa</button>'+
    '</div>'},
  win:function(d){var r=d.reward,lines='';
    if(r.first)lines+='<li><span>Primera vez</span><b>+'+r.base+'</b></li>';
    if(r.event)lines+='<li class="ev"><span>Fin de semana ×2</span><b>incluido</b></li>';
    if(r.newStars)lines+='<li><span>'+r.newStars+(r.newStars===1?' estrella nueva':' estrellas nuevas')+'</span><b>+'+r.starCoins+'</b></li>';
    if(!r.total)lines+='<li class="muted"><span>Ya cobraste este nivel con estas estrellas</span><b>0</b></li>';
    return ''+
    '<div class="ribbon">¡Nivel '+d.n+' completado!</div>'+
    '<div class="win-stage"><span class="rays"></span>'+
      '<div class="win-stars">'+[0,1,2].map(function(i){return H.icon('star',i<d.stars?'on':'')}).join('')+'</div>'+
      '<div class="win-thumb-wrap"><canvas class="win-thumb" id="winThumb"></canvas></div></div>'+
    '<p style="margin-bottom:8px">'+esc(d.name)+' · '+d.stars+(d.stars===1?' estrella':' estrellas')+(d.boostsUsed?'':' · sin potenciadores')+'</p>'+
    (r.unlockedNew&&d.n<300?'<div class="new-level">'+H.icon('star')+'Nivel '+(d.n+1)+' desbloqueado</div><br>':'')+
    '<ul class="breakdown">'+lines+'</ul>'+
    '<div class="reward"><i class="coin"></i><span id="winCoins">+0</span></div>'+
    (d.chests?'<div class="chest-note">'+H.icon('chest')+(d.chests===1?'¡Tienes un cofre por abrir!':'¡Tienes '+d.chests+' cofres por abrir!')+'</div>':'')+
    '<div class="actions">'+
      (d.n<300?'<button class="btn btn-coral btn-lg" data-act="next">Continuar'+H.icon('next')+'</button>':'<button class="btn btn-coral btn-lg" data-act="tomap">¡Terminaste los 300 niveles!</button>')+
      '<div class="btn-row"><button class="btn btn-purple" data-act="restart">'+H.icon('restart')+'Repetir</button><button class="btn btn-soft" data-act="tomap">'+H.icon('map')+'Mapa</button></div>'+
    '</div>'},
  lose:function(d){d=d||{};var s=S(),eco=E(),slotOk=H.game.canAddSlot(),undoOk=H.game.canUndo();
    var slotTxt=s.boost.slot>0?s.boost.slot+' disponibles':eco.BOOSTS.slot.price+' monedas',undoTxt=s.boost.undo>0?s.boost.undo+' disponibles':eco.BOOSTS.undo.price+' monedas';
    return ''+
    '<div class="ribbon slate">'+(d.reason==='nospools'?'Sin ovillos útiles':'Huecos llenos')+'</div>'+
    '<div class="badge-ic slate pop">'+H.icon('slot')+'</div>'+
    '<p>'+(d.reason==='nospools'?'No queda ningún ovillo que puedas usar y el bordado no está terminado.':'Todos los huecos están ocupados y ningún ovillo puede jalar las puntadas de abajo.')+
      (d.left?' Faltaban <b>'+d.left+'</b> puntadas.':'')+' Tu progreso del mapa está a salvo.</p>'+
    '<div class="actions">'+
      '<button class="btn btn-coral btn-lg" data-act="restart">'+H.icon('restart')+'Reintentar</button>'+
      '<div class="btn-row">'+
        '<button class="btn btn-purple" data-act="revive-slot" '+(slotOk&&(s.boost.slot>0||s.coins>=eco.BOOSTS.slot.price)?'':'disabled')+'>'+H.icon('slot')+'<span>Hueco<small>'+slotTxt+'</small></span></button>'+
        '<button class="btn btn-purple" data-act="revive-undo" '+(undoOk&&(s.boost.undo>0||s.coins>=eco.BOOSTS.undo.price)?'':'disabled')+'>'+H.icon('undo')+'<span>Deshacer<small>'+undoTxt+'</small></span></button>'+
      '</div>'+
      '<div class="btn-row"><button class="btn btn-soft" data-act="tomap">'+H.icon('map')+'Mapa</button><button class="btn btn-soft" data-act="tomenu">'+H.icon('home')+'Menú</button></div>'+
    '</div>'},
  settings:function(){var st=S().settings,m=Math.round(st.music*100),f=Math.round(st.sfx*100);return ''+
    '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button>'+
    '<h2>Ajustes</h2>'+
    '<div class="setting"><span class="s-ic">'+H.icon('music')+'</span><label id="musLbl">Música</label><button class="switch" role="switch" aria-labelledby="musLbl" aria-checked="'+st.musicOn+'" data-act="toggle-music"></button></div>'+
    '<div class="setting sub"><label for="volMusic">Volumen</label><input id="volMusic" type="range" min="0" max="100" step="5" value="'+m+'" style="--v:'+m+'%" '+(st.musicOn?'':'disabled')+'><output for="volMusic">'+m+'</output></div>'+
    '<div class="setting"><span class="s-ic">'+H.icon('sound')+'</span><label for="volSfx">Efectos</label><input id="volSfx" type="range" min="0" max="100" step="5" value="'+f+'" style="--v:'+f+'%"><output for="volSfx">'+f+'</output></div>'+
    '<div class="setting"><span class="s-ic">'+H.icon('vibrate')+'</span><label id="vibLbl">Vibración</label><button class="switch" role="switch" aria-labelledby="vibLbl" aria-checked="'+st.vibrate+'" data-act="toggle-vibrate"></button></div>'+
    '<div class="actions"><button class="btn btn-purple" data-act="help">'+H.icon('help')+'Cómo jugar</button><button class="link-btn" data-act="reset-ask">Borrar mi progreso</button></div>'},
  reset:function(){return ''+
    '<div class="badge-ic coral pop">'+H.icon('restart')+'</div><h2>¿Borrar progreso?</h2>'+
    '<p>Se pierden los niveles desbloqueados, las estrellas, las monedas y las ayudas. Tus compras con dinero real y tus marcos se conservan.</p>'+
    '<div class="actions"><button class="btn btn-coral" data-act="reset-yes">Sí, borrar todo</button><button class="btn btn-soft" data-act="close">Cancelar</button></div>'},
  shop:function(){var s=S(),eco=E();
    var tabs='<div class="tabs" role="tablist">'+[['packs','Paquetes'],['boosts','Potenciadores'],['frames','Marcos']].map(function(t){return '<button role="tab" class="tab'+(shopTab===t[0]?' on':'')+'" aria-selected="'+(shopTab===t[0])+'" data-act="tab-'+t[0]+'">'+t[1]+'</button>'}).join('')+'</div>';
    var body='';
    if(shopTab==='packs'){
      var bst=H.billing.state(),msg=H.billing.message();
      body+=(msg?'<div class="billing-note">'+H.icon('help')+'<span>'+esc(msg)+'</span></div>':'');
      body+=eco.PRODUCTS.map(function(p){
        var price=H.billing.price(p.id),owned=p.type==='nonconsumable'&&s.iap.owned[p.id];
        var contents=p.coins?'<span class="pc-coins"><i class="coin"></i>'+p.coins.toLocaleString('es')+'</span>':'';
        if(p.boosts)contents+='<span class="pc-boosts">'+Object.keys(p.boosts).map(function(k){return boostRow(k,p.boosts[k])}).join('')+'</span>';
        if(p.frames)contents+='<span class="pc-frames">'+p.frames.map(function(f){var F=eco.FRAMES[f];return '<i class="swatch" style="background:linear-gradient(135deg,'+F.a+','+F.b+','+F.c+')"></i>'+F.name}).join(' · ')+'</span>';
        var btn=owned?'<span class="owned-tag">'+H.icon('check')+'Comprado</span>':
          '<button class="buy money" data-act="iap" data-id="'+p.id+'" '+(bst==='ready'&&price?'':'disabled')+'>'+(price?esc(price):'No disponible')+'</button>';
        return '<div class="pack p-'+p.tone+'"><div class="pack-head"><b>'+p.name+'</b>'+(p.type==='nonconsumable'?'<small>Compra única</small>':'')+'</div><div class="pack-body">'+contents+'</div>'+btn+'</div>';
      }).join('');
      body+='<button class="link-btn" data-act="restore">'+H.icon('refresh')+'Restaurar compras</button>';
    }else if(shopTab==='boosts'){
      body+='<div class="shop-list">'+Object.keys(eco.BOOSTS).map(function(k){var b=eco.BOOSTS[k];return ''+
        '<div class="shop-item"><span class="si-ic '+b.tone+'">'+H.icon(b.icon)+'</span><div class="si-txt"><b>'+b.name+'</b><small>'+b.desc+'</small><span class="owned">Tienes '+s.boost[k]+'</span></div>'+
        '<button class="buy" data-act="buy-boost" data-id="'+k+'" '+(s.coins<b.price?'disabled':'')+' aria-label="Comprar '+b.name+' por '+b.price+' monedas"><i class="coin"></i>'+b.price+'</button></div>'}).join('')+'</div>';
    }else{
      body+='<div class="frames">'+Object.keys(eco.FRAMES).map(function(id){var F=eco.FRAMES[id],own=s.frames.owned[id],eq=s.frames.equipped===id;
        var act=eq?'<span class="owned-tag">'+H.icon('check')+'Puesto</span>':own?'<button class="buy teal" data-act="equip-frame" data-id="'+id+'">Usar</button>':
          F.premium?'<span class="fr-note">En Marcos Premium</span>':'<button class="buy" data-act="buy-frame" data-id="'+id+'" '+(s.coins<F.price?'disabled':'')+'><i class="coin"></i>'+F.price+'</button>';
        return '<div class="frame-card'+(eq?' eq':'')+'"><i class="frame-prev" style="background:linear-gradient(180deg,'+F.a+','+F.b+' 55%,'+F.c+')"><i></i></i><b>'+F.name+'</b>'+act+'</div>'}).join('')+'</div>';
    }
    return '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button>'+
      '<h2>Tienda</h2><div class="shop-wallet"><div class="coins"><i class="coin"></i><b data-coins>'+s.coins+'</b></div></div>'+tabs+'<div class="tab-body">'+body+'</div>'},
  confirm:function(d){var b=d.kind==='frame'?E().FRAMES[d.id]:E().BOOSTS[d.id];
    return '<div class="badge-ic '+(d.kind==='frame'?'':b.tone.slice(2))+' pop">'+H.icon(d.kind==='frame'?'frame':b.icon)+'</div>'+
    '<h2>¿Comprar '+b.name+'?</h2><p>'+(d.kind==='frame'?'Un marco nuevo para el bastidor de todos los niveles.':b.desc)+'</p>'+
    '<div class="confirm-price"><i class="coin"></i>'+b.price+'</div>'+
    '<div class="actions"><button class="btn btn-gold" data-act="confirm-buy">Comprar</button><button class="btn btn-soft" data-act="close">Cancelar</button></div>'},
  reward:function(d){return ''+
    '<div class="ribbon">'+esc(d.title)+'</div>'+
    '<div class="win-stage" style="height:120px"><span class="rays"></span><div class="badge-ic '+(d.color||'')+' pop">'+H.icon(d.icon)+'</div></div>'+
    '<p>'+d.text+'</p>'+(d.items?'<div class="reward-items">'+d.items+'</div>':'')+
    '<div class="actions"><button class="btn btn-coral" data-act="'+(d.then||'close')+'">¡Genial!</button></div>'},
  chest:function(d){var ch=d.chest,items='<span class="pc-coins"><i class="coin"></i>'+ch.coins+'</span>'+Object.keys(ch.boosts).map(function(k){return boostRow(k,ch.boosts[k])}).join('');
    return '<div class="ribbon">'+esc(ch.title)+'</div>'+
    '<div class="win-stage" style="height:130px"><span class="rays"></span><div class="badge-ic gold pop chest-ic">'+H.icon('chest')+'</div></div>'+
    '<p>'+(ch.kind==='world'?'Terminaste el mundo '+ch.id+'. Este cofre es tuyo.':'Juntaste '+ch.id+' estrellas. Este cofre es tuyo.')+'</p>'+
    '<div class="reward-items">'+items+'</div>'+
    '<div class="actions"><button class="btn btn-gold btn-lg" data-act="open-chest">Abrir cofre</button></div>'},
  daily:function(){var eco=E(),ready=H.save.giftReady(),goals=eco.dailyToday(),chests=eco.pendingChests(),sc=eco.nextStarChest();
    return '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button>'+
    '<h2>Objetivos</h2>'+
    '<div class="gift"><span class="si-ic">'+H.icon('gift')+'</span><div class="si-txt"><b>Regalo diario</b><small>'+(ready?GIFT+' monedas gratis, una vez al día.':'Vuelve mañana por otro regalo.')+'</small></div>'+
      '<button class="buy teal" data-act="gift" '+(ready?'':'disabled')+'>'+(ready?'Abrir':'Listo')+'</button></div>'+
    '<p class="eyebrow-l">Hoy · se renuevan a medianoche</p>'+
    '<div class="daily-list">'+goals.map(function(g){return '<div class="daily-item'+(g.claimed?' claimed':'')+'"><div class="di-txt"><b>'+g.text+'</b><div class="di-bar"><i style="width:'+Math.round(g.prog/g.goal*100)+'%"></i></div><small>'+g.prog+' / '+g.goal+'</small></div>'+
      (g.claimed?'<span class="owned-tag">'+H.icon('check')+'</span>':'<button class="buy" data-act="claim-daily" data-id="'+g.id+'" '+(g.done?'':'disabled')+'><i class="coin"></i>'+g.coins+'</button>')+'</div>'}).join('')+'</div>'+
    '<p class="eyebrow-l">Cofres</p>'+
    (chests.length?chests.map(function(c,i){return '<div class="daily-item"><span class="si-ic t-gold">'+H.icon('chest')+'</span><div class="di-txt"><b>'+esc(c.title)+'</b><small>Listo para abrir</small></div><button class="buy" data-act="chest" data-id="'+i+'">Abrir</button></div>'}).join(''):
      '<div class="daily-item"><span class="si-ic t-gold">'+H.icon('star')+'</span><div class="di-txt"><b>Próximo cofre de estrellas</b><div class="di-bar"><i style="width:'+Math.round((sc.have%eco.STAR_STEP)/eco.STAR_STEP*100)+'%"></i></div><small>'+sc.have+' / '+sc.next+' estrellas</small></div></div>')},
  intro:function(d){var it=H.INTRO[d.key];return ''+
    '<div class="ribbon">Nuevo: '+it.title+'</div>'+
    '<div class="badge-ic teal pop">'+H.icon(it.icon)+'</div><p>'+it.text+'</p>'+
    '<button class="btn btn-coral" data-act="close">¡A jugar!</button>'},
  help:function(){return ''+
    '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button><h2>Cómo jugar</h2>'+
    '<ol class="steps">'+
      '<li>Toca un ovillo de la fila de arriba de la caja para ponerlo en un hueco.</li>'+
      '<li>Cada ovillo jala las puntadas de su color que están en la orilla de abajo del bordado (marcada en turquesa).</li>'+
      '<li>El número de cada ovillo es el hilo que trae. En el hueco, el anillo de color muestra cuánto le queda; cuando termina su hilo, se va y libera su hueco.</li>'+
      '<li>Piensa antes de tocar: si los huecos se llenan con ovillos que no pueden jalar nada, pierdes.</li>'+
      '<li>Deshaz todo el bordado sin llenar los huecos. Si te atoras, usa los potenciadores de abajo.</li>'+
    '</ol><button class="btn btn-coral" data-act="close">Entendido</button>'},
};
var RIBBON={pause:1,win:1,lose:1,reward:1,chest:1,intro:1};
function render(){
  var top=stack[stack.length-1],ov=$('#overlay'),panel=$('#panel');
  if(!top){ov.classList.remove('open');ov.setAttribute('aria-hidden','true');panel.classList.remove('in');return}
  panel.innerHTML=panels[top.name](top.data||{});
  panel.classList.toggle('has-ribbon',!!RIBBON[top.name]);
  panel.classList.toggle('wide',top.name==='shop'||top.name==='daily');
  panel.classList.remove('in');void panel.offsetWidth;panel.classList.add('in');
  ov.classList.add('open');ov.setAttribute('aria-hidden','false');
  if(top.name==='win')animateWin(top.data);
  var first=panel.querySelector('.btn');if(first)first.focus({preventScroll:true});
}
function animateWin(d){
  var c=$('#winThumb');if(c)thumb(c,H.level(d.n).rows);
  $('#panel').querySelectorAll('.win-stars .ic').forEach(function(el,i){setTimeout(function(){el.classList.add('show');if(el.classList.contains('on'))H.audio.sfx('coin')},300+i*240)});
  var out=$('#winCoins'),t0=performance.now()+900;
  (function tick(t){if(!out||!out.isConnected)return;var k=Math.max(0,Math.min(1,(t-t0)/700));out.textContent='+'+Math.round(d.reward.total*k);if(k<1)requestAnimationFrame(tick)})(performance.now());
}
function open(name,data){stack.push({name:name,data:data});H.audio.sfx('open');render()}
function close(){
  var top=stack.pop();render();
  if(top&&top.data&&top.data.resumeGame&&!stack.length)H.game.resume();
  if(top&&top.name==='settings'&&!stack.length&&screen==='game'&&H.game.state()==='paused')H.game.resume();
}
function closeAll(){stack=[];render();fx.stop()}
function flyCoins(fromEl,toSel,count){
  var app=$('#app').getBoundingClientRect(),a=fromEl.getBoundingClientRect(),dest=document.querySelector(toSel);if(!dest)return;var b=dest.getBoundingClientRect();
  for(var i=0;i<(count||5);i++)(function(i){var c=document.createElement('i');c.className='coin fly-coin';
    c.style.left=(a.left-app.left+a.width/2-13)+'px';c.style.top=(a.top-app.top+a.height/2-13)+'px';$('#app').appendChild(c);
    setTimeout(function(){c.style.transform='translate('+(b.left-a.left-a.width/2+20+(i-2)*3)+'px,'+(b.top-a.top-a.height/2+8)+'px) scale(.7)';c.style.opacity='.2'},30+i*70);
    setTimeout(function(){if(c.parentNode)c.parentNode.removeChild(c)},900+i*70)})(i);
}

// ---------- confetti ----------
var fx=(function(){var cv,cx,ps=[],on=false;
  function start(){cv=$('#fx');cx=cv.getContext('2d');var r=cv.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
    cv.width=r.width*d;cv.height=r.height*d;cx.setTransform(d,0,0,d,0,0);
    var cols=['#FF704D','#FFD34E','#37C9E8','#8054D9','#FFFFFF','#A983FF'];ps=[];
    for(var i=0;i<120;i++){var L=i%2===0;ps.push({x:L?-10:r.width+10,y:r.height*.92,vx:(L?1:-1)*(3+Math.random()*6),vy:-11-Math.random()*8,
      w:5+Math.random()*6,h:8+Math.random()*8,a:Math.random()*6,va:(Math.random()-.5)*.3,c:cols[i%cols.length],life:1})}
    on=true}
  function frame(dt){if(!on)return;var r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height);var alive=0;
    for(var i=0;i<ps.length;i++){var p=ps[i];if(p.life<=0)continue;p.vy+=.25*dt/16;p.vx*=.99;p.x+=p.vx*dt/16;p.y+=p.vy*dt/16;p.a+=p.va;if(p.y>r.height*.75)p.life-=dt/700;
      if(p.y>r.height+20)p.life=0;if(p.life<=0)continue;alive++;
      cx.save();cx.globalAlpha=Math.min(1,p.life);cx.translate(p.x,p.y);cx.rotate(p.a);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.a*2)));cx.restore()}
    if(!alive)stop()}
  function stop(){on=false;if(cx){var r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height)}}
  return {start:start,frame:frame,stop:stop};
})();

// ---------- game events ----------
function onWin(r){
  var reward=E().levelWon(r.n,r.stars,r.boostsUsed);
  H.audio.sfx('win');H.haptic([20,40,20]);
  open('win',{n:r.n,stars:r.stars,name:r.name,boostsUsed:r.boostsUsed,reward:reward,chests:E().pendingChests().length});
  fx.start();refresh();
}
function onLose(r){H.audio.sfx('lose');H.haptic(60);open('lose',r||{})}
function showPurchase(p){
  var items='';if(p.coins)items+='<span class="pc-coins"><i class="coin"></i>'+p.coins.toLocaleString('es')+'</span>';
  if(p.boosts)items+=Object.keys(p.boosts).map(function(k){return boostRow(k,p.boosts[k])}).join('');
  if(p.frames)items+='<span class="pc-frames">'+p.frames.length+' marcos nuevos</span>';
  open('reward',{title:'¡Gracias por tu compra!',icon:'gift',color:'gold',text:p.name+' ya está en tu cuenta.',items:items});bumpCoins();
}
// After a win: open waiting chests first, then continue.
function thenChests(next){var ch=E().pendingChests();if(ch.length){afterWin=next;closeAll();open('chest',{chest:ch[0]});return true}return false}

// ---------- actions ----------
var pending=null;
function toolUsed(el,ok){if(!ok||!el)return;el.classList.remove('used');void el.offsetWidth;el.classList.add('used')}
var act={
  'continue':function(){if(H.save.isCompleted(300)&&S().unlocked>=300){go('map');return}playLevel(Math.min(300,S().unlocked))},
  map:function(){go('map')},
  menu:function(){go('menu')},
  shop:function(){open('shop')},
  daily:function(){open('daily')},
  settings:function(){if(screen==='game')H.game.pause();open('settings')},
  help:function(){open('help')},
  close:function(){close()},
  'sheet-close':function(){closeSheet()},
  'play-selected':function(){if(selected)playLevel(selected)},
  pause:function(){if(H.game.pause())open('pause')},
  resume:function(){closeAll();H.game.resume()},
  restart:function(){var n=levelN();if(n)playLevel(n)},
  next:function(){var n=levelN();if(!n)return;if(thenChests(function(){playLevel(n+1)}))return;playLevel(n+1)},
  tomap:function(){var n=levelN();var goMap=function(){closeAll();curtain(function(){go('map',{animate:true,focus:Math.min(300,S().unlocked>n?S().unlocked:n)})})};
    if(stack.length&&stack[stack.length-1].name==='win'&&thenChests(goMap))return;goMap()},
  tomenu:function(){closeAll();curtain(function(){go('menu')})},
  'revive-slot':function(){if(H.game.continueWithSlot()){closeAll();refresh()}else render()},
  'revive-undo':function(){if(H.game.continueWithUndo()){closeAll();refresh()}else render()},
  'boost-slot':function(el){toolUsed(el,H.game.boost('slot'));refresh()},
  'boost-undo':function(el){toolUsed(el,H.game.boost('undo'));refresh()},
  'boost-needle':function(el){toolUsed(el,H.game.boost('needle'));refresh()},
  'boost-shuffle':function(el){toolUsed(el,H.game.boost('shuffle'));refresh()},
  'boost-hint':function(el){toolUsed(el,H.game.boost('hint'));refresh()},
  'boost-scissors':function(el){toolUsed(el,H.game.boost('scissors'));refresh()},
  'toggle-vibrate':function(el){var st=S().settings;st.vibrate=!st.vibrate;H.save.write();el.setAttribute('aria-checked',st.vibrate);H.haptic(20)},
  'toggle-music':function(el){var st=S().settings;st.musicOn=!st.musicOn;H.save.write();el.setAttribute('aria-checked',st.musicOn);var r=$('#volMusic');if(r)r.disabled=!st.musicOn;H.audio.apply()},
  'reset-ask':function(){open('reset')},
  'reset-yes':function(){H.save.reset();closeAll();go('menu');toast('Progreso borrado')},
  'tab-packs':function(){shopTab='packs';render()},'tab-boosts':function(){shopTab='boosts';render()},'tab-frames':function(){shopTab='frames';render()},
  'buy-boost':function(el){var k=el.dataset.id;if(S().coins<E().BOOSTS[k].price){toast('No tienes monedas suficientes');return}pending={kind:'boost',id:k};open('confirm',pending)},
  'buy-frame':function(el){var k=el.dataset.id;if(S().coins<E().FRAMES[k].price){toast('No tienes monedas suficientes');return}pending={kind:'frame',id:k};open('confirm',pending)},
  'equip-frame':function(el){if(E().equipFrame(el.dataset.id)){H.audio.sfx('select');render();toast('Marco puesto')}},
  'confirm-buy':function(){var p=pending;pending=null;if(!p){close();return}
    var ok=p.kind==='frame'?E().buyFrame(p.id):E().buyBoost(p.id);
    if(!ok){close();toast('No tienes monedas suficientes');return}
    H.audio.sfx('purchase');H.haptic(20);stack.pop();refresh();
    var it=p.kind==='frame'?E().FRAMES[p.id]:E().BOOSTS[p.id];
    open('reward',{title:'¡Comprado!',icon:p.kind==='frame'?'frame':it.icon,color:p.kind==='frame'?'':it.tone.slice(2),text:p.kind==='frame'?'Marco '+it.name+' puesto en tu bastidor.':it.name+' agregado. Ahora tienes '+S().boost[p.id]+'.'})},
  iap:function(el){H.billing.buy(el.dataset.id)},
  restore:function(){H.billing.restore()},
  gift:function(el){
    if(!H.save.claimGift(GIFT)){toast('Ya abriste el regalo de hoy');return}
    flyCoins(el,'.screen.active .coins',6);H.audio.sfx('reward');H.haptic([15,30,15]);refresh();
    setTimeout(function(){bumpCoins();open('reward',{title:'Regalo diario',icon:'gift',color:'teal',text:'Recibiste '+GIFT+' monedas. Vuelve mañana por otro regalo.'})},650)},
  'claim-daily':function(el){var c=E().claimDaily(el.dataset.id);if(!c){toast('Todavía no completas este objetivo');return}
    flyCoins(el,'.screen.active .coins',4);H.audio.sfx('reward');refresh();render();toast('+'+c+' monedas')},
  chest:function(el){var ch=E().pendingChests()[Number(el.dataset.id)];if(ch)open('chest',{chest:ch})},
  'open-chest':function(){var top=stack[stack.length-1],ch=top&&top.data&&top.data.chest;
    if(!ch||!E().claimChest(ch)){close();return}
    H.audio.sfx('reward');H.haptic([20,40,20]);fx.start();refresh();
    var items='<span class="pc-coins"><i class="coin"></i>'+ch.coins+'</span>'+Object.keys(ch.boosts).map(function(k){return boostRow(k,ch.boosts[k])}).join('');
    stack.pop();
    var more=E().pendingChests();
    open('reward',{title:'¡Cofre abierto!',icon:'chest',color:'gold',text:'Todo esto ya está en tu cuenta.',items:items,then:more.length?'next-chest':(afterWin?'after-win':'close')})},
  'next-chest':function(){stack.pop();var ch=E().pendingChests();if(ch.length)open('chest',{chest:ch[0]});else if(afterWin)act['after-win']();else render()},
  'after-win':function(){var f=afterWin;afterWin=null;closeAll();if(f)f()},
  'load-retry':function(){var n=loading&&loading.n;cancelLoading(false);if(n)playLevel(n)},
  'load-back':function(){cancelLoading(true)},
};

function onClick(e){
  H.audio.unlock();
  var node=e.target.closest('.node');if(node){onNode(node);return}
  var sheet=e.target.closest('#sheet');if(sheet&&!e.target.closest('.sheet-card')){closeSheet();return}
  var el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  var fn=act[el.dataset.act];if(!fn)return;
  if(!/^boost-|^buy-|toggle|gift|confirm-buy|claim|open-chest|iap/.test(el.dataset.act))H.audio.sfx('tap');
  H.haptic(8);fn(el);
}
function onInput(e){
  var t=e.target;if(t.type!=='range')return;
  var v=Number(t.value)/100,st=S().settings;
  if(t.id==='volMusic')st.music=v;if(t.id==='volSfx')st.sfx=v;
  t.style.setProperty('--v',t.value+'%');var o=t.nextElementSibling;if(o)o.textContent=t.value;
  H.audio.apply();
}
function onChange(e){if(e.target.type==='range'){H.save.write();if(e.target.id==='volSfx')H.audio.sfx('pick')}}

// Android Back / browser back. Returns true when handled, false to let the app close.
function back(){
  if(loading){cancelLoading(true);return true}
  if(stack.length){
    var top=stack[stack.length-1].name;
    if(top==='win'||top==='lose'){act.tomap();return true}
    if(top==='pause'){act.resume();return true}
    if(top==='chest'){act['open-chest']();return true}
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
  stack=[];render();go('map');toast('Algo falló en el nivel. Volviste al mapa.');
}
function init(){
  H.paintIcons();
  document.addEventListener('click',onClick);
  document.addEventListener('input',onInput);
  document.addEventListener('change',onChange);
  document.addEventListener('pointerdown',function(){H.audio.unlock()},{once:true});
  H.billing.subscribe(function(){if(stack.length&&stack[stack.length-1].name==='shop')render()});
  var em=$('#emblemYarn');if(em&&H.game.paintBall)H.game.paintBall(em,'C');
}

H.ui={init:init,go:go,playLevel:playLevel,refresh:refresh,onGameChange:onGameChange,onWin:onWin,onLose:onLose,toast:toast,back:back,recover:recover,fx:fx,showPurchase:showPurchase,
  pauseForBackground:function(){if(screen==='game'&&H.game.pause())open('pause')},
  screen:function(){return screen},dialog:function(){return stack.length?stack[stack.length-1].name:null},
  loading:function(){return loading?{n:loading.n,failed:!!loading.failed}:null}};
})(window.Hilo);
