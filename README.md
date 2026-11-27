# Charge: workouts, food, stock and community

A real multi-page website (Next.js 16, React 19, Tailwind v4, Better Auth, Drizzle + SQLite/Turso) that also installs as a phone app.

## What's inside

- **Accounts**: username + email + password, optional "Continue with Google", log out, delete account.
- **Onboarding in 7 short steps**: about you (username, gender, birth year), body, goal, experience, where you train (**gym, home or both**), lifestyle, review. No schedule questions: Charge works out session size from your experience and learns from how long your workouts really take.
- **Home**: kept to the basics (v17): a greeting with one line about your week, a short tour until you close it, **Up next** (the next workout in your rotation, with Start, Empty workout and All workouts) and your latest workouts. Everything else moved to its own page: the **sleep log** and the muscles you trained this week are in **Body**, daily targets in **Food**, reorder alerts in **Stock**, your older workouts in **History**.
- **Workouts + assistant** (rule-based, tap only): pick a split, then a cycle (for example Push, Pull, Legs, Push; the next round continues with Pull). Tap **Swap** on any exercise to slide through better fits (single exercises or supersets) that match your goal, equipment and injury settings. If you train in both places it asks gym or home per plan.
- **Tracker (Strong-style)**: weight/reps/notes, **each arm or leg on its own** for one-sided exercises (left and right get their own weight and reps), ✓ per set, warm-up/drop/failure sets and **skipped** sets (too tired? skip a set or the rest of an exercise), rest timer per exercise (±15 s, skip), **sound when you complete a set and when rest is over, vibration when it's time for the next set** (Android; iPhones don't allow websites to vibrate), screen stays on during a workout. Everything switchable in Settings.
- **Pick exercises on a body map** (new in v15): when you add exercises, tap a muscle on a front or back drawing (it lights up and shows its name), tap again to open it, pick one or more of its parts (upper chest, side delts, long head of the triceps...), and the exercises that work them come up best-first for your goal. You can go back to the map in one tap and keep adding.
- **Food**: search the USDA food list (about 7,000 foods, bundled, no API key), type "150 g chicken breast", log it to breakfast/lunch/dinner/snacks; calories and macros add up against your daily goal. Add your own foods from a label.
- **Stock**: bars, whey, supplements. Charge counts down your stock from your daily use, reminds you, and opens the shop page (Amazon, AliExpress, Alibaba or other) to reorder. Real auto-buying isn't possible: those shops have no API that lets a site buy from a normal customer's account (Amazon's Ordering API is for approved business accounts only).
- **Community**: four separate rooms (Website feedback, Questions, Tips and tricks, Lounge), replies, report and delete. Messages reported by 3 people are hidden. Set `ADMIN_EMAILS` to let admins delete any message. New in v5: **Chats**, one-to-one or groups of up to 10, with unread badges, read ticks, replies, block and report.
- **Share and Hub** (new in v16): share a workout, your training plan or a week of meals with a link, the phone's share sheet, WhatsApp, Telegram, email and more, or send it into a Charge chat as a card. Publish it in the Hub, where people rate each other's work 1 to 5 stars.
- **Gym finder** (new in v5): a map of every gym, studio, outdoor fitness spot, pool and supplement shop within 10 km of you, nearest first. Or switch to **Explore the world** and zoom into any city.
- **Phone app**: installable (Settings → Phone app). Android/desktop Chrome shows an Install button, iPhone: Share → Add to Home Screen.
- **History**, **Exercise library** (free-exercise-db plus 15 versions added in v17, 910 exercises, each lifting exercise can show **ways to change it**: grip, stance, bench angle…), **Settings** (light/dark/system, kg/lb, backup rest time, sound/vibration, profile, log out, delete account).

## Run it locally

```bash
npm install
copy .env.example .env.local     # Mac/Linux: cp .env.example .env.local
npm run db:push                  # creates/updates the local SQLite database
npm run dev                      # http://localhost:3000
```

After updating to a new version, run `npm install` and start the site again: it adds any new tables or columns by itself. `npm run db:push` does the same thing by hand and is safe to run as often as you like.

## Google sign-in (optional)

1. Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* (Web application).
2. Authorized redirect URI: `http://localhost:3000/api/auth/callback/google` (and your live URL + the same path).
3. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local` and restart.

## Put it online

SQLite files don't persist on serverless hosts, so use a free [Turso](https://turso.tech) database:

```bash
turso db create charge && turso db show charge --url && turso db tokens create charge
```

Set on your host: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` (your public https URL), `DATABASE_URL` (`libsql://…`), `DATABASE_AUTH_TOKEN`, optional Google variables and `ADMIN_EMAILS`. The site creates its own tables when it starts (and adds new ones after an update), so there is no database command to remember. To create them by hand first, put `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in `.env.production` and run `npm run db:push:prod`. Then open `/api/health` on your site to check it. `DEPLOY.md` has the full step-by-step guide and a "If something goes wrong" table. The phone app and service worker need **https** (every normal host provides it).

## Where things are

| What | Where |
| --- | --- |
| Pages | `src/app/(site)` landing, `(auth)`, `(flow)` onboarding, `(app)` home, workouts, tracker, food, stock, community, history, exercises, settings |
| Server actions | `src/app/actions/*` |
| Database | `src/db/schema.ts` (tables). The site builds and repairs its own tables at start: `src/instrumentation.ts`, `src/db/prepare.ts`, `src/db/ensure-schema.mjs`, the generated list `src/db/schema.sql.json` (made by `scripts/schema-sql.mjs`, refreshed by `npm run build`). By hand: `scripts/db-setup.mjs`. Health page: `src/app/api/health/route.ts` |
| Splits, cycles, session size, swaps | `src/lib/splits.ts`, `src/lib/program.ts` |
| Muscle balance engine (over/under-worked muscles, advice) | `src/lib/muscle-load.ts`, `src/lib/fit-report.ts`, `src/lib/muscle-week.ts` |
| Swap suggestions (better fits, supersets) | `src/lib/swap.ts`, `src/layouts/components/SwapTray.tsx` |
| Parts of each muscle (heads), how sure each is, the plan tips | `src/lib/heads.ts`, shown in `ExerciseSheet.tsx` and `MuscleBalance.tsx` |
| Body map picker: the drawings, the tap flow, the goal-sorted results | `src/lib/body-map.ts` (drawings), `BodyMap.tsx`, `BodyMapTab.tsx`, `PartResults.tsx`, `ExercisePicker.tsx`, `src/lib/part-search.ts` (ranking, server only), `src/app/actions/body-map.ts` |
| Logging each arm or leg on its own (storage rules, volume, records) | `src/lib/sides.ts`, `WorkoutTracker.tsx`, `RoutineEditor.tsx`, `src/db/schema.ts` |
| Rest between sets for each exercise and goal | `src/lib/rest.ts` (the numbers), `src/lib/goals.ts` (the ranges the workout check accepts) |
| Fixes to the library's single-joint / multi-joint field | `src/data/mechanic-fixes.json` |
| Studies shown on the Methods page | `SOURCES` in `src/lib/methods.ts` |
| Muscle tag corrections and what was checked | `src/data/muscle-fixes.json`, `src/data/muscle-checks.json` |
| Sleep log | `src/app/actions/sleep.ts`, `src/layouts/components/SleepCard.tsx` |
| Sounds + vibration (synthesized, no audio files) | `src/lib/feedback.ts` |
| Food data + search | `src/data/foods.json`, `src/lib/foods.ts` |
| Stock maths + shop links | `src/lib/stock.ts` |
| Community rooms | `src/lib/community.ts` |
| Colours, fonts, look (black and white, square corners) | `src/config/theme.json` (the tokens), `src/styles/mono-palette.css` (every old colour name becomes one grey ramp), `src/styles/minimal.css` (square corners, no shadows, focus ring), the rest of `src/styles/*` |
| Ways to change an exercise (grips, stance, angles) and the 15 added exercises | `src/data/variations.json` (families, changes, how well each is supported, extra search words), `src/data/variation-exercises.json` (the added exercises), `src/lib/variations.ts`, shown in `ExerciseSheet.tsx` and on the Methods page; checked by `npm run check:variations` |
| Phone app | `src/app/manifest.ts`, `public/sw.js`, `public/icons/*` |

## Credits

Template base: [Nextplate](https://github.com/zeon-studio/nextplate) (MIT). Exercises: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense). Nutrition values: USDA Food and Nutrient Database for Dietary Studies (US government data, public domain), via the CORGIS "food" dataset ([corgis-edu/corgis](https://github.com/corgis-edu/corgis); the CORGIS code is GPL-3.0, the numbers come from the USDA); calories are computed from protein, carbs and fat. Fonts via Fontsource: Big Shoulders Display, Big Shoulders Stencil Display, Instrument Sans, Instrument Serif, Bricolage Grotesque and Space Grotesk (SIL Open Font Licence 1.1), Permanent Marker and Special Elite (Apache 2.0).


## v3 changes

- A set can only be checked once it has reps (and a weight, unless the move is bodyweight). Tapping the check early shakes the missing field. Clearing the weight or reps of a checked set takes the check off again. Tap the "Previous" numbers to copy them into the set.
- The check draws itself with a small burst when a set is completed.
- Every exercise name (in the library, in a workout and in the workout editor) opens a bottom sheet: description, how-to steps, muscles worked (main, medium, slight), and a History tab with a progress graph and your last 15 sets.
- Ready to go online: see `DEPLOY.md` (GitHub, Turso, Vercel and your own domain).

## v4 changes

- Cleaner surfaces: softer cards with a little depth, rounder inputs with a focus glow, and buttons that lift on hover and spring back when pressed.
- Weight-plate decor: faint plates drift behind every page, each page header has a plate stack and a plate peeking in from the corner, and section titles end in a small plate.
- Knurled-grip texture and a soft red glow behind the top of the app.
- Page changes: a thin loading bar at the top, then the page's blocks settle in one after another.
- Workout tracker: a progress bar for the workout, sets and exercises slide in and out, and the check draws itself with a burst.
- Finishing a workout shows a confetti shower in plate colours and a "Workout saved" banner.
- Sheets and dialogs slide or pop in, switches have a springy knob, and light/dark mode cross-fades.
- Everything switches off when the phone is set to "reduce motion".

## v5 changes

**A different feel for every section.** Each tab has its own colours, heading font, background and way of arriving: Workouts is a coach's whiteboard, Exercises an anatomy atlas, Food a market-stall menu, Stock a supply warehouse, Community a locker room, History a leather logbook, Settings a control panel, Gyms a street map.

**Chats.** Community now has a Messages tab. Start a chat with one person, or a group of up to 10 (you included). Search people by username. Chats update on their own every few seconds while the page is open, show unread counts, "sent / seen" ticks and replies, and you can add or remove people (the group owner), leave, block someone or report a message. New members only see messages from the moment they joined. Chat calls use a small API route (`/api/chat`) instead of Server Actions, so an open conversation never jumps around.

**Gym finder.** Open **Gyms** (under More on a phone). Everything is inside the app: an interactive map, a nearest-first list, filters (gyms, studios, outdoor, pools, shops, saved) and a detail card with address, opening hours, phone, website, "Directions" and "Google Maps" buttons.
- Data comes from OpenStreetMap through the free Overpass API. No API key and no cost. Coverage is very good in most cities, but small places can be missing or out of date.
- **Around me** limits the map to a 10 km circle around you (chips for 2, 5 and 10 km). **Explore the world** lifts that limit: zoom into any city (or search for it) and it lists the gyms in view.
- Your position is only used to ask for nearby places. It is kept in your own browser. To find places nearby, the exact position goes to this site's server, which asks the public Overpass servers using a position rounded to about 1 km (so nearby searches share one answer). Charge does not save it.
- Map pictures are the standard OpenStreetMap ones (free, no key; the usual light-use policy applies, with the credit shown on the map). At night the same pictures are darkened. (CARTO's free pictures now demand an API key, so v6 no longer uses them.) For a busy public site, get a key from a tile provider (MapTiler, Stadia, Mapbox...) and set `NEXT_PUBLIC_MAP_TILES_LIGHT`, `NEXT_PUBLIC_MAP_TILES_DARK` (optional) and `NEXT_PUBLIC_MAP_ATTRIBUTION`.
- **Place search** (a city or address) runs only when you press Enter or the search button, never while you type, because the free OpenStreetMap search server does not allow search-as-you-type and allows at most one request per second for the whole site (Charge queues and caches requests to stay under it).
- Optional settings: `OVERPASS_URL` (your own Overpass server), `NOMINATIM_URL` (place search server) and `CONTACT_URL` (your site or email, sent in the User-Agent as the OpenStreetMap and Open Food Facts servers ask).
- Google Maps data (star ratings, photos, reviews) is not shown inside the app because Google only provides it through a paid, key-based API and does not allow its map page to be embedded. The "Google Maps" button opens that place's own Google page in a new tab.

**Motion.** Switching tabs sweeps a band of the new section's colour across the screen; cards further down a page reveal as you scroll to them (browsers that support scroll-driven animation); list rows arrive one after another; cards that are links lift and press back; inputs glow in the section colour; text links draw their underline; pins on the map drop in; the "done" check, progress bar and rest timer all spring. All of it switches off with "reduce motion".

**Calmer workout screen.** The live workout page now uses warm sunset colours, rounded friendly type, thick tinted outlines around each exercise (a new colour per exercise, turning green when all its sets are done), rounded set rows, a gentle line of encouragement that follows your progress, and a breathing rest timer ring.

## v6 changes

Update steps: `npm install`, `npm run db:push` (adds the menu, kitchen and plate-colour tables/columns, never touches your data), `npm run dev`.

**Landing page.** "Workouts that roll" now cycles through push / pull / legs, upper / lower, full body, bro split and a mixed set, then shows "or even create one yourself!" and loops back to push / pull / legs.

**Plate colours.** Every workout (yours or one from the site) has its own barbell plate colour (16 colours, shown in the Workouts list and on the routine page, changeable). Finish a workout and its plate slides onto the barbell under "Hi, username".

**Gym map fix.** The map used CARTO tiles, which now answer "API key required". It now uses the standard OpenStreetMap tiles (free, no key), darkened at night. See the v5 notes for using your own tile provider.

**Food page: three tabs.**
- **Today**: totals plus a *Quick add* card (your usual foods, one tap to log, with Undo), *Type a whole meal* (`2 eggs, rice 200 g, chicken breast 150` finds each food and its amount at once), *Copy yesterday*. Every food you add can be **Just today** or **Every day**.
- **My menu**: the foods you eat on a normal day. They drop into each day by themselves, on the weekdays you pick (M T W T F S S buttons). On any day tap ⋯ → *Didn't eat it today* (only that day) or *Take it off my menu*. Edit grams, pause the whole menu, or build it from what you logged today. A food you remove from a day never comes back by itself.
- **Recipes**: type what you have (any of 8 languages, a whole comma list works, unknown words are kept and ignored). 108 recipes, ranked for *your goal* (losing weight: lighter and higher in protein first; muscle/strength: high protein and enough calories first; otherwise balanced). Filters: meal, time (quick ≤ 30 min / any / "I have time" ≥ 60 min), vegetarian, vegan, pescatarian, halal, gluten-free, dairy-free, nut-free, and "only what I have / up to 1 / up to 2 missing". **My kitchen** lists the tools you own (pot, pan, oven, microwave, blender, rice cooker, air fryer, grill, toaster): recipes needing something you don't have are hidden (with a "show anyway" button). Salt, pepper, water and cooking oil are assumed. When you open a recipe it asks about the non-obvious things ("curry powder?", "paprika?"), remembers the answers, and suggests a stand-in when you say no. Nutrition per serving is worked out from the ingredients you actually have; one tap logs a serving.
- **Languages**: food names and search work in English, French, Spanish, Arabic, German, Italian, Portuguese and Turkish (pick "Food names in" at the top right; you can always search in any of them). The rest of the interface stays English.
- **Many more foods**: about 400 dishes and foods from the Maghreb, the Middle East, Turkey, the Caucasus and Persia, Europe, India and Pakistan, East and South-East Asia, Africa and Latin America (couscous royal, rfissa, lablabi, lahmacun, injera, doro wat, pozole, ají de gallina…), 260 recipe ingredients, plus the USDA list as before.

**Open data.** I looked for existing open recipe data on GitHub first. Nothing was usable as is: jakevdp/open-recipe-data (CC BY, scraped and unstructured), TheMealDB (its free key is meant for development and education; releasing a public app on an app store needs a paid supporter key), IndicRecipeNutri-dataset (CC BY-NC-SA, non-commercial, no instructions) and CJStandingwater/Cookbook (MIT, nicely structured but only a handful of recipes). So the recipes are original, written for Charge, in `src/data/recipes.ts`; ingredient nutrition and the 8-language names are in `src/data/ingredients.ts`; world dishes in `src/data/worldfoods.ts`. All are plain text tables, easy to extend. Nutrition values are estimates.

**Where things are (food).** `src/lib/food-index.ts` (search in 8 languages), `src/lib/recipes.ts` (matching, ranking, equipment, diets), `src/app/actions/food.ts` (log, menu, kitchen), components `FoodHub`, `FoodTracker`, `MenuManager`, `RecipeFinder`, `AddFoodSheet`. New tables: `menu_item`, `menu_applied`, `kitchen`; new column `food_log.menu_item_id`.

## v7 and v8 changes

Update steps: `npm install` (adds `@zxing/browser` and `@zxing/library` for the barcode scanner), `npm run db:push` (new tables and columns, never touches your data), `npm run dev`.

**Workouts**
- **Plate calculator and progression.** Barbell moves have a *Plates* button in the workout that shows which plates go on each side of the bar (set which plates you own). After a session the app suggests what to try next time: more weight once every set hits the top of the rep range, stay put otherwise, ease off if it looked too heavy, and a **deload** (about 10% lighter) when the last three sessions showed no gain.
- **Programs.** Ready-made programs in *Programs*: Starting Strength style, GZCLP style, 5/3/1, Push/Pull/Legs and Upper/Lower. Any routine or program can be shared with a link and copied by someone else.
- **Exercise extras.** Equipment, level, mechanic, force and the muscles come from free-exercise-db itself. On top of that, 79 exercises also show "variation of" links, a one-line description, a demo-video link, other names or tips taken from the exercemus/exercises data (its code is MIT; its data says nothing different for these items. The one exercise there that carries a CC-BY-SA licence is left out). Most exercises have no extras: that data simply does not exist for them.
- **Recovery and rotation (the important one).** `src/lib/recovery.ts` gives each routine a muscle load (1 per hard set for the main muscle, 0.2 for helpers). A muscle that was hit hard stays "recovering" for 48 h (big muscles), 36 h (arms) or 24 h (small ones). The Workouts page shows a *recovering* chip, the time since you last did each workout ("2 days ago"), and a warning when two workouts in a row train the same muscle (the "Up next" card on Home shows last-done and recovery too), including the wrap from the last workout of the cycle back to the first.
- **Splits.** `src/lib/splits.ts` has Push/Pull/Legs (3 or 6 days), Upper/Lower (2 or 4), Full body (2 or 3, flagged as needing a rest day between), Bro split (4 or 5), and PPL + Upper/Lower. The old Push-Pull-Legs-Push 4-day cycle is gone: a 4-day plan now uses Upper/Lower or a split whose neighbours never overlap. `npx tsx` over every split, goal, level and equipment finds no clashes.
- **Assistant.** After a plan it asks how much time you have, for each workout or all, and trims or adds exercises and sets to fit ("about 55 min"). Choices are stacked at the same width. Goal (muscle, strength, fat loss, general) now changes sets, reps and rest.
- **Inputs and sounds.** Weight and reps accept only numbers (and `-`). Each action has its own sound: add set, remove set, tick, untick, timer +15 / -15, skip, finish. Sounds and vibration each have their own setting.
- **History.** Exercise names and their numbers sit close together and are bigger.

**Body**
- **Photos and measures**, **muscle map** (front and back figure, last 7 or 30 days, shaded by sets) and **strength graphs** (best estimated 1-rep max per lift, also as a multiple of bodyweight).
- **Quick weight.** The scale chip at the top of every page (sidebar on desktop, header on phone) and a "Change weight" button on Home open the same small sheet.

**Levels**
- Sign-up asks how long you have trained: under 6 months, 6 months to 2 years, 2 to 5 years, more than 5 years. That gives **four levels**: beginner, intermediate, advanced, expert (expert plans use the advanced engine). Four because the 2 to 5 and 5+ groups need different volume. The level rises on its own as the months pass and Home shows a one-time "you levelled up" card. Older accounts are filled in from their old level.

**Settings** are split into two tabs: *Personal info* (name, body, goal, level, injuries) and *App settings* (username, password, units including height in cm or ft/in, sound, vibration, theme, delete account). The tab is in the address (`?tab=app`).

**Food**
- **Shopping list.** Add items by typing or from a recipe or the week plan, grouped by shop aisle. "I bought these" moves them into what you have, so the recipe finder knows.
- **Barcode scan** (camera, or type the number) looks the product up in Open Food Facts (ODbL, credit shown). Set `OFF_URL` to use another server. Unknown barcodes can be saved as your own food.
- **Log by piece.** Eggs, bananas, apples, bread slices, tomatoes and about 40 more foods ask "How many?" with a stepper (halves allowed) instead of grams; "In grams" is one tap away. Typing `2 eggs, 1 banana, 2 slices bread` works too. Weights per piece are in `src/lib/pieces.ts`.
- **Search order.** Everyday foods come first ("boiled" gives egg and potato, not goat); cooking words alone no longer match odd dishes.
- **Cookbook and cook mode.** Write recipes in Cooklang (`@eggs{2}`, `~{10%minutes}`), get nutrition, scale servings, and cook step by step with timers (screen kept awake).
- **Import from a link** reads a recipe page. Private addresses are blocked unless `ALLOW_PRIVATE_FETCH=1`, which is only for local tests.
- **Week plan.** Put recipes on meals, see the calories add up, log a planned meal, and send everything you need to the shopping list.

**Stock.** Tap a type (Whey protein, Creatine...) and its name shows faded in the Name box. Type a name and yours is used; leave it empty and the type becomes the name.

**Community.** It reopens on the tab you left, Rooms or Messages.

**Exercises.** No "Show more" button: the next 30 load by themselves as you near the bottom.

Credits for this version: [Open Food Facts](https://world.openfoodfacts.org) (ODbL), [exercemus/exercises](https://github.com/exercemus/exercises) (MIT), [Cooklang](https://cooklang.org) (spec).

## v9: fact-check, licences, North African recipes

Update steps: none needed (no new packages, no database change). Optional: set `CONTACT_URL` (see `.env.example`).

**What was checked, and what changed**
- **Ingredient nutrition.** Every row's calories were checked against its protein, carbs and fat (4/4/9), and values that looked off were compared with USDA or label figures. Wrong values, serving weights, diet flags (meat, fish, dairy, gluten, nuts, alcohol…) and translations were corrected. Examples: stock cubes and miso now count as gluten, curry paste as shellfish, chicken stock as meat. Rows I could not confirm from a source remain estimates, for example dried nori and the goat and sausage rows.
- **"Count by piece" weights** ("2 eggs", "1 banana"): rewritten on USDA medium-size portions, and run against every USDA name so dishes ("Orange chicken", "Egg roll") are never mistaken for the fruit or egg.
- **Training rules.** The formulas (Epley 1RM, +2.5 kg step, 8% deload guard, 5/3/1 weeks, GZCLP, Starting Strength) were re-read. The recovery times are now worded as a rule of thumb (about 48 h for big muscles; people differ) instead of a fact. The Starting Strength program says it is a simplified version.
- **Recipes (127).** Calories per serving and grams per serving were recomputed for every recipe and all fit normal meals. Diet filters were re-run against the changed flags: jollof rice now accepts vegetable stock, and the oat balls accept maple syrup, so vegetarians and vegans can make them.
- **Licences and credits.** Checked against the sources: free-exercise-db is Unlicense; exercemus code is MIT but its data carries a licence per exercise, so only the entries without one are used and the single CC-BY-SA item is left out; Open Food Facts data is ODbL (images CC BY-SA, which Charge does not use); USDA data is public domain; fonts are OFL or Apache 2.0 (all eight are now listed). The "Exercise extras" claim was too big and is fixed: only 79 exercises have extras.
- **OpenStreetMap rules.** The place search used to fire while you typed, which the public Nominatim server does not allow. It now runs on Enter or the search button. The User-Agent now carries a contact (`CONTACT_URL`). The text about your position was corrected: it is sent to the server to find places (not saved).
- **Not verified:** the muscle tags of the 895 exercises come from free-exercise-db as they are. A scripted check found a few questionable ones (for example "Side Leg Raises" is tagged adductors). World-dish values (about 400 rows) are estimates from typical recipes, checked for calorie consistency but not against a lab source.

**New**
- **19 North African recipes** (Morocco, Tunisia, Algeria, Egypt): harira, lablabi, brik, ojja merguez, mechouia, zaalouk, carrot and beetroot salads, orange and cinnamon, baghrir, vegetable tagine, chermoula fish, harissa chicken, merguez couscous, chorba, lamb couscous, red lentil soup, hawawshi and sayadeya. They are original texts written for Charge.
- **Your data.** Settings, "Your data": download everything as JSON, or all your sets as CSV for a spreadsheet. Progress photos, chat and community posts are not included.

**Compared with other open-source apps** (wger, Liftosaur, OpenNutriTracker, Mealie, Tandoor…): the roadmap features are all in. Ideas used from them: shopping list from recipes, plate calculator and progression, programs, barcode lookup, recipe import, cook mode. Data used from them: free-exercise-db, exercemus extras, Open Food Facts, USDA. Not built yet: supersets, RPE/RIR logging, water and fasting trackers, importing history from other apps.

## v17: a black-and-white look, a simpler home page, and ways to change each exercise

Update steps: put the new files in your project, then `git add . && git commit -m "v17" && git push`. Vercel redeploys by itself. There are no new tables or columns, so there is nothing to do on the database (open `/api/health`, it should still say `"database":"ready"`). Locally: `npm install`, `npm run dev` as before. The phone-app icon and colours are black and white now: on a phone, remove the old home-screen icon and add the app again to see the new one.

**What you asked for.** A minimalist template (no vibrant colours, only the basics, sharp slim edges, mostly black and white); a home page with only the basics; and "search for and add all the different types and variations and the hand, foot and arm placements" for most exercises. Ideas from the JEFIT app come next, in v18.

**The new look.**
- Black, white and greys only, one font (Instrument Sans), square corners everywhere, thin lines, no shadows. Nothing is shown by colour alone: a goal check says its result in words with a bar mark, a weight plate shows its number, a pressed button is filled in black.
- Motion is short and quiet: fades, and the pop-up panels slide up from the bottom. People who ask their phone for less motion get fades only.
- Exercise photos are shown in grey so they fit the rest. The share-link preview picture is black and white too.
- The look comes from `src/config/theme.json` (the tokens), `src/styles/mono-palette.css` (turns every colour name the old code used into one grey ramp) and `src/styles/minimal.css` (square corners, no shadows, focus ring). Change the tokens and every page follows.
- Removed because they only worked with colour: the landing page's animated demos, the barbell with coloured plates on the home page, and the colour you could give each workout.

**The home page.** Greeting and one line about your week, the short tour (until you tap "Got it"), **Up next**, and your latest workouts. Moved: sleep and the muscles you trained this week to **Body**, daily targets to **Food**, reorder alerts to **Stock**, older workouts to **History**. We can decide together what else belongs on the home page.

**Ways to change an exercise** (open any lifting exercise, then "Ways to change it").
- **20 families** of lifts (bench press and chest presses, push-ups, pull-ups and pulldowns, rows, squats, leg press, deadlifts, lunges, hip thrusts, calf raises, curls, triceps, dips, shoulder presses, lateral raises, flyes, hamstring curls, leg extensions, wrist curls, crunches) with **64 changes**: **hands** 15 (grip width, which way the palms face, the handle or bar), **body** 15 (leaning, where the bar sits, pausing, seat angle, in front of or behind the neck), **feet** 11 (stance width, which way the toes point, heel height, step direction), **arms** 8 (elbow position, where the upper arm is), **legs** 7 (one leg or two, how much the knees bend), **bench** 2 (angle), and six comparisons of equipment (EZ bar, straight bar or dumbbells; barbell or machine; dumbbell or cable) and of two pairs of lifts (row or pulldown, which shows in both families, and hip thrust or squat). So "64" counts that one comparison twice. Each change lists the options, what each one does, and the other versions in the library, which you can tap to open.
- **431 of the 656 lifting exercises** in the library are in a family. That is **most, not all**: the other 225 show no section, and cardio and stretching are not covered. The Methods page says so.
- **How sure is Charge?** Every change has a label: *Well supported* (3: two or more studies point the same way), *Some evidence* (19: one study, with the link), *Plain anatomy* (12: how the muscle or the exercise works, not a study result), *Mixed evidence* (2: studies disagree) and *Limited evidence* (28: a common teaching; I found no study I could read that tests it). 24 studies are listed with links.
- **What the studies can and cannot tell you.** Most put sensors on the skin to see how active a muscle is in one session (surface EMG). That shows effort, not growth. Six measured growth over 8 to 12 weeks. The studies are small (usually 8 to 40 people, one had 63) and several had only men. Treat a change as a lead for choosing between versions, not as a ranking. Some other studies exist that I could not open, which is part of why many changes say "limited evidence".
- **15 exercises added** that were missing: Archer Push-Up, Pike Push-Up, Wide-Grip Pull-Up, Wide-Grip Seated Cable Row, Wide-Grip Bent-Over Barbell Row, Pendlay Row, Heel-Elevated Goblet Squat, Low-Bar Barbell Squat, Pause Barbell Squat, Single-Leg Press, Lateral Lunge, Curtsy Lunge, Cossack Squat, Bulgarian Split Squat and Neutral-Grip Dumbbell Shoulder Press (910 exercises in all). Their steps and tips are original texts written for Charge. The free library has no photos for them, so the page says so and points to the video search.
- **Search by grip and placement.** The library search also knows how an exercise is held or placed: "neutral grip pull-up" finds the V-Bar Pullup, "nordic" finds the Natural Glute Ham Raise, "sumo squat" finds the Wide Stance Barbell Squat, "rear foot elevated" finds the Bulgarian Split Squat (65 extra search phrases on existing exercises).
- Where it lives: `src/data/variations.json`, `src/data/variation-exercises.json`, `src/lib/variations.ts`, the studies in `SOURCES` in `src/lib/methods.ts`. `npm run check:variations` (11 checks) verifies that every study named is in the list, that a "well supported" change has two studies, that no line over-promises, and that the new exercises are complete.

**Fixed on the way.**
- The onboarding page had no page title; it has one now.
- The limit tiles in Settings and the "Use it" button next to a suggested rest now have spoken names that start with the words you see on them.
- The faint "(opens a new tab)" note on the video links in the exercise sheet is darker.
- The open chat in the chat list is marked with a thin black bar and a light grey fill. The old tint made the time text on it too faint to read.

**Honest limits.** Tested in real Chromium on a production build, in light and dark, at desktop (1280) and phone (400) width:
- the 7 test files from v16 (222 browser checks: sharing, the Hub, chats, limits, admin actions), all passing again on the new look;
- a new test file for the exercise changes (78 checks): search by grip and stance, the "Ways to change it" panel, tapping through to another version, the 15 new exercises, an exercise with no family, the Methods page, and the accessibility scan in light and dark on desktop and phone;
- every one of the 22 pages in light and dark on desktop and phone (88 page checks): status 200, no sideways scrolling, no page errors, nothing coloured, rounded or shadowed, and no WCAG A/AA problems found by axe;
- 96 code checks in 7 scripts (`npm run check:schema`, `check:share`, `check:muscle`, `check:rest`, `check:heads`, `check:sides`, `check:variations`) and a clean type check.
The database files are identical to v16, so I did not run a new upgrade test.

**Not tested, or only partly.**
- The real Vercel and Turso setup (I cannot reach them), and a real phone. Phone width was tested in a desktop browser, so the home-screen icon, touch feel and the phone's own share sheet are untested. The v16 limits (how a shared link looks inside Instagram or WhatsApp, the Facebook, Reddit and LinkedIn share addresses) still apply.
- The new look was checked by automatic scans (colour, corners, shadows, contrast) and by looking at screenshots of every page. Whether it is the look you want is your call: tell me what to change.
- The exercise changes are only as good as their sources. I cite only studies I could open and read; several publisher sites (PubMed among them) refused my requests, so some changes say "limited evidence" even though a study may exist. Most studies measure muscle activity, not growth, and are small. The 15 new exercises have no photos (the free library has none for them), and their muscle tags were copied from a close match, not taken from another source.
- Coverage is **most, not all**: 431 of 656 lifting exercises are in a family.
- Services my sandbox cannot reach (map tiles, Open Food Facts, Google) were tested with a local stand-in where a test needed them.

## v16: share workouts, training plans and weeks of meals

Update steps: put the new files in your project, then `git add . && git commit -m "v16" && git push`. Vercel redeploys by itself and the site adds the new tables by itself (the v15.1 check: 4 new tables and 1 new column; open `/api/health`, it should still say `"database":"ready"`). **Check `NEXT_PUBLIC_APP_URL` on Vercel first**: it must be your real public address (for example `https://chargeapp.com`), because copied links and the preview pictures use it, and it is read when the site is built (change it, then redeploy). Optional: `ADMIN_EMAILS` also lets an admin clear the reports on a shared item or delete it. Locally: `npm install`, `npm run dev` as before.

**What you asked for.** People can share workouts and week plans through the usual share options or the in-app message panel, publish them in the in-app hub, and rate each other. How I read it: "week planning" is a **training plan** (your rotation: the workouts in order, one can come back, like Push, Pull, Legs, Push) and a **week of meals** (one week of the meal planner). "Rate each other" is people giving **1 to 5 stars to each other's published workouts, plans and meal weeks** (not your own, one rating per person, you can change it); each Hub card also shows the author's average over everything they published.

**What changed.**
- **A Share button** on every workout (Workouts page), **Share my plan** (needs at least 2 different workouts in your rotation) and **Share week** in the meal planner.
- **The share panel**: Copy link; **Share…** opens the phone's own share sheet, which is how you reach **Instagram, Snapchat, TikTok, Discord** and every other app (they have no web share address, so a website cannot open them directly; Copy link works for them too); buttons for WhatsApp, Telegram, Email, Text message, X, Facebook, Reddit and LinkedIn; **Send in a Charge chat** (pick a chat, it arrives as a card).
- **The link** (`/s/…`): anyone can open it and see what is inside without an account (exercises, sets × reps, rest, supersets, each side; or days and meals). People who are logged in can save a copy: a workout or plan goes into My workouts (a plan can also become their rotation), meals go into the planner for the week they pick (what they already planned stays). People who are not logged in are asked to log in or sign up and come back to the same link afterwards (only `/s/` links; anything else in `?next=` is ignored). The link has a preview picture (title, kind, summary, author, stars) for chats and social apps, and tells search engines not to index it.
- **Hub** (Community, then Hub): browse what people published, filter All / Workouts / Plans / Meals, sort Top rated / Newest / Most saved, rate, report, save a copy. **What I shared** lists your own with "Open and manage".
- **Managing a share** (open it as its owner): rename, add a note, publish or take it out of the Hub, stop sharing (the link then says "This link doesn't work any more").
- **In chats** a shared item is a card with a link; its Options menu can copy the link.

**Privacy.** Only exercise and recipe ids, sets, reps, rest, supersets and "each side" are shared. Never your weights, history, body data or email. A published item shows your username. Your own custom recipes are left out, and the page says how many. A share is a **snapshot**: changing your workout later does not change the link, and sharing the changed workout makes a new link (the same content shared again gives the same link).

**Fairness.** "Top rated" ranks by (stars + 3.5 × 3) / (votes + 3), so one 5-star vote does not beat fifty 4.8s. An item reported by **3 different people** leaves the Hub and its link stops working for everyone except its author and admins (an admin sees "Hidden after reports" with **Clear the reports** and **Delete**). Limits per hour: 30 new links, 10 publish changes, 60 ratings; saving copies slows down after 40 workouts in 10 minutes.

**Fixed on the way.**
- Chats: if you were removed from a chat or it was deleted, the open window now takes you back to your chat list.
- Saving a shared workout keeps "your usual rest" (rest can be empty) and "each side" for one-arm and one-leg exercises.
- The older workout share code now has size limits (8 workouts, 20 exercises each).
- Pop-up panels: keyboard focus moves into the panel, Tab stays inside it, Escape closes it and focus goes back to where it was.
- Reporting something always shows "Thanks, reported" (when it was the third report, the page used to turn into "doesn't work" first).
- Accessibility scan (axe) on the new screens: the faint rating counts and week label, the chat avatar and your own message times are darker, and the muscle balance rows and the chat header now have names that start with what is written on them.

**How the Share buttons were checked.** The Telegram, WhatsApp and X addresses match their official documentation. Facebook (`sharer.php?u=`), Reddit (`submit?url=&title=`) and LinkedIn (`share-offsite/?url=`) are the long-used formats, but **I could not open their documentation from here to confirm them**. Email (`mailto:`) and Text message (`sms:`) are standard, but phones differ.

**Honest limits.** Tested in real Chromium on a production build with five test accounts (light and dark, desktop and phone width): the owner's view, guests and logged-in people, returning after login or sign-up, saving a workout, a plan and a week of meals, ratings, reports and hiding, chat cards, the Hub (browse, filter, sort, rate), admin actions, the hourly limits, all 14 app pages, and the accessibility scan. On the final build 222 browser checks in 7 test files and 23 code checks (`npm run check:share`) all pass; earlier runs found the problems listed under "Fixed on the way" and the test mistakes were corrected, not hidden. The upgrade path was tested too: from a database without the 4 new tables and the new chat column, the site added them back (33 to 37 tables, 29 to 31 indexes) and kept every row. **Not tested:** the real Vercel and Turso setup (I cannot reach them); a real phone's share sheet (a stand-in was used); how a link looks inside Instagram, WhatsApp and the others (needs your public address when the site is built; the picture itself was checked, 1200 × 630, with its fonts bundled in `assets/og/`, but not on Vercel); the sign-up, onboarding and back-to-the-link path was tested by saving the profile in the database and then using the real "Go to my dashboard" step, not by filling in every onboarding step. Three accounts can hide someone's item by reporting it (an admin can undo that). `robots.txt` still has the template's placeholder Host and Sitemap lines for example.com (untouched); `/s/` pages are not blocked there because preview crawlers need to read them, they are marked noindex instead.

## v15.1: the site creates its own database tables (fix for "Something went wrong" on sign-up)

Update steps: put the new files in your project, then `git add . && git commit -m "v15.1" && git push`. Vercel redeploys by itself. Open `https://your-site/api/health` (it should say `"database":"ready"`), then sign up. There is nothing to run on your computer. Locally: `npm install`, then `npm run dev` as before (the local database is repaired at start too).

**What went wrong.** After putting the site online, sign-up failed with "Something went wrong. Please try again." and the Vercel log said `no such table: rate_limit`. The online (Turso) database had no tables. Sign-up looks in the `rate_limit` table first, so it was the first thing to fail. Creating the tables online was a separate step (`npm run db:push:prod`, with the values in `.env.production`) that is easy to miss: the older README line "run `npm run db:push` once with those variables" read as if the command picked up `.env.local`, but it only ever worked on the local file.

**What changed.**
- **The site checks its tables when it starts and creates whatever is missing**: tables, columns that a later version added, and indexes. It only adds, it never changes or deletes anything that is there. After the first check it does nothing more, and an up-to-date database costs one quick look at start. If it cannot (wrong address, a token that may not write, database unreachable) it writes a line starting with `[db]` in the log and the site still starts. Sign-up and sign-in also make sure of it once, for hosting that skips the start-up step.
- **New page `/api/health`**: shows `"database":"ready"`, or one plain sentence about what to fix (the database, or the address settings). It shows no secrets.
- **Sign-up says what happened.** A server problem now shows "Our server had a problem, so nothing was saved. Please try again in a minute." Other problems (email already used, password too short) keep their own message.
- **A different address no longer blocks sign-up.** The addresses Vercel gives the project itself are now trusted for sign-in, and used as the site address when `BETTER_AUTH_URL` is not set. (A page that does not match `NEXT_PUBLIC_APP_URL` is only flagged on `/api/health`.)
- **`npm run db:push:prod` is clearer.** It says which database it writes to ("online, your-db.turso.io"), stops with instructions if `.env.production` has no online `DATABASE_URL`, and ends with "Database is up to date: all 33 tables are there." Needs Node 20.6 or newer.
- `DEPLOY.md` has a new "If something goes wrong" table. `.env.example` says the tables are made by the site.
- The list of tables the site builds from is `src/db/schema.sql.json`, made from `src/db/schema.ts` (`npm run build` refreshes it; if you change `schema.ts`, run `node scripts/schema-sql.mjs`). New check: `npm run check:schema` (11 checks: empty database, an older database keeps every row, a dropped table or index comes back, two servers starting at the same moment, the fallback way of asking the database, a failing database never stops the site, and that the file matches `schema.ts`).

**Honest limits.** Tested in real Chromium (light and dark, desktop and phone width) on a production build: sign-up and sign-in on a brand-new empty database (the exact failure, reproduced first, then gone), a copy of my test database made to look like v14 (one table and four columns missing, all 26 workouts and 163 sets kept), and `npm run dev` on an empty database. **I cannot reach your Turso database**, so the online connection itself is not tested here. It uses the same libSQL client your site already uses (your log shows it reaches Turso and the token works), and the table check has a second way to ask in case the server refuses the first. The token must be allowed to write. `NEXT_PUBLIC_APP_URL` is read when the site is built, so changing it needs a redeploy.

## v15: pick exercises on a body map, log each arm or leg on its own

Update steps: `npm install`, `npm run db:push`, then `npm run dev`. `db:push` adds four columns (`routine_exercise.per_side`, `workout_exercise.per_side`, `workout_set.weight_kg_r`, `workout_set.reps_r`) and never touches existing data; every set you logged before reads exactly as it did (checked on a copy of a v14-shaped database: 25 workouts and 162 sets before and after, the second run adds nothing). On the real site run `npm run db:push:prod` before deploying. New checks: `npm run check:partsearch` (15 checks) and `npm run check:sides` (10 checks); `check:muscle` (17), `check:rest` (10) and `check:heads` (14) still pass.

**Pick exercises on a body map (new)**
- When you add exercises to a workout (the workout editor or a live workout) the picker now has two tabs, **Search** and **Body map**, and there is a **Pick on body map** button next to "+ Add exercise". "+ Add exercise" opens on the tab you used last.
- The map is a plain line drawing of the front and the back of the body (thick lines, straight edges, no shading). 17 spots you can tap. Front: chest, abs and obliques, quads, calves, shoulders, biceps, forearms. Back: glutes, hamstrings, calves, lower back, lats, mid-back, upper traps, rear delts, triceps, forearms.
- **Tap once**: the muscle lights up (a light fill with a soft glow on the dark theme, a darkened fill on the light theme) and its name appears. **Tap again**: it opens. Tapping empty space clears the highlight.
- **8 muscles are split into parts** (19 in all, the same parts as v14: upper and middle/lower chest; lats, mid-back, upper traps; front, side and rear delts and the rotator cuff; biceps and the elbow flexors under it; triceps long head and side/inner heads; rectus femoris and the other quads; main hamstrings and short head; gastrocnemius and soleus). They open to a **close-up drawing of that muscle**: one tap lights a part and says what it is and where it sits, a second tap selects it (filled in the main colour). Select one part or several; the buttons under the drawing do the same for people who prefer them. Glutes, abs, lower back and forearms have no parts, so they go straight to their exercises.
- **Results** are the exercises that work the parts you picked, in two lists: **Built for this** (they work a part you picked as a main part) and **Also works it** (they only help). Take the ones you like: the picker stays open ("Added ✓", and "Done · N added" at the top), so you can add several in a row. A bar at the top takes you **back to the close-up or to the body map in one tap**, with the muscle still lit, so you never start over. Swapping an exercise still picks once and closes.
- **The list is sorted for your goal** (the one in your profile). Higher up: exercises from the short list Charge builds its plans from (+3), big multi-joint lifts before single-joint work (+2; for a strength goal +4, then +1 more for a barbell, 0 for a dumbbell and -2 for anything else; none for an endurance goal, because that work is lighter loads and more reps), exercises that the muscle-part data is surer about (+2 or +1), exercises that work several of the parts you picked together (+4 for each extra part), and movements your workout does not have yet (+2). Lower down: exercises above your level, chain, band or speed variations of a lift (-3), exercises hard on an area you marked "careful" (-2, with a warning), and a repeat of a movement that is already higher up (-1.5 each, so the top of the list is varied). Anything on an area you marked "avoid" is hidden (and counted), and only the equipment you have is shown unless you tick "Any equipment". **These weights are Charge's own choices, not a study result**; the "How is this sorted?" panel in the picker says the same.
- The Search tab and the map now also include the library's **powerlifting** lifts (hip thrust, sumo deadlift, good morning and others), which the v14 search left out. Stretches, cardio, jumps, strongman and Olympic lifts are still not offered when you build a workout.
- Speed: a search took about 0.1 s in my tests (local production build). The exercise library stays on the server; none of it is sent to the browser (checked in the built files).
- **Honest limits.** Only 446 of the 895 library exercises can be placed in a part (see v14); the others still show for the whole muscle, and the results say how many ("N more work the chest, but Charge cannot tell which part"). The drawings are simplified, not an anatomy atlas, and the parts of the back follow the library's labels, not a study. The ordering is a rule of thumb, not a prescription.

**Log each arm or leg on its own (new)**
- Every exercise in a live workout has an **Each side** button. For names that look one-sided (one-arm, single-leg, lunges, split squats, step-ups, kickbacks, concentration curls and similar) a hint under the sets offers it; it is never switched on by the name alone. With it on, every set has a **left and a right line, each with its own weight and reps**. Turning it on starts the right side equal to the left, so you only change what differs.
- A set can only be ticked when both sides are filled in, and the message says which side is missing ("Enter the right weight and reps first").
- In a saved workout each exercise has an **Each side separately** tick, so a workout started from it begins that way. An exercise also starts per side by itself when you did it per side last time, and **Previous** then shows what each side did.
- **How it is counted.** Volume adds both sides (20 kg × 10 on the left and 20 kg × 8 on the right is 360 kg). A set counts once as a set (sets per muscle, set counts on the exercise sheet). Records and charts use your stronger side. The weight suggestion for next time follows your **weaker** side, so a lagging side is not hidden; the +2.5 kg step needs the weaker side to have reached the top of the rep range. The suggested next weight in a live workout also reads your weaker side. History shows "L 20×10 · R 20×8" and the exercise sheet shows Left and Right on their own lines.
- **Your data.** The CSV export gets three columns at the end (`per_side`, `weight_kg_right`, `reps_right`); for a per-side row `weight_kg` and `reps` are the left side. The JSON export carries `weightKgR` and `repsR` and says so in its note. Ordinary sets are exported exactly as before.
- Switching "Each side" off is refused while a finished set has different left and right numbers (the reason shows on the exercise); otherwise the right side is dropped.
- **Honest limits.** "Each side" is your choice per exercise and it is on every exercise. The hint that offers it is based on the exercise name only (words like one-arm, single-leg, unilateral, lunge, split squat, step-up, kickback, concentration curl, pistol, Bulgarian), so a one-sided exercise whose name does not use such words gets no hint; switch it on yourself. Muscle balance and recovery count a one-arm set once, as any other set.

**Also fixed.** The suggestion rows in Muscle balance ran off the right edge of a 390 px wide phone screen (found by the new phone test); they now stay inside the screen.

**Honest limits of this version.** Tested in a real browser (Chromium) on a production build with a local database, in light and dark mode, at 1280 px (desktop) and 390 to 400 px (phone) wide: the whole body-map flow (every muscle on both halves, every part, ranking, adding several, going back, keyboard, accessibility scan) and the left/right flow (different numbers per side, ticking rules, volume, saving and reloading, finishing, history, CSV and JSON export, exercise sheet, routine setting), plus a 17-page smoke test and an automated accessibility scan. Not tested: a real phone or a real touch screen (the phone tests use Chromium's phone mode with touch taps); the live site on Vercel and Turso; the gym finder (OpenStreetMap) and the Open Food Facts lookup against their real servers (they were blocked or mocked in my tests). The Next.js documentation folder that `AGENTS.md` points to (`node_modules/next/dist/docs`) is not in this install, so I could not read it.

## v14: parts of each muscle, automatic rest for every exercise

Update steps: `npm install`, then `npm run dev`. There is **no database change** in this version (`npm run db:push` is safe to run but adds nothing). If you are putting the site online for the first time, follow `DEPLOY.md` (it includes `npm run db:push:prod`). New checks: `npm run check:heads` (14 checks) and `npm run check:rest` (10 checks); `npm run check:muscle` now runs 17.

**Parts of a muscle (new)**
- Before, an incline bench and a flat bench were just "two chest exercises". Charge now knows **19 parts of 8 muscles**: upper and middle/lower chest; front, side and rear delts and the rotator cuff; the triceps long head and the side/inner heads; the biceps and the elbow flexors under it; lats, mid-back and upper traps; the rectus femoris and the knee-only quads; the main hamstrings and the short head; gastrocnemius and soleus.
- Every exercise that can be placed has a **"Which part of the muscle"** block on its sheet: the part it mainly works ("main"), the parts it also works ("also"), why, where those parts are, how sure Charge is, and the studies.
- **Muscle balance** (the goal check on the Workouts page, in the workout editor and in the assistant) now shows, for each muscle that has parts, the sets that mainly work each part and the sets that work it partly. Example: a flat bench counts as "main" for the middle and lower chest and "partly" for the upper chest; an incline press is the other way round.
- **Plan tips.** When a muscle already gets enough work (at least 6 hard sets in the plan, 9 for side and rear delts) but one of its parts has no main sets, and there is an exercise you could add with your equipment, the assistant says so and offers it. At most 2 of these tips at a time. The 6, the 9 and the 2 are Charge's own choices, not research.
- **Honest limits.** 446 of the 895 library exercises get a part (29 "well supported", 178 "some evidence", 239 "limited evidence"). The others cannot be placed and count for the whole muscle only (shown as "not split"). Most of the research measures how active a muscle is during one session (surface EMG), which is not the same as how much it grows; only the triceps, hamstring and leg-extension studies cited on the Methods page measured growth. The biceps are not split into long and short head because I found no study that supports it. The back parts follow the library's labels, not a study. Splitting a muscle into parts is a way to plan your week, not a map of what will grow.

**Automatic rest between sets (for every exercise)**
- Before, only plans made by the assistant had goal-based rests, and they depended on where an exercise sat in the workout. Now **each exercise gets its own rest from the exercise itself and your goal**: five kinds of exercise (heavy multi-joint, other multi-joint, single-joint on a big muscle, small muscle or hold or stretch, explosive) times six goals. A heavy squat gets more than a cable curl, and a strength goal gets more than fat loss. The whole table is on the Methods page (Rest between sets).
- Where it shows: the exercise sheet ("Suggested rest between sets"), the rest panel of a live workout ("Suggested for your goal ... Use it"), each row of the workout editor (with a "Use it" button and one button that sets it for the whole workout), and as the starting rest of every exercise you add or swap in. A routine saved by an older version with blank rests gets the suggested rests when you start it.
- A rest you chose yourself is kept. Only when you swap to an exercise of a different kind does the new exercise bring its own suggestion (a rest that was just the automatic one stays automatic). After a superset, only the last exercise has a rest: the longest of the rests its exercises would get on their own (Charge's own rule, no study).
- Settings: "Rest between sets" is now the **Backup rest**, used only for an exercise that has none.
- **Where the numbers come from.** Every value sits inside the range the workout check already accepts for that goal. The ranges rest on the American College of Sports Medicine position stand (2009), Willardson (2006), Schoenfeld et al. (2016) and Singer et al. (2024, a meta-analysis of 9 studies: resting longer than about 60 seconds gave a small advantage for muscle size, and past about 90 seconds no clear extra). **The exact seconds are Charge's own choices inside those ranges**, a starting point, not a law: if your reps fall off, rest longer.

**Library fix.** The library's "single-joint or multi-joint" field is empty or wrong for some exercises, and rest depends on it. 31 entries are corrected in `src/data/mechanic-fixes.json` (19 empty fields filled in, 12 wrong values changed). Four lifts still have no value (Double Kettlebell Windmill, Kettlebell Figure 8, Reverse Hyperextension, Side Bridge) and count as single-joint.

**Also fixed (found by the accessibility checks):** the workout editor had no page heading; the red Remove and Delete text was too light on the grey background; heading levels on the Methods page and in Muscle balance now go in order; the rest table on the Methods page can be scrolled with the keyboard on a small screen.

**Honest limits.** Tested in a real browser (Chromium) on a production build with a local database, in light and dark mode at 1280 px and 400 px wide, on 17 pages each, with an automated accessibility scan. Not tested: a real phone; the live site on Vercel and Turso; the gym finder (OpenStreetMap) and the Open Food Facts lookup against their real servers (they were blocked or mocked in my tests). PubMed and PubMed Central block automated readers, so some references were read through publisher pages, open-access pages and summaries rather than the full paper; the title of the Maeo et al. triceps paper was taken from a summary page (sci-sport.com), not from PubMed, and its volume and pages are left out because I could not check them. The Next.js docs folder that the project guide mentions (`node_modules/next/dist/docs`) is not in this install, so Next.js code was checked by building and testing instead.

## v13: muscle balance, smarter swaps, skipped sets, sleep

Update steps: `npm install`, `npm run db:push` (new table `sleep_log` and new column `profile.sleep_goal_hours`; existing data is untouched), then `npm run dev`. On the real site run `npm run db:push:prod` before deploying. `npm run check:muscle` runs 10 checks on the muscle engine.

**Muscle balance (Workouts tab, assistant, Home)**
- Every workout and the whole plan are analysed for each muscle: not worked, only helped, light, good, high or over, with plain advice ("your chest is worked in three workouts, so here is an exercise that fits better", "no hamstring work", and so on) and one-tap Add / Swap buttons. The whole-plan view turns sets into **sets per week** using how often you really train (your last 4 weeks of workouts, needs at least 4).
- Home shows "this week": sets per muscle and which muscles are still recovering.
- A muscle trained directly by an exercise counts 1 set; a muscle that only helps counts a fifth of a set. This is Charge's own counting choice, applied the same way everywhere (Methods page, "Counting muscle work").
- Honest limits: the bands (for example 10 to 20 sets a week for muscle gain) and the recovery times (about 48 h for big muscles) are **rules of thumb**, not measurements. Only the "10 or more weekly sets" trend is backed by a study (Schoenfeld 2017 meta-analysis, a trend that was close to, not past, the usual significance line). The wording of the reference was partly read through summaries, not the journal page.

**Swap slider** (workout editor, live workout, assistant plan)
- Tap **Swap** to slide through exercises that train the same muscles, fit your goal, equipment, level and injury settings, and keep the workout balanced. When it saves time, a **superset** (two exercises back to back, for opposing muscles) is offered too. All motion is under 0.3 s and switches off with "reduce motion".
- In a live workout, sets you already finished stay with the old exercise and only the sets still to do move to the new one. Weights and reps are refilled from the last time you did the new exercise (before, the old exercise's weight was carried over).

**Skipped sets**
- Too tired? Tap the set type until it shows **S**, or use **Skip the rest** / **Skip exercise**. Skipped sets are never counted in volume, records, recovery or the muscle analysis, show as "N skipped" in History, and can be undone. No database change was needed (a skipped set is a set type, like warm-up).

**Sleep log**
- Home: log last night's hours, set a goal (default 8 h, you can change it), see the last 7 nights. The goal is yours: the American Academy of Sleep Medicine and the Sleep Research Society advise adults to sleep 7 or more hours (consensus statement, 2015).

**Where the muscle tags come from**
- Tags come from the open library free-exercise-db. They were **not all checked**. 33 exercises with a matching page in the NASM exercise library were compared: 9 agree, 18 differ only in "main" versus "helper" (kept, see the Methods page) and 6 were corrected, plus 6 variants of the same movement (deadlift family, box jumps, child's pose, side plank, floor bridge). Each fix lists its reason and source in `src/data/muscle-fixes.json`, and the Methods page and each exercise sheet show what was checked. The other exercises are not individually checked.
- Not used: ExRx.net (asks automated readers to stay out) and the NASM page for Bench Dips (it lists the muscles of a deadlift, a copy error on their page).
- The assistant no longer uses the Dumbbell Floor Press as the main chest press (the library tags it as a triceps exercise).

**Also in this version:** demo photos and links to demo videos for exercises, and the Methods page (`/exercises/methods`) explaining supersets, drop sets, rest-pause and the other training methods.

**Fixed:** Home logged a console error for people who set "reduce motion" (the count-up number started from a different value on the server). The live-workout screen now has a page heading, labelled table headers, valid list markup and more readable red text and timer.

**Honest limits:** I found no free dataset of licensed exercise GIFs or videos, so the demo links point to curated YouTube videos that I could not open from my test environment. The free ExerciseDB was not used because of its licence. The Next.js docs folder that the project guide mentions is not in this install, so Next.js code was checked by building and testing instead. Not tested: how the site behaves on a real phone, and the gym finder (OpenStreetMap) and the Open Food Facts lookup against the real servers (they were mocked in my tests).

## v11: polish and safety for the public site

Update steps: `npm install`, `npm run db:push` (new table `rate_limit`, existing data is untouched), then `npm run dev`. On the real site run `npm run db:push:prod` before deploying.

- **Sign-in protection.** After 3 wrong sign-in or sign-up attempts in 10 seconds from one address, the site answers "too many requests" for a moment. The counters are kept in the database, so this also works on Vercel. It only runs in production mode (`npm run build` then `npm start`, or on the live site), not in `npm run dev`.
- **Browser security headers** (in `next.config.mjs`): no content sniffing, no embedding in other sites, a safe referrer, HTTPS only, and location/camera allowed for this site only. A full Content-Security-Policy is not added yet: it must be tested against every map, font and image source first.
- **Readability.** Secondary grey text is darker (4.5:1 contrast or better on every tinted card), the green and blue section colours are darker, and dark mode no longer shows dim text where a component forgot its dark colour.
- **Motion.** No bouncy easing, no `transition: all`, and hover effects only on devices that can hover (so phones don't get stuck "hovered").
- **Speed.** Independent database reads on the history, settings, workout and routine pages now run together, and the Food tabs (recipes, week plan, my menu, shopping, my recipes) load their code only when opened (about 120 kB less JavaScript on first load of Food).
- Sidebars have names for screen readers.

## v10: goals, goal checks, new home page, 3D body, gyms fix

Update steps: `npm install` (new package: `three`), `npm run db:push` (new table `music_link`, existing data is untouched), then `npm run dev`.

**Goals and workouts**
- **Six goals** (build muscle, get stronger, lose fat, recomposition, stay in shape, **build endurance**). The numbers for each one (reps, rest, sets, session length, weekly sets, calories, protein, carbs) live in one file, `src/lib/goals.ts`, and the assistant, the workout check and the food check all read it, so they always agree.
- **The assistant builds different workouts for each goal** (heavy low-rep main lifts for strength, 12 to 25 reps and short rests for endurance, and so on).
- **No two plans are the same.** Each request mixes a per-user number with a fresh random one, picks between equally good rep/rest variants, and swaps in similar exercises. Two plans for the same person share most of the structure but not every exercise.

**Goal check (warnings and advice)**
- Every workout is checked against your goal and level: in the routine editor, in the assistant's proposal, and on *My workouts* (a chip on each card and a summary). It looks at reps, rest, sets, session length, weekly sets per muscle, push/pull balance, missing muscles and exercise order, and says what to change. Example: a 25-rep, 30-second-rest workout is flagged when your goal is to build muscle.
- **Food check** on the Food page: the day and the 7-day average against your calories, protein and carbs, with ideas that fit what you already eat (portions kept realistic), plus a weight-trend note.
- Honest limits: these are guidelines for healthy adults, not medical advice. The food-quality part is a keyword check, there is no fibre data, and the references in `goals.ts` were summarised, not re-checked paper by paper.

**New home page and sign-in/sign-up**
- Home: a hero where you pick a goal and the sample workout rebuilds itself with the numbers the app really uses, a before/after demo of the goal check, quick facts (exercise, recipe and goal counts come from the data), and scroll-in sections. All of it respects "reduce motion", light/dark and phones.
- Sign-in and sign-up: two panels, a bar that gets a plate for every field you fill in correctly, inline messages instead of one error, show/hide password, strength bar, Caps Lock hint, focus goes to the first problem. Field names and routes are unchanged.
- Fixed: on the first onboarding step, "That username is taken" was hidden behind a generic message.

**Body tab: 3D**
- The muscle map is now a 3D body (three.js, drawn from simple shapes, no model file) that you can drag, flick, turn with the arrow buttons or keys, jump to front/back, or let swing. Tap a muscle to see its sets. It only draws while it moves. Without WebGL it falls back to the flat drawing.

**Gyms fix**
- Overpass answers "200 OK" with an empty list when a query runs out of time. The app read that as "no gyms" and cached it for ten minutes. A timeout is now an error, the next mirror is tried, the query uses a bounding box (much cheaper for Overpass) and is split so pools, studios and shops can never block the main list. `OVERPASS_URL` can hold several comma-separated servers. Tested with a mock server only (the build sandbox cannot reach the public Overpass servers), so check it once on your own connection.

**Music launcher**
- Settings → App settings → *Music*: save links to your playlists (Spotify, YouTube Music, Apple Music, Deezer, SoundCloud, Anghami, Tidal, Amazon Music, Audiomack or any https link; up to 20). In a workout, the **♪ Music** button opens them in your own music app with one tap.
- Charge plays and stores no music. Your music app does the playing, so background play, lock-screen controls and offline downloads work as that app provides them. Only `https://` links to real websites are accepted.
- Why not a built-in player: YouTube's developer policies forbid background or audio-only playback, and copying a whole library into a browser is impractical. Not tested on a real phone: how each service's link opens in its app (usually straight into the installed app), and whether your phone keeps Charge's rest alert alive while the music app is in front.

**Console warnings fixed**
- React's "key in spread props" warning (muscle drawing) and Next's smooth-scroll notice (`data-scroll-behavior` on `<html>`).

Credits for this version: [three.js](https://threejs.org) (MIT).

**v12: sign-up answers now matter, calmer Workouts tab**
- New sign-up step "Pain and injuries" (neck, shoulders, elbows/wrists, lower back, hips, knees, ankles: Fine / Be careful / Avoid). Also editable in Settings. The assistant and exercise swaps never pick exercises that clash; routines you build yourself get a warning in the goal check. The free-text injury note is stored, not read by the app.
- Diet now pre-selects the recipe finder filters; goal weight now feeds the weekly food check.
- Workouts tab redesigned to look like a gym board (plate dot, uppercase titles, "Up next", about-N-min). The rest of the site: lighter hover/decor.
- Run `npm run db:push` after updating (new column `profile.limits`).
- The injuries panel is a grid of tiles: tap a tile to cycle Fine, Careful, Avoid (colour bar and dot show the state).
- Smoother motion: sign-up steps and the injury tiles use a softer ease-out curve (all under 0.3 s), and buttons ease with the same curve as the rest of the site, and the scroll-reveal of cards is switched off for people who ask their device for reduced motion.
- Small fixes: the "Workout in progress" bar is now a labelled region for screen readers, and the community tab text colour is a touch darker so it passes the contrast minimum.
- Exercise matching is by name rules, so it is a guide, not medical advice.
