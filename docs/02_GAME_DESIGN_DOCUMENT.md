# 02 — Game Design Document: Alešovy Hry (Kronika Civilizací)

**Žánr:** Hybridní budovatelská strategie napříč historií + Match-3 + Taktický Runner + Arcade Farmland  
**Platforma:** iPhone (iOS Safari PWA standalone) & Desktop (Chrome/Edge)  
**Obchodní model:** 100 % zdarma, bez reklam a bez mikrotransakcí (veškerá měna se získává hraním).

---

## 1. Vize & Odpověď na „Proč to hraju?“

Hráč nekliká na anonymní tabulky. Vede **vlastní osadu od pravěké Afriky až po postmoderní metropoli**:
- Každá z **10 epoch** má vlastní vizuální architekturu, dopravu, plodiny, jednotky a nepřátele.
- V každé epoše hráč plní **kampaň 5–8 jasných misí**, které ho přirozeně provedou výrobou, obchodem i minihrami.
- Vrcholem epochy je stavba **Monumentu (Divu epochy)** ve 3 fázích — po dokončení se **celé město viditelně promění** do další historické éry.

---

## 2. Architektura herních smyček

```mermaid
flowchart LR
  M["Město (Pole, Výroba, Zakázky)"] -->|"Vydělá mince + odemkne parcely"| E["Monument & Přechod Epochy"]
  M -->|"Živí postup a suroviny"| K["Kostičky (Match-3)"]
  M -->|"Vysílá výpravy"| V["Vojáci (Taktický Runner)"]
  M -->|"Rychlá sklizeň"| F["Farmland Sběr"]
  K -->|"Mince, T-Cash, Hvězdy"| EV["Týdenní Eventy & Plinko"]
  V -->|"Stavební materiály + Bonus mince"| M
  F -->|"Plodiny + Mince"| M
  EV -->|"Vzácné odměny a boostery"| M
```

### Rytmus hry
1. **Krátká seance (2–5 min na mobilu):** Sklidím pole, odehraju 1 kolo Kostiček nebo Vojáků, odešlu karavanu/vlak a posla.
2. **Střední seance (10–20 min):** Plánuji výrobní řetězce pro zakázky, čistím 4×4 čtverce savany, plním denní úkoly a eventové milníky.
3. **Dlouhodobý cíl:** Dokončení kampaňových kapitol a průchod všemi 10 epochami.

---

## 3. Pravidla mapy a světa

- **Izometrický svět `32 × 32` dlaždic:**
  - Startovní údolí (`x = 9..20`, `y = 8..20`) s dostatečnými rozestupy mezi budovami (min. 2 políčka odstupu pro hlavní budovy, nulové překrývání vchodů).
  - **Odemykání výhradně po pravidelných čtvercích `4 × 4` políčka** se zřetelným obrysem hranice a cenovým štítkem nad stromy.
- **Terén & Voda:**
  - Nekonečný podklad terénu i nekonečná řeka (`x >= 26`) s omezením kamery (`clampCamera`), aby hráč nikdy neviděl uříznutý okraj světa.
  - Přechod břehu: písek → mělká voda → podélná vlna pěny + pobřežní balvany a rákosí.
- **Doprava přes mapu:**
  - Řádek `y = 7.5` tvoří nepřerušená osa: v raných epochách (`0–4`) **písková obchodní stezka s dřevěným mostem přes řeku**, od epochy `5` (Vrcholný Řím / Evropa) **železnice s kamenným mostem**.
  - Stanice/karavanseráj je posunutá severně nad trasu (`y - 1.5`), aby se s karavanou ani vlakem nikdy nepřekrývala.
  - Po cestách plynule kráčejí obyvatelé (později jezdí vozidla); v raných epochách na pěšinách nejsou moderní bílé čáry.
- **Jednotný styl epochy:**
  - V pravěku (Afrika) nesmí na mapě stát evropský hrázděný dům, červená stodola ani žlutý vrtulník — všechny hlavní objekty (chýše, sýpka, pec, drtič, stanoviště poslů, karavana, most, baobab, totem) musí nést jednotný pravěký styl.

