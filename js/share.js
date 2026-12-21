// Share card: drawn on-device into a 1080×1350 image, then handed to the phone's share sheet.
import { RARITIES, CONDITIONS, CATEGORIES } from './stats.js';

const W = 1080, H = 1350;
const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const WM_WHITE = ['M7 9 V55', 'M40 33 Q37 29 32 29 Q26 29 26 35 Q26 40.5 33 42 Q40 43.5 40 49 Q40 55 32.5 55 Q27 55 24.5 51.5',
  'M103 9 V55 H111 A23 23 0 0 0 111 9 Z', 'M153 42 H179 A13 13 0 1 0 175.2 51.2', 'M194 29 L216 55 M216 29 L194 55'];
const WM_GREEN = ['M83 29 V55', 'M83 42 A13 13 0 1 0 57 42 A13 13 0 1 0 83 42'];

function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function cover(g, img, x, y, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s, sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
// Sets the largest font (down to min) that fits; returns the text to draw (cut with … if needed).
function fitText(g, text, max, size, weight = 900, min = 44) {
  for (; size > min; size -= 2) { g.font = `${weight} ${size}px ${FONT}`; if (g.measureText(text).width <= max) return text; }
  g.font = `${weight} ${min}px ${FONT}`;
  if (g.measureText(text).width <= max) return text;
  let t = text; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}
function gloss(g, x, y, w, h) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, 'rgba(255,255,255,.32)'); gr.addColorStop(.3, 'rgba(255,255,255,.06)');
  gr.addColorStop(.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.16)');
  return gr;
}
function star(g, cx, cy, r, color) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rad = i % 2 ? r * .32 : r; g.lineTo(cx + Math.sin(a) * rad, cy - Math.cos(a) * rad); }
  g.closePath(); g.fillStyle = color; g.fill();
}

