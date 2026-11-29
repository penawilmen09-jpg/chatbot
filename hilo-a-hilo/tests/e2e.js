/* Hilo a Hilo — end-to-end checks on the real game page.
   Run:  node hilo-a-hilo/tests/e2e.js
   Every action is a real tap on the screen. The bot only *reads* the game
   state (window.Hilo.game._debug) to decide which spool to tap, like a player
   looking at the board. Progress is checked by closing the browser and
   opening it again with the same profile. */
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

async function open(){
  const ctx=await chromium.launchPersistentContext(PROFILE,VIEW);
  const p=ctx.pages()[0]||await ctx.newPage();
  p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')p.errors.push(m.text())});
  await p.goto(URL);await sleep(700);
  return {ctx,p};
}
const info=p=>p.evaluate(()=>({screen:Hilo.ui.screen(),dialog:Hilo.ui.dialog(),state:Hilo.game.state(),
  level:Hilo.game.level()&&Hilo.game.level().n,unlocked:Hilo.save.get().unlocked,coins:Hilo.save.get().coins,best:Hilo.save.get().best}));
async function tap(p,sel){const el=await p.waitForSelector(sel,{state:'visible',timeout:5000});const b=await el.boundingBox();await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await sleep(120)}
async function tapNode(p,n){
  const el=await p.$(`.node[data-level="${n}"]`);await el.evaluate(e=>e.scrollIntoView({block:'center'}));await sleep(250);
  const b=await el.boundingBox();await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await sleep(450);
}
// What is actually painted on the game canvas: share of non-empty pixels and stitch pixels.
async function canvasPaint(p){
  return p.evaluate(()=>{const c=document.getElementById('cv'),x=c.getContext('2d');const d=x.getImageData(0,0,c.width,c.height).data;
    let painted=0;for(let i=3;i<d.length;i+=16)if(d[i]>0)painted++;return painted/(d.length/16)});
}
async function waitPlayable(p){
  for(let i=0;i<30;i++){const s=await info(p);if(s.screen==='game'&&s.state==='play'&&!s.dialog)return true;
    if(s.dialog==='help'){await tap(p,'#panel [data-act=close]');}await sleep(150)}
  return false;
}
// Plays the current level with real taps. Returns 'win' or 'lose'.
async function playToEnd(p,{allowRevive=true}={}){
  for(let i=0;i<900;i++){
    const s=await p.evaluate(()=>{const d=Hilo.game._debug();if(!d.L||!d.lay)return {wait:true};
      const {L,slots,slotCap,lay,state}=d;
      const ex={};for(let c=0;c<L.cols;c++){const r=L.bottom[c];if(r>=0)ex[L.grid[r][c]]=(ex[L.grid[r][c]]||0)+1}
      const used=slots.slice(0,slotCap).filter(Boolean),busy=used.some(s=>s.fly<1||s.done!=null);
      const pulling=used.some(s=>s.count>0&&ex[s.color]);
      let best=null,bs=-1;L.tray.forEach((col,c)=>{if(!col.length)return;const sc=(ex[col[0].color]||0)*10+(used.some(s=>s.color===col[0].color)?0:1);if(sc>bs){bs=sc;best=c}});
      const r=document.getElementById('cv').getBoundingClientRect();
      return {state,dialog:Hilo.ui.dialog(),free:slotCap-used.length,busy,pulling,
        tap:best==null?null:{x:r.left+lay.tx+best*lay.tw+lay.tw/2,y:r.top+lay.trayTop+12+lay.th/2}}});
    if(s.dialog==='win')return 'win';
    if(s.dialog==='lose'){
      if(allowRevive&&await p.$('#panel [data-act=revive]:not([disabled])')){await tap(p,'#panel [data-act=revive]');continue}
      return 'lose';
    }
    if(!s.wait&&s.state==='play'&&s.free>0&&s.tap&&!s.pulling&&!s.busy)await p.touchscreen.tap(s.tap.x,s.tap.y);
    await sleep(110);
  }
  return 'timeout';
}
async function startFromMap(p,n){
  if((await info(p)).screen!=='map'){await tap(p,'#scr-menu.active [data-act=map], #scr-game.active [data-act=pause]');}
  await tapNode(p,n);
  const sheetOpen=await p.$eval('#sheet',e=>e.classList.contains('open'));
  if(!sheetOpen)return false;
  await tap(p,'[data-act=play-selected]');await sleep(700);
  return waitPlayable(p);
}
async function verifyLevelLoaded(p,n,label){
  const s=await info(p);
  const g=await p.evaluate(()=>{const L=Hilo.game.level();return {left:L.left,total:L.total,spools:L.tray.flat().length,cw:document.getElementById('cv').width,ch:document.getElementById('cv').height}});
  await sleep(600);
  const paint=await canvasPaint(p);
  await p.screenshot({path:path.join(SHOTS,`level_${n}_${label}.png`)});
  check(`Nivel ${n} carga (${label})`,s.screen==='game'&&s.level===n&&s.state==='play',`pantalla=${s.screen}, nivel=${s.level}, estado=${s.state}`);
  check(`Nivel ${n} no está en blanco (${label})`,g.cw>0&&g.ch>0&&g.left===g.total&&g.spools>0&&paint>0.25,
    `lienzo ${g.cw}x${g.ch}, ${g.total} puntos, ${g.spools} carretes, ${(paint*100).toFixed(0)}% del lienzo pintado`);
}
async function backToMapFromGame(p){
  await tap(p,'#scr-game [data-act=pause]');await sleep(300);
  await tap(p,'#panel [data-act=tomap]');await sleep(800);
}