---

## 4. Přehled 10 historických epoch

| # | Epocha | Období | Terén & Cesta | Doprava (Souš / Voda / Vzduch) | Monument | Vojáci vs. Nepřátelé |
|---|---|---|---|---|---|---|
| 0 | **Pravěk: Afrika** | 10 000 př. n. l. | Savana, písková stezka | Karavana nosičů / Kánoe / Poselský orel | Kmenový totem | Lovci s oštěpy vs. Divoké šelmy |
| 1 | **Mezopotámie** | 3 500 př. n. l. | Savana, hliněná cesta | Oslí karavana / Rákosový člun / Posel | Velký zikkurat | Sumerský oddíl vs. Nájezdníci z hor |
| 2 | **Starověký Egypt** | 2 500 př. n. l. | Pouštní zlato, hliněná cesta | Velbloudí karavana / Nilská feluka / Sokol | Velká pyramida | Válečné vozy vs. Pouštní kmeny |
| 3 | **Perská říše** | 550 př. n. l. | Zelená údolí, kamenná cesta | Královští jezdci / Obchodní loď / Jezdec | Palác Persepolis | Nesmrtelní vs. Stepní jezdci |
| 4 | **Starověké Řecko** | 450 př. n. l. | Středomořská zeleň, kámen | Koňské vozy / Triéra / Holub | Parthenon | Hoplíti vs. Korsáři |
| 5 | **Vrcholný Řím** | 100 n. l. | Zelené pláně, dlážděná | Císařská silnice / Galéra / Kurýr | Koloseum | Legionáři vs. Barbaři |
| 6 | **Pozdní Řím** | 400 n. l. | Louky, dlážděná cesta | Zásobovací vozy / Obchodní loď | Vítězný oblouk | Kataphrakti vs. Nájezdníci |
| 7 | **Temný středověk** | 900 n. l. | Lesy, kamenná cesta | Vozová hradba / Koga / Sokolník | Kamenná tvrz | Družina vs. Loupežníci |
| 8 | **Vrcholná Evropa** | 1450 n. l. | Louky, dlažba | Dostavníky / Karavela / Poštovní vůz | Katedrála | Rytíři vs. Žoldáci |
| 9 | **Postmoderní doba** | 2026+ | Smart park, chytrý asfalt | Rychlovlak / Kontejnerová loď / Dron-Vrtulník | Orbitální věž | Mecha-jednotky vs. Kyber-drony |

*(Pozn.: Pro Milník 1 musí být 100% dotažený Pravěk; další epochy budou postupně dostávat vlastní sady budov a spritů.)*

---

## 5. Minihry & Eventy

### A. Kostičky (Match-3 Aréna)
- **3-sloupcové rozložení:** vlevo Tahy + Cíle + Combo indikátor; uprostřed tvarovaná 8×8 deska (vykrojené rohy, ostrůvky, zářezy, bedny); vpravo 4 klikací boostery (`🔨 Kladivo`, `↔️ Řádek`, `↕️ Sloupec`, `🔀 Míchat`).
- **Launch obrazovka:** před startem levelu náhled cílů a volba 1 startovního boosteru zdarma.
- **Speciály & Komba:** 4 v řadě → Raketa; T/L → Dynamit (3×3); 5 v řadě → Duhová koule. Prohození 2 speciálů = okamžité super-kombo.
- **Povinné VFX (čitelnost):** 2-fázové mizení se zlatým zvýrazněním zasažených kostek, duhové paprsky z koule do každé cílové kostky, laserové pruhy raket, tlaková vlna dynamitu a plynulý pád nových kostiček.

