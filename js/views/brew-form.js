'use strict';

// ==================== 10. VIEW: BREW FORM (DIRECT RECIPE LOADER) ====================
function initBrewDraft(params) {
  const coffeeId = params.coffeeId || (state.coffees.find(c => c.status === 'active') || state.coffees[0])?.id || '';
  const coffee = state.coffees.find(c => c.id === coffeeId);

  if (params.brewId && coffee) {
    const existing = (coffee.brews || []).find(b => b.id === params.brewId);
    if (existing) {
      return {
        brewId: existing.id,
        coffeeId: coffee.id,
        origCoffeeId: coffee.id,
        origDose: Number(existing.dose) || 0,
        selectedRecipeId: '',
        method: normalizeMethod(existing.method),
        dose: existing.dose ?? 16,
        water: existing.water ?? 250,
        clicks: existing.clicks ?? 20,
        temp: existing.temp ?? 96,
        timeSec: existing.timeSec ?? 150,
        rdt: existing.rdt !== false,
        milk: !!existing.milk,
        rating: existing.rating ?? 8.5,
        balance: existing.balance ?? 0,
        tags: [...(existing.tags || [])],
        favorite: !!existing.favorite,
        note: existing.note || '',
        waterType: existing.waterType || ''
      };
    }
  }

  if (params.duplicateFrom) {
    const d = params.duplicateFrom;
    return {
      brewId: '',
      coffeeId,
      selectedRecipeId: '',
      method: normalizeMethod(d.method),
      dose: d.dose ?? 16,
      water: d.water ?? 250,
      clicks: d.clicks ?? 20,
      temp: d.temp ?? 96,
      timeSec: 0,
      rdt: d.rdt !== false,
      milk: !!d.milk,
      rating: 8.5,
      balance: 0,
      tags: [],
      favorite: false,
      note: '',
      waterType: d.waterType || lastWaterType()
    };
  }

  if (params.fromRecipe) {
    const r = params.fromRecipe;
    const stepsText = (r.steps || []).map(s => s.text).join('; ');
    return {
      brewId: '',
      coffeeId,
      selectedRecipeId: r.id || '',
      method: normalizeMethod(r.method),
      dose: r.dose ?? 16,
      water: r.water ?? 250,
      clicks: r.clicks ?? 20,
      temp: r.temp ?? 96,
      timeSec: params.measuredSec || 0,
      rdt: true,
      milk: false,
      rating: 8.5,
      balance: 0,
      tags: [],
      favorite: false,
      note: 'Recept: ' + r.name + (stepsText ? ' (' + stepsText + ')' : ''),
      waterType: lastWaterType()
    };
  }

  return {
    brewId: '',
    coffeeId,
    selectedRecipeId: '',
    method: 'V60',
    dose: 16,
    water: 250,
    clicks: 20,
    temp: 96,
    timeSec: 0,
    rdt: true,
    milk: false,
    rating: 8.5,
    balance: 0,
    tags: [],
    favorite: false,
    note: '',
    waterType: lastWaterType()
  };
}

