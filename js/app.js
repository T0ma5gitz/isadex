// IsaDex — main app. Everything runs and saves on-device; no network calls.
import * as db from './db.js';
import { sfx, unlock, setMuted, isMuted } from './sound.js';
import * as image from './image.js';
import { RARITIES, CONDITIONS, CATEGORIES, CAT_ORDER, rollStats, payoffTier, summarise } from './stats.js';
import { TIERS, TIERED, SPECIALS, RANKS, TOTAL_STICKERS, rankFor, rankGroup, stickerStats, valueOf, earnedKeys, tierOf, describe, nextGoals, migrateEarned } from './stickers.js';
import { icon, hydrateIcons } from './icons.js';
import { stageHTML, STAGE_MS } from './stage.js';
import { makeShareCard, shareText } from './share.js';

{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-GB');
const fmtShort = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- settings ----------
const SKEY = 'isadex.settings.v1';
let settings = { muted: false, motion: null };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch {}
const saveSettings = () => { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch {} };
const mq = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => settings.motion === null ? mq.matches : settings.motion;
function applySettings() {
  setMuted(settings.muted);
  document.documentElement.classList.toggle('rm', reduced());
  document.querySelectorAll('.js-mute').forEach(b => {
    b.innerHTML = icon(settings.muted ? 'mute' : 'sound');
    b.setAttribute('aria-label', settings.muted ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
    b.setAttribute('aria-pressed', String(settings.muted));
    b.classList.toggle('off', settings.muted);
  });
  document.querySelectorAll('.js-motion').forEach(b => {
    b.innerHTML = icon(reduced() ? 'still' : 'motion');
    b.setAttribute('aria-label', reduced() ? 'Reduced motion is on. Turn it off' : 'Reduced motion is off. Turn it on');
    b.setAttribute('aria-pressed', String(reduced()));
    b.classList.toggle('off', reduced());
  });
}
mq.addEventListener?.('change', applySettings);

// ---------- state ----------
const state = { finds: [], shelf: 'all', earned: {}, xp: 0, shares: 0, rankSeen: 0, storageOK: true, draft: null, stream: null, screen: 'home', current: null };
const urls = new Map();
function urlFor(find, kind = 'thumb') {
  const key = find.id + ':' + kind;
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(find[kind] || find.photo));
  return urls.get(key);
}
function dropUrls(id) { for (const k of ['thumb', 'photo']) { const u = urls.get(id + ':' + k); if (u) { URL.revokeObjectURL(u); urls.delete(id + ':' + k); } } }
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// ---------- screens ----------
function show(name) {
  document.querySelectorAll('.screen').forEach(s => {
    const on = s.dataset.screen === name;
    s.hidden = !on;
    s.classList.toggle('enter', on);
  });
  state.screen = name;
  const scr = $(name);
  scr.querySelector('.scroll-body')?.scrollTo?.(0, 0);
  window.scrollTo(0, 0);
}

// ---------- toast & sheets ----------
let toastT;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  requestAnimationFrame(() => t.classList.add('on'));
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(() => (t.hidden = true), 300); }, 2600);
}

let sheetClose = null, sheetReturnFocus = null;
function openSheet(html, onMount) {
  const layer = $('sheetLayer'), sheet = $('sheet');
  sheetReturnFocus = document.activeElement;
  sheet.innerHTML = html;
  hydrateIcons(sheet);
  layer.hidden = false;
  requestAnimationFrame(() => layer.classList.add('on'));
  const close = () => {
    layer.classList.remove('on');
    setTimeout(() => { layer.hidden = true; sheet.innerHTML = ''; }, 220);
    document.removeEventListener('keydown', onKey);
    sheetClose = null;
    sheetReturnFocus?.focus?.();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  sheetClose = close;
  sheet.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  onMount?.(sheet, close);
  (sheet.querySelector('[autofocus]') || sheet.querySelector('button'))?.focus();
  return close;
}
$('sheetLayer').addEventListener('click', e => { if (e.target === $('sheetLayer')) sheetClose?.(); });

// ---------- stickers: little building blocks ----------
// Only revealed finds count, so a sticker is never handed out before its find's big reveal.
const stStats = () => stickerStats(state.finds.filter(f => f.revealed), { xp: state.xp, shares: state.shares });
const earnedCount = () => Object.keys(state.earned).filter(k => validKey(k)).length;
const KEYS = new Set([...TIERED.flatMap(t => TIERS.map((_, i) => `${t.id}:${i + 1}`)), ...SPECIALS.map(x => x.id)]);
const validKey = k => KEYS.has(k);
// A round sticker: kind is t1–t5 (Bronze…Rainbow), sp (special), sec (secret found), lock or q (secret, not found).
function badge(iconName, kind, cls = '') {
  return `<span class="sb sb-${kind} ${cls}"><span class="sb-in">${icon(kind === 'lock' ? 'lock' : kind === 'q' ? 'question' : iconName)}</span></span>`;
}
const keyKind = d => (d.special ? (d.secret ? 'sec' : 'sp') : 't' + d.tier);
function rankBadge(rk, cls = '') {
  return `<span class="rk g${rankGroup(rk.index)} ${cls}" aria-hidden="true"><b>${rk.index + 1}</b>${rk.stars ? `<i>★${rk.stars}</i>` : ''}</span>`;
}
const bar = f => `<span class="pbar"><i style="--f:${Math.max(0, Math.min(1, f)).toFixed(3)}"></i></span>`;

// ---------- home / collection ----------
function renderHome() {
  const s = summarise(state.finds), rk = rankFor(state.xp);
  $('totFinds').textContent = fmt(s.count);
  $('totPoints').textContent = fmt(state.xp);
  $('rankRow').innerHTML = `${rankBadge(rk)}<span class="rr-text"><small>Explorer Rank</small><b>${rk.name}</b>${bar(rk.frac)}<em>${fmt(rk.toGo)} points to ${rk.nextName}</em></span>${icon('next', 'rr-chev')}`;
  $('rankRow').setAttribute('aria-label', `Explorer Rank: ${rk.name}. ${rk.toGo} points to ${rk.nextName}. Open the Sticker Book`);
  $('totCats').innerHTML = CAT_ORDER.map(c => `<div class="tc tc-${c}">${icon(CATEGORIES[c].icon)}<b>${s.cats[c]}</b><span>${CATEGORIES[c].shelf}</span></div>`).join('');
  $('totRarity').innerHTML = Object.entries(RARITIES).map(([k, r]) => `<div class="tr tr-${k}"><i style="--c:${r.color}"></i><span>${r.label}</span><b>${s.rar[k]}</b></div>`).join('');

  $('upNext').innerHTML = nextGoals(stStats(), state.earned, 3).map(g =>
    `<button type="button" class="un" data-st="${g.t.id}">${badge(g.icon, 't' + g.tier, 'sm')}<span class="un-text"><b>${esc(g.title)}</b><small>${esc(g.text)}</small>${bar(g.frac)}</span><em>${fmt(g.v)}/${fmt(g.goal)}</em></button>`).join('')
    || `<p class="un-done">Every sticker is at Rainbow. Legend!</p>`;

  const tabs = [['all', 'All', s.count], ...CAT_ORDER.map(c => [c, CATEGORIES[c].shelf, s.cats[c]])];
  $('shelfTabs').innerHTML = tabs.map(([k, label, n]) =>
    `<button type="button" role="tab" class="tab${state.shelf === k ? ' on' : ''}" aria-selected="${state.shelf === k}" data-shelf="${k}"><span>${label}</span><em>${k === 'all' ? icon('star') : icon(CATEGORIES[k].icon)}${n}</em></button>`).join('');

  const list = state.finds.filter(f => state.shelf === 'all' || f.category === state.shelf);
  if (!list.length) {
    const what = state.shelf === 'all' ? 'Your IsaDex is empty.' : `No ${CATEGORIES[state.shelf].shelf.toLowerCase()} yet.`;
    $('grid').innerHTML = `<div class="empty"><div class="empty-art">${icon(state.shelf === 'all' ? 'scan' : CATEGORIES[state.shelf].icon)}</div><p><b>${what}</b><br>Tap <em>Scan a find</em> to add ${state.shelf === 'all' ? 'your first one' : 'one'}.</p></div>`;
  } else {
    $('grid').innerHTML = list.map(f => {
      const r = RARITIES[f.rarity];
      const stat = f.revealed
        ? `<span class="badge r-${f.rarity}" style="--c:${r.color}">${r.label}</span><span class="pts">${fmt(f.points)} pts</span>`
        : `<span class="badge new">New! Tap to reveal</span>`;
      return `<button type="button" class="find-card c-${f.category}" data-id="${esc(f.id)}" aria-label="${esc(f.name)}, ${CATEGORIES[f.category].label}${f.revealed ? `, ${r.label}, ${f.points} points` : ', not revealed yet'}">
        <div class="mini">${stageHTML(f.category, urlFor(f, 'thumb'))}</div>
        <div class="fc-text"><strong>${esc(f.name)}</strong><span class="fc-stats">${stat}</span></div>
      </button>`;
    }).join('');
  }

  const n = earnedCount();
  const recent = Object.entries(state.earned).filter(([k]) => validKey(k)).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 5).map(([k]) => describe(k));
  $('bookEntry').innerHTML = `<span class="be-ic">${icon('stickerbook')}</span><span class="be-text"><b>Sticker Book</b><small>${n} of ${TOTAL_STICKERS} stickers collected</small>${bar(n / TOTAL_STICKERS)}</span>
    <span class="be-recent">${recent.map(d => badge(d.icon, keyKind(d), 'xs')).join('')}</span>${icon('next', 'be-chev')}`;

  const bn = $('storageBanner');
  bn.hidden = state.storageOK;
  if (!state.storageOK) bn.textContent = 'Saving is switched off in this browser, so finds will not be kept after closing. Private Browsing can cause this.';
}

