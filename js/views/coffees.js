'use strict';

// ==================== 8. VIEW: COFFEES (HOME) ====================
function renderCoffeesView() {
  const list = state.coffees
    .filter(c => c.status === state.coffeeTab)
    .sort((a, b) => state.coffeeTab === 'wishlist'
      ? (Number(a.wishRank) || 0) - (Number(b.wishRank) || 0)
      : (Number(b.order) || 0) - (Number(a.order) || 0));
  const counts = {
    active: state.coffees.filter(c => c.status === 'active').length,
    resting: state.coffees.filter(c => c.status === 'resting').length,
    archived: state.coffees.filter(c => c.status === 'archived').length
  };

  // Poslední pokus napříč všemi kávami
  let last = null, lastCoffee = null;
  state.coffees.forEach(c => (c.brews || []).forEach(br => {
    if (!last || String(br.createdAt || '') > String(last.createdAt || '')) { last = br; lastCoffee = c; }
  }));

  let hero;
  if (last && lastCoffee) {
    const rem = Math.max(0, Number(lastCoffee.weightRemaining) || 0);
    const cups = cupsLeft(lastCoffee);
    hero = `
      <section class="card stack-12">
        <div class="row-between">
          <span class="t-body t-bold">Naposledy namleto ${esc(relDay(last.createdAt))}</span>
          <span class="badge">${esc(last.method)}</span>
        </div>
        <h2 class="t-hero-ui">${esc(lastCoffee.name)}</h2>
        ${metaRow([lastCoffee.roastery, lastCoffee.status === 'archived' ? 'v archivu' : 'zbývá ' + fmtG(rem) + ' g, ~' + cups + ' ' + czPlural(cups, 'šálek', 'šálky', 'šálků')])}
        ${brewTiles(last)}
        ${(() => { const sg = suggestNext(last); return sg ? `<p class="t-body t-bold">Příště: ${esc(sg.text)}</p>` : ''; })()}
        <button id="homeRepeatBtn" type="button" class="btn btn-primary btn-full">Uvařit znovu</button>
        <button id="homeNewBrewBtn" type="button" class="btn btn-sec-on-light btn-full">Nový pokus</button>
      </section>`;
  } else {
    hero = `
      <section class="card stack-12">
        <span class="t-body t-bold">Zatím žádný pokus</span>
        <h2 class="t-hero-ui">${state.coffees.length ? 'Zapiš první pokus' : 'Začni první kávou'}</h2>
        ${state.coffees.length
          ? '<button id="homeNewBrewBtn" type="button" class="btn btn-primary btn-full">Nový pokus</button>'
          : '<button id="homeAddCoffeeHeroBtn" type="button" class="btn btn-primary btn-full">Přidat kávu</button>'}
      </section>`;
  }

  const clicks = getCurrentClicks();
  const grinderCard = `
    <section class="card-dark stack-12">
      <div class="row-between">
        <span class="t-body t-bold t-crisp">Mlýnek je teď na</span>
        <span id="homeClicksRev" class="t-mono">${formatClicks(clicks)}</span>
      </div>
      <div class="stepper">
        <button id="homeClicksMinus" type="button" class="stepper-btn" aria-label="Uber klik">-</button>
        <input id="homeClicksInput" type="number" inputmode="numeric" min="1" max="60" class="input t-mono" style="text-align:center;" value="${clicks}" aria-label="Aktuální počet kliků">
        <button id="homeClicksPlus" type="button" class="stepper-btn" aria-label="Přidej klik">+</button>
      </div>
    </section>`;

  return `
    <div class="stack-20">
      ${hero}
      ${grinderCard}

      <div class="seg-bar" data-seg="coffeeTab" style="--n:4;--i:${Math.max(0, ['active', 'resting', 'archived', 'wishlist'].indexOf(state.coffeeTab))}">
        <button type="button" class="seg-btn ${state.coffeeTab === 'active' ? 'active' : ''}" aria-pressed="${state.coffeeTab === 'active'}" data-ctab="active">Mlýnek</button>
        <button type="button" class="seg-btn ${state.coffeeTab === 'resting' ? 'active' : ''}" aria-pressed="${state.coffeeTab === 'resting'}" data-ctab="resting">Odpočívá</button>
        <button type="button" class="seg-btn ${state.coffeeTab === 'archived' ? 'active' : ''}" aria-pressed="${state.coffeeTab === 'archived'}" data-ctab="archived">Archiv</button>
        <button type="button" class="seg-btn ${state.coffeeTab === 'wishlist' ? 'active' : ''}" aria-pressed="${state.coffeeTab === 'wishlist'}" data-ctab="wishlist">Wishlist</button>
      </div>

      <div class="stack-12">
        ${state.coffeeTab === 'wishlist' && list.length > 1 ? `<p class="t-body">Pořadí = priorita. Přetáhni kávu za úchyt vpravo.</p>` : ''}
        ${list.length === 0 ? `
          <div class="card-dark t-body">${state.coffeeTab === 'wishlist' ? 'Wishlist je prázdný. Přidej kávu, kterou chceš zkusit.' : 'V této sekci zatím není žádná káva.'}</div>
        ` : list.map((c, idx) => {
          if (c.status === 'wishlist') {
            return `
              <article class="card stack-8 wish-card" data-wish-id="${esc(c.id)}">
                <div class="row-between">
                  <div class="stack-4 card-click" data-coffee-id="${esc(c.id)}" role="button" tabindex="0" style="min-width:0;flex:1;">
                    <h3 class="t-title truncate">${idx + 1}. ${esc(c.name)}</h3>
                    ${metaRow([c.roastery, c.origin, c.process, c.price ? c.price + ' Kč' : ''])}
                  </div>
                  <button type="button" class="drag-handle" data-drag-handle aria-label="Změnit pořadí: přetáhni, nebo šipky nahoru a dolů">
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8h16M4 16h16"/></svg>
                  </button>
                </div>
                <button type="button" class="btn btn-sec-on-light btn-full" data-bought="${esc(c.id)}">Koupeno</button>
              </article>`;
          }
          const bestR = getBestRating(c);
          const weight = Number(c.weightTotal) || 250;
          const rem = Math.max(0, Number(c.weightRemaining ?? weight));
          const pct = Math.min(100, Math.round((rem / weight) * 100));
          const age = daysSince(c.roastDate);
          let keyVal, meta;
          if (c.status === 'archived') {
            keyVal = bestR !== null ? fmtNum(bestR) : '—';
            meta = [c.roastery, c.process, (c.brews || []).length + ' ' + czPlural((c.brews || []).length, 'pokus', 'pokusy', 'pokusů')];
          } else if (c.status === 'resting') {
            keyVal = age !== null ? age + ' d' : '—';
            meta = [c.roastery, restInfo(c)];
          } else {
            keyVal = fmtG(rem) + ' g';
            meta = [c.roastery, bestR !== null ? 'nejlepší ' + fmtNum(bestR) : 'bez pokusu', age !== null ? age + ' dní od pražení' : ''];
          }

          return `
            <article class="card card-click stack-8" data-coffee-id="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.name)}">
              <div class="row-between">
                <h3 class="t-title truncate" style="min-width:0;">${esc(c.name)}</h3>
                <span class="t-title" style="font-family:var(--font-mono);flex-shrink:0;">${esc(keyVal)}</span>
              </div>
              ${metaRow(meta)}
              ${c.status === 'active' ? `
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              ` : ''}
              ${c.status === 'resting' ? `<button type="button" class="btn btn-sec-on-light btn-full" data-quick-open="${esc(c.id)}">Otevřít balíček</button>` : ''}
            </article>
          `;
        }).join('')}
      </div>

      <button id="homeAddCoffeeBtn" type="button" class="btn btn-sec-on-dark btn-full">Přidat kávu</button>
    </div>
  `;
}

