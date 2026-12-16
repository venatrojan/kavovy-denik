'use strict';

// ==================== 4. STATE & NAVIGATION STACK ====================
const state = {
  coffees: [],
  recipes: [],
  settings: {
    geminiApiKey: '',
    geminiModel: DEFAULT_MODEL,
    currentClicks: null, // kde je teď nastavený mlýnek
    currentClicksAt: 0   // kdy se naposledy změnil (rozhoduje při synchronizaci)
  },
  migrations: {
    early_coffees_v1: false
  },
  coffeeTab: 'active',
  user: null,
  cloudStatus: 'offline', // offline | syncing | synced | error
  cloudLoaded: false,      // true až po prvním načtení z cloudu
  authMode: 'login',       // login | register
  cloudError: '',
  lastSyncAt: null,
  unsubSnapshot: null,
  isApplyingRemote: false,
  recipeTimerSec: 0,
  recipeTimerRunning: false,
  recipeTimerInterval: null,
  recipeTimerStart: 0,
  brewTimerSec: 0,
  brewTimerRunning: false,
  brewTimerInterval: null,
  brewTimerStart: 0,
  brewDraft: null,
  brewDraftInitial: '',
  baristaMessages: [], // jeden společný chat, po otevření appky prázdný
  baristaLoading: false,
  confirmCb: null,
  compare: { a: '', b: '' },
  brewMoreOpen: false,
  justAddedBrewId: '',
  quick: null,
  statsPeriod: 'year'
};

const ROOT_VIEWS = ['coffees', 'recipes', 'stats', 'barista'];
let navStack = [{ view: 'coffees', params: {}, scrollY: 0, subTab: 'active' }];

function currentRoute() {
  return navStack[navStack.length - 1];
}

// ---- Wake Lock (displej nezhasne během stopek) ----
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) { wakeLock = null; }
}
function releaseWakeLock() {
  try { if (wakeLock) wakeLock.release(); } catch (e) {}
  wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (state.recipeTimerRunning || state.brewTimerRunning)) requestWakeLock();
});

// ---- Zvuk + vibrace při nálevech ----
let audioCtx = null;
function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) {}
}
function beep(long) {
  try {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = long ? 880 : 660;
    const dur = long ? 0.35 : 0.08;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur + 0.02);
  } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate(long ? [180, 80, 180] : 40); } catch (e) {}
}

function stopAllTimers() {
  if (state.recipeTimerInterval) {
    clearInterval(state.recipeTimerInterval);
    state.recipeTimerInterval = null;
  }
  state.recipeTimerRunning = false;
  if (state.brewTimerInterval) {
    clearInterval(state.brewTimerInterval);
    state.brewTimerInterval = null;
  }
  state.brewTimerRunning = false;
  releaseWakeLock();
}

function saveTopScroll() {
  const top = currentRoute();
  if (top) {
    top.scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    if (top.view === 'coffees') top.subTab = state.coffeeTab;
  }
}

// Směr přechodu pro animaci obrazovky: push (dopředu), pop (zpět), fade (záložky)
let navDirection = 'fade';

function pushRoute(view, params) {
  navDirection = 'push';
  stopAllTimers();
  saveTopScroll();
  navStack.push({ view, params: params || {}, scrollY: 0 });
  try { window.history.pushState({ idx: navStack.length - 1 }, ''); } catch (e) {}
  render();
  window.scrollTo(0, 0);
}

// Nahradí aktuální obrazovku (bez nového záznamu v historii)
function replaceRoute(view, params) {
  navDirection = 'push';
  stopAllTimers();
  navStack[navStack.length - 1] = { view, params: params || {}, scrollY: 0 };
  try { window.history.replaceState({ idx: navStack.length - 1 }, ''); } catch (e) {}
  render();
  window.scrollTo(0, 0);
}

function switchRoot(view) {
  navDirection = 'fade';
  stopAllTimers();
  navStack = [{ view, params: {}, scrollY: 0, subTab: view === 'coffees' ? state.coffeeTab : null }];
  try { window.history.replaceState({ idx: 0 }, ''); } catch (e) {}
  render();
  window.scrollTo(0, 0);
}

// Skutečný krok zpět o jednu obrazovku
function popRoute() {
  navDirection = 'pop';
  stopAllTimers();
  if (navStack.length <= 1) return;
  navStack.pop();
  const target = currentRoute();
  if (target.view === 'coffees' && target.subTab) state.coffeeTab = target.subTab;
  if (target.view !== 'brewForm') state.brewDraft = null;
  state.formInitial = null;
  render();
  requestAnimationFrame(() => window.scrollTo(0, target.scrollY || 0));
}

function isBrewDraftDirty() {
  const view = currentRoute().view;
  // formuláře kávy a receptu: porovnat aktuální hodnoty polí se stavem při otevření
  if (view === 'coffeeForm' || view === 'recipeForm') {
    return state.formInitial != null && formSnapshot() !== state.formInitial;
  }
  if (view !== 'brewForm' || !state.brewDraft) return false;
  return draftSnapshot(state.brewDraft) !== state.brewDraftInitial;
}

function formSnapshot() {
  const f = document.querySelector('#coffeeFormEl, #recipeFormEl');
  if (!f) return null;
  return JSON.stringify([...f.querySelectorAll('input, select, textarea')].map(el => el.type === 'checkbox' ? el.checked : el.value));
}

function confirmDiscard() {
  const isBrew = currentRoute().view === 'brewForm';
  openConfirm(isBrew ? 'Zahodit rozepsaný pokus?' : 'Zahodit neuložené změny?', 'Změny ve formuláři se neuloží.', () => {
    state.brewDraft = null;
    state.formInitial = null;
    goBack(true);
  });
}

function draftSnapshot(d) {
  const { _routeKey, ...rest } = d;
  return JSON.stringify(rest);
}

// Zpět přes historii prohlížeče -> funguje stejně tlačítko v appce, gesto i systémové Zpět
let expectingPop = false;
function goBack(force) {
  if (navStack.length <= 1) return;
  if (!force && isBrewDraftDirty()) {
    confirmDiscard();
    return;
  }
  expectingPop = true;
  let done = false;
  const fallback = setTimeout(() => {
    if (!done && expectingPop) { expectingPop = false; popRoute(); }
  }, 300);
  window._popDone = () => { done = true; clearTimeout(fallback); };
  try { window.history.back(); } catch (e) {}
}

window.addEventListener('popstate', () => {
  if (window._popDone) { window._popDone(); window._popDone = null; }
  const fromApp = expectingPop;
  expectingPop = false;
  if (navStack.length <= 1) return;
  if (!fromApp && isBrewDraftDirty()) {
    // systémové Zpět na rozepsaném formuláři: vrátit záznam a zeptat se
    try { window.history.pushState({ idx: navStack.length - 1 }, ''); } catch (e) {}
    confirmDiscard();
    return;
  }
  popRoute();
});
