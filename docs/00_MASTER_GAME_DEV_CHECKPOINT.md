# MASTER GAME DEV CHECKPOINT v1.0 — ALEŠOVY HRY

> **STATUS:** `FROZEN CHECKPOINT v1.0` (2026-12-09) — **NEMĚNIT BEZ VÝSLOVNÉHO POKYNU AP.**
> **Účel:** Závazná technická, herně-designová, grafická, výkonnostní a QA ústava projektu `ales-games`. Každý nový prvek, refaktor i oprava se navrhuje a ověřuje proti těmto pravidlům.
> **Zdroje průzkumu:**
> - **AI Panel (Kimi / Moonshot AI):** [RAW_PANEL_2_DESIGN_FUN.md](research_20261209/RAW_PANEL_2_DESIGN_FUN.md) (`run_id: ales-games-checkpoint-20261209`)
> - **Předchozí adversární & výzkumný panel (Claude Opus 5.5 + Fable 5.2):** [07_ADVERSARIAL_AND_RESEARCH_REPORT.md](07_ADVERSARIAL_AND_RESEARCH_REPORT.md)
> - **Webový průzkum (2026-12-09):** HTML5 Canvas 2.5D Isometric 60 FPS (Mobile Safari), Match-3 City-Builder Core Loop & Retention Without Paywalls, TypeScript Clean Architecture & Deterministic State QA
> - **Projektové manuály:** [02_GAME_DESIGN_DOCUMENT.md](02_GAME_DESIGN_DOCUMENT.md), [03_ART_AND_JUICE_GUIDE.md](03_ART_AND_JUICE_GUIDE.md), [06_BUILDING_CATALOG.md](06_BUILDING_CATALOG.md)

---

## 1. Herní design, zajímavost a dlouhodobá zábava (Fun Factor & Core Loop)

### 1.1 Uzavřená symbióza 4 systémů (žádná izolovaná minihra)
Žádný ze 4 herních pilířů nesmí stát stranou jako izolovaná aktivita — každý dodává zdroje jinému a spotřebovává výstup dalšího:
- **Kostičky (Match-3)** → vyrábí mince, stavební materiál, body výzev (`challengePoints`) a speciální náboje/bonusy.
- **Vojáci (Gate Runner)** → dobývá kořist, odemyká expanze a obranné milníky epochy.
- **Farma (Farmland + pole/zvířata)** → dodává suroviny pro továrny, objednávky a posily vojáků (HP/armor/síla).
- **Město (Township 2.5D)** → staví továrny, kasárna a divy, generuje pasivní bonusy a odemyká boostery do miniher.
- **Pravidlo „žádného mrtvého času“:** Hráč má v každém okamžiku **min. 2 smysluplné akční volby** napříč různými systémy. Pokud musí čekat na timer bez alternativy, jde o chybu designu.

### 1.2 Dva režimy herní seance
- **Krátká seance (≤ 3 minuty — „toilet test“):** Jedna úroveň Kostiček, jedna vlna Vojáků nebo jedna rychlá sklizeň na Farmě musí jít dokončit do 90 s a bezpečně přerušit kdykoliv bez ztráty postupu.
- **Dlouhá seance (≈ 30 minut):** Přestavba města, řetězení továren a vlaků/lodí, postup v epoše/Divu a plnění denních/týdenních eventů (poměr ~40 % akce, ~60 % plánování).

### 1.3 Křivky obtížnosti a Pity systém místo paywallu
Hra má 0 Kč a žádné paywally — frustraci nahrazuje chytrá křivka:
- **Vlnová křivka obtížnosti (Wave Pacing):** Nikdy lineární nárůst do zdi. Střídej: *zahřátí (50 %) → gradace (každé 2 vlny max. +1 nová mechanika) → špička napětí (90 %) → úleva / boss s čitelnou výstrahou (≥ 0.8 s předem)*. Nikdy nezaváděj dvě nové mechaniky současně.
- **Pity systém místo zasekání:**
  - *Kostičky:* Pokud není žádný tah, deska se automaticky matematicky přeskupí (`autoReshuffle`); při překročení limitu tahů pokračuje **Přesčas** s odstupňovanou odměnou (`4 / 3 / 2 / 1 / 0.25 b`), takže hráč nikdy neztratí čas „natvrdo“. Po 3 selháních v budoucích režimech startovní bonus („Luck Meter“).
  - *Vojáci:* Po 3 neúspěšných pokusech na stejné vlně dočasná posila pro daný pokus (nikdy trvalé rozbití ekonomiky).
