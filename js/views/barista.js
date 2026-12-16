'use strict';

// ==================== 17. VIEW: AI BARISTA ====================
function buildCoffeeContext(coffeeId) {
  const c = state.coffees.find(x => x.id === coffeeId);
  if (!c) return '';
  const age = daysSince(c.roastDate);
  const brews = (c.brews || []).slice(0, 6);
  let out = 'VÝBAVA:\n- ' + EQUIPMENT_DATA.grinder + '\n- ' + EQUIPMENT_DATA.accessories + '\n- Preference: ' + EQUIPMENT_DATA.preferences + '\n- Zásady: ' + EQUIPMENT_DATA.principles.join(' ') + '\n\n';
  out += 'KÁVA:\n- ' + (c.roastery ? c.roastery + ' – ' : '') + c.name + '\n';
  out += '- Původ: ' + (c.origin || 'neuvedeno') + ' | Zpracování: ' + (c.process || 'neuvedeno') + '\n';
  if (age !== null) out += '- Stáří od pražení: ' + age + ' dní\n';
  if (c.notes) out += '- Profil: ' + c.notes + '\n';
  out += '\nPOKUSY (' + brews.length + '):\n';
  if (!brews.length) out += '- Zatím bez pokusů.\n';
  brews.forEach((b, i) => {
    const bal = BALANCE_MAP[String(b.balance ?? 0)]?.label || 'Vyvážené';
    out += (i + 1) + '. ' + b.method + ': ' + b.dose + 'g/' + b.water + 'g, ' + b.clicks + ' kliků (' + formatClicks(b.clicks) + '), ' + b.temp + '°C, čas ' + formatTime(b.timeSec) + ', ' + b.rating + '/10 (' + bal + ')' + (b.waterType ? ', voda ' + b.waterType : '') + '. ' + (b.note || '') + '\n';
  });
  return out;
}

