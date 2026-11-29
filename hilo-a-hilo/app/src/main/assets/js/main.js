/* Hilo a Hilo — start-up tasks and the frame loop.
   boot.js runs these tasks one by one (after loading the scripts) and moves the
   loading bar when each one really finishes. Nothing here waits on a timer. */
(function(H){
H.VERSION='2.1';

var last=0,errors=0;
function loop(t){
  var dt=Math.min(50,t-(last||t));last=t;
  try{
    if(H.ui.screen()==='game')H.game.frame(dt);
    H.ui.fx.frame(dt);
    errors=0;
  }catch(err){
    // a thrown error never freezes the game: the player goes back to the map
    if(++errors<5)H.ui.recover(err);
  }
  requestAnimationFrame(loop);
}

H.bootTasks=[
  {label:'Leyendo tu progreso',weight:6,run:function(){
    H.save.load();                     // never resets: corrupt fields fall back one by one
  }},
  {label:'Revisando los 300 bordados',weight:6,run:function(){
    var L=H.LEVELS;
    if(!L||L.length!==300)throw new Error('Faltan niveles: se esperaban 300 y hay '+(L?L.length:0));
    for(var i=0;i<L.length;i++){var l=L[i];if(!l||l.n!==i+1||!l.rows||!l.rows.length||!l.tray||!l.tray.length)throw new Error('El nivel '+(i+1)+' está dañado')}
  }},
  {label:'Montando el bastidor',weight:4,run:function(){
    H.game.init(document.getElementById('cv'),{
      onChange:function(){H.ui.onGameChange()},
      onWin:function(r){H.ui.onWin(r)},
      onLose:function(r){H.ui.onLose(r)},
      toast:function(m){H.ui.toast(m)},
    });
  }},
  {label:'Enrollando los ovillos',weight:10,run:function(){
    H.ui.init();                       // icons, menu emblem (pre-drawn yarn ball)
    document.querySelectorAll('[data-version]').forEach(function(el){el.textContent=H.VERSION});
  }},
  {label:'Abriendo el menú',weight:6,run:function(){
    H.ui.go('menu');
    requestAnimationFrame(loop);
    // App sent to background (Home button, call, screen off): pause and mute.
    document.addEventListener('visibilitychange',function(){
      if(document.hidden){H.ui.pauseForBackground();H.audio.suspend();H.save.write()}
      else H.audio.resume();
    });
    window.addEventListener('pagehide',function(){H.save.write()});
    // Hooks for the Android wrapper (MainActivity).
    window.hiloBack=function(){return H.ui.back()};
    window.hiloPause=function(){H.ui.pauseForBackground();H.audio.suspend();H.save.write();return true};
    window.hiloResume=function(){H.audio.resume();H.ui.refresh();return true};
  }},
  {label:'Conectando la tienda',weight:2,run:function(){
    H.billing.init();                  // asynchronous: the menu does not wait for Google Play
    H.ready=true;
  }},
];
})(window.Hilo=window.Hilo||{});
