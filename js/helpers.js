'use strict';

// ==================== 6. HELPERS ====================
function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function genId(prefix) {
  return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
}

function formatClicks(clicks) {
  const n = Number(clicks);
  if (!Number.isFinite(n) || n <= 0) return '0 kl.';
  const rev = Math.floor(n / 12);
  const rem = n % 12;
  if (rev === 0) return n + ' kl.';
  if (rem === 0) return rev + ' ot.';
  return rev + ' ot. + ' + rem;
}

function calcRatio(dose, water) {
  const d = parseFloat(dose);
  const w = parseFloat(water);
  if (!d || !w || d <= 0) return '1 : 0';
  const r = w / d;
  return '1 : ' + (r >= 10 ? r.toFixed(1) : r.toFixed(2)).replace('.', ',');
}

function calcCaffeine(dose) {
  const d = parseFloat(dose) || 0;
  return d > 0 ? ('~' + Math.round(d * 10) + ' mg kofeinu') : '0 mg kofeinu';
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function formatClockTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// Postelův zákon: čas se dá napsat skoro jakkoliv – 2:30, 2.30, 2,30, 2 30, 2m30s, 150 (sekundy)
function parseTimeInput(str) {
  if (!str) return 0;
  const clean = String(str).trim().toLowerCase().replace(/\s+/g, ' ');
  let m = clean.match(/^(\d+)\s*m(?:in)?\s*(\d+)?\s*s?$/);
  if (m) return parseInt(m[1], 10) * 60 + (parseInt(m[2], 10) || 0);
  m = clean.match(/^(\d+)\s*s(?:ec)?$/);
  if (m) return parseInt(m[1], 10);
  m = clean.match(/^(\d+)\s*[:.,\s]\s*(\d{1,2})$/);
  if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  return parseInt(clean.replace(/\D/g, ''), 10) || 0;
}

// Frekvence použití: nejpoužívanější recepty první
function recipesByUse() {
  return state.recipes
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (Number(b.r.uses) || 0) - (Number(a.r.uses) || 0) || a.i - b.i)
    .map(x => x.r);
}

