/* Hilo a Hilo 2.0 — end-to-end checks on the real game page.
   Run:  node hilo-a-hilo/tests/e2e.js
   Moves are real taps on the screen. The bot decides with the game's own rules
   engine (Hilo.rules.bestMove) and waits for the board to settle, like a player
   who looks before tapping. Progress is checked by closing the browser and
   opening it again with the same profile. Purchases cannot be made here (no
   Google Play): the shop is checked in its "not available" state, and the
   purchase logic is checked with a test stand-in for the Android bridge. */
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs'),os=require('os');
const URL='file://'+path.resolve(__dirname,'../app/src/main/assets/index.html');
const SHOTS=process.env.SHOTS||path.join(os.tmpdir(),'hilo-shots');
fs.mkdirSync(SHOTS,{recursive:true});
const PROFILE=fs.mkdtempSync(path.join(os.tmpdir(),'hilo-profile-'));
const VIEW={viewport:{width:393,height:851},deviceScaleFactor:2,isMobile:true,hasTouch:true};

let pass=0,fail=0;const results=[];
function check(name,ok,detail){results.push({name,ok,detail});ok?pass++:fail++;console.log(`${ok?'PASS':'FAIL'}  ${name}${detail?'  ('+detail+')':''}`)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Opens the game and waits until the loading screen has really finished.
async function boot(pg){await pg.goto(URL);await pg.waitForFunction(()=>window.__bootDone===true,null,{timeout:30000});await sleep(150)}
async function open(profile){
  const ctx=await chromium.launchPersistentContext(profile||PROFILE,VIEW);
  const p=ctx.pages()[0]||await ctx.newPage();
  p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')p.errors.push(m.text())});
  await boot(p);
  if(process.env.HILO_TRACE){p.on('console',m=>{if(m.text().startsWith('LOG'))console.log(m.text())});
    await p.evaluate(()=>{const H=Hilo;const wrap=(o,k,label)=>{const f=o[k];o[k]=function(){console.log('LOG '+label+' '+JSON.stringify([].slice.call(arguments)).slice(0,60)+' | '+(new Error().stack.split('\n').slice(2,6).map(s=>s.trim().replace(/file:.*\//,'')).join(' < ')));return f.apply(this,arguments)}};
      wrap(H.game,'pause','game.pause');wrap(H.game,'start','game.start');wrap(H.save,'complete','save.complete');wrap(H.ui,'onWin','ui.onWin');wrap(H.ui,'go','ui.go');})}
  return {ctx,p};
}
const info=p=>p.evaluate(()=>{const s=Hilo.save.get();return {screen:Hilo.ui.screen(),dialog:Hilo.ui.dialog(),state:Hilo.game.state(),
  level:Hilo.game.level()&&Hilo.game.level().n,unlocked:s.unlocked,coins:s.coins,best:Object.assign({},s.best),boost:Object.assign({},s.boost)}});
async function tap(p,sel){const el=await p.waitForSelector(sel,{state:'visible',timeout:5000});const b=await el.boundingBox();await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await sleep(140)}
async function tapNode(p,n){const el=await p.$(`.node[data-level="${n}"]`);await el.evaluate(e=>e.scrollIntoView({block:'center'}));await sleep(300);
  const b=await el.boundingBox();await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await sleep(500)}
async function canvasPaint(p){return p.evaluate(()=>{const c=document.getElementById('cv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=16)if(d[i]>0)n++;return n/(d.length/16)})}
async function dismissIntro(p){for(let i=0;i<4;i++){const d=(await info(p)).dialog;if(d==='help'||d==='intro'){await tap(p,'#panel [data-act=close]');await sleep(250)}else break}}
async function waitPlayable(p){for(let i=0;i<30;i++){await dismissIntro(p);const s=await info(p);if(s.screen==='game'&&s.state==='play'&&!s.dialog)return true;await sleep(150)}return false}
// Plays the current level with real taps. Returns the dialog that ends it.
async function playToEnd(p,{revive=true}={}){
  for(let i=0;i<1500;i++){
    const s=await p.evaluate(()=>{const d=Hilo.game._debug(),R=Hilo.rules;if(!d.rs||!d.lay)return {wait:true};
      const stable=!R.canPull(d.rs)&&d.anim===0;const m=stable&&d.state==='play'?R.bestMove(d.rs):null;
      return {dialog:Hilo.ui.dialog(),state:d.state,tap:m?Hilo.game.trayPoint(m.c,0):null}});
    if(s.dialog==='win')return 'win';
    if(s.dialog==='lose'){if(revive&&await p.$('#panel [data-act=revive-slot]:not([disabled])')){await tap(p,'#panel [data-act=revive-slot]');continue}return 'lose'}
    if(s.tap)await p.touchscreen.tap(s.tap.x,s.tap.y);
    await sleep(90);
  }
  return 'timeout';
}
async function startFromMap(p,n){
  if((await info(p)).screen!=='map'){if((await info(p)).screen==='menu')await tap(p,'#scr-menu [data-act=map]');else{await tap(p,'#scr-game [data-act=pause]');await tap(p,'#panel [data-act=tomap]');await sleep(800)}}
  await tapNode(p,n);
  if(!await p.$eval('#sheet',e=>e.classList.contains('open')))return false;
  await tap(p,'[data-act=play-selected]');await sleep(800);
  return waitPlayable(p);
}
async function verifyLevelLoaded(p,n,label){
  await sleep(650);
  const s=await info(p),g=await p.evaluate(()=>{const d=Hilo.game._debug();return {left:d.rs.left,total:d.rs.total,spools:d.rs.spoolTotal,cw:document.getElementById('cv').width}});
  const paint=await canvasPaint(p);
  await p.screenshot({path:path.join(SHOTS,`level_${n}_${label}.png`)});
  check(`Nivel ${n} carga y se puede jugar (${label})`,s.screen==='game'&&s.level===n&&s.state==='play'&&g.cw>0&&g.left===g.total&&g.spools>0&&paint>.25,
    `estado=${s.state}, ${g.total} puntadas, ${g.spools} ovillos, ${(paint*100).toFixed(0)}% pintado`);
}
async function backToMap(p){await tap(p,'#scr-game [data-act=pause]');await tap(p,'#panel [data-act=tomap]');await sleep(900)}
async function winAndClose(p,to='tomap'){const r=await playToEnd(p);if(r==='win'){await sleep(400);await tap(p,`#panel [data-act=${to}]`);await sleep(900);
  for(let i=0;i<6;i++){const d=(await info(p)).dialog;if(d==='chest'){await tap(p,'#panel [data-act=open-chest]');await sleep(500)}else if(d==='reward'){await tap(p,'#panel .actions .btn');await sleep(600)}else break}}return r}

(async()=>{
  // ================= session 1 =================
  let {ctx,p}=await open();
  await p.screenshot({path:path.join(SHOTS,'menu.png')});
  let s=await info(p);
  check('1. El juego abre en el menú principal',s.screen==='menu'&&s.unlocked===1&&await p.evaluate(()=>Hilo.ready));
  await tap(p,'#scr-menu [data-act=map]');await sleep(800);
  check('2. El mapa de niveles abre y muestra 10 mundos y 300 niveles',(await p.$$('.world')).length===10&&(await p.$$('.node')).length===300);
  await p.screenshot({path:path.join(SHOTS,'map.png')});
  check('3. Desde el mapa: nivel 1 disponible, nivel 2 bloqueado',(await p.$eval('.node[data-level="1"]',e=>e.className)).includes('current')&&(await p.$eval('.node[data-level="2"]',e=>e.className)).includes('locked'));
  await tap(p,'#scr-map [data-act=menu]');await sleep(500);

  // level 1 from JUGAR
  await tap(p,'#scr-menu [data-act=continue]');await sleep(800);
  check('4. JUGAR abre el nivel 1 (con la ayuda la primera vez)',(await info(p)).dialog==='help');
  check('   El nivel 1 queda listo para jugar',await waitPlayable(p));
  await verifyLevelLoaded(p,1,'primera vez');
  // pause really stops
  await tap(p,'#scr-game [data-act=pause]');const l0=await p.evaluate(()=>Hilo.game._debug().rs.left);await sleep(800);
  s=await info(p);check('   La pausa detiene la partida',s.state==='paused'&&s.dialog==='pause'&&l0===await p.evaluate(()=>Hilo.game._debug().rs.left));
  await tap(p,'#panel [data-act=resume]');
  const coins0=(await info(p)).coins;
  let r=await playToEnd(p);s=await info(p);
  await sleep(1500);await p.screenshot({path:path.join(SHOTS,'win_1.png')});
  const reward1=await p.evaluate(()=>{const t=document.getElementById('winCoins');return t?t.textContent:''});
  check('5. El nivel 1 se completa jugando',r==='win'&&s.dialog==='win',`resultado=${r}, diálogo=${s.dialog}, estado=${s.state}`);
  check('6. Se desbloquea el nivel 2 y se pagan monedas',s.unlocked===2&&s.best[1]>=1&&s.coins>coins0,`unlocked=${s.unlocked}, monedas ${coins0}→${s.coins}, ventana ${reward1}`);
  await tap(p,'#panel [data-act=tomap]');await sleep(900);
  const nodes=await p.$$eval('.node',ns=>ns.filter(n=>+n.dataset.level<=4).sort((a,b)=>a.dataset.level-b.dataset.level).map(n=>n.className.split(' ')[1]));
  check('   El mapa marca 1 completado, 2 disponible, 3 y 4 bloqueados',nodes.join()==='done,current,locked,locked',nodes.join());

  // replay level 1: no second payment
  const cBefore=(await info(p)).coins,starsBefore=(await info(p)).best[1];
  check('7. Se puede volver a jugar el nivel 1',await startFromMap(p,1));
  await verifyLevelLoaded(p,1,'repetido');
  r=await playToEnd(p);s=await info(p);
  const gained=s.coins-cBefore;
  check('   Repetir un nivel no vuelve a pagar la recompensa base',r==='win'&&gained===(Math.max(0,(s.best[1]||0)-starsBefore))*5,`ganó ${gained} monedas al repetir`);
  await tap(p,'#panel [data-act=tomap]');await sleep(900);

  // locked level can't start
  await tapNode(p,3);
  check('   Un nivel bloqueado no se puede iniciar (toque)',!(await p.$eval('#sheet',e=>e.classList.contains('open')))&&(await info(p)).screen==='map');
  check('   Un nivel bloqueado no se puede iniciar (código)',await p.evaluate(()=>Hilo.ui.playLevel(7))===false);

  // 8-10: levels 2, 3, 4
  for(const n of [2,3]){check(`8/9. El nivel ${n} se inicia desde el mapa`,await startFromMap(p,n));await verifyLevelLoaded(p,n,'primera vez');
    r=await winAndClose(p);check(`   El nivel ${n} se completa y desbloquea el ${n+1}`,r==='win'&&(await info(p)).unlocked===n+1)}
  check('10. El nivel 4 se inicia desde el mapa',await startFromMap(p,4));
  await verifyLevelLoaded(p,4,'primera vez');
  // 11. back to the map from a game
  await backToMap(p);
  check('11. Volver al mapa desde una partida',(await info(p)).screen==='map');
  check('   Repetir el nivel 3 después de llegar al 4',await startFromMap(p,3));await backToMap(p);
  await startFromMap(p,4);r=await winAndClose(p,'next');s=await info(p);
  check('   Completar el 4 y Continuar abre el 5',r==='win'&&s.level===5&&s.unlocked===5);
  await waitPlayable(p);

  // power-ups: each changes the board for real
  await p.evaluate(()=>{const b=Hilo.save.get().boost;Object.keys(b).forEach(k=>b[k]=Math.max(b[k],3));Hilo.save.write()});
  const before=await p.evaluate(()=>{const d=Hilo.game._debug();return {cap:d.rs.slotCap,tray:JSON.stringify(d.rs.tray.map(c=>c.map(x=>x.id)))}});
  await tap(p,'#scr-game [data-act=boost-slot]');
  const capAfter=await p.evaluate(()=>Hilo.game._debug().rs.slotCap);
  await tap(p,'#scr-game [data-act=boost-shuffle]');
  const trayAfter=await p.evaluate(()=>JSON.stringify(Hilo.game._debug().rs.tray.map(c=>c.map(x=>x.id))));
  await tap(p,'#scr-game [data-act=boost-hint]');
  const hinted=await p.evaluate(()=>{const d=Hilo.game._debug();return Hilo.save.get().boost.hint});
  // place one ball, then undo it
  let m=await p.evaluate(()=>{const R=Hilo.rules,d=Hilo.game._debug(),mv=R.bestMove(d.rs);return Hilo.game.trayPoint(mv.c,0)});
  await p.touchscreen.tap(m.x,m.y);await sleep(150);
  const inPockets=await p.evaluate(()=>Hilo.game._debug().rs.slots.filter(Boolean).length);
  await tap(p,'#scr-game [data-act=boost-undo]');
  const afterUndo=await p.evaluate(()=>Hilo.game._debug().rs.slots.filter(Boolean).length);
  await tap(p,'#scr-game [data-act=boost-needle]');
  const needleOn=await p.evaluate(()=>Hilo.game.needle());await tap(p,'#scr-game [data-act=boost-needle]');
  await p.screenshot({path:path.join(SHOTS,'tools.png')});
  check('   Potenciadores: Hueco suma un hueco, Revolver reordena, Pista se gasta, Deshacer devuelve el ovillo, Aguja se activa',
    capAfter===before.cap+1&&trayAfter!==before.tray&&hinted===2&&afterUndo===inPockets-1&&needleOn,`huecos ${before.cap}→${capAfter}, en huecos ${inPockets}→${afterUndo}`);
  await backToMap(p);
  // scissors on a level with obstacles (level 31 has knots): unlock path by save to reach it
  await p.evaluate(()=>{const s=Hilo.save.get();s.unlocked=Math.max(s.unlocked,31);Hilo.save.write()});
  await p.evaluate(()=>Hilo.ui.go('map'));await sleep(500);
  await startFromMap(p,31);
  const k0=await p.evaluate(()=>Hilo.game._debug().rs.knots);
  await tap(p,'#scr-game [data-act=boost-scissors]');
  const k1=await p.evaluate(()=>{const R=Hilo.rules,d=Hilo.game._debug(),b=R.balance({rows:d.def.rows,knots:[],slots:5,tray:d.rs.tray.map(c=>c.map(x=>x.color+x.count))});return {knots:d.rs.knots,left:d.rs.left}});
  check('   Tijeras desata los nudos del bordado (nivel 31)',k0>0&&k1.knots===0,`nudos ${k0}→${k1.knots}`);
  r=await playToEnd(p);
  check('   Después de usar tijeras el nivel 31 se sigue pudiendo completar',r==='win');
  await tap(p,'#panel [data-act=tomap]');await sleep(900);
  await p.evaluate(()=>{const s=Hilo.save.get();s.unlocked=5;delete s.best[31];delete s.paid[31];delete s.starsPaid[31];Hilo.save.write()});

  // defeat: fill pockets with balls that cannot pull
  await p.evaluate(()=>Hilo.ui.go('map'));await sleep(400);
  await startFromMap(p,2);
  const unl=(await info(p)).unlocked;
  await p.evaluate(()=>{Hilo.save.get().boost.needle=20});
  for(let k=0;k<10;k++){
    if(await p.evaluate(()=>Hilo.ui.dialog()||Hilo.game.state()!=='play'))break;
    const t=await p.evaluate(()=>{const d=Hilo.game._debug(),R=Hilo.rules,ex=R.exposedSet(d.rs);
      for(let c=0;c<d.rs.tray.length;c++)for(let j=0;j<d.rs.tray[c].length;j++)if(!ex[d.rs.tray[c][j].color])return Object.assign({j},Hilo.game.trayPoint(c,j));return null});
    if(!t)break;if(t.j>0)await tap(p,'#scr-game [data-act=boost-needle]');
    await p.touchscreen.tap(t.x,t.y);await sleep(450);
  }
  await sleep(900);s=await info(p);
  await p.screenshot({path:path.join(SHOTS,'lose.png')});
  check('   Al llenar los huecos sin salida aparece la derrota',s.dialog==='lose');
  await tap(p,'#panel [data-act=restart]');await sleep(900);
  check('   Reintentar reinicia el nivel desde cero sin tocar el progreso',await waitPlayable(p)&&(await info(p)).level===2&&(await info(p)).unlocked===unl&&await p.evaluate(()=>{const d=Hilo.game._debug().rs;return d.left===d.total}));
  await backToMap(p);await tap(p,'#scr-map [data-act=menu]');await sleep(500);

  // 12-13. shop and coins
  await tap(p,'#scr-menu [data-act=shop]');await sleep(400);
  await p.screenshot({path:path.join(SHOTS,'shop_packs.png')});
  const packs=await p.$$eval('#panel [data-act=iap]',bs=>bs.map(b=>({dis:b.disabled,txt:b.textContent})));
  check('12. Tienda: sin Google Play los 5 productos de dinero real no se pueden comprar y lo explica',packs.length===5&&packs.every(b=>b.dis)&&(await p.$eval('#panel .billing-note',e=>e.textContent)).includes('Google Play'));
  await p.evaluate(()=>{Hilo.save.get().coins+=600;Hilo.save.write();Hilo.ui.refresh()});   // potenciadores cuestan 300
  await tap(p,'#panel [data-act=tab-boosts]');
  const c0=(await info(p)).coins,h0=(await info(p)).boost.hint;
  await tap(p,'#panel [data-act=buy-boost][data-id=hint]');
  check('13. Comprar con monedas pide confirmación y todavía no cobra',(await info(p)).dialog==='confirm'&&(await info(p)).coins===c0);
  await tap(p,'#panel [data-act=confirm-buy]');await sleep(300);s=await info(p);
  check('   Confirmar cobra el precio exacto (300) y entrega la Pista',s.coins===c0-300&&s.boost.hint===h0+1&&s.dialog==='reward',`monedas ${c0}→${s.coins}`);
  await tap(p,'#panel .actions .btn');await sleep(300);
  await tap(p,'#panel [data-act=tab-frames]');
  await p.evaluate(()=>{Hilo.save.get().coins+=300;Hilo.save.write();Hilo.ui.refresh()});await tap(p,'#panel [data-act=tab-frames]');
  await tap(p,'#panel [data-act=buy-frame][data-id=coral]');await tap(p,'#panel [data-act=confirm-buy]');await sleep(300);
  check('   Un marco comprado se pone en el bastidor',await p.evaluate(()=>Hilo.save.get().frames.equipped==='coral'&&Hilo.economy.frameStyle().b==='#FF704D'));
  await tap(p,'#panel .actions .btn');await sleep(300);await tap(p,'#panel [data-act=close]');await sleep(300);

  // daily goals and gift
  await tap(p,'#scr-menu [data-act=daily]');await sleep(400);
  await p.screenshot({path:path.join(SHOTS,'daily.png')});
  const g0=(await info(p)).coins;await tap(p,'#panel [data-act=gift]');await sleep(1000);
  check('   El regalo diario da 25 monedas una sola vez',(await info(p)).coins===g0+25&&await p.evaluate(()=>Hilo.save.claimGift(25))===false);
  await tap(p,'#panel .actions .btn');await sleep(300);
  const claimable=await p.evaluate(()=>Hilo.economy.dailyToday().filter(d=>d.done&&!d.claimed).map(d=>d.id));
  if(claimable.length){const c1=(await info(p)).coins;await tap(p,`#panel [data-act=claim-daily][data-id=${claimable[0]}]`);await sleep(300);
    const c2=(await info(p)).coins;const twice=await p.evaluate(id=>Hilo.economy.claimDaily(id),claimable[0]);
    check('   Un objetivo diario cumplido se cobra una sola vez',c2>c1&&twice===false,`objetivo ${claimable[0]}: +${c2-c1}`)}
  else check('   Hay objetivos diarios con progreso registrado',await p.evaluate(()=>Hilo.economy.dailyToday().some(d=>d.prog>0)));
  await tap(p,'#panel [data-act=close]');await sleep(300);
  // world chest: paid once (world 1 marked finished in the save)
  const ch=await p.evaluate(()=>{const s=Hilo.save.get();s.best[30]=1;Hilo.save.write();const c=Hilo.economy.pendingChests().filter(x=>x.kind==='world');const a=s.coins;const ok1=Hilo.economy.claimChest(c[0]);const ok2=Hilo.economy.claimChest(c[0]);const res={n:c.length,ok1,ok2,gain:s.coins-a,left:Hilo.economy.pendingChests().filter(x=>x.kind==='world').length};delete s.best[30];Hilo.save.write();return res});
  check('   El cofre de mundo se entrega una sola vez',ch.n===1&&ch.ok1&&!ch.ok2&&ch.gain===200&&ch.left===0,JSON.stringify(ch));

  // 14. settings
  await tap(p,'#scr-menu [data-act=settings]');await sleep(300);
  await p.$eval('#volMusic',e=>{e.value='30';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});
  await tap(p,'#panel [data-act=toggle-music]');const off=await p.evaluate(()=>Hilo.save.get().settings.musicOn===false);await tap(p,'#panel [data-act=toggle-music]');
  check('14. Ajustes: volumen y música encendida/apagada se guardan',off&&await p.evaluate(()=>Hilo.save.get().settings.music===.3&&Hilo.save.get().settings.musicOn));
  await tap(p,'#panel [data-act=close]');await sleep(300);
  // Android back
  const b4=await p.evaluate(()=>window.hiloBack());
  check('   Atrás en el menú deja cerrar la app',b4===false);
  const saved=await info(p);
  check('   Sin errores de JavaScript en la sesión 1',p.errors.length===0,p.errors.join(' | '));
  await ctx.close();

  // ================= 15-16. close and reopen =================
  ({ctx,p}=await open());
  s=await info(p);
  check('15/16. Al cerrar y abrir se conservan niveles, estrellas, monedas y ayudas',s.unlocked===saved.unlocked&&s.coins===saved.coins&&JSON.stringify(s.best)===JSON.stringify(saved.best)&&JSON.stringify(s.boost)===JSON.stringify(saved.boost),
    `unlocked=${s.unlocked}, monedas=${s.coins}`);
  check('   Se conserva el marco y la música',await p.evaluate(()=>Hilo.save.get().frames.equipped==='coral'&&Hilo.save.get().settings.music===.3));
  await tap(p,'#scr-menu [data-act=map]');await sleep(800);
  await tapNode(p,6);
  check('   Los niveles bloqueados siguen bloqueados al reabrir',!(await p.$eval('#sheet',e=>e.classList.contains('open'))));
  for(const n of [1,2,3,4,5]){await startFromMap(p,n);await verifyLevelLoaded(p,n,'tras reabrir');await backToMap(p)}
  check('   Sin errores de JavaScript en la sesión 2',p.errors.length===0,p.errors.join(' | '));
  await ctx.close();

  // ================= all 300 levels load on screen =================
  {const br=await chromium.launch();const pg=await (await br.newContext(VIEW)).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
    await boot(pg);
    const res=await pg.evaluate(async()=>{const s=Hilo.save.get();s.seenHelp=true;s.unlocked=300;['hidden','knot','button','lock','block'].forEach(k=>s.seenIntro[k]=true);
      const bad=[];
      for(let n=1;n<=300;n++){Hilo.game.start(n);Hilo.ui.go('game');await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const d=Hilo.game._debug(),c=document.getElementById('cv');
        if(!(d.state==='play'&&d.lay&&c.width>0&&d.rs.left===d.rs.total&&d.def.n===n))bad.push(n)}
      Hilo.ui.go('menu');return bad});
    check('Los 300 niveles se abren en pantalla con su tablero y su caja',res.length===0&&errs.length===0,res.length?'fallan: '+res.slice(0,10).join(','):'');
    await br.close();}

  // ================= thread, real defeat, blocked cells (v2.6) =================
  {const br=await chromium.launch();const pg=await (await br.newContext(VIEW)).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
    await boot(pg);
    await pg.evaluate(()=>{const s=Hilo.save.get();s.seenHelp=true;s.unlocked=300;s.coins=0;Object.keys(s.boost).forEach(k=>s.boost[k]=0)});
    // plays with real taps; 'plan' looks ahead with the search player, 'careless' taps any reachable spool
    async function play(n,how){
      await pg.evaluate(n=>Hilo.ui.playLevel(n),n);await sleep(900);
      for(let i=0;i<4;i++){const dl=await pg.evaluate(()=>Hilo.ui.dialog());if(dl==='intro'||dl==='help'){await pg.click('#panel [data-act=close]');await sleep(300)}}
      let gauge=false;
      for(let i=0;i<2500;i++){
        const st=await pg.evaluate(how=>{const d=Hilo.game._debug(),R=Hilo.rules;
          const g=d.rs.slots.some(x=>x&&x.cap>x.count&&x.count>0);
          if(Hilo.ui.dialog())return {dialog:Hilo.ui.dialog(),g};
          const stable=!R.canPull(d.rs)&&d.anim===0;if(!stable||d.state!=='play')return {g};
          let c=null;
          if(how==='plan'){const r=R.searchFrom(d.rs,{budget:3000,width:3});c=r.ok&&r.c!=null?r.c:(R.bestMove(d.rs)||{}).c}
          else{const o=[];d.rs.tray.forEach((col,i)=>{if(col[0]&&!R.isLocked(d.rs,col[0]))o.push(i)});c=o.length?o[Math.floor(Math.random()*o.length)]:null}
          return {g,tap:c!=null&&R.freeSlot(d.rs)>=0?Hilo.game.trayPoint(c,0):null}},how);
        gauge=gauge||st.g;
        if(st.dialog==='win'||st.dialog==='lose')return {end:st.dialog,gauge};
        if(st.tap)await pg.touchscreen.tap(st.tap.x,st.tap.y);
        await sleep(60);
      }
      return {end:'timeout',gauge};
    }
    const w=await play(86,'plan');
    const won=await pg.evaluate(()=>({best:Hilo.save.get().best[86]||0}));
    check('Nivel 86 (muy difícil, con casillas bloqueadas): planeando se gana sin potenciadores',w.end==='win'&&won.best>=1,JSON.stringify(w));
    check('   Mientras juegas, cada ovillo en un hueco muestra cuánto hilo le queda',w.gauge);
    await pg.evaluate(()=>Hilo.ui.go('menu'));await sleep(400);
    let lost=null;for(let k=0;k<5&&!lost;k++){const r=await play(86,'careless');if(r.end==='lose')lost=r}
    const panel=await pg.evaluate(()=>({t:document.querySelector('#panel .ribbon').textContent,p:document.querySelector('#panel p').textContent,
      retry:!!document.querySelector('#panel [data-act=restart]'),menu:!!document.querySelector('#panel [data-act=tomenu]'),best:Hilo.save.get().best[86]}));
    check('   Jugando sin pensar se pierde: pantalla de derrota con el motivo',!!lost&&/Huecos llenos|Sin ovillos/.test(panel.t)&&/Faltaban/.test(panel.p),panel.t+' · '+panel.p.slice(0,80));
    check('   La derrota ofrece Reintentar y Menú, y no borra la victoria anterior',panel.retry&&panel.menu&&panel.best>=1);
    await pg.click('#panel [data-act=restart]');await sleep(900);
    const re=await pg.evaluate(()=>{const d=Hilo.game._debug();return {state:d.state,left:d.rs.left,total:d.rs.total,dialog:Hilo.ui.dialog()}});
    check('   Reintentar empieza el nivel de nuevo, completo',re.state==='play'&&re.left===re.total&&!re.dialog,JSON.stringify(re));
    await pg.evaluate(()=>{Hilo.game._debug();});
    // lose again, then Menu
    let l2=null;for(let k=0;k<5&&!l2;k++){const r=await play(86,'careless');if(r.end==='lose')l2=r}
    if(l2){await pg.click('#panel [data-act=tomenu]');await sleep(1200)}
    check('   El botón Menú de la derrota lleva al menú principal',await pg.evaluate(()=>Hilo.ui.screen()==='menu'&&!Hilo.ui.dialog()));
    await pg.screenshot({path:path.join(SHOTS,'derrota_menu.png')});
    check('   Sin errores de JavaScript',errs.length===0,errs.join(' | '));
    await br.close();}

  // ================= saves from older versions =================
  {const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hilo-mig-'));let c=await chromium.launchPersistentContext(dir,VIEW),pg=c.pages()[0]||await c.newPage();
    await boot(pg);await pg.evaluate(()=>{localStorage.clear();localStorage.setItem('hilo.save.v2',JSON.stringify({unlocked:4,best:{1:3,2:2,3:1},coins:120,boost:{slot:1,needle:0,shuffle:3},settings:{music:.2,sfx:.5,musicOn:true,vibrate:false},seenHelp:true,giftDay:''}))});
    await c.close();c=await chromium.launchPersistentContext(dir,VIEW);pg=c.pages()[0]||await c.newPage();await boot(pg);
    const m=await pg.evaluate(()=>{const s=Hilo.save.get();return {u:s.unlocked,c:s.coins,b:s.best,paid:Object.keys(s.paid).length,undo:s.boost.undo,vib:s.settings.vibrate}});
    check('Una partida de la versión 1.2 (nivel 4) se conserva al actualizar',m.u===4&&m.c===120&&m.b[3]===1&&m.paid===3&&m.undo===2&&m.vib===false,JSON.stringify(m));
    await tap(pg,'#scr-menu [data-act=map]');await sleep(700);
    check('   Con esa partida, el nivel 4 se inicia y no está en blanco',await startFromMap(pg,4));
    await c.close();}

  // ================= purchase logic with a test stand-in for the Android bridge =================
  {const br=await chromium.launch();const pg=await (await br.newContext(VIEW)).newPage();
    await pg.addInitScript(()=>{window.__calls=[];window.HiloBilling={connect(){setTimeout(()=>Hilo.billing.onEvent({type:'ready'}),10)},
      queryProducts(j){__calls.push(['query',j]);setTimeout(()=>Hilo.billing.onEvent({type:'products',list:JSON.parse(j).map(p=>({id:p.id,price:'PRUEBA'}))}),10)},
      restore(){__calls.push(['restore'])},restoreManual(){__calls.push(['restoreManual'])},buy(id){__calls.push(['buy',id])},finish(t,id,c){__calls.push(['finish',t,id,c])}}});
    await boot(pg);
    const out=await pg.evaluate(()=>{const s=Hilo.save.get(),c0=s.coins,b0=s.boost.slot;
      Hilo.billing.onEvent({type:'purchase',productId:'hilo_pack_principiante',token:'tok-1',verified:true});
      const c1=s.coins;
      Hilo.billing.onEvent({type:'purchase',productId:'hilo_pack_principiante',token:'tok-1',verified:true});  // same purchase reported again
      const c2=s.coins;
      Hilo.billing.onEvent({type:'purchase',productId:'hilo_pack_avanzado',token:'tok-2',verified:false});     // not verified
      const c3=s.coins;
      Hilo.billing.onEvent({type:'pending',productId:'hilo_pack_elite',token:'tok-3'});
      const c4=s.coins;
      Hilo.billing.onEvent({type:'restored',productIds:['hilo_marcos_premium']});
      return {ready:Hilo.billing.state(),price:Hilo.billing.price('hilo_pack_elite'),gain1:c1-c0,dup:c2-c1,unverified:c3-c2,pending:c4-c3,slot:s.boost.slot-b0,
        finishes:__calls.filter(x=>x[0]==='finish').length,consumable:__calls.filter(x=>x[0]==='finish').every(x=>x[3]===true),frames:!!s.frames.owned.aurora}});
    check('Compras: los precios se muestran tal como los da Google Play',out.ready==='ready'&&out.price==='PRUEBA');
    check('Compras: una compra verificada entrega el paquete una sola vez y se consume',out.gain1===500&&out.slot===2&&out.dup===0&&out.finishes===2&&out.consumable,JSON.stringify(out));
    check('Compras: sin verificación o pendiente no se entrega nada',out.unverified===0&&out.pending===0);
    check('Compras: restaurar devuelve los marcos premium comprados antes',out.frames);
    await pg.evaluate(()=>{for(let i=0;i<5&&Hilo.ui.dialog();i++)Hilo.ui.back();Hilo.ui.go('menu')});await sleep(400);await pg.tap('#scr-menu [data-act=shop]');await sleep(400);
    await pg.screenshot({path:path.join(SHOTS,'shop_ready.png')});
    await pg.tap('#panel [data-act=iap][data-id=hilo_pack_supremo]');await sleep(100);
    check('Compras: el botón de compra abre el pago de Google Play con el producto correcto',await pg.evaluate(()=>__calls.some(c=>c[0]==='buy'&&c[1]==='hilo_pack_supremo')));
    await br.close();}

  // ================= loading screen =================
  {const br=await chromium.launch();const ctx=await br.newContext(VIEW);const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
    // record every state of the screen on every frame from the first moment, on a 10x slower CPU
    const cdp=await ctx.newCDPSession(pg);await cdp.send('Emulation.setCPUThrottlingRate',{rate:10});
    await pg.addInitScript(()=>{window.__pcts=[];window.__blank=0;window.__frames=0;
      const tick=()=>{const l=document.getElementById('loader');if(l){window.__frames++;
        const pct=document.getElementById('ldPct');const v=pct?parseInt(pct.textContent):NaN;if(!isNaN(v))__pcts.push(v);   // the element can exist a moment before its text is parsed
        const loaderShown=!l.hidden&&!l.classList.contains('done');
        const screenShown=!!document.querySelector('.screen.active');
        if(!loaderShown&&!screenShown)__blank++}
        if(!window.__bootDone||window.__frames<400)requestAnimationFrame(tick)};requestAnimationFrame(tick)});
    await pg.goto(URL,{waitUntil:'commit'});
    const firstPaint=await pg.waitForSelector('#loader .ld-track',{state:'visible',timeout:5000}).then(()=>true,()=>false);
    await pg.waitForFunction(()=>window.__bootDone===true,null,{timeout:60000});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await sleep(900);
    const st=await pg.evaluate(()=>({pcts:__pcts,blank:__blank,screen:Hilo.ui.screen(),hidden:document.getElementById('loader').hidden,msg:document.getElementById('ldMsg').textContent}));
    const vals=[...new Set(st.pcts)];
    check('Pantalla de carga: aparece desde el primer momento, antes de cargar el código',firstPaint);
    check('Pantalla de carga: el porcentaje avanza por pasos reales, nunca retrocede y termina en 100 %',vals.length>=8&&st.pcts.every((v,i)=>i===0||v>=st.pcts[i-1])&&st.pcts[st.pcts.length-1]===100,vals.join(' '));
    check('Pantalla de carga: al terminar muestra el menú y se oculta',st.screen==='menu'&&st.hidden&&st.msg==='¡Listo!');
    check('Pantalla de carga: ningún cuadro queda vacío (sin carga ni pantalla)',st.blank===0,'cuadros vacíos: '+st.blank);
    // declared sizes of each file match the real files (so the % follows real work)
    const decl=await pg.evaluate(()=>window.__boot.scripts.map(x=>[x[0],x[1]]));
    const off=decl.filter(([f,kb])=>{const real=fs.statSync(path.resolve(__dirname,'../app/src/main/assets',f)).size/1024;return Math.abs(real-kb)>Math.max(3,real*.25)});
    check('Pantalla de carga: el peso de cada archivo coincide con su tamaño real',off.length===0,off.map(x=>x[0]).join(', '));
    const tw=await pg.evaluate(()=>Hilo.bootTasks.reduce((a,t)=>a+t.weight,0));
    check('Pantalla de carga: los pasos de inicio suman el peso que usa la barra',tw===34,'suma '+tw);
    check('Pantalla de carga: sin errores',errs.length===0,errs.join(' | '));

    // level loading on a slow phone: progress card appears and the level starts
    await pg.evaluate(()=>{const s=Hilo.save.get();s.seenHelp=true;s.unlocked=300;s.seenIntro={hidden:1,knot:1,button:1,lock:1}});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:12});
    const lv=await pg.evaluate(()=>new Promise(res=>{const c=document.getElementById('curtain'),seen=[];let card=false,blank=0;
      Hilo.ui.playLevel(300);
      (function f(){card=card||c.classList.contains('show-card');seen.push(document.getElementById('clPct').textContent);
        if(!c.classList.contains('on')&&!document.querySelector('.screen.active'))blank++;
        if(Hilo.ui.screen()==='game'&&!Hilo.ui.loading())res({card,blank,seen:[...new Set(seen)],state:Hilo.game.state()});else requestAnimationFrame(f)})()}));
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await sleep(500);
    await pg.screenshot({path:path.join(SHOTS,'level_loaded.png')});
    check('Carga de nivel (teléfono lento): muestra el avance y abre el nivel',lv.card&&lv.seen.length>=3&&lv.state==='play'&&lv.blank===0,lv.seen.join(' '));
    // fast phone: no loading card, no fixed wait
    const fast=await pg.evaluate(()=>new Promise(res=>{Hilo.ui.go('menu');const t0=performance.now(),c=document.getElementById('curtain');let card=false;Hilo.ui.playLevel(2);
      (function f(){card=card||c.classList.contains('show-card');if(Hilo.ui.screen()==='game'&&!Hilo.ui.loading())res({ms:performance.now()-t0,card});else requestAnimationFrame(f)})()}));
    check('Carga de nivel (teléfono normal): sin tarjeta de carga y sin espera fija',!fast.card&&fast.ms<150,Math.round(fast.ms)+' ms');
    // a level that cannot be prepared: message with Retry and Back to map
    await pg.evaluate(()=>{Hilo.ui.go('menu');window.__saved=Hilo.LEVELS[4].rows;Hilo.LEVELS[4].rows=['AB','A']});
    await pg.evaluate(()=>Hilo.ui.playLevel(5));await sleep(500);
    await pg.screenshot({path:path.join(SHOTS,'level_load_error.png')});
    const errCard=await pg.evaluate(()=>({failed:document.getElementById('curtain').classList.contains('failed'),text:document.getElementById('clErrText').textContent,loading:Hilo.ui.loading()}));
    check('Si un nivel no se puede preparar, se explica y se ofrece Reintentar o Volver al mapa',errCard.failed&&/nivel 5/.test(errCard.text)&&errCard.loading&&errCard.loading.failed);
    await pg.evaluate(()=>{Hilo.LEVELS[4].rows=window.__saved});
    await tap(pg,'#curtain [data-act=load-retry]');await sleep(700);
    check('   Reintentar vuelve a cargar el nivel y esta vez entra',await pg.evaluate(()=>Hilo.ui.screen()==='game'&&Hilo.game.level().n===5&&!Hilo.ui.loading()));
    await pg.evaluate(()=>{Hilo.ui.go('menu');Hilo.LEVELS[4].rows=['AB','A'];Hilo.ui.playLevel(5)});await sleep(500);
    await tap(pg,'#curtain [data-act=load-back]');await sleep(700);
    check('   Volver al mapa sale de la carga sin dejar nada encima',await pg.evaluate(()=>Hilo.ui.screen()==='map'&&!Hilo.ui.loading()&&!document.getElementById('curtain').classList.contains('on')));
    await pg.evaluate(()=>{Hilo.LEVELS[4].rows=window.__saved});
    await br.close();}

  // ================= start-up error: message, retry, progress kept =================
  {const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hilo-boot-'));let c=await chromium.launchPersistentContext(dir,VIEW),pg=c.pages()[0]||await c.newPage();
    await boot(pg);await pg.evaluate(()=>{const s=Hilo.save.get();s.coins=777;s.unlocked=9;Hilo.save.write()});
    await pg.route('**/js/economy.js',r=>r.abort());
    await pg.reload({waitUntil:'commit'});await sleep(1500);
    await pg.screenshot({path:path.join(SHOTS,'boot_error.png')});
    const e1=await pg.evaluate(()=>({failed:document.getElementById('loader').classList.contains('failed'),text:document.getElementById('ldErrText').textContent}));
    check('Si falta un archivo al arrancar, la pantalla de carga lo dice y ofrece Reintentar',e1.failed&&/economy\.js/.test(e1.text),e1.text);
    await pg.unroute('**/js/economy.js');
    await pg.click('#ldRetry');await pg.waitForFunction(()=>window.__bootDone===true,null,{timeout:30000});
    const after=await pg.evaluate(()=>({screen:Hilo.ui.screen(),coins:Hilo.save.get().coins,unlocked:Hilo.save.get().unlocked}));
    check('   Reintentar arranca el juego y el progreso sigue intacto',after.screen==='menu'&&after.coins===777&&after.unlocked===9,JSON.stringify(after));
    await c.close();}

  // ================= screen sizes =================
  for(const [w,h,label] of [[360,640,'telefono_pequeno'],[412,915,'telefono_grande'],[800,1280,'tablet']]){
    const br=await chromium.launch();const pg=await (await br.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true})).newPage();
    await boot(pg);
    await pg.evaluate(()=>{const s=Hilo.save.get();s.seenHelp=true;s.unlocked=300;s.seenIntro={knot:1,button:1,lock:1,hidden:1}});
    await pg.evaluate(()=>Hilo.ui.playLevel(300));await sleep(1200);
    const fits=await pg.evaluate(()=>{const d=Hilo.game._debug().lay,b=document.querySelector('.toolbar').getBoundingClientRect();
      return d&&d.px>=0&&d.px+d.pw<=d.W&&d.trayTop+d.trayH<=d.H+1&&b.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth});
    await pg.screenshot({path:path.join(SHOTS,`size_${label}.png`)});
    check(`Pantalla ${w}x${h}: el nivel 300 (16x16) cabe completo`,fits&&await canvasPaint(pg)>.25);await br.close();
  }

  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron. Capturas en ${SHOTS}`);
  fs.writeFileSync(path.join(SHOTS,'results.json'),JSON.stringify(results,null,1));
  process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR EN LA PRUEBA',e);process.exit(2)});
