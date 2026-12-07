# Télétravail Météo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une PWA qui dit chaque jour à Axel s'il doit poser un jour de télétravail (et lequel) selon la météo de ses trajets moto Pessac ↔ La Teste-de-Buch.

**Architecture:** Page statique (GitHub Pages), sans backend. Au chargement, le téléphone interroge Open-Meteo (4 modèles, 3 points du trajet), calcule un niveau 🟢/🟠/🔴 par jour, puis une recommandation qui respecte le budget de 2 jours/semaine et le préavis. Toute la logique métier tient dans des modules JS purs (sans DOM ni réseau), testés avec `node --test`. Seuls `weather.js` (fetch), `storage.js` (localStorage) et `ui.js` / `app.js` touchent au monde extérieur.

**Tech Stack:** HTML/CSS/JS vanilla en modules ES, pas de build, `node:test` + `node:assert/strict` (Node ≥ 18), manifest + service worker, API Open-Meteo.

**Spec:** `docs/superpowers/specs/2026-12-07-teletravail-meteo-design.md`

## Global Constraints

- Aucune dépendance npm, aucune clé d'API, aucun serveur.
- Les dates circulent partout en chaînes `"YYYY-MM-DD"` (heure locale de Paris). Pour l'arithmétique, utiliser `Date.UTC`, jamais l'heure locale du téléphone.
- Fuseau de l'API : `timezone=Europe/Paris`.
- Semaine = lundi–vendredi ; budget `maxPerWeek: 2` par semaine calendaire.
- Préavis : un jour J se pose au plus tard le dernier jour ouvré ≤ J−2 (jours calendaires).
- Niveaux : `0` = 🟢 roule, `1` = 🟠 bof, `2` = 🔴 pose.
- Tous les seuils vivent dans `js/config.js`, et nulle part ailleurs.
- Textes de l'interface en français.

## Review Focus

1. **Un modèle sans données** (AROME/ARPEGE ne couvre pas J+5, valeurs `null`) → le modèle est exclu du vote et la confiance s'affiche sur le nombre de modèles restants (« 3/3 »). Testé dans la Task 3 (`aggregate`) et la Task 4 (`parseResponse`).
2. **Ouverture le week-end** (samedi ou dimanche) → rien d'urgent à décider, mais les prochains jours restent affichés. Testé dans la Task 2 (`urgentDays`) et la Task 5.
3. **Passage à l'heure d'été/d'hiver et changement d'année** → `addDays` et `weekKey` restent justes (fin mars, fin octobre, 31/12 → 01/01). Testé dans la Task 2.
4. **Pas de réseau** → affichage des dernières prévisions en cache avec leur heure ; si pas de cache, message clair et pas de plantage. Testé dans la Task 6 (cache) et la Task 7 (`renderError`).
5. **Le vendredi pour le lundi** → le jour posé compte dans le budget de la semaine suivante, pas de la semaine en cours. Testé dans la Task 5.

---

## File Structure

```
teletravail-meteo/
├── index.html            # coquille de la page, charge js/app.js
├── manifest.json         # installation sur l'écran d'accueil
├── sw.js                 # service worker (cache de l'app shell)
├── icons/icon-192.png, icon-512.png
├── css/style.css
├── js/
│   ├── config.js         # seuils, créneaux, points, modèles (seul endroit à régler)
│   ├── calendar.js       # jours ouvrés, semaines, préavis
│   ├── scoring.js        # métriques météo → niveau par modèle, puis vote multi-modèles
│   ├── weather.js        # URL Open-Meteo, parsing, fusion des 3 points
│   ├── recommend.js      # niveaux + jours posés → recommandation du jour
│   ├── storage.js        # jours posés + cache prévisions (localStorage)
│   ├── ui.js             # vue → HTML (fonctions pures) + branchement des boutons
│   └── app.js            # orchestration au chargement
├── tests/*.test.js
├── package.json          # { "type": "module", "scripts": { "test": "node --test" } }
├── README.md
└── docs/superpowers/{specs,plans}/
```

---

### Task 1: Squelette du projet + config

**Files:**
- Create: `package.json`, `.gitignore`, `js/config.js`, `tests/config.test.js`, `README.md`

**Interfaces:**
- Produces: `export const CONFIG` avec exactement ces valeurs :

