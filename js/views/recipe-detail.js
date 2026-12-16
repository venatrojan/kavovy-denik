'use strict';

// ==================== 13. VIEW: RECIPE DETAIL & LIVE STOPWATCH ====================
function recipeStepState(r, sec, running) {
  const steps = r.steps || [];
  let curIdx = -1;
  for (let i = 0; i < steps.length; i++) if (sec >= steps[i].timeSec) curIdx = i;
  const cur = steps[curIdx];
  const next = steps[curIdx + 1];
  let now, info;
  if (!running && sec === 0) {
    now = steps[0] ? 'První: do ' + steps[0].targetG + ' g' : 'Bez kroků';
    info = 'Cíl ' + (r.targetTime || '—');
  } else {
    now = cur ? 'Teď: do ' + cur.targetG + ' g' : 'Připrav se';
    info = next ? 'Další nálev za ' + (next.timeSec - sec) + ' s' : 'Nech dotéct, hlídej odkrytí lůžka';
    if (!running) info = 'Pozastaveno, cíl ' + (r.targetTime || '—');
  }
  return { steps, curIdx, now, info };
}

function upcomingStepIdx(steps, sec, running) {
  if (!running) return -1;
  // anticipace: 3 s před nálevem se další krok „nadechne“
  return steps.findIndex(s => s.timeSec > sec && s.timeSec - sec <= 3);
}

function renderStepsHtml(steps, curIdx, sec, upcoming) {
  return steps.map((s, i) => `
    <div class="step-item ${i === curIdx && sec > 0 ? 'current' : i < curIdx ? 'done' : ''} ${i === upcoming ? 'upcoming' : ''}">
      <span class="t-body t-bold">${esc(s.text)}</span>
      <span class="t-mono t-bold" style="flex-shrink:0;">${s.targetG} g</span>
    </div>
  `).join('');
}

function renderRecipeDetailView(recipeId) {
  const r = state.recipes.find(x => x.id === recipeId);
  if (!r) return `<div class="card-dark t-body">Recept nebyl nalezen.</div>`;
  const st = recipeStepState(r, state.recipeTimerSec, state.recipeTimerRunning);
  // Po zastavení stopek: rychlé zapsání (káva, známka, vyváženost)
  const showQuick = !state.recipeTimerRunning && state.recipeTimerSec > 0 && state.coffees.some(c => c.status !== 'wishlist');
  if (showQuick && (!state.quick || state.quick.recipeId !== r.id)) {
    const cur = currentCoffee() || state.coffees.find(c => c.status !== 'wishlist');
    state.quick = { recipeId: r.id, coffeeId: cur ? cur.id : '', rating: 8.5, balance: 0 };
  }
  const q = state.quick;
  const qBal = q ? (BALANCE_MAP[String(q.balance)] || BALANCE_MAP['0']) : null;
  const quickCard = showQuick ? `
    <section class="card stack-12">
      <div class="row-between">
        <h2 class="t-title">Jak to chutná?</h2>
        <span class="t-mono t-bold">${formatTime(state.recipeTimerSec)}</span>
      </div>
      <div class="field">
        <label class="field-label-dark" for="qCoffee">Káva</label>
        <select id="qCoffee" class="select-on-light">
          ${['active', 'resting', 'archived'].map(stt => state.coffees.filter(c => c.status === stt).map(c => `
            <option value="${esc(c.id)}" ${c.id === q.coffeeId ? 'selected' : ''}>${esc(c.name)}${stt === 'archived' ? ', archiv' : ''}</option>
          `).join('')).join('')}
        </select>
      </div>
      <div class="row-between">
        <span class="field-label-dark">Známka</span>
        <span id="qRatingVal" class="t-title">${fmtNum(q.rating)} / 10</span>
      </div>
      <input id="qRating" type="range" min="1" max="10" step="0.1" value="${q.rating}" aria-label="Známka" aria-valuetext="${fmtNum(q.rating)} z 10">
      <div class="row-between">
        <button id="qRatingMinus" type="button" class="btn btn-link-on-light">−0,1</button>
        <button id="qRatingPlus" type="button" class="btn btn-link-on-light">+0,1</button>
      </div>
      <div class="row-between">
        <span class="field-label-dark">Vyváženost</span>
        <span id="qBalVal" class="t-body t-bold">${esc(qBal.label)}</span>
      </div>
      <input id="qBalance" type="range" min="-2" max="2" step="1" value="${q.balance}" aria-label="Vyváženost" aria-valuetext="${esc(qBal.label)}">
      <div class="row-between t-body"><span>kyselé</span><span>hořké</span></div>
      <button id="qSave" type="button" class="btn btn-primary btn-full">Uložit pokus</button>
    </section>` : '';

  return `
    <div class="stack-20">
      <section class="card stack-12">
        <div class="row-between">
          <span id="rdNextInfo" class="t-body t-bold">${esc(st.info)}</span>
          <span class="badge">${esc(r.method)}</span>
        </div>
        <div id="rdClock" class="t-hero">${formatTime(state.recipeTimerSec)}</div>
        <div id="rdNow" class="t-title">${esc(st.now)}</div>
        <button id="rdTimerToggle" type="button" class="btn ${showQuick ? 'btn-sec-on-light' : 'btn-primary'} btn-full">${state.recipeTimerRunning ? 'Zastavit stopky' : (state.recipeTimerSec > 0 ? 'Pokračovat' : 'Spustit stopky')}</button>
        <div class="grid-2">
          <button id="rdTimerReset" type="button" class="btn btn-sec-on-light">Reset</button>
          <button id="rdLogBrew" type="button" class="btn btn-link-on-light">${showQuick ? 'Celý formulář' : 'Zapsat pokus'}</button>
        </div>
      </section>

      ${quickCard}

      <section class="card-dark stack-8">
        <h2 class="t-title t-crisp">${esc(r.name)}</h2>
        ${tilesHtml([['Káva', fmtG(r.dose) + ' g'], ['Voda', fmtG(r.water) + ' g'], ['Poměr 1:', calcRatio(r.dose, r.water).replace('1 : ', '')], ['Kliky', String(r.clicks)], ['Teplota', r.temp + ' °C'], ['Kofein mg', String(Math.round(r.dose * 10))]])}
        <p class="t-body">Displej během stopek nezhasne a nálevy hlásí pípnutí.</p>
        <p class="t-body t-bold">${esc(clicksHint(r.clicks))}</p>
      </section>

      <section class="stack-8">
        <h3 class="t-title t-crisp">Postup zalévání</h3>
        <div id="rdStepsWrap" class="stack-8">${renderStepsHtml(st.steps, st.curIdx, state.recipeTimerSec, upcomingStepIdx(st.steps, state.recipeTimerSec, state.recipeTimerRunning))}</div>
      </section>

      ${r.isThermos ? `
        <section class="card-dark stack-4">
          <h3 class="t-title t-crisp">Zásada pro termosku</h3>
          <p class="t-body">Po dotečení termoskou lehce zakroužit a před zašroubováním nechat 2–3 minuty otevřenou.</p>
        </section>
      ` : ''}

      <div class="grid-2">
        <button id="rdEditBtn" type="button" class="btn btn-sec-on-dark">Upravit recept</button>
        <button id="rdDelBtn" type="button" class="btn btn-danger">Smazat recept</button>
      </div>
    </div>
  `;
}

