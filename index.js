// Pantry Cooker - Express backend
// Serves the static front end in /public and exposes the /api endpoints.
// Built on the INST377 Week 13 sample app layout. Runs locally with `npm start`
// and on Vercel through @vercel/node (see vercel.json).

require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { createClient } = require('@supabase/supabase-js');

const MEALDB_BASE = 'https://www.themealdb.com/api/json/v1/1';
const SAVED_TABLE = 'saved_recipes';

const app = express();
app.use(bodyParser.json());
app.use(express.static(__dirname + '/public'));

app.get('/', (req, res) => {
  res.sendFile('public/index.html', { root: __dirname });
});

// ---------- Supabase ----------
// Created lazily so the server (and tests) can start without credentials.
let supabase = null;
function getSupabase() {
  if (supabase) return supabase;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_KEY must be set (see .env.example)');
  }
  supabase = createClient(url, key);
  return supabase;
}
// Lets tests swap in a fake client.
function setSupabase(client) {
  supabase = client;
}

// ---------- Helpers ----------
async function mealdb(path) {
  const res = await fetch(`${MEALDB_BASE}/${path}`);
  if (!res.ok) throw new Error(`TheMealDB responded with ${res.status}`);
  return res.json();
}

// TheMealDB wants underscores instead of spaces ("chicken breast" -> "chicken_breast").
function normalizeIngredient(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

// TheMealDB returns strIngredient1..20 and strMeasure1..20. Turn them into one clean list.
function extractIngredients(meal) {
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const name = (meal[`strIngredient${i}`] || '').trim();
    const measure = (meal[`strMeasure${i}`] || '').trim();
    if (name) list.push({ name, measure });
  }
  return list;
}

function isValidUserId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);
}

// ---------- External API endpoints (TheMealDB) ----------

// GET /api/ingredients - every ingredient name TheMealDB knows (for search suggestions).
app.get('/api/ingredients', async (req, res) => {
  try {
    const data = await mealdb('list.php?i=list');
    const names = (data.meals || []).map((m) => m.strIngredient).filter(Boolean).sort();
    res.json(names);
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Could not load ingredients' });
  }
});

// GET /api/recipes?ingredient=chicken - recipes that use one ingredient.
app.get('/api/recipes', async (req, res) => {
  const ingredient = normalizeIngredient(req.query.ingredient);
  if (!ingredient) {
    return res.status(400).json({ error: 'ingredient query parameter is required' });
  }
  try {
    const data = await mealdb(`filter.php?i=${encodeURIComponent(ingredient)}`);
    const recipes = (data.meals || []).map((m) => ({
      id: m.idMeal,
      name: m.strMeal,
      photo: m.strMealThumb,
    }));
    res.json(recipes);
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Could not load recipes' });
  }
});

// GET /api/recipes/:id - full details for one recipe.
app.get('/api/recipes/:id', async (req, res) => {
  const { id } = req.params;
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({ error: 'Recipe id must be numeric' });
  }
  try {
    const data = await mealdb(`lookup.php?i=${id}`);
    const meal = data.meals && data.meals[0];
    if (!meal) return res.status(404).json({ error: 'Recipe not found' });
    res.json({
      id: meal.idMeal,
      name: meal.strMeal,
      photo: meal.strMealThumb,
      category: meal.strCategory,
      cuisine: meal.strArea,
      instructions: meal.strInstructions,
      ingredients: extractIngredients(meal),
      video: meal.strYoutube || null,
      source: meal.strSource || null,
    });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Could not load recipe' });
  }
});

// ---------- Database endpoints (Supabase) ----------

// GET /api/saved?userId=... - read this user's saved recipes.
app.get('/api/saved', async (req, res) => {
  const { userId } = req.query;
  if (!isValidUserId(userId)) {
    return res.status(400).json({ error: 'A valid userId is required' });
  }
  try {
    const { data, error } = await getSupabase()
      .from(SAVED_TABLE)
      .select('meal_id, name, photo, category, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load saved recipes' });
  }
});

// POST /api/saved - write a saved recipe. Body: { userId, mealId, name, photo, category }
app.post('/api/saved', async (req, res) => {
  const { userId, mealId, name, photo, category } = req.body || {};
  if (!isValidUserId(userId) || !mealId || !name) {
    return res.status(400).json({ error: 'userId, mealId and name are required' });
  }
  try {
    const { data, error } = await getSupabase()
      .from(SAVED_TABLE)
      .upsert(
        {
          user_id: userId,
          meal_id: String(mealId),
          name,
          photo: photo || null,
          category: category || null,
        },
        { onConflict: 'user_id,meal_id' }
      )
      .select();
    if (error) throw error;
    res.status(201).json(data[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not save recipe' });
  }
});

// DELETE /api/saved/:mealId?userId=... - remove a saved recipe.
app.delete('/api/saved/:mealId', async (req, res) => {
  const { userId } = req.query;
  const { mealId } = req.params;
  if (!isValidUserId(userId)) {
    return res.status(400).json({ error: 'A valid userId is required' });
  }
  try {
    const { error } = await getSupabase()
      .from(SAVED_TABLE)
      .delete()
      .eq('user_id', userId)
      .eq('meal_id', mealId);
    if (error) throw error;
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not remove recipe' });
  }
});

// ---------- Start ----------
const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => console.log(`App is available on port: ${port}`));
}

module.exports = app;
module.exports.setSupabase = setSupabase;
module.exports.normalizeIngredient = normalizeIngredient;
module.exports.extractIngredients = extractIngredients;
