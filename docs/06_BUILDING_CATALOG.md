# 06 — Kompletní katalog budov, armády a prvků prostředí

Tento dokument shrnuje všechny typy budov ze světa **Township**, doplněné o **armádní budovy a obranné prvky** (propojené s taktickým Runnerem „Vojáci“) a **prvky prostředí** (dekorace a živé detaily mapy).

---

## Přehled kategorií

| Kategorie | `BuildingKind` | Počet typů | Role ve hře |
|---|---|---|---|
| **1. Domy** | `house` | 6 | Zvyšují aktuální populaci města (`popProvided`) pro odemčení továren a farem. |
| **2. Komunitní budovy** | `community` | 9 | Zvyšují maximální limit populace (`popCapProvided`) výměnou za mince a stavební materiály. |
| **3. Farma & Zvířata** | `field`, `animal_farm` | 7 | Produkují základní plodiny a živočišné suroviny. |
| **4. Továrny** | `factory` | 13 | Zpracovávají suroviny do pokročilých výrobků pro zakázky, vlak a loď. |
| **5. Speciální budovy** | `special` | 8 | Klíčové instituce Townshipu (Radnice, Dům štěstí, Městský trh, Důl, Laboratoř, Akademie, Letiště, Zoo). |
| **6. Armádní budovy & Obrana** | `military` | 7 | Zvyšují bojovou sílu (`militaryPowerProvided` → bonus startovních vojáků v Runneru) a tvoří opevnění osady. |
| **7. Dekorace & Prvky prostředí** | `decor` | 11 | Cesty, stromy, ohniště, studny, ploty, záhony, hradby, lampy, parky, sochy a větrné mlýny. |

---

## Kompletní tabulka všech prvků (61 položek)

