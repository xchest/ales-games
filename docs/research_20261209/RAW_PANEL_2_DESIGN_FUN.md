<!-- model_reported: Kimi (Moonshot AI), run_id: ales-games-checkpoint-20261209, event_id: panel-2-design-fun -->

**Identifikace:** Jsem Kimi — poradní model vyvinutý Moonshot AI (月之暗面). Přesná verze modelu mi v tomto prostředí není doložena, proto ji nevymýšlím. Jednotlivá čísla níže jsou **design targety** (cíle), ne ověřená měření; považuj je za kalibrační body pro playtesty.

---

# DESIGN MANUÁL: projekt „HYBRID TOWN" (pracovní název)
**Předmět:** Core loop, pacing, juice, event struktura — master checkpoint v1
**Pozn. k WIKI:** Předchozí korekce nebyly ověřeny (lookup failed) — tento manuál je psán „od nuly" na základě zadání.

---

## 1. Core loop a dlouhodobá „dobrá závislost"

### 1.1 Symbióza čtyř systémů (žádný systém nesmí být izolovaný)

Základní cyklus je **uzavřený čtyřboký**: každý systém vyrábí vstup pro jiný, ale zároveň spotřebovává výstup třetího. Žádný systém nesmí existovat jako „side activity".

| Výstup | Spotřebovává ho | Vstup pro |
|---|---|---|
| Kostičky (Match-3) | → Vojáci (power-upy jako jednotky/zesilovače) | Město poskytuje „boostery" |
| Vojáci (Gate Runner) | → Město (kořist, materiál, nové pozemky) | Farma poskytuje potraviny → HP/armor |
| Farma | → Kostičky (speciální žetony: klíče, power-up náplně) | Město odemyká farmní sektory |
| Město | → Všemi (základní pasivní příjem + mise) | Kořist z Gate Runnera |

**Měřitelné pravidlo:** Každý z 4 systémů má min. 3 aktivní vstupní hrany a min. 2 výstupní. Jestliže hráč 10 minut hraje jen jeden systém, UI mu nabídne „synergní návnadu" (viz 1.4) — nikdy ne blokaci.

### 1.2 Pravidlo „žádného mrtvého času"
- Hráč má vždy **alespoň 2 akční volby** z různých systémů (pokud nemá, systém považuj za selhání designu).
- Pasivní časy (růst plodin, stavby) jsou vždy ≤ jedné krátké seance (viz 1.3), aby se „splácely" při návratu.

### 1.3 Dvě délky seance
**Krátká (≈3 min):** jedna M3 úroveň + jedna Gate Runner vlna + jedno farmní sklizení. Všechny tři akce musejí jít dokončit v ≤ 90 s každá. Design test: „toilet test" — pauza kdykoliv bez ztráty.

**Dlouhá (≈30 min):** epochový cíl (s. 4) + event mise + optimalizace města. Rozdělení: 40 % akce, 60 % rozhodování/správa.

### 1.4 Retence bez paywallu — náhradní mechanismy
1. **Daily streak bez brutality:** ztráta streaku nezruší odměnu, jen ji zmenší (30 %). Návrat po 2 dnech → „návratová mise" s garantovanou rare odměnou.
2. **Pity viz 2.3.**
3. **Odemykání obsahem, ne časem:** nový obsah (jednotky, farmní sektory, M3 mechaniky) odemyká **hraním**, nikdy timerem.

---

## 2. Pacing a obtížnost

### 2.1 Křivka vlny (Gate Runner)
Standardizovaný vzor na úroveň (10–15 vlny):
- Vlny 1–3: teplá fáze (naučení jednotek v této úrovni), obtížnost ~50 % hráčského potenciálu.
- Vlny 4–8: gradace, každé 2 vlny +1 nová proměnná (typ brány, rychlost spawnu, elite modifier).
- Vlny 9–11: **tension peak** (obtížnost ~90 %).
- Vlna 12+: relief nebo boss s čitelným telegraphingem.

**Pravidlo:** nová mechanika se vždy zavede samostatně (1–2 vlny), pak se kombinuje. Nikdy dvě nové mechaniky současně.

### 2.2 Match-3 obtížnost
- Místo „tvrdé zdi úrovně" používej **adaptivní doporučení**: po 2 selháních nabídni volitelný „tactical hint" (ne cheat), po 3 selháních −20 % cílového skóre pro tuto session se značkou „training mode" (nijak neovlivňuje odměny).
- Checklist úrovně: musí být řešitelná **min. 2 strategiemi** (agresivní combo vs. economy shromažďování power-upů). Pokud designér najde jen 1 řešení → revize.

### 2.3 Pity systém (nahrazuje zasekávací paywall)
- **Gate Runner:** po 3 neúspěšných pokusech na stejné bráně → garantovaný „Reinforcement Drop" (epická jednotka pro danou úroveň, ne trvale do inventáře).
- **Match-3:** kumulativní „Luck Meter" — po každé prohrané úrovni +1 náhodný power-up na start příští. Reset při výhře.
- Pravidlo: pity **zkracuje frustraci, ne obtížnost**. Obtížnost zůstává, štěstí se zvyšuje.

