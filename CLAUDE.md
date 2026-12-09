# Alešovy Hry (`ales-games`) — Projektová pravidla

## Zmrazený Master Checkpoint (NEMĚNIT!)
- Hlavní a závazná norma projektu je **`docs/00_MASTER_GAME_DEV_CHECKPOINT.md`** (v1.0, 2026-12-09).
- Zámek integrity je uložen v `docs/00_MASTER_GAME_DEV_CHECKPOINT.sha256`.
- **ZÁKAZ ÚPRAV:** Soubor `docs/00_MASTER_GAME_DEV_CHECKPOINT.md` ani `.sha256` **nikdy neupravuj**, pokud k tomu Aleš nedá výslovný pokyn pro novou revizi (v2).
- Před každou novou funkcí nebo refaktorem ověř soulad se všemi 7 kapitolami Checkpointu (Design & Core Loop, Čistá architektura, Čitelnost & Juice, Optimalizace 60 FPS, 5 Release Gates).
- Závazný UI/UX standard nulového překryvu a design tokenů: **`docs/08_UI_DESIGN_STANDARD.md`**.

## Povinné Release Gates před každým nasazením
1. `npx tsc --noEmit` → exit `0`
2. `npm run build` → exit `0`, bez CSS varování
3. `npm test` → 100 % PASS
4. Živá optická QA přes `chrome-devtools` MCP (`1280×800` desktop + `390×844` mobil) a inspekce screenshotů přes `read_file`
5. Zavření QA záložek a potvrzení `Deploy to GitHub Pages` = `success`
