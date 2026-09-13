# Al Jawad interactive menu — working prototype

## What this is
A real, working multi-page React app for the interactive menu described in the project plan:
menu browse -> dish customization -> cart -> place order, plus a waiter-assistance panel and
an AI-waiter chat. Built with the restaurant's actual menu data (82 dishes across 9 categories)
and the new 2026 brand identity (dark teal / brass gold / sage / terracotta / warm cream).

## Project structure
Everything lives in `my-app/` — a standard Vite + React app. There is no separate copy of the
source anywhere else in this folder; `my-app/` is the one project to open, edit, and run.

```
my-app/
  src/
    App.jsx              root component, wires the screens together
    theme.js             color and font tokens for the brand identity
    main.jsx, index.css  Vite entry points
    components/
      MenuPage.jsx          browse/search/filter screen with dish cards
      DishDetailPage.jsx    single dish view with ingredient customization
      CartPage.jsx          order summary and "place order"
      AssistancePanel.jsx   call waiter / bill / water / utensils panel
      AIWaiterPanel.jsx     chat-style AI waiter (recommendations, menu Q&A)
      Logo.jsx              reusable brand mark
    data/
      menuData.js         menu data (name, price, category, core/removable ingredients,
                           photo), organized into #region-folded sections by category
    assets/
      dishes/             dish photos, one file per dish, named after its slug
        _pending/          uploaded photos with no matching dish yet (see below)
```

## How to run it
```
cd my-app
npm install
npm run dev
```

## What's real vs. placeholder
- Real: dish names, prices, categories, and ingredient lists (core = never removable,
  removable = customer can toggle off) — pulled directly from the structured menu JSON
  built earlier from the restaurant's actual menu text. Most dishes have a real photo.
- Not wired to a backend: "place order", the waiter panel, and the AI waiter show UI
  feedback only; they don't send anything anywhere yet. That's the next phase (Phase
  8–11 in the original project plan: real order system, QR/table identity, restaurant
  dashboard).
- No add-ons shown: the restaurant hasn't confirmed real add-on data yet, so per the
  project's own rule ("don't invent add-ons"), the add-ons section is simply omitted.

## `assets/dishes/_pending/`
These are uploaded dish photos whose filenames don't match any dish currently in
`menuData.js` — likely a "hot appetizers" section (fatteh, sambousek, kebbeh, sujuk,
makanek, etc.) that hasn't been digitized into the menu data yet. They're kept here so
they aren't lost, but need real name/price/ingredient data before they can be added as
proper dishes.
