/* Hilo a Hilo — saved progress.
   One versioned JSON document. On Android it is written to SharedPreferences
   through the native bridge (window.HiloNative) AND to localStorage, and read
   back from whichever has it, so progress survives closing the app. */
(function(H){
const KEY='hilo.save.v2';
const BOOSTS=['slot','needle','shuffle'];

function defaults(){
  return {v:2,unlocked:1,best:{},coins:0,boost:{slot:2,needle:2,shuffle:2},
    settings:{music:.5,sfx:.8,musicOn:true,vibrate:true},seenHelp:false,giftDay:''};
}
function readRaw(){
  try{if(window.HiloNative&&window.HiloNative.load){const s=window.HiloNative.load();if(s)return s}}catch(e){}
  try{return localStorage.getItem(KEY)}catch(e){return null}
}
function writeRaw(str){
  let ok=false;
  try{if(window.HiloNative&&window.HiloNative.save){window.HiloNative.save(str);ok=true}}catch(e){}
  try{localStorage.setItem(KEY,str);ok=true}catch(e){}
  return ok;
}
const int=(x,min,def)=>{const n=Number(x);return Number.isFinite(n)&&n>=min?Math.floor(n):def};
const vol=(x,def)=>{const n=Number(x);return Number.isFinite(n)?Math.min(1,Math.max(0,n)):def};

// Accept anything, return a valid save. Corrupt fields fall back to defaults.
function sanitize(o){
  const d=defaults();
  if(!o||typeof o!=='object')return d;
  d.unlocked=int(o.unlocked,1,1);
  d.coins=int(o.coins,0,0);
  if(o.best&&typeof o.best==='object')for(const k in o.best){
    const n=int(k,1,0),s=int(o.best[k],0,0);if(n&&s)d.best[n]=Math.min(3,s);
  }
  // A level with stars is completed, so the one after it must be playable.
  for(const k in d.best)d.unlocked=Math.max(d.unlocked,Number(k)+1);
  if(o.boost&&typeof o.boost==='object')for(const b of BOOSTS)d.boost[b]=int(o.boost[b],0,d.boost[b]);
  if(o.settings&&typeof o.settings==='object'){
    d.settings.music=vol(o.settings.music,.5);d.settings.sfx=vol(o.settings.sfx,.8);
    d.settings.vibrate=o.settings.vibrate!==false;
    d.settings.musicOn=o.settings.musicOn!==false;
  }
  d.seenHelp=!!o.seenHelp;
  d.giftDay=typeof o.giftDay==='string'?o.giftDay.slice(0,10):'';
  return d;
}
// v1.0 stored loose keys (hilo.level, hilo.coins, ...). Bring them over once.
function migrateV1(){
  try{
    const lv=localStorage.getItem('hilo.level');if(lv==null)return null;
    const o=defaults();
    o.unlocked=Math.max(1,int(JSON.parse(lv),1,1));
    for(let i=1;i<o.unlocked;i++)o.best[i]=1;
    o.coins=int(JSON.parse(localStorage.getItem('hilo.coins')||'0'),0,0);
    const b=JSON.parse(localStorage.getItem('hilo.boost')||'null');if(b)o.boost=b;
    if(JSON.parse(localStorage.getItem('hilo.muted')||'false')){o.settings.music=0;o.settings.sfx=0}
    o.seenHelp=true;
    return o;
  }catch(e){return null}
}

let data=defaults();
function load(){
  let o=null;const raw=readRaw();
  if(raw){try{o=JSON.parse(raw)}catch(e){o=null}}
  if(!o)o=migrateV1();
  data=sanitize(o);write();
  return data;
}
function write(){return writeRaw(JSON.stringify(data))}

H.save={
  load,write,
  get:()=>data,
  isUnlocked:n=>Number.isInteger(n)&&n>=1&&n<=data.unlocked,
  isCompleted:n=>!!data.best[n],
  stars:n=>data.best[n]||0,
  // Never lowers progress: replaying an old level can only add stars.
  complete(n,stars){
    const before=data.unlocked;
    data.best[n]=Math.max(data.best[n]||0,Math.max(1,Math.min(3,stars)));
    data.unlocked=Math.max(data.unlocked,n+1);
    write();
    return data.unlocked>before;
  },
  addCoins(k){data.coins=Math.max(0,data.coins+k);write()},
  spend(k){if(data.coins<k)return false;data.coins-=k;write();return true},
  // Daily gift: once per calendar day (phone's local date).
  today(){const t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')},
  giftReady(){return data.giftDay!==H.save.today()},
  claimGift(amount){if(!H.save.giftReady())return false;data.giftDay=H.save.today();data.coins+=amount;write();return true},
  reset(){const s=data.settings;data=defaults();data.settings=s;data.seenHelp=true;write()},
  _sanitize:sanitize,
};
})(window.Hilo=window.Hilo||{});
