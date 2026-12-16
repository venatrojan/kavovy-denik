'use strict';

// ==================== 19. GLOBAL LISTENERS & BOOT ====================
document.getElementById('backBtn').addEventListener('click', () => goBack());
document.getElementById('settingsBtn').addEventListener('click', () => pushRoute('settings', {}));
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchRoot(btn.dataset.root));
});
document.getElementById('confirmCancel').addEventListener('click', closeConfirm);

document.addEventListener('keydown', e => {
  const overlay = document.getElementById('confirmOverlay');
  if (overlay.classList.contains('open')) {
    if (e.key === 'Escape') { e.preventDefault(); closeConfirm(); return; }
    // Tab zůstává uvnitř dialogu
    if (e.key === 'Tab') {
      const btns = [document.getElementById('confirmCancel'), document.getElementById('confirmOk')];
      const i = btns.indexOf(document.activeElement);
      e.preventDefault();
      btns[(i + (e.shiftKey ? btns.length - 1 : 1) + btns.length) % btns.length].focus();
    }
    return;
  }
  // Karty, které se otevírají klepnutím, jdou otevřít i Enterem/mezerníkem
  const el = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && el.getAttribute && el.getAttribute('role') === 'button' && el.tagName !== 'BUTTON') {
    e.preventDefault();
    el.click();
  }
});
document.getElementById('confirmOk').addEventListener('click', () => {
  const cb = state.confirmCb;
  closeConfirm();
  if (cb) cb();
});

loadLocal();
render();

// ---- Kontrola nové verze na GitHubu ----
// Když je na serveru novější verze (version.json), appka se sama načte znovu.
// Neruší rozepsaný pokus ani běžící stopky.
async function checkForNewVersion() {
  if (!window.location.protocol.startsWith('http')) return;
  try {
    const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const { version } = await res.json();
    if (!version || version === window.APP_VERSION) return;
    if (state.recipeTimerRunning || state.brewTimerRunning || isBrewDraftDirty()) return;
    // pojistka proti smyčce: na každou verzi max. jeden pokus za relaci
    const key = 'kavovy_denik_reload_' + version;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    flushClicksSync();
    // nová adresa (?v=) obejde mezipaměť prohlížeče i iPhonu
    window.location.replace(window.location.pathname + '?v=' + encodeURIComponent(version));
  } catch (e) {}
}
checkForNewVersion();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkForNewVersion();
});

// ---- Jakobův zákon: přejetí od levého okraje = zpět (jako v iOS appkách) ----
// Jen v appce na ploše; v Safari má tohle gesto prohlížeč sám.
(function setupEdgeSwipeBack() {
  const standalone = window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (!standalone) return;
  const root = document.getElementById('viewRoot');
  let startX = 0, startY = 0, startT = 0, dx = 0, tracking = false, swiping = false;

  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { tracking = false; return; } // druhý prst = konec gesta
    if (navStack.length <= 1) return;
    const t = e.touches[0];
    if (t.clientX > 24) return;
    tracking = true; swiping = false; dx = 0;
    startX = t.clientX; startY = t.clientY; startT = Date.now();
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!tracking) return;
    const t = e.touches[0];
    dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (!swiping) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { tracking = false; return; }
      if (dx > 12) { swiping = true; root.classList.add('swiping'); }
    }
    if (swiping) {
      e.preventDefault();
      // obrazovka jde za prstem (follow through)
      // za polovinou obrazovky přibývá odpor (tlumení místo tvrdé zarážky)
      const half = window.innerWidth / 2;
      const x = dx < half ? dx : half + (dx - half) * 0.35;
      root.style.transform = 'translateX(' + Math.max(0, x) + 'px)';
      root.style.opacity = String(Math.max(0.4, 1 - dx / 600));
    }
  }, { passive: false });

  const end = () => {
    if (!tracking) return;
    tracking = false;
    root.classList.remove('swiping');
    // stačí i rychlý švih, nemusí se táhnout daleko
    const velocity = dx / Math.max(1, Date.now() - startT);
    if (swiping && (dx > 90 || (dx > 30 && velocity > 0.35))) {
      root.style.transform = '';
      root.style.opacity = '';
      goBack();
    } else if (swiping) {
      // nedotažené gesto: obrazovka pruží zpátky
      root.classList.add('swipe-release');
      root.style.transform = '';
      root.style.opacity = '';
      setTimeout(() => root.classList.remove('swipe-release'), 260);
    }
    swiping = false;
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
})();
