/* Hilo a Hilo — coins, power-ups, rewards, daily goals, cosmetics and the
   catalogue of real-money packs. Every reward is recorded in the save so it is
   paid only once. */
(function(H){
var S=function(){return H.save.get()};

var BOOSTS={
  slot:    {name:'Hueco extra',desc:'Un hueco más para ovillos en este nivel.',price:300,icon:'slot',tone:'t-purple'},
  undo:    {name:'Deshacer',desc:'Devuelve a la caja el último ovillo que pusiste.',price:300,icon:'undo',tone:'t-teal'},
  needle:  {name:'Aguja',desc:'Saca un ovillo tapado de cualquier parte de la caja.',price:300,icon:'needle',tone:'t-teal'},
  shuffle: {name:'Revolver',desc:'Mezcla la caja y sube los colores que se pueden jalar.',price:300,icon:'shuffle',tone:'t-coral'},
  hint:    {name:'Pista',desc:'Señala el mejor ovillo para el siguiente movimiento.',price:300,icon:'hint',tone:'t-gold'},
  scissors:{name:'Tijeras',desc:'Corta todos los botones y desata todos los nudos del bordado.',price:300,icon:'scissors',tone:'t-coral'},
};
var FRAMES={
  morado:  {name:'Morado clásico',price:0,a:'#a983ff',b:'#8054D9',c:'#5b37a8',edge:'#3b2380',lip:'#4a2c96'},
  coral:   {name:'Coral',price:300,a:'#ffb39f',b:'#FF704D',c:'#c84424',edge:'#8a2e18',lip:'#a8361c'},
  turquesa:{name:'Turquesa',price:300,a:'#a6eefa',b:'#37C9E8',c:'#1E93B0',edge:'#0f5f73',lip:'#167a92'},
  dorado:  {name:'Dorado',price:500,a:'#fff0b3',b:'#FFD34E',c:'#c9971e',edge:'#7a5a08',lip:'#9c7012'},
  noche:   {name:'Noche estrellada',price:800,a:'#5a4fb0',b:'#2e2868',c:'#17143A',edge:'#0b0920',lip:'#1c1846'},
  aurora:  {name:'Aurora',premium:true,a:'#ffd1f0',b:'#c06cf0',c:'#4f7ff0',edge:'#2a2f8a',lip:'#3a3aa0'},
  perla:   {name:'Perla',premium:true,a:'#ffffff',b:'#e9e4ff',c:'#b8aee6',edge:'#6f63a8',lip:'#8a80c2'},
};
// Real-money products (Google Play). Prices come from Google Play, never from here.
var PRODUCTS=[
  {id:'hilo_pack_principiante',type:'consumable',name:'Paquete Principiante',tone:'teal',coins:500,boosts:{slot:2,needle:2,shuffle:2,undo:2,hint:2}},
  {id:'hilo_pack_avanzado',type:'consumable',name:'Paquete Avanzado',tone:'purple',coins:1500,boosts:{slot:4,needle:4,shuffle:4,undo:4,hint:4,scissors:1}},
  {id:'hilo_pack_elite',type:'consumable',name:'Paquete Élite',tone:'coral',coins:4000,boosts:{slot:6,needle:6,shuffle:6,undo:6,hint:6,scissors:4}},
  {id:'hilo_pack_supremo',type:'consumable',name:'Paquete Supremo',tone:'gold',coins:10000,boosts:{slot:10,needle:10,shuffle:10,undo:10,hint:10,scissors:10}},
  {id:'hilo_marcos_premium',type:'nonconsumable',name:'Marcos Premium',tone:'purple',frames:['aurora','perla']},
];
var DAILY=[
  {id:'levels',text:'Completa 3 niveles',goal:3,coins:30},
  {id:'stars',text:'Consigue 6 estrellas',goal:6,coins:40},
  {id:'stitches',text:'Deshaz 400 puntadas',goal:400,coins:30},
  {id:'noboost',text:'Gana 2 niveles sin potenciadores',goal:2,coins:40},
  {id:'first',text:'Completa un nivel nuevo',goal:1,coins:25},
];
var STAR_STEP=30;   // a chest every 30 stars

function weekend(){var d=new Date().getDay();return d===0||d===6}
function rollDay(){
  var s=S(),t=H.save.today();
  if(s.daily.day!==t){s.daily={day:t,prog:{},claimed:{}};H.save.write()}
}
function dailyToday(){
  rollDay();
  var t=H.save.today(),seed=0;for(var i=0;i<t.length;i++)seed=(seed*31+t.charCodeAt(i))>>>0;
  // 3 goals per day, chosen by the date
  var pick=[],k=seed%DAILY.length;for(i=0;i<3;i++)pick.push(DAILY[(k+i*2)%DAILY.length]);
  return pick.map(function(d){var p=S().daily.prog[d.id]||0;return {id:d.id,text:d.text,goal:d.goal,coins:d.coins,prog:Math.min(p,d.goal),done:p>=d.goal,claimed:!!S().daily.claimed[d.id]}});
}
function track(type,n){
  rollDay();var s=S();
  if(type==='stitch'){s.stats.stitches+=n;s.daily.prog.stitches=(s.daily.prog.stitches||0)+n;dirty=true;return}
}
var dirty=false;setInterval(function(){if(dirty){dirty=false;H.save.write()}},4000);

function useBoost(k){
  var s=S(),b=BOOSTS[k];if(!b)return false;
  if(s.boost[k]>0){s.boost[k]--;s.stats.boosts++;H.save.write();return true}
  if(H.save.spend(b.price)){s.stats.boosts++;H.save.write();return true}
  if(H.ui)H.ui.toast('Necesitas '+b.price+' monedas para '+b.name+'. Consíguelas en la tienda.');
  H.audio.sfx('error');return false;
}
function buyBoost(k){var b=BOOSTS[k];if(!b||!H.save.spend(b.price))return false;S().boost[k]++;H.save.write();return true}

// Reward for a win, paid once: base coins the first time, star coins only for new stars.
function levelWon(n,stars,boostsUsed){
  rollDay();
  var s=S(),def=H.LEVELS[n-1],first=!s.paid[n],out={first:first,base:0,starCoins:0,event:false,total:0,newStars:0};
  if(first){out.base=def.coins;if(weekend()){out.base*=2;out.event=true}s.paid[n]=true}
  var paidStars=s.starsPaid[n]||0;
  if(stars>paidStars){out.newStars=stars-paidStars;out.starCoins=out.newStars*5;s.starsPaid[n]=stars}
  out.total=out.base+out.starCoins;
  s.coins+=out.total;s.stats.wins++;
  s.daily.prog.levels=(s.daily.prog.levels||0)+1;
  s.daily.prog.stars=(s.daily.prog.stars||0)+out.newStars;
  if(!boostsUsed)s.daily.prog.noboost=(s.daily.prog.noboost||0)+1;
  if(first)s.daily.prog.first=(s.daily.prog.first||0)+1;
  out.unlockedNew=H.save.complete(n,stars);   // also writes the save
  return out;
}
// Chests waiting to be opened (world finished, star milestones).
function pendingChests(){
  var s=S(),out=[];
  for(var w=1;w<=10;w++)if(s.best[w*30]&&!s.claimed.world[w])out.push({kind:'world',id:w,title:'Mundo '+w+' completado',coins:150+50*w,boosts:{slot:1,scissors:1,hint:2}});
  var stars=H.save.totalStars();
  for(var m=STAR_STEP;m<=stars;m+=STAR_STEP)if(!s.claimed.milestone[m])out.push({kind:'milestone',id:m,title:m+' estrellas',coins:50+m,boosts:{undo:1,hint:1}});
  return out;
}
function claimChest(ch){
  var s=S(),bag=ch.kind==='world'?s.claimed.world:s.claimed.milestone;
  if(bag[ch.id])return false;
  bag[ch.id]=true;s.coins+=ch.coins;for(var k in ch.boosts)s.boost[k]+=ch.boosts[k];H.save.write();return true;
}
function claimDaily(id){
  var d=dailyToday().filter(function(x){return x.id===id})[0];
  if(!d||!d.done||d.claimed)return false;
  S().daily.claimed[id]=true;S().coins+=d.coins;H.save.write();return d.coins;
}
function nextStarChest(){var t=H.save.totalStars();return {have:t,next:(Math.floor(t/STAR_STEP)+1)*STAR_STEP}}

// cosmetics
function frameStyle(){return FRAMES[S().frames.equipped]||FRAMES.morado}
function buyFrame(id){var f=FRAMES[id],s=S();if(!f||f.premium||s.frames.owned[id])return false;if(!H.save.spend(f.price))return false;s.frames.owned[id]=true;s.frames.equipped=id;H.save.write();return true}
function equipFrame(id){var s=S();if(!s.frames.owned[id])return false;s.frames.equipped=id;H.save.write();return true}

// Real-money delivery. Called only by billing.js after Google Play confirmed
// and the purchase was verified. The purchase token makes it idempotent.
function grantProduct(productId,token){
  var s=S(),p=PRODUCTS.filter(function(x){return x.id===productId})[0];
  if(!p||!token)return {ok:false,reason:'producto desconocido'};
  if(s.iap.tokens[token])return {ok:true,already:true,product:p};
  s.iap.tokens[token]=true;
  if(p.coins)s.coins+=p.coins;
  if(p.boosts)for(var k in p.boosts)s.boost[k]+=p.boosts[k];
  if(p.frames){p.frames.forEach(function(f){s.frames.owned[f]=true});s.iap.owned[p.id]=true}
  H.save.write();
  return {ok:true,product:p};
}
// Restored non-consumable (already bought on another install).
function restoreProduct(productId){
  var s=S(),p=PRODUCTS.filter(function(x){return x.id===productId&&x.type==='nonconsumable'})[0];
  if(!p)return false;s.iap.owned[p.id]=true;(p.frames||[]).forEach(function(f){s.frames.owned[f]=true});H.save.write();return true;
}

H.economy={BOOSTS:BOOSTS,FRAMES:FRAMES,PRODUCTS:PRODUCTS,STAR_STEP:STAR_STEP,
  useBoost:useBoost,buyBoost:buyBoost,levelWon:levelWon,pendingChests:pendingChests,claimChest:claimChest,
  dailyToday:dailyToday,claimDaily:claimDaily,track:track,weekend:weekend,nextStarChest:nextStarChest,
  frameStyle:frameStyle,buyFrame:buyFrame,equipFrame:equipFrame,grantProduct:grantProduct,restoreProduct:restoreProduct};
})(window.Hilo);