### 2.4 Smysluplné volby (anti-autopilot)
Každá větší akce musí mít **min. 2 cesty s odlišným rizikem/ziskem**:
- Gate Runner před vlnou: „safe loadout" vs. „greed loadout" (vyšší kořist, vyšší riziko).
- Město: každá budova větví na 2 specializace (např. Barracks → Defense / Raid focus), respec za herní měnu, ne real.
- Farmní sektory: rotace plodin = softkvíz (co je v Gate Runneru potřeba teď vs. co se vyplatí dlouhodobě).

**Měřitelný test (shadowing):** sleduj, kolik % hráčů v každém rozhodnutí vybere menšinovou větev. Cíl: 25–45 %. Pod 15 % = falešná volba → redesign.

---

## 3. Čitelnost a Juice

### 3.1 Pravidlo „3 sekundy"
Každý nový herní prvek (jednotka, power-up, budova, plodina) musí být pochopitelný do 3 s bez textu:
1. **Silueta** — jednoznačná v idle animaci.
2. **Jedna akce v akci** — první použití proběhne v kontrolované situaci (tutorializační vlna/úroveň), ne v chaosu.
3. **Okamžitý vizuální echo** — ikona prvku se objeví v UI s 1-větovým tooltipem (max. 8 slov).

### 3.2 Tactile feedback — checklist
- Každý input má potvrzení ≤ 100 ms (animace/spawn zvuku). Žádné tlačítko nesmí být „mrtvé".
- Match-3: combo gradace 3 úrovně — (a) sparkle, (b) screen shake ≤ 0.2 s + pitch-up zvuku, (c) slow-mo 0.3 s + chromatic accent. Gradace musí být **zvukově i vizuálně separovatelná očima zavřenýma**.
- Gate Runner: zásah → hit-stop 2–3 frame; smrt jednotky → ragdoll/rozpad s cihlovým feedbackem do UI (přičtení lootu přímo mířené na slot).
- Farma/město: drag-and-drop s „magnetickým" snap + mikroscale bounce (105 % → 100 % za 0.15 s).

### 3.3 Čitelnost bojiště (izometrie)
- Max. **aktivních entit na obrazovce** nastavit podle playtestu; nad limit → prioritizace renderu (nejblíž bráně vždy plný detail).
- Všechny stavy (buff/debuff/HP) duplikovány: barva + ikona + tvar. Žádný stav jen barvou (colorblind safe).
- Telegraphing nepřátelských útoků: min. 0.8 s výstraha před zásahovou zónou.

### 3.4 Onboarding bez zdi textu
- Fáze 1 (první 2 min): pouze point + 1 akce, UI ostatní zamčeno (ne skryto — zamčeno s ikonou „přijde").
- Fáze 2 (min 2–10): otevření druhého systému skrze příběhovou potřebu (město potřebuje dřevo → první Gate Runner).
- Fáze 3: vše odemčeno, „codex" dostupný volitelně. Celkové povinné texty v onboardingu ≤ 150 slov.
- Test: nový hráč musí provést základní loop bez nápovědy do 10 min; sledovat kde kliká „náhodně" → tam redesign, ne víc textu.

---

## 4. Struktura událostí a dlouhodobé cíle

### 4.1 Vrstvení časových horizontů (vždy 4 aktivní vrstvy)
| Horizont | Frekvence | Příklad | Pravidlo |
|---|---|---|---|
| Daily | 24 h | „Obchodní karavana" (dodávka z farmy do města za bonus) | ≤ 5 min práce; přeskupitelné během dne |
| Weekly | 7 dní | Tematický Gate Runner event (např. „Siege Week": modifikované brány) | sdílený leaderboard bez P2W; odměny za účast, ne jen rank |
| Epochy | 4–6 týdnů | Budova Divu (wonder) — komunitní/městský projekt s milestone fázemi | postup z hraní všech 3 systémů; vizuální trvalá změna mapy |
| Sezóna | 10–12 týdnů | Nová mechanika do M3/Gate Runneru (rotace) + příběhová epizoda | obsahová injekce pro veterány |

### 4.2 Pravidla eventů
1. Odměna za **účast a pokrok**, ne za grinding v jednom dni (anti-burnout křivka: první 3 dny eventu = 100 % yield, pak 60 % — logaritmicky).
2. Každý event používá min. 2 systémy současně (test symbiózy z 1.1).
3. Nikdy dva eventy stejného typu po sobě bez 1 týdne pauzy.
4. Dív světa: dokončený Div mění mapu trvale → hráč vidí svůj „legacy" (klíčový retence motiv).

### 4.3 Důvod k návratu dnes, ne „někdy"
- Při ukončení seance hráč dostane **konkrétní preview**: „Zítra dorazí karavana, za 2 dny Siege Week, tvůj Div je na 70 %." (3 viditelné cíle).
- Checklist retence UI: po každém logoutu musí být aktivní min. 1 časovaná a 1 net časovaná výzva.

---

## Nejzásadnější nejistoty (k playtestu, ne k domněnkám)
1. Optimální délky (90 s / 30 min) a počty entit — kalibrovat metrikami, ne intuicí.
2. Zda adaptivní hinty v M3 nesnižují kompetitivní potěšení — A/B test.
3. Pity prahy (3 neúspěchy) — odhad, nutno ověřit retencí na churn hráčích.
4. Yield křivka eventů (100 %→60 %) — ekonomický simulátor před implementací.

**Status:** Návrh je připraven jako master checkpoint v1. Nebyly provedeny žádné souborové změny — pouze analýza dle zadání.