```js
export const CONFIG = {
  maxPerWeek: 2,
  noticeDays: 2,
  horizonWorkdays: 4,
  windows: {
    // précipitation Open-Meteo à HH:00 = cumul de l'heure précédente
    morning: { precipHours: [8, 9], instantHours: [7, 8] },   // 7h30–8h30
    evening: { precipHours: [17, 18], instantHours: [17, 18] } // 16h45–18h00
  },
  rain: { eveningWeight: 0.6, redMm: 3, orangeMm: 1 },
  wind: { minRainMm: 0.5, gustKmh: 50 },
  cold: { redBelowC: 1, orangeBelowC: 3, tieBreakBelowC: 6 },
  models: ['meteofrance_seamless', 'ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'],
  points: [
    { name: 'Pessac', lat: 44.806, lon: -0.631 },
    { name: 'Marcheprime', lat: 44.69, lon: -0.86 },
    { name: 'La Teste-de-Buch', lat: 44.630, lon: -1.145 }
  ]
};
```

- [ ] **Step 1:** `git init teletravail-meteo`, créer `package.json` (`"type": "module"`, `"test": "node --test"`) et `.gitignore` (`node_modules/`, `.DS_Store`).
- [ ] **Step 2: Test qui échoue** — `tests/config.test.js` : `CONFIG.maxPerWeek === 2`, `CONFIG.models.length === 4`, `CONFIG.points.length === 3`, `CONFIG.rain.eveningWeight < 1`.
- [ ] **Step 3:** `npm test` → FAIL (module introuvable).
- [ ] **Step 4:** Écrire `js/config.js` comme ci-dessus. README : une ligne de description + `npm test`.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `chore: project skeleton and config`.

---

### Task 2: Calendrier (jours ouvrés, semaines, préavis)

**Files:**
- Create: `js/calendar.js`, `tests/calendar.test.js`

**Interfaces:**
- Consumes: `CONFIG.noticeDays`, `CONFIG.horizonWorkdays`
- Produces (toutes les dates en `"YYYY-MM-DD"`) :
  - `addDays(date: string, n: number): string`
  - `isWorkday(date: string): boolean` — du lundi au vendredi
  - `weekKey(date: string): string` — date du lundi de sa semaine
  - `lastDecisionDay(target: string): string` — dernier jour ouvré ≤ target − noticeDays
  - `horizonDays(today: string): string[]` — les `horizonWorkdays` premiers jours ouvrés ≥ today + noticeDays
  - `urgentDays(today: string): string[]` — jours de `horizonDays(today)` dont `lastDecisionDay === today`

- [ ] **Step 1: Tests qui échouent** (2026-12-07 est un lundi)

```js
test('addDays traverse DST et année', () => {
  assert.equal(addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('weekKey', () => {
  assert.equal(weekKey('2026-12-11'), '2026-12-07');
  assert.equal(weekKey('2027-01-01'), '2026-12-28');
});
test('lastDecisionDay', () => {
  assert.equal(lastDecisionDay('2026-12-09'), '2026-12-07'); // mer ← lun
  assert.equal(lastDecisionDay('2026-12-14'), '2026-12-11'); // lun ← ven
  assert.equal(lastDecisionDay('2026-12-15'), '2026-12-11'); // mar ← ven
});
test('urgentDays', () => {
  assert.deepEqual(urgentDays('2026-12-07'), ['2026-12-09']);               // lundi
  assert.deepEqual(urgentDays('2026-12-10'), []);                           // jeudi
  assert.deepEqual(urgentDays('2026-12-11'), ['2026-12-14', '2026-12-15']); // vendredi
  assert.deepEqual(urgentDays('2026-12-12'), []);                           // samedi
});
test('horizonDays', () => {
  assert.deepEqual(horizonDays('2026-12-10'), ['2026-12-14','2026-12-15','2026-12-16','2026-12-17']);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implémenter `js/calendar.js` (parser en `Date.UTC`, formater avec `toISOString().slice(0,10)`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: workday calendar and notice rules`.

---

### Task 3: Score météo

**Files:**
- Create: `js/scoring.js`, `tests/scoring.test.js`

**Interfaces:**
- Consumes: `CONFIG.rain`, `CONFIG.wind`, `CONFIG.cold`
- Produces :
  - type `DayMetrics = { morningRain, eveningRain, morningGust, eveningGust, morningTmin }` (mm, km/h, °C ; chaque champ peut valoir `null`)
  - `scoreDay(m: DayMetrics): { level: 0|1|2, severity: number, reasons: string[] } | null` — `null` si une métrique est `null`
  - `aggregate(scores: Array<ReturnType<scoreDay>>): { level, agree, total, severity, reasons } | null` — ignore les `null` ; `null` si plus aucun score