$('shelfTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-shelf]'); if (!b) return;
  state.shelf = b.dataset.shelf; sfx.tap(); renderHome();
  $('shelfTabs').querySelector('.tab.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
});
$('grid').addEventListener('click', e => {
  const c = e.target.closest('.find-card'); if (!c) return;
  const f = state.finds.find(x => x.id === c.dataset.id); if (!f) return;
  sfx.tap();
  if (!f.revealed) startReveal(f); else openDetail(f);
});

// Works out new stickers and rank-ups. With announce, celebrates them (or nudges toward the next goal).
async function checkStickers({ announce = false, find = null, delay = 1500, nudge = true } = {}) {
  const s = stStats();
  const fresh = earnedKeys(s).filter(k => !state.earned[k]);
  const now = new Date().toISOString();
  fresh.forEach(k => (state.earned[k] = now));
  const rk = rankFor(state.xp), rankedUp = rk.level > state.rankSeen;
  state.rankSeen = Math.max(state.rankSeen, rk.level);
  try {
    if (fresh.length) await db.setMeta('earned', state.earned);
    await db.setMeta('rankSeen', state.rankSeen);
  } catch {}
  if (!announce) return;
  await sleep(delay);
  if (fresh.length || rankedUp) showReward(fresh, rankedUp ? rk : null, find);
  else if (nudge) {
    const g = nextGoals(stStats(), state.earned, 1, find?.category)[0];
    if (g) toast(`Next up: ${g.text} for ${g.title}!`);
  }
}

// ---------- reward celebration ----------
const rewardQueue = [];
let rewardOpen = false;
function showReward(keys, rk, find) {
  if (rewardOpen) { rewardQueue.push([keys, rk, find]); return; }
  rewardOpen = true;
  const el = $('reward'), rm = reduced();
  // Tiered stickers that jumped several levels at once show just the highest one.
  const best = new Map();
  for (const k of keys) { const d = describe(k); const prev = best.get(d.id); if (!prev || d.tier > prev.tier) best.set(d.id, d); }
  const list = [...best.values()];
  $('rwRank').hidden = !rk;
  if (rk) $('rwRank').innerHTML = `${rankBadge(rk, 'big')}<p class="rw-kicker">Rank up!</p><p class="rw-rankname">You're now a <b>${rk.name}</b></p>`;
  $('rwTitle').textContent = !list.length ? 'Keep exploring!' : list.length === 1 ? 'New sticker!' : `${list.length} new stickers!`;
  $('rwTitle').hidden = !list.length;
  el.classList.toggle('many', list.length + (rk ? 3 : 0) > 6);   // lots at once: smaller badges so it all fits
  $('rwStickers').innerHTML = list.map((d, i) => `<div class="rw-st" style="--i:${i + (rk ? 3 : 0)}">${badge(d.icon, keyKind(d))}<b>${esc(d.title)}</b><small>${d.special ? (d.secret ? 'Secret sticker' : 'Special') : d.tierName}</small></div>`).join('');
  const g = nextGoals(stStats(), state.earned, 1, find?.category)[0];
  $('rwNext').innerHTML = g ? `${icon('target')}<span>Next: ${esc(g.text)} for <b>${esc(g.title)}</b></span>` : '';
  el.hidden = false; el.classList.remove('out');
  $('app').inert = true;
  requestAnimationFrame(() => el.classList.add('on'));
  if (!settings.muted) {
    let t = 0;
    if (rk) { sfx.rankUp(); t = 650; }
    list.slice(0, 8).forEach((_, i) => setTimeout(() => sfx.sticker(i), t + (rm ? 0 : 250 + i * 160)));
  }
  setTimeout(() => $('rwOk').focus({ preventScroll: true }), 60);
}
function closeReward() {
  if (!rewardOpen) return;
  const el = $('reward');
  sfx.tap();
  el.classList.add('out'); el.classList.remove('on');
  setTimeout(() => {
    el.hidden = true; rewardOpen = false; $('app').inert = false;
    if (state.screen === 'home') renderHome();
    if (state.screen === 'book') renderBook();
    const next = rewardQueue.shift(); if (next) showReward(...next);
  }, reduced() ? 100 : 280);
}
$('rwOk').addEventListener('click', closeReward);
$('reward').addEventListener('keydown', e => { if (e.key === 'Escape') closeReward(); });

// ---------- sticker book ----------
function stickerTile(t) {
  const s = stStats();
  if (t.goal) {
    const tier = tierOf(t, state.earned), max = tier >= TIERS.length, v = valueOf(t, s);
    const next = max ? t.goal[TIERS.length - 1] : t.goal[tier];
    const name = tier ? (t.names?.[tier - 1] || t.title) : t.title;
    return `<button type="button" class="stk${tier ? ' got' : ''}" data-st="${t.id}">${badge(t.icons?.[Math.max(0, tier - 1)] || t.icon, tier ? 't' + tier : 'off')}
      <b>${esc(name)}</b><small>${tier ? TIERS[tier - 1].name : 'Not started'}</small>
      <span class="pips" aria-hidden="true">${TIERS.map((_, i) => `<i class="${i < tier ? 'on t' + (i + 1) : ''}"></i>`).join('')}</span>
      ${max ? '<span class="stk-max">Maxed out!</span>' : `<span class="stk-prog">${bar(Math.min(v, next) / next)}<em>${fmt(Math.min(v, next))}/${fmt(next)}</em></span>`}</button>`;
  }
  const got = state.earned[t.id];
  const kind = got ? (t.secret ? 'sec' : 'sp') : t.secret ? 'q' : 'off';
  return `<button type="button" class="stk${got ? ' got' : ''}${t.secret ? ' secret' : ''}" data-st="${t.id}">${badge(t.icon, kind)}
    <b>${got || !t.secret ? esc(t.title) : 'Secret'}</b><small>${got ? 'Earned ' + fmtShort(got) : t.secret ? esc(t.hint) : esc(t.desc)}</small></button>`;
}
function renderBook() {
  const rk = rankFor(state.xp), n = earnedCount();
  const counts = TIERS.map((_, i) => TIERED.filter(t => tierOf(t, state.earned) === i + 1).length);
  const secretsGot = SPECIALS.filter(x => x.secret && state.earned[x.id]).length, secretsAll = SPECIALS.filter(x => x.secret).length;
  $('bookBody').innerHTML = `
    <button type="button" class="rank-hero" id="openRanks">${rankBadge(rk, 'big')}
      <span class="rh-text"><small>Explorer Rank ${rk.level + 1}</small><b>${rk.name}</b>${bar(rk.frac)}<em>${fmt(rk.toGo)} points to ${rk.nextName}</em><span class="link-btn">See all ranks</span></span></button>
    <div class="book-sum">
      <div class="ring" style="--f:${(n / TOTAL_STICKERS).toFixed(3)}"><b>${n}</b><small>of ${TOTAL_STICKERS}</small></div>
      <div class="bs-text"><b>${n ? `${n} sticker${n === 1 ? '' : 's'} collected` : 'No stickers yet'}</b><small>${n ? `${TOTAL_STICKERS - n} more to find. Keep exploring!` : 'Scan your first find to start your collection.'}</small></div>
      <div class="bs-tiers">${TIERS.map((t, i) => `<span>${badge('star', 't' + (i + 1), 'xs')}<b>${counts[i]}</b><small>${t.name}</small></span>`).join('')}<span>${badge('question', 'sec', 'xs')}<b>${secretsGot}</b><small>Secret</small></span></div>
    </div>
    <h2 class="book-h">Collections</h2><p class="book-p">Fill each shelf to level these up.</p>
    <div class="stk-grid">${TIERED.filter(t => t.group === 'collections').map(stickerTile).join('')}</div>
    <h2 class="book-h">Explorer</h2><p class="book-p">Big goals for a big explorer.</p>
    <div class="stk-grid">${[...TIERED.filter(t => t.group === 'explorer'), ...SPECIALS.filter(x => !x.secret)].map(stickerTile).join('')}</div>
    <h2 class="book-h">Secret stickers</h2><p class="book-p">Can you work out how to find them all?</p>
    <div class="stk-grid">${SPECIALS.filter(x => x.secret).map(stickerTile).join('')}</div>`;
}
function openBook() { unlock(); sfx.tap(); renderBook(); show('book'); }
document.addEventListener('click', e => {
  if (e.target.closest('.js-book') || e.target.closest('#rankRow')) { openBook(); return; }
  if (e.target.closest('#openRanks')) { sfx.tap(); ranksSheet(); return; }
  const st = e.target.closest('[data-st]');
  if (st && !e.target.closest('.sheet')) { sfx.tap(); stickerSheet(st.dataset.st); }
});

