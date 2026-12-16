'use strict';

// ==================== 5. STORAGE, MIGRATION & CLOUD SYNC ====================
function clone(o) { return JSON.parse(JSON.stringify(o)); }

function normalizeMethod(m) {
  if (!m) return 'V60';
  const s = String(m).toLowerCase();
  if (s.includes('termosk')) return 'Termoska';
  if (s.includes('espress')) return 'Espresso';
  if (s.includes('cold')) return 'Cold Brew';
  return 'V60';
}

function runNondestructiveMigration(forceMerge) {
  if (!state.migrations || typeof state.migrations !== 'object') state.migrations = {};
  let changed = false;

  if (!state.migrations.early_coffees_v1 || forceMerge) {
    DEFAULT_COFFEES.forEach(dc => {
      const exists = state.coffees.some(c =>
        c.id === dc.id || (c.name && dc.name && c.name.toLowerCase() === dc.name.toLowerCase())
      );
      if (!exists) {
        state.coffees.push(clone(dc));
        changed = true;
      }
    });
    DEFAULT_RECIPES.forEach(dr => {
      const exists = state.recipes.some(r =>
        r.id === dr.id || (r.name && dr.name && r.name.toLowerCase() === dr.name.toLowerCase())
      );
      if (!exists) {
        state.recipes.push(clone(dr));
        changed = true;
      }
    });
    state.migrations.early_coffees_v1 = true;
    changed = true;
  }

  // Jednorázově přepnout baristu na Gemini 3.5 Flash
  if (!state.migrations.model_35_flash) {
    state.settings.geminiModel = DEFAULT_MODEL;
    state.migrations.model_35_flash = true;
    changed = true;
  }

  state.coffees.forEach(c => {
    if (!Array.isArray(c.brews)) c.brews = [];
    c.brews.forEach(b => {
      b.method = normalizeMethod(b.method);
      if (b.favorite === undefined) b.favorite = !!(b.pinned || b.isBest);
      if (b.note === undefined) b.note = b.comment || '';
      if (!Array.isArray(b.tags)) b.tags = [];
    });
  });

  return changed;
}

function rescueLegacyStorage() {
  const keys = ['kavovy_denik_v6', 'kavovy_denik_v5', 'kavovy_denik_v4', 'kavovy_denik_v3', 'kavovy_denik_data_v3', 'kavovy_denik_state'];
  let coffees = null, recipes = null, apiKey = '', model = '';
  for (const k of keys) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const obj = JSON.parse(raw);
      if (!coffees && Array.isArray(obj.coffees) && obj.coffees.length) coffees = obj.coffees;
      if (!recipes && Array.isArray(obj.recipes) && obj.recipes.length) recipes = obj.recipes;
      const ak = obj.settings?.geminiApiKey || obj.settings?.apiKey || obj.geminiApiKey || obj.apiKey || '';
      const md = obj.settings?.geminiModel || obj.settings?.model || obj.geminiModel || obj.model || '';
      if (!apiKey && ak) apiKey = String(ak).trim();
      if (!model && md) model = String(md).trim();
    } catch (e) {}
  }
  return { coffees, recipes, apiKey, model };
}

function loadLocal() {
  let parsed = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) parsed = JSON.parse(raw);
  } catch (e) {}

  if (parsed && typeof parsed === 'object') {
    state.coffees = Array.isArray(parsed.coffees) ? parsed.coffees : [];
    state.recipes = Array.isArray(parsed.recipes) && parsed.recipes.length ? parsed.recipes : clone(DEFAULT_RECIPES);
    state.settings = {
      geminiApiKey: String(parsed.settings?.geminiApiKey || parsed.settings?.apiKey || '').trim(),
      geminiModel: String(parsed.settings?.geminiModel || parsed.settings?.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
      currentClicks: Number.isFinite(Number(parsed.settings?.currentClicks)) && parsed.settings?.currentClicks !== null ? Number(parsed.settings.currentClicks) : null,
      currentClicksAt: Number(parsed.settings?.currentClicksAt) || 0
    };
    state.migrations = parsed.migrations && typeof parsed.migrations === 'object' ? parsed.migrations : {};
  } else {
    const rescued = rescueLegacyStorage();
    state.coffees = rescued.coffees ? rescued.coffees : clone(DEFAULT_COFFEES);
    state.recipes = rescued.recipes ? rescued.recipes : clone(DEFAULT_RECIPES);
    state.settings = {
      geminiApiKey: rescued.apiKey || '',
      geminiModel: rescued.model || DEFAULT_MODEL,
      currentClicks: null,
      currentClicksAt: 0
    };
    state.migrations = {};
  }

  runNondestructiveMigration(false);
  persistLocal();
}

