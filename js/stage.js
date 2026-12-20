// The "container" each category's photo lives in: card protector, display box, Petri dish.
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
    default:
      return `<div class="${cls}"><div class="frame">${img}</div></div>`;
  }
}

// How long each container animation takes (ms), matching css/app.css.
export const STAGE_MS = { card: 1700, model: 1700, rock: 1800 };