function stickerSheet(id) {
  const t = TIERED.find(x => x.id === id), x = SPECIALS.find(m => m.id === id);
  if (t) {
    const v = valueOf(t, stStats()), tier = tierOf(t, state.earned);
    openSheet(`<div class="ss-head">${badge(t.icons?.[Math.max(0, tier - 1)] || t.icon, tier ? 't' + tier : 'off', 'lg')}<h2 id="sheetTitle">${esc(t.title)}</h2><p>${tier ? `${TIERS[tier - 1].name} level` : 'Not started yet'}</p></div>
      <ol class="tier-list">${TIERS.map((T, i) => {
        const key = `${t.id}:${i + 1}`, got = state.earned[key], goal = t.goal[i];
        return `<li class="${got ? 'got' : ''}">${badge(t.icons?.[i] || t.icon, got ? 't' + (i + 1) : 'off', 'sm')}<span><b>${T.name}${t.names ? ` · ${esc(t.names[i])}` : ''}</b><small>${esc(t.say(goal))}</small>
          ${got ? `<em>Earned ${fmtDate(got)}</em>` : `${bar(Math.min(v, goal) / goal)}<em>${fmt(Math.min(v, goal))} / ${fmt(goal)}</em>`}</span></li>`;
      }).join('')}</ol>
      <div class="sheet-actions"><button class="btn primary big wide" type="button" data-close>Got it</button></div>`);
  } else if (x) {
    const got = state.earned[x.id], hide = x.secret && !got;
    openSheet(`<div class="ss-head">${badge(x.icon, got ? (x.secret ? 'sec' : 'sp') : hide ? 'q' : 'off', 'lg')}<h2 id="sheetTitle">${hide ? 'Secret sticker' : esc(x.title)}</h2>
      <p>${hide ? `Clue: ${esc(x.hint)}` : esc(x.desc)}</p>${got ? `<p class="ss-date">Earned ${fmtDate(got)}</p>` : ''}</div>
      <div class="sheet-actions"><button class="btn primary big wide" type="button" data-close>${hide ? 'I\u2019ll find it!' : 'Got it'}</button></div>`);
  }
}

function ranksSheet() {
  const rk = rankFor(state.xp);
  openSheet(`<h2 id="sheetTitle">Explorer Ranks</h2><p>Every find earns Discovery Points. They never go down, so your rank only ever goes up.</p>
    <ol class="rank-list">${RANKS.map((R, i) => {
      const me = rankFor(R.at), reached = rk.index >= i;
      return `<li class="${reached ? 'got' : ''}${rk.index === i ? ' now' : ''}">${rankBadge(me, 'sm')}<span><b>${R.name}</b><small>${i ? fmt(R.at) + ' points' : 'Where everyone starts'}</small></span>${reached ? icon('check', 'rl-ok') : ''}</li>`;
    }).join('')}<li class="${rk.stars ? 'got' : ''}"><span class="rk g4 sm" aria-hidden="true"><b>★</b></span><span><b>Grand Master stars</b><small>A new star for every 10,000 points after that${rk.stars ? ` · you have ${rk.stars}` : ''}</small></span></li></ol>
    <div class="sheet-actions"><button class="btn primary big wide" type="button" data-close>Got it</button></div>`);
}

// ---------- capture ----------
const video = $('video'), preview = $('previewImg');
function capMode(mode) {
  $('capLive').hidden = mode !== 'live';
  $('capFallback').hidden = mode !== 'fallback';
  $('capReview').hidden = mode !== 'review';
  video.hidden = mode !== 'live';
  preview.hidden = mode !== 'review';
  $('viewfinder').classList.toggle('reviewing', mode === 'review');
}
function vfMsg(text) { const m = $('vfMsg'); m.hidden = !text; m.textContent = text || ''; }

function stopCamera() {
  if (state.stream) { state.stream.getTracks().forEach(t => t.stop()); state.stream = null; }
  video.srcObject = null;
}

async function startCamera() {
  vfMsg('Starting camera…');
  capMode('live');
  if (!navigator.mediaDevices?.getUserMedia) { fallback('No live camera here. Choose a photo or use the phone camera instead.'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (state.screen !== 'capture' || state.draft) { stream.getTracks().forEach(t => t.stop()); return; }
    state.stream = stream;
    video.srcObject = stream;
    await video.play().catch(() => {});
    vfMsg('');
  } catch (err) {
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    fallback(denied ? 'Camera permission is off. You can still choose a photo, or use the phone camera.' : 'The camera is not available right now. Choose a photo instead.');
  }
}

function fallback(msg) { stopCamera(); capMode('fallback'); vfMsg(msg); }

function openCapture() {
  if (state.draft?.url) URL.revokeObjectURL(state.draft.url);
  state.draft = null;
  show('capture');
  startCamera();
}

function flash() {
  const f = $('flash');
  f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}

async function gotPhoto(promise) {
  vfMsg('Developing…');
  try {
    const res = await promise;
    flash(); sfx.shutter();
    state.draft = { ...res, url: URL.createObjectURL(res.photo), category: null, name: '' };
    preview.src = state.draft.url;
    vfMsg('');
    capMode('review');
    video.pause?.();
  } catch (err) {
    vfMsg('');
    toast(err.message || 'That photo did not work. Try another.');
  }
}

$('startScan').addEventListener('click', () => { unlock(); sfx.tap(); openCapture(); });
$('shutter').addEventListener('click', () => {
  unlock();
  if (!state.stream || !video.videoWidth) { toast('Camera is still starting…'); return; }
  gotPhoto(image.fromVideo(video));
});
const pick = id => { unlock(); const i = $(id); i.value = ''; i.click(); };
['pickPhoto', 'pickPhoto2'].forEach(id => $(id).addEventListener('click', () => pick('fileInput')));
['nativeCam', 'nativeCam2'].forEach(id => $(id).addEventListener('click', () => pick('camInput')));
['fileInput', 'camInput'].forEach(id => $(id).addEventListener('change', e => {
  const file = e.target.files?.[0]; if (!file) return;
  stopCamera();
  gotPhoto(image.fromFile(file));
}));
$('retake').addEventListener('click', () => {
  sfx.tap();
  if (state.draft?.url) URL.revokeObjectURL(state.draft.url);
  state.draft = null; preview.removeAttribute('src');
  startCamera();
});
$('keep').addEventListener('click', () => { sfx.pick(); stopCamera(); openBuild(); });
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => {
  sfx.tap(); stopCamera();
  if (state.screen === 'capture' && state.draft?.url) { URL.revokeObjectURL(state.draft.url); state.draft = null; }
  renderHome(); show('home');
}));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopCamera();
  else if (state.screen === 'capture' && !state.draft && !$('capLive').hidden) startCamera();
});