- **Smysluplné volby (anti-autopilot):** Každá větší akce má mít aspoň 2 odlišné taktické cesty (např. *bezpečný vs. riskantní loadout* v Runneru, *specializace budov* ve městě).

### 1.4 Události a dlouhodobá motivace (4 časové vrstvy)
1. **Denní (24 h):** Rychlá zakázka / karavana (≤ 5 min, přeskupitelná).
2. **Týdenní (7 dní):** Tematický event napříč min. 2 systémy; odměny za účast a milníky, nikdy za slepý grind (anti-burnout křivka).
3. **Epochy a Divy (10 epoch):** Od Pravěku po Postmodernu — každý dokončený Div trvale mění podobu města i dopravu (kánoe → galeona → parník → kargo loď).
4. **Sezónní rotace:** Pravidelné obměny modifikátorů v Kostičkách a Vojácích.
- **Návratový háček při odchodu:** UI má vždy ukazovat nejbližší rozdělaný cíl (např. postup na dalším Divu nebo připravený vlak).

---

## 2. Čistá architektura a udržitelný kód (Clean Game Architecture)

### 2.1 Přísné oddělení 4 vrstev (Clean Layers)
```text
src/
├── games/township/state/      # Čistá doménová logika (ZERO DOM, ZERO Canvas, ZERO fetch)
├── games/township/data/       # Statické katalogy, epochy, události, spriteManifest (SSOT)
├── games/township/render/     # Výhradně vykreslování (Canvas 2.5D + kamera + culling)
├── games/township/ui/         # DOM HUD, modály, vazba vstupů na state akce
├── games/township/minigames/  # Samostatné minihry (oddělit solver/engine od DOM renderu)
└── shared/                    # CloudSync, Save wrapper, Audio, Icons
```
- **Tvrdý zákaz importů opačným směrem:** `state/` a `data/` NESMÍ importovat nic z `render/`, `ui/` ani `minigames/`.
- **Determinismus v jádru (`state/`):** Všechny mutace stavu probíhají přes pojmenované akce s předaným `nowMs` (žádné rozházené `Date.now()` uvnitř dílčích výpočtů) a v minihrách s testovatelným PRNG.
- **Limit velikosti souboru (Anti-God-File):** Cílový strop souboru je **≤ 500 řádků** (absolutní strop **800 řádků** před povinným rozdělením na moduly — viz Audit v sekci 7).
- **Single Source of Truth (SSOT) pro assety:** Všechny cesty ke spritům musí procházet jedním centrálním registrem (`spriteManifest.ts`), aby jednotkový test okamžitě odhalil chybějící PNG/JPG soubor.

### 2.2 Verzování uložených her a bezpečné migrace (`localStorage` + Cloud Gist)
- Každý save nese `version: number` + `updatedAt: number`.
- **Migrace pouze dopředu a idempotentně (`ensureTownshipDefaults`):** Nový kód musí bezpečně načíst libovolný starší save bez pádu (`?? default`), doplnit nová pole a nikdy nesmí přepsat existující město bez potvrzení (včetně zálohy před resetem).
- **Ochrana proti race condition při Cloud Sync:** `updatedAt` rozhoduje o novější verzi; lokální neuložené změny se nesmí tiše přepsat starším Gistem.

---

## 3. Rendering, vizuální čitelnost a Juice (2.5D Canvas + UI)

