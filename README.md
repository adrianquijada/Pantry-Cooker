# Fridge to Fork

**Live site:** https://YOUR-PROJECT.vercel.app  <!-- TODO: replace after deploying -->

## Description

College students who are short on groceries and money often throw food away and order takeout, even when they already have ingredients that could make a meal. Fridge to Fork is for off-campus students, students without a meal plan, and anyone cooking on a budget. Users type or pick an ingredient they already have, browse recipes that use it, open any recipe to see the full ingredient list with measurements and step-by-step instructions, and save favorites to come back to later.

Recipe data comes from the free [TheMealDB API](https://www.themealdb.com/api.php). Saved recipes are stored in a Supabase database through a Node/Express backend deployed on Vercel.

**Pages:** Home (search + results + saved strip), Recipe Details, Saved, About, Help.

## Target Browsers

Fridge to Fork is a responsive web app built for current versions of:

- **Desktop:** Google Chrome, Mozilla Firefox, Apple Safari, Microsoft Edge (macOS and Windows)
- **Mobile:** Safari on iOS 16+ (iPhone/iPad) and Chrome on Android 12+

Layouts collapse to a single column below 820px wide, so the app works on phones and tablets as well as desktops. Internet Explorer is not supported.

## Developer Manual

The full Developer Manual is in the bottom half of this file, [below](#developer-manual-1), and is also saved as [`docs/developer-manual.md`](docs/developer-manual.md).

---

# Developer Manual

This manual is for developers taking over Fridge to Fork. It assumes you know web development basics (Node, npm, REST, Git) but have never seen this codebase.

## System overview

```
Browser (public/*.html + js)  ──fetch──▶  Express API (index.js)  ──▶  TheMealDB (recipes)
                                                    └──────────────▶  Supabase (saved_recipes table)
```

- **Front end:** plain HTML, CSS and JavaScript in `public/`. Every data load goes through `fetch()` to our own `/api` routes. The browser never calls TheMealDB or Supabase directly.
- **Front-end libraries (loaded from jsDelivr):**
  - **SweetAlert2:** toasts when saving/removing and the confirm dialog on the Saved page
  - **Swiper:** the horizontal "Your saved recipes" slider on the Home page
  - **Chart.js:** the "saves by category" bar chart on the Saved page
- **Back end:** Express 5 app in `index.js`, built on the INST377 Week 13 sample app layout. Locally it runs as a normal server (nodemon). On Vercel it runs through `@vercel/node` (configured in `vercel.json`).
- **Database:** Supabase Postgres, one table: `saved_recipes`.
- **Users:** there are no accounts yet. Each browser gets an anonymous UUID stored in `localStorage` (`ftf-user-id`), and saved recipes are keyed to that id.

### Project structure

```
.
├── index.js               # Express server + all API routes
├── vercel.json            # Vercel build/routing config
├── package.json
├── .env.example           # Copy to .env and fill in
├── public/
│   ├── index.html         # Home: search, results grid, saved slider
│   ├── recipe.html        # Recipe details (?id=MEAL_ID)
│   ├── saved.html         # Saved recipes + category chart
│   ├── about.html         # Static
│   ├── help.html          # Static
│   ├── css/style.css
│   └── js/
│       ├── common.js      # Shared helpers: user id, fetch wrappers, toasts
│       ├── home.js
│       ├── recipe.js
│       └── saved.js
├── tests/api.test.js      # Backend tests (node:test + supertest)
└── docs/
    ├── developer-manual.md
    └── supabase-setup.sql # Creates the saved_recipes table
```

## Installation

**Prerequisites:** Node.js 20 or newer (the server uses the built-in `fetch`), npm, Git, and a free [Supabase](https://supabase.com) account.

1. Clone the repo and install dependencies:
   ```bash
   git clone https://github.com/YOUR-USERNAME/fridge-to-fork.git
   cd fridge-to-fork
   npm install
   ```
2. Create the database table. In your Supabase project, open **SQL Editor**, paste the contents of `docs/supabase-setup.sql`, and run it.
3. Set environment variables. Copy the example file and fill in values from **Supabase → Project Settings → API**:
   ```bash
   cp .env.example .env
   ```
   | Variable | Description |
   |---|---|
   | `SUPABASE_URL` | Your project URL, e.g. `https://abcd1234.supabase.co` |
   | `SUPABASE_KEY` | The `anon` key (RLS disabled on the table, as in the SQL file) or the `service_role` key. The key is only used server-side. |
   | `PORT` | Optional, defaults to `3000` |

   `.env` is git-ignored. Never commit keys.

## Running the application

### Locally

```bash
npm start        # nodemon, restarts on file changes -> http://localhost:3000
npm run serve    # plain node, no auto-restart
```

### On a server (Vercel)

1. Push the repo to GitHub (public).
2. In Vercel, click **Add New → Project** and import the repo. No build command is needed. `vercel.json` (same as the Week 13 sample app) sends every request to `index.js`, which serves the `public/` pages with `express.static` and handles the `/api` routes.
3. Under **Settings → Environment Variables**, add `SUPABASE_URL` and `SUPABASE_KEY`, then redeploy.
4. Every push to `main` redeploys automatically.

Any other Node host (Render, Railway, etc.) also works: set the same env vars and run `npm run serve`.

## Running tests

```bash
npm test
```

This runs `tests/api.test.js` with Node's built-in test runner and `supertest`. TheMealDB and Supabase are both mocked, so tests need no network or `.env`. The tests cover:

- helper functions (ingredient normalization, ingredient/measure extraction)
- every API route's success path, input validation (400), not found (404) and upstream failure (502)
- the save → read → delete round trip, and that saving twice doesn't duplicate

There are no automated front-end tests yet. Check the UI manually in Chrome, Firefox, Safari and Edge.

## API reference

Base URL: `/api` (e.g. `http://localhost:3000/api` or `https://YOUR-PROJECT.vercel.app/api`). All responses are JSON. Errors look like `{ "error": "message" }`.

### `GET /api/ingredients`
**External (TheMealDB `list.php?i=list`).** Returns every ingredient name, sorted A–Z. Used for the search box suggestions on the Home page.
```json
["Avocado", "Basil", "Chicken", "..."]
```

### `GET /api/recipes?ingredient={name}`
**External (TheMealDB `filter.php`).** Recipes that use one ingredient. Spaces become underscores (`chicken breast` → `chicken_breast`). Returns `[]` when nothing matches. Used for the Home results grid.
```json
[{ "id": "52795", "name": "Chicken Handi", "photo": "https://www.themealdb.com/images/..." }]
```
`400` if `ingredient` is missing, `502` if TheMealDB fails.

### `GET /api/recipes/{id}`
**External (TheMealDB `lookup.php`).** Full details for one recipe. Used by the Recipe Details page, and by the Home page to get a recipe's category before saving it.
```json
{
  "id": "52772", "name": "Teriyaki Chicken Casserole", "photo": "https://...",
  "category": "Chicken", "cuisine": "Japanese",
  "instructions": "Preheat oven to 350...",
  "ingredients": [{ "name": "soy sauce", "measure": "3/4 cup" }],
  "video": "https://www.youtube.com/watch?v=...", "source": null
}
```
`400` for a non-numeric id, `404` if not found, `502` if TheMealDB fails.

### `GET /api/saved?userId={uuid}`
**Reads from Supabase.** The user's saved recipes, newest first. Used by the Home slider, the Saved page, and the Recipe page (to show "Saved ✓").
```json
[{ "meal_id": "52772", "name": "Teriyaki Chicken Casserole", "photo": "https://...", "category": "Chicken", "created_at": "2026-12-20T22:00:00Z" }]
```
`400` if `userId` is missing or malformed.

### `POST /api/saved`
**Writes to Supabase.** Saves a recipe (an upsert, so saving twice is safe). Used by every Save button.
```json
// request body
{ "userId": "uuid", "mealId": "52772", "name": "Teriyaki Chicken Casserole", "photo": "https://...", "category": "Chicken" }
```
Returns `201` with the saved row. `400` if `userId`, `mealId` or `name` is missing.

### `DELETE /api/saved/{mealId}?userId={uuid}`
**Deletes from Supabase.** Removes a saved recipe. Used by the Remove/Saved toggle buttons. Returns `204`.

### Database schema: `saved_recipes`

| Column | Type | Notes |
|---|---|---|
| `id` | bigint | Identity primary key |
| `user_id` | text | Anonymous browser UUID |
| `meal_id` | text | TheMealDB `idMeal` |
| `name` | text | Recipe name |
| `photo` | text | Thumbnail URL |
| `category` | text | e.g. "Chicken", "Dessert" |
| `created_at` | timestamptz | Defaults to `now()` |

Unique constraint on `(user_id, meal_id)`.

## Known bugs and limitations

- **No accounts.** Saves are tied to one browser's `localStorage`. Clearing site data, switching browsers or using private mode loses access to saved recipes. The rows stay in the database but become orphaned.
- **The API trusts `userId`.** Anyone who knows another user's id could read or edit their saves. Acceptable for a class project with anonymous ids, but it must be fixed before real use (see roadmap).
- **One ingredient at a time.** TheMealDB's free tier only filters by a single ingredient.
- **Results show no category.** TheMealDB's filter endpoint doesn't return category, so result cards show "Uses {ingredient}" instead. Saving from a card makes one extra lookup call to get the category.
- **Limited recipe set.** TheMealDB's free database has a few hundred recipes, and some common ingredients return few or no results.
- **CDN dependency.** Front-end libraries and fonts load from jsDelivr/Google Fonts. If those are blocked, the toasts, slider and chart won't load.

## Roadmap

1. **Supabase Auth** (email or Google sign-in) to replace anonymous ids, verify the user's JWT on the server, and turn on row-level security.
2. **Multi-ingredient search:** call `filter.php` per ingredient on the server and intersect the results.
3. **"What you're missing":** let users list what's in their fridge and highlight ingredients they don't have on each recipe.
4. **Filters** by category and cuisine (TheMealDB `list.php?c=list` / `a=list`).
5. **Server-side caching** of TheMealDB responses to speed up repeat searches.
6. **Front-end tests** with Playwright for the search → view → save flow.
