/* Hilo a Hilo — the rules, in one place.
   Used by the game (game.js), the level generator (tools/generate-levels.js),
   the hint power-up and the tests, so "this level can be completed" is checked
   with exactly the rules the player plays with.

   Board: rows x cols cells. A cell is '' (empty), '#' (sewn button), '*'
   (blocked cell: a padlocked patch that opens for good once def.blockOpen
   spools have been finished) or a colour key. hp[] is 2 for a knot (needs two pulls), 1 otherwise.
   Only the lowest remaining cell of each column is reachable.
   A spool in a pocket pulls, once per tick, the LEFTMOST reachable stitch of
   its colour. A button falls off when a stitch beside it (same row) is gone
   and it is the lowest cell of its column.
   Written in ES5-style syntax so it runs on old Android WebViews. */
(function(root,factory){
  var api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else{root.Hilo=root.Hilo||{};root.Hilo.rules=api;}
})(this,function(){
var MAX_SLOTS=7;

// "R12" "b8h" "G10L3" -> {color,count,hidden,lock}
function parseSpool(s,id){
  var m=/^([A-Za-z])(\d+)(h?)(?:L(\d+))?$/.exec(s);
  if(!m)throw new Error('Carrete inválido: '+s);
  return {id:id,color:m[1],count:+m[2],cap:+m[2],hidden:!!m[3],lock:m[4]?+m[4]:0};
}

function isStitch(v){return !!v&&v!=='#'&&v!=='*'}
function create(def){
  var rows=def.rows.length,cols=def.rows[0].length,cells=[],hp=[],i,r,c;
  for(r=0;r<rows;r++){
    if(def.rows[r].length!==cols)throw new Error('Fila '+r+' con ancho distinto');
    for(c=0;c<cols;c++){var ch=def.rows[r][c];cells.push(ch==='.'?'':ch);hp.push(ch==='.'||ch==='*'?0:1)}
  }
  var knots=def.knots||[];
  for(i=0;i<knots.length;i++)hp[knots[i][0]*cols+knots[i][1]]=2;
  var id=0,tray=def.tray.map(function(col){return col.map(function(s){return parseSpool(s,id++)})});
  var st={rows:rows,cols:cols,cells:cells,hp:hp,bottom:[],tray:tray,
    slots:[],slotCap:def.slots,completed:0,left:0,buttons:0,knots:0,blocked:0,blockOpen:def.blockOpen||0,history:[],seq:0};
  for(i=0;i<MAX_SLOTS;i++)st.slots.push(null);
  for(i=0;i<cells.length;i++){if(cells[i]==='#')st.buttons++;else if(cells[i]==='*')st.blocked++;else if(cells[i]){st.left+=hp[i];if(hp[i]===2)st.knots++}}
  for(c=0;c<cols;c++){st.bottom.push(rows-1);settle(st,c)}
  st.total=st.left;st.totalButtons=st.buttons;st.spoolTotal=countTray(st);
  return st;
}
function clone(st){
  return {rows:st.rows,cols:st.cols,cells:st.cells.slice(),hp:st.hp.slice(),bottom:st.bottom.slice(),
    tray:st.tray.map(function(col){return col.map(function(s){return {id:s.id,color:s.color,count:s.count,cap:s.cap,hidden:s.hidden,lock:s.lock}})}),
    slots:st.slots.map(function(s){return s?{id:s.id,color:s.color,count:s.count,cap:s.cap,col:s.col,seq:s.seq,lock:0,hidden:false}:null}),
    slotCap:st.slotCap,completed:st.completed,left:st.left,buttons:st.buttons,knots:st.knots,blocked:st.blocked,blockOpen:st.blockOpen,
    history:st.history.slice(),seq:st.seq,total:st.total,totalButtons:st.totalButtons,spoolTotal:st.spoolTotal};
}
function countTray(st){var n=0;st.tray.forEach(function(c){n+=c.length});return n}
function at(st,r,c){return st.cells[r*st.cols+c]}

// Lower bottom[c] past empty cells and drop loose buttons.
function settle(st,c){
  for(;;){
    var r=st.bottom[c];
    while(r>=0&&at(st,r,c)==='')r--;
    st.bottom[c]=r;
    if(r>=0&&at(st,r,c)==='#'&&buttonLoose(st,r,c)){st.cells[r*st.cols+c]='';st.buttons--;st._fell=(st._fell||[]);st._fell.push([r,c]);continue}
    return;
  }
}
function buttonLoose(st,r,c){
  return (c>0&&at(st,r,c-1)==='')||(c<st.cols-1&&at(st,r,c+1)==='');
}
function settleAll(st){for(var c=0;c<st.cols;c++)settle(st,c)}

function exposedColor(st,c){var r=st.bottom[c];if(r<0)return null;var v=at(st,r,c);return isStitch(v)?v:null}
function exposedSet(st){var s={};for(var c=0;c<st.cols;c++){var v=exposedColor(st,c);if(v)s[v]=(s[v]||0)+1}return s}
function freeSlot(st){for(var i=0;i<st.slotCap;i++)if(!st.slots[i])return i;return -1}
function isLocked(st,s){return s.lock>0&&st.completed<s.lock}
function canPick(st,c,j,needle){
  var col=st.tray[c];if(!col||!col[j])return false;
  if(j>0&&!needle)return false;
  if(isLocked(st,col[j]))return false;
  return freeSlot(st)>=0;
}
function place(st,c,j){
  var i=freeSlot(st),s=st.tray[c][j];
  st.tray[c].splice(j,1);
  if(st.tray[c][0])st.tray[c][0].hidden=false;
  st.slots[i]={id:s.id,color:s.color,count:s.count,cap:s.cap||s.count,col:c,seq:++st.seq,lock:0,hidden:false};
  st.history.push(s.id);
  return i;
}
// One round: every pocket pulls at most one stitch. Returns the events.
function tick(st){
  var ev=[],i,s;
  st._fell=[];
  for(i=0;i<st.slotCap;i++){
    s=st.slots[i];if(!s||s.count<=0)continue;
    for(var c=0;c<st.cols;c++){
      var r=st.bottom[c];if(r<0)continue;var k=r*st.cols+c;
      if(st.cells[k]===s.color){
        st.hp[k]--;s.count--;st.left--;
        var removed=st.hp[k]<=0;
        if(removed){st.cells[k]='';settle(st,c);if(c>0)settle(st,c-1);if(c<st.cols-1)settle(st,c+1)}
        else st.knots--;
        ev.push({type:'pull',slot:i,r:r,c:c,color:s.color,removed:removed});
        break;
      }
    }
  }
  for(i=0;i<st.slotCap;i++){s=st.slots[i];if(s&&s.count<=0){st.slots[i]=null;st.completed++;ev.push({type:'done',slot:i,color:s.color,id:s.id})}}
  if(st.blocked>0&&st.completed>=st.blockOpen){   // blocked patches open for good
    for(var k=0;k<st.cells.length;k++)if(st.cells[k]==='*'){st.cells[k]='';ev.push({type:'unblock',r:Math.floor(k/st.cols),c:k%st.cols})}
    st.blocked=0;settleAll(st);
  }
  if(st._fell.length)st._fell.forEach(function(p){ev.push({type:'button',r:p[0],c:p[1]})});
  st._fell=[];
  return ev;
}
function canPull(st){
  for(var i=0;i<st.slotCap;i++){var s=st.slots[i];if(!s||s.count<=0)continue;
    for(var c=0;c<st.cols;c++)if(exposedColor(st,c)===s.color)return true}
  for(i=0;i<st.slotCap;i++)if(st.slots[i]&&st.slots[i].count<=0)return true;
  return false;
}
function drain(st){var n=0,guard=0;while(canPull(st)&&guard++<100000)n+=tick(st).length;return n}
function isWon(st){return st.left===0&&st.buttons===0}
function anyPickableTop(st){for(var c=0;c<st.tray.length;c++){var s=st.tray[c][0];if(s&&!isLocked(st,s))return true}return false}
// Nothing moves and the player has no normal move left.
function isStuck(st){return !isWon(st)&&!canPull(st)&&!(freeSlot(st)>=0&&anyPickableTop(st))}

// ---------- power-ups (each changes the board for real) ----------
function addSlot(st){if(st.slotCap>=MAX_SLOTS)return false;st.slotCap++;return true}
// Undo: the last spool placed that is still in a pocket goes back on top of its column.
function undo(st){
  for(var h=st.history.length-1;h>=0;h--){
    var id=st.history[h];
    for(var i=0;i<st.slotCap;i++){var s=st.slots[i];
      if(s&&s.id===id){st.slots[i]=null;st.history.splice(h,1);
        var c=Math.min(s.col,st.tray.length-1);
        if(st.tray[c][0])st.tray[c][0].hidden=false;
        st.tray[c].unshift({id:s.id,color:s.color,count:s.count,cap:s.cap,hidden:false,lock:0});return {slot:i,col:c}}}
  }
  return null;
}
function shuffle(st,rand){
  var all=[];st.tray.forEach(function(c){c.forEach(function(s){all.push(s)})});
  for(var i=all.length-1;i>0;i--){var j=Math.floor(rand()*(i+1)),t=all[i];all[i]=all[j];all[j]=t}
  var ex=exposedSet(st);
  all.sort(function(a,b){var la=isLocked(st,a)?1:0,lb=isLocked(st,b)?1:0;if(la!==lb)return la-lb;return (ex[b.color]?1:0)-(ex[a.color]?1:0)});
  st.tray.forEach(function(c){c.length=0});
  all.forEach(function(s,i){s.hidden=false;st.tray[i%st.tray.length].push(s)});
  return all.length>0;
}
// Scissors: cut every button off and untie every knot. A knot needed two
// pulls, so one spool of that colour loses one stitch of thread to match.
function cut(st){
  var changed=false,k,c;
  for(k=0;k<st.cells.length;k++){
    if(st.cells[k]==='#'){st.cells[k]='';st.buttons--;changed=true}
    else if(st.hp[k]===2){
      st.hp[k]=1;st.knots--;st.left--;changed=true;
      takeThread(st,st.cells[k]);
    }
  }
  for(c=0;c<st.cols;c++)settle(st,c);
  return changed;
}
function takeThread(st,color){
  var best=null,where=null;
  st.tray.forEach(function(col){col.forEach(function(s){if(s.color===color&&s.count>0&&(!best||s.count>best.count)){best=s;where=col}})});
  if(best){best.count--;if(best.count===0)where.splice(where.indexOf(best),1);return}
  for(var i=0;i<st.slotCap;i++){var s=st.slots[i];if(s&&s.color===color&&s.count>0){s.count--;return}}
}

// ---------- the reference player (hint power-up, generator, tests) ----------
// Looks one move ahead: tries each reachable spool, lets the board settle,
// and keeps the move that pulls most and keeps pockets free.
function bestMove(st){
  var best=null,bs=-1e9;
  if(freeSlot(st)<0)return null;
  var low={};for(var c=0;c<st.cols;c++){for(var r=st.bottom[c],d=0;r>=0&&d<3;r--,d++){var v=at(st,r,c);if(isStitch(v))low[v]=(low[v]||0)+(3-d)}}
  for(c=0;c<st.tray.length;c++){
    var s=st.tray[c][0];if(!s||isLocked(st,s))continue;
    var t=clone(st),before=t.left+t.buttons,done0=t.completed;
    place(t,c,0);drain(t);
    var gain=before-(t.left+t.buttons),fin=t.completed-done0,free=0;
    for(var i=0;i<t.slotCap;i++)if(!t.slots[i])free++;
    var sc=gain*1.0+fin*6+free*2.5+(low[s.color]||0)*.3-(gain===0?6:0)+(isWon(t)?1000:0);
    if(sc>bs+1e-9){bs=sc;best={c:c,score:sc}}
  }
  return best;
}
// Search player: depth-first over the moves the greedy player ranks best,
// remembering positions already seen. Finds solutions that need planning
// (a greedy move that looks good can jam the pockets later).
function rankMoves(st){
  var out=[];if(freeSlot(st)<0)return out;
  var low={};for(var c=0;c<st.cols;c++){for(var r=st.bottom[c],d=0;r>=0&&d<3;r--,d++){var v=at(st,r,c);if(isStitch(v))low[v]=(low[v]||0)+(3-d)}}
  var seenColor={};
  for(c=0;c<st.tray.length;c++){
    var s=st.tray[c][0];if(!s||isLocked(st,s))continue;
    var t=clone(st),before=t.left+t.buttons,done0=t.completed;
    place(t,c,0);drain(t);
    var gain=before-(t.left+t.buttons),fin=t.completed-done0,free=0;
    for(var i=0;i<t.slotCap;i++)if(!t.slots[i])free++;
    var key=s.color+':'+s.count+':'+(st.tray[c][1]?st.tray[c][1].color+st.tray[c][1].count:'-');
    if(seenColor[key])continue;seenColor[key]=1;      // identical choices: try once
    out.push({c:c,st:t,score:gain+fin*6+free*2.5+(low[s.color]||0)*.3-(gain===0?6:0)+(isWon(t)?1000:0)});
  }
  out.sort(function(a,b){return b.score-a.score});
  return out;
}
function sig(st){
  var a=st.cells.join(',')+'|'+st.hp.join('')+'|';
  st.tray.forEach(function(col){a+=col.map(function(s){return s.color+s.count}).join('.')+'/'});
  var sl=[];for(var i=0;i<st.slotCap;i++)if(st.slots[i])sl.push(st.slots[i].color+st.slots[i].count);
  return a+'|'+sl.sort().join('.')+'|'+st.completed;
}
function search(def,opts){
  opts=opts||{};
  var st=create(def);if(opts.slotDelta)st.slotCap=Math.max(1,st.slotCap+opts.slotDelta);
  drain(st);
  return searchFrom(st,opts);
}
// From a position in play: is there a way to finish, and which spool starts it?
function searchFrom(st,opts){
  opts=opts||{};st=clone(st);
  var first=null,budget=opts.budget||4000,nodes=0,seen={},width=opts.width||3;
  function dfs(s,depth){
    if(isWon(s))return depth;
    if(++nodes>budget)return -1;
    var k=sig(s);if(seen[k])return -1;seen[k]=1;
    var ms=rankMoves(s);
    for(var i=0;i<ms.length&&i<width;i++){var r=dfs(ms[i].st,depth+1);if(r>=0){if(depth===0)first=ms[i].c;return r}if(nodes>budget)return -1}
    return -1;
  }
  var res=dfs(st,0);
  return res>=0?{ok:true,moves:res,nodes:nodes,c:first}:{ok:false,nodes:nodes};
}
// A careless player: picks any spool it can reach, at random.
function playRandom(def,rand){
  var st=create(def),moves=0;drain(st);
  while(!isWon(st)){
    if(freeSlot(st)<0)return {ok:false,moves:moves};
    var opts=[];for(var c=0;c<st.tray.length;c++){var s=st.tray[c][0];if(s&&!isLocked(st,s))opts.push(c)}
    if(!opts.length)return {ok:false,moves:moves};
    place(st,opts[Math.floor(rand()*opts.length)],0);moves++;drain(st);
    if(isStuck(st))return {ok:false,moves:moves};
  }
  return {ok:true,moves:moves};
}
function solve(def,opts){
  opts=opts||{};
  var st=create(def);
  if(opts.slotDelta)st.slotCap=Math.max(1,st.slotCap+opts.slotDelta);
  var moves=0;drain(st);
  while(!isWon(st)){
    var m=bestMove(st);
    if(!m)return {ok:false,moves:moves,left:st.left,buttons:st.buttons};
    place(st,m.c,0);moves++;drain(st);
    if(moves>2000)return {ok:false,moves:moves};
  }
  return {ok:true,moves:moves};
}
// Totals per colour: thread on spools must equal pulls needed on the board.
function balance(def){
  var st=create(def),need={},have={},k;
  for(k=0;k<st.cells.length;k++){var v=st.cells[k];if(isStitch(v))need[v]=(need[v]||0)+st.hp[k]}
  st.tray.forEach(function(col){col.forEach(function(s){have[s.color]=(have[s.color]||0)+s.count})});
  return {need:need,have:have};
}

return {MAX_SLOTS:MAX_SLOTS,create:create,clone:clone,tick:tick,drain:drain,place:place,canPick:canPick,canPull:canPull,
  isWon:isWon,isStuck:isStuck,isStitch:isStitch,search:search,searchFrom:searchFrom,playRandom:playRandom,isLocked:isLocked,freeSlot:freeSlot,exposedColor:exposedColor,exposedSet:exposedSet,anyPickableTop:anyPickableTop,
  addSlot:addSlot,undo:undo,shuffle:shuffle,cut:cut,bestMove:bestMove,solve:solve,balance:balance,parseSpool:parseSpool,settleAll:settleAll};
});
