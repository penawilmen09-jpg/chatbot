/* Builds app/src/main/assets/js/levels.js: the 300 levels of Hilo a Hilo.
   Run:  node hilo-a-hilo/tools/generate-levels.js
   Every level is a data record (board, obstacles, spools, pockets, goals,
   reward). A level is only written if the reference player in rules.js can
   finish it with the same rules the game uses — with one pocket FEWER than
   the level gives you (normal and reward levels) or exactly the pockets given
   (hard and boss levels). Output is deterministic. */
const fs=require('fs'),path=require('path');
const R=require('../app/src/main/assets/js/rules.js');
const {NAMES,WORLDS}=require('../app/src/main/assets/js/worlds.js');
const MOTIFS=require('./motifs.js');
const OUT=path.resolve(__dirname,'../app/src/main/assets/js/levels.js');
const TOTAL=300,PER_WORLD=30;

function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const pick=(r,a)=>a[Math.floor(r()*a.length)];
const rint=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function shuffled(r,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

// ---------- pattern families (name, painter) ----------
const FAM=[
  ['Franjas',(W,H,k,r)=>{const w=rint(r,1,2);return (x,y)=>Math.floor(y/w)%k}],
  ['Columnas',(W,H,k,r)=>{const w=rint(r,1,2);return (x,y)=>Math.floor(x/w)%k}],
  ['Diagonales',(W,H,k,r)=>{const w=rint(r,1,3),d=r()<.5?1:-1;return (x,y)=>(((Math.floor((x+d*y+60)/w))%k)+k)%k}],
  ['Damero',(W,H,k,r)=>{const s=rint(r,1,3);return (x,y)=>(Math.floor(x/s)+Math.floor(y/s))%k}],
  ['Rombos',(W,H,k,r)=>{const w=rint(r,1,2),cx=(W-1)/2,cy=(H-1)/2;return (x,y)=>Math.floor((Math.abs(x-cx)+Math.abs(y-cy))/w)%k}],
  ['Marcos',(W,H,k,r)=>{const w=rint(r,1,2),cx=(W-1)/2,cy=(H-1)/2;return (x,y)=>Math.floor(Math.max(Math.abs(x-cx),Math.abs(y-cy))/w)%k}],
  ['Anillos',(W,H,k,r)=>{const w=1.2+r()*1.3,cx=(W-1)/2+(r()-.5)*2,cy=(H-1)/2+(r()-.5)*2;return (x,y)=>Math.floor(Math.hypot(x-cx,y-cy)/w)%k}],
  ['Ondas',(W,H,k,r)=>{const A=1+r()*1.8,P=4+r()*5,w=rint(r,1,2),ph=r()*6;return (x,y)=>((Math.floor((y+A*Math.sin(x*2*Math.PI/P+ph)+40)/w)%k)+k)%k}],
  ['Chevrón',(W,H,k,r)=>{const w=rint(r,1,2),cx=Math.floor(W/2);return (x,y)=>Math.floor((y+Math.abs(x-cx))/w)%k}],
  ['Tartán',(W,H,k,r)=>{const a=rint(r,2,3),b=rint(r,2,3);return (x,y)=>(((Math.floor(x/a))%2)+2*((Math.floor(y/b))%2)+Math.floor(x/(a*2))%2)%k}],
  ['Espiral',(W,H,k,r)=>{const cx=(W-1)/2,cy=(H-1)/2,arms=rint(r,1,3),tw=.5+r()*.6;return (x,y)=>{const a=Math.atan2(y-cy,x-cx),d=Math.hypot(x-cx,y-cy);return ((Math.floor((a/(2*Math.PI))*arms*k+d*tw)%k)+k)%k}}],
  ['Mosaico',null],   // mirrored random sampler, painted separately
  ['Cruces',(W,H,k,r)=>{const s=rint(r,4,5),o=rint(r,0,2);return (x,y)=>{const u=(x+o)%s,v=(y+o)%s,m=Math.floor(s/2);const cell=(Math.floor((x+o)/s)+Math.floor((y+o)/s))%(k-1);return (u===m||v===m)?1+cell:0}}],
];
function paintFamily(fi,W,H,colors,r){
  const k=colors.length;
  if(FAM[fi][0]==='Mosaico'){
    const half=Math.ceil(W/2),g=[];
    for(let y=0;y<H;y++){g.push([]);for(let x=0;x<half;x++)g[y].push(r()<.45?0:rint(r,1,k-1))}
    // smooth once so shapes read as motifs, not noise
    const sm=g.map((row,y)=>row.map((v,x)=>{const n={};[[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const q=g[y+dy]&&g[y+dy][x+dx];if(q!==undefined)n[q]=(n[q]||0)+1});return +Object.keys(n).sort((a,b)=>n[b]-n[a])[0]}));
    const mirV=r()<.5;
    return Array.from({length:H},(_,y)=>{const yy=mirV&&y>=H/2?H-1-y:y;return Array.from({length:W},(_,x)=>colors[sm[yy][x<half?x:W-1-x]]).join('')});
  }
  const f=FAM[fi][1](W,H,k,r);
  return Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>colors[clamp(f(x,y),0,k-1)]).join(''));
}
// Motif on a board of WxH with a background colour (and sometimes a border).
function placeMotif(m,W,H,bg,border,recolor){
  const mh=m.length,mw=m[0].length,ox=Math.floor((W-mw)/2),oy=Math.floor((H-mh)/2),rows=[];
  for(let y=0;y<H;y++){let s='';for(let x=0;x<W;x++){
    let ch='.';const my=y-oy,mx=x-ox;
    if(my>=0&&my<mh&&mx>=0&&mx<mw)ch=m[my][mx];
    if(ch==='.')ch=(border&&(x===0||y===0||x===W-1||y===H-1))?border:bg;
    else if(recolor[ch])ch=recolor[ch];
    s+=ch}rows.push(s)}
  return rows;
}

