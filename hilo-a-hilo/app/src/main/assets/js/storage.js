/* Hilo a Hilo — saved progress (schema v3).
   One versioned JSON document. On Android it is written to SharedPreferences
   through the native bridge (window.HiloNative) AND to localStorage; on start
   the newest of the two is used, so progress survives closing the app. */
(function(H){
var KEY='hilo.save.v3',OLD='hilo.save.v2';
var BOOSTS=['slot','needle','shuffle','undo','hint','scissors'];

function defaults(){
  return {v:3,savedAt:0,unlocked:1,best:{},coins:0,
    boost:{slot:2,needle:2,shuffle:2,undo:2,hint:3,scissors:1},
    settings:{music:.5,sfx:.8,musicOn:true,vibrate:true},
    seenHelp:false,seenIntro:{},giftDay:'',
    paid:{},starsPaid:{},                 // rewards already paid per level (no double pay)
    claimed:{world:{},milestone:{}},      // chests already opened
    daily:{day:'',prog:{},claimed:{}},
    frames:{owned:{morado:true},equipped:'morado'},
    iap:{tokens:{},owned:{}},             // purchase tokens already delivered, non-consumables owned
    stats:{stitches:0,wins:0,boosts:0}};
}
function readAll(){
  var out=[];
  try{if(window.HiloNative&&window.HiloNative.load){var s=window.HiloNative.load();if(s)out.push(s)}}catch(e){}
  try{var l=localStorage.getItem(KEY);if(l)out.push(l)}catch(e){}
  try{var o=localStorage.getItem(OLD);if(o)out.push(o)}catch(e){}
  return out;
}
function writeRaw(str){
  var ok=false;
  try{if(window.HiloNative&&window.HiloNative.save){window.HiloNative.save(str);ok=true}}catch(e){}
  try{localStorage.setItem(KEY,str);ok=true}catch(e){}
  return ok;
}
function int(x,min,def){var n=Number(x);return isFinite(n)&&n>=min?Math.floor(n):def}
function vol(x,def){var n=Number(x);return isFinite(n)?Math.min(1,Math.max(0,n)):def}
function obj(x){return x&&typeof x==='object'?x:{}}
function boolMap(x){var o={};x=obj(x);for(var k in x)if(x[k])o[k]=true;return o}

// Accept anything (v1 keys, v2 or v3 documents), return a valid v3 save.
function sanitize(o){
  var d=defaults(),k;
  if(!o||typeof o!=='object')return d;
  d.savedAt=int(o.savedAt,0,0);
  d.unlocked=Math.min(300,int(o.unlocked,1,1));
  d.coins=int(o.coins,0,0);
  var best=obj(o.best);for(k in best){var n=int(k,1,0),s=int(best[k],0,0);if(n&&n<=300&&s)d.best[n]=Math.min(3,s)}
  for(k in d.best)d.unlocked=Math.max(d.unlocked,Math.min(300,Number(k)+1));
  var b=obj(o.boost);BOOSTS.forEach(function(x){d.boost[x]=int(b[x],0,d.boost[x])});
  var st=obj(o.settings);
  d.settings.music=vol(st.music,.5);d.settings.sfx=vol(st.sfx,.8);
  d.settings.musicOn=st.musicOn!==false;d.settings.vibrate=st.vibrate!==false;
  d.seenHelp=!!o.seenHelp;d.seenIntro=boolMap(o.seenIntro);
  d.giftDay=typeof o.giftDay==='string'?o.giftDay.slice(0,10):'';
  if(o.v===3){
    d.paid=boolMap(o.paid);
    var sp=obj(o.starsPaid);for(k in sp)d.starsPaid[k]=Math.min(3,int(sp[k],0,0));
    var cl=obj(o.claimed);d.claimed.world=boolMap(cl.world);d.claimed.milestone=boolMap(cl.milestone);
    var dl=obj(o.daily);d.daily.day=typeof dl.day==='string'?dl.day:'';
    var pr=obj(dl.prog);for(k in pr)d.daily.prog[k]=int(pr[k],0,0);d.daily.claimed=boolMap(dl.claimed);
    var fr=obj(o.frames);d.frames.owned=boolMap(fr.owned);d.frames.owned.morado=true;
    d.frames.equipped=typeof fr.equipped==='string'&&d.frames.owned[fr.equipped]?fr.equipped:'morado';
    var ia=obj(o.iap);d.iap.tokens=boolMap(ia.tokens);d.iap.owned=boolMap(ia.owned);
    var sx=obj(o.stats);d.stats.stitches=int(sx.stitches,0,0);d.stats.wins=int(sx.wins,0,0);d.stats.boosts=int(sx.boosts,0,0);
  }else{
    // Older saves: levels already won were already paid for.
    for(k in d.best){d.paid[k]=true;d.starsPaid[k]=d.best[k]}
  }
  return d;
}
// v1.0 stored loose keys (hilo.level, hilo.coins, ...).
function migrateV1(){
  try{
    var lv=localStorage.getItem('hilo.level');if(lv==null)return null;
    var o={unlocked:int(JSON.parse(lv),1,1),best:{},coins:int(JSON.parse(localStorage.getItem('hilo.coins')||'0'),0,0),seenHelp:true};
    for(var i=1;i<o.unlocked;i++)o.best[i]=1;
    var b=JSON.parse(localStorage.getItem('hilo.boost')||'null');if(b)o.boost=b;
    return o;
  }catch(e){return null}
}

var data=defaults();
function load(){
  var cands=readAll().map(function(s){try{return sanitize(JSON.parse(s))}catch(e){return null}}).filter(Boolean);
  if(!cands.length){var m=migrateV1();cands=[sanitize(m)]}
  // newest write wins; ties go to the one with more progress
  cands.sort(function(a,b){return (b.savedAt-a.savedAt)||(b.unlocked-a.unlocked)});
  data=cands[0];write();
  return data;
}
function write(){data.savedAt=Date.now();return writeRaw(JSON.stringify(data))}
function today(){var t=new Date();return t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2)}

H.save={
  load:load,write:write,today:today,BOOSTS:BOOSTS,
  get:function(){return data},
  isUnlocked:function(n){return n===Math.floor(n)&&n>=1&&n<=Math.min(300,data.unlocked)},
  isCompleted:function(n){return !!data.best[n]},
  stars:function(n){return data.best[n]||0},
  totalStars:function(){var t=0;for(var k in data.best)t+=data.best[k];return t},
  // Never lowers progress: replaying a level can only add stars.
  complete:function(n,stars){
    var before=data.unlocked;
    data.best[n]=Math.max(data.best[n]||0,Math.max(1,Math.min(3,stars)));
    data.unlocked=Math.min(300,Math.max(data.unlocked,n+1));
    write();return data.unlocked>before;
  },
  addCoins:function(k){data.coins=Math.max(0,data.coins+k);write()},
  spend:function(k){if(data.coins<k)return false;data.coins-=k;write();return true},
  giftReady:function(){return data.giftDay!==today()},
  claimGift:function(amount){if(data.giftDay===today())return false;data.giftDay=today();data.coins+=amount;write();return true},
  reset:function(){var s=data.settings,iap=data.iap,fr=data.frames;data=defaults();data.settings=s;data.iap=iap;data.frames=fr;data.seenHelp=true;write()},
  _sanitize:sanitize,
};
})(window.Hilo=window.Hilo||{});
