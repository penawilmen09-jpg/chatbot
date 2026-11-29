/* Hilo a Hilo — start-up and the frame loop. */
(function(H){
H.VERSION='2.0';

H.save.load();
H.game.init(document.getElementById('cv'),{
  onChange:function(){H.ui.onGameChange()},
  onWin:function(r){H.ui.onWin(r)},
  onLose:function(r){H.ui.onLose(r)},
  toast:function(m){H.ui.toast(m)},
});
H.ui.init();
document.querySelectorAll('[data-version]').forEach(function(el){el.textContent=H.VERSION});
H.ui.go('menu');
H.billing.init();
H.ready=true;   // read by the start-up guard in index.html

// One loop for the game canvas and the confetti. A thrown error is caught
// here, so the loop keeps running and the player is sent back to the map.
var last=0,errors=0;
function loop(t){
  var dt=Math.min(50,t-(last||t));last=t;
  try{
    if(H.ui.screen()==='game')H.game.frame(dt);
    H.ui.fx.frame(dt);
    errors=0;
  }catch(err){
    if(++errors<5)H.ui.recover(err);
  }
  requestAnimationFrame(loop);
}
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
})(window.Hilo);