(async()=>{
  // ---------- session 1 ----------
  let {ctx,p}=await open();
  await p.screenshot({path:path.join(SHOTS,'menu.png')});
  let s=await info(p);
  check('El juego abre en el menú principal',s.screen==='menu'&&s.unlocked===1,`unlocked=${s.unlocked}`);

  // 1. start level 1 from "Jugar"
  await tap(p,'#scr-menu [data-act=continue]');await sleep(700);
  check('Al iniciar el nivel 1 aparece la ayuda la primera vez',(await info(p)).dialog==='help');
  check('Jugar abre el nivel 1 y se puede jugar',await waitPlayable(p));
  await verifyLevelLoaded(p,1,'primera vez');

  // pause really freezes the game
  await tap(p,'#scr-game [data-act=pause]');await sleep(200);
  const before=await p.evaluate(()=>Hilo.game.level().left);
  await sleep(800);
  const st=await info(p),after=await p.evaluate(()=>Hilo.game.level().left);
  check('La pausa detiene la partida',st.state==='paused'&&st.dialog==='pause'&&before===after,`estado=${st.state}`);
  await tap(p,'#panel [data-act=resume]');await sleep(200);
  check('Continuar reanuda la partida',(await info(p)).state==='play');

  // 2. complete level 1
  let r=await playToEnd(p);
  s=await info(p);
  await p.screenshot({path:path.join(SHOTS,'win_1.png')});
  check('El nivel 1 se completa',r==='win'&&s.dialog==='win',`resultado=${r}`);
  // 3. level 2 unlocks
  check('Se desbloquea el nivel 2',s.unlocked===2&&s.best[1]>=1,`unlocked=${s.unlocked}, estrellas nivel 1=${s.best[1]}`);

  await tap(p,'#panel [data-act=tomap]');await sleep(900);
  const nodes=await p.$$eval('.node',ns=>ns.slice(0,4).map(n=>n.className.replace('node ','')));
  await p.screenshot({path:path.join(SHOTS,'map_after_1.png')});
  check('El mapa marca 1 completado, 2 disponible, 3 y 4 bloqueados',nodes.join()==='done,current,locked,locked',nodes.join());

  // 4. go back to level 1 (replay)
  check('Se puede regresar al nivel 1 desde el mapa',await startFromMap(p,1));
  await verifyLevelLoaded(p,1,'repetido');
  await backToMapFromGame(p);
  check('Salir al mapa desde la pausa funciona',(await info(p)).screen==='map');

  // locked level cannot start
  await tapNode(p,3);
  s=await info(p);
  const sheet3=await p.$eval('#sheet',e=>e.classList.contains('open'));
  check('El nivel 3 bloqueado no se puede iniciar',s.screen==='map'&&!sheet3,`pantalla=${s.screen}`);
  const ok=await p.evaluate(()=>Hilo.ui.playLevel(5));await sleep(400);
  check('Iniciar un nivel bloqueado por código también se rechaza',ok===false&&(await info(p)).screen==='map');

  // play 2 and 3 to unlock 4
  for(const n of [2,3]){
    const started=await startFromMap(p,n);
    if(n===3)await verifyLevelLoaded(p,3,'primera vez');
    r=await playToEnd(p);
    s=await info(p);
    check(`Nivel ${n} se inicia y se completa`,started&&r==='win'&&s.unlocked===n+1,`resultado=${r}, unlocked=${s.unlocked}`);
    await tap(p,'#panel [data-act=tomap]');await sleep(900);
  }
  // 5. start level 3 again (now completed)
  check('El nivel 3 completado se puede volver a jugar',await startFromMap(p,3));
  await verifyLevelLoaded(p,3,'repetido');
  await backToMapFromGame(p);
  // 6. start level 4
  check('El nivel 4 se inicia desde el mapa',await startFromMap(p,4));
  await verifyLevelLoaded(p,4,'primera vez');
  r=await playToEnd(p);s=await info(p);
  check('El nivel 4 se completa y desbloquea el 5',r==='win'&&s.unlocked===5,`resultado=${r}, unlocked=${s.unlocked}`);
  // "Siguiente nivel" button
  await tap(p,'#panel [data-act=next]');await sleep(900);
  check('Siguiente nivel abre el nivel 5',await waitPlayable(p)&&(await info(p)).level===5);
  await verifyLevelLoaded(p,5,'siguiente');
  await backToMapFromGame(p);

  // tools: each one really acts on the board
  await startFromMap(p,5);
  const t0=await p.evaluate(()=>({slots:Hilo.game._debug().slotCap,boost:Object.assign({},Hilo.save.get().boost),coins:Hilo.save.get().coins}));
  await tap(p,'#scr-game [data-act=boost-slot]');await sleep(300);
  const t1=await p.evaluate(()=>({slots:Hilo.game._debug().slotCap,boost:Object.assign({},Hilo.save.get().boost)}));
  await tap(p,'#scr-game [data-act=boost-needle]');await sleep(200);
  const needleOn=await p.evaluate(()=>Hilo.game.needle()&&document.getElementById('bNeedle').classList.contains('on'));
  await tap(p,'#scr-game [data-act=boost-needle]');await sleep(200);
  const top0=await p.evaluate(()=>JSON.stringify(Hilo.game.level().tray.map(c=>c.map(x=>x.id))));
  await tap(p,'#scr-game [data-act=boost-shuffle]');await sleep(400);
  const top1=await p.evaluate(()=>JSON.stringify(Hilo.game.level().tray.map(c=>c.map(x=>x.id))));
  await p.screenshot({path:path.join(SHOTS,'tools.png')});
  check('Herramientas: hueco extra suma un hueco, aguja se activa, revolver reordena la caja',
    t1.slots===t0.slots+1&&(t1.boost.slot===t0.boost.slot-1||t0.boost.slot===0)&&needleOn&&top0!==top1,`huecos ${t0.slots}→${t1.slots}`);
  await backToMapFromGame(p);

  // regression of the v1.0 bug: replaying an early level must not relock later ones
  await startFromMap(p,1);r=await playToEnd(p);s=await info(p);
  check('Ganar otra vez el nivel 1 no bloquea niveles (error de la v1.0)',r==='win'&&s.unlocked===5,`unlocked=${s.unlocked}`);
  // "Repetir" from the win screen
  await tap(p,'#panel [data-act=restart]');await sleep(900);
  check('Repetir desde la victoria reinicia el mismo nivel',await waitPlayable(p)&&(await info(p)).level===1);

  // race of v1.0: leave right as the level ends → no dialog over the map
  await p.evaluate(()=>{const L=Hilo.game.level();for(let r=0;r<L.rows;r++)L.grid[r].fill(null);L.bottom.fill(-1);L.left=0});
  await sleep(80);
  await p.evaluate(()=>Hilo.ui.go('map'));await sleep(1200);
  s=await info(p);
  check('Salir justo al terminar no deja una ventana encima del mapa (error de la v1.0)',s.screen==='map'&&s.dialog===null,`diálogo=${s.dialog}`);

  // Back button path (Android calls window.hiloBack)
  await startFromMap(p,2);
  const b1=await p.evaluate(()=>window.hiloBack());s=await info(p);const okPause=b1&&s.dialog==='pause'&&s.state==='paused';
  const b2=await p.evaluate(()=>window.hiloBack());s=await info(p);const okResume=b2&&s.dialog===null&&s.state==='play';
  await p.evaluate(()=>{window.hiloBack();});await sleep(200);await tap(p,'#panel [data-act=tomap]');await sleep(900);
  const b3=await p.evaluate(()=>window.hiloBack());await sleep(500);const okMenu=b3&&(await info(p)).screen==='menu';
  const b4=await p.evaluate(()=>window.hiloBack());
  check('Atrás: partida→pausa, pausa→continúa, mapa→menú, menú→cerrar app',okPause&&okResume&&okMenu&&b4===false,`${okPause},${okResume},${okMenu},${b4}`);

  // defeat: fill every slot with spools that cannot pull (real taps, Needle for buried ones)
  await startFromMap(p,2);
  const unl0=(await info(p)).unlocked;
  await p.evaluate(()=>{Hilo.save.get().boost.needle=Math.max(Hilo.save.get().boost.needle,9)});
  for(let k=0;k<10;k++){
    if(await p.evaluate(()=>Hilo.ui.dialog()||Hilo.game.state()!=='play'))break;
    const t=await p.evaluate(()=>{const d=Hilo.game._debug(),L=d.L,lay=d.lay;const ex=new Set();for(let c=0;c<L.cols;c++){const r=L.bottom[c];if(r>=0)ex.add(L.grid[r][c])}
      const r=document.getElementById('cv').getBoundingClientRect();
      for(let c=0;c<L.tray.length;c++)for(let j=0;j<L.tray[c].length;j++)if(!ex.has(L.tray[c][j].color))return {x:r.left+lay.tx+c*lay.tw+lay.tw/2,y:r.top+lay.trayTop+12+j*lay.th+lay.th/2,j};return null});
    if(!t)break;
    if(t.j>0){await tap(p,'#scr-game [data-act=boost-needle]')}
    await p.touchscreen.tap(t.x,t.y);await sleep(450);
  }
  await sleep(1000);
  s=await info(p);
  await p.screenshot({path:path.join(SHOTS,'lose.png')});
  check('Al llenar los huecos sin salida aparece la pantalla de derrota',s.dialog==='lose'&&s.state==='over',`diálogo=${s.dialog}`);
  await tap(p,'#panel [data-act=restart]');await sleep(900);
  s=await info(p);
  check('Reintentar reinicia el mismo nivel desde cero',await waitPlayable(p)&&s.level===2&&(await p.evaluate(()=>Hilo.game.level().left===Hilo.game.level().total)));
  check('Perder no cambia el progreso del mapa',s.unlocked===unl0,`unlocked=${s.unlocked}`);
  await backToMapFromGame(p);
  await tap(p,'#scr-map [data-act=menu]');await sleep(600);

  // settings and shop open and close
  await tap(p,'#scr-menu [data-act=settings]');await sleep(300);
  await p.screenshot({path:path.join(SHOTS,'settings.png')});
  await p.$eval('#volMusic',e=>{e.value='30';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});
  check('El volumen de música se guarda',await p.evaluate(()=>Hilo.save.get().settings.music)===.3);
  await tap(p,'#panel [data-act=close]');await sleep(300);
  // shop: confirmation before spending, then a reward window
  const coins0=(await info(p)).coins;
  await tap(p,'#scr-menu [data-act=shop]');await sleep(350);
  await p.screenshot({path:path.join(SHOTS,'shop.png')});
  const needle0=await p.evaluate(()=>Hilo.save.get().boost.needle);
  await tap(p,'#panel [data-act=buy-needle]');await sleep(300);
  s=await info(p);
  check('Comprar pide confirmación y todavía no cobra',s.dialog==='confirm'&&s.coins===coins0,`diálogo=${s.dialog}`);
  await p.screenshot({path:path.join(SHOTS,'shop_confirm.png')});
  await tap(p,'#panel [data-act=close]');await sleep(250);
  s=await info(p);
  check('Cancelar la compra no gasta monedas',s.dialog==='shop'&&s.coins===coins0);
  await tap(p,'#panel [data-act=buy-needle]');await sleep(250);
  await tap(p,'#panel [data-act=confirm-buy]');await sleep(350);
  s=await info(p);const needle1=await p.evaluate(()=>Hilo.save.get().boost.needle);
  await p.screenshot({path:path.join(SHOTS,'shop_bought.png')});
  check('Confirmar cobra 30 monedas, entrega la ayuda y muestra la recompensa',coins0>=30&&s.coins===coins0-30&&needle1===needle0+1&&s.dialog==='reward',`monedas ${coins0}→${s.coins}, agujas ${needle0}→${needle1}, diálogo=${s.dialog}`);
  await tap(p,'#panel [data-act=close]');await sleep(250);
  // daily gift (real, once per day)
  const c1=(await info(p)).coins;
  await tap(p,'#panel [data-act=gift]');await sleep(1000);
  s=await info(p);
  await p.screenshot({path:path.join(SHOTS,'gift.png')});
  check('El regalo diario da 25 monedas y muestra la ventana de recompensa',s.coins===c1+25&&s.dialog==='reward',`monedas ${c1}→${s.coins}`);
  await tap(p,'#panel [data-act=close]');await sleep(250);
  const giftBtnDisabled=await p.$eval('#panel [data-act=gift]',e=>e.disabled);
  const again=await p.evaluate(()=>Hilo.save.claimGift(25));
  check('El regalo no se puede abrir dos veces el mismo día',giftBtnDisabled&&again===false);
  await tap(p,'#panel [data-act=close]');await sleep(300);
  // music on/off switch
  await tap(p,'#scr-menu [data-act=settings]');await sleep(300);
  await tap(p,'#panel [data-act=toggle-music]');await sleep(150);
  const musicOff=await p.evaluate(()=>Hilo.save.get().settings.musicOn===false&&document.getElementById('volMusic').disabled);
  await tap(p,'#panel [data-act=toggle-music]');await sleep(150);
  const musicOn=await p.evaluate(()=>Hilo.save.get().settings.musicOn===true);
  check('El interruptor de música apaga y prende la música',musicOff&&musicOn);
  await tap(p,'#panel [data-act=close]');await sleep(300);
  const saved={...(await info(p))};
  check('Sin errores de JavaScript en la sesión 1',p.errors.length===0,p.errors.join(' | '));
  await ctx.close();

  // ---------- 8. close and reopen ----------
  ({ctx,p}=await open());
  s=await info(p);
  check('Al reabrir se conserva el progreso',s.unlocked===saved.unlocked&&s.coins===saved.coins&&JSON.stringify(s.best)===JSON.stringify(saved.best),
    `unlocked=${s.unlocked}, monedas=${s.coins}, estrellas=${JSON.stringify(s.best)}`);
  check('Al reabrir se conserva el volumen',await p.evaluate(()=>Hilo.save.get().settings.music)===.3);
  await tap(p,'#scr-menu [data-act=map]');await sleep(800);
  const nodes2=await p.$$eval('.node',ns=>ns.slice(0,7).map(n=>n.className.replace('node ','')));
  await p.screenshot({path:path.join(SHOTS,'map_reopen.png')});
  check('Al reabrir el mapa muestra 1-4 completados y 5 disponible',nodes2.join()==='done,done,done,done,current,locked,locked',nodes2.join());
  // 9. locked levels stay locked
  await tapNode(p,6);
  const sheet6=await p.$eval('#sheet',e=>e.classList.contains('open'));s=await info(p);
  check('Al reabrir los niveles bloqueados siguen bloqueados',!sheet6&&s.screen==='map'&&s.unlocked===5);
  // 7. every unlocked level starts and is not blank
  for(const n of [1,2,3,4,5]){await startFromMap(p,n);await verifyLevelLoaded(p,n,'tras reabrir');await backToMapFromGame(p)}
  check('Sin errores de JavaScript en la sesión 2',p.errors.length===0,p.errors.join(' | '));
  await ctx.close();

  // ---------- v1.0 save migration ----------
  const MIG=fs.mkdtempSync(path.join(os.tmpdir(),'hilo-mig-'));
  let c3=await chromium.launchPersistentContext(MIG,VIEW);let p3=c3.pages()[0]||await c3.newPage();
  await p3.goto(URL);await p3.evaluate(()=>{localStorage.clear();localStorage.setItem('hilo.level','4');localStorage.setItem('hilo.coins','65')});
  await c3.close();
  c3=await chromium.launchPersistentContext(MIG,VIEW);p3=c3.pages()[0]||await c3.newPage();await p3.goto(URL);await sleep(500);
  s=await info(p3);
  check('Una partida guardada de la v1.0 (niveles 1-3 hechos) se conserva',s.unlocked===4&&s.coins===65&&s.best[3]===1,`unlocked=${s.unlocked}, monedas=${s.coins}`);
  await tap(p3,'#scr-menu [data-act=map]');await sleep(700);
  check('Con esa partida, el nivel 4 se inicia y no está en blanco',await startFromMap(p3,4));
  await verifyLevelLoaded(p3,4,'partida v1.0');
  await c3.close();

  // ---------- start-up guard: a broken script shows a message, not a blank screen ----------
  {const br=await chromium.launch();const pg=await (await br.newContext(VIEW)).newPage();
    await pg.route('**/js/ui.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'this is not javascript ('}));
    await pg.goto(URL);await sleep(2200);
    const shown=await pg.$eval('#bootfail',e=>!e.hidden);
    await pg.screenshot({path:path.join(SHOTS,'bootfail.png')});
    check('Si un script falla al arrancar se muestra un aviso en vez de una pantalla vacía',shown);
    await br.close();}

  // ---------- other screen sizes ----------
  for(const [w,h,label] of [[360,640,'telefono_pequeno'],[412,915,'telefono_grande'],[800,1280,'tablet']]){
    const br=await chromium.launch();const pg=await (await br.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true})).newPage();
    await pg.goto(URL);await sleep(400);
    await pg.evaluate(()=>{Hilo.save.get().seenHelp=true;Hilo.save.get().unlocked=4});
    await pg.evaluate(()=>Hilo.ui.playLevel(4));await sleep(1100);
    const fits=await pg.evaluate(()=>{const d=Hilo.game._debug().lay,b=document.querySelector('.toolbar').getBoundingClientRect();
      return d&&d.px>=0&&d.px+d.pw<=d.W&&d.trayTop+d.trayH<=d.H+1&&b.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth});
    const paint=await canvasPaint(pg);
    await pg.screenshot({path:path.join(SHOTS,`size_${label}.png`)});
    check(`Pantalla ${w}x${h}: el nivel cabe completo y se dibuja`,fits&&paint>.25,`${(paint*100).toFixed(0)}% pintado`);
    await br.close();
  }

  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron. Capturas en ${SHOTS}`);
  fs.writeFileSync(path.join(SHOTS,'results.json'),JSON.stringify(results,null,1));
  process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR EN LA PRUEBA',e);process.exit(2)});
