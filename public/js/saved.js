const statusEl = document.getElementById('status');
const grid = document.getElementById('saved-grid');
const chartBox = document.getElementById('chart-box');
let chart = null;

async function render() {
  try {
    const saved = await loadSaved();
    if (!saved.length) {
      statusEl.innerHTML = 'Nothing saved yet. <a href="index.html">Find a recipe</a> and hit "Save".';
      statusEl.hidden = false;
      grid.innerHTML = '';
      chartBox.hidden = true;
      return;
    }
    statusEl.hidden = true;
    grid.innerHTML = saved
      .map(
        (s) => `
        <div class="card">
          <img src="${esc(s.photo)}/preview" alt="${esc(s.name)}" loading="lazy">
          <div class="card-body">
            <h3>${esc(s.name)}</h3>
            <span class="mono">${esc(s.category || 'Uncategorized')}</span>
            <div class="card-actions">
              <a class="btn" href="recipe.html?id=${encodeURIComponent(s.meal_id)}">View recipe</a>
              <button class="btn" data-remove="${esc(s.meal_id)}" data-name="${esc(s.name)}">Remove</button>
            </div>
          </div>
        </div>`
      )
      .join('');
    drawChart(saved);
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

function drawChart(saved) {
  const counts = {};
  saved.forEach((s) => {
    const c = s.category || 'Uncategorized';
    counts[c] = (counts[c] || 0) + 1;
  });
  const labels = Object.keys(counts);
  chartBox.hidden = false;
  if (chart) chart.destroy();
  chart = new Chart(document.getElementById('category-chart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Saved recipes', data: labels.map((l) => counts[l]), backgroundColor: '#2f7d4f', borderRadius: 6 }],
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });
}

grid.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-remove]');
  if (!btn) return;
  const result = await Swal.fire({
    title: `Remove ${btn.dataset.name}?`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Remove',
    confirmButtonColor: '#1d1d1b',
  });
  if (!result.isConfirmed) return;
  try {
    await removeRecipe(btn.dataset.remove);
    toast('Removed');
    render();
  } catch (err) {
    showError(err.message);
  }
});

render();
