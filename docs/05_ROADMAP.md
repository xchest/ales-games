# ChronoTown — Stabilní Master Roadmapa

> **Norma projektu:** [00_MASTER_GAME_DEV_CHECKPOINT.md](00_MASTER_GAME_DEV_CHECKPOINT.md) (`FROZEN v1.0`) — neměnit.
> **Pravidlo práce s roadmapou:** Tato hlavní kostra zůstává **stabilní**. Při každém dalším kroku vývoje otevřeme **právě jednu podsekci** níže, provedeme její **cílený výzkum → návrh → implementaci → 5 Release Gates** a zapíšeme výsledek výhradně do jejího souboru. Tím nevzniká chaos napříč projektem.

## Přehled 6 stálých podsekcí

| ID | Podsekce | Soubor | Stav | Hlavní zaměření |
|---|---|---|---|---|
| **SUB-01** | Kostičky (Match-3) | [SUB-01_MATCH3_KOSTICKY.md](roadmap/SUB-01_MATCH3_KOSTICKY.md) | `[READY]` | Power-upy, komba, auto-reshuffle, celobuněčné VFX, oddělení `Match3Engine` + unit testy |
| **SUB-02** | Vojáci (Gate Runner) | [SUB-02_VOJACI_GATE_RUNNER.md](roadmap/SUB-02_VOJACI_GATE_RUNNER.md) | `[NEXT]` | Cílený výzkum vln, beden, zbraní, pastí, bossů, hit-stop VFX a čitelnosti bojiště |
| **SUB-03** | Obrana pokladnice (Tower Defense) | [SUB-03_TOWER_DEFENSE_OBRANA.md](roadmap/SUB-03_TOWER_DEFENSE_OBRANA.md) | `[PLANNED]` | Jednoduchá Tower Defense: stavění věží podél cesty, obrana peněz před nájezdy opic/nepřátel (nahrazuje/rozšiřuje Farm Simulator) |
| **SUB-04** | Město & 10 Epoch | [SUB-04_MESTO_A_EPOCHY.md](roadmap/SUB-04_MESTO_A_EPOCHY.md) | `[ACTIVE]` | Izometrické město, Pravěk → Postmoderna, doprava (vlak/loď/vrtulník), budovy a Divy |
| **SUB-05** | Optimalizace & Čistá architektura | [SUB-05_OPTIMALIZACE_A_ARCHITEKTURA.md](roadmap/SUB-05_OPTIMALIZACE_A_ARCHITEKTURA.md) | `[PLANNED]` | Dělení god-files (≤ 500–800 ř.), `OffscreenCanvas` cache, 60 FPS iPhone Safari, úklid legacy rendererů |
| **SUB-06** | Eventy, Ekonomika & Retence | [SUB-06_EVENTY_A_EKONOMIKA.md](roadmap/SUB-06_EVENTY_A_EKONOMIKA.md) | `[PLANNED]` | Denní/týdenní eventy napříč systémy, pasivní obchod odměn, pity křivky bez paywallu |

## Životní cyklus jedné podsekce
1. **Otevřít podsekci** (`[PLANNED]` / `[NEXT]` → `[IN_PROGRESS]`)
2. **Cílený výzkum** (herní mechaniky, vizuální reference, výkonové limity pro danou podsekci)
3. **Návrh & implementace** dle [00_MASTER_GAME_DEV_CHECKPOINT.md](00_MASTER_GAME_DEV_CHECKPOINT.md)
4. **5 Release Gates** (`tsc` + `build` + `test` + konzole + živá optická QA desktop & mobil)
5. **Uzavřít podsekci** (`[DONE]` + odkaz na commit a měření) a přejít na další.
