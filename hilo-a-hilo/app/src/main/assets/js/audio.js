/* Hilo a Hilo — sound effects and music, synthesised with Web Audio
   (no audio files). Separate volume for music and effects. */
(function(H){
let ctx=null,sfxBus=null,musicBus=null,timer=null,musicOn=false,nextAt=0,beat=0;

function ensure(){
  if(ctx)return ctx;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  try{
    ctx=new AC();
    const master=ctx.createGain();master.gain.value=.9;
    const comp=ctx.createDynamicsCompressor();master.connect(comp);comp.connect(ctx.destination);
    sfxBus=ctx.createGain();musicBus=ctx.createGain();sfxBus.connect(master);musicBus.connect(master);
    apply();
  }catch(e){ctx=null}
  return ctx;
}
function apply(){
  if(!ctx)return;const s=H.save.get().settings;
  sfxBus.gain.setTargetAtTime(s.sfx,ctx.currentTime,.02);
  musicBus.gain.setTargetAtTime(s.musicOn?s.music*.42:0,ctx.currentTime,.05);
  if(s.musicOn&&s.music>0&&!musicOn&&started)startMusic();
  if((!s.musicOn||s.music<=0)&&musicOn)stopMusic();
}
function note(freq,dur,type,vol,delay,bus){
  const c=ensure();if(!c||c.state!=='running')return;
  const t=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(bus||sfxBus);o.start(t);o.stop(t+dur+.03);
}
let lastPull=0;
const SFX={
  tap:()=>note(560,.07,'triangle',.12),
  pick:()=>{note(440,.07,'triangle',.13);note(660,.09,'triangle',.1,.045)},
  pull:()=>{const n=performance.now();if(n-lastPull<90)return;lastPull=n;note(880+Math.random()*320,.03,'sine',.03)},
  done:()=>{note(784,.11,'triangle',.14);note(1046,.16,'triangle',.12,.07)},
  error:()=>note(150,.2,'square',.05),
  locked:()=>{note(220,.09,'triangle',.11);note(180,.12,'triangle',.1,.08)},
  boost:()=>{note(620,.08,'sine',.13);note(930,.14,'sine',.11,.06)},
  coin:()=>{note(988,.06,'square',.045);note(1318,.13,'square',.045,.05)},
  win:()=>[523,659,784,1046,1318].forEach((f,i)=>note(f,.3,'triangle',.13,i*.1)),
  lose:()=>[392,330,262].forEach((f,i)=>note(f,.32,'sine',.13,i*.15)),
  open:()=>note(700,.06,'sine',.08),
  select:()=>{note(660,.07,'triangle',.12);note(990,.1,'triangle',.09,.05)},
  purchase:()=>[784,988,1318].forEach((f,i)=>note(f,.14,'triangle',.11,i*.07)),
  reward:()=>[523,784,1046,1568].forEach((f,i)=>note(f,.22,'triangle',.11,i*.08)),
  tool:()=>{note(520,.1,'sine',.12);note(1040,.18,'sine',.08,.05)},
};
// Music: a soft music-box loop on a pentatonic scale with a slow bass.
const SCALE=[0,2,4,7,9],ROOT=62;
const MELODY=[0,2,4,2,3,4,1,2, 0,1,3,2,4,3,2,1];
const BASS=[0,-5,-3,-7];
const mtof=m=>440*Math.pow(2,(m-69)/12);
function schedule(){
  if(!ctx||!musicOn)return;
  const spb=.34;
  while(nextAt<ctx.currentTime+.7){
    const i=beat%16,phrase=Math.floor(beat/16)%4,d=ctx.currentTime;
    const deg=MELODY[(i+phrase*5)%16];
    if(i%8!==7)note(mtof(ROOT+12+SCALE[deg]+(phrase===3&&i%4===0?12:0)),.55,'triangle',.2,nextAt-d,musicBus);
    if(i%4===0)note(mtof(ROOT-12+BASS[(i/4+phrase)%4]),1.35,'sine',.22,nextAt-d,musicBus);
    nextAt+=spb;beat++;
  }
}
let started=false;
function startMusic(){
  const c=ensure();if(!c)return;
  const s=H.save.get().settings;if(!s.musicOn||s.music<=0||musicOn)return;
  musicOn=true;nextAt=c.currentTime+.15;timer=setInterval(schedule,180);
}
function stopMusic(){musicOn=false;clearInterval(timer);timer=null}
// Browsers only allow sound after a tap: call this from the first tap.
function unlock(){
  const c=ensure();if(!c)return;
  if(c.state==='suspended')c.resume().catch(()=>{});
  if(!started){started=true;startMusic()}
}
function suspend(){if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})}
function resume(){if(ctx&&ctx.state==='suspended'&&started)ctx.resume().catch(()=>{})}

H.audio={apply,unlock,suspend,resume,stopMusic,
  sfx(name){try{if(H.save.get().settings.sfx>0&&SFX[name])SFX[name]()}catch(e){}}};
H.haptic=(ms)=>{try{if(H.save.get().settings.vibrate&&navigator.vibrate)navigator.vibrate(ms)}catch(e){}};
})(window.Hilo);
