/* Hilo a Hilo — purchase verification server (optional, recommended for production).
   POST /verify  {packageName, productId, purchaseToken}  ->  {valid: true|false, reason}
   The app calls it (BuildConfig.VERIFY_URL) before delivering a pack. It asks
   Google Play (Android Publisher API) whether the purchase is real, paid, and
   for this app/product, and refuses a token it has already accepted.
   Credentials: a Google Cloud service account with access to the Play Console
   app, provided by the hosting platform (Application Default Credentials).
   Never commit a key file; never put it in the APK. */
const http=require('http');
const {google}=require('googleapis');

const PACKAGE=process.env.PACKAGE_NAME||'com.hiloahilo.juego';
const PRODUCTS=new Set(['hilo_pack_principiante','hilo_pack_avanzado','hilo_pack_elite','hilo_pack_supremo','hilo_marcos_premium']);
const NON_CONSUMABLE=new Set(['hilo_marcos_premium']);
// Replace with a database (Firestore, Postgres…) so it survives restarts and scales.
const accepted=new Map();   // purchaseToken -> productId

const auth=new google.auth.GoogleAuth({scopes:['https://www.googleapis.com/auth/androidpublisher']});
const publisher=google.androidpublisher({version:'v3',auth});

async function verify({packageName,productId,purchaseToken}){
  if(packageName!==PACKAGE)return {valid:false,reason:'otra app'};
  if(!PRODUCTS.has(productId))return {valid:false,reason:'producto desconocido'};
  if(typeof purchaseToken!=='string'||purchaseToken.length<10||purchaseToken.length>4096)return {valid:false,reason:'token inválido'};
  const prev=accepted.get(purchaseToken);
  if(prev&&prev!==productId)return {valid:false,reason:'token de otro producto'};
  const {data}=await publisher.purchases.products.get({packageName,productId,token:purchaseToken});
  // purchaseState: 0 purchased, 1 canceled, 2 pending. consumptionState: 0 not consumed yet.
  if(data.purchaseState!==0)return {valid:false,reason:'no pagada'};
  if(!NON_CONSUMABLE.has(productId)&&data.consumptionState===1&&!prev)return {valid:false,reason:'ya consumida'};
  accepted.set(purchaseToken,productId);
  return {valid:true,orderId:data.orderId};
}

http.createServer((req,res)=>{
  const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))};
  if(req.method!=='POST'||req.url!=='/verify')return send(404,{valid:false});
  let body='';req.on('data',c=>{body+=c;if(body.length>10000)req.destroy()});
  req.on('end',async()=>{
    try{send(200,await verify(JSON.parse(body)))}
    catch(e){console.error('verify error',e.message);send(200,{valid:false,reason:'error al consultar Google Play'})}
  });
}).listen(process.env.PORT||8080,()=>console.log('verify-purchase escuchando'));
