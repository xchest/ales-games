# SUB-01: Kostičky (Match-3)

**Stav:** `[READY]` (základ hotový, další fáze = oddělení enginu + cílený výzkum pokročilých překážek)
**Nadřazený standard:** [00_MASTER_GAME_DEV_CHECKPOINT.md](../00_MASTER_GAME_DEV_CHECKPOINT.md)

## Co je hotovo
- `7×7` (Lvl 1) a `8×8` (Lvl 2+), 4–5 barev, žádné díry uprostřed desky (`c1cc240`).
- Celobuněčné 3D SVG power-upy (`🚁 Dron`, `🚀 Raketa`, `🧨 Dynamit 5×5`, `🪩 Discokoule`) + kompletní matice 10 komb + dvojitý tap pro odpal.
- Matematický detektor tahů + garantovaný `autoReshuffle` + nápověda po 4,5 s.
- Odstupňované body výzev (`4 / 3 / 2 / 1 / 0.25 b` v Přesčasu) + barevné koule (`🔮`).

## Otevřené úkoly při dalším otevření podsekce
1. **Cílený výzkum:** Pokročilé Township/Gardenscapes překážky (med/sliz, truhly s klíčem, padající sošky) a Pity „Luck Meter“ po 3 prohrách.
2. **Čistá architektura:** Oddělit čistý `Match3Engine.ts` (deska, `findMatches`, `findValidMoves`, `autoReshuffle`, kaskády) od DOM modálu `Match3Modal.ts` (`1580` ř. → `< 500` ř. na modul).
3. **Testy:** Přidat deterministické unit testy pro `findMatches`, `autoReshuffle` a všechna komba.
