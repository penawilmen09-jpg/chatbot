/* Hilo a Hilo — real-money purchases (JavaScript side).
   Talks to the native Google Play Billing code in MainActivity through
   window.HiloBilling. Nothing is ever granted from here on its own: items are
   delivered only when the native side reports a PURCHASED purchase that it has
   verified, and each purchase token is delivered once (economy.grantProduct).
   Without the native bridge (browser, or Play not reachable) the shop says so
   and sells nothing. */
(function(H){
var state='unavailable',products={},message='',pending={},listeners=[];
function native(){return window.HiloBilling||null}
function emit(){listeners.forEach(function(f){try{f()}catch(e){}})}

function init(){
  var n=native();
  if(!n){state='unavailable';message='Las compras solo funcionan en la app instalada desde Google Play.';emit();return}
  state='connecting';message='Conectando con Google Play…';emit();
  try{n.connect()}catch(e){state='error';message='No se pudo iniciar Google Play Billing.';emit()}
}
function ids(){return H.economy.PRODUCTS.map(function(p){return p.id})}

// Called by the native side: window.Hilo.billing.onEvent('{...}')
function onEvent(json){
  var e;try{e=typeof json==='string'?JSON.parse(json):json}catch(err){return}
  switch(e.type){
    case 'ready':
      state='ready';message='';emit();
      native().queryProducts(JSON.stringify(H.economy.PRODUCTS.map(function(p){return {id:p.id,type:p.type}})));
      native().restore();
      break;
    case 'products':
      products={};(e.list||[]).forEach(function(p){products[p.id]=p});
      if(!e.list||!e.list.length){message='Los productos aún no están disponibles en Google Play.'}
      emit();break;
    case 'purchase':
      handlePurchase(e);break;
    case 'pending':
      pending[e.token]=e.productId;H.ui.toast('Pago pendiente: recibirás el paquete cuando Google Play lo confirme.');emit();break;
    case 'canceled':
      H.ui.toast('Compra cancelada. No se hizo ningún cargo.');emit();break;
    case 'restored':
      (e.productIds||[]).forEach(function(id){H.economy.restoreProduct(id)});
      if(e.manual)H.ui.toast(e.productIds&&e.productIds.length?'Compras restauradas.':'No hay compras que restaurar.');
      H.ui.refresh();emit();break;
    case 'verify_failed':
      H.ui.toast('No se pudo verificar la compra. No se entregó nada; vuelve a intentarlo más tarde.');emit();break;
    case 'error':
      if(e.where==='connect'){state='error';message=e.message||'Sin conexión con Google Play.'}
      else H.ui.toast(e.message||'La compra no se completó.');
      emit();break;
    case 'disconnected':
      state='connecting';message='Reconectando con Google Play…';emit();break;
  }
}
// A verified, completed purchase. Deliver once, then let Google Play know
// (consume for packs, acknowledge for non-consumables).
function handlePurchase(e){
  var p=H.economy.PRODUCTS.filter(function(x){return x.id===e.productId})[0];
  if(!p||!e.verified){H.ui.toast('Compra no reconocida.');return}
  var res=H.economy.grantProduct(e.productId,e.token);
  delete pending[e.token];
  if(res.ok){
    try{native().finish(e.token,e.productId,p.type==='consumable')}catch(err){}
    if(!res.already){H.audio.sfx('reward');H.ui.showPurchase(p)}
    H.ui.refresh();
  }
  emit();
}
function buy(id){
  var n=native();
  if(!n||state!=='ready'){H.ui.toast(message||'La tienda no está disponible ahora.');return false}
  if(!products[id]){H.ui.toast('Este paquete todavía no está a la venta.');return false}
  try{n.buy(id);return true}catch(e){H.ui.toast('No se pudo abrir el pago de Google Play.');return false}
}
function restore(){var n=native();if(!n||state!=='ready'){H.ui.toast(message||'La tienda no está disponible ahora.');return}n.restoreManual()}

H.billing={init:init,onEvent:onEvent,buy:buy,restore:restore,
  state:function(){return state},message:function(){return message},
  price:function(id){return products[id]?products[id].price:null},
  pendingCount:function(){return Object.keys(pending).length},
  subscribe:function(f){listeners.push(f)}};
})(window.Hilo);
