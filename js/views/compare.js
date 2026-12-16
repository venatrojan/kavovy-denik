'use strict';

// ==================== 10b. VIEW: POROVNÁNÍ DVOU POKUSŮ ====================
function renderCompareView(coffeeId) {
  const c = state.coffees.find(x => x.id === coffeeId);
  if (!c) return `<div class="card-dark t-body">Káva nebyla nalezena.</div>`;
  const brews = sortedBrews(c);
  const A = brews.find(b => b.id === state.compare.a) || brews[0];
  const B = brews.find(b => b.id === state.compare.b) || brews[1] || brews[0];
  const opt = (b, sel) => `<option value="${esc(b.id)}" ${b.id === sel ? 'selected' : ''}>${esc(relDay(b.createdAt))}, ${esc(b.method)}, ${fmtNum(b.rating)}</option>`;
  const balLbl = b => (BALANCE_MAP[String(b.balance ?? 0)] || BALANCE_MAP['0']).label;
  const time = b => b.timeSec ? (b.method === 'Espresso' ? b.timeSec + ' s' : fmtShortTime(b.timeSec)) : '—';
  const rows = [
    ['Známka', fmtNum(A.rating), fmtNum(B.rating)],
    ['Vyváženost', balLbl(A), balLbl(B)],
    ['Metoda', A.method, B.method],
    ['Kliky', String(A.clicks), String(B.clicks)],
    ['Káva', fmtG(A.dose) + ' g', fmtG(B.dose) + ' g'],
    ['Voda', fmtG(A.water) + ' g', fmtG(B.water) + ' g'],
    ['Poměr', calcRatio(A.dose, A.water).replace('1 : ', '1:'), calcRatio(B.dose, B.water).replace('1 : ', '1:')],
    ['Teplota', A.temp + ' °C', B.temp + ' °C'],
    ['Čas', time(A), time(B)],
    ['Druh vody', A.waterType || '—', B.waterType || '—'],
    ['RDT', A.rdt ? 'ano' : 'ne', B.rdt ? 'ano' : 'ne'],
    ['Tóny', (A.tags || []).join(', ') || '—', (B.tags || []).join(', ') || '—']
  ];
  const diffCount = rows.slice(2).filter(r => r[1] !== r[2]).length;
  const dr = (Number(B.rating) || 0) - (Number(A.rating) || 0);

  return `
    <div class="stack-20">
      <section class="card stack-12">
        <span class="t-body t-bold">${esc(c.name)}</span>
        <div class="t-hero">${dr === 0 ? 'Stejně' : (dr > 0 ? '+' : '−') + fmtNum(Math.abs(dr))}</div>
        <p class="t-body t-bold">${dr === 0 ? 'Oba pokusy mají stejnou známku' : 'B je ' + (dr > 0 ? 'lepší' : 'horší') + ' než A'}, liší se v ${diffCount} ${czPlural(diffCount, 'parametru', 'parametrech', 'parametrech')}</p>
      </section>

      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="cmpA">Pokus A</label>
          <select id="cmpA" class="select">${brews.map(b => opt(b, A.id)).join('')}</select>
        </div>
        <div class="field">
          <label class="field-label" for="cmpB">Pokus B</label>
          <select id="cmpB" class="select">${brews.map(b => opt(b, B.id)).join('')}</select>
        </div>
      </div>

      <section class="card-dark stack-4">
        <div class="cmp-row cmp-head">
          <span></span><span class="t-body t-bold t-crisp">A</span><span class="t-body t-bold t-crisp">B</span>
        </div>
        ${rows.map(r => `
          <div class="cmp-row ${r[1] !== r[2] ? 'cmp-diff' : ''}">
            <span class="t-body">${esc(r[0])}</span>
            <span class="t-body t-bold">${esc(r[1])}</span>
            <span class="t-body t-bold">${esc(r[2])}</span>
          </div>
        `).join('')}
      </section>
      <p class="t-body">Zvýrazněné řádky se liší.</p>
    </div>
  `;
}

function bindCompareView() {
  document.getElementById('cmpA')?.addEventListener('change', e => { state.compare.a = e.target.value; render(); });
  document.getElementById('cmpB')?.addEventListener('change', e => { state.compare.b = e.target.value; render(); });
}
