'use strict';

// ==================== 18. VIEW: SETTINGS ====================
function renderSettingsView() {
  const statusText = state.cloudStatus === 'synced' ? 'Připojeno'
    : state.cloudStatus === 'syncing' ? 'Synchronizuji'
    : state.cloudStatus === 'error' ? 'Chyba' : 'Lokálně';

  return `
    <div class="stack-20">
      <!-- Cloud Sync Card (1 badge max on page) -->
      <section class="card stack-12">
        <div class="row-between">
          <span class="t-body t-bold">Cloud synchronizace</span>
          <span class="badge">${statusText}</span>
        </div>
        <div class="t-hero-ui">${state.user ? 'Cloud aktivní' : 'Jen lokálně'}</div>

        ${state.user ? `
          <p class="t-body t-bold">${esc(state.user.email || state.user.uid)}</p>
          ${state.lastSyncAt ? `<p class="t-mono">Poslední sync: ${formatClockTime(state.lastSyncAt)}</p>` : ''}
          ${state.cloudError ? `<div class="card-dark t-body" style="border-color:var(--danger);">${esc(state.cloudError)}</div>` : ''}
          <div class="grid-2">
            <button id="setSyncNowBtn" type="button" class="btn btn-primary">Synchronizovat</button>
            <button id="setLogoutBtn" type="button" class="btn btn-sec-on-light">Odhlásit se</button>
          </div>
        ` : `
          <form id="setLoginForm" class="stack-12">
            <div class="field">
              <label class="field-label-dark" for="setEmail">E-mail</label>
              <input id="setEmail" type="email" required class="input-on-light" autocomplete="email" autocapitalize="off" spellcheck="false">
            </div>
            <div class="field">
              <label class="field-label-dark" for="setPass">Heslo</label>
              <input id="setPass" type="password" required minlength="6" class="input-on-light" autocomplete="${state.authMode === 'register' ? 'new-password' : 'current-password'}">
            </div>
            ${state.authMode === 'register' ? `
              <div class="field">
                <label class="field-label-dark" for="setPass2">Heslo znovu</label>
                <input id="setPass2" type="password" required minlength="6" class="input-on-light" autocomplete="new-password">
              </div>
              <p class="t-body">Heslo aspoň 6 znaků. Deník z tohohle zařízení se nahraje do nového účtu.</p>
            ` : ''}
            <p id="setLoginErr" class="t-body t-bold hidden" style="color:var(--dark);"></p>
            <button id="setLoginBtn" type="submit" class="btn btn-primary btn-full">${state.authMode === 'register' ? 'Založit účet' : 'Přihlásit se do cloudu'}</button>
            <div class="grid-2">
              <button id="setAuthToggle" type="button" class="btn btn-link-on-light">${state.authMode === 'register' ? 'Už mám účet' : 'Nový účet'}</button>
              ${state.authMode === 'login' ? '<button id="setResetPass" type="button" class="btn btn-link-on-light">Zapomenuté heslo</button>' : '<span></span>'}
            </div>
          </form>
        `}
      </section>

      <!-- Gemini API Settings -->
      <section class="card-dark stack-12">
        <h2 class="t-title t-crisp">Gemini AI Barista</h2>
        <div class="field">
          <label class="field-label" for="setApiKey">API klíč</label>
          <input id="setApiKey" type="password" class="input t-mono" value="${esc(state.settings.geminiApiKey)}" placeholder="AQ… nebo AIza…" autocomplete="off" autocapitalize="off" spellcheck="false">
        </div>
        <div class="field">
          <label class="field-label" for="setModel">Model</label>
          <select id="setModel" class="select">
            ${GEMINI_MODELS.map(m => `<option value="${m.id}" ${state.settings.geminiModel === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
            ${GEMINI_MODELS.some(m => m.id === state.settings.geminiModel) ? '' : `<option value="${esc(state.settings.geminiModel)}" selected>${esc(state.settings.geminiModel)} (vlastní)</option>`}
          </select>
          <p class="t-body">Všechny tři jsou v bezplatné úrovni Gemini API.</p>
        </div>
        <button id="setSaveAiBtn" type="button" class="btn btn-sec-on-dark btn-full">Uložit nastavení AI</button>
      </section>

      <!-- Backup & Defaults -->
      <section class="card-dark stack-12">
        <h2 class="t-title t-crisp">Záloha a data</h2>
        <div class="grid-2">
          <button id="setExportBtn" type="button" class="btn btn-sec-on-dark">Export JSON</button>
          <label class="btn btn-sec-on-dark" style="cursor:pointer;">
            Import JSON
            <input id="setImportInput" type="file" accept=".json" class="hidden">
          </label>
        </div>
        <button id="setMergeDefaultsBtn" type="button" class="btn btn-sec-on-dark btn-full">Doplnit základní recepty</button>
      </section>
    </div>
  `;
}

function bindSettingsView() {
  document.getElementById('setLoginForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!fbAuth) return;
    const email = document.getElementById('setEmail').value.trim();
    const pass = document.getElementById('setPass').value;
    const errEl = document.getElementById('setLoginErr');
    const btn = document.getElementById('setLoginBtn');
    const showErr = msg => { errEl.textContent = msg; errEl.classList.remove('hidden'); };
    errEl.classList.add('hidden');

    if (state.authMode === 'register') {
      const pass2 = document.getElementById('setPass2').value;
      if (pass !== pass2) { showErr('Hesla se neshodují.'); return; }
    }

    btn.disabled = true;
    try {
      if (state.authMode === 'register') {
        await fbAuth.createUserWithEmailAndPassword(email, pass);
        state.authMode = 'login';
        showToast('Účet založen, deník se synchronizuje');
      } else {
        await fbAuth.signInWithEmailAndPassword(email, pass);
        showToast('Přihlášeno do cloudu');
      }
    } catch (err) {
      showErr(formatFbError(err));
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('setAuthToggle')?.addEventListener('click', () => {
    state.authMode = state.authMode === 'register' ? 'login' : 'register';
    render();
  });

  document.getElementById('setResetPass')?.addEventListener('click', async () => {
    const email = document.getElementById('setEmail').value.trim();
    const errEl = document.getElementById('setLoginErr');
    if (!email) {
      errEl.textContent = 'Napiš nahoru svůj e-mail a klikni znovu.';
      errEl.classList.remove('hidden');
      return;
    }
    try {
      await fbAuth.sendPasswordResetEmail(email);
      showToast('Odkaz na nové heslo je v e-mailu');
    } catch (err) {
      errEl.textContent = formatFbError(err);
      errEl.classList.remove('hidden');
    }
  });

  document.getElementById('setSyncNowBtn')?.addEventListener('click', async () => {
    const ok = await pushToCloud();
    showToast(ok ? 'Synchronizováno' : 'Chyba synchronizace');
  });

  document.getElementById('setLogoutBtn')?.addEventListener('click', async () => {
    if (!fbAuth) return;
    await fbAuth.signOut();
    showToast('Odhlášeno z cloudu');
  });

  document.getElementById('setSaveAiBtn')?.addEventListener('click', () => {
    state.settings.geminiApiKey = document.getElementById('setApiKey').value.trim();
    state.settings.geminiModel = document.getElementById('setModel').value.trim() || DEFAULT_MODEL;
    saveData();
    showToast('Nastavení AI uloženo');
  });

  document.getElementById('setExportBtn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ coffees: state.coffees, recipes: state.recipes, settings: { geminiModel: state.settings.geminiModel } }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kavovy-denik-zaloha.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Záloha stažena');
  });

  document.getElementById('setImportInput')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed.coffees)) state.coffees = parsed.coffees;
      if (Array.isArray(parsed.recipes)) state.recipes = parsed.recipes;
      saveData();
      showToast('Záloha obnovena');
      render();
    } catch (err) {
      showToast('Neplatný JSON soubor');
    }
  });

  document.getElementById('setMergeDefaultsBtn')?.addEventListener('click', () => {
    runNondestructiveMigration(true);
    saveData();
    showToast('Základní recepty doplněny');
    render();
  });
}