// ---------- category + name ----------
const list = $('catList'), catBtn = $('catButton');
list.innerHTML = CAT_ORDER.map(c => `<li role="option" id="opt-${c}" data-cat="${c}" aria-selected="false" tabindex="-1">
  <span class="opt-ic">${icon(CATEGORIES[c].icon)}</span><span class="opt-txt"><b>${CATEGORIES[c].label}</b><small>Goes ${c === 'book' ? 'on' : 'in'} a ${CATEGORIES[c].container}</small></span></li>`).join('');

let animBusy = false;
function openBuild() {
  const d = state.draft;
  $('buildStage').innerHTML = stageHTML(d.category, d.url, { alt: 'Your find' });
  $('stepCat').hidden = false; $('stepName').hidden = true;
  $('buildTitle').textContent = 'Choose a category';
  $('catButtonText').textContent = d.category ? CATEGORIES[d.category].label : 'Choose a category';
  catBtn.classList.toggle('chosen', !!d.category);
  $('nameInput').value = d.name || '';
  show('build');
  setTimeout(() => catBtn.focus({ preventScroll: true }), 50);
}

function setList(open) {
  list.hidden = !open;
  catBtn.setAttribute('aria-expanded', String(open));
  $('catDropdown').classList.toggle('open', open);
  $('build').classList.toggle('picking', open);
  if (open) {
    const sel = list.querySelector(`[data-cat="${state.draft?.category}"]`) || list.firstElementChild;
    sel.focus({ preventScroll: true });
    requestAnimationFrame(() => $('catDropdown').scrollIntoView({ block: 'nearest', behavior: document.documentElement.classList.contains('rm') ? 'auto' : 'smooth' }));
  }
}
catBtn.addEventListener('click', () => { if (animBusy) return; unlock(); sfx.tap(); setList(list.hidden); });
list.addEventListener('click', e => { const o = e.target.closest('[data-cat]'); if (o) chooseCategory(o.dataset.cat); });
list.addEventListener('keydown', e => {
  const opts = [...list.children], i = opts.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); opts[(i + 1) % opts.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); opts[(i + opts.length - 1) % opts.length].focus(); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
  else if (e.key === 'Escape') { setList(false); catBtn.focus(); }
});
document.addEventListener('click', e => { if (!list.hidden && !e.target.closest('#catDropdown')) setList(false); });

async function chooseCategory(cat) {
  if (animBusy) return;
  const d = state.draft; if (!d) return;
  d.category = cat;
  [...list.children].forEach(o => o.setAttribute('aria-selected', String(o.dataset.cat === cat)));
  setList(false);
  $('catButtonText').textContent = CATEGORIES[cat].label;
  catBtn.classList.add('chosen');
  sfx.pick();
  animBusy = true;
  $('buildStage').innerHTML = stageHTML(cat, d.url, { play: !reduced(), alt: 'Your find' });
  const ms = reduced() ? 450 : STAGE_MS[cat];
  if (!reduced()) {
    if (cat === 'card') { setTimeout(sfx.slide, 250); setTimeout(sfx.clink, 1000); setTimeout(sfx.shine, 1150); }
    if (cat === 'model') { setTimeout(sfx.whoosh, 150); setTimeout(sfx.clunk, 820); setTimeout(sfx.shine, 1150); }
    if (cat === 'rock') { setTimeout(sfx.whoosh, 100); setTimeout(sfx.plop, 700); setTimeout(sfx.clink, 1200); }
    if (cat === 'book') { setTimeout(sfx.page, 150); setTimeout(sfx.clunk, 640); setTimeout(sfx.slide, 950); setTimeout(sfx.tick, 1300); setTimeout(sfx.shine, 1400); }
    if (cat === 'wildlife') { setTimeout(sfx.whoosh, 100); setTimeout(sfx.clink, 780); setTimeout(sfx.chirp, 1000); setTimeout(sfx.shine, 1450); }
    if (cat === 'treasure') { setTimeout(sfx.creak, 40); setTimeout(sfx.plop, 620); setTimeout(sfx.clunk, 1080); setTimeout(sfx.coins, 1180); setTimeout(sfx.shine, 1500); }
  }
  await sleep(ms);
  animBusy = false;
  if (state.screen !== 'build') return;
  $('buildStage').querySelector('.stage')?.classList.add('done');
  $('stepCat').hidden = true; $('stepName').hidden = false;
  $('buildTitle').textContent = 'Name it';
  $('catChip').innerHTML = `${icon(CATEGORIES[cat].icon)}${CATEGORIES[cat].label}`;
  $('nameInput').focus({ preventScroll: true });
}

$('changeCat').addEventListener('click', () => {
  sfx.tap();
  state.draft.name = $('nameInput').value;
  $('stepName').hidden = true; $('stepCat').hidden = false;
  $('buildTitle').textContent = 'Choose a category';
  setList(true);
});
$('buildBack').addEventListener('click', () => {
  sfx.tap();
  if (!$('stepName').hidden) { $('changeCat').click(); return; }
  // Back to photo review with the same photo.
  show('capture');
  preview.src = state.draft.url;
  capMode('review');
});
$('nameInput').addEventListener('input', e => { if (state.draft) state.draft.name = e.target.value; $('nameInput').classList.remove('shake'); });

$('stepName').addEventListener('submit', async e => {
  e.preventDefault();
  unlock();
  const name = $('nameInput').value.trim().replace(/\s+/g, ' ');
  if (!name) {
    const i = $('nameInput'); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake');
    i.placeholder = 'Give it a name first'; i.focus(); return;
  }
  $('nameInput').blur();
  await commitFind(name);
});

// Pick results exactly once, save them, then play the reveal. Never re-rolled.
async function commitFind(name) {
  const d = state.draft;
  if (!d.stats) d.stats = rollStats();
  const find = {
    v: 1, id: d.id || (d.id = newId()), name, category: d.category, ...d.stats,
    createdAt: d.createdAt || (d.createdAt = new Date().toISOString()),
    photo: d.photo, thumb: d.thumb, w: d.w, h: d.h, revealed: false,
  };
  $('scanIt').disabled = true;
  try {
    await db.putFind(find);
    state.storageOK = true;
  } catch (err) {
    $('scanIt').disabled = false;
    storageError(err, () => commitFind(name));
    return;
  }
  $('scanIt').disabled = false;
  db.persist();
  urls.set(find.id + ':photo', d.url);
  state.finds.unshift(find);
  state.draft = null;
  startReveal(find);
}

function storageError(err, retry) {
  const kind = err?.kind;
  const body = kind === 'full'
    ? 'This phone is out of room for IsaDex photos. Delete a few old finds, or free up space on the phone, then tap Try again. Your photo is still here.'
    : kind === 'unavailable'
      ? 'This browser is not letting IsaDex save. If Private Browsing is on, switch it off and open IsaDex again. Your photo is still here for now.'
      : 'Something stopped IsaDex from saving. Your photo is still here, so tap Try again.';
  openSheet(`<h2 id="sheetTitle">Could not save your find</h2><p>${body}</p>
    <div class="sheet-actions"><button class="btn ghost big" data-close type="button">Not now</button><button class="btn primary big" id="retrySave" type="button">Try again</button></div>`,
  (sheet, close) => sheet.querySelector('#retrySave').addEventListener('click', () => { close(); retry(); }));
}

