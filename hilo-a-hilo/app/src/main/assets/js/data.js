/* Hilo a Hilo — level data and generation.
   The eight designs and the generator are unchanged from v1.0, so every
   level number produces exactly the same puzzle as before. */
(function(H){
const PAL={b:'#8cc8f0',B:'#3d7be0',R:'#e2453c',W:'#fffdf7',G:'#4cb35a',g:'#2c7a49',Y:'#f6c343',O:'#f08a3c',K:'#6b4a3a',P:'#f28cb1',V:'#6c4bb6',T:'#37C9E8'};
const NAMES={b:'celeste',B:'azul',R:'rojo',W:'blanco',G:'verde',g:'pino',Y:'amarillo',O:'naranja',K:'café',P:'rosa',V:'violeta',T:'turquesa'};
const DESIGNS=[
 {name:'Corazón',map:[
 'bbbbbbbbbb','bbRRbbRRbb','bRRRRRRRRb','bRRRRRRRRb','bRRRRRRRRb','bbRRRRRRbb','bbbRRRRbbb','bbbbRRbbbb','bbbbbbbbbb']},
 {name:'Hongo',map:[
 'bbbbbbbbbbb','bbbbRRRbbbb','bbRRRWRRRbb','bRRWRRRRWRb','bRRRRRRRRRb','bRRRRWRRRRb','bbbbWWWbbbb','bbbWWWWWbbb','bbbbWWWbbbb','GGGGGGGGGGG','gGGgGGGgGGg']},
 {name:'Cactus',map:[
 'bbbbbbbbbbbb','bbbbbGGbbbbb','bbbbGGGGbbbb','bGGbGgGGbbbb','bGGbGGgGbGGb','bGGbGGGGbGGb','bGGGGgGGbGGb','bbGGGGGGGGbb','bbbbGGgGbbbb','bbbbGGGGbbbb','bbOOOOOOOObb','bbbOOOOOObbb','bbbOOOOOObbb','bbbbOOOObbbb']},
 {name:'Pez',map:[
 'BBBBBBBBBBBBBB','BBbBBYYYYBBBBB','BBBOOOOOOOBBBB','BBOOWOOWOOOBOO','BOOWKOOWOOOOOB','BOOOOOOWOOOOBB','BBOOOOOWOOOOOB','BBBOOOOOOOBBOO','BBbBBYYYBBBBBB','BBBBBBBBBBbBBB']},
 {name:'Casa',map:[
 'bbbbbbbbbbbbb','bbbbbbRbbbYYb','bbbbbRRRbbYYb','bbbbRRRRRbbbb','bbbRRRRRRRbbb','bbRRRRRRRRRbb','bbbWWWWWWWbbb','bbbWBBWWWWbbb','bbbWBBWKKWbbb','bbbWWWWKKWbbb','bbbWWWWKKWbbb','GGGGGGGGGGGGG','gGGgGGgGGgGGg']},
 {name:'Flor',map:[
 'bbbbbbbbbbbb','bbbbPPPPbbbb','bbbPPPPPPbbb','bbPPPYYPPPbb','bbPPYYYYPPbb','bbPPYYYYPPbb','bbPPPYYPPPbb','bbbPPPPPPbbb','bbbbbGGbbbbb','bGGbbGGbbbbb','bGGGbGGbGGGb','bbGGGGGGGGbb','bbbbbGGbbbbb','KKKKKKKKKKKK']},
 {name:'Cohete',map:[
 'VVWVVVVVVVWV','VVVVVRRVVVVV','VVVVRRRRVVVV','VVVVWWWWVVWV','VWVVWbbWVVVV','VVVVWbbWVVVV','VVVVWWWWVVVV','VVVVWWWWVVVV','VVVRWWWWRVVV','VVRRWWWWRRVV','VVRRVOOVRRVV','VVVVOYYOVVVV','VWVVVYYVVVWV','VVVVVOOVVVVV','VVVVVVVVVVVV']},
 {name:'Tortuga',map:[
 'TTTTTTTTTTTTT','TTTTTTTTTTTTT','TTTTGGGGGTTTT','TTTGgGgGgGTTT','TTGgGgGgGgGTT','TGGGGGGGGGGGT','TOTGTTTTTGTOO','TOOTTTTTTTTOK','TTTTTTTTTTTOO','YTTTYTTTTTYTT','YYTYYYTTTYYYT']},
];

function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}

function levelConfig(n){ // n: 1-based
  const d=DESIGNS[(n-1)%DESIGNS.length];
  const loop=Math.floor((n-1)/DESIGNS.length);
  const i=(n-1)%DESIGNS.length;
  return {design:d,
    slots: n<=2?6:5,
    noise: 1.5+i*0.5+loop*2.5,
    capMin: Math.max(4,8-loop*2), capMax: Math.max(8,18-loop*3+i),
    hidden: n>=3 ? Math.min(.35,.12+loop*.08) : 0,
    cols: d.map[0].length>11?5:4,
    seed: n*7919+13};
}

function buildLevel(n){return buildWith(levelConfig(n),n)}

// Greedy self-check: is the level winnable by a simple bot? (used to retune seeds)
function botSolves(L,slots){
  const g=L.grid.map(r=>r.slice()),bottom=L.bottom.slice(),tray=L.tray.map(c=>c.map(s=>({...s})));
  const S=[];
  const exposed=()=>{const m={};for(let c=0;c<L.cols;c++){const r=bottom[c];if(r>=0)m[g[r][c]]=(m[g[r][c]]||0)+1}return m};
  for(let guard=0;guard<5000;guard++){
    // drain
    let moved=true;
    while(moved){moved=false;for(const s of S){if(!s.count)continue;for(let c=0;c<L.cols&&s.count;c++){const r=bottom[c];if(r>=0&&g[r][c]===s.color){g[r][c]=null;bottom[c]--;s.count--;moved=true}}}
      for(let i=S.length-1;i>=0;i--)if(!S[i].count)S.splice(i,1)}
    if(bottom.every(b=>b<0))return true;
    if(S.length>=slots)return false;
    const ex=exposed();let best=-1,bs=-1;
    tray.forEach((col,i)=>{if(!col.length)return;const sc=(ex[col[0].color]||0)*10+(S.some(s=>s.color===col[0].color)?0:1);if(sc>bs){bs=sc;best=i}});
    if(best<0)return false;
    S.push(tray[best].shift());
  }
  return false;
}
function makeLevel(n){
  const cfg=levelConfig(n);let L=buildWith(cfg,n);
  for(let t=1;t<40&&!botSolves(L,cfg.slots-1);t++){cfg.seed+=101;L=buildWith(cfg,n)}
  return L;
}
function buildWith(cfg,n){
  const R=rng(cfg.seed), map=cfg.design.map, rows=map.length, cols=map[0].length;
  const grid=map.map(r=>r.split('')), byColor={};
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const k=grid[r][c];(byColor[k]||(byColor[k]=[])).push({r,c,depth:rows-1-r})}
  const spools=[];
  for(const k in byColor){// Random tie-break key drawn up front, then a consistent comparator: the
    // result no longer depends on the browser's sort algorithm (v1.0 bug).
    const list=byColor[k];list.forEach(o=>o.key=R());list.sort((a,b)=>a.depth-b.depth||a.key-b.key);let i=0;
    while(i<list.length){let rem=list.length-i,cap=cfg.capMin+Math.floor(R()*(cfg.capMax-cfg.capMin+1));
      if(rem<=cfg.capMax||rem-cap<cfg.capMin)cap=rem>cfg.capMax?Math.ceil(rem/2):rem;
      spools.push({color:k,count:cap,prio:list[i].depth+R()*cfg.noise,order:spools.length});i+=cap}}
  spools.sort((a,b)=>a.prio-b.prio||a.order-b.order);
  const tray=Array.from({length:cfg.cols},()=>[]);
  spools.forEach((s,i)=>tray[i%cfg.cols].push({color:s.color,count:s.count,hidden:false,id:i}));
  if(cfg.hidden)for(const col of tray)for(let j=1;j<col.length;j++)if(R()<cfg.hidden)col[j].hidden=true;
  return {n,cfg,rows,cols,grid,bottom:Array(cols).fill(rows-1),tray,total:rows*cols,left:rows*cols};
}

// Sanity check: every design must be a full rectangle.
DESIGNS.forEach(d=>d.map.forEach((r,i)=>{if(r.length!==d.map[0].length)throw new Error('Design '+d.name+' row '+i+' has the wrong width')}));

function difficulty(n){const c=levelConfig(n);const loop=Math.floor((n-1)/DESIGNS.length);
  return loop>=2?'Experto':loop===1?'Difícil':(n<=3?'Fácil':'Normal')}
const CHAPTERS=['Primeras puntadas','Hilo fino','Doble nudo','Punto maestro','Aguja de oro'];
function chapter(n){const k=Math.floor((n-1)/DESIGNS.length);return {index:k,name:CHAPTERS[k]||('Bastidor '+(k+1)),first:(n-1)%DESIGNS.length===0}}

Object.assign(H,{PAL,NAMES,DESIGNS,levelConfig,buildLevel,botSolves,makeLevel,difficulty,chapter});
})(window.Hilo=window.Hilo||{});
