'use strict';

// ==================== 9. VIEW: COFFEE DETAIL ====================
function markBought(c) {
  c.status = 'resting';
  c.weightRemaining = Number(c.weightTotal) || 250;
  const maxOrder = state.coffees.reduce((m, x) => Math.max(m, Number(x.order) || 0), 0);
  c.order = maxOrder + 1; // nahoru mezi kávy
  delete c.wishRank;
  saveData();
  showToast('Koupeno, přesunuto do Odpočívá');
}

// Přetahování karet ve wishlistu (myš i prst)
function bindWishlistDrag() {
  const container = document.querySelector('[data-wish-id]')?.parentElement;
  if (!container) return;
  container.querySelectorAll('[data-drag-handle]').forEach(handle => {
    // alternativa ke gestu: šipky nahoru/dolů posunou kávu o jedno místo
    handle.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const ids = [...container.querySelectorAll('[data-wish-id]')].map(x => x.dataset.wishId);
      const id = handle.closest('[data-wish-id]').dataset.wishId;
      const i = ids.indexOf(id);
      const j = e.key === 'ArrowUp' ? i - 1 : i + 1;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      ids.forEach((x, k) => { const c = state.coffees.find(y => y.id === x); if (c) c.wishRank = k + 1; });
      saveData();
      render();
      document.querySelector('[data-wish-id="' + id + '"] [data-drag-handle]')?.focus();
    });
    handle.addEventListener('pointerdown', e => {
      e.preventDefault();
      const card = handle.closest('[data-wish-id]');
      card.classList.add('dragging');
      // Posluchače na dokumentu: přesun karty v DOM by jinak zrušil zachycení prstu
      const move = ev => {
        if (ev.pointerId !== e.pointerId) return;
        ev.preventDefault();
        const cards = [...container.querySelectorAll('[data-wish-id]')].filter(x => x !== card);
        const after = cards.find(x => {
          const r = x.getBoundingClientRect();
          return ev.clientY < r.top + r.height / 2;
        });
        if (after) { if (card.nextElementSibling !== after) container.insertBefore(card, after); }
        else if (container.lastElementChild !== card) container.appendChild(card);
        // automatický posun stránky u okraje
        if (ev.clientY < 90) window.scrollBy(0, -12);
        else if (ev.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
      };
      const up = ev => {
        if (ev.pointerId !== e.pointerId) return;
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        card.classList.remove('dragging');
        const ids = [...container.querySelectorAll('[data-wish-id]')].map(x => x.dataset.wishId);
        ids.forEach((id, i) => {
          const c = state.coffees.find(x => x.id === id);
          if (c) c.wishRank = i + 1;
        });
        saveData();
        render();
      };
      document.addEventListener('pointermove', move, { passive: false });
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
    });
  });
}