// ---------- reveal ----------
const SEGMENTS = ['common', 'rare', 'common', 'ultra', 'common', 'rare'];
function buildWheel() {
  const R = 100, n = SEGMENTS.length, step = 360 / n;
  const pt = (a, r) => [Math.sin(a * Math.PI / 180) * r, -Math.cos(a * Math.PI / 180) * r].map(v => v.toFixed(2)).join(' ');
  const segs = SEGMENTS.map((k, i) => {
    const a0 = i * step - step / 2, a1 = a0 + step;
    const lab = RARITIES[k].short;
    return `<path d="M0 0 L${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} Z" fill="${RARITIES[k].color}" class="seg seg-${k}"/>
      <text transform="rotate(${i * step}) translate(0 -58) rotate(-90)" text-anchor="middle" dominant-baseline="central" class="seg-lab">${lab}</text>
      <circle cx="${pt(a0, 92).split(' ')[0]}" cy="${pt(a0, 92).split(' ')[1]}" r="3" class="peg"/>`;
  }).join('');
  $('wheel').innerHTML = `<circle r="106" class="wheel-rim"/><g id="wheelRot">${segs}</g><circle r="22" class="hub"/><path d="M0 -11 L3 -3 11 0 3 3 0 11 -3 3 -11 0 -3 -3Z" class="hub-star"/>`;
}
buildWheel();

function hashNum(str, mod) { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % mod; }
function wheelTarget(find) {
  const idxs = SEGMENTS.map((k, i) => (k === find.rarity ? i : -1)).filter(i => i >= 0);
  const idx = idxs[hashNum(find.id, idxs.length)];
  const jitter = (hashNum(find.id + 'j', 31) - 15);
  return 360 * 6 - idx * 60 + jitter;
}
function setWheel(deg) { $('wheelRot').setAttribute('transform', `rotate(${deg})`); }

function buildCounter(points) {
  const digits = String(points).padStart(4, '0').split('').map(Number);
  $('counter').innerHTML = digits.map(() => `<div class="digit"><div class="strip">${Array.from({ length: 30 }, (_, i) => `<span>${i % 10}</span>`).join('')}</div></div>`).join('');
  return digits;
}

function buildMeter() {
  $('meter').innerHTML = `<div class="meter-track">${CONDITIONS.map((c, i) => `<i class="ms ms-${i}"></i>`).join('')}<div class="meter-fill"></div><div class="meter-needle"></div></div>
    <div class="meter-labels">${CONDITIONS.map(c => `<span>${c}</span>`).join('')}</div>`;
}
function setMeter(frac) {
  const f = Math.max(0, Math.min(1, frac));
  $('meter').style.setProperty('--fill', f);
  $('meter').querySelectorAll('.ms').forEach((el, i) => el.classList.toggle('lit', f >= (i + 0.5) / CONDITIONS.length));
}