function bindCoffeesView() {
  document.querySelectorAll('[data-ctab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.coffeeTab = btn.dataset.ctab;
      const top = currentRoute();
      if (top) top.subTab = state.coffeeTab;
      render();
    });
  });

  document.querySelectorAll('[data-quick-open]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const c = state.coffees.find(x => x.id === btn.dataset.quickOpen);
      if (c) {
        c.status = 'active';
        saveData();
        showToast('Káva otevřena na mlýnek');
        state.coffeeTab = 'active';
        render();
      }
    });
  });

  document.querySelectorAll('[data-coffee-id]').forEach(card => {
    card.addEventListener('click', () => pushRoute('coffeeDetail', { coffeeId: card.dataset.coffeeId }));
  });

  let last = null, lastCoffee = null;
  state.coffees.forEach(c => (c.brews || []).forEach(br => {
    if (!last || String(br.createdAt || '') > String(last.createdAt || '')) { last = br; lastCoffee = c; }
  }));
  document.getElementById('homeRepeatBtn')?.addEventListener('click', () => {
    if (last) pushRoute('brewForm', { coffeeId: lastCoffee.id, duplicateFrom: last });
  });

  document.getElementById('homeNewBrewBtn')?.addEventListener('click', () => {
    const cur = (lastCoffee && lastCoffee.status === 'active') ? lastCoffee : currentCoffee();
    pushRoute('brewForm', { coffeeId: cur ? cur.id : (state.coffees[0]?.id || '') });
  });

  const clicksInput = document.getElementById('homeClicksInput');
  const showClicks = () => {
    const n = getCurrentClicks();
    if (clicksInput && document.activeElement !== clicksInput) clicksInput.value = n;
    const rev = document.getElementById('homeClicksRev');
    if (rev) rev.textContent = formatClicks(n);
  };
  const bumpClicks = delta => {
    const base = clicksInput && clicksInput.value !== '' ? Number(clicksInput.value) : getCurrentClicks();
    setCurrentClicks(base + delta);
    if (clicksInput) clicksInput.value = getCurrentClicks();
    showClicks();
    popEl(clicksInput);
  };
  document.getElementById('homeClicksMinus')?.addEventListener('click', () => bumpClicks(-1));
  document.getElementById('homeClicksPlus')?.addEventListener('click', () => bumpClicks(1));
  clicksInput?.addEventListener('change', () => { setCurrentClicks(clicksInput.value); showClicks(); });

  document.getElementById('homeAddCoffeeBtn')?.addEventListener('click', () => pushRoute('coffeeForm', { status: state.coffeeTab === 'archived' ? 'resting' : state.coffeeTab }));

  // Wishlist: koupeno -> odpočívá
  document.querySelectorAll('[data-bought]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const c = state.coffees.find(x => x.id === btn.dataset.bought);
      if (!c) return;
      const card = btn.closest('[data-wish-id]');
      if (card) card.classList.add('fly-away'); // káva odletí po oblouku
      setTimeout(() => { markBought(c); render(); }, card ? 240 : 0);
    });
  });

  bindWishlistDrag();
  document.getElementById('homeAddCoffeeHeroBtn')?.addEventListener('click', () => pushRoute('coffeeForm', {}));
}