### B. Vojáci (Taktický Gate Runner)
- **Čitelné taktické tempo:** pomalejší postup umožňující mířit a reagovat (`460 × 560` aréna, symetrická cesta s texturovaným okolím a stromy).
- **Herní prvky:** násobící/odčítací brány (záporné lze přestřelit na kladné), rozbitelné zásobovací bedny se 4 typy zbraní (`⚔️ Základní`, `🔫 Vějíř`, `⚡ Rychlopalba`, `🚀 Rakety`), pasti (`ostny`, `pohyblivé pily`, `výbušné TNT sudy`), bonusové pickupy (`🛡️ Štít`, `❄️ Zpomalení`, `🪙 Poklad`, `➕ Posily`) a finální Boss v aréně.
- **Propojení s městem:** nasbírané bonusové mince se při výhře přičtou do města + postup odmění hráče materiálem.

### C. Farmland Sběr & Týdenní Eventy (Plinko)
- **Farmland Sběr:** sběr surovin do viditelného batohu a nošení do stodoly.
- **Týdenní Eventy + Plinko (*Bloom & Buzz* styl):** za hvězdy z Kostiček, Vojáků a zakázek hráč odemyká milníky a získává kuličky do kolíčkové dráhy s násobiteli (`×1 / ×2 / ×3 / ×10`).

---

## 6. UX pravidla pro iPhone (iOS) & PC

1. **Čistá obrazovka (80 % mapa):** 4-rohové rozložení HUD bez překryvů na 375 px displeji iPhonu; méně časté akce (`Přesun`, `Stodola`, `Loď`) jsou na mobilu dostupné kliknutím na objekt na mapě nebo v Menu `☰`.
2. **Jasný cíl na očích:** horní interaktivní tracker cíle s progress barem a tlačítkem **Jít na to →**, které hráče jedním klepnutím přenese k dalšímu kroku.
3. **Grafika místo textu:** v Obchodě velké sprity budov a stručné ikonkové štítky (`+5 👥`), na mapě při stavbě živý plovoucí **ghost sprite** budovy přímo pod prstem/kurzorem.
4. **iOS PWA podpora:** pravé `180×180`, `192×192`, `512×512` PNG ikony a srozumitelný návod `Safari → Sdílet → Přidat na plochu`.

---

## 7. Návazné dokumenty (další fáze po schválení)
1. `03_ART_AND_JUICE_GUIDE.md` — vizuální bible, pravidla měřítek spritů, palety epoch, zvukové a animační efekty.
2. `04_ECONOMY_AND_PROGRESSION.md` — kompletní číselné tabulky budov, receptů, XP křivek a vyvážení miniher.
3. `05_ROADMAP.md` — realizační plán po milnících (Milník 1 = 100% dotažený Pravěk včetně ohrady, kánoe a epochových vojáků; Milník 2 = Plinko event a létající odměny; Milník 3 = Mezopotámie & Egypt).


---

## Zákon čitelnosti prvků a efektů (Visible & Expressive Feedback Law)

Závazné pravidlo pro všechny herní režimy a minihry (AP 9. 12. 2026):

1. **Celobuněčná čitelnost (Full-cell legibility):** Speciální prvky a pomocníci (dron, raketa, dynamit, discokoule) MUSÍ nahradit kostku velkou, nezaměnitelnou celobuněčnou ilustrací (75–85 % plochy buňky) — nikdy malým odznakem v rohu běžné kostky.
2. **Čitelné měřítko a časování efektů:** Vizuální efekty (paprsky, rázové vlny, dráha dronu, zásah cíle) musí být velké, vysoce kontrastní a dostatečně dlouhé, aby hráč očima bezpečně přečetl příčinu → trajektorii → dopad (`300–350 ms` běžné čištění, `500–650 ms` speciální prvky a komba).
3. **Jasná zpětná vazba pro hráče:** Vznik nového speciálního prvku vyvolá pop-in animaci + krátké vysvětlující hlášení; první klepnutí/výběr speciálního prvku zobrazí jednořádkovou nápovědu, co prvek dělá a jak ho použít.
4. **Žádné nesmyslné díry uprostřed desky:** Hrací plocha musí být čistá a plynulá bez libovolných prázdných děr uprostřed pole, které by zbytečně rozbíjely tahy.