let run = null;
function wait(ms) {
  return new Promise(res => {
    if (run.skipped) return res();
    const done = () => { clearTimeout(t); run.waiters.delete(done); res(); };
    const t = setTimeout(done, ms);
    run.waiters.add(done);
  });
}
function animate(ms, fn, ease = x => 1 - (1 - x) ** 3) {
  return new Promise(res => {
    const t0 = performance.now();
    const myRun = run;
    const step = now => {
      if (myRun.skipped) return res();
      const p = Math.min(1, (now - t0) / ms);
      fn(ease(p), p);
      if (p < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}

function startReveal(find) {
  state.current = find;
  run = { skipped: false, waiters: new Set(), find };
  $('revealStage').innerHTML = stageHTML(find.category, urlFor(find, 'photo'), { alt: find.name });
  $('revealStage').querySelector('.stage').classList.add('done');
  $('revealTitle').textContent = find.name;
  $('results').hidden = true;
  $('results').querySelectorAll('.res-block').forEach(b => b.classList.remove('in', 'set'));
  $('rarityValue').innerHTML = '&nbsp;'; $('condValue').innerHTML = '&nbsp;'; $('pointsValue').textContent = '';
  const st = $('stamp'); st.className = 'stamp'; st.textContent = '';
  $('reveal').classList.remove('tier-modest', 'tier-big', 'tier-epic', 'finished', 'compact');
  $('scanbeam').className = 'scanbeam';
  $('skip').hidden = false; $('doneActions').hidden = true;
  setWheel(0); buildCounter(find.points); buildMeter(); setMeter(0);
  show('reveal');
  sequence(find, run);
}

async function sequence(find, r) {
  const rm = reduced();
  // 1. Pretend scan: light sweep + soft beeps. Visual theatre only.
  $('scanStatus').textContent = 'Scanning…';
  $('scanbeam').classList.add('on');
  sfx.hum(rm ? 0.8 : 2.2);
  const lines = ['Scanning…', 'Analysing…', 'Charging the Dex…'];
  const beeps = rm ? 3 : 7;
  for (let i = 0; i < beeps && !r.skipped; i++) {
    sfx.beep(i);
    if (i % 3 === 0) $('scanStatus').textContent = lines[Math.min(2, i / 3)];
    await wait(rm ? 250 : 330);
  }
  $('scanbeam').classList.remove('on');
  if (r.skipped) return finishReveal(find, r);
  $('scanStatus').textContent = 'Results for ' + find.name;
  $('results').hidden = false;
  $('reveal').classList.add('compact');

  // 2. Rarity wheel.
  const wb = $('resRarity'); wb.classList.add('in'); focusBlock(wb);
  const target = wheelTarget(find);
  if (rm) { setWheel(target); await wait(350); }
  else {
    let lastSeg = 0;
    await animate(3400, (e) => {
      const deg = target * e; setWheel(deg);
      const seg = Math.floor((deg + 30) / 60);
      if (seg !== lastSeg) { lastSeg = seg; sfx.tick(); }
    }, x => 1 - (1 - x) ** 4);
  }
  if (r.skipped) return finishReveal(find, r);
  showRarity(find, true);
  await wait(rm ? 200 : 450);

  // 3. Arcade points counter.
  $('resPoints').classList.add('in'); focusBlock($('resPoints'));
  await rollCounter(find, r, rm);
  if (r.skipped) return finishReveal(find, r);
  await wait(rm ? 150 : 350);

  // 4. Condition meter.
  $('resCond').classList.add('in'); focusBlock($('resCond'));
  const frac = (find.condition + 1) / CONDITIONS.length;
  if (rm) setMeter(frac);
  else {
    let lit = 0;
    await animate(1500, e => {
      setMeter(e * frac);
      const n = $('meter').querySelectorAll('.ms.lit').length;
      if (n > lit) { lit = n; sfx.beep(n); }
    }, x => (x < 1 ? 1 - (1 - x) ** 3 * Math.cos(x * 6) : 1));
  }
  if (r.skipped) return finishReveal(find, r);
  setMeter(frac);
  showCondition(find);
  await wait(rm ? 200 : 500);
  if (r.skipped) return finishReveal(find, r);

  // 5. Payoff.
  payoff(find, rm);
  return finishReveal(find, r, true);
}

function focusBlock(el) {
  setTimeout(() => el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' }), 60);
}

function showRarity(find, sound) {
  const r = RARITIES[find.rarity];
  $('rarityValue').innerHTML = `<span class="badge big r-${find.rarity}" style="--c:${r.color}">${r.label}</span>`;
  $('resRarity').classList.add('set');
  if (sound) sfx.lock();
}
function showCondition(find) {
  $('condValue').innerHTML = `<b class="cond c${find.condition}">${CONDITIONS[find.condition]}</b>`;
  $('resCond').classList.add('set');
}

async function rollCounter(find, r, rm) {
  const digits = String(find.points).padStart(4, '0').split('').map(Number);
  const strips = [...$('counter').querySelectorAll('.strip')];
  $('pointsValue').textContent = `${find.points} Discovery Points`;
  if (rm) { strips.forEach((s, i) => (s.style.transform = `translateY(${-(20 + digits[i]) / 30 * 100}%)`)); $('resPoints').classList.add('set'); return; }
  const tickT = setInterval(() => sfx.count(), 55);
  await new Promise(res => requestAnimationFrame(res));
  const durs = strips.map((_, i) => 900 + (strips.length - 1 - i) * 380);
  strips.forEach((s, i) => {
    s.style.transition = `transform ${durs[i]}ms cubic-bezier(.2,.75,.25,1.04)`;
    s.style.transform = `translateY(${-(20 + digits[i]) / 30 * 100}%)`;
    setTimeout(() => { if (!r.skipped) { s.parentElement.classList.add('locked'); sfx.lock(); } }, durs[i]);
  });
  await wait(Math.max(...durs) + 80);
  clearInterval(tickT);
  $('resPoints').classList.add('set');
}

function payoff(find, rm) {
  const tier = payoffTier(find);
  const st = $('stamp');
  st.textContent = find.rarity === 'ultra' ? 'Ultra Rare!' : find.rarity === 'rare' ? 'Rare find!' : find.condition === 4 ? 'Pristine!' : 'Logged!';
  st.className = `stamp ${tier}`;
  void st.offsetWidth;
  st.classList.add('go');
  $('reveal').classList.add('tier-' + tier);
  sfx.stamp();
  if (tier === 'big') setTimeout(sfx.chime, 180);
  if (tier === 'epic') setTimeout(sfx.fanfare, 160);
  if (!rm) {
    if (tier === 'big') confetti(90, ['#55D879', '#6CB8FF', '#F4F7F2']);
    if (tier === 'epic') { confetti(160, ['#FFCB4D', '#55D879', '#FF8AD1', '#6CB8FF', '#F4F7F2']); setTimeout(() => confetti(110, ['#FFCB4D', '#55D879', '#F4F7F2']), 650); }
  }
}

async function finishReveal(find, r, natural = false) {
  if (r.finished) return; r.finished = true;
  if (!natural) {
    // Skip: jump straight to the saved result.
    $('scanbeam').classList.remove('on');
    $('scanStatus').textContent = 'Results for ' + find.name;
    $('results').hidden = false;
    $('reveal').classList.add('compact');
    $('results').querySelectorAll('.res-block').forEach(b => b.classList.add('in'));
    setWheel(wheelTarget(find)); showRarity(find, false);
    const digits = String(find.points).padStart(4, '0').split('').map(Number);
    $('counter').querySelectorAll('.strip').forEach((s, i) => { s.style.transition = 'none'; s.style.transform = `translateY(${-(20 + digits[i]) / 30 * 100}%)`; s.parentElement.classList.add('locked'); });
    $('pointsValue').textContent = `${find.points} Discovery Points`;
    $('resPoints').classList.add('set');
    setMeter((find.condition + 1) / CONDITIONS.length); showCondition(find);
    payoff(find, true);
  }
  $('reveal').classList.add('finished');
  $('skip').hidden = true; $('doneActions').hidden = false;
  $('viewFind').focus({ preventScroll: true });
  if (!find.revealed) {
    find.revealed = true;
    state.xp += find.points;   // lifetime Discovery Points: added once, when the find is first revealed
    try { await db.updateFind(find.id, { revealed: true }); await db.setMeta('xp', state.xp); } catch {}
  }
  checkStickers({ announce: true, find, delay: natural ? 1500 : 450 });
}

$('skip').addEventListener('click', () => {
  if (!run || run.finished) return;
  run.skipped = true;
  [...run.waiters].forEach(w => w());
  finishReveal(run.find, run);
});
$('shareNew').addEventListener('click', () => shareSheet(state.current));
$('viewFind').addEventListener('click', () => { sfx.tap(); openDetail(state.current); });
$('scanAnother').addEventListener('click', () => { sfx.tap(); openCapture(); });

// ---------- confetti ----------
const cv = $('confetti');
let parts = [], cvRun = false;
function confetti(n, colors) {
  const w = cv.width = innerWidth * devicePixelRatio, h = cv.height = innerHeight * devicePixelRatio;
  for (let i = 0; i < n; i++) {
    parts.push({ x: w / 2 + (Math.random() - 0.5) * w * 0.2, y: h * 0.33, vx: (Math.random() - 0.5) * 22 * devicePixelRatio, vy: (-8 - Math.random() * 16) * devicePixelRatio,
      s: (5 + Math.random() * 7) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % colors.length], life: 0 });
  }
  if (!cvRun) { cvRun = true; requestAnimationFrame(tickConfetti); }
}
function tickConfetti() {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => p.life < 150 && p.y < cv.height + 40);
  for (const p of parts) {
    p.life++; p.vy += 0.45 * devicePixelRatio; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - p.life / 150);
    g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
  }
  if (parts.length) requestAnimationFrame(tickConfetti); else { cvRun = false; g.clearRect(0, 0, cv.width, cv.height); }
}

// ---------- detail ----------
function meterStatic(cond) {
  const f = (cond + 1) / CONDITIONS.length;
  return `<div class="meter static" style="--fill:${f}"><div class="meter-track">${CONDITIONS.map((c, i) => `<i class="ms${f >= (i + 0.5) / CONDITIONS.length ? ' lit' : ''}"></i>`).join('')}<div class="meter-fill"></div></div>
    <div class="meter-labels">${CONDITIONS.map(c => `<span>${c}</span>`).join('')}</div></div>`;
}

function openDetail(find) {
  state.current = find;
  const c = CATEGORIES[find.category], r = RARITIES[find.rarity];
  $('detailBody').innerHTML = `
    <div class="detail-stage">${stageHTML(find.category, urlFor(find, 'photo'), { alt: find.name })}</div>
    <div class="detail-head">
      <h1 class="detail-name" id="detailName">${esc(find.name)}</h1>
      <div class="detail-meta"><span class="cat-chip">${icon(c.icon)}${c.label}</span><span class="date">Found ${fmtDate(find.createdAt)}</span></div>
    </div>
    ${find.revealed ? `
    <div class="stat-cards">
      <div class="stat"><h3>Rarity</h3><span class="badge big r-${find.rarity}" style="--c:${r.color}">${r.label}</span></div>
      <div class="stat"><h3>Discovery Points</h3><b class="pts-big">${fmt(find.points)}</b></div>
      <div class="stat wide"><h3>Condition: <b class="cond c${find.condition}">${CONDITIONS[find.condition]}</b></h3>${meterStatic(find.condition)}</div>
    </div>` : `
    <div class="stat-cards"><div class="stat wide unrevealed"><p>This find has not been revealed yet.</p><button class="btn primary big wide" type="button" id="revealNow">${icon('scan')}Reveal its stats</button></div></div>`}
    ${find.revealed ? `<button class="btn share big wide" type="button" id="shareBtn">${icon('share')}Share my find</button>` : ''}
    <div class="detail-actions">
      <button class="btn ghost big" type="button" id="renameBtn">${icon('pencil')}Rename</button>
      <button class="btn danger big" type="button" id="deleteBtn">${icon('trash')}Delete</button>
    </div>`;
  $('revealNow')?.addEventListener('click', () => startReveal(find));
  $('renameBtn').addEventListener('click', () => renameSheet(find));
  $('shareBtn')?.addEventListener('click', () => shareSheet(find));
  $('deleteBtn').addEventListener('click', () => deleteSheet(find));
  show('detail');
}

function renameSheet(find) {
  openSheet(`<h2 id="sheetTitle">Rename your find</h2>
    <form id="renameForm" autocomplete="off"><label class="field-label" for="renameInput">New name</label>
    <input class="text-input" id="renameInput" maxlength="40" value="${esc(find.name)}" autofocus enterkeyhint="done" autocapitalize="words" spellcheck="false">
    <div class="sheet-actions"><button class="btn ghost big" type="button" data-close>Cancel</button><button class="btn primary big" type="submit">${icon('check')}Save</button></div></form>`,
  (sheet, close) => {
    const inp = sheet.querySelector('#renameInput');
    setTimeout(() => { inp.focus(); inp.select(); }, 60);
    sheet.querySelector('#renameForm').addEventListener('submit', async e => {
      e.preventDefault();
      const name = inp.value.trim().replace(/\s+/g, ' ');
      if (!name) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); return; }
      try {
        await db.updateFind(find.id, { name }); // name only: stats are never touched
        find.name = name;
        close(); sfx.pick(); toast('Renamed!');
        openDetail(find);
      } catch (err) { close(); storageError(err, () => renameSheet(find)); }
    });
  });
}

function deleteSheet(find) {
  openSheet(`<h2 id="sheetTitle">Delete “${esc(find.name)}”?</h2>
    <p>Its photo will leave your IsaDex. You keep its ${fmt(find.points)} Discovery Points, your rank and every sticker you've earned.</p>
    <div class="sheet-actions"><button class="btn ghost big" type="button" data-close>Keep it</button><button class="btn danger big" type="button" id="confirmDelete">${icon('trash')}Delete</button></div>`,
  (sheet, close) => sheet.querySelector('#confirmDelete').addEventListener('click', async () => {
    try {
      await db.deleteFind(find.id);
      state.finds = state.finds.filter(f => f.id !== find.id);
      dropUrls(find.id);
      close(); sfx.delete(); toast('Deleted');
      renderHome(); show('home');
    } catch (err) { close(); storageError(err, () => deleteSheet(find)); }
  }));
}

