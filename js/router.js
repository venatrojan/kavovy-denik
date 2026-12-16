'use strict';

// ==================== 7. RENDER ROUTER ====================
function render() {
  const route = currentRoute();
  const isRoot = ROOT_VIEWS.includes(route.view) && navStack.length === 1;

  document.getElementById('backBtn').classList.toggle('hidden', isRoot);
  document.getElementById('settingsBtn').classList.toggle('hidden', route.view === 'settings');
  document.getElementById('bottomNav').classList.toggle('hidden', !isRoot);
  document.getElementById('appMain').classList.toggle('no-nav', !isRoot);

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.root === route.view);
    if (btn.dataset.root === route.view) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  const titles = {
    coffees: 'Kávový Deník',
    coffeeDetail: 'Detail kávy',
    brewForm: route.params?.brewId ? 'Upravit pokus' : 'Nový pokus',
    coffeeForm: route.params?.coffeeId ? 'Upravit kávu' : (route.params?.status === 'wishlist' ? 'Do wishlistu' : 'Nová káva'),
    recipes: 'Recepty',
    recipeDetail: 'Stopky a postup',
    recipeForm: route.params?.recipeId ? 'Upravit recept' : 'Nový recept',
    stats: 'Přehled',
    compare: 'Porovnání',
    barista: route.params?.coffeeId ? 'Barista' : 'Profil',
    settings: 'Nastavení'
  };
  document.getElementById('headerTitle').textContent = titles[route.view] || 'Kávový Deník';

  const root = document.getElementById('viewRoot');
  // Animace jen při změně obrazovky, ne při každém překreslení
  const screenKey = navStack.length + ':' + route.view + ':' + JSON.stringify(route.params || {}).slice(0, 200);
  const changed = screenKey !== render._lastKey;
  render._lastKey = screenKey;
  root.classList.remove('view-enter-push', 'view-enter-pop', 'view-enter-fade');
  switch (route.view) {
    case 'coffees':      root.innerHTML = renderCoffeesView(); bindCoffeesView(); break;
    case 'coffeeDetail': root.innerHTML = renderCoffeeDetailView(route.params.coffeeId); bindCoffeeDetailView(route.params.coffeeId); break;
    case 'brewForm':     root.innerHTML = renderBrewFormView(route.params); bindBrewFormView(route.params); break;
    case 'coffeeForm':   root.innerHTML = renderCoffeeFormView(route.params.coffeeId, route.params.status); bindCoffeeFormView(route.params.coffeeId); break;
    case 'recipes':      root.innerHTML = renderRecipesView(); bindRecipesView(); break;
    case 'recipeDetail': root.innerHTML = renderRecipeDetailView(route.params.recipeId); bindRecipeDetailView(route.params.recipeId); break;
    case 'recipeForm':   root.innerHTML = renderRecipeFormView(route.params.recipeId); bindRecipeFormView(route.params.recipeId); break;
    case 'compare':      root.innerHTML = renderCompareView(route.params.coffeeId); bindCompareView(route.params.coffeeId); break;
    case 'stats':        root.innerHTML = renderStatsView(); bindStatsView(); break;
    case 'barista':      root.innerHTML = renderBaristaView(route.params.coffeeId); bindBaristaView(route.params.coffeeId); break;
    case 'settings':     root.innerHTML = renderSettingsView(); bindSettingsView(); break;
    default:             switchRoot('coffees'); return;
  }
  if (changed && !prefersReducedMotion()) {
    void root.offsetWidth; // restart animace
    root.classList.add('view-enter-' + navDirection);
  }
  initSegBars();
}