function persistLocal() {
  try {
    const clean = cleanForFirestore(JSON.parse(JSON.stringify({
      coffees: state.coffees,
      recipes: state.recipes,
      settings: state.settings,
      migrations: state.migrations,
      updatedAt: Date.now()
    })));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch (e) {}
}

function buildCleanCloudPayload() {
  const raw = {
    coffees: state.coffees || [],
    recipes: state.recipes || [],
    settings: {
      geminiApiKey: state.settings.geminiApiKey || '',
      geminiModel: state.settings.geminiModel || DEFAULT_MODEL,
      apiKey: state.settings.geminiApiKey || '',
      model: state.settings.geminiModel || DEFAULT_MODEL,
      currentClicks: state.settings.currentClicks ?? null,
      currentClicksAt: state.settings.currentClicksAt || 0
    },
    migrations: state.migrations || { early_coffees_v1: true },
    deviceId: DEVICE_ID,
    updatedAt: Date.now()
  };
  // Double sanitize: JSON roundtrip strips undefined, recursive cleanForFirestore strips NaN/Infinity
  return cleanForFirestore(JSON.parse(JSON.stringify(raw)));
}

async function pushToCloud() {
  if (!state.user || !fbDb) return false;
  // Na novém zařízení nesmí prázdný lokální stav přepsat data v cloudu
  if (!state.cloudLoaded) return false;
  state.cloudStatus = 'syncing';
  state.cloudError = '';
  if (currentRoute().view === 'settings') render();
  try {
    const cleanPayload = buildCleanCloudPayload();
    await fbDb.collection('users').doc(state.user.uid).set(cleanPayload, { merge: true });
    state.lastSyncAt = cleanPayload.updatedAt;
    state.cloudStatus = 'synced';
    state.cloudError = '';
    if (currentRoute().view === 'settings') render();
    return true;
  } catch (err) {
    state.cloudStatus = 'error';
    state.cloudError = formatFbError(err);
    if (currentRoute().view === 'settings') render();
    return false;
  }
}

function saveData() {
  persistLocal();
  if (state.user && !state.isApplyingRemote) {
    pushToCloud();
  }
}

function formatFbError(err) {
  const code = err && err.code ? err.code : '';
  const msg = err && err.message ? err.message : String(err || 'Neznámá chyba');
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Neplatný e-mail nebo heslo.';
  }
  if (code.includes('permission-denied')) {
    return 'Přístup zamítnut. Zkontroluj pravidla Firestore.';
  }
  if (code.includes('email-already-in-use')) return 'Na tenhle e-mail už účet existuje, přihlas se.';
  if (code.includes('weak-password')) return 'Heslo je moc slabé, dej aspoň 6 znaků.';
  if (code.includes('invalid-email')) return 'Tohle není platný e-mail.';
  if (code.includes('too-many-requests')) return 'Moc pokusů, zkus to za chvíli.';
  if (code.includes('operation-not-allowed') || code.includes('admin-restricted')) return 'Registrace je ve Firebase vypnutá (Authentication > Settings > User actions).';
  if (code.includes('network-request-failed')) return 'Chybí připojení k internetu.';
  return code ? (code + ': ' + msg) : msg;
}

if (fbAuth && fbDb) {
  fbAuth.onAuthStateChanged(async (user) => {
    state.user = user || null;
    state.cloudLoaded = false;
    if (typeof state.unsubSnapshot === 'function') {
      state.unsubSnapshot();
      state.unsubSnapshot = null;
    }
    if (!user) {
      state.cloudStatus = 'offline';
      state.cloudError = '';
      state.lastSyncAt = null;
      if (currentRoute().view === 'settings') render();
      return;
    }

    state.cloudStatus = 'syncing';
    state.cloudError = '';
    if (currentRoute().view === 'settings') render();

    const docRef = fbDb.collection('users').doc(user.uid);
    state.unsubSnapshot = docRef.onSnapshot(async (snap) => {
      // Ze serveru (ne jen z offline cache) víme jistě, jestli dokument existuje
      if (!snap.exists) {
        if (snap.metadata.fromCache) return;
        state.cloudLoaded = true;
        await pushToCloud();
        return;
      }
      const data = snap.data();
      if (!data || !Array.isArray(data.coffees)) {
        state.cloudLoaded = true;
        await pushToCloud();
        return;
      }
      state.cloudLoaded = true;
      if (data.deviceId && data.deviceId === DEVICE_ID) {
        state.lastSyncAt = data.updatedAt || Date.now();
        state.cloudStatus = 'synced';
        state.cloudError = '';
        if (currentRoute().view === 'settings') render();
        return;
      }

      state.isApplyingRemote = true;
      let migrated = false;
      try {
        state.coffees = data.coffees;
        if (Array.isArray(data.recipes)) state.recipes = data.recipes;
        if (data.settings && typeof data.settings === 'object') {
          const ak = data.settings.geminiApiKey || data.settings.apiKey || '';
          const md = data.settings.geminiModel || data.settings.model || DEFAULT_MODEL;
          if (ak) state.settings.geminiApiKey = String(ak).trim();
          state.settings.geminiModel = String(md).trim() || DEFAULT_MODEL;
          // Kliky převzít jen když jsou v cloudu novější než tady
          const remoteAt = Number(data.settings.currentClicksAt) || 0;
          if (data.settings.currentClicks !== undefined && data.settings.currentClicks !== null && remoteAt > (state.settings.currentClicksAt || 0)) {
            state.settings.currentClicks = Number(data.settings.currentClicks);
            state.settings.currentClicksAt = remoteAt;
          }
        }
        state.migrations = data.migrations && typeof data.migrations === 'object' ? data.migrations : {};
        migrated = runNondestructiveMigration(false);
        persistLocal();
        state.lastSyncAt = data.updatedAt || Date.now();
        state.cloudStatus = 'synced';
        state.cloudError = '';
        // Nepřekreslovat rozepsaný formulář (ztratil by se kurzor)
        if (!['brewForm', 'coffeeForm', 'recipeForm'].includes(currentRoute().view)) render();
      } finally {
        state.isApplyingRemote = false;
      }
      if (migrated) await pushToCloud();
    }, (err) => {
      state.cloudStatus = 'error';
      state.cloudError = formatFbError(err);
      if (currentRoute().view === 'settings') render();
    });
  });
}
