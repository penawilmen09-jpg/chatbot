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
  l.rows.forEach((r,i)=>{if(r.length!==W)err(n,'fila '+i+' de ancho distinto');for(const ch of r)if(ch!=='#'&&!keys.has(ch))err(n,'color desconocido '+ch)});
  l.knots.forEach(([y,x])=>{if(!(l.rows[y]&&l.rows[y][x]&&l.rows[y][x]!=='#'))err(n,'nudo fuera de una puntada')});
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
  if(n<61&&l.goals.buttons)err(n,'botones antes del nivel 61');
  if(n<91&&spools.some(s=>s.lock))err(n,'candados antes del nivel 91');
  if(n<12&&spools.some(s=>s.hidden))err(n,'carretes ocultos antes del nivel 12');
  // unique board
  const sig=l.rows.join('/')+'|'+JSON.stringify(l.knots);if(sigs.has(sig))dup++;sigs.add(sig);
}
check('Todos los niveles tienen datos válidos (estructura, colores, hilo exacto, objetivos)',errs.length===0,errs.slice(0,6).join('; ')+(errs.length>6?' …'+errs.length:''));
check('Los 300 tableros son distintos entre sí',dup===0,dup+' repetidos');

// completable with the game's rules: one pocket less than given (normal/reward), exact for hard/boss
let solved=0;const notSolved=[];
for(const l of L){const margin=l.n<=3?-1:0;const r=R.solve(l,{slotDelta:margin});if(r.ok)solved++;else notSolved.push(l.n)}
check('Los 300 niveles se pueden completar con las reglas del juego (niveles 1-3 incluso con un hueco menos)',solved===300,solved+'/300'+(notSolved.length?' fallan: '+notSolved.slice(0,10).join(','):''));
// and none needs a power-up: solve with exactly the given pockets also works
check('Ningún nivel necesita potenciadores (se completa con los huecos que da el nivel)',L.every(l=>R.solve(l).ok));

// worlds, special levels, variety, progression
const noSpare=L.filter(l=>{for(let k=1;k<=7;k++)if(R.solve(Object.assign({},l,{slots:k})).ok)return k===l.slots;return false}).length;
check('Dificultad: muchos niveles no dejan ningún hueco de sobra',noSpare>=60,noSpare+' de 300 usan todos sus huecos');
check('Dificultad: desde el nivel 4 ningún nivel normal da más de 4 huecos',L.filter(l=>l.n>3&&l.kind!=='reward').every(l=>l.slots<=4));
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
check('Las mecánicas nuevas tienen nivel de introducción',[12,31,61,91].every(n=>L[n-1].intro));
check('Los niveles de recompensa pagan más que los normales del mismo mundo',WORLDS.every(w=>{const a=L.filter(l=>l.w===w.id);return Math.min(...a.filter(l=>l.kind==='reward').map(l=>l.coins))>Math.max(...a.filter(l=>l.kind==='normal').map(l=>l.coins))}));

console.log(`\n${pass} comprobaciones pasaron, ${fail} fallaron.`);
process.exit(fail?1:0);
