# 01 — Herní rešerše & Benchmark (Township, Top War, Farmland)

Tento dokument shrnuje ověřené herní principy z odborných dekonstrukcí (*Deconstructor of Fun*, *GameRefinery*, *Naavik*) a z přímého záznamu obrazovky skutečného Townshipu, aby naše hra stavěla na funkční psychologii zábavy — **bez paywallů a mikrotransakcí**.

---

## 1. Co dělá hru hrou (teoretický základ)

### A. Tři vrstvy herní smyčky (Core → Mid → Meta Loop)
| Vrstva | Časový horizont | Co hráč dělá | Psychologická odměna |
|---|---|---|---|
| **Core Loop** | 30 s – 2 min | Zasadí/sklidí pole, odehraje kolo Kostiček nebo Vojáků, splní rychlou zakázku. | Okamžitá zpětná vazba, čistý progres, dopamin z dokončení. |
| **Mid Loop** | 10 – 20 min | Plánuje výrobní řetězce (obilí → krmivo → mléko → chléb), posílá karavanu/vlak, sbírá suroviny na stavbu. | Pocit chytrého plánování a efektivní logistiky. |
| **Meta Loop** | Dny – týdny | Odemyká 4×4 parcely, staví Monument epochy, přechází do nové historické éry, soutěží v týdenních eventech. | Dlouhodobý smysl („proč to hraju“): viditelná proměna civilizace. |

### B. Ekonomika: Faucet vs. Sink
- **Zlaté pravidlo designu (*Design Sinks Before Faucets*):** Nejdřív se navrhne, *co* hráč bude chtít na konci kapitoly koupit (nové území, továrna, Monument), a teprve podle toho se nastaví, kolik mincí a bodů chrlí zakázky a minihry.
- **Příjmy (*Faucets*):**
  - *Aktivní:* minihry (Kostičky, Vojáci, Farmland), zakázky občanů, denní úkoly.
  - *Pasivní:* periodická sklizeň a výroba — musí mít přirozený strop (kapacita zásob), aby se ekonomika nerozbila přes noc.
- **Výdaje (*Sinks*):** odemykání 4×4 čtverců mapy, nové budovy, rozšiřování výrobních slotů, upgrade stodoly, nákup zrychlení za tvrdou měnu získanou čistě hraním.

### C. Flow křivka & Prevence frustrace
- **Rovnováha výzvy:** Pokud je hra příliš lehká, nudí; pokud je neřešitelná, hráč odchází. Obtížnost musí růst po vlnách (lehčí úvodní kola → taktická výzva → odměňující boss/milník).
- **Dynamic Difficulty Adjustment (DDA):** Pokud hráč v Match-3 opakovaně selže na jednom levelu (např. 3–5×), hra nemá trestat paywallem, ale pomoci (nabídnout startovní booster nebo férový bonus za aktivitu ve městě).

### D. Game Feel & „Juice“
- **Telemetrie odměn:** Výhra v minihře nemá jen tiše připsat číslo — odměna má vizuálně vyletět a „dopadnout“ do cílového ukazatele nebo stavby.
- **Anticipace před zmizením:** V Match-3 je nutné před vymazáním kostek krátce ukázat, *proč* mizí (paprsky duhové koule, laserový pruh rakety, tlaková vlna dynamitu), teprve pak nechat nové kostky plynule spadnout.
- **Iluze živého světa:** Po cestách chodí obyvatelé, po řece pluje loď, nad krajinou letí ptáci a stíny mraků — město žije i ve chvíli, kdy hráč jen přemýšlí nad dalším krokem.

---

## 2. Dekonstrukce Township (Playrix)

### Proč Township funguje
1. **Produkční puzzle v kabátu útulného města:** Nejde o pasivní čekání na daně z domů. Suroviny na sebe navazují (pole → mlýn/továrna → zakázka).
2. **Každý dopravní pilíř má vlastní roli:**
   - **Vrtulník / Posel:** rychlý zdroj mincí a XP za hotové výrobky.
   - **Vlak / Karavana:** hlavní zdroj stavebních materiálů pro rozvoj města a stodoly.
   - **Loď / Přístav:** delší výpravy pro vzácnější suroviny.