const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Zpětná vazba při změně čísla: jemné „ťuknutí“. Web Animations API se dá přerušit,
// takže rychlé klikání na +/− necuká (keyframes by začínaly pokaždé od nuly).
function popEl(el) {
  if (!el || !el.animate || prefersReducedMotion()) return;
  if (el._pop) el._pop.cancel();
  el._pop = el.animate(
    [{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
    { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
  );
}

// Segmentové přepínače: pilulka dojede z minulé pozice na novou
const segPrev = {};
function initSegBars() {
  document.querySelectorAll('.seg-bar[data-seg]').forEach(bar => {
    const key = bar.dataset.seg;
    const next = Number(bar.style.getPropertyValue('--i')) || 0;
    const prev = segPrev[key];
    segPrev[key] = next;
    if (prev === undefined || prev === next) return;
    bar.classList.add('no-anim');
    bar.style.setProperty('--i', prev);
    void bar.offsetWidth;
    bar.classList.remove('no-anim');
    bar.style.setProperty('--i', next);
  });
}

function daysSince(dateStr) {
  if (!dateStr) return null;
  const d1 = new Date(dateStr + 'T00:00:00');
  if (isNaN(d1.getTime())) return null;
  const d2 = new Date();
  d2.setHours(0, 0, 0, 0);
  const diff = Math.floor((d2 - d1) / 86400000);
  return diff >= 0 ? diff : 0;
}

function getBestRating(coffee) {
  const brews = coffee.brews || [];
  if (!brews.length) return null;
  return Math.max(...brews.map(b => Number(b.rating) || 0));
}

// Desetinná čárka všude
function fmtNum(n, digits) {
  const x = Number(n);
  if (!Number.isFinite(x)) return '—';
  const d = digits === undefined ? 1 : digits;
  return new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
}
function fmtG(n) {
  return new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 }).format(Number(n) || 0);
}
function fmtShortTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function relDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const b = new Date(d); b.setHours(0, 0, 0, 0);
  const diff = Math.round((a - b) / 86400000);
  if (diff === 0) return 'dnes';
  if (diff === 1) return 'včera';
  return new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric' }).format(d);
}
function metaRow(items, cls) {
  const list = (items || []).filter(x => x !== null && x !== undefined && x !== '');
  if (!list.length) return '';
  return `<div class="meta-row ${cls || 't-body'}">${list.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
}
function tilesHtml(items) {
  return `<div class="tiles">${items.map(([label, value]) => `
    <div class="tile"><span class="tile-label">${esc(label)}</span><span class="tile-value">${esc(value)}</span></div>
  `).join('')}</div>`;
}
function brewTiles(b) {
  return tilesHtml([
    ['Kliky', String(b.clicks)],
    ['Káva', fmtG(b.dose) + ' g'],
    [b.method === 'Espresso' ? 'Výstup' : 'Voda', fmtG(b.water) + ' g'],
    ['Teplota', b.temp + ' °C'],
    ['Čas', b.timeSec ? (b.method === 'Espresso' ? b.timeSec + ' s' : fmtShortTime(b.timeSec)) : '—'],
    ['Známka', fmtNum(b.rating)]
  ]);
}

// Aktuální nastavení mlýnku: ručně, jinak kliky z posledního pokusu
function getCurrentClicks() {
  const v = state.settings.currentClicks;
  if (v !== null && v !== undefined && Number.isFinite(Number(v))) return Number(v);
  let last = null;
  state.coffees.forEach(c => (c.brews || []).forEach(b => {
    if (!last || String(b.createdAt || '') > String(last.createdAt || '')) last = b;
  }));
  return last ? Number(last.clicks) || 20 : 20;
}
let clicksSyncTimer = null;
function setCurrentClicks(n) {
  state.settings.currentClicks = Math.max(1, Math.min(60, Math.round(Number(n) || 1)));
  state.settings.currentClicksAt = Date.now();
  persistLocal();
  // do cloudu až po chvíli, ať se při klikání na +/- neposílá každý krok
  clearTimeout(clicksSyncTimer);
  clicksSyncTimer = setTimeout(flushClicksSync, 600);
}
function flushClicksSync() {
  if (!clicksSyncTimer) return;
  clearTimeout(clicksSyncTimer);
  clicksSyncTimer = null;
  if (state.user) pushToCloud();
}
// Když appku zavřeš nebo přepneš hned po kliknutí, uloží se to i tak
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushClicksSync(); });
window.addEventListener('pagehide', flushClicksSync);

function sortedBrews(coffee) {
  return [...(coffee.brews || [])].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

// Vítězný recept: nejnovější označený, jinak nejlépe hodnocený
function bestBrew(coffee) {
  const brews = sortedBrews(coffee);
  if (!brews.length) return null;
  const fav = brews.find(b => b.favorite);
  if (fav) return fav;
  return brews.reduce((best, b) => (Number(b.rating) || 0) > (Number(best.rating) || 0) ? b : best, brews[0]);
}

function lastBrewTime(coffee) {
  const b = sortedBrews(coffee)[0];
  return b ? String(b.createdAt || '') : '';
}

// Káva, kterou teď piješ: aktivní s nejčerstvějším pokusem
function currentCoffee() {
  const active = state.coffees.filter(c => c.status === 'active');
  if (!active.length) return null;
  return [...active].sort((a, b) => lastBrewTime(b).localeCompare(lastBrewTime(a)) || (Number(b.order) || 0) - (Number(a.order) || 0))[0];
}

function cupsLeft(coffee) {
  const rem = Math.max(0, Number(coffee.weightRemaining) || 0);
  const b = bestBrew(coffee);
  const dose = b ? (Number(b.dose) || 16) : 16;
  return Math.floor(rem / dose);
}

function czPlural(n, one, few, many) {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

// Odpočinek po pražení (degassing)
function restInfo(coffee) {
  const age = daysSince(coffee.roastDate);
  if (age === null) return '';
  const rd = coffee.restDays;
  const need = (rd === undefined || rd === null || rd === '') ? 10 : Number(rd) || 0;
  const left = need - age;
  if (left <= 0) return 'Připravená k otevření';
  return 'Připravená za ' + left + ' ' + czPlural(left, 'den', 'dny', 'dní');
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' });
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show'); // už viditelný toast jen změní text a prodlouží se (bez blikání)
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function copyToClipboard(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Zkopírováno do schránky');
  } catch (e) {
    showToast('Kopírování selhalo');
  }
  document.body.removeChild(ta);
}

function openConfirm(title, text, cb) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmText').textContent = text;
  state.confirmCb = cb;
  state.confirmReturnFocus = document.activeElement;
  document.getElementById('confirmOverlay').classList.add('open');
  // fokus do dialogu; na Zrušit, protože potvrzení bývá nevratné
  document.getElementById('confirmCancel').focus({ preventScroll: true });
}

function closeConfirm() {
  document.getElementById('confirmOverlay').classList.remove('open');
  state.confirmCb = null;
  const back = state.confirmReturnFocus;
  state.confirmReturnFocus = null;
  if (back && document.contains(back)) back.focus({ preventScroll: true });
}
