// Crisp single-weight line icons (24px grid, 2px stroke, round joins).
const P = {
  camera: '<path d="M4 8h3.2l1.8-2.6h6l1.8 2.6H20v11H4z"/><circle cx="12" cy="13.2" r="3.6"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 15.5l-5-5-9.5 9"/>',
  card: '<rect x="6" y="3" width="12" height="18" rx="2.2"/><circle cx="12" cy="10" r="2.6"/><path d="M9 16h6"/>',
  model: '<circle cx="12" cy="5.6" r="2.4"/><path d="M9 21l.8-7.5h4.4L15 21M7.5 13.5h9M8.5 9.6l-1 3.9M15.5 9.6l1 3.9"/><path d="M5.5 21h13"/>',
  rock: '<path d="M3.5 16.5l2.8-6.8 5-3.4 6 2.4 3.2 5.6-3.1 4.2H7.4z"/><path d="M9.5 11.2l2.6 2 2.4-1.6"/>',
  dish: '<ellipse cx="12" cy="12" rx="9" ry="9"/><ellipse cx="12" cy="12" rx="5.5" ry="5.5"/>',
  sound: '<path d="M4 9.2h3.6L12.5 5v14l-4.9-4.2H4z"/><path d="M16 9.2a4 4 0 0 1 0 5.6M18.6 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  mute: '<path d="M4 9.2h3.6L12.5 5v14l-4.9-4.2H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  motion: '<path d="M3 8h6M2 12h7M3 16h6"/><circle cx="16" cy="12" r="5"/>',
  still: '<circle cx="12" cy="12" r="5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  retake: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5v4h4"/>',
  pencil: '<path d="M4 20h4L19.2 8.8l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.2 7l1 13h9.6l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
  star: '<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z"/>',
  skip: '<path d="M5 5.5l8 6.5-8 6.5z"/><path d="M17 5.5v13"/>',
  chevron: '<path d="M6 9.5l6 6 6-6"/>',
  scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M4 12h16"/>',
  trio: '<rect x="2.5" y="6.5" width="6" height="9" rx="1.3"/><circle cx="12.2" cy="11" r="2.8"/><path d="M16 15.5l2.6-6.5 3 6.5z"/><path d="M2 19.5h20"/>',
  hand: '<path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11M10 11V4.5a1.5 1.5 0 0 1 3 0V11M13 11V5.5a1.5 1.5 0 0 1 3 0V12M16 12V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L4 14.5a1.6 1.6 0 0 1 2.6-1.8L7 13.5"/>',
  trophy: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3.1 4.4M16 6h2.8a3 3 0 0 1-3.1 4.4M12 13.5v3.5M8.5 20.5h7M9.5 20.5l.5-3.5h4l.5 3.5"/>',
  gem: '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5"/>',
  crown: '<path d="M3.5 8l4.2 3.5L12 5l4.3 6.5L20.5 8l-1.8 10H5.3z"/><path d="M5.5 21h13"/>',
  sparkle: '<path d="M12 3l2 6.2 6 2.8-6 2.8-2 6.2-2-6.2-6-2.8 6-2.8z"/>',
  bolt: '<path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z"/>',
  rocket: '<path d="M12 2.5c3.4 2.2 5 5.8 4.4 10.4l-2.1 3.1H9.7l-2.1-3.1C7 8.3 8.6 4.7 12 2.5z"/><circle cx="12" cy="9" r="1.9"/><path d="M7.6 12.4L5 15.4l.6 3.1 3.1-2.5M16.4 12.4l2.6 3-.6 3.1-3.1-2.5M10.4 19l1.6 2.6 1.6-2.6"/>',
  planet: '<circle cx="12" cy="12" r="5.6"/><path d="M5.2 15.3C2.6 17.3 2 19.1 3.1 19.8c2.1 1.2 8.4-1.5 13.8-6S23.2 5 21 4.2c-1.1-.4-2.8.1-4.8 1.4"/>',
  share: '<path d="M12 14.5V3M7.5 7.3L12 3l4.5 4.3"/><path d="M8 10.5H6.5A1.5 1.5 0 0 0 5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5H16"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    if (el.dataset.iconDone) return;
    el.dataset.iconDone = '1';
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
  });
}