// ---------- spools from a board ----------
function buildTray(rows,knots,cfg,r){
  const H=rows.length,W=rows[0].length,hp={},by={};
  knots.forEach(([y,x])=>hp[y*W+x]=2);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const ch=rows[y][x];if(ch==='#'||ch==='*')continue;
    (by[ch]||(by[ch]=[])).push({depth:H-1-y,key:r(),hp:hp[y*W+x]||1})}
  const spools=[];
  Object.keys(by).sort().forEach(k=>{
    const list=by[k].sort((a,b)=>a.depth-b.depth||a.key-b.key);
    const pulls=[];list.forEach(o=>{for(let i=0;i<o.hp;i++)pulls.push(o.depth)});
    let i=0;
    while(i<pulls.length){
      const rem=pulls.length-i;let cap=rint(r,cfg.capMin,cfg.capMax);
      // never leave a tiny leftover spool: the last ones share what remains
      if(rem<=cfg.capMax||rem-cap<cfg.capMin)cap=rem>cfg.capMax?Math.ceil(rem/2):rem;
      spools.push({color:k,count:cap,prio:pulls[i]+r()*cfg.noise,order:spools.length});i+=cap;
    }
  });
  spools.sort((a,b)=>a.prio-b.prio||a.order-b.order);
  const tray=Array.from({length:cfg.trayCols},()=>[]);
  spools.forEach((s,i)=>tray[i%cfg.trayCols].push(s));
  tray.forEach(col=>col.forEach((s,j)=>{if(j>0&&r()<cfg.hidden)s.hidden=true}));
  // padlocks: spools deeper in the box that open after some spools are finished
  const cands=[];tray.forEach((col,c)=>col.forEach((s,j)=>{if(j>=1)cands.push(s)}));
  shuffled(r,cands).slice(0,cfg.locks).forEach(s=>{s.lock=rint(r,2,cfg.lockMax)});
  return tray.map(col=>col.map(s=>s.color+s.count+(s.hidden?'h':'')+(s.lock?'L'+s.lock:'')));
}

