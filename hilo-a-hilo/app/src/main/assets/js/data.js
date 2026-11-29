/* Hilo a Hilo — read helpers over the generated levels (levels.js) and the
   worlds (worlds.js). Level content itself is data, not code. */
(function(H){
var KIND={normal:'',reward:'Recompensa',hard:'Difícil',boss:'Gran bordado'};
var INTRO={
  hidden:{title:'Ovillos sorpresa',icon:'help',text:'Algunos ovillos de la caja están cubiertos con un “?”. Descubres su color cuando quedan arriba de su columna.'},
  knot:{title:'Nudos',icon:'knot',text:'Las puntadas con un nudo necesitan dos jalones: el primero desata el nudo y el segundo saca la puntada.'},
  button:{title:'Botones cosidos',icon:'button',text:'Un botón tapa su columna. Se suelta solo cuando quitas una puntada que está a su lado, en la misma fila.'},
  block:{title:'Casillas bloqueadas',icon:'lock',text:'Un parche con candado bloquea su columna: lo de arriba no se puede jalar. Se abre para siempre cuando terminas los ovillos que marca su número. Planea qué ovillos terminar primero.'},
  lock:{title:'Ovillos con candado',icon:'lock',text:'El número del candado dice cuántos ovillos tienes que terminar antes de poder usar ese ovillo.'},
};
function level(n){return H.LEVELS[n-1]}
function worldOf(n){return H.WORLDS[Math.ceil(n/30)-1]}
var TIER_NAMES=['Fácil','Media','Difícil','Muy difícil','Experto','Extremo'];
function difficulty(n){var l=level(n);if(l.tier!=null)return TIER_NAMES[l.tier];var d=l.diff;return d<=2?'Fácil':d<=4?'Normal':d<=6?'Difícil':d<=8?'Experto':'Maestro'}
H.level=level;H.worldOf=worldOf;H.difficulty=difficulty;H.KIND=KIND;H.INTRO=INTRO;
H.TOTAL_LEVELS=function(){return H.LEVELS.length};
})(window.Hilo);