Règles de `scoreDay`, dans cet ordre :
1. `weighted = morningRain + eveningRain * eveningWeight` ; `level` = 2 si `weighted ≥ redMm`, 1 si `≥ orangeMm`, sinon 0.
2. Si, sur un même créneau, pluie `≥ wind.minRainMm` **et** rafale `≥ wind.gustKmh` → `level = min(level + 1, 2)`.
3. Si `morningTmin < cold.redBelowC` → `level = 2` ; sinon, si `< cold.orangeBelowC` → `level = max(level, 1)`.
4. `severity = weighted + max(0, cold.tieBreakBelowC − morningTmin) * 0.1` (sert uniquement à départager).
5. `reasons` : textes courts en français (`"pluie forte le matin"`, `"pluie + vent"`, `"verglas possible"`, `"froid"`).

Règles d'`aggregate` : niveau majoritaire, et en cas d'égalité le plus haut ; `agree` = nombre de scores à ce niveau ; `total` = nombre de scores non `null` ; `severity` = médiane ; `reasons` = celles des scores majoritaires, sans doublon.

- [ ] **Step 1: Tests qui échouent**

```js
const dry = { morningRain: 0, eveningRain: 0, morningGust: 10, eveningGust: 10, morningTmin: 10 };
test('sec → vert', () => assert.equal(scoreDay(dry).level, 0));
test('3 mm le matin → rouge', () => assert.equal(scoreDay({ ...dry, morningRain: 3 }).level, 2));
test('3 mm le soir seulement → orange (pondération 0,6)', () =>
  assert.equal(scoreDay({ ...dry, eveningRain: 3 }).level, 1));
test('pluie moyenne + rafales → cran de plus', () =>
  assert.equal(scoreDay({ ...dry, morningRain: 1.2, morningGust: 55 }).level, 2));
test('vent seul ne compte pas', () => assert.equal(scoreDay({ ...dry, morningGust: 80 }).level, 0));
test('0,5 °C → rouge ; 2 °C → orange', () => {
  assert.equal(scoreDay({ ...dry, morningTmin: 0.5 }).level, 2);
  assert.equal(scoreDay({ ...dry, morningTmin: 2 }).level, 1);
});
test('métrique null → null', () => assert.equal(scoreDay({ ...dry, morningRain: null }), null));
test('aggregate : majorité, égalité pessimiste, null ignoré', () => {
  const r = s => ({ level: s, severity: s, reasons: [] });
  assert.deepEqual(pick(aggregate([r(2), r(2), r(0), null])), { level: 2, agree: 2, total: 3 });
  assert.equal(aggregate([r(1), r(2)]).level, 2);
  assert.equal(aggregate([null, null]), null);
});
// pick = ({level, agree, total}) => ({level, agree, total})
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implémenter `js/scoring.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: weather scoring and multi-model vote`.

---

### Task 4: Données Open-Meteo

**Files:**
- Create: `js/weather.js`, `tests/weather.test.js`, `tests/fixtures/openmeteo-sample.json`

**Interfaces:**
- Consumes: `CONFIG.models`, `CONFIG.points`, `CONFIG.windows`, `DayMetrics` (Task 3)
- Produces :
  - `buildUrl(point: {lat, lon}): string` — `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&hourly=precipitation,temperature_2m,wind_gusts_10m&models=<4 modèles séparés par des virgules>&timezone=Europe%2FParis&forecast_days=8`
  - `parseResponse(json): { [model]: { [date]: DayMetrics } }` — lit `hourly.time` (`"YYYY-MM-DDTHH:00"`) et les clés suffixées `precipitation_<model>` etc. ; pluie = somme sur `precipHours`, rafale = max sur `precipHours`, tmin = min sur `morning.instantHours` ; s'il manque une seule heure (valeur `null`), le champ vaut `null`
  - `mergeWorst(perPoint: Array<ReturnType<parseResponse>>): même forme` — par modèle et par date : max de la pluie, max des rafales, min de la température ; `null` si un point vaut `null`
  - `fetchForecast(): Promise<ReturnType<mergeWorst>>` — `Promise.all` sur les 3 points, puis parse et fusion ; lève une erreur si la réponse n'est pas OK

- [ ] **Step 1:** Créer la fixture : une vraie réponse réduite à 2 dates, ou une réponse construite à la main avec les mêmes clés. Pour `meteofrance_seamless`, mettre des `null` sur la 2ᵉ date.
- [ ] **Step 2: Tests qui échouent** — `buildUrl` contient `models=meteofrance_seamless,ecmwf_ifs025,gfs_seamless,icon_seamless` et `timezone=Europe%2FParis` ; `parseResponse(fixture)` donne pour un modèle et une date les valeurs attendues (calculées à la main depuis la fixture) ; `meteofrance_seamless` à la 2ᵉ date → `morningRain === null` ; `mergeWorst` sur deux objets → max de pluie / min de température.
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implémenter `js/weather.js`. `fetchForecast` n'est pas testé unitairement (réseau).
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Vérification manuelle : `node -e "import('./js/weather.js').then(m=>m.fetchForecast()).then(r=>console.log(Object.keys(r)))"` → affiche les 4 modèles (Node 18+ a `fetch`).
- [ ] **Step 7:** Commit `feat: Open-Meteo multi-model fetch and parsing`.

---

### Task 5: Recommandation

**Files:**
- Create: `js/recommend.js`, `tests/recommend.test.js`

**Interfaces:**
- Consumes: `horizonDays`, `urgentDays`, `weekKey`, `lastDecisionDay` (Task 2) ; sortie d'`aggregate` (Task 3) ; `CONFIG.maxPerWeek`
- Produces :
  - type `DayView = { date, level, agree, total, severity, reasons, posed: boolean, urgent: boolean }`
  - `buildDays(today: string, scoresByDate: {[date]: AggregateResult|null}, posed: Set<string>): DayView[]` — un élément par date de `horizonDays(today)` ; `level: null` si pas de score
  - `budgetLeft(week: string, posed: Set<string>): number` — `maxPerWeek` − nombre de jours posés dans cette semaine
  - `recommend(today: string, days: DayView[], posed: Set<string>): { toPose: string[], message: string }`

Algorithme de `recommend` :
1. Candidats = jours `urgent`, non posés, de niveau 2, triés par `severity` décroissante.
2. Pour chaque candidat, en copiant `posed` au fur et à mesure : si `budgetLeft(sa semaine) === 0` → ignorer. Si `budgetLeft === 1` et qu'il existe un autre jour de la même semaine, non posé, encore décidable (`lastDecisionDay(d) > today`), de niveau 2 et de `severity` supérieure → ignorer (on garde le jour pour le pire). Sinon → ajouter à `toPose`.
3. `message` : `"Pose <Jour JJ>"` (un ou deux jours), sinon `"Rien à poser aujourd'hui"`, et si `urgentDays(today)` est vide : `"Rien à décider aujourd'hui"`.

- [ ] **Step 1: Tests qui échouent** (helper `day(date, level, severity, extra)`)
  - lundi 07/12, mer 09 rouge, budget plein → `toPose = ['2026-12-09']`
  - lundi, mer 09 orange → `toPose = []` (pas de fausse alerte)
  - lundi, mer 09 rouge (severity 3), ven 11 rouge (severity 6), un jour déjà posé cette semaine → `toPose = []`
  - lundi, mer 09 rouge, 2 jours déjà posés cette semaine → `toPose = []`
  - vendredi 11/12, lun 14 et mar 15 rouges, 2 jours posés la semaine du 07 → `toPose = ['2026-12-14','2026-12-15']` (budget de la semaine suivante)
  - samedi 12/12 → `toPose = []`, `message === "Rien à décider aujourd'hui"`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implémenter `js/recommend.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: daily recommendation with weekly budget`.

---

### Task 6: Stockage (jours posés + cache)

**Files:**
- Create: `js/storage.js`, `tests/storage.test.js`

**Interfaces:**
- Produces (chaque fonction prend un `store` qui respecte l'API `getItem`/`setItem`, `localStorage` par défaut) :
  - `loadPosed(store?): Set<string>`, `togglePosed(date, store?): Set<string>`
  - `prunePosed(today, store?)` — supprime les dates antérieures au lundi de la semaine courante
  - `saveForecastCache(data, fetchedAt: string, store?)`, `loadForecastCache(store?): { data, fetchedAt } | null`
  - Clés : `tm.posed`, `tm.forecast`. Un JSON corrompu → valeur vide, sans exception.

- [ ] **Step 1: Tests qui échouent** avec un faux store (`Map` emballée) : un toggle aller-retour ; `prunePosed('2026-12-09')` garde `2026-12-07` et retire `2026-12-04` ; un aller-retour du cache garde `fetchedAt` ; `getItem` qui renvoie `"{oops"` → `loadPosed` renvoie un Set vide.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implémenter `js/storage.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: local storage for posed days and forecast cache`.

---

### Task 7: Interface + orchestration

**Files:**
- Create: `index.html`, `css/style.css`, `js/ui.js`, `js/app.js`, `tests/ui.test.js`

**Interfaces:**
- Consumes: tout ce qui précède
- Produces :
  - `renderHTML({ today, days: DayView[], reco, budget: number, fetchedAt, stale: boolean }): string` — pure ; bandeau du haut (`reco.message` + raisons + « n/m sources d'accord »), une ligne par jour (`Mer 9  🟢 roule` / `🟠 bof` / `🔴 pose`, `—` si `level === null`), un bouton `data-date` « posé » qui affiche `✓` quand le jour est posé, « Budget semaine : x/2 », et « Prévisions de HHhMM » (avec la mention « hors ligne » si `stale`)
  - `renderError(message: string): string`
  - `app.js` : `prunePosed` → affichage immédiat du cache s'il existe → `fetchForecast()` → `scoreDay` par modèle, `aggregate` par date → `buildDays` → `recommend` → `renderHTML` ; en cas d'échec, cache + `stale: true`, et sans cache `renderError("Pas de connexion et aucune prévision en mémoire")`. Un clic sur un bouton `data-date` → `togglePosed` puis recalcul sans refetch.

- [ ] **Step 1: Tests qui échouent** — `renderHTML` contient `Pose Mer 9` quand `reco.toPose = ['2026-12-09']`, contient `🔴` pour une journée de niveau 2, contient `—` pour `level: null`, contient `hors ligne` quand `stale` est vrai ; `renderError('x')` contient `x`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implémenter `ui.js`, `app.js`, `index.html` (`<meta name="viewport">`, `<script type="module" src="js/app.js">`) et `style.css` (mobile, gros texte pour la recommandation, mode sombre via `prefers-color-scheme`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Vérification manuelle : `python3 -m http.server 8000`, ouvrir `http://localhost:8000` en vue mobile (DevTools) → les jours s'affichent et « posé » met à jour le budget. Couper le réseau dans les DevTools puis recharger → « hors ligne » s'affiche avec l'heure.
- [ ] **Step 6:** Commit `feat: mobile UI and app wiring`.