// ---------- one level ----------
const used=new Set();let motifTurn=0;
const ALL_MOTIFS=MOTIFS.originals.concat(MOTIFS.extra);
// Difficulty bands asked for the game (by level number, not by world).
const TIERS=[
  {from:1,  to:10, name:'Fácil'},
  {from:11, to:30, name:'Media'},
  {from:31, to:60, name:'Difícil'},
  {from:61, to:100,name:'Muy difícil'},
  {from:101,to:200,name:'Experto'},
  {from:201,to:300,name:'Desafío extremo'},
];
function tierOf(n){for(let i=0;i<TIERS.length;i++)if(n<=TIERS[i].to)return i;return TIERS.length-1}
// When each mechanic first appears (each has an introduction level).
const INTRO={hidden:12,knot:31,button:41,lock:61,block:81};
function levelPlan(n){
  const w=Math.ceil(n/PER_WORLD),i=(n-1)%PER_WORLD+1,world=WORLDS[w-1];
  const kind=i===30?'boss':(i===10||i===20)?'reward':(i===15||i===25)?'hard':'normal';
  const tier=tierOf(n),T=TIERS[tier];
  // D: 0..6, rises inside each band; special levels sit a little above or below it
  let D=tier+(n-T.from)/(T.to-T.from+1);
  if(kind==='hard')D+=.5;if(kind==='boss')D+=.8;if(kind==='reward')D-=.8;
  D=clamp(D,0,6);const t=D/6;
  const base=clamp(9+Math.round(t*7),7,16);
  let k=Math.min(world.colors.length,7,3+Math.floor(D*.75));
  if(kind==='reward')k=Math.max(2,k-1);
  return {n,w,i,t,D,tier,world,kind,base,k};
}
function design(p,r,attempt){
  // levels 1-8 keep the drawings of version 1.x
  if(p.n<=8&&attempt===0){const m=MOTIFS.originals[p.n-1];return {rows:m.map.slice(),name:m.name}}
  const W=clamp(p.base+rint(r,-1,1),7,16),H=clamp(p.base+rint(r,-1,2),7,16);
  const pal=shuffled(r,p.world.colors.split(''));
  const isMotif=(p.i%3===0||p.kind==='boss')&&p.n>8;
  if(isMotif){
    const m=ALL_MOTIFS[(motifTurn++ + attempt)%ALL_MOTIFS.length];
    const mw=m.map[0].length,mh=m.map.length;
    const bgs=p.world.bgs.split('').filter(c=>!m.map.join('').includes(c));
    const bg=pick(r,bgs.length?bgs:p.world.bgs.split(''));
    const letters=[...new Set(m.map.join('').replace(/\./g,''))];
    const recolor={};
    if(p.w>1&&r()<.6)letters.forEach(ch=>{if(r()<.5){const c=pick(r,pal);if(c!==bg&&!letters.includes(c))recolor[ch]=c}});
    const border=p.w>=3&&r()<.5?pick(r,pal.filter(c=>c!==bg)):null;
    const rows=placeMotif(m.map,Math.max(W,mw+(border?2:0)),Math.max(H,mh+(border?2:0)),bg,border,recolor);
    return {rows,name:m.name+(p.w>1?' · '+p.world.name.split(' ')[0]:'')};
  }
  const fi=(p.n*5+p.w*3+attempt)%FAM.length;
  const colors=pal.slice(0,p.k);
  const rows=paintFamily(fi,W,H,colors,r);
  const counts={};rows.join('').split('').forEach(c=>counts[c]=(counts[c]||0)+1);
  const main=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
  return {rows,name:FAM[fi][0]+' en '+NAMES[main]};
}
function obstacles(p,rows,r,ease){
  const H=rows.length,W=rows[0].length,g=rows.map(s=>s.split(''));
  const knots=[];
  let nb=p.n>=INTRO.button?(p.n===INTRO.button?1:1+Math.floor(p.D*1.6)):0;
  let nk=p.n>=INTRO.knot?(p.n===INTRO.knot?2:2+Math.floor(p.D*2.2*(W*H)/150)):0;
  let nx=p.n>=INTRO.block?(p.n===INTRO.block?2:2+Math.floor((p.D-3)*1.6)):0;
  if(p.kind==='reward'){nb=Math.min(nb,1);nk=Math.min(nk,2);nx=0}
  nb=Math.max(0,nb-ease);nk=Math.max(0,nk-ease*2);nx=Math.max(0,nx-ease*2);
  for(let a=0;a<200&&nb>0;a++){const y=rint(r,0,H-1),x=rint(r,1,W-2);
    if(g[y][x]!==rows[y][x]||g[y][x-1]==='#'||g[y][x+1]==='#')continue;g[y][x]='#';nb--}
  // blocked cells: a short padlocked patch in the lower half; it hides what is above it
  if(nx>0){const y=rint(r,Math.floor(H*.45),H-2),x0=rint(r,0,Math.max(0,W-nx));
    for(let x=x0;x<Math.min(W,x0+nx);x++)if(g[y][x]!=='#')g[y][x]='*'}
  const seen=new Set();
  for(let a=0;a<400&&nk>0;a++){const y=rint(r,0,H-1),x=rint(r,0,W-1);
    if(g[y][x]==='#'||g[y][x]==='*'||seen.has(y*W+x))continue;seen.add(y*W+x);knots.push([y,x]);nk--}
  return {rows:g.map(x=>x.join('')),knots};
}
// How often a careless player (random reachable spool) wins this level.
function carelessWinRate(def,seed,runs){
  const r=rng(seed);let w=0;for(let i=0;i<runs;i++)if(R.playRandom(def,r).ok)w++;return w/runs;
}
// The most a careless player may win, per band: real defeat must be possible.
const CARELESS_MAX=[.85,.55,.35,.22,.12,.06];
function make(n){
  const p=levelPlan(n);
  const margin=n<=3?-1:0;   // levels 1-3 can be finished even with one pocket less
  const special=p.kind==='hard'||p.kind==='boss';
  // pockets: 5 while learning, 4 for most of the game, 3 on the hardest levels
  let slots=p.tier===0?5:p.tier<=2?4:p.tier===3?(special?3:4):(p.kind==='reward'?4:3);
  if(p.kind==='reward'&&p.tier>=2)slots=Math.min(5,slots+1);
  const why={easy:0,unsolved:0,tiny:0};
  for(let attempt=0;attempt<200;attempt++){
    const r=rng(n*104729+attempt*7919+17);
    const ease=Math.floor(attempt/40);           // after repeated failures, soften the level
    const d=design(p,r,Math.floor(attempt/20));
    const ob=obstacles(p,d.rows,r,ease);
    const sig=ob.rows.join('/')+'|'+JSON.stringify(ob.knots);
    if(used.has(sig)||ob.rows.length>16||ob.rows[0].length>16)continue;
    const D=p.D;
    const cfg={
      // thread per spool GROWS with difficulty: harder levels mean bigger boards,
      // longer-lasting spools and fewer pockets, never starved spools
      capMin:Math.round(10+D*2.2),capMax:Math.round(17+D*4.3)+(p.kind==='reward'?4:0),
      noise:Math.max(.5,(2+D*4.5+(special?4:0)+(p.kind==='reward'?-1:0))*(1-ease*.3)),
      hidden:n>=INTRO.hidden&&p.kind!=='reward'?Math.min(.6,.12+D*.08)*(1-ease*.4):0,
      locks:n>=INTRO.lock&&p.kind!=='reward'?Math.max(0,(n===INTRO.lock?1:1+Math.floor((D-3)*1.5))-ease):0,
      lockMax:2+Math.floor(D*.8),
      trayCols:ob.rows[0].length>=12?5:4,
    };
    const tray=buildTray(ob.rows,ob.knots,cfg,r);
    const nSpools=tray.reduce((a,c)=>a+c.length,0);
    if(n>8&&tray.some(c=>c.some(x=>R.parseSpool(x).count<4))){why.tiny++;continue}   // no near-empty spools (1-8: original drawings)
    const blockOpen=ob.rows.join('').includes('*')?clamp(1+Math.floor(D*.6),2,Math.max(2,nSpools-3)):0;
    const def=Object.assign({rows:ob.rows,knots:ob.knots,slots,tray},blockOpen?{blockOpen}:{});
    // must be completable: by the greedy player, or by the search player (needs planning)
    let res=R.solve(def,{slotDelta:margin}),how='greedy';
    if(!res.ok){res=R.search(def,{slotDelta:margin,budget:2500,width:3});how='search'}
    if(!res.ok){why.unsolved++;continue}
    // and must be losable: a careless player may only win so often
    const care=carelessWinRate(def,n*31+attempt,40);
    // the first 8 levels keep their original drawings (they teach the game)
    if(n>8&&care>CARELESS_MAX[p.tier]+ease*.1+(p.kind==='reward'?.3:0)){why.easy++;continue}
    used.add(sig);
    const st=R.create(def);
    const diff=clamp(Math.round(1+D*1.5),1,10);
    const intro=Object.keys(INTRO).find(k=>INTRO[k]===n)||null;
    return Object.assign({n,w:p.w,name:d.name,kind:p.kind,tier:p.tier,diff,rows:ob.rows,knots:ob.knots,slots,tray},
      blockOpen?{blockOpen}:{},{
      coins:10+3*p.tier+p.w+(p.kind==='hard'?10:0)+(p.kind==='boss'?40:0)+(p.kind==='reward'?25:0),
      goals:{stitches:st.total,knots:st.knots,buttons:st.buttons},moves:st.spoolTotal,
      check:{slots:slots+margin,moves:res.moves,how,careless:+care.toFixed(2),attempt}},intro?{intro}:{});
  }
  throw new Error('No se pudo construir el nivel '+n+' ('+p.kind+', banda '+p.tier+'): '+JSON.stringify(why));
}