function bindRecipeDetailView(recipeId) {
  const r = state.recipes.find(x => x.id === recipeId);
  if (!r) return;
  const stepTimes = new Set((r.steps || []).map(s => s.timeSec));

  const updateTimerDOM = () => {
    const st = recipeStepState(r, state.recipeTimerSec, state.recipeTimerRunning);
    const clock = document.getElementById('rdClock');
    if (clock) clock.textContent = formatTime(state.recipeTimerSec);
    const info = document.getElementById('rdNextInfo');
    if (info) info.textContent = st.info;
    const now = document.getElementById('rdNow');
    if (now) now.textContent = st.now;
    // kroky překreslit jen když se změní aktuální/nadcházející (jinak by animace běžela každou sekundu)
    const upcoming = upcomingStepIdx(st.steps, state.recipeTimerSec, state.recipeTimerRunning);
    const key = st.curIdx + '|' + upcoming + '|' + (state.recipeTimerSec > 0);
    const wrap = document.getElementById('rdStepsWrap');
    if (wrap && key !== updateTimerDOM._key) {
      updateTimerDOM._key = key;
      wrap.innerHTML = renderStepsHtml(st.steps, st.curIdx, state.recipeTimerSec, upcoming);
    }
    if (now && st.now !== updateTimerDOM._now) {
      if (updateTimerDOM._now !== undefined) popEl(now);
      updateTimerDOM._now = st.now;
    }
  };

  const tick = () => {
    const sec = Math.floor((Date.now() - state.recipeTimerStart) / 1000);
    if (sec === state.recipeTimerSec) return;
    const prev = state.recipeTimerSec;
    state.recipeTimerSec = sec;
    // pípnutí: krátce 3-2-1 před nálevem, dlouze při nálevu (jen když appka běží v popředí)
    if (sec - prev <= 2) {
      if (stepTimes.has(sec) && sec > 0) beep(true);
      else if ([1, 2, 3].some(k => stepTimes.has(sec + k))) beep(false);
    }
    updateTimerDOM();
  };

  const toggle = document.getElementById('rdTimerToggle');
  toggle?.addEventListener('click', () => {
    if (state.recipeTimerRunning) {
      clearInterval(state.recipeTimerInterval);
      state.recipeTimerInterval = null;
      state.recipeTimerRunning = false;
      releaseWakeLock();
      state.recipeTimerSec = Math.floor((Date.now() - state.recipeTimerStart) / 1000);
      render(); // ukáže rychlé hodnocení
    } else {
      unlockAudio();
      state.recipeTimerRunning = true;
      state.recipeTimerStart = Date.now() - state.recipeTimerSec * 1000;
      requestWakeLock();
      if (state.recipeTimerSec === 0) beep(true);
      state.recipeTimerInterval = setInterval(tick, 200);
      render();
    }
  });

  // ---- Rychlé hodnocení ----
  const q = state.quick;
  document.getElementById('qCoffee')?.addEventListener('change', e => { q.coffeeId = e.target.value; });
  const setQRating = v => {
    q.rating = Math.round(Math.max(1, Math.min(10, v)) * 10) / 10;
    document.getElementById('qRatingVal').textContent = fmtNum(q.rating) + ' / 10';
    document.getElementById('qRating')?.setAttribute('aria-valuetext', fmtNum(q.rating) + ' z 10');
    const el = document.getElementById('qRating');
    if (el && Number(el.value) !== q.rating) el.value = q.rating;
  };
  document.getElementById('qRating')?.addEventListener('input', e => setQRating(parseFloat(e.target.value)));
  document.getElementById('qRatingMinus')?.addEventListener('click', () => { setQRating(q.rating - 0.1); popEl(document.getElementById('qRatingVal')); });
  document.getElementById('qRatingPlus')?.addEventListener('click', () => { setQRating(q.rating + 0.1); popEl(document.getElementById('qRatingVal')); });
  document.getElementById('qBalance')?.addEventListener('input', e => {
    q.balance = parseInt(e.target.value, 10) || 0;
    document.getElementById('qBalVal').textContent = (BALANCE_MAP[String(q.balance)] || BALANCE_MAP['0']).label;
    e.target.setAttribute('aria-valuetext', (BALANCE_MAP[String(q.balance)] || BALANCE_MAP['0']).label);
  });
  document.getElementById('qSave')?.addEventListener('click', () => {
    const coffee = state.coffees.find(c => c.id === q.coffeeId);
    if (!coffee) { showToast('Vyber kávu'); return; }
    const stepsText = (r.steps || []).map(x => x.text).join('; ');
    const record = {
      id: genId('brew'),
      method: normalizeMethod(r.method),
      dose: Number(r.dose) || 16,
      water: Number(r.water) || 250,
      clicks: Number(r.clicks) || 18,
      temp: Number(r.temp) || 95,
      timeSec: state.recipeTimerSec,
      rdt: true,
      milk: false,
      rating: q.rating,
      balance: q.balance,
      tags: [],
      favorite: false,
      note: 'Recept: ' + r.name + (stepsText ? ' (' + stepsText + ')' : ''),
      waterType: lastWaterType(),
      createdAt: new Date().toISOString()
    };
    if (!Array.isArray(coffee.brews)) coffee.brews = [];
    coffee.brews.unshift(record);
    const rem = Number(coffee.weightRemaining ?? coffee.weightTotal ?? 250);
    coffee.weightRemaining = Math.max(0, Math.round((rem - record.dose) * 10) / 10);
    if (coffee.status === 'resting') coffee.status = 'active';
    state.settings.currentClicks = record.clicks;
    state.settings.currentClicksAt = Date.now();
    r.uses = (Number(r.uses) || 0) + 1;
    state.justAddedBrewId = record.id;
    state.recipeTimerSec = 0;
    state.quick = null;
    saveData();
    showToast('Pokus uložen');
    replaceRoute('coffeeDetail', { coffeeId: coffee.id });
  });

  document.getElementById('rdTimerReset')?.addEventListener('click', () => {
    clearInterval(state.recipeTimerInterval);
    state.recipeTimerInterval = null;
    state.recipeTimerRunning = false;
    state.recipeTimerSec = 0;
    state.quick = null;
    releaseWakeLock();
    render();
  });

  document.getElementById('rdLogBrew')?.addEventListener('click', () => {
    const measured = state.recipeTimerRunning
      ? Math.floor((Date.now() - state.recipeTimerStart) / 1000)
      : state.recipeTimerSec;
    const cur = currentCoffee() || state.coffees[0];
    pushRoute('brewForm', {
      coffeeId: cur ? cur.id : '',
      fromRecipe: r,
      measuredSec: measured
    });
  });

  document.getElementById('rdEditBtn')?.addEventListener('click', () => pushRoute('recipeForm', { recipeId: r.id }));
  document.getElementById('rdDelBtn')?.addEventListener('click', () => {
    openConfirm('Smazat recept', 'Opravdu chceš smazat ' + r.name + '?', () => {
      state.recipes = state.recipes.filter(x => x.id !== r.id);
      saveData();
      showToast('Recept smazán');
      goBack(true);
    });
  });
}
