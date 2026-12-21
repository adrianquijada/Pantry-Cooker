const statusEl = document.getElementById('status');
const article = document.getElementById('recipe');
const saveBtn = document.getElementById('save-btn');
let recipe = null;
let isSaved = false;

function setSaveButton() {
  saveBtn.textContent = isSaved ? 'Saved ✓' : 'Save';
  saveBtn.classList.toggle('saved', isSaved);
}

async function init() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) {
    statusEl.textContent = 'No recipe selected. Go back and pick one.';
    return;
  }
  try {
    const [r, saved] = await Promise.all([
      apiGet(`/api/recipes/${encodeURIComponent(id)}`),
      loadSaved().catch(() => []),
    ]);
    recipe = r;
    isSaved = saved.some((s) => String(s.meal_id) === String(r.id));
    render();
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

function render() {
  document.getElementById('photo').src = recipe.photo;
  document.getElementById('photo').alt = recipe.name;
  document.getElementById('name').textContent = recipe.name;
  document.getElementById('meta').innerHTML = [recipe.category, recipe.cuisine]
    .filter(Boolean)
    .map((t) => `<span class="tag">${esc(t)}</span>`)
    .join('');
  document.getElementById('ingredients').innerHTML = recipe.ingredients
    .map((i) => `<li><b>${esc(i.measure)}</b> ${esc(i.name)}</li>`)
    .join('');
  document.getElementById('instructions').innerHTML = (recipe.instructions || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${esc(line)}</p>`)
    .join('');
  if (recipe.video) {
    const v = document.getElementById('video-link');
    v.href = recipe.video;
    v.hidden = false;
  }
  setSaveButton();
  statusEl.hidden = true;
  article.hidden = false;
}

saveBtn.addEventListener('click', async () => {
  saveBtn.disabled = true;
  try {
    if (isSaved) {
      await removeRecipe(recipe.id);
      isSaved = false;
      toast('Removed from saved');
    } else {
      await saveRecipe(recipe);
      isSaved = true;
      toast('Recipe saved!');
    }
    setSaveButton();
  } catch (err) {
    showError(err.message);
  } finally {
    saveBtn.disabled = false;
  }
});

init();
