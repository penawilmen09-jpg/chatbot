/* Calendarito: pantalla de alarma animada.
 * Cada tipo de alarma (trabajo, ejercicio, comer, fiesta, pastilla) tiene su propia escena,
 * protagonizada por la mascota personalizada del usuario.
 * La usan alarm.html (pantalla completa real) y index.html (vista previa).
 */
(() => {
  const CATS = {
    trabajo: {
      emoji: '💼', label: 'Trabajo', ok: '¡Voy! 💼', bg: ['#dbeafe', '#e0e7ff'], ink: '#1e2a5a',
      phrases: ['¡Hora de trabajar! 💼', '¡Tú puedes con todo! 💪', 'Un cafecito y a darle ☕', '¡A brillar hoy! ✨'],
    },
    ejercicio: {
      emoji: '🏋️', label: 'Ejercicio', ok: '¡A darle! 💪', bg: ['#dcfce7', '#fef9c3'], ink: '#14532d',
      phrases: ['¡Hora de moverse! 🏃', '¡Mueve ese cuerpecito! 💃', '¡Cada repetición cuenta! 🔥', '¡Vamos, campeón! 🏆'],
    },
    comer: {
      emoji: '🍽️', label: 'Comer', ok: '¡Provecho! 😋', bg: ['#ffedd5', '#fee2e2'], ink: '#7c2d12',
      phrases: ['¡Hora de comer! 🍽️', '¡Ñam, ñam! 😋', '¡A recargar energía! 🍎', '¡Buen provecho! 💛'],
    },
    fiesta: {
      emoji: '🎉', label: 'Fiesta', ok: '¡A bailar! 🕺', bg: ['#2b1b4f', '#6d28d9'], ink: '#ffffff',
      phrases: ['¡Que empiece la fiesta! 🎉', '¡A bailar se ha dicho! 🕺', '¡Hoy se celebra! 🥳', '¡Súbele a la música! 🎶'],
    },
    pastilla: {
      emoji: '💊', label: 'Pastilla', ok: '¡Ya me la tomé! 💊', bg: ['#e0f2fe', '#fce7f3'], ink: '#1e3a5f',
      phrases: ['¡Hora de tu pastilla! 💊', 'Con un vasito de agua 💧', '¡Cuidarte es lo primero! 💙', '¡Salud! ✨'],
    },
  };
  // Despertador: su ánimo empeora cada vez que pospones (0 = dormido, 1 = gruñón, 2 = enojado).
  CATS.despertar = {
    emoji: '☀️', label: 'Despertar', ok: '☀️ ¡Ya me levanté!', done: '☀️', ink: '#4a2c0f',
    levels: [
      { bg: ['#fde68a', '#fbcfe8'], tag: '', snooze: '😴 5 min más',
        phrases: ['Zzz… 😴', '¡Buenos días, dormilón! ☀️', 'El sol ya salió… 🌅', '¡Arriba, que el día te espera! 🌈'] },
      { bg: ['#fed7aa', '#fecaca'], tag: ' · 2.º intento', snooze: '😩 5 más…',
        phrases: ['Mmm… ¿otra vez? 😒', 'Cinco minutitos más… 😩', '¡Ya es hora, de verdad! ⏰', 'No me hagas enojar… 😠'] },
      { bg: ['#fecaca', '#f87171'], tag: ' · ¡3.er intento!', snooze: '🙏 ¡El último!',
        phrases: ['¡¡YA LEVÁNTATE!! 😤', '¡Me estoy enojando! 💢', '¡Se nos hace tarde! 🏃', '¡Ni un minuto más! 😡'] },
    ],
  };
  const ORDER = ['trabajo', 'ejercicio', 'comer', 'fiesta', 'pastilla'];
  const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const CSS = `
  .live .eye { animation: blink 4.5s infinite; transform-origin: center; transform-box: fill-box; }
  @keyframes blink { 0%,92%,100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
  .m-open { display: none; } .talk .m-open { display: inline; } .talk .m-normal { display: none; }

  .al-root { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: 28px 22px 26px; overflow: hidden; font-family: ui-rounded, "Nunito", system-ui, sans-serif; user-select: none; -webkit-user-select: none;
    animation: alIn .5s cubic-bezier(.2,1.2,.4,1); }
  @keyframes alIn { from { opacity: 0; transform: scale(1.08); } }
  .al-top { text-align: center; }
  .al-time { font-size: 64px; font-weight: 900; letter-spacing: -2px; line-height: 1; animation: alPulse 2s ease-in-out infinite; }
  @keyframes alPulse { 50% { transform: scale(1.04); } }
  .al-date { font-weight: 800; opacity: .7; margin-top: 4px; font-size: 15px; }
  .al-pill { display: inline-block; margin-top: 12px; padding: 7px 16px; border-radius: 999px; font-weight: 900; font-size: 15px;
    background: rgba(255,255,255,.6); animation: alWiggle 1.2s ease-in-out infinite; }
  .al-fiesta .al-pill { background: rgba(255,255,255,.18); }
  @keyframes alWiggle { 0%,100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
  .al-stage { position: relative; width: min(88vw, 380px); flex: 1; min-height: 0; display: grid; place-items: center; }
  .al-stage svg.scene { width: 100%; height: 100%; max-height: 380px; overflow: visible; }
  .al-bubble { background: rgba(255,255,255,.85); color: #3b2a4f; font-weight: 900; font-size: 17px; padding: 10px 18px; border-radius: 20px;
    box-shadow: 0 8px 20px rgba(0,0,0,.1); animation: alBubble .5s cubic-bezier(.3,1.7,.5,1); text-align: center; }
  @keyframes alBubble { from { transform: scale(.4); opacity: 0; } }
  .al-title { font-weight: 900; font-size: 22px; text-align: center; margin-top: 10px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .al-sub { font-weight: 800; opacity: .65; font-size: 14px; text-align: center; margin-top: 2px; }
  .al-btns { display: flex; gap: 12px; width: 100%; max-width: 420px; margin-top: 16px; }
  .al-btns button { font: inherit; border: 0; cursor: pointer; border-radius: 22px; padding: 18px 10px; font-weight: 900; font-size: 17px; transition: transform .15s; }
  .al-btns button:active { transform: scale(.92); }
  .al-snooze { flex: 1; background: rgba(255,255,255,.6); color: inherit; }
  .al-fiesta .al-snooze { background: rgba(255,255,255,.18); }
  .al-ok { flex: 1.5; color: #fff; background: linear-gradient(135deg, #ff6fa5, #a77bff); box-shadow: 0 10px 24px rgba(167,123,255,.45); animation: alOk 1.6s ease-in-out infinite; }
  @keyframes alOk { 50% { transform: scale(1.05); box-shadow: 0 14px 30px rgba(255,111,165,.55); } }
  .al-done { position: absolute; inset: 0; display: grid; place-items: center; font-size: 120px; pointer-events: none; opacity: 0; }
  .al-root.done .al-done, .al-root.zzz .al-done { animation: alDone .9s cubic-bezier(.3,1.7,.5,1) forwards; }
  @keyframes alDone { from { opacity: 0; transform: scale(.2) rotate(-20deg); } to { opacity: 1; transform: scale(1) rotate(0); } }
  .al-root.done .al-btns, .al-root.zzz .al-btns { opacity: .3; pointer-events: none; transition: opacity .3s; }
  .al-root.done .scene, .al-root.zzz .scene { animation: alShrink .6s ease forwards; }
  @keyframes alShrink { to { transform: scale(.85); opacity: .35; } }
  .al-close { position: absolute; top: 14px; right: 14px; width: 40px; height: 40px; border-radius: 14px; border: 0; font-size: 18px; font-weight: 900;
    background: rgba(255,255,255,.55); color: inherit; }
  .al-root.is-preview { padding-top: 64px; }
  .al-preview-tag { position: absolute; top: 20px; left: 16px; font-size: 12px; font-weight: 900; padding: 5px 10px; border-radius: 999px; background: rgba(255,255,255,.55); }

  /* Animaciones de escena (coordenadas del viewBox 0 0 300 300) */
  .scene * { transform-box: view-box; }
  .floaty { animation: floaty 3s ease-in-out infinite; }
  @keyframes floaty { 0%,100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-10px) rotate(6deg); } }
  .rise { animation: rise 3.2s ease-in infinite; opacity: 0; }
  @keyframes rise { 0% { transform: translateY(20px) scale(.6); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(-90px) scale(1.1); opacity: 0; } }
  .twk { animation: twk 1.6s ease-in-out infinite; transform-origin: center; transform-box: fill-box; }
  @keyframes twk { 0%,100% { transform: scale(.5); opacity: .3; } 50% { transform: scale(1.2); opacity: 1; } }

  /* Trabajo */
  .sc-type { animation: type .32s ease-in-out infinite alternate; }
  @keyframes type { to { transform: translateY(2.5px); } }
  .hand-l { animation: tap .22s ease-in-out infinite alternate; }
  .hand-r { animation: tap .22s ease-in-out .11s infinite alternate; }
  @keyframes tap { to { transform: translateY(-7px); } }
  .tick-m { animation: spin 3s linear infinite; transform-origin: 0 0; }
  .tick-h { animation: spin 36s linear infinite; transform-origin: 0 0; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .steam { animation: steam 2.2s ease-out infinite; opacity: 0; }
  .steam.s2 { animation-delay: 1.1s; }
  @keyframes steam { 0% { transform: translateY(0); opacity: 0; } 30% { opacity: .8; } 100% { transform: translateY(-16px); opacity: 0; } }
  .tapw { animation: tapw 1.1s ease-out infinite; opacity: 0; }
  .tapw.t2 { animation-delay: .55s; }
  @keyframes tapw { 0% { transform: translateY(6px) scale(.6); opacity: 0; } 30% { opacity: 1; transform: translateY(0) scale(1); } 100% { transform: translateY(-14px); opacity: 0; } }
  .idea { animation: idea 3.5s ease-in-out infinite; transform-origin: center; transform-box: fill-box; }
  @keyframes idea { 0%,55%,100% { transform: scale(0); opacity: 0; } 65% { transform: scale(1.3); opacity: 1; } 85% { transform: scale(1); opacity: 1; } }

  /* Ejercicio */
  .lift { animation: squat 1.3s ease-in-out infinite; }
  @keyframes squat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(16px); } }
  .bar { animation: press 1.3s ease-in-out infinite; }
  @keyframes press { 0%,100% { transform: translateY(0); } 50% { transform: translateY(30px); } }
  .sweat { animation: sweat 1.3s ease-out infinite; opacity: 0; }
  .sweat.w2 { animation-delay: .65s; }
  @keyframes sweat { 0% { transform: translate(0,0); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(var(--dx), 30px); opacity: 0; } }
  .rep { animation: rep 1.3s ease-out infinite; transform-origin: 150px 40px; }
  @keyframes rep { 0% { transform: scale(.6); } 20% { transform: scale(1.15); } 40%,100% { transform: scale(1); } }

  /* Comer */
  .fork { animation: fork 1.8s ease-in-out infinite; transform-origin: 188px 168px; }
  @keyframes fork { 0%,15%,100% { transform: rotate(0); } 45%,60% { transform: rotate(72deg); } }
  .bite { animation: bite 1.8s ease-in-out infinite; }
  @keyframes bite { 0%,40% { opacity: 1; } 50%,100% { opacity: 0; } }
  .sc-eat { animation: eat 1.8s ease-in-out infinite; transform-origin: 150px 200px; }
  @keyframes eat { 0%,45%,100% { transform: scale(1); } 55% { transform: scale(1.04,.96); } 65% { transform: scale(.98,1.03); } }

  /* Fiesta */
  .dance { animation: dance .9s ease-in-out infinite alternate; transform-origin: 150px 230px; }
  @keyframes dance { from { transform: rotate(-9deg) translateX(-8px); } to { transform: rotate(9deg) translateX(8px); } }
  .wave-l { animation: waveL .45s ease-in-out infinite alternate; transform-origin: 112px 160px; }
  .wave-r { animation: waveR .45s ease-in-out .2s infinite alternate; transform-origin: 188px 160px; }
  @keyframes waveL { from { transform: rotate(-18deg); } to { transform: rotate(18deg); } }
  @keyframes waveR { from { transform: rotate(18deg); } to { transform: rotate(-18deg); } }
  .beams { animation: beams 2.4s ease-in-out infinite alternate; transform-origin: 150px 28px; }
  @keyframes beams { from { transform: rotate(-22deg); } to { transform: rotate(22deg); } }
  .ball { animation: spin 4s linear infinite; transform-origin: 150px 30px; }
  .cf { animation: cf 2.6s linear infinite; }
  @keyframes cf { from { transform: translateY(-40px) rotate(0); } to { transform: translateY(330px) rotate(540deg); } }
  .tile { animation: tile 1.2s steps(1) infinite; }
  @keyframes tile { 0% { fill: #f472b6; } 25% { fill: #facc15; } 50% { fill: #22d3ee; } 75% { fill: #a78bfa; } }

  /* Despertar */
  .sunrise { animation: sunrise 8s ease-out forwards; }
  @keyframes sunrise { from { transform: translateY(34px); } to { transform: translateY(-34px); } }
  .ring-clock { animation: rclock .12s linear infinite alternate; transform-origin: 262px 192px; }
  .ring-clock.fast { animation-duration: .06s; }
  @keyframes rclock { from { transform: rotate(-10deg); } to { transform: rotate(10deg); } }
  .ringw { animation: ringw .5s steps(1) infinite; }
  @keyframes ringw { 50% { opacity: 0; } }
  .riiing { animation: riiing .6s ease-in-out infinite; transform-origin: 255px 132px; }
  @keyframes riiing { 0%,100% { transform: scale(1) rotate(-4deg); } 50% { transform: scale(1.15) rotate(4deg); } }
  .breathe { animation: breathe 2.6s ease-in-out infinite; transform-origin: 170px 218px; }
  @keyframes breathe { 50% { transform: scaleY(1.08); } }
  .zzz { animation: zzz 3s ease-out infinite; opacity: 0; }
  @keyframes zzz { 0% { transform: translate(0,0) scale(.5); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(34px,-62px) scale(1.3); opacity: 0; } }
  .lay-a { animation: layA 5s infinite; }
  .lay-b { animation: layB 5s infinite; opacity: 0; }
  @keyframes layA { 0%,52%,80%,100% { opacity: 1; } 56%,76% { opacity: 0; } }
  @keyframes layB { 0%,52%,80%,100% { opacity: 0; } 56%,76% { opacity: 1; } }
  .yawn-a { animation: yawnA 4.4s infinite; }
  .yawn-b { animation: yawnB 4.4s infinite; opacity: 0; }
  @keyframes yawnA { 0%,36%,64%,100% { opacity: 1; } 40%,60% { opacity: 0; } }
  @keyframes yawnB { 0%,36%,64%,100% { opacity: 0; } 40%,60% { opacity: 1; } }
  .sway { animation: sway 2.8s ease-in-out infinite alternate; transform-origin: 105px 205px; }
  @keyframes sway { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }
  .rub { animation: rub .45s ease-in-out infinite alternate; }
  @keyframes rub { to { transform: translate(7px,-4px); } }
  .hop { animation: hop .46s cubic-bezier(.3,0,.6,1) infinite alternate; }
  @keyframes hop { to { transform: translateY(-26px); } }
  .squish { animation: squish .46s cubic-bezier(.3,0,.6,1) infinite alternate; transform-origin: 134px 216px; }
  @keyframes squish { from { transform: scaleY(.75); } to { transform: scaleY(1); } }
  .puff { animation: puff 1.1s ease-out infinite; opacity: 0; }
  .puff.p2 { animation-delay: .55s; }
  @keyframes puff { 0% { transform: translate(0,0) scale(.5); opacity: 0; } 30% { opacity: .95; } 100% { transform: translate(var(--dx), -34px) scale(1.4); opacity: 0; } }
  .fist { animation: fist .22s ease-in-out infinite alternate; }
  .fist.f2 { animation-delay: .11s; }
  @keyframes fist { to { transform: translateY(-11px); } }

  /* Pastilla */
  .pill { animation: pill 2.6s ease-in-out infinite; }
  @keyframes pill {
    0% { transform: translate(60px, 120px) rotate(0) scale(1); opacity: 0; }
    10% { opacity: 1; }
    25% { transform: translate(95px, 70px) rotate(200deg) scale(1.1); }
    42% { transform: translate(150px, 172px) rotate(360deg) scale(.7); opacity: 1; }
    46%,100% { transform: translate(150px, 178px) scale(0); opacity: 0; }
  }
  .glup { animation: glup 2.6s ease-out infinite; opacity: 0; transform-origin: 228px 120px; }
  @keyframes glup { 0%,44% { opacity: 0; transform: scale(.4); } 52% { opacity: 1; transform: scale(1.2); } 75% { opacity: 1; transform: scale(1); } 90%,100% { opacity: 0; } }
  .heartbg { animation: heartbg 1.3s ease-in-out infinite; transform-origin: 150px 165px; }
  @keyframes heartbg { 0%,100% { transform: scale(1); } 15% { transform: scale(1.08); } 30% { transform: scale(.98); } 45% { transform: scale(1.05); } }
  .bub { animation: bub 1.8s ease-in infinite; opacity: 0; }
  @keyframes bub { 0% { transform: translateY(0); opacity: 0; } 30% { opacity: .9; } 100% { transform: translateY(-22px); opacity: 0; } }
  .sip { animation: sip 2.6s ease-in-out infinite; }
  @keyframes sip { 0%,48% { transform: translateY(0); } 60% { transform: translateY(-5px); } 75%,100% { transform: translateY(0); } }
  `;

  function injectCSS() {
    if (document.getElementById('alarm-css')) return;
    const st = document.createElement('style');
    st.id = 'alarm-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // Mascota dentro de la escena: cuerpo centrado en (150,160), boca en (150,178).
  const mascotAt = (look, x = 90, y = 95, size = 120, live = true) =>
    Mascot.svg(look, { live }).replace('<svg ', `<svg class="sc-mascot" x="${x}" y="${y}" width="${size}" height="${size}" `);
  const hand = (x, y, c, cls = '') => `<circle class="${cls}" cx="${x}" cy="${y}" r="9" fill="${c[1]}" stroke="${c[2]}" stroke-width="2.5"/>`;
  const emo = (x, y, e, size = 22, cls = '', style = '') => `<text class="${cls}" x="${x}" y="${y}" font-size="${size}" text-anchor="middle" style="${style}">${e}</text>`;

  let sceneN = 0;
  function wakeScene(look, level) {
    const n = ++sceneN;
    const room = `
      <defs>
        <linearGradient id="sky${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93c5fd"/><stop offset="1" stop-color="#fda4af"/></linearGradient>
        <clipPath id="win${n}"><rect x="30" y="34" width="92" height="78" rx="10"/></clipPath>
      </defs>
      <rect x="30" y="34" width="92" height="78" rx="10" fill="url(#sky${n})"/>
      <g clip-path="url(#win${n})"><circle class="sunrise" cx="76" cy="100" r="18" fill="#fbbf24"/>
        <path d="M30 104 q24 -14 46 0 q24 -14 46 0 v10 h-92 z" fill="#86efac"/></g>
      <rect x="30" y="34" width="92" height="78" rx="10" fill="none" stroke="#fff" stroke-width="6"/>
      <path d="M76 34 V112 M30 73 H122" stroke="#fff" stroke-width="4"/>
      <rect x="236" y="198" width="54" height="56" rx="7" fill="#c08457"/><rect x="244" y="214" width="38" height="5" rx="2.5" fill="#9a6440"/>
      <g class="ring-clock ${level >= 2 ? 'fast' : ''}">
        <circle cx="250" cy="166" r="7" fill="#fbbf24"/><circle cx="274" cy="166" r="7" fill="#fbbf24"/>
        <line x1="252" y1="194" x2="248" y2="200" stroke="#475569" stroke-width="3" stroke-linecap="round"/><line x1="272" y1="194" x2="276" y2="200" stroke="#475569" stroke-width="3" stroke-linecap="round"/>
        <circle cx="262" cy="180" r="17" fill="#ef4444"/><circle cx="262" cy="180" r="12" fill="#fff"/>
        <path d="M262 180 V172 M262 180 H268" stroke="#334155" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <g class="ringw"><path d="M236 168 q-6 12 0 24 M229 164 q-9 16 0 32" stroke="#ef4444" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M288 168 q6 12 0 24 M295 164 q9 16 0 32" stroke="#ef4444" stroke-width="3" fill="none" stroke-linecap="round"/></g>
      <text class="riiing" x="255" y="138" font-size="${level >= 2 ? 19 : 16}" font-weight="900" fill="#ef4444" text-anchor="middle">¡RIIING!</text>
      <rect x="22" y="146" width="17" height="106" rx="8" fill="#a78bfa"/>
      <rect x="22" y="230" width="9" height="26" rx="3" fill="#7c3aed"/><rect x="222" y="230" width="9" height="26" rx="3" fill="#7c3aed"/>`;
    const bed = (lap) => `
      <g class="${level >= 2 ? 'squish' : ''}"><rect x="34" y="198" width="198" height="20" rx="10" fill="#fff"/></g>
      <rect x="24" y="214" width="210" height="20" rx="9" fill="#8b5cf6"/>
      ${lap || ''}`;
    const blanket = (x0, cls = '') => `<g class="${cls}"><path d="M${x0} 214 Q${x0 - 4} 186 ${x0 + 24} 184 Q150 176 232 186 L232 216 Z" fill="#93c5fd"/>
      <path d="M${x0 + 4} 196 Q150 186 230 196" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" fill="none"/>
      <text x="${(x0 + 232) / 2}" y="208" font-size="12" text-anchor="middle">⭐</text></g>`;
    const c = Mascot.colors(look);
    if (level <= 0) {
      // Dormido en la cama; a ratos abre un ojo de mala gana.
      const asleep = { ...look, eyes: 'dormilon', mouth: 'o' };
      const peek = { ...look, eyes: 'medio', mouth: 'gruñon' };
      return room + `<ellipse cx="72" cy="192" rx="32" ry="13" fill="#fff" stroke="#e9d5ff" stroke-width="3"/>` + bed() + `
        <g transform="rotate(-78 92 182)">
          <g class="lay-a">${mascotAt(asleep, 42, 128, 100, false)}</g>
          <g class="lay-b">${mascotAt(peek, 42, 128, 100, false)}</g>
        </g>
        ${blanket(112, 'breathe')}
        <text class="zzz" x="104" y="150" font-size="18" font-weight="900" fill="#6366f1">Z</text>
        <text class="zzz" x="104" y="150" font-size="18" font-weight="900" fill="#6366f1" style="animation-delay:-1s">z</text>
        <text class="zzz" x="104" y="150" font-size="18" font-weight="900" fill="#6366f1" style="animation-delay:-2s">Z</text>
        <text class="lay-b" x="150" y="128" font-size="17" font-weight="900" fill="#7c2d12" text-anchor="middle">¿Eh…? 😑</text>`;
    }
    if (level === 1) {
      // Sentado en la cama, gruñón, bostezando y frotándose un ojo.
      const grumpy = { ...look, eyes: 'medio', mouth: 'gruñon' };
      const yawn = { ...look, eyes: 'dormilon', mouth: 'bostezo' };
      return room + bed() + `
        <g class="sway">
          <g class="yawn-a">${mascotAt(grumpy, 50, 94, 112, false)}</g>
          <g class="yawn-b">${mascotAt(yawn, 50, 94, 112, false)}</g>
          <g class="rub">${hand(84, 150, c)}</g>
        </g>
        ${blanket(64)}
        ${hand(150, 194, c)}
        <text class="yawn-b" x="178" y="104" font-size="16" font-weight="900" fill="#7c2d12" text-anchor="middle">¡Aaauuh! 🥱</text>
        <text class="zzz" x="150" y="112" font-size="15" font-weight="900" fill="#6366f1" style="animation-duration:4s">z</text>`;
    }
    // ¡Enojado! Rojo, echando humo y brincando en la cama.
    const angry = { ...look, eyes: 'enojado', mouth: 'abierta', flush: true };
    return room + bed() + `
      <g class="hop">
        ${mascotAt(angry, 74, 76, 120)}
        <g class="fist">${hand(86, 150, c)}</g><g class="fist f2">${hand(198, 150, c)}</g>
        <g class="puff" style="--dx:-18px"><circle cx="88" cy="104" r="9" fill="#e5e7eb"/><circle cx="80" cy="98" r="7" fill="#e5e7eb"/></g>
        <g class="puff p2" style="--dx:18px"><circle cx="196" cy="104" r="9" fill="#e5e7eb"/><circle cx="204" cy="98" r="7" fill="#e5e7eb"/></g>
        ${emo(196, 100, '💢', 24, 'twk')}
      </g>
      <text class="riiing" x="62" y="134" font-size="18" font-weight="900" fill="#b91c1c" text-anchor="middle" style="transform-origin:62px 128px">¡GRRR!</text>`;
  }

  function scene(cat, look, level = 0) {
    if (cat === 'despertar') return `<svg class="scene scene-despertar" viewBox="0 0 300 300" aria-hidden="true">${wakeScene(look, level)}</svg>`;
    const c = Mascot.colors(look);
    let s = '';
    switch (cat) {
      case 'trabajo':
        s = `
        <rect x="200" y="40" width="70" height="56" rx="8" fill="#bfdbfe" stroke="#fff" stroke-width="5"/>
        <path d="M212 88 q10 -22 22 -6 q8 -14 24 6 z" fill="#86efac"/>
        <g transform="translate(58,62)"><circle r="24" fill="#fff" stroke="#93a3c4" stroke-width="5"/>
          <line class="tick-h" x1="0" y1="0" x2="0" y2="-11" stroke="#334155" stroke-width="3.5" stroke-linecap="round"/>
          <line class="tick-m" x1="0" y1="0" x2="0" y2="-17" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>
          <circle r="3" fill="#334155"/></g>
        ${emo(150, 100, '💡', 30, 'idea')}
        <g class="sc-type">${mascotAt(look)}</g>
        <path d="M108 166 h84 a7 7 0 0 1 7 7 v35 h-98 v-35 a7 7 0 0 1 7 -7 z" fill="#cbd5e1" stroke="#94a3b8" stroke-width="3"/>
        <path d="M150 196 c-9 -6 -9 -14 -3 -15 c2 0 3 1 3 3 c0 -2 1 -3 3 -3 c6 1 6 9 -3 15 z" fill="#fff"/>
        <rect x="26" y="206" width="248" height="15" rx="7.5" fill="#c08457"/>
        <rect x="46" y="219" width="13" height="64" rx="4" fill="#9a6440"/><rect x="241" y="219" width="13" height="64" rx="4" fill="#9a6440"/>
        ${hand(122, 205, c, 'hand-l')}${hand(178, 205, c, 'hand-r')}
        <g transform="translate(232,178)">
          <path class="steam" d="M-5 -4 q-6 -8 0 -15 q6 -8 0 -15" stroke="#94a3b8" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path class="steam s2" d="M5 -4 q-6 -8 0 -15 q6 -8 0 -15" stroke="#94a3b8" stroke-width="3" fill="none" stroke-linecap="round"/>
          <rect x="-13" y="0" width="26" height="28" rx="6" fill="#f472b6"/>
          <path d="M13 7 q11 0 11 8 q0 8 -11 8" stroke="#f472b6" stroke-width="4.5" fill="none"/>
          <text x="0" y="20" font-size="11" text-anchor="middle">♥</text></g>
        <text class="tapw" x="78" y="178" font-size="15" font-weight="900" fill="#6366f1" text-anchor="middle">tap!</text>
        <text class="tapw t2" x="96" y="160" font-size="13" font-weight="900" fill="#ec4899" text-anchor="middle">tap!</text>
        ${emo(40, 140, '📊', 24, 'floaty')}${emo(262, 140, '📄', 22, 'floaty', 'animation-delay:-1.5s')}`;
        break;

      case 'ejercicio':
        s = `
        <text class="rep" id="repText" x="150" y="44" font-size="26" font-weight="900" text-anchor="middle" fill="#16a34a">¡Uno!</text>
        ${emo(44, 92, '✨', 20, 'twk')}${emo(258, 100, '✨', 18, 'twk', 'animation-delay:-.8s')}
        <rect x="36" y="250" width="228" height="13" rx="6.5" fill="#4ade80"/>
        <ellipse cx="150" cy="250" rx="56" ry="6" fill="rgba(0,0,0,.1)"/>
        <g class="lift">
          <g class="bar">
            <rect x="111" y="80" width="13" height="66" rx="6.5" fill="${c[1]}" stroke="${c[2]}" stroke-width="2.5"/>
            <rect x="176" y="80" width="13" height="66" rx="6.5" fill="${c[1]}" stroke="${c[2]}" stroke-width="2.5"/>
          </g>
          ${mascotAt(look)}
          <path d="M113 130 q37 -12 74 0 l-1 9 q-36 -11 -72 0 z" fill="#ef4444"/>
          <g class="bar">
            <line x1="64" y1="82" x2="236" y2="82" stroke="#475569" stroke-width="7" stroke-linecap="round"/>
            <rect x="58" y="64" width="15" height="36" rx="4" fill="#ef4444"/><rect x="75" y="69" width="9" height="26" rx="3" fill="#f97316"/>
            <rect x="227" y="64" width="15" height="36" rx="4" fill="#ef4444"/><rect x="216" y="69" width="9" height="26" rx="3" fill="#f97316"/>
            ${hand(117, 82, c)}${hand(183, 82, c)}
          </g>
          ${emo(198, 128, '💧', 16, 'sweat', '--dx:22px')}${emo(104, 128, '💧', 16, 'sweat w2', '--dx:-22px')}
        </g>`;
        break;

      case 'comer': {
        s = `
        ${emo(60, 210, '🍕', 24, 'rise')}${emo(245, 200, '🍓', 22, 'rise', 'animation-delay:-1s')}
        ${emo(80, 150, '🧁', 22, 'rise', 'animation-delay:-2s')}${emo(232, 140, '💛', 20, 'rise', 'animation-delay:-2.6s')}
        <g class="sc-eat">${mascotAt(look)}
          <path d="M126 186 h48 l-24 26 z" fill="#fff" stroke="#fda4af" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="143" cy="193" r="2.5" fill="#fda4af"/><circle cx="157" cy="193" r="2.5" fill="#fda4af"/><circle cx="150" cy="202" r="2.5" fill="#fda4af"/>
        </g>
        <rect x="22" y="214" width="256" height="16" rx="8" fill="#fb7185"/>
        <path d="M30 222 h240" stroke="#fff" stroke-width="3" stroke-dasharray="10 10"/>
        <ellipse cx="146" cy="214" rx="50" ry="11" fill="#fff" stroke="#e2e8f0" stroke-width="3"/>
        ${emo(146, 214, '🍝', 34)}
        <g class="fork">
          <line x1="188" y1="168" x2="190" y2="207" stroke="${c[1]}" stroke-width="13" stroke-linecap="round"/>
          <path d="M190 205 V184 M184 184 V174 M190 184 V173 M196 184 V174 M184 184 H196" stroke="#94a3b8" stroke-width="2.8" stroke-linecap="round" fill="none"/>
          <circle class="bite" cx="190" cy="171" r="5.5" fill="#f59e0b"/>
          ${hand(190, 207, c)}
        </g>
        ${hand(112, 205, c)}`;
        break;
      }

      case 'fiesta': {
        const cols = ['#f472b6', '#facc15', '#22d3ee', '#a78bfa', '#4ade80', '#fb923c'];
        let conf = '';
        for (let i = 0; i < 18; i++) {
          conf += `<rect class="cf" x="${(i * 53) % 290 + 5}" y="0" width="7" height="11" rx="2" fill="${cols[i % 6]}" style="animation-delay:${(-i * 0.37).toFixed(2)}s;animation-duration:${(2.2 + (i % 4) * 0.4).toFixed(1)}s"/>`;
        }
        let tiles = '';
        for (let i = 0; i < 6; i++) tiles += `<rect class="tile" x="${30 + i * 40}" y="250" width="38" height="16" rx="4" style="animation-delay:${(-i * 0.3).toFixed(1)}s"/>`;
        s = `
        <g class="beams" opacity=".28">
          <path d="M150 28 L50 300 L105 300 Z" fill="#f472b6"/><path d="M150 28 L125 300 L175 300 Z" fill="#facc15"/><path d="M150 28 L195 300 L250 300 Z" fill="#22d3ee"/>
        </g>
        <line x1="150" y1="-20" x2="150" y2="12" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="150" cy="30" r="19" fill="#e2e8f0"/>
        <g class="ball"><path d="M131 30 h38 M150 11 v38 M136 18 h28 M136 42 h28 M138 18 v24 M162 18 v24" stroke="#94a3b8" stroke-width="1.5"/></g>
        ${emo(122, 22, '✨', 14, 'twk')}${emo(178, 44, '✨', 12, 'twk', 'animation-delay:-.7s')}
        ${conf}${tiles}
        ${emo(48, 120, '🎵', 26, 'floaty')}${emo(254, 110, '🎶', 26, 'floaty', 'animation-delay:-1.4s')}
        <g class="dance">
          <g class="wave-l"><line x1="112" y1="160" x2="88" y2="120" stroke="${c[1]}" stroke-width="13" stroke-linecap="round"/>${hand(88, 120, c)}</g>
          <g class="wave-r"><line x1="188" y1="160" x2="212" y2="120" stroke="${c[1]}" stroke-width="13" stroke-linecap="round"/>${hand(212, 120, c)}</g>
          ${mascotAt(look)}
          <path d="M131 122 L150 74 L169 122 Z" fill="#facc15" stroke="#f59e0b" stroke-width="2" stroke-linejoin="round"/>
          <path d="M140 100 L160 100 M136 111 L164 111" stroke="#f472b6" stroke-width="4"/>
          <circle cx="150" cy="73" r="6" fill="#f472b6"/>
        </g>`;
        break;
      }

      case 'pastilla':
        s = `
        <path class="heartbg" d="M150 245 C60 190 70 95 150 125 C230 95 240 190 150 245 Z" fill="#fbcfe8" opacity=".7"/>
        <g transform="translate(246,52)"><circle r="20" fill="#fff"/><path d="M-4 -12 h8 v8 h8 v8 h-8 v8 h-8 v-8 h-8 v-8 h8 z" fill="#ef4444"/></g>
        ${emo(48, 110, '✨', 22, 'twk')}${emo(256, 200, '💙', 20, 'twk', 'animation-delay:-.6s')}
        ${mascotAt(look)}
        <g class="pill"><g transform="rotate(-30)">
          <rect x="-15" y="-6.5" width="30" height="13" rx="6.5" fill="#fff" stroke="#fda4af" stroke-width="2"/>
          <path d="M0 -6.5 h-8.5 a6.5 6.5 0 0 0 0 13 h8.5 z" fill="#f43f5e"/></g></g>
        <text class="glup" x="228" y="124" font-size="20" font-weight="900" fill="#0ea5e9" text-anchor="middle">¡Glup!</text>
        <line x1="188" y1="172" x2="212" y2="196" stroke="${c[1]}" stroke-width="13" stroke-linecap="round"/>
        <g class="sip"><g transform="translate(205,166)">
          <path d="M2 14 L32 14 L29 46 L5 46 Z" fill="#7dd3fc"/>
          <path d="M0 0 L34 0 L30 48 L4 48 Z" fill="rgba(224,242,254,.45)" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
          <circle class="bub" cx="12" cy="40" r="2.5" fill="#fff"/><circle class="bub" cx="22" cy="36" r="2" fill="#fff" style="animation-delay:-.9s"/>
        </g>${hand(214, 198, c)}</g>
        ${hand(112, 205, c)}`;
        break;
    }
    return `<svg class="scene scene-${cat}" viewBox="0 0 300 300" aria-hidden="true">${s}</svg>`;
  }

  /**
   * Muestra la pantalla de alarma.
   * opts: { cat, name, time, look, preview, onStop, onSnooze, onClose, vibrate, say }
   * say(clip): reproduce assets/voice/<clip>.mp3 (la voz de la mascota).
   * Devuelve una función para quitarla.
   */
  function show(opts) {
    injectCSS();
    const cat = CATS[opts.cat] ? opts.cat : 'trabajo';
    const level = Math.max(0, Math.min(2, Number(opts.snoozes) || 0));
    const C = CATS[cat].levels ? { ...CATS[cat], ...CATS[cat].levels[level] } : CATS[cat];
    const look = opts.look || Mascot.load();
    const root = document.createElement('div');
    root.className = `al-root al-${cat}${opts.preview ? ' is-preview' : ''}`;
    root.style.background = `linear-gradient(165deg, ${C.bg[0]}, ${C.bg[1]})`;
    root.style.color = C.ink;
    const name = (opts.name || '').trim();
    root.innerHTML = `
      ${opts.preview ? '<span class="al-preview-tag">👀 Vista previa</span><button class="al-close" aria-label="Cerrar">✕</button>' : ''}
      <div class="al-top">
        <div class="al-time"></div>
        <div class="al-date"></div>
        <div class="al-pill">${C.emoji} ${C.label}${C.tag || ''}</div>
      </div>
      <div class="al-stage">${scene(cat, look, level)}<div class="al-done"></div></div>
      <div style="width:100%;display:flex;flex-direction:column;align-items:center">
        <div class="al-bubble"></div>
        <div class="al-title">${esc(name || C.label)}</div>
        ${opts.time ? `<div class="al-sub">${cat === 'despertar' ? 'Despertador de las' : 'Plan de las'} ${esc(opts.time)}</div>` : ''}
        <div class="al-btns">
          <button class="al-snooze">${C.snooze || '😴 5 min más'}</button>
          <button class="al-ok">${C.ok}</button>
        </div>
      </div>`;
    document.body.appendChild(root);
    const q = s => root.querySelector(s);
    const timers = [];

    const tick = () => {
      const d = new Date();
      q('.al-time').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      q('.al-date').textContent = `${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
    };
    tick(); timers.push(setInterval(tick, 1000));

    // Voz: cada frase de la burbuja tiene su audio (voice/<tipo><nivel>_<n>.mp3).
    const say = clip => { try { opts.say && opts.say(clip); } catch {} };
    const clipBase = cat === 'despertar' ? `despertar${level}` : cat;
    let pi = 0;
    const bubble = () => {
      const b = q('.al-bubble');
      const i = pi++ % C.phrases.length;
      b.textContent = C.phrases[i];
      b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      if (pi % 2 === 1) say(`${clipBase}_${i}`); // habla una frase sí y otra no
    };
    timers.push(setTimeout(bubble, 500)); timers.push(setInterval(bubble, 3600));
    q('.al-bubble').textContent = C.phrases[0];

    // Movimientos de la boca sincronizados con cada escena
    const m = q('.sc-mascot');
    const talk = (on) => m && m.classList.toggle('talk', on);
    if (cat === 'comer') {
      const chew = () => { [800, 1050, 1300, 1550].forEach((t, i) => timers.push(setTimeout(() => talk(i % 2 === 0), t))); timers.push(setTimeout(() => talk(false), 1700)); };
      chew(); timers.push(setInterval(chew, 1800));
    } else if (cat === 'pastilla') {
      const gulp = () => { timers.push(setTimeout(() => talk(true), 650)); timers.push(setTimeout(() => talk(false), 1250)); };
      gulp(); timers.push(setInterval(gulp, 2600));
    } else if (cat === 'fiesta') {
      timers.push(setInterval(() => talk(Math.random() < .5), 450));
    } else if (cat === 'ejercicio') {
      const words = ['¡Uno!', '¡Dos!', '¡Tres!', '¡Cuatro!', '¡Cinco!', '¡Seis!', '¡Siete!', '¡Ocho!', '¡Nueve!', '¡Diez! 🏆'];
      let r = 0;
      timers.push(setInterval(() => { const t = q('#repText'); if (t) t.textContent = words[++r % words.length]; talk(r % 2 === 0); }, 1300));
    }

    let closed = false;
    const destroy = () => {
      if (closed) return; closed = true;
      timers.forEach(t => { clearInterval(t); clearTimeout(t); });
      root.remove();
    };
    const finish = (cls, icon, cb, wait = 1100) => {
      if (root.classList.contains('done') || root.classList.contains('zzz')) return;
      try { opts.vibrate && opts.vibrate(30); } catch {}
      root.classList.add(cls);
      q('.al-done').textContent = icon;
      timers.forEach(t => clearInterval(t)); // deja de rotar frases mientras se despide
      timers.push(setTimeout(() => { cb && cb(); if (opts.preview) destroy(); }, opts.say ? wait : 1100));
    };
    q('.al-ok').addEventListener('click', () => {
      if (cat === 'despertar') q('.al-bubble').textContent = '¡Buenos días! ☀️ ¡A brillar!';
      if (!root.classList.contains('done') && !root.classList.contains('zzz')) say(cat === 'despertar' ? 'despertar_ok' : 'alarma_ok');
      finish('done', C.done || '✅', opts.onStop, 1900);
    });
    q('.al-snooze').addEventListener('click', () => {
      // En la vista previa del despertador, posponer muestra el siguiente ánimo.
      if (opts.preview && cat === 'despertar' && level < 2) { destroy(); show({ ...opts, snoozes: level + 1 }); return; }
      if (!root.classList.contains('done') && !root.classList.contains('zzz')) say('alarma_snooze');
      q('.al-bubble').textContent = '😴 Zzz… te aviso en 5 minutos';
      finish('zzz', '😴', opts.onSnooze, 2400);
    });
    if (opts.preview) q('.al-close').addEventListener('click', () => { destroy(); opts.onClose && opts.onClose(); });
    return destroy;
  }

  window.AlarmScreen = { CATS, ORDER, show, scene, injectCSS };
})();
