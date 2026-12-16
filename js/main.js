'use strict';

// ==================== 19. GLOBAL LISTENERS & BOOT ====================
document.getElementById('backBtn').addEventListener('click', () => goBack());
document.getElementById('settingsBtn').addEventListener('click', () => pushRoute('settings', {}));
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchRoot(btn.dataset.root));
});
document.getElementById('confirmCancel').addEventListener('click', closeConfirm);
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