// ---- Chuťový profil spočítaný z hodnocení ----
function cleanProcess(p) {
  const s = String(p || '').trim();
  if (!s || s === 'Filtr') return '';
  return s.replace(/\s*\(.*\)\s*/, '').trim();
}
function countryOf(c) {
  const o = String(c.origin || '').split(/[(,]/)[0].trim();
  if (!o || o === c.process) return '';
  return o;
}
function avgGroups(entries) {
  // entries: [{ key, value }] -> [{ key, avg, n }] seřazené podle průměru
  const m = {};
  entries.forEach(({ key, value }) => {
    if (!key || !Number.isFinite(value)) return;
    if (!m[key]) m[key] = { sum: 0, n: 0 };
    m[key].sum += value; m[key].n++;
  });
  return Object.keys(m).map(k => ({ key: k, avg: m[k].sum / m[k].n, n: m[k].n }))
    .sort((a, b) => b.avg - a.avg || b.n - a.n);
}
function computeProfile() {
  const rated = state.coffees.filter(c => (c.brews || []).length);
  // u káv bereme nejlepší pokus (první pokusy s nevyladěným receptem nezkreslí výsledek)
  const coffeeBest = rated.map(c => ({ c, best: getBestRating(c) }));
  const processes = avgGroups(coffeeBest.map(x => ({ key: cleanProcess(x.c.process), value: x.best })));
  const countries = avgGroups(coffeeBest.map(x => ({ key: countryOf(x.c), value: x.best })));
  const roasteries = avgGroups(coffeeBest.map(x => ({ key: x.c.roastery, value: x.best })));
  const brews = [];
  state.coffees.forEach(c => (c.brews || []).forEach(b => brews.push(b)));
  const methods = avgGroups(brews.map(b => ({ key: b.method, value: Number(b.rating) })));
  // Jen konkrétní tóny u pokusů 8,5+; obecné „Ovocné“ až za konkrétním ovocem
  const tagCount = {};
  brews.filter(b => Number(b.rating) >= 8.5).forEach(b => (b.tags || []).forEach(t => {
    if (TONE_TAGS.includes(t)) tagCount[t] = (tagCount[t] || 0) + 1;
  }));
  const tags = Object.keys(tagCount)
    .sort((a, b) => (a === 'Ovocné') - (b === 'Ovocné') || tagCount[b] - tagCount[a])
    .slice(0, 3)
    .map(t => ({ key: t, n: tagCount[t] }));
  return { processes, countries, roasteries, methods, tags, coffeeCount: rated.length, brewCount: brews.length };
}

function buildJournalContext() {
  const p = computeProfile();
  const fmtList = arr => arr.slice(0, 5).map(x => x.key + ' ' + fmtNum(x.avg) + ' (' + x.n + 'x)').join(', ') || 'zatím nic';
  let out = 'VÝBAVA:\n- ' + EQUIPMENT_DATA.grinder + '\n- ' + EQUIPMENT_DATA.accessories + '\n- Preference: ' + EQUIPMENT_DATA.preferences + '\n\n';
  out += 'CHUŤOVÝ PROFIL (průměr nejlepších hodnocení 1–10):\n';
  out += '- Zpracování: ' + fmtList(p.processes) + '\n';
  out += '- Země: ' + fmtList(p.countries) + '\n';
  out += '- Pražírny: ' + fmtList(p.roasteries) + '\n';
  out += '- Metody: ' + fmtList(p.methods) + '\n';
  out += '- Nejčastější chuťové tóny u pokusů 8,5+: ' + (p.tags.map(t => t.key + ' ' + t.n + 'x').join(', ') || 'zatím nic') + '\n\n';
  out += 'VŠECHNY KÁVY V DENÍKU:\n';
  [...state.coffees].sort((a, b) => (Number(b.order) || 0) - (Number(a.order) || 0)).forEach(c => {
    const best = bestBrew(c);
    const st = c.status === 'active' ? 'na mlýnku' : c.status === 'resting' ? 'odpočívá' : c.status === 'wishlist' ? 'na wishlistu, chce zkusit' : 'archiv';
    out += '- ' + c.name + ' (' + (c.roastery || '?') + '), ' + (c.origin || '?') + ', ' + (c.process || '?') + ', ' + st;
    if (best) out += ', nejlepší ' + best.rating + '/10: ' + best.method + ' ' + best.dose + 'g/' + best.water + 'g, ' + best.clicks + ' kliků, ' + best.temp + '°C';
    if (c.notes) out += '. Profil: ' + c.notes;
    out += '\n';
  });
  out += '\nMlýnek je teď nastavený na ' + getCurrentClicks() + ' kliků.\n';
  return out;
}

function extractAiText(data) {
  if (!data || typeof data !== 'object') return null;

  // 1. Prohledat data.outputs i data.interaction?.outputs (přeskočit thought bloky)
  const outputs = Array.isArray(data.outputs)
    ? data.outputs
    : (Array.isArray(data.interaction?.outputs) ? data.interaction.outputs : null);

  if (outputs) {
    const texts = [];
    for (const item of outputs) {
      if (!item || typeof item !== 'object') continue;
      if (item.type === 'thought' || item.type === 'thinking' || item.thought === true) continue;

      if (typeof item.text === 'string' && item.text.trim()) {
        texts.push(item.text.trim());
      }
      if (typeof item.content === 'string' && item.content.trim()) {
        texts.push(item.content.trim());
      } else if (Array.isArray(item.content)) {
        for (const sub of item.content) {
          if (!sub || sub.thought === true || sub.type === 'thought') continue;
          if (typeof sub === 'string' && sub.trim()) texts.push(sub.trim());
          else if (typeof sub.text === 'string' && sub.text.trim()) texts.push(sub.text.trim());
        }
      } else if (item.content && Array.isArray(item.content.parts)) {
        for (const p of item.content.parts) {
          if (p && !p.thought && typeof p.text === 'string' && p.text.trim()) texts.push(p.text.trim());
        }
      }
      if (Array.isArray(item.parts)) {
        for (const p of item.parts) {
          if (p && !p.thought && typeof p.text === 'string' && p.text.trim()) texts.push(p.text.trim());
        }
      }
    }
    if (texts.length) return texts.join('\n\n');
  }

  // 2. Prohledat data.candidates (generateContent formát, bez p.thought)
  if (Array.isArray(data.candidates)) {
    const texts = [];
    for (const cand of data.candidates) {
      const parts = cand?.content?.parts;
      if (Array.isArray(parts)) {
        for (const p of parts) {
          if (p && !p.thought && typeof p.text === 'string' && p.text.trim()) {
            texts.push(p.text.trim());
          }
        }
      }
    }
    if (texts.length) return texts.join('\n\n');
  }

  // 3. Zkontrolovat přímá pole output, text, response, message
  const directFields = [data.output, data.text, data.response, data.message];
  for (const f of directFields) {
    if (typeof f === 'string' && f.trim()) return f.trim();
    if (f && typeof f === 'object' && typeof f.text === 'string' && f.text.trim()) return f.text.trim();
  }

  // 4. Rekurzivní průchod jako poslední záchrana (mimo thought/thinking/usage/metadata)
  const collected = [];
  const skipKeys = new Set(['thought', 'thinking', 'usage', 'metadata', 'usageMetadata', 'thoughtSignature']);
  function walk(node, depth) {
    if (!node || depth > 8) return;
    if (Array.isArray(node)) {
      node.forEach(el => walk(el, depth + 1));
      return;
    }
    if (typeof node === 'object') {
      if (node.type === 'thought' || node.type === 'thinking' || node.thought === true) return;
      for (const k of Object.keys(node)) {
        if (skipKeys.has(k)) continue;
        const val = node[k];
        if ((k === 'text' || k === 'content') && typeof val === 'string' && val.trim()) {
          collected.push(val.trim());
        } else if (val && typeof val === 'object') {
          walk(val, depth + 1);
        }
      }
    }
  }
  walk(data, 0);
  if (collected.length) return [...new Set(collected)].join('\n\n');

  return null;
}

function baristaQuickQuestions(coffeeId) {
  if (coffeeId) return ['Jak ji udělat příště?', 'Kolik kliků zkusit?', 'Hodí se do termosky?'];
  return ['Co koupit příště?', 'Jaký styl kávy mi sedí nejvíc?', 'Kterou pražírnu zkusit?'];
}

function profileRows(title, arr, unit) {
  if (!arr.length) return '';
  return `
    <section class="card-dark stack-8">
      <h3 class="t-title t-crisp">${esc(title)}</h3>
      ${arr.slice(0, 4).map(x => `
        <div class="row-between">
          <span class="t-body truncate" style="min-width:0;">${esc(x.key)} <span style="opacity:0.7;">(${x.n} ${unit(x.n)})</span></span>
          <span class="t-mono t-bold t-crisp" style="flex-shrink:0;">${fmtNum(x.avg)}</span>
        </div>
      `).join('')}
    </section>`;
}

function renderBaristaView(coffeeId) {
  const c = coffeeId ? state.coffees.find(x => x.id === coffeeId) : null;
  let top = '';
  let details = '';

  if (c) {
    const best = getBestRating(c);
    top = `
      <section class="card stack-8">
        <span class="t-body t-bold">Ptáš se na kávu</span>
        <h2 class="t-hero-ui">${esc(c.name)}</h2>
        ${metaRow([c.roastery, c.process, best !== null ? 'nejlepší ' + fmtNum(best) : 'bez pokusu'])}
        <button id="baristaCopyCtxBtn" type="button" class="btn btn-link-on-light">Zkopírovat pro jiný chat</button>
      </section>`;
  } else {
    const p = computeProfile();
    const kavy = n => czPlural(n, 'káva', 'kávy', 'káv');
    top = `
      ${!p.processes.length ? '<div class="card-dark t-body">Zapiš pár pokusů a profil se sám spočítá.</div>' : ''}

      ${profileRows('Zpracování', p.processes, kavy)}
      ${profileRows('Země', p.countries, kavy)}
      ${profileRows('Pražírny', p.roasteries, kavy)}
      ${profileRows('Metody', p.methods, n => czPlural(n, 'pokus', 'pokusy', 'pokusů'))}`;
  }

  return `
    <div class="stack-16">
      ${top}

      <h3 class="t-title t-crisp" style="padding-top:8px;">Zeptej se baristy</h3>
      ${!state.settings.geminiApiKey ? `<div class="card-dark t-body">Chat potřebuje Gemini API klíč, vlož ho v Nastavení (ozubené kolo vpravo nahoře).</div>` : ''}

      ${state.baristaMessages.length ? `
        <div class="chat-list" aria-live="polite">
          ${state.baristaMessages.map(m => `
            <div class="chat-bubble ${m.role === 'user' ? 'chat-user' : 'chat-model'}">${esc(m.text)}</div>
          `).join('')}
          ${state.baristaLoading ? '<div class="chat-bubble chat-model" aria-label="Barista píše"><span class="typing"><span></span><span></span><span></span></span></div>' : ''}
        </div>` : ''}

      <div class="row-wrap">
        ${baristaQuickQuestions(coffeeId).map(q => `
          <button type="button" class="btn btn-sec-on-dark" data-quick-q="${esc(q)}" ${state.baristaLoading ? 'disabled' : ''}>${esc(q)}</button>
        `).join('')}
      </div>

      <form id="baristaForm" class="stack-12">
        <input id="baristaInput" type="text" class="input" aria-label="Dotaz pro baristu" placeholder="${c ? 'Zeptej se na mletí, teplotu, recept…' : 'Co koupit, jaký styl, pražírna…'}">
        <button id="baristaSendBtn" type="submit" class="btn btn-primary btn-full" ${state.baristaLoading ? 'disabled' : ''}>${state.baristaLoading ? 'Barista přemýšlí…' : 'Odeslat dotaz'}</button>
      </form>

    </div>
  `;
}

async function callInteractionsEndpoint(model, apiKey, fullPrompt) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({ model, input: fullPrompt })
  });
  return res;
}

