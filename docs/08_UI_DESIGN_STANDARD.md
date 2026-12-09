# ChronoTown — Závazný UI/UX Design Standard

> **Účel:** Doplňková závazná norma ke zmrazenému [00_MASTER_GAME_DEV_CHECKPOINT.md](00_MASTER_GAME_DEV_CHECKPOINT.md). Žádná obrazovka, minihra ani modál nesmí být nasazen, pokud porušuje pravidla níže.

---

## 1. Design Tokeny ChronoTown (sjednocený vizuální jazyk)

Každý HUD panel, tlačítko a karta musí používat jednotné CSS proměnné v `:root` (nikdy studené šedomodré/nesladěné krabice):
- **Zahrada / pozadí arény:** `--ct-garden-bg: radial-gradient(circle at 50% 15%, #345e47 0%, #1d3c2d 55%, #11261d 100%)`
- **Teplé dřevo (rámy a hlavičky):** `--ct-wood-1: #b45309`, `--ct-wood-2: #78350f`
- **Krémový pergamen (panely, karty, cíle):** `--ct-cream-1: #fffbeb`, `--ct-cream-2: #fef3c7`
- **Tmavý inkoust pro čitelný kontrast (≥ 4.5:1):** `--ct-ink: #451a03`
- **Zlatý akcent & hlavní CTA:** `--ct-gold: #f59e0b`, `--ct-emerald: #16a34a`
- **Zaoblení & hmatový 3D dojem:** karty `14–22px`, rám desky `20px`, pilulky `999px`; každé primární tlačítko má spodní 3D hranu (`box-shadow`) a `:active` stlačení.

---

## 2. Kontrakt nulového překryvu a nulového přetečení (Zero-Overlap Responsive Contract)

Platí povinně pro Desktop (`1280×800`) i všechny iPhony (`375×667` SE až `430×932` Pro Max):

1. **Čtvercové hrací desky se měří přes Container Queries (`container-type: size`):**
   - Obal desky (`.m3-board-wrap`) má vždy `flex: 1; min-height: 0; min-width: 0; container-type: size;`.
   - Samotný rám desky má vždy `width: min(100cqi, 100cqb, <max>); height: min(100cqi, 100cqb, <max>);`.
   - **ZAKÁZÁNO:** Natvrdo vypočítané `100dvh - Xpx` nebo `96vw`, které při změně výšky horního/dolního HUDu přetečou a překryjí tlačítka nebo okraje!
2. **Nulový horizontální přetok:** Žádný prvek v HUDu ani na desce nesmí přesáhnout šířku obrazovky (`rect.right <= window.innerWidth`).
3. **Výsledky a dialogy (Výhra / Prohra / Odměna) jsou VŽDY centrovaný overlay:**
   - Používají `position: absolute; inset: 0; z-index: 40; backdrop-filter: blur(5px);` — nikdy se nevkládají pod desku jako inline blok, který odtlačí a rozbije hrací pole.
4. **Dočasné odznaky (`COMBO ×N`, bannery, tipy) plavou nad deskou:**
   - Nikdy se nevkládají do řádku horního HUDu (kde by vytlačily ostatní prvky mimo obrazovku).

---

## 3. Vizuální hierarchie a čistota

- Na každé kartě/modálu je **1 jasná hlavní akce** (zelenozlaté 3D tlačítko).
- Na mobilu musí horní lišta (`TAHY + CÍLE`) i spodní lišta (`BOOSTERY`) zůstat kompaktní (`flex-shrink: 0`) a bez zalomení mimo šířku.
- Žádné bílé/světle zelené systémové pruhy bez kontrastního rámečku — každé vítězné okno nese zlatou kartu ChronoTown.

---

## 4. Povinná automatická kontrola geometrie (Bounding-Box QA)

Součástí každé mobilní optické QA v `chrome-devtools` je JS kontrola `getBoundingClientRect()`, která musí potvrdit:
- `overflowRight === false` (všechny viditelné prvky uvnitř `window.innerWidth`),
- `overlapTop === false` (`frame.top >= topHud.bottom - 1`),
- `overlapBottom === false` (`frame.bottom <= bottomBar.top + 1`),
- plus osobní prohlédnutí screenshotů z `375×667` i `390×844` přes `read_file`.
