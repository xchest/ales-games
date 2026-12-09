# 03 — Vizuální bible & Game Juice (`Art & UX Guide`)

Tento dokument definuje pevná pravidla grafiky, měřítek a efektů, aby hra působila jako jeden ucelený svět a ne jako slepenec různých stylů.

---

## 1. Pravidla pro 2.5D sprity

| Pravidlo | Hodnota / Standard | Důvod |
|---|---|---|
| **Úhel pohledu** | Izometrický 2.5D pohled shora (~30°), světlo zleva shora | Jednotný stín a hloubka napříč městem. |
| **Pozadí zdroje** | Čistá plochá bílá `#FFFFFF`, **žádný trávový čtverec ani terén pod objektem** | Čisté napojení na jakoukoli epochu (savana i zelená louka). |
| **Ořez & Průhlednost** | `scripts/process_sprites.py` → max `320×320 px`, `corner_alpha = 0` | U stromů navíc vnitřní ořez bílých mezer mezi větvemi. |
| **Výškový limit** | `drawH <= TILE_W * scale * 1.38` | Zabraňuje přerůstání úzkých vysokých objektů (totem, věže). |
| **Jednota epochy** | V epoše Pravěk nesmí zůstat moderní vlak, vrtulník ani evropský dům | Plná tematická soudržnost od první sekundy. |

---

## 2. Barevné palety epoch & HUD

- **Pravěk & Starověk (0–2):** teplá zlatohnědá savana, terakota, dřevo, sláma, písková stezka.
- **Persie, Řecko, Řím (3–6):** svěží středomořská zeleň, mramor, cihla, dlážděné cesty.
- **Středověk – Postmoderna (7–9):** tmavší lesní zeleň, kámen, břidlice, asfalt a chytré modré akcenty.
- **HUD & UI (Dospělý strategický styl):** tmavé sklo `rgba(15, 23, 42, 0.86)` s `backdrop-filter: blur`, tenký zlatý lem `rgba(212, 175, 55, 0.36)`, čitelné bílé písmo a jasné smaragdové primární akce.

---

## 3. Game Feel & Juice (Odezva na každou akci)

1. **Létající odměny (`.reward-fly`):** každé splnění zakázky, sklizeň úkolu nebo výhra v minihře vypustí viditelnou odměnovou pilulku (`+🪙`, `⭐ Level Up`), která vyletí směrem k hornímu HUD.
2. **2-fázové VFX v Kostičkách (Match-3):**
   - *Fáze A (anticipace):* zasažené kostky se rozzáří zlatě, duhová koule vystřelí barevné SVG paprsky, raketa laserový pruh, dynamit tlakovou vlnu + otřes desky.
   - *Fáze B (pád):* nové kostky plynule sjíždějí shora s měkkým dopadem.
3. **Živá mapa:** plynule kráčející obyvatelé po stezkách, houpající se loď/kánoe na řece, vlnky kolem kůlů mostu a mola, rákosí ve větru, stíny mraků a hejno ptáků.
4. **Mobilní čitelnost (iPhone):** max 80 % plochy zabírá mapa; horní lišta v 1 řádku, pod ní interaktivní tracker cíle, méně časté nástroje uklizené do Menu `☰`.


---

## Zákon čitelnosti prvků a efektů (Visible & Expressive Feedback Law)

1. **Celobuněčné 3D ikony:** Power-upy se renderují jako samostatné celobuněčné SVG ilustrace (rotující vrtule dronu, směrová raketa se šipkami, svazek dynamitu se zápalnou šňůrou, fasetová discokoule), nikoliv jako drobný badge v rohu.
2. **Výrazné VFX:** Paprsky raket (`34px` šířka/výška), rázové vlny (`96px` expanze `4.6×`), paprsek a zaměřovač dronu (`🎯` + `🚁` na cíli) a plovoucí popisky (`24px`) běží `520–620 ms`, aby byl každý efekt zřetelně vidět.
3. **Nápověda a srozumitelnost:** Každý nově vytvořený prvek má pop-in animaci + banner vysvětlující jeho vznik; vybraný prvek zobrazí srozumitelný tip přímo u desky.
4. **Čistá hrací deska:** Bez umělých děr uprostřed hracího pole.
