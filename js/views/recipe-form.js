'use strict';

// ==================== 14. VIEW: RECIPE FORM ====================
function renderRecipeFormView(recipeId) {
  const r = recipeId ? state.recipes.find(x => x.id === recipeId) : null;
  const v = r || {
    name: '', shortName: '', method: 'V60', dose: 16, water: 250, temp: 95, clicks: 18,
    targetTime: '2:30', isThermos: false,
    steps: [{ timeSec: 0, targetG: 50, text: '0:00 Bloom 50 g' }]
  };
  const stepsText = (v.steps || []).map(s => formatTime(s.timeSec) + ' | ' + s.targetG + ' | ' + s.text).join('\n');

  return `
    <form id="recipeFormEl" class="stack-16">
      <div class="field">
        <label class="field-label" for="rfName">Název receptu</label>
        <input id="rfName" type="text" required class="input" value="${esc(v.name)}">
      </div>
      <div class="field">
        <label class="field-label" for="rfShort">Krátký název (do formuláře)</label>
        <input id="rfShort" type="text" class="input" value="${esc(v.shortName || '')}" placeholder="např. V60 5nálev…">
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="rfMethod">Metoda</label>
          <select id="rfMethod" class="select">
            ${['V60', 'Termoska', 'Espresso', 'Cold Brew'].map(m =>
              `<option value="${m}" ${v.method === m ? 'selected' : ''}>${m}</option>`
            ).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="rfTarget">Cílový čas</label>
          <input id="rfTarget" type="text" class="input t-mono" value="${esc(v.targetTime)}">
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="rfDose">Káva (g)</label>
          <input id="rfDose" inputmode="decimal" type="number" step="0.5" class="input t-mono" value="${v.dose}">
        </div>
        <div class="field">
          <label class="field-label" for="rfWater">Voda (g)</label>
          <input id="rfWater" inputmode="decimal" type="number" step="1" class="input t-mono" value="${v.water}">
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="rfClicks">Kliky (Timemore)</label>
          <input id="rfClicks" inputmode="numeric" type="number" min="1" class="input t-mono" value="${v.clicks}">
        </div>
        <div class="field">
          <label class="field-label" for="rfTemp">Teplota (°C)</label>
          <input id="rfTemp" inputmode="numeric" type="number" min="0" max="100" class="input t-mono" value="${v.temp}">
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="rfSteps">Kroky (řádek: MM:SS | gramy | popis)</label>
        <textarea id="rfSteps" class="textarea t-mono" style="min-height:140px;">${esc(stepsText)}</textarea>
      </div>
      <button type="submit" class="btn btn-primary btn-full">Uložit recept</button>
    </form>
  `;
}

function bindRecipeFormView(recipeId) {
  state.formInitial = formSnapshot(); // pro hlídání neuložených změn
  document.getElementById('recipeFormEl')?.addEventListener('submit', e => {
    e.preventDefault();
    state.formInitial = null; // ukládá se, nic se neztratí
    const existing = recipeId ? state.recipes.find(x => x.id === recipeId) : null;
    const method = document.getElementById('rfMethod').value;
    const lines = document.getElementById('rfSteps').value.split('\n').map(l => l.trim()).filter(Boolean);
    // Postelův zákon: přijme „0:40 | 150 | Dolít“ i „0:40 150 g Dolít“ nebo „0:40 - 150 - Dolít“
    const steps = lines.map(line => {
      if (line.includes('|')) {
        const parts = line.split('|').map(p => p.trim());
        return { timeSec: parseTimeInput(parts[0] || '0'), targetG: parseInt(parts[1], 10) || 0, text: parts[2] || line };
      }
      const m = line.match(/^(\d+[:.,]\d{1,2}|\d+\s*s)\s*[-–]?\s*(\d+)\s*g?\s*[-–]?\s*(.*)$/i);
      if (m) {
        const t = parseTimeInput(m[1]);
        return { timeSec: t, targetG: parseInt(m[2], 10) || 0, text: m[3] ? (formatTime(t).replace(/^0/, '') + ' ' + m[3]) : line };
      }
      return { timeSec: parseTimeInput(line.split(' ')[0]), targetG: 0, text: line };
    });
    const name = document.getElementById('rfName').value.trim();
    const item = {
      id: existing ? existing.id : genId('rec'),
      name,
      shortName: document.getElementById('rfShort').value.trim() || name.slice(0, 22),
      method,
      dose: Number(document.getElementById('rfDose').value) || 16,
      water: Number(document.getElementById('rfWater').value) || 250,
      clicks: Number(document.getElementById('rfClicks').value) || 18,
      temp: Number(document.getElementById('rfTemp').value) || 95,
      targetTime: document.getElementById('rfTarget').value.trim(),
      isThermos: method === 'Termoska',
      steps
    };
    if (existing) Object.assign(existing, item);
    else state.recipes.push(item);
    saveData();
    showToast(existing ? 'Recept upraven' : 'Recept přidán');
    goBack();
  });
}
