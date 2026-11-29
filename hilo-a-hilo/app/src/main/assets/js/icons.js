/* Hilo a Hilo — inline SVG icon set. Any element with data-icon="name"
   gets the icon injected at start-up. */
(function(H){
const P={
  home:'<path d="M3.5 11 12 4l8.5 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z" fill="currentColor"/>',
  pause:'<rect x="6" y="4.5" width="4.2" height="15" rx="1.6" fill="currentColor"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.6" fill="currentColor"/>',
  play:'<path d="M8 4.8v14.4a1.2 1.2 0 0 0 1.8 1l11.3-7.2a1.2 1.2 0 0 0 0-2L9.8 3.8A1.2 1.2 0 0 0 8 4.8z" fill="currentColor"/>',
  gear:'<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-dasharray="3.14 3.14"/><circle cx="12" cy="12" r="6.1" fill="none" stroke="currentColor" stroke-width="3.2"/>',
  bag:'<path d="M5 8.5h14l-1.1 11.2a1.5 1.5 0 0 1-1.5 1.3H7.6a1.5 1.5 0 0 1-1.5-1.3z" fill="currentColor"/><path d="M9 10.5V7.5a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  map:'<path d="M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 4.5v13M15 6.5v13" stroke="currentColor" stroke-width="2.2"/>',
  back:'<path d="M15 4.5 7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  restart:'<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M19.8 3.8v4.8H15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  star:'<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.4 1.1 6.3L12 17.2l-5.7 3 1.1-6.3-4.6-4.4 6.4-.9z" fill="currentColor"/>',
  music:'<path d="M9 18V6.2l11-2.2v12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.8" fill="currentColor"/><circle cx="17.5" cy="16" r="2.8" fill="currentColor"/>',
  sound:'<path d="M3.5 9h4l5-4v14l-5-4h-4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.6 6a8.6 8.6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  vibrate:'<rect x="8" y="3.5" width="8" height="17" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4.5 8.5v7M19.5 8.5v7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  help:'<circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M9.4 9.4a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.1.9-1.1 1.6v.6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="17" r="1.35" fill="currentColor"/>',
  close:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  next:'<path d="M9 4.5 16.5 12 9 19.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  slot:'<rect x="2.5" y="6.5" width="19" height="12" rx="3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2.4"/><path d="M12 9v6.5M8.8 12.2h6.4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  needle:'<path d="M4.5 19.5 18.5 5.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="18" cy="6" rx="2.3" ry="1.2" transform="rotate(-45 18 6)" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M18 6c4.5 6-7.5 10.5-10.5 15" fill="none" stroke="#e2453c" stroke-width="1.8" stroke-linecap="round"/>',
  shuffle:'<path d="M3.5 7.5H8c4.5 0 6 9 10.5 9h2M3.5 16.5H8c4.5 0 6-9 10.5-9h2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="m18 4.5 3 3-3 3M18 13.5l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  gift:'<rect x="3.5" y="9" width="17" height="4.5" rx="1.2" fill="currentColor"/><rect x="5" y="13.5" width="14" height="7.5" rx="1.2" fill="currentColor" opacity=".85"/><path d="M12 9v12" stroke="#fff" stroke-opacity=".7" stroke-width="2"/><path d="M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  spool:'<ellipse cx="12" cy="18.5" rx="7.5" ry="2.3" fill="currentColor" opacity=".75"/><rect x="7" y="6" width="10" height="12" fill="currentColor"/><path d="M7 9.5l10 1M7 13l10 1" stroke="#000" stroke-opacity=".25" stroke-width="1.2"/><ellipse cx="12" cy="5.5" rx="7.5" ry="2.3" fill="currentColor"/>',
  trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.5 4.5M17 6h2.5A2.5 2.5 0 0 1 17 10.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 14h3v3.5h-3zM8 18h8v2.5H8z" fill="currentColor"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
};
H.icon=(name,cls)=>`<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[name]||''}</svg>`;
H.paintIcons=(root)=>{(root||document).querySelectorAll('[data-icon]').forEach(el=>{if(!el.firstElementChild||!el.querySelector('svg.ic'))el.insertAdjacentHTML('afterbegin',H.icon(el.dataset.icon))})};
})(window.Hilo);
