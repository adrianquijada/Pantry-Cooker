function getUserId() {
  let id = null;
  try {
    id = localStorage.getItem('pc-user-id');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('pc-user-id', id);
    }
  } catch (e) {
    id = id || 'session-' + Math.random().toString(36).slice(2, 12);
  }
  return id;
}

async function apiGet(url) {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

async function loadSaved() {
  return apiGet(`/api/saved?userId=${encodeURIComponent(getUserId())}`);
}

async function saveRecipe(recipe) {
  const res = await fetch('/api/saved', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: getUserId(),
      mealId: recipe.id,
      name: recipe.name,
      photo: recipe.photo,
      category: recipe.category,
    }),
  });
  if (!res.ok) throw new Error('Could not save recipe, please try again later.');
  return res.json();
}

async function removeRecipe(mealId) {
  const res = await fetch(
    `/api/saved/${encodeURIComponent(mealId)}?userId=${encodeURIComponent(getUserId())}`,
    { method: 'DELETE' }
  );
  if (!res.ok) throw new Error('Could not remove recipe, please try again later.');
}

function toast(message, icon = 'success') {
  Swal.fire({
    toast: true,
    position: 'top-end',
    icon,
    title: message,
    showConfirmButton: false,
    timer: 2000,
    timerProgressBar: true,
  });
}

function showError(message) {
  alert(message);
}

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  document.querySelectorAll('.nav a').forEach((a) => {
    if (a.dataset.page === page) a.classList.add('active');
  });
});