| ID | Název (CZ) | Kategorie | Lvl | Herní efekt / Popis | Stav spritu |
|---|---|---|---|---|---|
| `cottage` | Chaloupka | `house` | 1 | `+5 👥` obyvatel | `RENDERED` |
| `house` | Rodinný dům | `house` | 2 | `+10 👥` obyvatel | `RENDERED` |
| `townhouse` | Řadový dům | `house` | 3 | `+15 👥` obyvatel | `NEXT_BATCH` |
| `villa` | Městská vila | `house` | 4 | `+20 👥` obyvatel | `NEXT_BATCH` |
| `apartment` | Bytový dům | `house` | 6 | `+35 👥` obyvatel | `NEXT_BATCH` |
| `mansion` | Rezidence | `house` | 8 | `+50 👥` obyvatel | `NEXT_BATCH` |
| `cafe` | Kavárna | `community` | 2 | `+15 🏠` limit populace | `NEXT_BATCH` |
| `grocery` | Potraviny | `community` | 2 | `+18 🏠` limit populace | `NEXT_BATCH` |
| `school` | Škola | `community` | 3 | `+25 🏠` limit populace | `NEXT_BATCH` |
| `post_office` | Pošta | `community` | 4 | `+30 🏠` limit populace | `NEXT_BATCH` |
| `cinema` | Kino | `community` | 5 | `+40 🏠` limit populace | `NEXT_BATCH` |
| `fire_station` | Hasičská stanice | `community` | 5 | `+45 🏠` limit populace | `NEXT_BATCH` |
| `police_station` | Policejní stanice | `community` | 6 | `+50 🏠` limit populace | `NEXT_BATCH` |
| `hospital` | Nemocnice | `community` | 7 | `+60 🏠` limit populace | `NEXT_BATCH` |
| `university` | Univerzita | `community` | 8 | `+75 🏠` limit populace | `NEXT_BATCH` |
| `field` | Pole | `field` | 1 | Pěstování plodin (pšenice, kukuřice, …) | `RENDERED` |
| `cowshed` | Kravín | `animal_farm` | 1 | Krmivo → mléko | `RENDERED` |
| `chicken_coop` | Kurník | `animal_farm` | 2 | Krmivo → vejce | `NEXT_BATCH` |
| `pig_farm` | Vepřín | `animal_farm` | 3 | Krmivo → vepřové | `NEXT_BATCH` |
| `sheep_farm` | Ovčín | `animal_farm` | 4 | Krmivo → vlna | `NEXT_BATCH` |
| `duck_feeder` | Kachník | `animal_farm` | 5 | Krmivo → peří | `NEXT_BATCH` |
| `apiary` | Včelín | `animal_farm` | 6 | Nektar → med | `NEXT_BATCH` |
| `feed_mill` | Výrobna krmiv | `factory` | 1 | Krmivo pro zvířata | `RENDERED` |
| `bakery` | Pekárna | `factory` | 1 | Chléb, sušenky, dort | `RENDERED` |
| `dairy` | Mlékárna | `factory` | 2 | Smetana, máslo, sýr | `NEXT_BATCH` |
| `fast_food` | Rychlé občerstvení | `factory` | 3 | Burger, hranolky | `NEXT_BATCH` |
| `sugar_factory` | Cukrovar | `factory` | 3 | Cukr, sirup, karamel | `NEXT_BATCH` |
| `paper_factory` | Papírna | `factory` | 4 | Papír, kniha | `NEXT_BATCH` |
| `textile` | Textilka | `factory` | 4 | Látka, příze, svetr | `NEXT_BATCH` |
| `tailor_shop` | Krejčovství | `factory` | 5 | Kabát, klobouk | `NEXT_BATCH` |
| `pizzeria` | Pizzerie | `factory` | 5 | Focaccia, pizza, calzone | `NEXT_BATCH` |
| `rubber_factory` | Gumárna | `factory` | 6 | Guma, pneumatika | `NEXT_BATCH` |
| `foundry` | Slévárna | `factory` | 6 | Železný ingot, bronzový ingot | `NEXT_BATCH` |
| `chocolatier` | Čokoládovna | `factory` | 7 | Čokoláda, horké kakao, pralinky | `NEXT_BATCH` |
| `jewelry_store` | Klenotnictví | `factory` | 8 | Prsten, náhrdelník | `NEXT_BATCH` |
| `town_hall` | Radnice | `special` | 1 | `+10 🏠` limit populace, centrum správy osady (`spec_town_hall`) | `RENDERED` |
| `city_market` | Městský trh | `special` | 1 | `+10 🏠` limit populace, kliknutím otevře Trh | `NEXT_BATCH` |
| `house_of_luck` | Dům štěstí | `special` | 2 | `+10 🏠` limit populace, kliknutím otevře Truhlu štěstí | `NEXT_BATCH` |
| `mine` | Důl | `special` | 3 | `+15 🏠` limit populace, těžba rud a materiálu (`spec_mine`) | `RENDERED` |
| `laboratory` | Laboratoř | `special` | 4 | `+20 🏠` limit populace, výzkum boostů a výroby | `NEXT_BATCH` |
| `academy` | Akademie průmyslu | `special` | 5 | `+25 🏠` limit populace, zrychlení a vylepšení továren | `NEXT_BATCH` |
| `airport` | Letiště | `special` | 6 | `+30 🏠` limit populace, dálkové letecké zakázky | `NEXT_BATCH` |
| `zoo` | Zoo | `special` | 7 | `+40 🏠` limit populace, přitahuje návštěvníky města | `NEXT_BATCH` |
| `barracks` | Kasárna / Lovecký tábor | `military` | 1 | `+3 ⚔️` startovní síla oddílu v Runneru (`mil_barracks`) | `RENDERED` |
| `watchtower` | Strážní věž | `military` | 1 | `+2 ⚔️` startovní síla oddílu & hlídka (`mil_watchtower`) | `RENDERED` |
| `palisade` | Obranná palisáda | `military` | 1 | `+1 ⚔️` opevnění osady (`mil_palisade`) | `RENDERED` |
| `armory` | Zbrojnice | `military` | 2 | `+4 ⚔️` výzbroj a štíty pro vojáky (`mil_armory`) | `RENDERED` |
| `war_camp` | Válečný tábor | `military` | 4 | `+6 ⚔️` elitní posily do každé vlny | `NEXT_BATCH` |
| `siege_workshop` | Obléhací dílna | `military` | 5 | `+8 ⚔️` katapulty a těžká podpora | `NEXT_BATCH` |
| `defense_fort` | Obranná pevnost | `military` | 7 | `+12 ⚔️` hlavní citadela obrany města | `NEXT_BATCH` |
| `road` | Cesta | `decor` | 1 | Propojení domů a budov | `RENDERED` |
| `tree` | Strom | `decor` | 1 | Zeleň a stín pro město | `RENDERED` |
| `campfire` | Kmenové ohniště | `decor` | 1 | Srdce osady s posezením (`decor_campfire`) | `RENDERED` |
| `well` | Kamenná studna | `decor` | 1 | Zdroj pitné vody (`decor_well`) | `RENDERED` |
| `fence` | Dřevěný plot | `decor` | 1 | Ohrazení pastvin a polí | `NEXT_BATCH` |
| `flower_bed` | Květinový záhon | `decor` | 1 | Okrasný záhon | `NEXT_BATCH` |
| `stone_wall` | Kamenná zídka | `decor` | 2 | Okrasná i ochranná zídka | `NEXT_BATCH` |
| `lamp_post` | Pochodeň / Lampa | `decor` | 2 | Osvětlení ulic a náměstí | `NEXT_BATCH` |
| `park` | Fontána a park | `decor` | 2 | Oddychová zóna s kašnou | `NEXT_BATCH` |
| `statue` | Pamětní socha | `decor` | 3 | Socha zakladatele osady | `NEXT_BATCH` |
| `windmill` | Větrný mlýn | `decor` | 3 | Malebný mlýn s lopatkami | `NEXT_BATCH` |