// ---------- share ----------
// Builds the share card on the phone, previews it, then hands it to the share sheet (Messages etc).
let shareUrl = null;
function shareSheet(find) {
  unlock(); sfx.tap();
  if (shareUrl) { URL.revokeObjectURL(shareUrl); shareUrl = null; }
  openSheet(`<h2 id="sheetTitle">Share your find</h2>
    <div class="share-preview" id="sharePreview"><p>Making your card…</p></div>
    <div class="sheet-actions"><button class="btn ghost big" type="button" data-close>Close</button>
    <button class="btn primary big" type="button" id="sendShare" disabled>${icon('share')}Send</button></div>`,
  async (sheet, close) => {
    const send = sheet.querySelector('#sendShare');
    let file;
    try {
      const number = state.finds.filter(f => f.createdAt <= find.createdAt).length;
      const blob = await makeShareCard(find, { photoUrl: urlFor(find, 'photo'), profileUrl: 'icons/profile.png', number, rank: rankFor(state.xp).name });
      const safe = find.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'find';
      file = new File([blob], `isadex-${safe}.png`, { type: 'image/png' });
      shareUrl = URL.createObjectURL(blob);
      sheet.querySelector('#sharePreview').innerHTML = `<img src="${shareUrl}" alt="Share card for ${esc(find.name)}">`;
      const canFiles = !!navigator.canShare?.({ files: [file] });
      if (!canFiles && !navigator.share) send.innerHTML = `${icon('image')}Save picture`;
      send.disabled = false;
    } catch {
      sheet.querySelector('#sharePreview').innerHTML = '<p>Sorry, the card could not be made. Try again.</p>';
      return;
    }
    send.addEventListener('click', async () => {
      const text = shareText();
      try {
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, title: 'IsaDex' });
        else if (navigator.share) await navigator.share({ text, title: 'IsaDex' });
        else {
          const a = document.createElement('a'); a.href = shareUrl; a.download = file.name;
          document.body.appendChild(a); a.click(); a.remove();
        }
        sfx.chime(); close(); toast('Shared!');
        state.shares++; db.setMeta('shares', state.shares).catch(() => {});
        checkStickers({ announce: true, find, delay: 900, nudge: false });
      } catch (err) {
        if (err?.name !== 'AbortError') toast('Sharing did not work this time. Try again.');
      }
    });
  });
}

// ---------- settings ----------
function settingsSheet() {
  openSheet(`<h2 id="sheetTitle">Settings</h2>
    <div class="set-row"><span>${icon('sound')}Sound</span><button type="button" class="switch" id="swSound" role="switch" aria-checked="${!settings.muted}" aria-label="Sound"><i></i></button></div>
    <div class="set-row"><span>${icon('still')}Reduced motion</span><button type="button" class="switch" id="swMotion" role="switch" aria-checked="${reduced()}" aria-label="Reduced motion"><i></i></button></div>
    <button class="btn ghost wide replay" type="button" id="replayWelcome">${icon('sparkle')}Replay the welcome tour</button>
    <p class="ver">IsaDex v3 · Wardstar Games</p>
    <div class="sheet-actions"><button class="btn primary big wide" type="button" data-close>Done</button></div>`,
  sheet => {
    sheet.querySelector('#swSound').addEventListener('click', e => { settings.muted = !settings.muted; saveSettings(); applySettings(); e.currentTarget.setAttribute('aria-checked', String(!settings.muted)); unlock(); sfx.tap(); });
    sheet.querySelector('#replayWelcome').addEventListener('click', () => { sheetClose?.(); unlock(); setTimeout(wlOpen, 240); });
    sheet.querySelector('#swMotion').addEventListener('click', e => { settings.motion = !reduced(); saveSettings(); applySettings(); e.currentTarget.setAttribute('aria-checked', String(reduced())); });
  });
}
$('openSettings').addEventListener('click', () => { unlock(); sfx.tap(); settingsSheet(); });
document.addEventListener('click', e => {
  if (e.target.closest('.js-mute')) { settings.muted = !settings.muted; saveSettings(); applySettings(); unlock(); sfx.tap(); }
  if (e.target.closest('.js-motion')) { settings.motion = !reduced(); saveSettings(); applySettings(); }
});
document.addEventListener('pointerdown', unlock, { once: true, capture: true });