---

### Task 8: PWA + mise en ligne

**Files:**
- Create: `manifest.json`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`
- Modify: `index.html` (lien vers le manifest, enregistrement du service worker), `README.md`

**Interfaces:**
- `manifest.json` : `name: "Télétravail Météo"`, `short_name: "TT Météo"`, `start_url: "./"`, `display: "standalone"`, `lang: "fr"`, les 2 icônes.
- `sw.js` : met en cache l'app shell (HTML, CSS, JS, icônes) à l'installation ; stratégie cache-first pour ces fichiers ; **ne met jamais en cache** les requêtes `api.open-meteo.com` (le cache des prévisions est géré par `storage.js`). Une constante `CACHE_VERSION` est à incrémenter à chaque déploiement.

- [ ] **Step 1:** Créer les icônes (un pictogramme simple, nuage + moto, généré en PNG).
- [ ] **Step 2:** Écrire `manifest.json` et `sw.js`, et les relier dans `index.html`.
- [ ] **Step 3:** Vérification : Chrome DevTools → Application → le manifest est valide, le service worker est actif, et l'app shell se charge hors ligne.
- [ ] **Step 4:** README : comment déployer (pousser sur GitHub, Settings → Pages → branche `main` / racine), comment installer (Android : menu ⋮ → « Ajouter à l'écran d'accueil » ; iPhone : Safari → Partager → « Sur l'écran d'accueil »), et où régler les seuils (`js/config.js`).
- [ ] **Step 5:** `npm test` → tout est PASS. Commit `feat: installable PWA and deployment docs`.
- [ ] **Step 6:** Axel pousse sur GitHub, active Pages, et installe l'app sur son téléphone.
