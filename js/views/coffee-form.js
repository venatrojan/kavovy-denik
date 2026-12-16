'use strict';

// ==================== 11. VIEW: COFFEE FORM ====================
function renderCoffeeFormView(coffeeId, defaultStatus) {
  const c = coffeeId ? state.coffees.find(x => x.id === coffeeId) : null;
  const st = defaultStatus || 'resting';
  const v = c || {
    name: '', roastery: '', origin: '', process: 'Natural', variety: '',
    roastDate: st === 'wishlist' ? '' : new Date().toISOString().slice(0, 10),
    weightTotal: 250, weightRemaining: 250, price: '', status: st, restDays: 10, notes: ''
  };

  return `
    <form id="coffeeFormEl" class="stack-16">
      <div class="field">
        <label class="field-label" for="cfName">Název kávy</label>
        <input id="cfName" type="text" required class="input" value="${esc(v.name)}" placeholder="např. Etiopie CRUSH 3.0…">
      </div>
      <div class="field">
        <label class="field-label" for="cfRoastery">Pražírna</label>
        <input id="cfRoastery" type="text" class="input" value="${esc(v.roastery)}" placeholder="např. Doubleshot…">
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="cfOrigin">Původ</label>
          <input id="cfOrigin" type="text" class="input" value="${esc(v.origin)}" placeholder="např. Etiopie…">
        </div>
        <div class="field">
          <label class="field-label" for="cfProcess">Zpracování</label>
          <select id="cfProcess" class="select">
            ${['Natural', 'Promytá (washed)', 'Koferment', 'Honey', 'Anaerobní', 'Filtr'].map(p =>
              `<option value="${p}" ${v.process === p ? 'selected' : ''}>${p}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="cfVariety">Odrůda</label>
          <input id="cfVariety" type="text" class="input" value="${esc(v.variety)}">
        </div>
        <div class="field">
          <label class="field-label" for="cfRoastDate">Datum pražení</label>
          <input id="cfRoastDate" type="date" class="input" value="${esc(v.roastDate)}">
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="cfWeight">Balení (g)</label>
          <input id="cfWeight" inputmode="numeric" type="number" min="1" class="input t-mono" value="${v.weightTotal}">
        </div>
        <div class="field">
          <label class="field-label" for="cfRemaining">Zbývá (g)</label>
          <input id="cfRemaining" inputmode="decimal" type="number" min="0" class="input t-mono" value="${v.weightRemaining}">
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="cfPrice">Cena (Kč)</label>
          <input id="cfPrice" inputmode="numeric" type="number" min="0" class="input t-mono" value="${v.price || ''}">
        </div>
        <div class="field">
          <label class="field-label" for="cfStatus">Stav</label>
          <select id="cfStatus" class="select">
            <option value="active" ${v.status === 'active' ? 'selected' : ''}>Na mlýnku</option>
            <option value="resting" ${v.status === 'resting' ? 'selected' : ''}>Odpočívá</option>
            <option value="archived" ${v.status === 'archived' ? 'selected' : ''}>Archiv</option>
            <option value="wishlist" ${v.status === 'wishlist' ? 'selected' : ''}>Wishlist</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="cfRestDays">Odpočinek po pražení (dní)</label>
        <input id="cfRestDays" inputmode="numeric" type="number" min="0" max="60" class="input t-mono" value="${v.restDays ?? 10}">
      </div>
      <div class="field">
        <label class="field-label" for="cfNotes">Chuťový profil a poznámky</label>
        <textarea id="cfNotes" class="textarea">${esc(v.notes)}</textarea>
      </div>
      <button type="submit" class="btn btn-primary btn-full">Uložit kávu</button>
    </form>
  `;
}

function bindCoffeeFormView(coffeeId) {
  state.formInitial = formSnapshot(); // pro hlídání neuložených změn
  const wInp = document.getElementById('cfWeight');
  const rInp = document.getElementById('cfRemaining');
  if (!coffeeId && wInp && rInp) {
    wInp.addEventListener('input', () => { rInp.value = wInp.value; });
  }

  document.getElementById('coffeeFormEl')?.addEventListener('submit', e => {
    e.preventDefault();
    state.formInitial = null; // ukládá se, nic se neztratí
    const existing = coffeeId ? state.coffees.find(x => x.id === coffeeId) : null;
    const maxOrder = state.coffees.reduce((m, c) => Math.max(m, Number(c.order) || 0), 0);
    const item = {
      id: existing ? existing.id : genId('coffee'),
      order: existing ? (existing.order || 0) : maxOrder + 1,
      name: document.getElementById('cfName').value.trim(),
      roastery: document.getElementById('cfRoastery').value.trim(),
      origin: document.getElementById('cfOrigin').value.trim(),
      process: document.getElementById('cfProcess').value,
      variety: document.getElementById('cfVariety').value.trim(),
      roastDate: document.getElementById('cfRoastDate').value,
      weightTotal: Number(document.getElementById('cfWeight').value) || 250,
      weightRemaining: Number(document.getElementById('cfRemaining').value) || 0,
      price: Number(document.getElementById('cfPrice').value) || 0,
      status: document.getElementById('cfStatus').value,
      restDays: Math.max(0, Number(document.getElementById('cfRestDays').value) || 0),
      notes: document.getElementById('cfNotes').value.trim(),
      brews: existing ? (existing.brews || []) : []
    };
    // Nová položka wishlistu jde na konec (nejnižší priorita)
    if (item.status === 'wishlist' && !(existing && existing.status === 'wishlist')) {
      item.wishRank = state.coffees.filter(x => x.status === 'wishlist').reduce((m, x) => Math.max(m, Number(x.wishRank) || 0), 0) + 1;
    }
    if (existing) Object.assign(existing, item);
    else state.coffees.unshift(item);
    saveData();
    showToast(existing ? 'Káva upravena' : 'Káva přidána');
    goBack();
  });
}
