'use strict';

// ==================== 15. VIEW: STATS ====================
function periodInfo(period) {
  const now = new Date();
  if (period === 'year') {
    const y = now.getFullYear();
    return { label: 'v roce ' + y, test: d => d.getFullYear() === y };
  }
  if (period === 'month') {
    const m = now.toLocaleDateString('cs-CZ', { month: 'long' });
    return { label: 'v měsíci ' + m, test: d => d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() };
  }
  return { label: 'celkem', test: () => true };
}

function topBy(items, keyFn) {
  const m = {};
  items.forEach(x => { const k = keyFn(x); if (k) m[k] = (m[k] || 0) + 1; });
  const k = Object.keys(m).sort((a, b) => m[b] - m[a])[0];
  return k ? { key: k, n: m[k] } : null;
}

function renderStatsView() {
  const period = state.statsPeriod || 'year';
  const pi = periodInfo(period);
  const now = new Date();
  const monthName = now.toLocaleDateString('cs-CZ', { month: 'long' });

  const brews = [];
  state.coffees.forEach(c => (c.brews || []).forEach(b => {
    const d = new Date(b.createdAt || 0);
    if (!isNaN(d.getTime()) && pi.test(d)) brews.push({ b, c });
  }));

  const seg = `
    <div class="seg-bar" data-seg="statsPeriod" style="--n:3;--i:${Math.max(0, ['all', 'year', 'month'].indexOf(period))}">
      <button type="button" class="seg-btn ${period === 'all' ? 'active' : ''}" aria-pressed="${period === 'all'}" data-period="all">Celkem</button>
      <button type="button" class="seg-btn ${period === 'year' ? 'active' : ''}" aria-pressed="${period === 'year'}" data-period="year">${now.getFullYear()}</button>
      <button type="button" class="seg-btn ${period === 'month' ? 'active' : ''}" aria-pressed="${period === 'month'}" data-period="month">${monthName.charAt(0).toUpperCase() + monthName.slice(1)}</button>
    </div>`;

  if (!brews.length) {
    return `<div class="stack-20">${seg}<div class="card-dark t-body">V tomhle období zatím žádný pokus.</div></div>`;
  }

  const cups = brews.length;
  // Dopité balíčky (zbývá 0 g) se počítají celé, i když nejsou zapsané všechny šálky.
  // Nezapsané gramy patří do období posledního pokusu s tou kávou.
  let extraGrams = 0, extraCost = 0, extraCups = 0;
  state.coffees.forEach(c => {
    const total = Number(c.weightTotal) || 0;
    const all = c.brews || [];
    if (!all.length || !total || (Number(c.weightRemaining) || 0) > 0) return;
    const logged = all.reduce((sum, b) => sum + (Number(b.dose) || 0), 0);
    const missing = total - logged;
    if (missing <= 0) return;
    const lastAt = all.map(b => String(b.createdAt || '')).sort().pop();
    const d = new Date(lastAt);
    if (isNaN(d.getTime()) || !pi.test(d)) return;
    extraGrams += missing;
    // odhad nezapsaných šálků podle průměrné dávky u téhle kávy
    const avgDose = logged / all.length || 16;
    extraCups += Math.round(missing / avgDose);
    if (Number(c.price) > 0) extraCost += missing * c.price / total;
  });
  const grams = brews.reduce((sum, x) => sum + (Number(x.b.dose) || 0), 0) + extraGrams;
  const avg = brews.reduce((sum, x) => sum + (Number(x.b.rating) || 0), 0) / cups;
  const priced = brews.filter(x => Number(x.c.price) > 0 && Number(x.c.weightTotal) > 0);
  const loggedCost = priced.reduce((sum, x) => sum + (Number(x.b.dose) || 0) * x.c.price / x.c.weightTotal, 0);
  const cost = loggedCost + extraCost;
  // cena šálku = vypitá káva / všechny šálky (i odhadnuté)
  const totalCups = cups + extraCups;
  const cupCost = cost > 0 ? cost / totalCups : null;
  const coffeeIds = [...new Set(brews.map(x => x.c.id))];
  const unpriced = coffeeIds.filter(id => { const c = state.coffees.find(x => x.id === id); return !(Number(c.price) > 0); }).length;
  const caffeineG = grams * 10 / 1000;

  const bestX = brews.reduce((best, x) => {
    if (!best) return x;
    const d = (Number(x.b.rating) || 0) - (Number(best.b.rating) || 0);
    return d > 0 || (d === 0 && String(x.b.createdAt) > String(best.b.createdAt)) ? x : best;
  }, null);
  const topRoastery = topBy(brews, x => x.c.roastery);
  const topMethod = topBy(brews, x => x.b.method);
  const topCoffee = topBy(brews, x => x.c.name);

  const ranked = coffeeIds.map(id => {
    const c = state.coffees.find(x => x.id === id);
    const own = brews.filter(x => x.c.id === id);
    return { coffee: c, best: Math.max(...own.map(x => Number(x.b.rating) || 0)), count: own.length };
  }).sort((a, b) => b.best - a.best);

  const n = (v, one, few, many) => v + ' ' + czPlural(v, one, few, many);

  return `
    <div class="stack-20">
      ${seg}

      <section class="card stack-12">
        <span class="t-body t-bold">Uvařeno ${esc(pi.label)}</span>
        <div class="t-hero">${n(totalCups, 'šálek', 'šálky', 'šálků')}</div>
        ${tilesHtml([
          ['Průměr', fmtNum(avg)],
          grams >= 1000 ? ['Káva kg', fmtNum(grams / 1000)] : ['Káva g', String(Math.round(grams))],
          ['Druhů', String(coffeeIds.length)],
          ['Útrata Kč', cost > 0 ? Math.round(cost).toLocaleString('cs-CZ') : '—'],
          ['Šálek Kč', cupCost !== null ? String(Math.round(cupCost)) : '—'],
          ['Kofein g', fmtNum(caffeineG)]
        ])}
        ${extraCups ? `<p class="t-body">Z toho ${cups} zapsaných a ~${extraCups} odhadem z dopitých balíčků (${Math.round(extraGrams)} g podle průměrné dávky u každé kávy). Průměrná známka je jen ze zapsaných.</p>` : ''}
        ${unpriced ? `<p class="t-body">Cena chybí u ${n(unpriced, 'kávy', 'káv', 'káv')}, do útraty se nepočítá. Doplníš ji přes Upravit kávu.</p>` : ''}
      </section>

      <section class="card-dark stack-12">
        <h2 class="t-title t-crisp">Nejlepší pokus</h2>
        <div class="row-between">
          <span class="t-body t-bold t-crisp truncate" style="min-width:0;">${esc(bestX.c.name)}</span>
          <span class="t-body" style="flex-shrink:0;">${esc(relDay(bestX.b.createdAt))}</span>
        </div>
        ${brewTiles(bestX.b)}
      </section>

      <section class="card-dark stack-8">
        <h2 class="t-title t-crisp">Nejčastěji</h2>
        ${[['Káva', topCoffee], ['Pražírna', topRoastery], ['Metoda', topMethod]].filter(x => x[1]).map(([label, t]) => `
          <div class="row-between">
            <span class="t-body">${label}</span>
            <span class="t-body t-bold t-crisp truncate" style="min-width:0;text-align:right;">${esc(t.key)} <span class="t-mono">${t.n}×</span></span>
          </div>`).join('')}
      </section>

      <section class="stack-12">
        <h2 class="t-title t-crisp">Nejlépe hodnocené kávy</h2>
        ${ranked.map((item, idx) => `
          <article class="card card-click row-between" data-stat-coffee="${esc(item.coffee.id)}" role="button" tabindex="0">
            <div class="stack-4" style="min-width:0;">
              <h3 class="t-title truncate">${idx + 1}. ${esc(item.coffee.name)}</h3>
              ${metaRow([item.coffee.roastery, n(item.count, 'pokus', 'pokusy', 'pokusů')])}
            </div>
            <span class="t-mono-title" style="flex-shrink:0;">${fmtNum(item.best)}</span>
          </article>
        `).join('')}
      </section>
    </div>
  `;
}

function bindStatsView() {
  document.querySelectorAll('[data-period]').forEach(btn => {
    btn.addEventListener('click', () => { state.statsPeriod = btn.dataset.period; render(); });
  });
  document.querySelectorAll('[data-stat-coffee]').forEach(el => {
    el.addEventListener('click', () => pushRoute('coffeeDetail', { coffeeId: el.dataset.statCoffee }));
  });
}