export async function makeShareCard(find, { photoUrl, profileUrl, number }) {
  const [photo, profile] = await Promise.all([loadImg(photoUrl), loadImg(profileUrl).catch(() => null)]);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rar = RARITIES[find.rarity], cat = CATEGORIES[find.category];
  const glow = find.rarity === 'common' ? '#55D879' : rar.color;

  // background
  g.fillStyle = '#131514'; g.fillRect(0, 0, W, H);
  let gr = g.createRadialGradient(W / 2, 560, 60, W / 2, 560, 720);
  gr.addColorStop(0, glow + '55'); gr.addColorStop(1, glow + '00');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (find.rarity === 'ultra') {
    g.save(); g.translate(W / 2, 560); g.globalAlpha = .13; g.fillStyle = '#FFCB4D';
    for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -900); g.lineTo(40, -900); g.fill(); }
    g.restore();
  }

  // header: wordmark + Isaac
  g.save(); g.translate(64, 64); g.scale(1.55, 1.55); g.lineWidth = 10; g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#F4F7F2'; WM_WHITE.forEach(d => g.stroke(new Path2D(d)));
  g.strokeStyle = '#55D879'; WM_GREEN.forEach(d => g.stroke(new Path2D(d)));
  g.restore();
  if (profile) {
    const r = 62, cx = W - 64 - r, cy = 64 + 50;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip(); g.drawImage(profile, cx - r, cy - r, r * 2, r * 2); g.restore();
    g.beginPath(); g.arc(cx, cy, r + 3, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = '#55D879'; g.stroke();
  }

  // the find in its container
  const top = 230, area = 640;
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 50; g.shadowOffsetY = 24;
  if (find.category === 'card') {
    const h = area, w = Math.round(h * 63 / 88), x = (W - w) / 2;
    rr(g, x - 22, top - 22, w + 44, h + 44, 40); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); g.restore();
    g.save(); rr(g, x, top, w, h, 26); g.clip(); cover(g, photo, x, top, w, h); g.restore();
    rr(g, x - 22, top - 22, w + 44, h + 44, 40); g.fillStyle = gloss(g, x, top, w, h); g.fill();
    g.lineWidth = 5; g.strokeStyle = 'rgba(235,255,242,.75)'; g.stroke();
  } else if (find.category === 'model') {
    const w = 560, h = 560, x = (W - w) / 2;
    rr(g, x - 70, top + h + 10, w + 140, 70, 18); g.fillStyle = '#23282a'; g.fill(); g.restore();
    g.fillStyle = '#55D879'; g.fillRect(x - 60, top + h + 12, w + 120, 6);
    g.save(); rr(g, x, top + 20, w, h - 20, 20); g.clip(); cover(g, photo, x, top + 20, w, h - 20); g.restore();
    rr(g, x - 40, top - 30, w + 80, h + 40, 22); g.fillStyle = gloss(g, x, top, w, h); g.fill();
    g.lineWidth = 5; g.strokeStyle = 'rgba(220,255,232,.75)'; g.stroke();
    rr(g, x - 40, top - 30, w + 80, 46, [22, 22, 6, 6]); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill();
  } else {
    const cx = W / 2, cy = top + area / 2, R = area / 2;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = 'rgba(200,240,215,.12)'; g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(cx, cy, R * .72, 0, Math.PI * 2); g.clip(); cover(g, photo, cx - R * .72, cy - R * .72, R * 1.44, R * 1.44); g.restore();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = gloss(g, cx - R, cy - R, R * 2, R * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = 'rgba(225,255,236,.7)'; g.stroke();
    g.beginPath(); g.arc(cx, cy, R - 22, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = 'rgba(225,255,236,.25)'; g.stroke();
  }
  if (find.rarity !== 'common') { star(g, 170, 330, 34, glow); star(g, 920, 800, 26, glow); star(g, 900, 300, 18, '#F4F7F2'); }

  // name + category/date
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#F4F7F2';
  g.fillText(fitText(g, find.name, W - 120, 84), W / 2, 985);
  g.font = `700 34px ${FONT}`; g.fillStyle = '#A3ADA6';
  const date = new Date(find.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  g.fillText(`${cat.label}  ·  Found ${date}`, W / 2, 1040);

  // stats panel
  rr(g, 50, 1080, W - 100, 200, 36); g.fillStyle = '#1b1e1c'; g.fill();
  const col = (W - 100) / 3, mid = i => 50 + col * i + col / 2;
  g.font = `800 28px ${FONT}`; g.fillStyle = '#A3ADA6';
  ['Rarity', 'Discovery Points', 'Condition'].forEach((t, i) => g.fillText(t, mid(i), 1130));
  // rarity pill
  g.font = `900 38px ${FONT}`;
  const pw = Math.max(170, g.measureText(rar.label).width + 56);
  rr(g, mid(0) - pw / 2, 1160, pw, 70, 35); g.fillStyle = rar.color; g.fill();
  g.fillStyle = '#121513'; g.fillText(rar.label, mid(0), 1208);
  // points
  g.font = `900 72px ${FONT}`; g.fillStyle = '#55D879';
  g.fillText(find.points.toLocaleString('en-GB'), mid(1), 1222);
  // condition
  const segs = ['#c89b6d', '#c9c36b', '#8fd66b', '#55D879', '#b8ffd0'], sw = 40, gap = 8, sx = mid(2) - (5 * sw + 4 * gap) / 2;
  segs.forEach((s, i) => { rr(g, sx + i * (sw + gap), 1160, sw, 24, 8); g.fillStyle = i <= find.condition ? s : '#2b302d'; g.fill(); });
  g.font = `900 36px ${FONT}`; g.fillStyle = segs[find.condition];
  g.fillText(CONDITIONS[find.condition], mid(2), 1232);

  // footer
  g.font = `700 30px ${FONT}`; g.fillStyle = '#6f7972';
  g.fillText(`Find #${number} in Isaac's IsaDex`, W / 2, 1322);

  const blob = await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not make the card.'))), 'image/png'));
  return blob;
}

export function shareText(find) {
  return `Look what I added to my IsaDex! ${find.name}: ${RARITIES[find.rarity].label}, ${find.points.toLocaleString('en-GB')} Discovery Points, ${CONDITIONS[find.condition]} condition.`;
}