function allBrewsSorted() {
  const all = [];
  state.coffees.forEach(c => (c.brews || []).forEach(b => all.push(b)));
  return all.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
function lastWaterType() {
  const b = allBrewsSorted().find(x => x.waterType);
  return b ? b.waterType : '';
}
function knownWaterTypes() {
  return [...new Set(allBrewsSorted().map(b => (b.waterType || '').trim()).filter(Boolean))].slice(0, 12);
}

// Návrh dalšího pokusu podle vyváženosti minulého
function suggestNext(b) {
  if (!b) return null;
  const bal = Number(b.balance) || 0;
  const rating = Number(b.rating) || 0;
  const clicks = Number(b.clicks) || 0;
  const temp = Number(b.temp) || 0;
  const label = (BALANCE_MAP[String(bal)] || BALANCE_MAP['0']).label.toLowerCase();
  const head = 'Minule ' + label + ' (' + fmtNum(rating) + ')';
  if (b.method === 'Cold Brew') return { head, text: 'U cold brew řiď spíš dobu louhování.', change: false };
  let dc = 0, dt = 0;
  if (bal === -2) { dc = -2; dt = 1; }
  else if (bal === -1) { dc = -1; }
  else if (bal === 1) { dc = 1; }
  else if (bal === 2) { dc = 2; dt = -2; }
  if (!dc && !dt) {
    return { head, text: rating >= 9 ? 'Nech všechno stejně.' : 'Mletí sedí, zkus jiný recept zalévání nebo teplotu.', change: false };
  }
  const nc = Math.max(1, clicks + dc);
  const nt = Math.min(100, Math.max(70, temp + dt));
  const parts = [];
  if (dc) parts.push((dc < 0 ? 'jemněji' : 'hrubší') + ' o ' + Math.abs(dc) + ' ' + czPlural(Math.abs(dc), 'klik', 'kliky', 'kliků') + ' na ' + nc);
  if (dt) parts.push((dt > 0 ? 'teplejší' : 'chladnější') + ' voda ' + nt + ' °C');
  return { head, text: parts.join(', ').replace(/^./, m => m.toUpperCase()) + '.', change: true, clicks: nc, temp: nt };
}

function clicksHint(target) {
  const now = getCurrentClicks();
  const diff = (Number(target) || 0) - now;
  if (diff === 0) return 'Mlýnek už je na ' + now + ', nic neměň';
  return 'Teď máš ' + now + ', otoč o ' + (diff > 0 ? '+' : '−') + Math.abs(diff) + ' ' + czPlural(Math.abs(diff), 'klik', 'kliky', 'kliků') + (diff > 0 ? ' (hrubší)' : ' (jemnější)');
}

function renderBrewFormView(params) {
  const routeKey = JSON.stringify(params);
  if (!state.brewDraft || state.brewDraft._routeKey !== routeKey) {
    state.brewDraft = initBrewDraft(params);
    state.brewDraft._routeKey = routeKey;
    state.brewDraftInitial = draftSnapshot(state.brewDraft);
    state.brewTimerSec = 0;
    state.brewTimerRunning = false;
  }
  const d = state.brewDraft;
  const bal = BALANCE_MAP[String(d.balance)] || BALANCE_MAP['0'];
  const isEsp = d.method === 'Espresso';
  // Návrh: u opakování z toho pokusu, jinak z posledního pokusu vybrané kávy
  let sugSource = null;
  if (!d.brewId) {
    if (params.duplicateFrom && params.coffeeId === d.coffeeId) sugSource = params.duplicateFrom;
    else {
      const sc = state.coffees.find(c => c.id === d.coffeeId);
      sugSource = sc ? sortedBrews(sc)[0] : null;
    }
  }
  const sug = suggestNext(sugSource);
  const sugApplied = sug && sug.change && Number(d.clicks) === sug.clicks && Number(d.temp) === sug.temp;

  return `
    <form id="brewFormEl" class="stack-20">
      <!-- Hero Live Ratio Card (36px) -->
      <section class="card stack-8">
        <div class="row-between">
          <span class="t-body t-bold">Poměr extrakce</span>
          <span id="bfCaffeine" class="t-body t-bold">${calcCaffeine(d.dose)}</span>
        </div>
        <div id="bfHeroRatio" class="t-hero">${calcRatio(d.dose, d.water)}</div>
        <div id="bfHeroClicks" class="t-mono t-bold">${d.clicks} kliků</div>
      </section>

      ${sug ? `
        <section class="card-dark stack-8">
          <h2 class="t-title t-crisp">Návrh na tenhle pokus</h2>
          <p class="t-body">${esc(sug.head)}</p>
          <p class="t-body t-bold t-crisp">${esc(sug.text)}</p>
          ${sug.change ? (sugApplied
            ? '<p class="t-body">Návrh je použitý.</p>'
            : '<button id="bfApplySug" type="button" class="btn btn-link-accent">Použít návrh</button>') : ''}
        </section>
      ` : ''}

      <!-- NAČÍST NASTAVENÍ Z RECEPTU (directly inside form) -->
      <section class="card-dark stack-12">
        <h2 class="t-title t-crisp">Načíst nastavení z receptu</h2>
        <div class="row-wrap">
          ${recipesByUse().map(r => `
            <button type="button" class="chip ${d.selectedRecipeId === r.id ? 'selected' : ''}" aria-pressed="${d.selectedRecipeId === r.id}" data-preset-recipe="${esc(r.id)}">
              ${esc(r.shortName || r.name)}
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Coffee Selector -->
      <div class="field">
        <label class="field-label" for="bfCoffee">Káva</label>
        <select id="bfCoffee" class="select">
          ${['active', 'resting', 'archived'].map(st => state.coffees.filter(c => c.status === st).map(c => `
            <option value="${esc(c.id)}" ${c.id === d.coffeeId ? 'selected' : ''}>${esc(c.name)} (${esc(c.roastery || '')})${st === 'archived' ? ', archiv' : ''}</option>
          `).join('')).join('')}
        </select>
      </div>

      <!-- Method -->
      <div class="stack-8">
        <span class="field-label">Metoda</span>
        <div class="seg-bar" data-seg="brewMethod" style="--n:4;--i:${Math.max(0, ['V60', 'Termoska', 'Espresso', 'Cold Brew'].indexOf(d.method))}">
          ${['V60', 'Termoska', 'Espresso', 'Cold Brew'].map(m => `
            <button type="button" class="seg-btn ${d.method === m ? 'active' : ''}" aria-pressed="${d.method === m}" data-bf-method="${m}">${m}</button>
          `).join('')}
        </div>
      </div>

      <!-- Dose & Water -->
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="bfDose">${isEsp ? 'Káva In (g)' : 'Káva (g)'}</label>
          <input id="bfDose" inputmode="decimal" type="number" step="0.1" min="1" class="input t-mono" value="${d.dose}">
        </div>
        <div class="field">
          <label class="field-label" for="bfWater">${isEsp ? 'Výstup Out (g)' : 'Voda (g)'}</label>
          <input id="bfWater" inputmode="decimal" type="number" step="1" min="1" class="input t-mono" value="${d.water}">
        </div>
      </div>

      <!-- Timemore C3S PRO Clicks Stepper -->
      <div class="card stack-12">
        <div class="row-between">
          <span class="field-label-dark">Kliky</span>
          <span id="bfClicksRev" class="t-mono t-bold">${formatClicks(d.clicks)}</span>
        </div>
        <p id="bfClicksHint" class="t-body t-bold">${clicksHint(d.clicks)}</p>
        <div class="stepper">
          <button id="bfClicksMinus" type="button" class="stepper-btn" aria-label="Uber klik">-</button>
          <input id="bfClicks" inputmode="numeric" type="number" min="1" max="40" class="input-on-light t-mono" style="text-align:center;" value="${d.clicks}">
          <button id="bfClicksPlus" type="button" class="stepper-btn" aria-label="Přidej klik">+</button>
        </div>
      </div>

      <!-- Temperature & Time -->
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="bfTemp">Teplota (°C)</label>
          <input id="bfTemp" inputmode="numeric" type="number" min="0" max="100" class="input t-mono" value="${d.temp}">
        </div>
        <div class="field">
          <label class="field-label" for="bfTime">${isEsp ? 'Čas (s)' : 'Čas (MM:SS)'}</label>
          <input id="bfTime" type="text" class="input t-mono" value="${isEsp ? d.timeSec : (d.timeSec ? formatTime(d.timeSec) : '')}" placeholder="2:30…">
        </div>
      </div>

      <!-- Rating 1-10 -->
      <div class="card stack-8">
        <div class="row-between">
          <span class="field-label-dark">Hodnocení</span>
          <span id="bfRatingVal" class="t-title">${fmtNum(d.rating)} / 10</span>
        </div>
        <input id="bfRating" type="range" min="1" max="10" step="0.1" value="${d.rating}" aria-label="Hodnocení" aria-valuetext="${fmtNum(d.rating)} z 10">
        <div class="row-between">
          <button id="bfRatingMinus" type="button" class="btn btn-link-on-light" aria-label="Snížit o 0,1">−0,1</button>
          <button id="bfRatingPlus" type="button" class="btn btn-link-on-light" aria-label="Zvýšit o 0,1">+0,1</button>
        </div>
      </div>

      <!-- Balance -2 to +2 with diagnostic -->
      <div class="card stack-8">
        <div class="row-between">
          <span class="field-label-dark">Vyváženost</span>
          <span id="bfBalanceVal" class="t-body t-bold">${bal.label}</span>
        </div>
        <input id="bfBalance" type="range" min="-2" max="2" step="1" value="${d.balance}" aria-label="Vyváženost" aria-valuetext="${esc(bal.label)}">
        <p id="bfDiagnostic" class="t-body">${bal.advice}</p>
      </div>

      <!-- Taste Tags -->
      <div class="stack-8">
        <span class="field-label">Chuťové tóny</span>
        <div class="row-wrap">
          ${TONE_TAGS.map(t => `
            <button type="button" class="chip ${d.tags.includes(t) ? 'selected' : ''}" aria-pressed="${d.tags.includes(t)}" data-bf-tag="${t}">${t}</button>
          `).join('')}
        </div>
      </div>
      <div class="stack-8">
        <span class="field-label">Celkový dojem</span>
        <div class="row-wrap">
          ${FEEL_TAGS.map(t => `
            <button type="button" class="chip ${d.tags.includes(t) ? 'selected' : ''}" aria-pressed="${d.tags.includes(t)}" data-bf-tag="${t}">${t}</button>
          `).join('')}
        </div>
      </div>

      <!-- Notes -->
      <div class="field">
        <label class="field-label" for="bfNote">Poznámka</label>
        <textarea id="bfNote" class="textarea" placeholder="Jak chutnala, postup zalévání…">${esc(d.note)}</textarea>
      </div>

      <!-- Hickův zákon: méně častá nastavení schovaná, ať formulář nezahlcuje -->
      <button id="bfMoreToggle" type="button" class="btn btn-sec-on-dark btn-full" aria-expanded="${state.brewMoreOpen ? 'true' : 'false'}">${state.brewMoreOpen ? 'Skrýt další nastavení' : 'Další nastavení: stopky, voda, RDT, vítězný'}</button>
      <div id="bfMore" class="stack-20 ${state.brewMoreOpen ? '' : 'hidden'}">
        <!-- Built-in Mini Timer -->
        <div class="card-dark row-between">
          <span id="bfMiniTimerDisplay" class="t-mono t-bold t-crisp">${formatTime(state.brewTimerSec)}</span>
          <div class="row gap-8">
            <button id="bfTimerToggle" type="button" class="btn btn-link-accent">${state.brewTimerRunning ? 'Pauza' : 'Stopky'}</button>
            <button id="bfTimerReset" type="button" class="btn btn-sec-on-dark">Reset</button>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="bfWaterType">Voda</label>
          <input id="bfWaterType" type="text" class="input" list="bfWaterList" value="${esc(d.waterType || '')}" placeholder="např. filtrovaná, Aqua Carpatica…">
          <datalist id="bfWaterList">${knownWaterTypes().map(w => `<option value="${esc(w)}"></option>`).join('')}</datalist>
        </div>

        <!-- RDT / Milk Toggle -->
        ${isEsp ? `
          <label class="check-row">
            <span class="t-body">Nápoj s mlékem</span>
            <input id="bfMilk" type="checkbox" ${d.milk ? 'checked' : ''}>
          </label>
        ` : `
          <label class="check-row">
            <span class="t-body">Použito RDT (kapka vody před mletím)</span>
            <input id="bfRdt" type="checkbox" ${d.rdt ? 'checked' : ''}>
          </label>
        `}

        <!-- Favorite Toggle -->
        <label class="check-row">
          <span class="t-body">Označit jako vítězný recept</span>
          <input id="bfFav" type="checkbox" ${d.favorite ? 'checked' : ''}>
        </label>
      </div>

      <!-- Fittsův zákon: uložení je vždy dole na dosah palce -->
      <div class="sticky-action">
        <button type="submit" class="btn btn-primary btn-full">Uložit pokus</button>
      </div>
    </form>
  `;
}

function bindBrewFormView() {
  const d = state.brewDraft;

  document.querySelectorAll('[data-preset-recipe]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = state.recipes.find(x => x.id === btn.dataset.presetRecipe);
      if (!r) return;
      d.selectedRecipeId = r.id;
      d.method = normalizeMethod(r.method);
      d.dose = r.dose;
      d.water = r.water;
      d.clicks = r.clicks;
      d.temp = r.temp;
      const stepsText = (r.steps || []).map(s => s.text).join('; ');
      // Nepřepisovat vlastní poznámku, jen tu automatickou z receptu
      if (!d.note.trim() || d.note.startsWith('Recept: ')) {
        d.note = 'Recept: ' + r.name + (stepsText ? ' (' + stepsText + ')' : '');
      }
      showToast('Načten recept: ' + (r.shortName || r.name));
      render();
    });
  });

  document.getElementById('bfCoffee')?.addEventListener('change', e => { d.coffeeId = e.target.value; render(); });
  document.getElementById('bfMoreToggle')?.addEventListener('click', e => {
    state.brewMoreOpen = !state.brewMoreOpen;
    document.getElementById('bfMore').classList.toggle('hidden', !state.brewMoreOpen);
    e.currentTarget.textContent = state.brewMoreOpen ? 'Skrýt další nastavení' : 'Další nastavení: stopky, voda, RDT, vítězný';
    e.currentTarget.setAttribute('aria-expanded', state.brewMoreOpen ? 'true' : 'false');
  });
  document.getElementById('bfWaterType')?.addEventListener('input', e => { d.waterType = e.target.value; });
  document.getElementById('bfApplySug')?.addEventListener('click', () => {
    const route = currentRoute();
    let src = null;
    if (route.params.duplicateFrom && route.params.coffeeId === d.coffeeId) src = route.params.duplicateFrom;
    else { const sc = state.coffees.find(c => c.id === d.coffeeId); src = sc ? sortedBrews(sc)[0] : null; }
    const sg = suggestNext(src);
    if (sg && sg.change) { d.clicks = sg.clicks; d.temp = sg.temp; showToast('Návrh použit'); render(); }
  });

  document.querySelectorAll('[data-bf-method]').forEach(btn => {
    btn.addEventListener('click', () => {
      d.method = btn.dataset.bfMethod;
      d.selectedRecipeId = '';
      if (d.method === 'V60') { d.dose = 16; d.water = 250; d.clicks = 18; d.temp = 95; }
      else if (d.method === 'Termoska') { d.dose = 30; d.water = 500; d.clicks = 19; d.temp = 96; }
      else if (d.method === 'Espresso') { d.dose = 18; d.water = 36; d.clicks = 8; d.temp = 93; d.timeSec = 28; }
      else if (d.method === 'Cold Brew') { d.dose = 30; d.water = 350; d.clicks = 22; d.temp = 20; d.timeSec = 0; }
      render();
    });
  });

  const updateLive = () => {
    document.getElementById('bfHeroRatio').textContent = calcRatio(d.dose, d.water);
    document.getElementById('bfHeroClicks').textContent = d.clicks + ' kliků';
    const hint = document.getElementById('bfClicksHint');
    if (hint) hint.textContent = clicksHint(d.clicks);
    document.getElementById('bfCaffeine').textContent = calcCaffeine(d.dose);
    document.getElementById('bfClicksRev').textContent = formatClicks(d.clicks);
  };

  document.getElementById('bfDose')?.addEventListener('input', e => { d.dose = parseFloat(e.target.value) || 0; updateLive(); });
  document.getElementById('bfWater')?.addEventListener('input', e => { d.water = parseFloat(e.target.value) || 0; updateLive(); });
  document.getElementById('bfClicks')?.addEventListener('input', e => { d.clicks = parseInt(e.target.value, 10) || 0; updateLive(); });
  document.getElementById('bfClicksMinus')?.addEventListener('click', () => {
    d.clicks = Math.max(1, (parseInt(d.clicks, 10) || 1) - 1);
    document.getElementById('bfClicks').value = d.clicks;
    updateLive();
    popEl(document.getElementById('bfHeroClicks'));
  });
  document.getElementById('bfClicksPlus')?.addEventListener('click', () => {
    d.clicks = Math.min(40, (parseInt(d.clicks, 10) || 0) + 1);
    document.getElementById('bfClicks').value = d.clicks;
    updateLive();
    popEl(document.getElementById('bfHeroClicks'));
  });
  document.getElementById('bfTemp')?.addEventListener('input', e => { d.temp = parseInt(e.target.value, 10) || 0; });
  document.getElementById('bfTime')?.addEventListener('input', e => { d.timeSec = parseTimeInput(e.target.value); });
  document.getElementById('bfRdt')?.addEventListener('change', e => { d.rdt = e.target.checked; });
  document.getElementById('bfMilk')?.addEventListener('change', e => { d.milk = e.target.checked; });
  document.getElementById('bfFav')?.addEventListener('change', e => { d.favorite = e.target.checked; });
  document.getElementById('bfNote')?.addEventListener('input', e => { d.note = e.target.value; });

  const setRating = v => {
    d.rating = Math.round(Math.max(1, Math.min(10, v)) * 10) / 10;
    document.getElementById('bfRatingVal').textContent = fmtNum(d.rating) + ' / 10';
    document.getElementById('bfRating')?.setAttribute('aria-valuetext', fmtNum(d.rating) + ' z 10');
    const r = document.getElementById('bfRating');
    if (r && Number(r.value) !== d.rating) r.value = d.rating;
  };
  document.getElementById('bfRating')?.addEventListener('input', e => setRating(parseFloat(e.target.value)));
  document.getElementById('bfRatingMinus')?.addEventListener('click', () => { setRating(d.rating - 0.1); popEl(document.getElementById('bfRatingVal')); });
  document.getElementById('bfRatingPlus')?.addEventListener('click', () => { setRating(d.rating + 0.1); popEl(document.getElementById('bfRatingVal')); });

  document.getElementById('bfBalance')?.addEventListener('input', e => {
    d.balance = parseInt(e.target.value, 10);
    const bal = BALANCE_MAP[String(d.balance)] || BALANCE_MAP['0'];
    document.getElementById('bfBalanceVal').textContent = bal.label;
    e.target.setAttribute('aria-valuetext', bal.label);
    document.getElementById('bfDiagnostic').textContent = bal.advice;
  });

  document.querySelectorAll('[data-bf-tag]').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.bfTag;
      d.tags = d.tags.includes(t) ? d.tags.filter(x => x !== t) : [...d.tags, t];
      btn.classList.toggle('selected', d.tags.includes(t));
      btn.setAttribute('aria-pressed', String(d.tags.includes(t)));
    });
  });

  document.getElementById('bfTimerToggle')?.addEventListener('click', () => {
    if (state.brewTimerRunning) {
      clearInterval(state.brewTimerInterval);
      state.brewTimerInterval = null;
      state.brewTimerRunning = false;
      d.timeSec = state.brewTimerSec;
      const timeEl = document.getElementById('bfTime');
      if (timeEl) timeEl.value = d.method === 'Espresso' ? String(d.timeSec) : formatTime(d.timeSec);
      document.getElementById('bfTimerToggle').textContent = 'Stopky';
      releaseWakeLock();
    } else {
      state.brewTimerRunning = true;
      state.brewTimerStart = Date.now() - state.brewTimerSec * 1000;
      document.getElementById('bfTimerToggle').textContent = 'Pauza';
      requestWakeLock();
      // Čas se počítá z hodin, takže sedí i po zhasnutí displeje
      state.brewTimerInterval = setInterval(() => {
        const sec = Math.floor((Date.now() - state.brewTimerStart) / 1000);
        if (sec === state.brewTimerSec) return;
        state.brewTimerSec = sec;
        const disp = document.getElementById('bfMiniTimerDisplay');
        if (disp) disp.textContent = formatTime(state.brewTimerSec);
      }, 250);
    }
  });

  document.getElementById('bfTimerReset')?.addEventListener('click', () => {
    clearInterval(state.brewTimerInterval);
    state.brewTimerInterval = null;
    state.brewTimerRunning = false;
    state.brewTimerSec = 0;
    releaseWakeLock();
    const disp = document.getElementById('bfMiniTimerDisplay');
    if (disp) disp.textContent = '00:00';
    const tog = document.getElementById('bfTimerToggle');
    if (tog) tog.textContent = 'Stopky';
  });

  document.getElementById('brewFormEl')?.addEventListener('submit', e => {
    e.preventDefault();
    const coffee = state.coffees.find(c => c.id === d.coffeeId);
    if (!coffee) { showToast('Vyber kávu'); return; }
    if (!Array.isArray(coffee.brews)) coffee.brews = [];
    if (state.brewTimerRunning) d.timeSec = state.brewTimerSec;

    const record = {
      id: d.brewId || genId('brew'),
      method: d.method,
      dose: Number(d.dose) || 16,
      water: Number(d.water) || 250,
      clicks: Number(d.clicks) || 18,
      temp: Number(d.temp) || 95,
      timeSec: Number(d.timeSec) || 0,
      rdt: !!d.rdt,
      milk: !!d.milk,
      rating: Number(d.rating) || 8,
      balance: Number(d.balance) || 0,
      tags: [...d.tags],
      favorite: !!d.favorite,
      note: (d.note || '').trim(),
      waterType: (d.waterType || '').trim(),
      createdAt: new Date().toISOString()
    };

    const round1 = x => Math.round(x * 10) / 10;
    const total = c => Number(c.weightTotal) || 250;
    const remOf = c => Number(c.weightRemaining ?? c.weightTotal ?? 250);

    if (d.brewId) {
      const orig = state.coffees.find(c => c.id === d.origCoffeeId) || coffee;
      const idx = (orig.brews || []).findIndex(b => b.id === d.brewId);
      if (idx >= 0) record.createdAt = orig.brews[idx].createdAt || record.createdAt;
      if (orig.id === coffee.id) {
        if (idx >= 0) coffee.brews[idx] = record; else coffee.brews.unshift(record);
        // upravená dávka -> dorovnat zbývající gramy
        const diff = record.dose - (Number(d.origDose) || 0);
        if (diff && coffee.status !== 'archived') coffee.weightRemaining = Math.min(total(coffee), Math.max(0, round1(remOf(coffee) - diff)));
      } else {
        // pokus přesunut k jiné kávě
        if (idx >= 0) orig.brews.splice(idx, 1);
        if (orig.status !== 'archived') orig.weightRemaining = Math.min(total(orig), round1(remOf(orig) + (Number(d.origDose) || 0)));
        coffee.brews.unshift(record);
        coffee.weightRemaining = Math.max(0, round1(remOf(coffee) - record.dose));
      }
    } else {
      coffee.brews.unshift(record);
      coffee.weightRemaining = Math.max(0, round1(remOf(coffee) - record.dose));
      if (coffee.status === 'resting') coffee.status = 'active';
      state.settings.currentClicks = record.clicks; // mlýnek zůstal na těchhle klicích
      state.settings.currentClicksAt = Date.now();
      // četnost použití receptu (recepty se pak řadí podle toho)
      const usedRecipe = state.recipes.find(r => r.id === d.selectedRecipeId);
      if (usedRecipe) usedRecipe.uses = (Number(usedRecipe.uses) || 0) + 1;
    }
    state.justAddedBrewId = record.id;

    const wasEdit = !!d.brewId;
    state.brewDraft = null;
    saveData();
    showToast(wasEdit ? 'Pokus upraven' : 'Pokus uložen');

    // Zpět na předchozí stránku, pokud to byl detail téhle kávy; jinak ukázat detail kávy
    const prev = navStack[navStack.length - 2];
    if (prev && prev.view === 'coffeeDetail' && prev.params.coffeeId === coffee.id) goBack(true);
    else replaceRoute('coffeeDetail', { coffeeId: coffee.id });

    if (!wasEdit && coffee.status === 'active' && remOf(coffee) <= 0) {
      setTimeout(() => openConfirm('Káva došla', coffee.name + ' je dopitá. Přesunout do archivu?', () => {
        coffee.status = 'archived';
        saveData();
        showToast('Přesunuto do archivu');
        render();
      }), 350);
    }
  });
}
