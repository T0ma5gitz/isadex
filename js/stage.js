// The "container" each category's photo lives in: card protector, display box, Petri dish,
// book stand, nature dome and treasure chest.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function stageHTML(category, url, { play = false, alt = '' } = {}) {
  const img = `<img src="${esc(url)}" alt="${esc(alt)}" draggable="false">`;
  const cls = `stage stage-${category || 'none'}${play ? ' play' : ''}`;
  switch (category) {
    case 'card':
      return `<div class="${cls}"><div class="shadow"></div><div class="sleeve-back"></div><div class="frame">${img}</div><div class="sleeve"><i class="gloss"></i></div></div>`;
    case 'model':
      return `<div class="${cls}"><div class="shadow"></div><div class="plinth"></div><div class="frame">${img}</div><div class="box"><i class="lid"></i><i class="gloss"></i></div></div>`;
    case 'rock':
      return `<div class="${cls}"><div class="shadow"></div><div class="dish"></div><div class="frame">${img}</div><div class="dish-rim"><i class="gloss"></i></div><div class="ripple"></div></div>`;
    case 'book':
      return `<div class="${cls}"><div class="shadow"></div><div class="stand-back"></div><div class="frame">${img}<i class="spine"></i></div><div class="jacket"><i class="gloss"></i></div><div class="ribbon"></div><div class="ledge"></div></div>`;
    case 'wildlife':
      return `<div class="${cls}"><div class="shadow"></div><div class="base"></div><div class="frame">${img}</div><div class="grass"></div><div class="dome"><i class="gloss"></i></div><i class="leaf l1"></i><i class="leaf l2"></i><i class="leaf l3"></i></div>`;
    case 'treasure':
      return `<div class="${cls}"><div class="shadow"></div><div class="chest-back"></div><div class="frame">${img}</div><div class="chest-body"><i class="gloss"></i></div><div class="chest-lid"><i class="gloss"></i></div><div class="chest-lock"></div><i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i><i class="spark s4"></i></div>`;
    default:
      return `<div class="${cls}"><div class="frame">${img}</div></div>`;
  }
}

// How long each container animation takes (ms), matching css/app.css.
export const STAGE_MS = { card: 1700, model: 1700, rock: 1800, book: 1750, wildlife: 1850, treasure: 1950 };