async function callGenerateContentEndpoint(model, apiKey, fullPrompt) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: fullPrompt }] }]
    })
  });
  return res;
}

async function readApiError(res) {
  let errMsg = res.statusText || 'Neznámá chyba';
  try {
    const errJson = await res.json();
    errMsg = errJson?.error?.message || errJson?.message || errMsg;
  } catch (e) {}
  return 'Chyba ' + res.status + ': ' + errMsg;
}

async function sendBaristaQuestion(coffeeId, text) {
  if (!text.trim() || state.baristaLoading) return;
  state.baristaMessages.push({ role: 'user', text: text.trim() });

  if (!state.settings.geminiApiKey) {
    state.baristaMessages.push({ role: 'model', text: 'Nejdřív vlož Gemini API klíč v Nastavení.' });
    render();
    return;
  }

  state.baristaLoading = true;
  render();
  document.querySelector('.typing')?.scrollIntoView({ block: 'center', behavior: 'smooth' });

  const apiKey = state.settings.geminiApiKey.trim();
  const primaryModel = (state.settings.geminiModel || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const historyStr = state.baristaMessages.slice(-6).map(m => (m.role === 'user' ? 'Uživatel: ' : 'Barista: ') + m.text).join('\n');
  const focus = coffeeId ? ('OTÁZKA SE TÝKÁ TÉTO KÁVY:\n' + buildCoffeeContext(coffeeId) + '\n') : '';
  const fullPrompt = 'Jsi český specialista na výběrovou kávu a osobní barista uživatele. Odpovídej stručně, věcně, česky a bez emoji. Doporučení opírej o jeho hodnocení v deníku.\n\n' +
    focus + buildJournalContext() + '\nKONVERZACE:\n' + historyStr;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fallbacks = GEMINI_MODELS.map(m => m.id).filter(m => m !== primaryModel);

  try {
    let usedModel = primaryModel;
    let res = await callInteractionsEndpoint(usedModel, apiKey, fullPrompt);

    // Retry jednou po 1,2 s při 503 / 429
    if (res.status === 503 || res.status === 429) {
      await sleep(1200);
      res = await callInteractionsEndpoint(usedModel, apiKey, fullPrompt);
    }

    // Automatický fallback na méně vytížené modely při přetrvávajícím 503 / 429
    if (res.status === 503 || res.status === 429) {
      for (const fbModel of fallbacks) {
        const fbRes = await callInteractionsEndpoint(fbModel, apiKey, fullPrompt);
        if (fbRes.ok || (fbRes.status !== 503 && fbRes.status !== 429)) {
          res = fbRes;
          usedModel = fbModel;
          break;
        }
      }
    }

    // Fallback na generateContent při 404 na starším AIza klíči
    if (res.status === 404 && apiKey.startsWith('AIza')) {
      res = await callGenerateContentEndpoint(usedModel, apiKey, fullPrompt);
    }

    if (!res.ok) {
      const errText = await readApiError(res);
      state.baristaMessages.push({ role: 'model', text: errText });
    } else {
      const data = await res.json();
      const reply = extractAiText(data);
      if (reply) {
        const note = usedModel !== primaryModel ? ('\n\n[Použit záložní model: ' + usedModel + ']') : '';
        state.baristaMessages.push({ role: 'model', text: reply + note });
      } else {
        state.baristaMessages.push({
          role: 'model',
          text: 'Neočekávaný formát odpovědi z API: ' + JSON.stringify(data).slice(0, 400)
        });
      }
    }
  } catch (err) {
    state.baristaMessages.push({ role: 'model', text: 'Chyba spojení: ' + (err.message || err) });
  } finally {
    state.baristaLoading = false;
    render();
    document.getElementById('baristaForm')?.scrollIntoView({ block: 'end' });
  }
}

function bindBaristaView(coffeeId) {
  document.getElementById('baristaCopyCtxBtn')?.addEventListener('click', () => {
    const prompt = buildCoffeeContext(coffeeId) + '\nTady jsou moje poslední pokusy s touhle kávou. Co upravit na příště?';
    copyToClipboard(prompt);
  });
  document.querySelectorAll('[data-quick-q]').forEach(btn => {
    btn.addEventListener('click', () => sendBaristaQuestion(coffeeId, btn.dataset.quickQ));
  });
  document.getElementById('baristaForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const inp = document.getElementById('baristaInput');
    if (inp && inp.value.trim()) {
      const q = inp.value.trim();
      inp.value = '';
      sendBaristaQuestion(coffeeId, q);
    }
  });
}