// ---------- profile picture easter egg ----------
{
  const zoom = $('profileZoom'), big = $('profileBig'), btn = $('profileBtn');
  let open = false;
  const fromSmall = () => {
    const s = btn.getBoundingClientRect(), b = big.getBoundingClientRect();
    const k = s.width / b.width;
    return `translate(${s.left + s.width / 2 - (b.left + b.width / 2)}px, ${s.top + s.height / 2 - (b.top + b.height / 2)}px) scale(${k})`;
  };
  btn.addEventListener('click', () => {
    if (open) return; open = true;
    unlock(); sfx.pick();
    if (!big.src) big.src = 'icons/profile-large.webp';
    zoom.hidden = false;
    if (!reduced()) { big.style.transition = 'none'; big.style.transform = fromSmall(); void big.offsetWidth; big.style.transition = ''; }
    requestAnimationFrame(() => { zoom.classList.add('on'); big.style.transform = 'none'; });
  });
  const close = () => {
    if (!open) return; open = false;
    sfx.tap();
    if (!reduced()) big.style.transform = fromSmall();
    zoom.classList.remove('on');
    setTimeout(() => { zoom.hidden = true; big.style.transform = ''; }, reduced() ? 300 : 420);
  };
  zoom.addEventListener('click', e => { if (e.target !== big) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

// ---------- first-launch welcome tour ----------
// Shown once, straight after the very first launch sequence. Can be replayed from Settings.
const WKEY = 'isadex.welcomed.v2';   // v2: shown again once, to introduce the new kinds of find, stickers and ranks
const welcomeSeen = () => { try { return localStorage.getItem(WKEY) === '1'; } catch { return false; } };
const wl = { el: $('welcome'), vp: $('wlViewport'), track: $('wlTrack'), dots: $('wlDots'), next: $('wlNext'), skip: $('wlSkip'), i: 0, open: false };
const wlSlides = [...wl.track.children];
const WL_NEXT = ['Show me how', 'Next', 'Next', 'Next', 'Next', 'Start collecting!'];
let wlTimers = [];
{ // the name types itself in, one letter at a time
  const t = wl.el.querySelector('.ap-typed');
  t.innerHTML = [...t.textContent].map((c, k) => `<span style="--k:${k}">${c}</span>`).join('');
}
wlSlides.forEach((_, i) => {
  const d = document.createElement('button');
  d.type = 'button'; d.setAttribute('role', 'tab'); d.setAttribute('aria-label', `Step ${i + 1} of ${wlSlides.length}`);
  d.addEventListener('click', () => wlGo(i));
  wl.dots.appendChild(d);
});
function wlSounds(i, delay = 0) {
  wlTimers.forEach(clearTimeout); wlTimers = [];
  if (settings.muted) return;
  const at = (ms, fn) => wlTimers.push(setTimeout(fn, ms + delay));
  if (i === 0) at(250, sfx.shine);
  if (i === 1) at(1610, sfx.shutter);
  if (i === 2) { at(820, sfx.pick); for (let k = 0; k < 11; k++) at(1360 + k * 100, sfx.tick); }
  if (i === 3) { let t = 200, g = 40; for (let k = 0; k < 16; k++) { at(t, sfx.tick); t += g; g *= 1.13; } at(2720, sfx.lock); at(2780, sfx.shine); }
  if (i === 4) { [0, 1, 2, 3, 4].forEach(k => at(450 + k * 850, () => sfx.sticker(k))); at(4000, sfx.chime); }
  if (i === 5) { for (let k = 1; k < 12; k++) at(300 + k * 260, sfx.tick); at(3250, sfx.rankUp); }
}
// Steps 4 and 5 play little loops: a sticker levelling up, and the ranks climbing.
let wlLoop = null;
const WL_TIER = ['Bronze', 'Silver', 'Gold', 'Diamond', 'Rainbow'];
const WL_RANKS = ['Rookie Explorer', 'Pocket Finder', 'Trail Scout', 'Keen Eye', 'Pathfinder', 'Treasure Tracker', 'Field Expert', 'Master Collector', 'Legend Hunter', 'Dex Champion', 'Mythic Explorer', 'Grand Master'];
function wlArt(i) {
  clearInterval(wlLoop); wlLoop = null;
  const rmNow = reduced();
  const tier = k => {
    const b = $('wlTierBadge'); b.className = `sb sb-t${k + 1}`; $('wlTierName').textContent = WL_TIER[k];
    [...$('wlTierPips').children].forEach((p, j) => (p.className = j <= k ? 'on t' + (j + 1) : ''));
    if (!rmNow) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  };
  const rank = k => {
    const b = $('wlRank'); b.className = `rk big g${k >= 11 ? 4 : k >= 9 ? 3 : k >= 6 ? 2 : k >= 3 ? 1 : 0}`; b.firstElementChild.textContent = k + 1;
    $('wlRankName').textContent = WL_RANKS[k]; $('wlRankBar').style.setProperty('--f', (k / 11).toFixed(3));
    if (!rmNow) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  };
  if (i === 4) { if (rmNow) return tier(2); let k = 0; tier(0); wlLoop = setInterval(() => { k = (k + 1) % 5; tier(k); }, 850); }
  if (i === 5) { if (rmNow) return rank(11); let k = 0; rank(0); wlLoop = setInterval(() => { if (++k > 11) { clearInterval(wlLoop); return; } rank(k); }, 260); }
}
function wlGo(i, mode) {
  i = Math.max(0, Math.min(wlSlides.length - 1, i));
  const moved = i !== wl.i;
  wl.i = i;
  wl.track.style.transform = `translateX(${-100 * i}%)`;
  wlSlides.forEach((s, k) => { const on = k === i; if (on !== s.classList.contains('on') || mode === 'open') { s.classList.toggle('on', on); } s.setAttribute('aria-hidden', String(!on)); s.inert = !on; });
  [...wl.dots.children].forEach((d, k) => d.setAttribute('aria-selected', String(k === i)));
  wl.next.textContent = WL_NEXT[i];
  wl.skip.classList.toggle('gone', i === wlSlides.length - 1);
  wl.el.setAttribute('aria-labelledby', `wlTitle${i}`);
  if (mode === 'open') wlSounds(i, 350);
  else if (moved) { sfx.slide(); wlSounds(i); }
  if (moved || mode === 'open') wlArt(i);
}
function wlOpen() {
  if (wl.open) return;
  wl.open = true;
  wl.el.classList.remove('out');
  wl.el.hidden = false;
  $('app').inert = true;
  document.documentElement.classList.add('welcoming');
  wlSlides.forEach(s => s.classList.remove('on'));
  wl.i = 0;
  void wl.el.offsetWidth;            // restart the first slide's animations
  wlGo(0, 'open');
  wl.next.focus({ preventScroll: true });
}
function wlClose() {
  if (!wl.open) return;
  wl.open = false;
  try { localStorage.setItem(WKEY, '1'); } catch {}
  wlTimers.forEach(clearTimeout); wlTimers = [];
  clearInterval(wlLoop);
  if (!settings.muted) sfx.launchWhoosh();
  wl.el.classList.add('out');
  $('app').inert = false;
  document.documentElement.classList.remove('welcoming');
  setTimeout(() => { if (!wl.open) { wl.el.hidden = true; wl.el.classList.remove('out'); wlSlides.forEach(s => s.classList.remove('on')); } }, reduced() ? 150 : 520);
  $('startScan').focus({ preventScroll: true });
}
wl.next.addEventListener('click', () => { unlock(); if (wl.i === wlSlides.length - 1) wlClose(); else wlGo(wl.i + 1); });
wl.skip.addEventListener('click', () => { unlock(); sfx.tap(); wlClose(); });
wl.el.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') wlGo(wl.i + 1);
  else if (e.key === 'ArrowLeft') wlGo(wl.i - 1);
  else if (e.key === 'Escape') wlClose();
});
{ // swipe between steps
  let sx = null, sy = 0, dx = 0, horiz = null;
  wl.vp.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; dx = 0; horiz = null; });
  wl.vp.addEventListener('pointermove', e => {
    if (sx === null) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (horiz === null && Math.hypot(mx, my) > 8) { horiz = Math.abs(mx) > Math.abs(my); if (horiz) { wl.track.classList.add('drag'); wl.vp.setPointerCapture?.(e.pointerId); } }
    if (!horiz) return;
    dx = mx;
    if ((wl.i === 0 && dx > 0) || (wl.i === wlSlides.length - 1 && dx < 0)) dx /= 3;  // rubber-band at the ends
    wl.track.style.transform = `translateX(calc(${-100 * wl.i}% + ${dx}px))`;
  });
  const end = () => {
    if (sx === null) return;
    sx = null;
    if (!horiz) return;
    wl.track.classList.remove('drag');
    const step = Math.abs(dx) > Math.min(60, wl.vp.clientWidth * 0.18) ? (dx < 0 ? 1 : -1) : 0;
    wlGo(wl.i + step);
    wl.track.style.transform = `translateX(${-100 * wl.i}%)`;
  };
  wl.vp.addEventListener('pointerup', end);
  wl.vp.addEventListener('pointercancel', end);
}

// ---------- boot ----------
async function boot() {
  document.querySelector('.wm-slot').innerHTML = $('splash').querySelector('svg').outerHTML;
  hydrateIcons();
  applySettings();
  try {
    state.finds = await db.allFinds();
    state.earned = (await db.getMeta('earned')) || {};
    if (migrateEarned(state.earned)) await db.setMeta('earned', state.earned);
    const xp = await db.getMeta('xp');
    // First run of this version: lifetime points start from the finds already revealed.
    // Never less than the finds he has now (deleted finds keep their points, so it can be more).
    const have = state.finds.filter(f => f.revealed).reduce((a, f) => a + f.points, 0);
    state.xp = Math.max(typeof xp === 'number' ? xp : 0, have);
    if (state.xp !== xp) await db.setMeta('xp', state.xp);
    state.shares = (await db.getMeta('shares')) || 0;
    const seen = await db.getMeta('rankSeen');
    state.rankSeen = typeof seen === 'number' ? seen : rankFor(state.xp).level;
  } catch (err) {
    state.storageOK = false;
  }
  renderHome();
  checkStickers().then(renderHome);
}

// Cold launch: a lone "Tap to start" button. The tap unlocks sound (iPhones only allow audio
// after a tap), then the logo sequence plays (CSS) with its bass hit and swoosh in step.
const splash = $('splash');
function endSplash() {
  if (splash.isConnected) splash.remove();
  document.documentElement.classList.remove('splashing');
}
splash.addEventListener('animationend', e => { if (e.target === splash) endSplash(); });
splash.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
let started = false;
function startLaunch(e) {
  if (started) return;
  started = true;
  e?.preventDefault?.();
  unlock();                       // inside the tap: lets the launch sounds play
  sfx.tap();
  const btn = $('tapStart');
  btn.classList.add('leaving');
  const rm = reduced();
  setTimeout(() => {
    btn.remove();
    splash.classList.remove('wait'); // un-pauses the logo animations from their start
    splash.setAttribute('aria-hidden', 'true');
    if (!welcomeSeen()) setTimeout(wlOpen, rm ? 1100 : 2000);   // first launch: the logo flies into the welcome tour
    if (!settings.muted) {
      if (!rm) sfx.launchDraw();
      setTimeout(sfx.launchHit, rm ? 150 : 1040);
      setTimeout(sfx.launchWhoosh, rm ? 1150 : 2040);
    }
    setTimeout(endSplash, 4200);
  }, rm ? 120 : 260);
}
splash.addEventListener('click', startLaunch);
$('tapStart').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') startLaunch(e); });

boot();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // Pick up new releases: check on launch and whenever the app comes back to the front.
  // If a new version takes over while Tap to start is still showing, reload straight into it.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !started && !reloading) { reloading = true; location.reload(); }
  });
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then(reg => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {}));
}
}