function renderCoffeeDetailView(coffeeId) {
  const c = state.coffees.find(x => x.id === coffeeId);
  if (!c) return `<div class="card-dark t-body">Káva nebyla nalezena.</div>`;

  const brews = sortedBrews(c);
  const age = daysSince(c.roastDate);
  const weight = Number(c.weightTotal) || 250;
  const rem = Math.max(0, Number(c.weightRemaining ?? weight));
  const pct = Math.min(100, Math.round((rem / weight) * 100));
  const best = getBestRating(c);
  const statusText = c.status === 'active' ? 'Na mlýnku' : c.status === 'resting' ? 'Odpočívá' : c.status === 'wishlist' ? 'Wishlist' : 'Archiv';
  if (c.status === 'wishlist') {
    const rank = state.coffees.filter(x => x.status === 'wishlist').sort((a, b) => (Number(a.wishRank) || 0) - (Number(b.wishRank) || 0)).findIndex(x => x.id === c.id) + 1;
    return `
      <div class="stack-20">
        <section class="card stack-12">
          <div class="row-between">
            <span class="t-body t-bold">Priorita ve wishlistu</span>
            <span class="badge">Wishlist</span>
          </div>
          <h2 class="t-hero-ui">${esc(c.name)}</h2>
          ${metaRow([rank + '. místo', c.price ? c.price + ' Kč' : '', c.weightTotal ? c.weightTotal + ' g' : ''], 't-body t-bold')}
          ${metaRow([c.roastery, c.origin, c.process, c.variety])}
          ${c.notes ? `<p class="t-body">${esc(c.notes)}</p>` : ''}
          <button id="boughtBtn" type="button" class="btn btn-primary btn-full">Koupeno</button>
        </section>
        <div class="grid-2">
          <button id="editCoffeeBtn" type="button" class="btn btn-sec-on-dark">Upravit</button>
          <button id="deleteCoffeeBtn" type="button" class="btn btn-danger">Smazat</button>
        </div>
      </div>`;
  }
  const metaParts = [c.roastery, c.origin, c.process];
  if (c.variety) metaParts.push(c.variety);
  if (age !== null) metaParts.push(age + ' dní od pražení');
  if (c.price) metaParts.push(c.price + ' Kč');
  metaParts.splice(0, metaParts.length, ...metaParts.filter(Boolean));

  return `
    <div class="stack-20">
      <!-- Hero Card: 36px remaining grams, 1 badge, 1 main CTA -->
      <section class="card stack-12">
        <div class="row-between">
          <span class="t-body t-bold">Zbývá z ${weight} g</span>
          <span class="badge">${statusText}</span>
        </div>
        <div class="t-hero">${fmtG(rem)} g</div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        ${c.status === 'resting' && restInfo(c) ? `<p class="t-body t-bold">${esc(restInfo(c))}</p>` : ''}
        ${metaRow([
          c.status === 'active' ? '~' + cupsLeft(c) + ' ' + czPlural(cupsLeft(c), 'šálek', 'šálky', 'šálků') : '',
          best !== null ? 'nejlepší ' + fmtNum(best) + ' / 10' : ''
        ], 't-body t-bold')}
        <h2 class="t-title">${esc(c.name)}</h2>
        ${metaRow(metaParts)}
        ${c.notes ? `<p class="t-body">${esc(c.notes)}</p>` : ''}

        ${c.status === 'resting' ? `
          <button id="openBagBtn" type="button" class="btn btn-primary btn-full">Otevřít balíček</button>
        ` : `
          <button id="detailNewBrewBtn" type="button" class="btn btn-primary btn-full">Nový pokus</button>
        `}
      </section>

      <!-- Secondary Actions -->
      <div class="grid-2">
        ${brews.length > 0
          ? `<button id="repeatLastBtn" type="button" class="btn btn-sec-on-dark">Zopakovat poslední</button>`
          : `<button id="detailNewBrewSecBtn" type="button" class="btn btn-sec-on-dark">Zapsat pokus</button>`
        }
        <button id="openBaristaBtn" type="button" class="btn btn-sec-on-dark">Zeptat se baristy</button>
      </div>
      <div class="grid-2">
        ${brews.length >= 2 ? '<button id="compareBtn" type="button" class="btn btn-sec-on-dark">Porovnat pokusy</button>' : '<button id="copyPromptBtn" type="button" class="btn btn-sec-on-dark">Zkopírovat pro chat</button>'}
        <button id="editCoffeeBtn" type="button" class="btn btn-sec-on-dark">Upravit kávu</button>
      </div>

      <!-- Brews List -->
      <section class="stack-12">
        <h3 class="t-title t-crisp">Pokusy (${brews.length})</h3>
        ${brews.length === 0 ? `
          <div class="card-dark t-body">Zatím žádný zapsaný pokus.</div>
        ` : brews.map(b => {
          const bal = BALANCE_MAP[String(b.balance ?? 0)]?.label || 'Vyvážené';
          return `
            <article class="card stack-12 ${b.id === state.justAddedBrewId ? 'just-added' : ''}">
              <div class="row-between">
                <h4 class="t-title">${esc(b.method)}${b.favorite ? ' vítězný' : ''}</h4>
                <span class="t-body t-bold">${esc(relDay(b.createdAt))}</span>
              </div>
              ${brewTiles(b)}
              ${metaRow([bal, b.waterType ? 'voda ' + b.waterType : ''], 't-body t-bold')}
              ${b.note ? `<p class="t-body">${esc(b.note)}</p>` : ''}
              ${b.tags && b.tags.length ? metaRow(b.tags, 't-body t-bold') : ''}
              <div class="row gap-8" style="padding-top:4px;">
                <button type="button" class="btn btn-link-on-light" data-edit-brew="${esc(b.id)}">Upravit</button>
                <button type="button" class="btn btn-link-on-light" data-dup-brew="${esc(b.id)}">Zopakovat</button>
                <button type="button" class="btn btn-link-on-light" data-del-brew="${esc(b.id)}">Smazat</button>
              </div>
            </article>
          `;
        }).join('')}
      </section>

      <div class="divider"></div>
      <div class="grid-2">
        <button id="toggleArchiveBtn" type="button" class="btn btn-sec-on-dark">${c.status === 'archived' ? 'Vrátit na mlýnek' : 'Archivovat'}</button>
        <button id="deleteCoffeeBtn" type="button" class="btn btn-danger">Smazat kávu</button>
      </div>
    </div>
  `;
}

