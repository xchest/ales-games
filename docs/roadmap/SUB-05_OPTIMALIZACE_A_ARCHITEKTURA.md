# SUB-05: Optimalizace & Čistá architektura

**Stav:** `[PLANNED]`
**Nadřazený standard:** [00_MASTER_GAME_DEV_CHECKPOINT.md](../00_MASTER_GAME_DEV_CHECKPOINT.md)

## Cíl podsekce
Udržet kód čistý, modulární a rychlý (`< 16.67 ms` / snímek na PC i iPhone Safari) podle auditu v sekci 7 Checkpointu.

## Konkrétní úkoly při otevření podsekce
1. **Štěpení přerostlých souborů (≤ 500–800 ř.):**
   - `TownshipApp.ts` (`2013` ř.) → oddělit modály (Obchod, Trh, Stodola, Vlak/Loď, Eventy) do samostatných souborů v `ui/modals/`.
   - `engine.ts` (`1421` ř.) → rozdělit na doménové moduly (`economy.ts`, `farming.ts`, `transport.ts`, `eras.ts`).
2. **Úklid mrtvého kódu:** Ověřit a případně odstranit nepoužívané legacy renderery (`Town3DRenderer.ts`, `isoRenderer.ts`).
3. **60 FPS Mobile Safari optimalizace:** Přidat `OffscreenCanvas` cache pro statický terén/řeku v `Town25DRenderer.ts`, object pooling pro částice a ověřit memory-leak teardown test (20× otevření/zavření minihry).
