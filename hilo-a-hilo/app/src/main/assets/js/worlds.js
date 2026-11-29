/* Hilo a Hilo — thread colours and the ten worlds.
   Shared by the game and by tools/generate-levels.js. */
(function(root,factory){
  var api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else{root.Hilo=root.Hilo||{};root.Hilo.PAL=api.PAL;root.Hilo.NAMES=api.NAMES;root.Hilo.WORLDS=api.WORLDS;}
})(this,function(){
// Thread colours (keys used in level data).
var PAL={b:'#8cc8f0',B:'#3d7be0',R:'#e2453c',W:'#fffdf7',G:'#4cb35a',g:'#2c7a49',Y:'#f6c343',O:'#f08a3c',K:'#6b4a3a',P:'#f28cb1',V:'#6c4bb6',T:'#37C9E8',
  L:'#b79cf2',M:'#d9418c',N:'#2f3a8f',S:'#9aa0b5',C:'#FF704D',A:'#e8a317'};
var NAMES={b:'celeste',B:'azul',R:'rojo',W:'blanco',G:'verde',g:'pino',Y:'amarillo',O:'naranja',K:'café',P:'rosa',V:'violeta',T:'turquesa',
  L:'lila',M:'magenta',N:'marino',S:'gris',C:'coral',A:'ámbar'};
// Each world: name, palette for its embroideries, light backgrounds, and UI tint.
var WORLDS=[
  {id:1,name:'Taller de Inicio',colors:'RYBPOW',bgs:'bWL',accent:'#8054D9',top:'#3a2c8a',glow:'rgba(128,84,217,.75)',icon:'spool'},
  {id:2,name:'Jardín de Agujas',colors:'PMYGgWL',bgs:'WbL',accent:'#FF704D',top:'#4a2a7a',glow:'rgba(255,112,77,.45)',icon:'flower'},
  {id:3,name:'Mar de Hilos',colors:'BbTNWYC',bgs:'bWT',accent:'#37C9E8',top:'#23306e',glow:'rgba(55,201,232,.45)',icon:'wave'},
  {id:4,name:'Dunas de Lana',colors:'AOYKCWR',bgs:'WYb',accent:'#FFD34E',top:'#45306e',glow:'rgba(255,211,78,.38)',icon:'sun'},
  {id:5,name:'Bosque Tejido',colors:'GgKYObW',bgs:'bWY',accent:'#A983FF',top:'#2f2a6a',glow:'rgba(169,131,255,.5)',icon:'leaf'},
  {id:6,name:'Ciudad Bordada',colors:'SNRYBWK',bgs:'WbS',accent:'#FF704D',top:'#2a2560',glow:'rgba(255,112,77,.38)',icon:'house'},
  {id:7,name:'Cumbres de Algodón',colors:'WbLNSBT',bgs:'WbL',accent:'#37C9E8',top:'#2b2f72',glow:'rgba(139,230,247,.4)',icon:'peak'},
  {id:8,name:'Noche de Seda',colors:'NVLYMTW',bgs:'NVL',accent:'#A983FF',top:'#1c1846',glow:'rgba(128,84,217,.6)',icon:'moon'},
  {id:9,name:'Volcán de Estambre',colors:'RCOAKMY',bgs:'YWO',accent:'#FF704D',top:'#3b1f55',glow:'rgba(255,112,77,.55)',icon:'flame'},
  {id:10,name:'Galaxia Dorada',colors:'VNMTALWP',bgs:'NVL',accent:'#FFD34E',top:'#24205a',glow:'rgba(255,211,78,.5)',icon:'star'},
];
return {PAL:PAL,NAMES:NAMES,WORLDS:WORLDS};
});
