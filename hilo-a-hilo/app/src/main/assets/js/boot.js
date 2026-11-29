/* Hilo a Hilo — loading screen driver.
   The loading screen is plain HTML/CSS in index.html, so it is on screen before
   any script runs. This file then loads the game piece by piece and moves the
   bar only when a piece has really finished:
     1. fonts            (document.fonts, real load)
     2. each script      (one <script> at a time, onload/onerror)
     3. start-up tasks   (H.bootTasks in main.js: save, levels check, UI, menu)
   Weights are each piece's relative cost (file size in KB for files). There
   are no timers that wait: when everything is done the menu shows at once.
   If something fails, the screen says what and offers Retry / Exit. */
(function(){
'use strict';
var SCRIPTS=[
  // [file, size in KB, message]  — sizes are checked by tests/e2e.js
  ['js/worlds.js',2,'Preparando tus hilos'],
  ['js/rules.js',10,'Aprendiendo las puntadas'],
  ['js/levels.js',164,'Cargando 300 bordados'],
  ['js/data.js',1,'Cargando 300 bordados'],
  ['js/storage.js',8,'Preparando tu partida'],
  ['js/economy.js',8,'Contando monedas'],
  ['js/audio.js',4,'Afinando la música'],
  ['js/icons.js',10,'Dibujando los iconos'],
  ['js/game.js',27,'Enrollando los ovillos'],
  ['js/billing.js',4,'Conectando la tienda'],
  ['js/ui.js',41,'Tejiendo el menú'],
  ['js/main.js',4,'Casi listo'],
];
var FONTS=[['700 32px Fredoka',29],['600 16px Nunito',38]];
var $=function(id){return document.getElementById(id)};
var done=0,total=0,failed=false,shownPct=0;

function setProgress(label){
  var pct=Math.min(100,Math.floor(done/total*100));
  if(pct<shownPct)pct=shownPct;shownPct=pct;           // never goes backwards
  $('ldBar').style.width=pct+'%';
  $('ldPct').textContent=pct+' %';
  if(label)$('ldMsg').textContent=/[!.]$/.test(label)?label:label+'…';
  $('ldTrack').setAttribute('aria-valuenow',pct);
}
function fail(what,err){
  if(failed)return;failed=true;
  var root=$('loader');root.classList.add('failed');
  $('ldErrText').textContent=what;
  $('ldErrDetail').textContent=err?String(err&&err.message||err):'';
  var exit=$('ldExit');
  if(!(window.HiloNative&&window.HiloNative.exit))exit.hidden=true;
  if(window.console)console.error('Hilo a Hilo no pudo iniciar:',what,err);
}
function next(fn){(window.requestAnimationFrame||setTimeout)(fn)}   // let the bar paint between steps

function loadFonts(cb){
  if(!document.fonts||!document.fonts.load){FONTS.forEach(function(f){done+=f[1]});return cb()}
  var left=FONTS.length,t=setTimeout(function(){left=0;cb()},4000);   // a missing font must not block the game
  FONTS.forEach(function(f){
    document.fonts.load(f[0]).then(null,function(){}).then(function(){
      done+=f[1];setProgress('Preparando tus hilos');
      if(f[0].indexOf('Fredoka')>=0)$('loader').classList.add('fonts-ready');
      if(--left===0){clearTimeout(t);cb()}
    });
  });
}
function loadScripts(i,cb){
  if(i>=SCRIPTS.length)return cb();
  var s=SCRIPTS[i],el=document.createElement('script'),settled=false;
  setProgress(s[2]);
  var guard=setTimeout(function(){if(!settled){settled=true;fail('El archivo '+s[0]+' tarda demasiado en cargar.')}},15000);
  el.src=s[0];el.async=false;
  el.onload=function(){if(settled)return;settled=true;clearTimeout(guard);
    if(window.__bootScriptError){return fail('Un archivo del juego tiene un error: '+s[0]+'.',window.__bootScriptError)}
    done+=s[1];setProgress();next(function(){loadScripts(i+1,cb)})};
  el.onerror=function(){if(settled)return;settled=true;clearTimeout(guard);fail('Falta un archivo del juego: '+s[0]+'.')};
  document.body.appendChild(el);
}
function runTasks(i,cb){
  var T=window.Hilo&&window.Hilo.bootTasks;
  if(!T)return fail('No se encontraron los pasos de inicio del juego.');
  if(i>=T.length)return cb();
  setProgress(T[i].label);
  next(function(){
    try{T[i].run()}catch(err){return fail('No se pudo completar: '+T[i].label.toLowerCase()+'.',err)}
    done+=T[i].weight;setProgress();
    runTasks(i+1,cb);
  });
}
function finish(){
  setProgress('¡Listo!');
  var root=$('loader');
  root.classList.add('done');                 // fades out; the menu is already usable underneath
  setTimeout(function(){root.hidden=true},700);
  window.__bootDone=true;
}

// syntax/runtime errors inside a loaded script
window.addEventListener('error',function(e){if(!window.__bootDone&&e.filename&&/\/js\//.test(e.filename))window.__bootScriptError=(e.message||'error')+' ('+e.filename.split('/').pop()+':'+(e.lineno||'')+')'});

function start(){
  failed=false;done=0;shownPct=0;
  total=0;FONTS.forEach(function(f){total+=f[1]});SCRIPTS.forEach(function(s){total+=s[1]});
  total+=34;                                  // start-up tasks in main.js (their weights add up to 34)
  setProgress('Preparando tus hilos');
  loadFonts(function(){loadScripts(0,function(){runTasks(0,finish)})});
}
document.getElementById('ldRetry').addEventListener('click',function(){location.reload()});
document.getElementById('ldExit').addEventListener('click',function(){try{window.HiloNative.exit()}catch(e){}});
window.__boot={scripts:SCRIPTS,fonts:FONTS};
start();
})();