### 3.1 Zákon čitelnosti prvků a efektů (Visible & Expressive Feedback Law)
*Závazně převzato z manuálů `docs/02` a `docs/03` (AP 9. 12. 2026):*
1. **Celobuněčná čitelnost (Full-cell legibility):** Každý speciální prvek a power-up musí mít vlastní výraznou celobuněčnou ilustraci (75–85 % plochy buňky), nikoliv drobný odznak v rohu běžné kostky.
2. **Čitelné měřítko a časování efektů:** Efekty (paprsky, rázové vlny, dráha dronu se zaměřovačem `🎯`) musí být velké, vysoce kontrastní a trvat dostatečně dlouho pro lidské oko (`300–350 ms` běžná shoda, `500–650 ms` power-upy a komba).
3. **Okamžitá zpětná vazba:** Vznik prvku = pop-in animace + krátké vysvětlující hlášení; 1. kliknutí na prvek = jednořádkový tip; každý vstup má odezvu ≤ `100 ms` (zvuk/animace).
4. **Čisté hrací plochy:** Žádné nesmyslné prázdné díry uprostřed desky.
5. **Colorblind & silueta test:** Každý herní stav (buff, led, řetěz, speciál) je rozlišen **barvou + tvarem/ikonou**, nikdy jen barvou.

### 3.2 2.5D Izometrický renderovací pipeline
- **Painter's Algorithm (`x + y` depth sorting):** Statická mřížka terénu a cest se třídí deterministicky; dynamické entity (vozidla, lidé, letadla) se řadí pouze v rámci viditelného výřezu.
- **Frustum Culling:** Cokoliv mimo viewport kamery (+ 1 tile okraj pro vysoké budovy) se do `ctx.drawImage` vůbec neposílá.
- **Žádné levitující objekty:** Každá budova má uzemněný podklad/stín, cesty navazují na budovy a mosty navazují na koleje/řeku.

---

## 4. Optimalizace výkonu, paměti a PWA (PC + iPhone Safari 60 FPS)

### 4.1 Tvrdé rozpočty výkonu (Performance Budgets)
- **Frame budget:** `< 16.67 ms` na snímek (60 FPS) na desktopu i iPhone.
- **DPR Cap (Retina trap):** `Math.min(window.devicePixelRatio || 1, 2)` na desktopu, a při poklesu FPS / slabším mobilu snížit interní DPR na `1.5` (Retina 3× by zvýšila fill-rate 9×!).
- **Zero-Allocation Loop:** V `requestAnimationFrame` smyčce (Canvas města i Gate Runner) minimalizovat vytváření nových objektů a polí na každém snímku — používat předalokované struktury / object pooling pro částice, projektily a chodce, aby nevznikaly GC záseky.
- **Offscreen Canvas Caching:** Statické vrstvy (terénní dlaždice, řeka, statické okraje) předkreslit do offscreen cache a překreslovat jen při změně kamery/epochy nebo odemknutí zóny, ne znovu každou destičku 60× za sekundu.
- **Texturové a asset limity:**
  - Maximální rozměr jednotlivého obrázku/atlasu: `2048×2048 px` (ochrana iOS WebKit paměti).
  - Pozadí a ilustrace: komprimovaný JPEG (`quality 85–88`, šířka ≤ `1600 px`, `< 450 KB`); sprity budov: optimalizované PNG s čistou alfa maskou (`corner_alpha === 0`).

### 4.2 Paměť, modály a životní cyklus PWA
- **Clean Teardown:** Každý modál a minihra musí při zavření zastavit svůj `requestAnimationFrame`, `setTimeout` / `setInterval` a uvolnit listenery (`destroy()`), aby po 20 otevřeních nedocházelo k memory leaku.
- **`visibilitychange` ochrana:** Při přepnutí záložky nebo zamčení iPhonu pozastavit akční smyčky a omezit maximální `dt` krok (např. `Math.min(dt, 0.05)`), aby časovač nevystřelil postavu mimo obrazovku.
- **Service Worker (`public/sw.js`):** Network-first pro HTML/JS/CSS s `skipWaiting()` + `clients.claim()` a inkrementovaným `CACHE_NAME`, aby se po nasazení na GitHub Pages okamžitě projevila nová verze bez zaseknuté cache.

---

## 5. Kontrola kvality, testy a optická QA (5 Release Gates)