function bindCoffeeDetailView(coffeeId) {
  state.justAddedBrewId = ''; // animace „naskočení“ jen jednou
  const c = state.coffees.find(x => x.id === coffeeId);
  if (!c) return;

  document.getElementById('boughtBtn')?.addEventListener('click', () => {
    markBought(c);
    render();
  });

  document.getElementById('openBagBtn')?.addEventListener('click', () => {
    c.status = 'active';
    saveData();
    showToast('Káva otevřena na mlýnek');
    render();
  });

  document.getElementById('detailNewBrewBtn')?.addEventListener('click', () => pushRoute('brewForm', { coffeeId: c.id }));
  document.getElementById('detailNewBrewSecBtn')?.addEventListener('click', () => pushRoute('brewForm', { coffeeId: c.id }));

  document.getElementById('repeatLastBtn')?.addEventListener('click', () => {
    const last = sortedBrews(c)[0];
    if (last) pushRoute('brewForm', { coffeeId: c.id, duplicateFrom: last });
  });

  document.getElementById('openBaristaBtn')?.addEventListener('click', () => {
    pushRoute('barista', { coffeeId: c.id });
  });

  document.getElementById('compareBtn')?.addEventListener('click', () => {
    const sb = sortedBrews(c);
    const best = bestBrew(c);
    state.compare = { a: sb[0].id, b: (best && best.id !== sb[0].id) ? best.id : sb[1].id };
    pushRoute('compare', { coffeeId: c.id });
  });

  document.getElementById('copyPromptBtn')?.addEventListener('click', () => {
    const prompt = buildCoffeeContext(c.id) + '\nTady jsou moje poslední pokusy s touhle kávou. Co upravit na příště?';
    copyToClipboard(prompt);
  });

  document.getElementById('editCoffeeBtn')?.addEventListener('click', () => pushRoute('coffeeForm', { coffeeId: c.id }));

  document.getElementById('toggleArchiveBtn')?.addEventListener('click', () => {
    c.status = c.status === 'archived' ? 'active' : 'archived';
    saveData();
    showToast(c.status === 'archived' ? 'Přesunuto do archivu' : 'Vráceno na mlýnek');
    render();
  });

  document.getElementById('deleteCoffeeBtn')?.addEventListener('click', () => {
    openConfirm('Smazat kávu', 'Opravdu chceš smazat ' + c.name + ' včetně všech pokusů?', () => {
      state.coffees = state.coffees.filter(x => x.id !== c.id);
      saveData();
      showToast('Káva smazána');
      goBack();
    });
  });

  document.querySelectorAll('[data-edit-brew]').forEach(btn => {
    btn.addEventListener('click', () => pushRoute('brewForm', { coffeeId: c.id, brewId: btn.dataset.editBrew }));
  });
  document.querySelectorAll('[data-dup-brew]').forEach(btn => {
    btn.addEventListener('click', () => {
      const b = (c.brews || []).find(x => x.id === btn.dataset.dupBrew);
      if (b) pushRoute('brewForm', { coffeeId: c.id, duplicateFrom: b });
    });
  });
  document.querySelectorAll('[data-del-brew]').forEach(btn => {
    btn.addEventListener('click', () => {
      const b = (c.brews || []).find(x => x.id === btn.dataset.delBrew);
      const restore = b && c.status !== 'archived' ? (Number(b.dose) || 0) : 0;
      openConfirm('Smazat pokus', 'Opravdu chceš tento pokus smazat?' + (restore ? ' ' + restore + ' g se vrátí do zbývající kávy.' : ''), () => {
        c.brews = (c.brews || []).filter(x => x.id !== btn.dataset.delBrew);
        if (restore) {
          const total = Number(c.weightTotal) || 250;
          c.weightRemaining = Math.min(total, Math.round(((Number(c.weightRemaining) || 0) + restore) * 10) / 10);
        }
        saveData();
        showToast('Pokus smazán');
        render();
      });
    });
  });
}
