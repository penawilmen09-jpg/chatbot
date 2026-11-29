/* Validates the 300 shipped levels (app/src/main/assets/js/levels.js).
   Run: node hilo-a-hilo/tests/levels.js
   Independent of the generator: it re-reads the data file and replays every
   level with the game's own rules (rules.js). */
const path=require('path');
global.window={};
const A=p=>path.resolve(__dirname,'../app/src/main/assets/js',p);
const R=require(A('rules.js'));
const {PAL,WORLDS}=require(A('worlds.js'));
require(A('levels.js'));
const MOT=require(path.resolve(__dirname,'../tools/motifs.js'));
const L=window.Hilo.LEVELS;

let pass=0,fail=0;
function check(name,ok,detail){ok?pass++:fail++;console.log(`${ok?'PASS':'FAIL'}  ${name}${detail?'  ('+detail+')':''}`)}
const errs=[];const err=(n,m)=>errs.push('nivel '+n+': '+m);

check('Hay exactamente 300 niveles numerados del 1 al 300',L.length===300&&L.every((l,i)=>l.n===i+1));
const sigs=new Set();let dup=0;
const keys=new Set(Object.keys(PAL));
for(const l of L){
  const n=l.n;
  // structure
  ['n','w','name','kind','diff','rows','knots','slots','tray','coins','goals','moves'].forEach(k=>{if(l[k]===undefined)err(n,'falta '+k)});
  if(l.w!==Math.ceil(n/30))err(n,'mundo incorrecto');
  const H=l.rows.length,W=l.rows[0].length;
  if(H<7||H>16||W<7||W>16)err(n,'tamaño fuera de rango '+W+'x'+H);
  l.rows.forEach((r,i)=>{if(r.length!==W)err(n,'fila '+i+' de ancho distinto');for(const ch of r)if(ch!=='#'&&ch!=='*'&&!keys.has(ch))err(n,'color desconocido '+ch)});
  l.knots.forEach(([y,x])=>{if(!(l.rows[y]&&R.isStitch(l.rows[y][x])))err(n,'nudo fuera de una puntada')});
  const nBlock=l.rows.join('').split('*').length-1;
  if(nBlock&&!(l.blockOpen>=2&&l.blockOpen<=l.tray.flat().length))err(n,'casillas bloqueadas que no se pueden abrir');
  if(!nBlock&&l.blockOpen)err(n,'blockOpen sin casillas bloqueadas');
  const TIER=n<=10?0:n<=30?1:n<=60?2:n<=100?3:n<=200?4:5;
  if(l.tier!==TIER)err(n,'banda de dificultad '+l.tier+' en vez de '+TIER);
  if(!(l.slots>=3&&l.slots<=6))err(n,'huecos '+l.slots);
  if(!(l.coins>0))err(n,'sin recompensa');
  if(!(l.diff>=1&&l.diff<=10))err(n,'dificultad '+l.diff);
  // spools parse and thread balance
  let spools;try{spools=l.tray.flat().map((s,i)=>R.parseSpool(s,i))}catch(e){err(n,e.message);continue}
  if(spools.some(s=>s.count<=0))err(n,'carrete vacío');
  const b=R.balance(l);
  Object.keys(b.need).forEach(k=>{if(b.need[k]!==b.have[k])err(n,'hilo '+k+': tablero '+b.need[k]+' carretes '+(b.have[k]||0))});
  Object.keys(b.have).forEach(k=>{if(!b.need[k])err(n,'carrete de color '+k+' que no está en el tablero')});
  const st=R.create(l);
  if(st.total!==l.goals.stitches||st.knots!==l.goals.knots||st.buttons!==l.goals.buttons)err(n,'objetivos no coinciden con el tablero');
  if(st.spoolTotal!==l.moves)err(n,'movimientos no coinciden con los carretes');
  // obstacles introduced gradually
  if(n<31&&l.knots.length)err(n,'nudos antes del nivel 31');
  if(n<41&&l.goals.buttons)err(n,'botones antes del nivel 41');
  if(n<61&&spools.some(s=>s.lock))err(n,'candados antes del nivel 61');
  if(n<81&&nBlock)err(n,'casillas bloqueadas antes del nivel 81');
  if(n<12&&spools.some(s=>s.hidden))err(n,'carretes ocultos antes del nivel 12');
  // unique board
  const sig=l.rows.join('/')+'|'+JSON.stringify(l.knots);if(sigs.has(sig))dup++;sigs.add(sig);
}
check('Todos los niveles tienen datos válidos (estructura, colores, hilo exacto, objetivos)',errs.length===0,errs.slice(0,6).join('; ')+(errs.length>6?' …'+errs.length:''));
check('Los 300 tableros son distintos entre sí',dup===0,dup+' repetidos');

// completable with the game's rules: by the greedy player or the planning (search) player,
// with one pocket less on levels 1-3
let solved=0;const notSolved=[],needsPlan=[0,0,0,0,0,0];
for(const l of L){const margin=l.n<=3?-1:0;let r=R.solve(l,{slotDelta:margin});
  if(!r.ok){r=R.search(l,{slotDelta:margin,budget:2500,width:3});if(r.ok)needsPlan[l.tier]++}
  if(r.ok)solved++;else notSolved.push(l.n)}
check('Los 300 niveles se pueden completar sin potenciadores con las reglas del juego (1-3 incluso con un hueco menos)',solved===300,solved+'/300'+(notSolved.length?' fallan: '+notSolved.slice(0,10).join(','):''));
check('Desde la banda Muy difícil hay niveles que solo salen planeando (la jugada que parece mejor lleva a perder)',needsPlan[3]>=5&&needsPlan[4]>=20&&needsPlan[5]>=20,needsPlan.join(' / '));

