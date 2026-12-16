# Kávový Deník

Osobní kávový deník pro ladění V60, termosky, espressa a cold brew. Webová appka (PWA) na GitHub Pages,
přihlášení a synchronizace přes Firebase (Auth + Firestore). Autor: Václav, používá hlavně iPhone.
Celé UI je česky.

## Jak pracovat
- Vratné změny rovnou commitnout a pushnout do `main` (GitHub Pages běží z `main`). Ptát se jen u důležitých
  rozhodnutí: co může smazat nebo přepsat data, změny synchronizace/přihlášení, věci čistě na vkus.
- Commit zprávy česky, stručně co a proč.
- **Po každé změně zvýšit verzi** (formát `RRRR-MM-DD.N`) na všech místech: `index.html` (odkaz na CSS
  a `window.APP_VERSION`) a `version.json`. Appka si `version.json` kontroluje a sama se znovu načte;
  bez zvýšení verze iPhone drží starou verzi v mezipaměti.
- Testovat v headless prohlížeči (Playwright, viewport 390×844) přes `file://`, Firebase se tam nenačte
  a appka běží lokálně. Kontrolovat chyby v konzoli a proklikat dotčené obrazovky.

## Struktura
- `index.html` – kostra stránky (hlavička, spodní lišta, potvrzovací okno, toast) a načítání skriptů v pořadí.
- `css/styles.css` – všechny styly.
- `js/` – klasické skripty (ne moduly), sdílí globální proměnné; **pořadí v `index.html` je důležité**:
  - `config.js` Firebase init, sanitizer pro Firestore, ID zařízení
  - `pwa.js` manifest
  - `data.js` konstanty: chuťové tóny, vyváženost, výbava, startovní recepty (žádné osobní kávy v kódu)
  - `state.js` stav, navigace (zásobník obrazovek + historie prohlížeče), wake lock, pípání
  - `storage.js` localStorage, migrace, synchronizace s Firestore
  - `helpers.js` formátování, výpočty, profil, návrh dalšího pokusu…
  - `router.js` `render()` podle aktuální obrazovky
  - `views/*.js` jednotlivé obrazovky (`renderXxxView` + `bindXxxView`)
  - `main.js` globální posluchače, start, kontrola nové verze
- Ikony: `icon.svg` (zdroj), `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`.
  Po úpravě SVG přegenerovat PNG přes `rsvg-convert`.

## Design pravidla (dodržovat vždy)
- Barvy: hlavní/akcent `#703CF2` (stisk `#5625D1`), světlá `#A290CF`, tmavá `#2d1f0b`, tmavší plocha `#3D2B12`.
- **Akcentová barva jen na věcech, na které se kliká.**
- **Max 3 velikosti písma:** 16 / 22 / 36 px (body text min. 16). Žádné jiné velikosti.
- **Jedno hlavní tlačítko (`btn-primary`) na stránku**, max **jeden badge** na stránku (nikdy v akcentové barvě).
- Stejné zaoblení všude (`--r: 12px`), žádné stíny/glow, žádné gradienty, nadpisy plnou barvou.
- 4pt grid (mezery a výšky násobky 4).
- Nejdůležitější číslo/info na stránce je největší. Karty čitelné na jeden pohled.
- Všechna tlačítka mají pressed state (`:active`).
- Písma: Schibsted Grotesk (UI), Azeret Mono (čísla). Ne Inter/Roboto ani jiná „AI“ písma.
- Žádné emoji.
- **Desetinná čárka** všude (`fmtNum`, `fmtG`).
- **Informace neoddělovat tečkami „·“** – vedle sebe přes `metaRow()` (mezera), parametry v mřížce `tilesHtml()`.

## Pohyb a UX zákony (dodržovat u nových prvků)
- Animace jen přes `transform`/`opacity`, krátké (90–420 ms, pod Doherty prahem 400 ms), křivky
  `--ease-out` (příjezd), `--ease-in` (odjezd), `--ease-spring` (dojezd s přejezdem). `prefers-reduced-motion` je vypíná.
- Stisk = squash & stretch (`scale(1.03, 0.92)`), puštění pruží zpět. Hlavní tlačítko má spodní hranu jako klávesa (ne stín).
- Přechod obrazovek podle směru (`navDirection`: push/pop/fade), karty dobíhají postupně. Animuje se jen při změně obrazovky.
- Zpětná vazba: `popEl(el)` při změně čísla, `.just-added` u nově uloženého, anticipace kroku 3 s před nálevem.
- Fitts: dotykové plochy min. 48 px, hlavní akce dlouhých formulářů v `.sticky-action` dole.
- Hick/Miller: méně častá pole schovat (např. „Další nastavení“ ve formuláři pokusu), nabídky po skupinách do ~7.
- Postel: vstupy tolerantní (čas `2:30`/`2.30`/`2m30s`/`150`, kroky receptu i bez `|`).
- Jakob: v appce z plochy přejetí od levého okraje = zpět.
- Frekvence: recepty řazené podle použití (`uses`), nejčastější akce nahoře/na dosah.

## Data a synchronizace
- Firestore dokument `users/{uid}`, pravidla omezená na vlastní uid. Zápis celého stavu (`set` s `merge`).
- `cloudLoaded`: na novém zařízení se nic nepushne, dokud nedorazí první snímek z cloudu.
- Kliky na mlýnku (`settings.currentClicks`) mají časové razítko `currentClicksAt`; vyhrává novější.
- Stavy kávy: `active` (Na mlýnku), `resting` (Odpočívá = v šuplíku), `archived`, `wishlist`
  (řazení `wishRank`, tlačítko Koupeno → `resting`).
- Gramy: nový pokus odečte dávku, smazání ji vrátí, úprava dorovná rozdíl.
- Přehled: dopité balíčky (zbývá 0 g) se počítají celé, nezapsané šálky se odhadují podle průměrné dávky dané kávy.

## AI barista
- Gemini API (bezplatná úroveň), výchozí `gemini-3.5-flash`, klíč si každý vkládá v Nastavení.
- Jeden společný chat, po otevření appky prázdný; z detailu kávy dostane navíc kontext té kávy.
- Záložka Profil = statistiky podle hodnocení (zpracování, země, pražírny, metody) a pod nimi chat.
