# SUB-03: Obrana pokladnice (Jednoduchá Tower Defense)

**Stav:** `[PLANNED]` — nahrazuje/rozšiřuje původní Farm Simulator o zábavnou obrannou minihru
**Nadřazený standard:** [00_MASTER_GAME_DEV_CHECKPOINT.md](../00_MASTER_GAME_DEV_CHECKPOINT.md)

## Základní idea (od AP)
Jednoduchá, okamžitě pochopitelná **Tower Defense**, kde hráč staví obranné věže podél cesty a chrání městskou pokladnici před nájezdy **opic a zlodějů**, kteří se snaží **ukrást peníze** a utéct s nimi pryč.

## Plán cíleného výzkumu (při otevření podsekce)
1. **Jednoduchá pravidla (do 3 sekund pochopení):**
   - Pevná cesta z lesa do pokladnice a zpět (ukradnou-li opice měšec, musí s ním i utéct — pokud je zneškodníš na cestě zpět, peníze se vrátí!).
   - 3–4 jasně odlišené věže: **Prak/Lučištník** (rychlá), **Katapult/Dělo** (plošný zásah), **Ledová/Síťová věž** (zpomalení opic), **Kasárna/Past** (zablokování cesty).
2. **Vazba na ChronoTown:** Vydělané mince a uchráněná pokladnice jdou přímo do města; úroveň epochy odemyká vzhled věží.
3. **Čitelnost & Juice:** Velké dosahy věží při výběru, zřetelné projektily, létající banány/mince, jasné vlny (3–5 vln na krátkou 90s seanci).
4. **Čistý kód:** Samostatný modul `TowerDefenseEngine.ts` + `TowerDefenseModal.ts` (bez god-files).