// thread: each spool holds much more thread, and more on harder levels
const BANDS=[[1,10],[11,30],[31,60],[61,100],[101,200],[201,300]];
const thread=BANDS.map(([a,b])=>{let t=0,k=0;L.slice(a-1,b).forEach(l=>l.tray.flat().forEach(x=>{t+=R.parseSpool(x).count;k++}));return t/k});
check('Los ovillos tienen mucho más hilo (al menos 12 puntadas de media en los fáciles)',thread[0]>=12,thread.map(x=>x.toFixed(1)).join(' → '));
check('El hilo por ovillo crece con la dificultad',thread.every((x,i)=>i===0||x>thread[i-1]));
check('Ningún ovillo trae menos de 4 puntadas de hilo (desde el nivel 9; 1-8 son los dibujos originales)',L.slice(8).every(l=>l.tray.flat().every(x=>R.parseSpool(x).count>=4)));
const big=BANDS.map(([a,b])=>{const s=L.slice(a-1,b);return s.reduce((t,l)=>t+l.rows.length*l.rows[0].length,0)/s.length});
check('El hilo va con el tamaño: los tableros crecen de banda en banda',big.every((x,i)=>i===0||x>=big[i-1]*.95)&&big[5]>=big[0]*1.6,big.map(x=>x.toFixed(0)).join(' → '));

// real defeat: a careless player (random reachable spool) loses, more often on harder bands
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const care=BANDS.map(([a,b])=>{let w=0,t=0;L.slice(a-1,b).forEach(l=>{const r=rng(l.n*7+3);for(let i=0;i<30;i++){t++;if(R.playRandom(l,r).ok)w++}});return w/t});
check('Se puede perder de verdad: jugando sin pensar se pierde cada vez más',care.every((x,i)=>i===0||x<=care[i-1]+.02)&&care[2]<=.4&&care[5]<=.12,care.map(x=>Math.round(x*100)+'%').join(' → ')+' de victorias al azar');
const neverLost=L.filter(l=>l.n>10&&l.kind!=='reward').filter(l=>{const r=rng(l.n*13+5);for(let i=0;i<30;i++)if(!R.playRandom(l,r).ok)return false;return true}).map(l=>l.n);
check('Desde el nivel 11, todo nivel normal se puede perder',neverLost.length===0,neverLost.slice(0,10).join(','));
check('Huecos: 5 en los fáciles, 4 en media/difícil, 3 en los más difíciles',L.every(l=>l.slots>=3&&l.slots<=5)&&L.slice(0,10).every(l=>l.slots===5)&&L.slice(200).filter(l=>l.kind==='normal').every(l=>l.slots===3));
check('Diez mundos de 30 niveles',WORLDS.length===10&&WORLDS.every(w=>L.filter(l=>l.w===w.id).length===30));
check('Cada mundo tiene 2 niveles de recompensa, 2 difíciles y 1 jefe',WORLDS.every(w=>{const k=L.filter(l=>l.w===w.id).map(l=>l.kind);return k.filter(x=>x==='reward').length===2&&k.filter(x=>x==='hard').length===2&&k.filter(x=>x==='boss').length===1}));
const avg=(w,f)=>{const a=L.filter(l=>l.w===w);return a.reduce((s,l)=>s+f(l),0)/a.length};
const area=[...Array(10)].map((_,i)=>avg(i+1,l=>l.rows.length*l.rows[0].length));
const diff=[...Array(10)].map((_,i)=>avg(i+1,l=>l.diff));
check('La dificultad media sube de mundo en mundo',diff.every((d,i)=>i===0||d>=diff[i-1]),diff.map(d=>d.toFixed(1)).join(' → '));
check('Los tableros crecen: el mundo 10 es al menos 1.8 veces el mundo 1',area[9]>=area[0]*1.8,area[0].toFixed(0)+' → '+area[9].toFixed(0)+' casillas');
const families=new Set(L.map(l=>l.name.split(' ')[0]));
check('Hay variedad de diseños (al menos 20 tipos distintos de bordado)',families.size>=20,families.size+' tipos');
const motifNames=new Set(MOT.originals.concat(MOT.extra).map(m=>m.name));
check('Los niveles 1-8 conservan los dibujos originales',L.slice(0,8).every((l,i)=>l.name===MOT.originals[i].name&&l.rows.join()===MOT.originals[i].map.join()));
check('Las mecánicas nuevas tienen nivel de introducción',[12,31,41,61,81].every(n=>L[n-1].intro));
check('Las casillas bloqueadas aparecen en los niveles avanzados',L.filter(l=>l.blockOpen).length>=60,L.filter(l=>l.blockOpen).length+' niveles');
check('Los niveles de recompensa pagan más que los normales del mismo mundo',WORLDS.every(w=>{const a=L.filter(l=>l.w===w.id);return Math.min(...a.filter(l=>l.kind==='reward').map(l=>l.coins))>Math.max(...a.filter(l=>l.kind==='normal').map(l=>l.coins))}));

// rule check: a blocked patch stays shut until enough spools are finished, then opens for good
{const def={rows:['R','*','B'],knots:[],slots:3,tray:[['R1'],['B1']],blockOpen:1};
 const st=R.create(def);R.drain(st);
 R.place(st,0,0);R.drain(st);const shut=st.blocked===1&&st.left===2;   // red waits: the patch covers it
 R.place(st,1,0);R.drain(st);                                          // blue finishes -> patch opens -> red pulls
 check('Regla: la casilla bloqueada no deja pasar y se abre al terminar los ovillos que marca',shut&&st.blocked===0&&R.isWon(st),JSON.stringify({shut,blocked:st.blocked,left:st.left}))}
console.log(`\n${pass} comprobaciones pasaron, ${fail} fallaron.`);
process.exit(fail?1:0);
