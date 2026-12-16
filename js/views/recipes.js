'use strict';

// ==================== 12. VIEW: RECIPES ====================
function renderRecipesView() {
  return `
    <div class="stack-20">
      <section class="card stack-12">
        <span class="t-body t-bold">Uložené recepty</span>
        <div class="t-hero">${state.recipes.length}</div>
        <button id="addRecipeBtn" type="button" class="btn btn-primary btn-full">Nový recept</button>
      </section>

      <div class="stack-12">
        ${recipesByUse().map(r => `
          <article class="card stack-12">
            <div class="t-hero">${r.dose} g / ${r.water} g</div>
            <h2 class="t-title">${esc(r.name)}</h2>
            ${metaRow([r.method, r.clicks + ' kliků', r.temp + ' °C', r.targetTime ? 'cíl ' + r.targetTime : ''], 't-body t-bold')}
            <div class="grid-2">
              <button type="button" class="btn btn-sec-on-light" data-open-stopwatch="${esc(r.id)}">Stopky</button>
              <button type="button" class="btn btn-link-on-light" data-use-recipe="${esc(r.id)}">Použít do pokusu</button>
            </div>
          </article>
        `).join('')}
      </div>
    </div>
  `;
}

function bindRecipesView() {
  document.getElementById('addRecipeBtn')?.addEventListener('click', () => pushRoute('recipeForm', {}));
  document.querySelectorAll('[data-open-stopwatch]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.recipeTimerSec = 0;
      state.recipeTimerRunning = false;
      pushRoute('recipeDetail', { recipeId: btn.dataset.openStopwatch });
    });
  });
  document.querySelectorAll('[data-use-recipe]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = state.recipes.find(x => x.id === btn.dataset.useRecipe);
      const activeCoffee = currentCoffee() || state.coffees[0];
      if (r) {
        pushRoute('brewForm', {
          coffeeId: activeCoffee ? activeCoffee.id : '',
          fromRecipe: r,
          measuredSec: 0
        });
      }
    });
  });
}