3. **Kvalita života (QoL):** Playrix postupně odstranil otravnou mechaniku (ruční orání po každé sklizni, klikání daní na desítkách domů), aby zůstal jen čistý tok plánování a odměn.
4. **Live-Ops & Minihry (ověřeno z Alešova záznamu obrazovky):**
   - **4-rohové čisté HUD:** mapa zabírá ~80 % obrazovky; rohy drží jen to nejnutnější, vpravo dole dominuje velké zelené tlačítko `▶ Level` do Match-3.
   - **Match-3 s 3-sloupcovou arénou:** vlevo cíle a tahy, uprostřed tvarovaná deska s překážkami, vpravo 4 boostery (kladivo, řádek, sloupec, míchání).
   - **Eventové minihry typu *Bloom & Buzz* (Plinko / Pinball):** ze získaných žetonů z hlavní hry nebo Match-3 pouští hráč kuličky do kolíčkové dráhy s násobiteli `×1 / ×2 / ×3 / ×10`, což dává zábavnou variabilní odměnu.

### Kde Township nutí hráče platit (a jak to udělat férově bez placení)
| Mechanika v Townshipu | Jak vytváří tlak na peněženku | Naše férové řešení (0 Kč) |
|---|---|---|
| **Kapacita stodoly** | Uměle těsná, materiály padají asymetricky (chybí 1 typ hřebíků). | Vyvážený drop materiálů ze všech tras + bonusové materiály z Vojáků a eventů. |
| **Match-3 „Super Hard“ levely** | Uměle nastavené na selhání o 1–2 tahy pro prodej `+5 tahů`. | Férový počet tahů, 1 startovní booster zdarma a herní měna (💵) běžně získatelná hraním. |
| **Čekací časovače** | Dlouhé hodiny na továrny bez alternativy. | Kratší svižné časy + kdykoliv hratelné 3 plnohodnotné minihry, které dávají suroviny i mince. |

---

## 3. Dekonstrukce Top War & Farmland (Hybrid-Casual)

### Top War (Gate Runner + Strategie)
- **Okamžitá akční smyčka:** Hráč se rozhoduje mezi bránami (`+5` vs `×2`, `-4` přestřelit na `+`), což vytváří neustálé mikro-rozhodování.
- **Co dělá Runner zábavným (a ne jen tupým během):** rozumná rychlost na reakci, rozbitelné zásobovací bedny se zbraněmi (vějíř, rychlopalba, rakety), taktické pasti (pilové kotouče, ostny, výbušné TNT sudy ničící okolní nepřátele) a finální boss v aréně.

### Farmland (Arcade Idle Sběr)
- **Hmatatelný cyklus:** Pohyb postavičky → automatická sklizeň surovin do viditelného batohu → návrat do stodoly → okamžitý výdělek a vylepšení. Žádné složité tabulky.

---

## 4. Citované zdroje
1. Deconstructor of Fun — analýza Playrix / Township (*Production Puzzle, QoL, Live-Ops*): [deconstructoroffun.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFi9hHobo5unV7AzGXT6FnGvDtjz524LbFUUKrGT72BOhGEXRBw7OF4bKRxQJA2y_kUdksad9XHs-qL9FC6flqypwR5pqfIKzhp-f2B54pakP-24ejK2sfKogL1FReKSzXOyRE7FKLPMAeKfWRoP5b28N52yRI8ws1h4VyqQ-ssPCon8u1DkHtC8Qs_4mrTvI1VWDPl9eE6wP4I)
2. GameRefinery — analýza Top War (*Hybrid-casual merge & gate-runner retention*): [gamerefinery.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEuiX-mdZBcSUHiPZ1vcvfepWAQ21jUCmUV-RIhb3fJsj0Plp8RSO6UR7DrNpNepl1CEzv-HleTIcldAg1BTHZT-nojo0iQSvzPb2ZBj0n60bc4v__ejZyNFjta5T6JvdmF6yv-eg4aFXLqk4QV1i-_YuA4fDjS-WhuTYnLMqidtkRiJu4RHpgwctAHlrBo)
3. Hybrid City-Builder + Match-3 (*Game Feel, Juice, Faucets & Sinks*): [medium.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFAST8OcoriLretF0e7Pk2roazqZ28_uvNSWAbUqmGM2j3O6_OZbh5-gaAx50SE1F4tJxI6I1tXp8NcpUSkRIAo3sl6fV6R-hdhTKW9mUuh3U3_LlwyzchxByhvbuxDauc-zULaEvvkYO_tT7315J0lbkBE-gxnwkuEt7D-YOmBEvr3Zowzm2wJP_N9EVA6uI-V0lCoI-aVY96ABVVtRau10mg=) · [gamegrowthadvisor.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEqCKjbPjGFridDzOcffMkjUwqaBCDNa44Kx0RLzoNCoT-8M_UNW4-11J5P9OICZ2AD5bGjjRbcaitKtcITaiu6HEi58dcF_cAu_kgUu5Fnoq3sFI3XsibeCUh_eFCu4osaDQiwQwAP0UNlkr6qzbshTi7eIevJN0BXcRcJ4lCP5jWHwT4F3fuf4jRh20xHlTNIFQ==)
