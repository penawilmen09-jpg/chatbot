/* Hilo a Hilo — start-up and the frame loop. */
(function(H){
H.VERSION='1.2';

H.save.load();
H.game.init(document.getElementById('cv'),{
  onChange:()=>H.ui.onGameChange(),
  onWin:r=>H.ui.onWin(r),
  onLose:r=>H.ui.onLose(r),
  toast:m=>H.ui.toast(m),
});
H.ui.init();
document.querySelectorAll('[data-version]').forEach(el=>el.textContent=H.VERSION);
H.ui.go('menu');
H.ready=true;   // read by the start-up guard in index.html

// One loop for the game canvas and the confetti. A thrown error is caught
// here, so the loop keeps running and the player is sent back to the map.
let last=0,errors=0;
function loop(t){
  const dt=Math.min(50,t-(last||t));last=t;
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
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){H.ui.pauseForBackground();H.audio.suspend();H.save.write()}
  else H.audio.resume();
});
window.addEventListener('pagehide',()=>H.save.write());

// Hooks for the Android wrapper (MainActivity).
window.hiloBack=()=>H.ui.back();
window.hiloPause=()=>{H.ui.pauseForBackground();H.audio.suspend();H.save.write();return true};
window.hiloResume=()=>{H.audio.resume();return true};
})(window.Hilo);
