/* Calendarito: dibujo de la mascota personalizable (compartido por la app y la pantalla de alarma). */
(() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const INK = '#3b2a4f';
  const LOOK = {
    color: [['limon', 'Limón', ['#fff6c9', '#ffd25e', '#ffab3d']], ['fresa', 'Fresa', ['#ffe3ec', '#ff9cbc', '#ff6293']],
            ['menta', 'Menta', ['#e6fff5', '#86ebc5', '#33c99a']], ['uva', 'Uva', ['#f1e8ff', '#bf9cff', '#8f62f5']],
            ['cielo', 'Cielo', ['#e6f5ff', '#8fcbff', '#4f9dff']], ['mandarina', 'Mandarina', ['#fff0e0', '#ffb476', '#ff8040']],
            ['nube', 'Nube', ['#ffffff', '#f3f0fa', '#cfc7e2']], ['choco', 'Choco', ['#f6dcc6', '#c08a68', '#86553a']]],
    ears: [['nada', 'Ninguna'], ['gato', 'Gatito'], ['conejo', 'Conejo'], ['oso', 'Osito'], ['antenas', 'Antenas'], ['cuernitos', 'Cuernitos']],
    eyes: [['normal', 'Normales'], ['grandes', 'Brillosos'], ['felices', 'Felices'], ['estrellas', 'Estrellas'], ['corazon', 'Amor'], ['dormilon', 'Dormilón']],
    mouth: [['sonrisa', 'Sonrisa'], ['abierta', 'Feliz'], ['gatito', 'Gatito'], ['lengua', 'Lengüita'], ['o', 'Sorpresa'], ['dientito', 'Dientito']],
    acc: [['hojita', 'Hojita'], ['nada', 'Nada'], ['mono', 'Moño'], ['gorro', 'Navidad'], ['corona', 'Corona'], ['flor', 'Flor'], ['gafas', 'Gafas']],
  };
  const DEFAULT_LOOK = { name: 'Limoncito', color: 'limon', ears: 'nada', eyes: 'normal', mouth: 'sonrisa', acc: 'hojita' };
  let svgN = 0;

  function starPts(cx, cy, R, r) {
    let pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
      pts.push((cx + Math.cos(a) * rad).toFixed(1) + ',' + (cy + Math.sin(a) * rad).toFixed(1));
    }
    return pts.join(' ');
  }
  const line = (d, w = 4, c = INK) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

  function mouthSVG(m) {
    switch (m) {
      case 'abierta': return `<path d="M40 64 Q50 82 60 64 Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M44.5 71.5 Q50 67 55.5 71.5 Q53 76.5 50 76.5 Q47 76.5 44.5 71.5 Z" fill="#ff7a9c"/>`;
      case 'gatito': return line('M40 65 Q45 72 50 66 Q55 72 60 65', 3.5);
      case 'lengua': return `<path d="M46.5 69 Q46.5 79 51 79 Q55.5 79 55.5 69 Z" fill="#ff7a9c" stroke="${INK}" stroke-width="2"/>` + line('M41 66 Q50 75 59 66');
      case 'o': return `<ellipse cx="50" cy="70" rx="5" ry="6" fill="${INK}"/>`;
      case 'gruñon': return line('M41 73 Q50 64 59 73');
      case 'bostezo': return `<ellipse cx="50" cy="71" rx="8" ry="10" fill="${INK}"/><ellipse cx="50" cy="77" rx="5" ry="3.5" fill="#ff7a9c"/>`;
      case 'dientito': return `<path d="M41 65 Q50 78 59 65 Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><rect x="47" y="65.5" width="6" height="4.5" rx="1" fill="#fff"/>`;
      default: return line('M41 66 Q50 76 59 66');
    }
  }

  // Dibuja la mascota como SVG. live = parpadea y puede "hablar" (boca abierta al saltar).
  function mascotSVG(c, { id = '', live = false } = {}) {
    const g = 'mg' + (svgN++);
    const col = (LOOK.color.find(x => x[0] === c.color) || LOOK.color[0])[2];
    const F = `url(#${g})`, PINK = '#ff9fbf';
    let ears = '', head = '', eyes = '', over = '';
    switch (c.ears) {
      case 'gato': ears = `<path d="M15 44 L17 1 L47 16 Z" fill="${F}"/><path d="M85 44 L83 1 L53 16 Z" fill="${F}"/><path d="M22 31 L23 12 L37 19 Z" fill="${PINK}"/><path d="M78 31 L77 12 L63 19 Z" fill="${PINK}"/>`; break;
      case 'conejo': ears = `<ellipse cx="32" cy="2" rx="10" ry="26" transform="rotate(-14 32 2)" fill="${F}"/><ellipse cx="68" cy="2" rx="10" ry="26" transform="rotate(14 68 2)" fill="${F}"/><ellipse cx="32" cy="4" rx="4.5" ry="17" transform="rotate(-14 32 4)" fill="${PINK}"/><ellipse cx="68" cy="4" rx="4.5" ry="17" transform="rotate(14 68 4)" fill="${PINK}"/>`; break;
      case 'oso': ears = `<circle cx="20" cy="22" r="14" fill="${F}"/><circle cx="80" cy="22" r="14" fill="${F}"/><circle cx="20" cy="22" r="7" fill="${PINK}"/><circle cx="80" cy="22" r="7" fill="${PINK}"/>`; break;
      case 'antenas': ears = line('M40 13 Q34 0 25 -6', 3) + line('M60 13 Q66 0 75 -6', 3) + `<circle cx="25" cy="-6" r="6" fill="#ff8fd8"/><circle cx="75" cy="-6" r="6" fill="#7ee0ff"/>`; break;
      case 'cuernitos': ears = `<path d="M25 24 Q16 4 29 -3 Q27 10 39 15 Z" fill="#ff6b6b"/><path d="M75 24 Q84 4 71 -3 Q73 10 61 15 Z" fill="#ff6b6b"/>`; break;
    }
    switch (c.acc) {
      case 'hojita': head = line('M50 9 Q51 2 54 -1', 3, '#7a5236') + `<path d="M53 0 Q62 -11 73 -4 Q64 7 53 0 Z" fill="#6bcb77"/>`; break;
      case 'mono': head = `<path d="M72 12 L56 2 L57 23 Z" fill="#ff5c8a"/><path d="M72 12 L88 2 L87 23 Z" fill="#ff5c8a"/><circle cx="72" cy="12" r="5" fill="#ff2f6d"/>`; break;
      case 'gorro': head = `<path d="M20 22 Q32 -14 74 -10 Q66 3 80 22 Z" fill="#ff4d4d"/><circle cx="76" cy="-10" r="7" fill="#fff"/><rect x="14" y="15" width="72" height="13" rx="6.5" fill="#fff"/>`; break;
      case 'corona': head = `<path d="M30 16 L28 -4 L40 6 L50 -8 L60 6 L72 -4 L70 16 Z" fill="#ffd43b" stroke="#e8a400" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="8" r="3" fill="#ff4d79"/><circle cx="38" cy="11" r="2.2" fill="#4dabf7"/><circle cx="62" cy="11" r="2.2" fill="#51cf66"/>`; break;
      case 'flor': for (let k = 0; k < 5; k++) { const a = k * 2 * Math.PI / 5 - Math.PI / 2; head += `<circle cx="${(74 + Math.cos(a) * 7).toFixed(1)}" cy="${(13 + Math.sin(a) * 7).toFixed(1)}" r="6.5" fill="#ff8fd8"/>`; } head += `<circle cx="74" cy="13" r="4.5" fill="#ffd43b"/>`; break;
      case 'gafas': over = `<g fill="rgba(255,255,255,.28)" stroke="${INK}" stroke-width="3"><circle cx="36" cy="52" r="12"/><circle cx="64" cy="52" r="12"/></g>` + line('M48 51 Q50 47.5 52 51', 3) + line('M24 49 L11 45', 3) + line('M76 49 L89 45', 3); break;
    }
    for (const [x, y] of [[36, 52], [64, 52]]) {
      switch (c.eyes) {
        case 'grandes': eyes += `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="8.5" ry="10.5" fill="${INK}"/><circle cx="${x + 2.6}" cy="${y - 4}" r="3.6" fill="#fff"/><circle cx="${x - 3}" cy="${y + 4}" r="1.8" fill="#fff"/></g>`; break;
        case 'felices': eyes += line(`M${x - 7} ${y + 2} Q${x} ${y - 8} ${x + 7} ${y + 2}`); break;
        case 'estrellas': eyes += `<g class="eye"><polygon points="${starPts(x, y, 9.5, 4.2)}" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/></g>`; break;
        case 'corazon': eyes += `<g class="eye"><path d="M${x} ${y + 7} C${x - 11} ${y - 1} ${x - 6} ${y - 10} ${x} ${y - 4} C${x + 6} ${y - 10} ${x + 11} ${y - 1} ${x} ${y + 7} Z" fill="#ff4d79"/></g>`; break;
        case 'enojado': {
          const sd = x < 50 ? 1 : -1;
          eyes += `<g class="eye"><ellipse cx="${x}" cy="${y + 1}" rx="6" ry="7" fill="${INK}"/><circle cx="${x + 2}" cy="${y - 1}" r="1.8" fill="#fff"/></g>` + line(`M${x - 9 * sd} ${y - 14} L${x + 7 * sd} ${y - 7}`, 4.5);
          break;
        }
        case 'medio': eyes += `<path d="M${x - 7} ${y} a7 8 0 0 0 14 0 z" fill="${INK}"/>` + line(`M${x - 8.5} ${y} H${x + 8.5}`, 3.5); break;
        case 'dormilon': eyes += line(`M${x - 7} ${y - 1} Q${x} ${y + 6} ${x + 7} ${y - 1}`); break;
        default: eyes += `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="6" ry="8" fill="${INK}"/><circle cx="${x + 2}" cy="${y - 3}" r="2.2" fill="#fff"/></g>`;
      }
    }
    const cheeks = `<ellipse cx="25" cy="65" rx="7" ry="4.5" fill="#ff6f9a" opacity=".5"/><ellipse cx="75" cy="65" rx="7" ry="4.5" fill="#ff6f9a" opacity=".5"/>`;
    const mouth = live ? `<g class="m-normal">${mouthSVG(c.mouth)}</g><g class="m-open">${mouthSVG('abierta')}</g>` : mouthSVG(c.mouth);
    return `<svg ${id ? `id="${id}"` : ''} class="mascot-svg ${live ? 'live' : ''}" viewBox="-12 -16 124 124" aria-label="${esc(c.name || 'Mascota')}">
      <defs><radialGradient id="${g}" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="${col[0]}"/><stop offset="55%" stop-color="${col[1]}"/><stop offset="100%" stop-color="${col[2]}"/></radialGradient></defs>
      ${ears}<path d="M50 8 C76 8 92 30 92 56 C92 80 74 94 50 94 C26 94 8 80 8 56 C8 30 24 8 50 8 Z" fill="${F}"/>${c.flush ? '<path d="M50 8 C76 8 92 30 92 56 C92 80 74 94 50 94 C26 94 8 80 8 56 C8 30 24 8 50 8 Z" fill="#ff2d2d" opacity=".33"/>' : ''}${head}${eyes}${cheeks}${mouth}${over}</svg>`;
  }


  const colors = c => (LOOK.color.find(x => x[0] === c.color) || LOOK.color[0])[2];
  const load = () => { try { return { ...DEFAULT_LOOK, ...JSON.parse(localStorage.getItem('calendarito.look') || '{}') }; } catch { return { ...DEFAULT_LOOK }; } };
  window.Mascot = { LOOK, DEFAULT_LOOK, svg: mascotSVG, colors, load, INK };
})();