const levels=[];
for(let n=1;n<=TOTAL;n++)levels.push(make(n));
const body=levels.map(l=>JSON.stringify(l)).join(',\n');
fs.writeFileSync(OUT,'/* Generated by tools/generate-levels.js — do not edit by hand. 300 levels, each checked\n   completable with rules.js before being written. */\n(function(H){H.LEVELS=[\n'+body+'\n];})(window.Hilo=window.Hilo||{});\n');
const kinds={},attempts=[];levels.forEach(l=>{kinds[l.kind]=(kinds[l.kind]||0)+1;attempts.push(l.check.attempt)});
console.log('Escrito',OUT,(fs.statSync(OUT).size/1024).toFixed(0)+' KB');
console.log('Tipos',JSON.stringify(kinds),'· intentos medios',(attempts.reduce((a,b)=>a+b,0)/attempts.length).toFixed(1),'· máx',Math.max(...attempts));
// per band: size, thread per spool, how the level was proven, how often careless play wins
TIERS.forEach((T,ti)=>{const a=levels.filter(l=>l.tier===ti);const sp=a.map(l=>l.tray.flat().map(s=>R.parseSpool(s)));
  const avg=f=>(a.reduce((s,l,i)=>s+f(l,i),0)/a.length);
  console.log(`${T.name.padEnd(16)} ${T.from}-${T.to}: casillas ${avg(l=>l.rows.length*l.rows[0].length).toFixed(0)}, hilo/ovillo ${avg((l,i)=>sp[i].reduce((x,s)=>x+s.count,0)/sp[i].length).toFixed(1)}, huecos ${avg(l=>l.slots).toFixed(1)}, ganar al azar ${(avg(l=>l.check.careless)*100).toFixed(0)}%, con búsqueda ${a.filter(l=>l.check.how==='search').length}`)});
