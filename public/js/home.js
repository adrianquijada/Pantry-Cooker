const form = document.getElementById('search-form');
const input = document.getElementById('search-input');
const resultsSection = document.getElementById('results-section');
const resultsTitle = document.getElementById('results-title');
const resultsEl = document.getElementById('results');
const savedStrip = document.getElementById('saved-strip');
const savedEmpty = document.getElementById('saved-empty');

let savedIds = new Set();
let swiper = null;

async function loadIngredients() {
  try {
    const names = await apiGet('/api/ingredients');
    document.getElementById('ingredient-list').innerHTML = names
      .map((n) => `<option value="${esc(n)}"></option>`)
      .join('');
  } catch (err) {
    console.warn('Ingredient suggestions unavailable:', err.message);
  }
}

async function search(ingredient) {
  ingredient = ingredient.trim();
  if (!ingredient) return;
  input.value = ingredient;
  resultsSection.hidden = false;
  resultsTitle.textContent = `Results for "${ingredient}"`;
  resultsEl.innerHTML = '<p class="status">Searching…</p>';
  try {
    const recipes = await apiGet(`/api/recipes?ingredient=${encodeURIComponent(ingredient)}`);
    if (!recipes.length) {
      resultsEl.innerHTML = `<p class="empty">No recipes found for "${esc(ingredient)}". Try a more common name, or pick one from the suggestions.</p>`;
      return;
    }
    resultsEl.innerHTML = recipes.map((r) => cardHtml(r, ingredient)).join('');
  } catch (err) {
    resultsEl.innerHTML = '';
    showError(err.message);
  }
}

function cardHtml(r, ingredient) {
  const isSaved = savedIds.has(String(r.id));
  return `
    <div class="card">
      <img src="${esc(r.photo)}/preview" alt="${esc(r.name)}" loading="lazy">
      <div class="card-body">
        <h3>${esc(r.name)}</h3>
        <span class="mono">Uses ${esc(ingredient)}</span>
        <div class="card-actions">
          <a class="btn" href="recipe.html?id=${encodeURIComponent(r.id)}">View recipe</a>
          <button class="btn btn-dark ${isSaved ? 'saved' : ''}" data-save="${esc(r.id)}">${isSaved ? 'Saved' : 'Save'}</button>
        </div>
      </div>
    </div>`;
}

async function refreshSaved() {
  try {
    const saved = await loadSaved();
    savedIds = new Set(saved.map((s) => String(s.meal_id)));
    savedEmpty.hidden = saved.length > 0;
    savedStrip.innerHTML = saved
      .map(
        (s) => `
        <div class="swiper-slide">
          <a class="mini" href="recipe.html?id=${encodeURIComponent(s.meal_id)}">
            <img src="${esc(s.photo)}/preview" alt="">
            <span>${esc(s.name)}</span>
          </a>
        </div>`
      )
      .join('');
    if (swiper) swiper.destroy(true, true);
    swiper = new Swiper('#saved-swiper', {
      slidesPerView: 1.2,
      spaceBetween: 16,
      pagination: { el: '.swiper-pagination', clickable: true },
      breakpoints: { 640: { slidesPerView: 2.2 }, 960: { slidesPerView: 3 } },
    });
  } catch (err) {
    savedEmpty.hidden = false;
    savedEmpty.textContent = 'Saved recipes are unavailable right now.';
    console.warn(err.message);
  }
}

resultsEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-save]');
  if (!btn) return;
  const id = btn.dataset.save;
  btn.disabled = true;
  try {
    if (savedIds.has(id)) {
      await removeRecipe(id);
      btn.textContent = 'Save';
      btn.classList.remove('saved');
      toast('Removed from saved');
    } else {
      const recipe = await apiGet(`/api/recipes/${encodeURIComponent(id)}`);
      await saveRecipe(recipe);
      btn.textContent = 'Saved';
      btn.classList.add('saved');
      toast('Recipe saved!');
    }
    await refreshSaved();
  } catch (err) {
    if (err.message.startsWith('Could not remove')) {
      showError(err.message);
    } else {
      showError('Could not save recipe, please try again later.');
    }
  } finally {
    btn.disabled = false;
  }
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  search(input.value);
});

document.querySelectorAll('.chip').forEach((chip) =>
  chip.addEventListener('click', () => search(chip.dataset.ingredient))
);

loadIngredients();
refreshSaved();
