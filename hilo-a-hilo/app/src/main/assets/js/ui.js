/* Hilo a Hilo — screens, dialogs and navigation.
   Rules that keep the player from getting stuck:
   - exactly one screen is active at a time (go());
   - leaving the game always stops it, which cancels pending win/lose timers;
   - every dialog can be closed, and Back always has somewhere to go.
   Written without ?. / ?? so it also runs on older Android WebViews. */
(function(H){
var $=function(s){return document.querySelector(s)};
var S=function(){return H.save.get()};
var GIFT=25;
var screen=null,stack=[],selected=null,toastT=null;
function levelN(){var L=H.game.level();return L?L.n:0}

// ---------- navigation ----------
function go(name,opts){
  if(name!=='game'&&H.game.state()!=='idle')H.game.stop();
  closeSheet(true);
  document.querySelectorAll('.screen').forEach(function(el){el.classList.toggle('active',el.id==='scr-'+name)});
  screen=name;
  if(name==='map')renderMap(opts||{});
  refresh();
}
function curtain(fn){
  var c=$('#curtain');c.classList.add('on');
  setTimeout(function(){try{fn()}finally{requestAnimationFrame(function(){c.classList.remove('on')})}},200);
}
// The only way into a level. Returns false (and says why) if it can't start.
function playLevel(n){
  n=Number(n);
  if(!H.save.isUnlocked(n)){toast('Completa el nivel '+(n-1)+' para desbloquear el nivel '+n);H.audio.sfx('locked');return false}
  closeAll();
  curtain(function(){
    try{
      H.game.start(n);
      go('game');
      var L=H.game.level();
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
  var s=S();
  document.querySelectorAll('[data-coins]').forEach(function(el){el.textContent=s.coins});
  document.querySelectorAll('[data-continue]').forEach(function(el){el.textContent='Nivel '+s.unlocked});
  document.querySelectorAll('[data-map-play]').forEach(function(el){el.textContent='Jugar nivel '+s.unlocked});
  document.querySelectorAll('[data-gift-dot]').forEach(function(el){el.hidden=!H.save.giftReady()});
  document.querySelectorAll('[data-boost]').forEach(function(el){var k=el.dataset.boost,c=s.boost[k];
    el.innerHTML=c>0?String(c):'<i class="coin"></i>'+H.game.BOOST_PRICE});
  var nb=$('#bNeedle');if(nb)nb.classList.toggle('on',H.game.needle());
  var pct=Math.round(H.game.progress()*100),bar=$('#gBar');
  if(bar){bar.style.width=pct+'%';bar.parentElement.setAttribute('aria-valuenow',pct)}
  var gp=$('#gPct');if(gp)gp.textContent=pct+' %';
  var gs=$('#gSpools');if(gs)gs.textContent=H.game.spoolsLeft();
}
var lastCoins=null;
function bumpCoins(){document.querySelectorAll('.screen.active .coins').forEach(function(el){el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')})}
function onGameChange(){
  var c=S().coins;
  if(lastCoins!=null&&c>lastCoins)bumpCoins();
  lastCoins=c;refresh();
}
function toast(msg){var t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show')},1900)}

// ---------- map ----------
function thumb(canvas,design){
  var m=design.map;canvas.width=m[0].length;canvas.height=m.length;
  var c=canvas.getContext('2d');
  m.forEach(function(row,r){row.split('').forEach(function(k,x){c.fillStyle=H.PAL[k];c.fillRect(x,r,1,1)})});
}
function starsHTML(n,cls,id){var h='';for(var i=0;i<3;i++)h+=H.icon('star',i<n?'on':'');return '<span class="'+(cls||'stars')+'"'+(id?' id="'+id+'"':'')+'>'+h+'</span>'}
function renderMap(opts){
  var s=S(),inner=$('#mapInner'),scroller=$('#mapScroll');
  var cur=s.unlocked,total=Math.max(cur+8,16),gap=118,pad=120,chapterGap=74;
  var width=Math.max(280,Math.min(440,scroller.clientWidth||360));
  var ys=[],y=pad;
  for(var n=1;n<=total;n++){if(H.chapter(n).first&&n>1)y+=chapterGap;ys[n]=y;y+=gap}
  var Hh=y+pad-gap+40,amp=Math.min(104,width/2-64);
  function pos(n){return {x:width/2+Math.sin(n*.95)*amp,y:Hh-ys[n]}}
  var ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  var pts=[];for(var k=1;k<=total;k++)pts.push(pos(k));
  function seg(a,b){var d='M'+pts[a].x+','+pts[a].y;for(var i=a+1;i<=b;i++){var p=pts[i-1],q=pts[i],my=(p.y+q.y)/2;d+=' C'+p.x+','+my+' '+q.x+','+my+' '+q.x+','+q.y}return d}
  function path(d,stroke,w,dash,op){var p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',stroke);
    p.setAttribute('stroke-width',w);p.setAttribute('stroke-linecap','round');if(dash)p.setAttribute('stroke-dasharray',dash);if(op)p.setAttribute('opacity',op);svg.appendChild(p)}
  // road: shadow, base, dashes; travelled part glows gold
  path(seg(0,total-1),'#0E0B2A',18,null,.55);
  path(seg(0,total-1),'#3A3480',12);
  path(seg(0,total-1),'rgba(255,255,255,.28)',3,'2 12');
  if(cur>1){
    path(seg(0,cur-1),'rgba(255,211,78,.28)',22);
    path(seg(0,cur-1),'#FFD34E',10);
    path(seg(0,cur-1),'#FFF0B3',3,'14 10');
  }
  var frag=document.createDocumentFragment();frag.appendChild(svg);
  for(var m=1;m<=total;m++){
    var ch=H.chapter(m);
    if(ch.first){var bn=document.createElement('div');bn.className='chapter';bn.style.top=(Hh-ys[m]+(m>1?(gap+chapterGap)/2:gap*.62))+'px';
      bn.innerHTML='<small>Bastidor '+(ch.index+1)+'</small>'+ch.name;frag.appendChild(bn)}
    var p=pos(m),st=m<cur?'done':m===cur?'current':'locked';
    var b=document.createElement('button');
    b.className='node '+st;b.dataset.level=m;b.style.left=p.x+'px';b.style.top=p.y+'px';
    b.innerHTML='<span class="face"></span><span class="num">'+m+'</span>'+
      (st==='locked'?'<span class="lock">'+H.icon('lock')+'</span>':'')+
      (st==='done'?starsHTML(H.save.stars(m),'mini'):'');
    b.setAttribute('aria-label',st==='locked'?'Nivel '+m+', bloqueado':st==='done'?'Nivel '+m+', completado con '+H.save.stars(m)+' estrellas':'Nivel '+m+', disponible');
    frag.appendChild(b);
    if(st==='current'){var d=H.levelConfig(m).design,pk=document.createElement('div'),left=p.x>width/2;
      pk.className='peek'+(left?' left':'');pk.style.left=(left?p.x-64:p.x+64)+'px';pk.style.top=p.y+'px';
      var c=document.createElement('canvas');thumb(c,d);pk.appendChild(c);
      var t=document.createElement('span');t.innerHTML='<small>Siguiente</small>';t.appendChild(document.createTextNode(d.name));pk.appendChild(t);frag.appendChild(pk)}
  }
  inner.style.width=width+'px';inner.style.height=Hh+'px';
  while(inner.firstChild)inner.removeChild(inner.firstChild);
  inner.appendChild(frag);
  var target=Math.max(0,pos(opts.focus||cur).y-scroller.clientHeight*.6);
  if(opts.animate){scroller.scrollTop=Math.min(target+gap*1.3,Hh);requestAnimationFrame(function(){smoothScroll(scroller,target)})}
  else scroller.scrollTop=target;
}
function smoothScroll(el,to){
  var from=el.scrollTop,t0=performance.now(),dur=650;
  (function step(t){var k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.scrollTop=from+(to-from)*e;if(k<1)requestAnimationFrame(step)})(t0);
}
function onNode(btn){
  var n=Number(btn.dataset.level);
  if(!H.save.isUnlocked(n)){
    btn.classList.remove('shake');void btn.offsetWidth;btn.classList.add('shake');
    H.audio.sfx('locked');H.haptic(40);
    toast('Completa el nivel '+(n-1)+' para desbloquear este nivel');return;
  }
  H.audio.sfx('select');H.haptic(12);
  document.querySelectorAll('.node.selected').forEach(function(x){x.classList.remove('selected')});
  void btn.offsetWidth;btn.classList.add('selected');
  var r=document.createElement('span');r.className='ring-burst';r.style.left=btn.style.left;r.style.top=btn.style.top;
  btn.parentNode.appendChild(r);setTimeout(function(){if(r.parentNode)r.parentNode.removeChild(r)},600);
  setTimeout(function(){openSheet(n)},160);
}
function openSheet(n){
  selected=n;var cfg=H.levelConfig(n),ch=H.chapter(n),done=H.save.isCompleted(n);
  thumb($('#sheetThumb'),cfg.design);
  $('#sheetChapter').textContent='Bastidor '+(ch.index+1)+' · '+ch.name;
  $('#sheetTitle').textContent='Nivel '+n;
  $('#sheetName').textContent=cfg.design.name;
  $('#sheetStars').outerHTML=starsHTML(H.save.stars(n),'stars','sheetStars');
  $('#sheetDiff').textContent=H.difficulty(n);
  $('#sheetPlay').textContent=done?'Jugar otra vez':'Jugar';
  $('#sheet').classList.add('open');$('#sheet').setAttribute('aria-hidden','false');
}
function closeSheet(silent){var s=$('#sheet');if(!s.classList.contains('open'))return false;s.classList.remove('open');s.setAttribute('aria-hidden','true');selected=null;if(!silent)H.audio.sfx('tap');return true}

// ---------- dialogs ----------
var ITEMS={
  slot:['Hueco extra','Un lugar más para carretes durante el nivel.','t-purple'],
  needle:['Aguja','Saca cualquier carrete, aunque esté tapado.','t-teal'],
  shuffle:['Revolver','Mezcla la caja y sube los colores útiles.','t-coral'],
};
var panels={
  pause:function(){return ''+
    '<div class="ribbon">Pausa</div>'+
    '<p>Nivel '+levelN()+' · '+Math.round(H.game.progress()*100)+' % deshecho</p>'+
    '<div class="actions">'+
      '<button class="btn btn-coral btn-lg" data-act="resume">'+H.icon('play')+'Continuar</button>'+
      '<div class="btn-row">'+
        '<button class="btn btn-purple" data-act="restart">'+H.icon('restart')+'Repetir</button>'+
        '<button class="btn btn-purple" data-act="settings">'+H.icon('gear')+'Ajustes</button>'+
      '</div>'+
      '<button class="btn btn-soft" data-act="tomap">'+H.icon('map')+'Volver al mapa</button>'+
    '</div>'},
  win:function(d){return ''+
    '<div class="ribbon">¡Nivel '+d.n+' completado!</div>'+
    '<div class="win-stage"><span class="rays"></span>'+
      '<div class="win-stars">'+[0,1,2].map(function(i){return H.icon('star',i<d.stars?'on':'')}).join('')+'</div>'+
      '<div class="win-thumb-wrap"><canvas class="win-thumb" id="winThumb"></canvas></div></div>'+
    '<p style="margin-bottom:10px">'+d.name+' · '+d.stars+(d.stars===1?' estrella':' estrellas')+'</p>'+
    (d.unlockedNew?'<div class="new-level">'+H.icon('star')+'Nivel '+(d.n+1)+' desbloqueado</div><br>':'')+
    '<div class="reward"><i class="coin"></i><span id="winCoins">+0</span></div>'+
    '<div class="actions">'+
      '<button class="btn btn-coral btn-lg" data-act="next">Continuar'+H.icon('next')+'</button>'+
      '<div class="btn-row">'+
        '<button class="btn btn-purple" data-act="restart">'+H.icon('restart')+'Repetir nivel</button>'+
        '<button class="btn btn-soft" data-act="tomap">'+H.icon('map')+'Mapa</button>'+
      '</div>'+
    '</div>'},
  lose:function(){var s=S(),can=H.game.canAddSlot()&&(s.boost.slot>0||s.coins>=H.game.BOOST_PRICE);
    return ''+
    '<div class="ribbon slate">Sin huecos libres</div>'+
    '<div class="badge-ic slate pop">'+H.icon('slot')+'</div>'+
    '<p>Ningún carrete puede jalar los puntos de abajo. Tu progreso del mapa está a salvo.</p>'+
    '<div class="actions">'+
      '<button class="btn btn-coral btn-lg" data-act="restart">'+H.icon('restart')+'Reintentar</button>'+
      '<button class="btn btn-purple" data-act="revive" '+(can?'':'disabled')+'>'+H.icon('slot')+'Seguir con un hueco extra · '+(s.boost.slot>0?s.boost.slot+' gratis':H.game.BOOST_PRICE+' monedas')+'</button>'+
      '<button class="btn btn-soft" data-act="tomap">'+H.icon('map')+'Volver al mapa</button>'+
    '</div>'},
  settings:function(){var st=S().settings,m=Math.round(st.music*100),f=Math.round(st.sfx*100);return ''+
    '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button>'+
    '<h2>Ajustes</h2>'+
    '<div class="setting"><span class="s-ic">'+H.icon('music')+'</span><label id="musLbl">Música</label><button class="switch" role="switch" aria-labelledby="musLbl" aria-checked="'+st.musicOn+'" data-act="toggle-music"></button></div>'+
    '<div class="setting sub"><label for="volMusic">Volumen</label><input id="volMusic" type="range" min="0" max="100" step="5" value="'+m+'" style="--v:'+m+'%" '+(st.musicOn?'':'disabled')+'><output for="volMusic">'+m+'</output></div>'+
    '<div class="setting"><span class="s-ic">'+H.icon('sound')+'</span><label for="volSfx">Efectos</label><input id="volSfx" type="range" min="0" max="100" step="5" value="'+f+'" style="--v:'+f+'%"><output for="volSfx">'+f+'</output></div>'+
    '<div class="setting"><span class="s-ic">'+H.icon('vibrate')+'</span><label id="vibLbl">Vibración</label><button class="switch" role="switch" aria-labelledby="vibLbl" aria-checked="'+st.vibrate+'" data-act="toggle-vibrate"></button></div>'+
    '<div class="actions">'+
      '<button class="btn btn-purple" data-act="help">'+H.icon('help')+'Cómo jugar</button>'+
      '<button class="link-btn" data-act="reset-ask">Borrar mi progreso</button>'+
    '</div>'},
  reset:function(){return ''+
    '<div class="badge-ic coral pop">'+H.icon('restart')+'</div>'+
    '<h2>¿Borrar progreso?</h2>'+
    '<p>Se pierden los niveles desbloqueados, las estrellas, las monedas y las ayudas. No se puede deshacer.</p>'+
    '<div class="actions"><button class="btn btn-coral" data-act="reset-yes">Sí, borrar todo</button><button class="btn btn-soft" data-act="close">Cancelar</button></div>'},
  shop:function(){var s=S(),P=H.game.BOOST_PRICE,ready=H.save.giftReady();
    return ''+
    '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button>'+
    '<h2>Tienda</h2>'+
    '<div class="shop-wallet"><div class="coins"><i class="coin"></i><b data-coins>'+s.coins+'</b></div></div>'+
    '<div class="gift"><span class="si-ic">'+H.icon('gift')+'</span><div class="si-txt"><b>Regalo diario</b><small>'+(ready?GIFT+' monedas gratis, una vez al día.':'Vuelve mañana por otro regalo.')+'</small></div>'+
      '<button class="buy teal" data-act="gift" '+(ready?'':'disabled')+'>'+(ready?'Abrir':'Listo')+'</button></div>'+
    '<div class="shop-list">'+Object.keys(ITEMS).map(function(k){var it=ITEMS[k];return ''+
      '<div class="shop-item"><span class="si-ic '+it[2]+'">'+H.icon(k)+'</span><div class="si-txt"><b>'+it[0]+'</b><small>'+it[1]+'</small><span class="owned">Tienes '+s.boost[k]+'</span></div>'+
      '<button class="buy" data-act="buy-'+k+'" '+(s.coins<P?'disabled':'')+' aria-label="Comprar '+it[0]+' por '+P+' monedas"><i class="coin"></i>'+P+'</button></div>'}).join('')+
    '</div>'+
    '<p class="note">Ganas monedas al terminar cada carrete y cada nivel.</p>'},
  confirm:function(d){var it=ITEMS[d.item];return ''+
    '<div class="badge-ic '+it[2].slice(2)+' pop">'+H.icon(d.item)+'</div>'+
    '<h2>¿Comprar '+it[0]+'?</h2>'+
    '<p>'+it[1]+'</p>'+
    '<div class="confirm-price"><i class="coin"></i>'+H.game.BOOST_PRICE+'</div>'+
    '<div class="actions"><button class="btn btn-gold" data-act="confirm-buy">Comprar</button><button class="btn btn-soft" data-act="close">Cancelar</button></div>'},
  reward:function(d){return ''+
    '<div class="ribbon">'+d.title+'</div>'+
    '<div class="win-stage" style="height:120px"><span class="rays"></span><div class="badge-ic '+d.color+' pop">'+H.icon(d.icon)+'</div></div>'+
    '<p>'+d.text+'</p>'+
    '<div class="actions"><button class="btn btn-coral" data-act="close">¡Genial!</button></div>'},
  help:function(){return ''+
    '<button class="icon-btn icon-light x" data-act="close" aria-label="Cerrar">'+H.icon('close')+'</button>'+
    '<h2>Cómo jugar</h2>'+
    '<ol class="steps">'+
      '<li>Toca un carrete de la fila de arriba de la caja para ponerlo en un hueco.</li>'+
      '<li>Cada carrete jala los puntos de su color que están en la orilla de abajo del bordado (marcada en turquesa).</li>'+
      '<li>Cuando un carrete se vacía, se va y libera su hueco.</li>'+
      '<li>Deshaz todo el dibujo sin llenar los huecos. Si te atoras, usa las herramientas de abajo.</li>'+
    '</ol>'+
    '<button class="btn btn-coral" data-act="close">Entendido</button>'},
};
var RIBBON={pause:1,win:1,lose:1,reward:1};
function render(){
  var top=stack[stack.length-1],ov=$('#overlay'),panel=$('#panel');
  if(!top){ov.classList.remove('open');ov.setAttribute('aria-hidden','true');panel.classList.remove('in');return}
  panel.innerHTML=panels[top.name](top.data||{});
  panel.classList.toggle('has-ribbon',!!RIBBON[top.name]);
  panel.classList.remove('in');void panel.offsetWidth;panel.classList.add('in');
  ov.classList.add('open');ov.setAttribute('aria-hidden','false');
  if(top.name==='win')animateWin(top.data);
  var first=panel.querySelector('.btn');if(first)first.focus({preventScroll:true});
}
function animateWin(d){
  var c=$('#winThumb');if(c&&H.game.level())thumb(c,H.game.level().cfg.design);
  $('#panel').querySelectorAll('.win-stars .ic').forEach(function(el,i){setTimeout(function(){el.classList.add('show');if(el.classList.contains('on'))H.audio.sfx('coin')},300+i*240)});
  var out=$('#winCoins'),t0=performance.now()+900;
  (function tick(t){if(!out||!out.isConnected)return;var k=Math.max(0,Math.min(1,(t-t0)/700));out.textContent='+'+Math.round(d.reward*k);if(k<1)requestAnimationFrame(tick)})(performance.now());
}
function open(name,data){stack.push({name:name,data:data});H.audio.sfx('open');render()}
function close(){
  var top=stack.pop();
  render();
  if(top&&top.data&&top.data.resumeGame&&!stack.length)H.game.resume();
  if(top&&top.name==='settings'&&!stack.length&&screen==='game'&&H.game.state()==='paused')H.game.resume();
}
function closeAll(){stack=[];render();fx.stop()}

// coin that flies from a point to the wallet, for purchases and gifts
function flyCoins(fromEl,toSel,count){
  var app=$('#app').getBoundingClientRect(),a=fromEl.getBoundingClientRect(),dest=document.querySelector(toSel);
  if(!dest)return;var b=dest.getBoundingClientRect();
  for(var i=0;i<(count||5);i++)(function(i){
    var c=document.createElement('i');c.className='coin fly-coin';
    c.style.left=(a.left-app.left+a.width/2-13)+'px';c.style.top=(a.top-app.top+a.height/2-13)+'px';
    $('#app').appendChild(c);
    setTimeout(function(){c.style.transform='translate('+(b.left-a.left-a.width/2+20+(i-2)*3)+'px,'+(b.top-a.top-a.height/2+8)+'px) scale(.7)';c.style.opacity='.2'},30+i*70);
    setTimeout(function(){if(c.parentNode)c.parentNode.removeChild(c)},900+i*70);
  })(i);
}

// ---------- confetti (victory) ----------
var fx=(function(){var cv,cx,ps=[],on=false;
  function start(){cv=$('#fx');cx=cv.getContext('2d');var r=cv.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
    cv.width=r.width*d;cv.height=r.height*d;cx.setTransform(d,0,0,d,0,0);
    var cols=['#FF704D','#FFD34E','#37C9E8','#8054D9','#FFFFFF','#A983FF'];ps=[];
    for(var i=0;i<120;i++){var L=i%2===0;ps.push({x:L?-10:r.width+10,y:r.height*.92,vx:(L?1:-1)*(3+Math.random()*6),vy:-11-Math.random()*8,
      w:5+Math.random()*6,h:8+Math.random()*8,a:Math.random()*6,va:(Math.random()-.5)*.3,c:cols[i%cols.length],life:1})}
    on=true;}
  function frame(dt){if(!on)return;var r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height);var alive=0;
    for(var i=0;i<ps.length;i++){var p=ps[i];if(p.life<=0)continue;p.vy+=.25*dt/16;p.vx*=.99;p.x+=p.vx*dt/16;p.y+=p.vy*dt/16;p.a+=p.va;if(p.y>r.height*.75)p.life-=dt/700;
      if(p.y>r.height+20)p.life=0;if(p.life<=0)continue;alive++;
      cx.save();cx.globalAlpha=Math.min(1,p.life);cx.translate(p.x,p.y);cx.rotate(p.a);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.a*2)));cx.restore()}
    if(!alive)stop();}
  function stop(){on=false;if(cx){var r=cv.getBoundingClientRect();cx.clearRect(0,0,r.width,r.height)}}
  return {start:start,frame:frame,stop:stop};
})();

// ---------- game events ----------
function onWin(r){
  var reward=10+r.stars*5;
  H.save.addCoins(reward);
  var unlockedNew=H.save.complete(r.n,r.stars);
  H.audio.sfx('win');H.haptic([20,40,20]);
  open('win',{n:r.n,stars:r.stars,name:r.name,reward:reward,unlockedNew:unlockedNew});
  fx.start();refresh();
}
function onLose(){H.audio.sfx('lose');H.haptic(60);open('lose')}

// ---------- actions ----------
var pendingBuy=null;
function toolUsed(el,ok){if(!ok||!el)return;el.classList.remove('used');void el.offsetWidth;el.classList.add('used');H.audio.sfx('tool')}
var act={
  'continue':function(){playLevel(S().unlocked)},
  map:function(){go('map')},
  menu:function(){go('menu')},
  shop:function(){open('shop')},
  settings:function(){if(screen==='game')H.game.pause();open('settings')},
  help:function(){open('help')},
  close:function(){close()},
  'sheet-close':function(){closeSheet()},
  'play-selected':function(){if(selected)playLevel(selected)},
  pause:function(){if(H.game.pause())open('pause')},
  resume:function(){closeAll();H.game.resume()},
  restart:function(){var n=levelN();if(n)playLevel(n)},
  next:function(){var n=levelN();if(n)playLevel(n+1)},
  tomap:function(){var n=levelN();closeAll();curtain(function(){go('map',{animate:true,focus:S().unlocked>n?S().unlocked:n})})},
  revive:function(){if(H.game.continueWithSlot()){closeAll();refresh()}else refresh()},
  'boost-slot':function(el){toolUsed(el,H.game.boost('slot'));refresh()},
  'boost-needle':function(el){var was=H.game.needle();H.game.boost('needle');if(!was&&H.game.needle())toolUsed(el,true);refresh()},
  'boost-shuffle':function(el){toolUsed(el,H.game.boost('shuffle'));refresh()},
  'toggle-vibrate':function(el){var st=S().settings;st.vibrate=!st.vibrate;H.save.write();el.setAttribute('aria-checked',st.vibrate);H.haptic(20)},
  'toggle-music':function(el){var st=S().settings;st.musicOn=!st.musicOn;H.save.write();el.setAttribute('aria-checked',st.musicOn);
    var r=$('#volMusic');if(r)r.disabled=!st.musicOn;H.audio.apply()},
  'reset-ask':function(){open('reset')},
  'reset-yes':function(){H.save.reset();closeAll();go('menu');toast('Progreso borrado')},
  gift:function(el){
    if(!H.save.claimGift(GIFT)){toast('Ya abriste el regalo de hoy');return}
    flyCoins(el,'#panel .coins',6);H.audio.sfx('reward');H.haptic([15,30,15]);refresh();
    setTimeout(function(){bumpCoins();open('reward',{title:'Regalo diario',icon:'gift',color:'teal',text:'Recibiste '+GIFT+' monedas. Vuelve mañana por otro regalo.'})},700);
  },
  'confirm-buy':function(){
    var k=pendingBuy;pendingBuy=null;if(!k)return close();
    if(!H.save.spend(H.game.BOOST_PRICE)){close();toast('No tienes monedas suficientes');return}
    S().boost[k]++;H.save.write();H.audio.sfx('purchase');H.haptic(20);
    stack.pop();refresh();
    open('reward',{title:'¡Comprado!',icon:k,color:ITEMS[k][2].slice(2),text:ITEMS[k][0]+' agregado. Ahora tienes '+S().boost[k]+'.'});
  },
};
Object.keys(ITEMS).forEach(function(k){act['buy-'+k]=function(){
  if(S().coins<H.game.BOOST_PRICE){toast('No tienes monedas suficientes');return}
  pendingBuy=k;open('confirm',{item:k});
}});

function onClick(e){
  H.audio.unlock();
  var node=e.target.closest('.node');if(node){onNode(node);return}
  var sheet=e.target.closest('#sheet');
  if(sheet&&!e.target.closest('.sheet-card')){closeSheet();return}
  var el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  var fn=act[el.dataset.act];if(!fn)return;
  if(!/^boost-|^buy-|toggle|gift|confirm-buy/.test(el.dataset.act))H.audio.sfx('tap');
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
  if(stack.length){
    var top=stack[stack.length-1].name;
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
  document.addEventListener('pointerdown',function(){H.audio.unlock()},{once:true});
}

H.ui={init:init,go:go,playLevel:playLevel,refresh:refresh,onGameChange:onGameChange,onWin:onWin,onLose:onLose,toast:toast,back:back,recover:recover,fx:fx,
  pauseForBackground:function(){if(screen==='game'&&H.game.pause())open('pause')},
  screen:function(){return screen},dialog:function(){return stack.length?stack[stack.length-1].name:null}};
})(window.Hilo);