Žádná změna nesmí být označena za hotovou ani nasazena bez splnění všech 5 bran:
1. **Gate 1 — Statická a typová čistota:** `npx tsc --noEmit` (0 chyb) + `npm run build` (0 chyb, 0 CSS syntax varování).
2. **Gate 2 — Deterministické unit testy:** `npm test` (100 % PASS) pokrývající ekonomické invarianty, cloud sync, edge-case vstupy a integritu `spriteManifest` proti skutečným souborům na disku.
3. **Gate 3 — Chování bez chyb v konzoli:** Žádné `console.error`, uncaught exceptions ani rozbité odkazy/sprity (HTTP 404) v živém prohlížeči.
4. **Gate 4 — Živá optická QA (Desktop + Mobil):** Povinná kontrola screenshotů z živě nasazeného webu přes `chrome-devtools` MCP (`1280×800` desktop a `390×844` iPhone) a jejich osobní prohlédnutí (`read_file`) — ověření čitelnosti, kontrastu a nulového překryvu UI.
5. **Gate 5 — Hygiena QA:** Testovací záložky v prohlížeči po kontrole zavřít; produkční build nasazen přes GitHub Actions (`Deploy to GitHub Pages` = `success`).

---

## 6. Výrobní postup pro každou novou funkci (Step-by-Step Workflow)

1. **Návrh proti Checkpointu:** Ověřit, že novinka zapadá do symbiózy 4 systémů (sekce 1) a respektuje Zákon čitelnosti (sekce 3.1).
2. **Data First (`data/`):** Přidat definici do katalogu (`catalog.ts`, `eras.ts`, `events.ts`) a zapsat klíč spritu do `spriteManifest.ts` + vygenerovat/optimalizovat asset.
3. **Čistá logika (`state/`):** Implementovat stavovou akci a validace v enginu; přidat deterministický unit test do `tests/`.
4. **Render & UI (`render/`, `ui/`, `minigames/`):** Napojit čisté UI a výrazný vizuální/zvukový feedback bez duplikace herních výpočtů v UI.
5. **Ověření všech 5 Release Gates:** `tsc` → `build` → `test` → `git push` → `gh run watch` → živá optická QA na desktopu i mobilu.

---

## 7. Audit aktuálního stavu `ales-games` proti Checkpointu (Gap Matrix)

*Stav změřený přímo ze zdrojového kódu k 2026-12-09:*

| Oblast | Aktuální stav v repozitáři | Shoda s Checkpointem | Prioritní akce při dalším rozvoji |
|---|---|---|---|
| **Velikost a modularita souborů** | `TownshipApp.ts` (`2013` ř.), `Match3Modal.ts` (`1580` ř.), `engine.ts` (`1421` ř.), `Town25DRenderer.ts` (`1417` ř.), `GateRunnerModal.ts` (`1232` ř.), `catalog.ts` (`1212` ř.) | **MEZERA** (překročen limit 500–800 ř.) | Postupně štěpit na menší moduly: oddělit `Match3Engine` (čistá logika desky + testy) od `Match3Modal` (DOM), rozdělit `TownshipApp.ts` na modální renderery |
| **Legacy / duplicitní renderery** | Vedle `Town25DRenderer.ts` (`1417` ř.) jsou v `render/` ještě `Town3DRenderer.ts` (`1058` ř.) a `isoRenderer.ts` (`888` ř.) | **MEZERA** | Ověřit nepoužívané cesty a po potvrzení vyčistit mrtvý kód (GP-021) |
| **2.5D Optimalizace (Offscreen Cache)** | `Town25DRenderer.ts` má `dpr = Math.min(devicePixelRatio, 2)`, ale nemá `OffscreenCanvas` cache pro terén | **ČÁSTEČNĚ** | Přidat offscreen cache statického terénu/řeky pro ještě nižší zátěž baterie na iPhone |
| **Match-3 Čitelnost & Juice** | Celobuněčné 3D SVG power-upy, velké VFX (`540–620 ms`), bez děr uprostřed, auto-reshuffle + hint | **SPLNĚNO** | Doplnit unit testy přímo pro `findMatches`, `autoReshuffleBoard` a kombo matici |
| **Úvodní obrazovka & PWA** | Full-bleed `hero_splash.jpg` (`1344×756`), iOS ikony, `sw.js` network-first (`ales-games-v3`) | **SPLNĚNO** | Průběžně držet velikosti assetů pod limity |
| **Testy a QA proces** | `16/16` unit testů v `tests/` + `spriteManifest` integrita + `chrome-devtools` optická QA | **SPLNĚNO** | Přidat unit testy i pro Match-3 engine a Gate Runner matematiku |
