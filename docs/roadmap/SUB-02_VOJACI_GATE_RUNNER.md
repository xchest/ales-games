# SUB-02: Vojáci (Gate Runner)

**Stav:** `[NEXT]` — doporučená další podsekce k otevření
**Nadřazený standard:** [00_MASTER_GAME_DEV_CHECKPOINT.md](../00_MASTER_GAME_DEV_CHECKPOINT.md)

## Cíl podsekce
Udělat z Vojáků (Gate Runner) svižnou, taktickou a vizuálně výraznou akční minihru, která baví i po desítkách vln.

## Plán cíleného výzkumu (při otevření podsekce)
1. **Tempo a čitelnost:** Jak zpomalit pohyb a prodloužit vlnu na optimálních ~45–60 s, aby šlo dobře mířit do bran a beden.
2. **Prvky na trati:** Bedny se zbraněmi (rychlopalba, brokovnice, oštěp), pasti (bodáky, valící se sudy/kameny), bonusové brány (`×2`, `+10`, štít) a epochoví bossové s výstrahou (`≥ 0.8 s`).
3. **Vizuální a audio Juice:** Hit-stop `2–3` framy při zásahu, čitelné zdraví bosse, létající kořist do UI a epochové sprity vojáků/nepřátel.
4. **Architektura & testy:** Oddělit logiku vln a kolizí od Canvas kreslení (`GateRunnerModal.ts` má `1232` ř.).
