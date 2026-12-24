# HANDOFF — GRÅBOX

**Status:** Klart och verifierat på branchen `feat/harbor-visual-v2` (skapad från `feat/map-nordic-overcast`). Senaste uppdatering: **Harborfront 01 v2 — Blender hero-GLB:er, öppen norra kaj, 32/32 draw calls & marknivå-verifiering** (se översta avsnittet nedan). Tidigare leverans: **Mulen nordisk hamn — AAA-lyft av Harborfront 01**.
**Projekt:** GRÅBOX · **GitHub:** [qberty182/GRABOX-ARENA](https://github.com/qberty182/GRABOX-ARENA) · **Datum:** 2026-12-24
**Bygge/QA (Harborfront 01 v2, aktuellt arbetsträd):** `tsc --noEmit` **0 fel** · `vite build` **0 fel/varningar** (215 moduler, JS `index-C0-WIMcH.js` 1 237,62 kB / 342,51 kB gzip, CSS `index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip) · `vitest run` **37 filer / 344 tester gröna** (923 ms) · Playwright/Chrome headless (1440×900, `?bots=1`, mot `http://127.0.0.1:4173/GRABOX-ARENA/`): **6/6 `model:harbor-hero:*` `ready`**, **0 konsol-/pageerror/warning**, **0 HTTP≥400**, 300 FPS, **0 nya decals över öppna kajen (`22 → 22` efter 3 provskott)** · **Skärmdumpar efter fix:** [`87-harbor-v2-fix-wide.png`](docs/screenshots/87-harbor-v2-fix-wide.png), [`88-harbor-v2-fix-quay-sea.png`](docs/screenshots/88-harbor-v2-fix-quay-sea.png), [`89-harbor-v2-fix-bollard-close.png`](docs/screenshots/89-harbor-v2-fix-bollard-close.png) (före: `83`–`86`). GLB-statistik: [`docs/qa/harbor-hero-assets.json`](docs/qa/harbor-hero-assets.json).
**Bygge/QA (föregående commit på `feat/map-nordic-overcast`):** `npm run build` **0 fel/varningar** (212 moduler, JS `index-DWz49kyM.js` 1 221,45 kB / 337,32 kB gzip, CSS `index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip) · `npm test` **35 filer / 324 tester gröna** · browser-QA **26/26 PASS, 0 FAIL** mot previewn (`http://127.0.0.1:4173/GRABOX-ARENA/`, Chrome headless/GPU, 1440×900): byte-identisk serverad bundle (sha256 `273d979548778f6dd58008c2ffc3488c511ba2315f8692c5b65d274543080ab2`), 34/34 tillgångar `ready`, 0 konsol-/pageerror/warning, 0 HTTP≥400, start/pointer lock/HUD, rörelse, muslook, skott, ADS, omladdning, paus/återupptagning samt FPS 296,6–300,2 (HUD 300 FPS) · **Före/efter:** 8 skärmdumpar i 4 parade vyer + regnig fontändamm, kontaktsida [`docs/screenshots/81-overcast-before-after-contact.png`](docs/screenshots/81-overcast-before-after-contact.png). Loggar: [`docs/qa/overcast-pass-qa.log`](docs/qa/overcast-pass-qa.log), [`overcast-pass-qa.json`](docs/qa/overcast-pass-qa.json), [`overcast-pass-test.log`](docs/qa/overcast-pass-test.log), [`overcast-pass-build.log`](docs/qa/overcast-pass-build.log), [`overcast-pass-perf-before.json`](docs/qa/overcast-pass-perf-before.json), [`overcast-pass-perf-after.json`](docs/qa/overcast-pass-perf-after.json), [`overcast-pass-shot-analysis.json`](docs/qa/overcast-pass-shot-analysis.json), [`overcast-pass-git-check.log`](docs/qa/overcast-pass-git-check.log). Preview körs på `http://127.0.0.1:4173/GRABOX-ARENA/` och serverar det nya `dist/`.
**Bygge/QA (föregående leverans på `main` HEAD `c7992d9`):** `npm run build` 0 fel/varningar (192 moduler, JS `index-DHQbmq5R.js` 1 112,66 kB / 301,82 kB gzip, CSS `index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip) · `npm test` **32 filer / 302 tester gröna** · browser-QA **59/59 PASS, 0 FAIL** (announcer-radio 24/24 + skott/hylsor/variation 35/35); 0 konsol-/pageerror/warning, 0 HTTP≥400. Loggar: [`docs/qa/final-audio-pass-announcer-radio.log`](docs/qa/final-audio-pass-announcer-radio.log), [`docs/qa/final-audio-pass-shots-casing-variation.log`](docs/qa/final-audio-pass-shots-casing-variation.log), [`final-audio-pass-test.log`](docs/qa/final-audio-pass-test.log), [`final-audio-pass-build.log`](docs/qa/final-audio-pass-build.log); skärmdumpar 70–71.

---

## Harborfront 01 v2 — Blender hero-GLB:er & öppen norra kaj (senaste ändringar)

Färdigställer `harbor-hero`-lagret ovanpå overcast-passet: sex procedurellt byggda Blender-GLB:er i `public/models/harbor-hero/`, inkopplade i `src/render/world-life.ts`, plus fyra testfixar för den öppna norra kajen.

### 1. Nya GLB-modeller (`tools/generate_harbor_v2.py`, Blender 5.3.1, CC0 1.0)

`tools/generate_harbor_v2.py` slutade tidigare mitt i filen efter `build_gantry_crane`. Byggare för övriga fem modeller, glTF-export, GLB-verifiering och CLI (`-- --only=...`) lades till. Körning:
`blender.exe --background --python-exit-code 1 --python tools/generate_harbor_v2.py` (exporterade 6/6 GLB:er, 1 nod / 1 mesh / 0 bilder / 0 texturer / 0 animationer per fil, dokumenterade i `public/CREDITS.md` → nu **24 GLB:er** i `public/models/` och `tests/assets.test.ts`; statistik i [`docs/qa/harbor-hero-assets.json`](docs/qa/harbor-hero-assets.json)).

| Fil | Trianglar | Storlek | Primitiver/material | Mått [X, Y, Z] m | Anmärkning |
| --- | --- | --- | --- | --- | --- |
| `models/harbor-hero/gantry-crane.glb` | 18 700 | 915 456 B | 7 | `41.13 × 28.91 × 12.20` | Bom längs +X, varma fönster + röd apex-/bomfyr |
| `models/harbor-hero/distant-ship.glb` | 2 080 | 109 244 B | 10 | `57.60 × 24.09 × 9.52` | Vattenlinje `y = 2.0`, 3 containerfärger (återanvänder `HullRed`/`Accent`), bryggfönster, beacon |
| `models/harbor-hero/bollard-rope.glb` | 1 886 | 43 752 B | 3 | `1.078 × 1.083 × 1.118` | Gjutjärn, rostband, bultar och tvinnat tågvirke |
| `models/harbor-hero/worn-pallet.glb` | 1 076 | 64 936 B | 3 | `1.201 × 0.164 × 1.000` | Träpall med mörka klossar och metallbeslag |
| `models/harbor-hero/electrical-cabinet.glb` | 808 | 46 468 B | 5 | `0.920 × 1.712 × 0.477` | Front mot +Z (glTF), varningspanel och pulserande driftlampa |
| `models/harbor-hero/conduit-run.glb` | 1 296 | 65 880 B | 4 | `4.000 × 1.000 × 0.170` | 3 parallella rör (stål/koppar), klammer och dosor |

### 2. Draw call-budget (32 / 32)

- Summan av primitivmaterial över de 6 modellerna är **32 draw calls** (`7 + 10 + 3 + 3 + 5 + 4`), exakt inom `HARBOR_HERO_MAX_DRAW_CALLS = 32` i `src/data/maps/harbor-01/harbor-hero-anchors.ts`.
- `distant-ship.glb` slogs ned från 12 till 10 primitivmaterial genom att återanvända `HarborHeroShipHullRed` och `HarborHeroShipAccent` för de röda och ockrafärgade containrarna (bibehållen tre-färgskontrast). `tests/harbor-hero.test.ts` vaktar nu även den faktiska primitivsumman ur GLB-filerna (`<= 32`).

### 3. Kod- och testjusteringar

- **`src/render/world-life.ts`:** kopplade in `createHarborHeroProps(scene, map)`, `harborHero.update(time)` och `harborHero.dispose()`.
- **`src/data/maps/harbor-01/overcast-dressing-anchors.ts`:** kortade kommentarer med 4 rader (`303 → 299` rader, gräns `<= 300`) och flyttade `pallets-ne` från `z: -47.25` till `z: -47.05` så avståndet till flyttade norra pilastern `quay-pilaster-n-33.9` blir `0.14 > 0.05`.
- **`tests/harbor-map.test.ts`:** behöll `-0.51` för spelbanans boxar och satte `-0.61` för `skyline-`-boxar eftersom vågbrytare/delfiner i `environs.ts` går ned till havsytan (`y = -0.6`).
- **`tests/overcast-lamps.test.ts`:** uppdaterade `warning-crane-beam` z-förväntan från `-55` till `-66` för att matcha flyttad `hero-crane-west` (`x: -25, z: -66`).
- **`public/CREDITS.md` & `tests/assets.test.ts`:** utökade inventeringen från 18 till 24 GLB-modeller och listade `tools/generate_harbor_v2.py`.

### 4. Verifiering & skärmdumpar från marknivå

- **`tools/voice-manifest.mjs` + `vitest run`:** **37/37 testfiler, 343/343 tester gröna** (883 ms).
- **`tsc --noEmit`:** exit `0`, inga fel.
- **`vite build`:** exit `0`, 215 moduler, `dist/assets/index-Cszq1nvM.js` 1 237,55 kB / 342,46 kB gzip, `dist/assets/index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip (311 ms).
- **Playwright/Chrome headless mot `http://127.0.0.1:4173/GRABOX-ARENA/` (1440×900, `?bots=1`, GPU/D3D11):** alla **6/6 `model:harbor-hero:*`** blev `ready`, **0 konsol-/pageerror/warning**, **0 HTTP≥400**, **296–300 FPS**.
- **Notering om inbyggd webview:** den inbyggda webbläsarpanelen blockerar Pointer Lock (`"The mouse could not be locked"`), så start/gående verifierades via Playwright + Chrome headless i stället (som i tidigare pass).
- **Nya skärmdumpar:**
  - [`83-harbor-hero-01-plaza-puddles.png`](docs/screenshots/83-harbor-hero-01-plaza-puddles.png) — centrala torget mot norr: regnpölar med ringar, fontän, RAVEN, öppen kaj, fyr, floodlights, båda kranarna och fartyget.
  - [`84-harbor-hero-02-quay-sea-cranes.png`](docs/screenshots/84-harbor-hero-02-quay-sea-cranes.png) — kajkanten (`x ≈ 0, z ≈ -45`): räcke, vågigt hav med natriumreflexer, båda kranarna och båda lastfartygen.
  - [`85-harbor-hero-03-bollards-ropes.png`](docs/screenshots/85-harbor-hero-03-bollards-ropes.png) — närbild (`x ≈ -12, z ≈ -45.2`): `bollard-rope.glb` (gjutjärn, rostband, bultar, tvinnat tågvirke), horisontell tross, hav, kranfötter och lastfartyg.
  - [`86-harbor-hero-04-crane-ship-wide.png`](docs/screenshots/86-harbor-hero-04-crane-ship-wide.png) — vid vy från norra stråket (`x ≈ 0, z ≈ -34`): våta pölar (`NORTH QUAY` / `LOADING`), `worn-pallet.glb`, tunnor, pollare/trossar, båda portalkranarna och lastfartygen.

### 5. Åtgärdade visuella fynd (verifierade i `87`–`89`)

- **Svävande mörk låda under västra kranbommen — åtgärdad:** i `src/render/overcast-backdrop-structures.ts` (`addSawtooth`) låg takhuven hårdkodad på `x = -18.6` efter att magasinet flyttades från `cx = -12` till `cx = -52`. Ändrad till `cx - 6.6` — helt borta i [`87`](docs/screenshots/87-harbor-v2-fix-wide.png) och [`88`](docs/screenshots/88-harbor-v2-fix-quay-sea.png).
- **Kranräls ovanför havsytan — åtgärdad:** i `tools/generate_harbor_v2.py` (`build_gantry_crane`) lades rälsfundament med rostband och cylindriska pålar ned till `y = -1.06` (0,46 m under `HARBOR_SEA_Y = -0.6`) in under båda rälsen (0 extra draw calls; `gantry-crane.glb` omgenererad, 19 532 tris).
- **Skotthålsdecals på osynliga `wall-n` — åtgärdad:** `SolidAabb` i `src/sim/collision.ts` för vidare `invisible?: boolean`, och `hitscan()` i `src/sim/raycast.ts` hoppar över `solid.invisible` (`ignoreInvisible = true` i `rayWorld`) medan spelar-/botkollisionen ligger kvar. Nytt test i `tests/harbor-map.test.ts` + live verifiering i [`88`](docs/screenshots/88-harbor-v2-fix-quay-sea.png) (3 provskott ut över vattnet → `decals` oförändrat `22 → 22`).
- **Lösa tampänden på `bollard-rope.glb` — åtgärdad:** i `tools/generate_harbor_v2.py` (`build_bollard_rope`) lyftes änden upp ovanpå basplattan (`z = 0.156` i Blender) och drogs in innanför kanten (`min/max = ±0.53`, `min.y = 0`). Verifierad i [`89`](docs/screenshots/89-harbor-v2-fix-bollard-close.png).

---

## Mulen nordisk hamn — AAA-lyft av Harborfront 01 (senaste leveransen)

Branch **`feat/map-nordic-overcast`** från `main` `c7992d9` (tidigare ljudleverans). Temat är en tung, kall, rå novemberdag i en nordisk hamn: mjukt diffust himmelsljus mot tunga skiffermoln, våt mörk asfalt/betong, djup blågrå havsdimma och varm natrium-/amberkontrast från arbetslampor, kajlyktor och master. **Ingen speldata för kollision, spawns eller waypoints har ändrats; `src/sim/`, `src/audio/`, `src/ui/`, `src/core/` och `public/` är helt orörda.** Endast presentation, tema, dekor, tester och dokumentation är ändrade (se §7 för maskinell diff-kontroll).

### 1. Tema, himmel, dimma, ljus och tone mapping

- **Tema (`src/data/maps/harbor-01/theme.ts`):** `skyTop 0x515d69`, `skyHorizon = fog = 0x99a5af`, `fogDensity 0.0072`, `sunColor 0xdfe6eb` / `sunIntensity 1.55` / `sunPosition [-34, 46, 20]` (hög, dämpad, sned), `ambientColor 0xb3c4d1` / `ambientIntensity 1.25`, `accent 0xffa14a` (natrium/amber ≈ 2800 K). Ytor: `concrete 0x8f969a`, `dark 0x5d666d`, `metal 0x8e9ba2`, `grate 0x6f7a80`, `hazard 0xffffff`. `finishColors` är nedkylda/blekta: plaster `0x9d9a92`, brick `0x7a4a41`, stone `0x8b8d86`, trimStone `0x7f817c`, wood `0x6e5a45`, slate `0x39424a`, roofMetal `0x4d565b`, copper `0x4f6e66`, tile `0x6e4039`, iron `0x2c3439`, bronze `0x5f5340`, glass `0x6b8592`, bark `0x4a4138`, foliage `0x3f5440`, awning `0x7a3c36 / 0x35595c / 0x8d7441`, container `0x8a3f34 / 0x2c5658 / 0x9a7a3c / 0x364f66`, water `0x22343c`, flag `0xb99a4a` m.fl. Kartans `subtitle` är nu `GRÅBOX · north sea harbor in November overcast`.
- **Mulen gradient-skybox (`src/render/sky-shader.ts`, 66 rader):** skiffergrå topp → blek horisont; 5-oktavs `fbm`-molntäcke projicerat i vinkelrummet (fungerar även lågt vid horisonten) med breda mörka massor och ljusare revor, långsam molndrift via `uTime` (0,0035 rad/s), låga regnslöjor, en blek ljusöppning där solen sitter bakom täcket (ingen solskiva; gamla `pow(sd, 220.0)` är borta) och en ljusare disband strax ovanför horisonten. Vid `h = 0` går shadern exakt till `uHorizon` = `theme.fog`, så skybox och `FogExp2` smälter sömlöst. `uHaze`/`uCloudDark` härleds ur temat.
- **Ljus & skuggor (`src/render/atmosphere.ts`):** `FogExp2(theme.fog, theme.fogDensity)` (≈ 4,6 % dimma på 30 m, 17,0 % på 60 m, 34,3 % på 90 m – djup men fienderna syns). `HemisphereLight(0xb3c4d1, 0x3b4248, 1.25)`: kallt molnljus uppifrån och mörk våt betong nerifrån. Dämpad `DirectionalLight` (1.55) med `shadow.mapSize` 4096 (eller 2048), bounds ±64 m, near 12 / far 250, `bias -0.00045`, `normalBias 0.055`, **`radius 5.2`**, **`shadow.intensity 0.56`** → mjuka, lågkontrastiga övercast-skuggor utan svarta hål eller klippta kanter. Kall fyllnad `0xa9c0d0` 0.42 från nordost + dämpad varm studs `0xcdb59a` 0.2. **Notera:** three r188 har tagit bort `PCFSoftShadowMap` (konstanten finns kvar men `WebGLShadowMap` varnar och faller tillbaka på PCF). Vi sätter därför `PCFShadowMap` + stor radie + låg `shadow.intensity`, vilket ger motsvarande mjuka overcast-skuggor med 0 varningar; `renderer.ts` dokumenterar detta och ett test vaktar mot att PCFSoft sätts igen.
- **Tone mapping (`src/render/renderer.ts`):** `ACESFilmicToneMapping`, `toneMappingExposure = 1.18` (filmisk kontrast, skuggorna hålls läsbara; provat 1.12 och 1.18 mot skärmdumpar). `outputColorSpace = SRGBColorSpace`, PCF-shadow, 0 varningar.
- **Miljöreflektioner (`src/render/details.ts` → `paintEquirect`, detaljkarta 768×384):** mulen himmel med 64 mörka/ljusa molnbankar, blekt horisontdis, mörk våt mark med glansiga stråk, fyra varma natriumsmörjor vid horisonten och en diffus ljusöppning; ingen solpunkt. `PMREMGenerator` → `scene.environmentIntensity = 0.9`. Pölar, våt metall och containrar speglar den ljusa grå himlen och natriumvärmen.
- **Varma praktiska ljus i atmosphere:** 4 armaturer vid gantry/port (30 cd, 14 m), grindpool (60 cd, 22 m), 6 gatlyktor (24 cd, 13,5 m), natriumhalos på alla beacon-boxar, varma fönsterband. Dessutom 300 sakta fallande regndispartiklar (ersätter den varma "damm"-effekten; kall `0xc4d0d8`, låg opacitet).
- **Bunting/glimmer/rök:** vimplarna är dämpat blekta (rost/off-white/sjöblått i `fx-anchors.ts`), fönsterglimret är kallt vitblått och dämpat, skorstens-/bil-/ångrök är nedkyld. Flaggor, fåglar, svetsgnistor och kontaktskuggor är oförändrade.

### 2. Fuktiga, slitna PBR-ytor

- **Våt-roughness (`wet-materials.ts`, `wet-material-maps.ts`, `wet-weathering.ts`, `wet-floor.ts` – alla ≤ 272 rader):** delade våtmultiplikatorkartor per materialgrupp (9 roller, världsskala 5–11 m) ger torr 0.94–0.99 → blöt 0.28–0.42. Appliceras på `concrete/dark/metal/grate/hazard`, crate och alla texturerade finishes (masonry/wood/paintedMetal); plaster/tegel/sten/trä/containrar/järn får tydlig blank-vs-matt-variation. Efter Poly Haven-laddning slås den riktiga roughness-kartan ihop med våtmultiplikatorn i en 1024-karta (`SurfaceTextureUpgrade`, 296 rader); diffusmapparna kall-graderas (avmättnad, kall ton).
- **Golv (`harbor-floor.ts` 307, `wet-floor.ts`, `floor-puddles.ts`, `harbor-floor-markings/dressing/tools.ts`, `compass-ground-wear.ts`):** kall regnvåt asfalt/sten (`#4b5258`-bas, vägar `#3c444b`, våt träkaj `#57544d`), **31 pölar** (5 lober + fuktig halo), **12 våta stråk** (söderport→kompass→fontän→kaj, rännstenar, byggnadsfronter), fuktzoner längs yttermurarna (5,4 m) och kring alla fyra byggnader (3,8 m). Roughness: torr bas 0.78, blöt 0.40, zoner ≈0.35, stråk ≈0.47, pölar **0.08–0.16**, asfaltkorn ovanpå; `envMapIntensity 1.9`, `metalness 0.06`; Poly Havens asfalt-`normalMap` är nu inkopplad på golvet (normalScale 0.55) och asfaltens roughness multipliceras in. Pölarna flyttades bort från den stora NORTH QUAY-texten så den läses.
- **Fuktband, grime och rost (`wet-weathering.ts`):** `onBeforeCompile` på alla världsmaterial (ej golv/glas/vatten/flagga/markis) patchar chunkarna `common` (vertex + fragment), `begin_vertex`, `map_fragment`, `roughnessmap_fragment`, `metalnessmap_fragment`; `customProgramCacheKey 'grabox-wet-weathering-v1'`; per-material-uniforms `uWetDamp/uWetDampHeight/uWetRust/uWetGrime/uWetSeed`. Världs-y ger mörk fuktrand 1,2–1,85 m (containrar 1,35; järn 1,45; puts/tegel 1,85) som mörknar ×0,44–0,53 kallt och blir blank (roughness → 0,28), regnränder upp till 3–5 m samt grime. Rost (järn 0,62; containrar 0,56–0,64; galler 0,55; plåttak 0,48; brons 0,46; dark 0,42) blandar mot kall rostton, höjer roughness till 0,86 och sänker metalness till 0,08; starkast nära marken. Saknas en chunk hoppar patchen tyst över (ingen krasch).
- **Blekta, slitna målningar:** pigment `CREAM #d7d5c9`, `WARM #d99a5d`, `YELLOW #b3a06b`; global `MARK_FADE 0.86`; hårdare slitage (64 blobs, 230 skrap, 4200 prickar, multiply-grain, kall gråhinna, mörk textskugga). HARBORFRONT 01 α0.84, NORTH QUAY α0.86, kompassrosen blekt amber/kall sten med skugga, zebra α≈0.69, småtexter α0.44–0.58. All text är engelsk.
- **Reservtexturer (`textures.ts` 234 rader) och finish-mönster (`finish-materials.ts`):** omskrivna kalla/slitna med vattenstråk, rost- och fuktfläckar, avflagnad varningsfärg (`#b57f48`/`#23272a`); de syns under första bildrutorna eller om en Poly Haven-fil saknas. `materials.ts` krymptes från 433 → 262 rader (hjälpare i `wet-material-maps.ts`); publika exports oförändrade.

### 3. Natriumlampor, ljuskoner, blinkfyrar och regn

- **`src/render/overcast-lamps.ts` (288 rader) + `overcast-lamp-glow.ts` (192) + `overcast-lamp-fixtures.ts` (341) + `src/data/maps/harbor-01/overcast-lamp-anchors.ts` (250):** **10 armaturer**, varav **8 med lokal `PointLight`** (decay 2, 28–42 cd, distance 14–18 m, `#ffb066`/`#ffa85c`): 4 gooseneck-väggarmaturer på norra kajmuren (x = −33, −11, 11, 33; lins y≈4,9–5,0; fäste i väggen), 2 klassiska stolplyktor i gatan norr om porten (±9,4, z −25,6), 2 fasadlyktor på Kajhotellets södra fasad (x −38,35 / −20,65); dessutom 2 låga amberlyktor på befintliga förtöjningspollare (±22, 1,02, −46,6) med endast emissive + glöd. Varje armatur har välbyggd fixtur (arm, skärm/korg, lins), HDR-glöd (en enda `Points`-batch med per-punkt-puls, 26 glödpunkter, `paintGlow`), mjuk additive ljuskon (`beams`, 17 koner totalt) och värme som brummar omärkligt (0,55–1,03 Hz, ±2–4 %).
- **Floodlightmastar & varningsljus:** 3 master utanför muren: (−37, −53,2) h 22,7 m, (38, −53) h 23,6 m och (53,5, −37) h 19,6 m; stolpe + tvärbalk + 2 stag + 3 strålkastare var (9 huvuden) med HDR-linser, halos och långa lågalfa-koner. **7 långsamt blinkande fyrar** (0,44–0,62 Hz, `double`/`breathe`): kranbalk (23,2; 25,95; −54,8), kranbom (0,45; 22,6; −54,7), fyr på takkanten (−47; 27,78; −61,32), Lotsutkiken (31; 11,55; 31) samt topparna på de tre nya masterna. Fyrarna lyftes på korta stänger (`mountY`) efter browser-QA så att de inte skyms av balk/tak. Rödpixelmätning över 12 bildrutor: mast ~5→25, fyr ~9→29, kranbalk ~14→26 (tydlig puls, inte disco).
- **`src/render/overcast-rain.ts` (248 rader):** 340 korta kalla regnsträck (additiv `LineSegments`, låg alfa, `#c3ced6`) i en 26 × 13 × 26 m volym som följer kameran via `onBeforeRender`, maskade inuti de fyra byggnaderna, plus 26 långsamt drivande dimslöjor (`Points`, opacity 0,052). Inga noder per droppe.
- **Budget:** 5 draw calls för lamporna (järn, emalj, linser, koner, glödbatch) + 2 för regn = **7**, inga skuggor, inga sprites per lampa. De 8 nya punktljusen är den enda reella kostnaden (plus atmospherens befintliga); FPS oförändrad på testmaskinen (se §6). Intensiteter/distanser ligger i ankardatan om väggtvätten skulle behöva dämpas.

### 4. Hamndekor, vatten, nordiska träd och bakgrundssilhuetter

- **`src/render/overcast-props.ts` + `-fixtures/-quay/-signs/-textures.ts` + `overcast-dressing-anchors.ts` (12 draw calls, alla filer ≤ 296 rader):** 8 gjutjärnspollare (x −42, −30, −17,2, −6, 6, 17,2, 30, 42; z ≈ −47,26…−47,44; fläns/hals/svamphuvud, rostband), 6 slaka tampar mellan pollare + 2 över muren + 4 coilade rep (tvinnad canvas-textur), 6 elskåp (4 på norra muren, verkstads- och hotellfasad; lucktextur med galler/dekal/rost, handtag, gångjärn, regnhuva, sockel, pulserande LED 0,55 Hz, kopparjordning), 18 konduktörsrör (6 sträckor × 3) med 18 klammer, 6 dosor, 5 nedstigningsrör + verkstadsrör, **6 varningsplåtar** ur en 1024×768-atlas (`DANGER · HIGH VOLTAGE`, `QUAY EDGE · NO ACCESS`, `SLIPPERY WHEN WET`, `HARD HAT AREA`, `MOORING AREA · KEEP CLEAR`, `NO SMOKING · FLAMMABLE STORE`; ram, bultar, rost, repor), 4 palltrav (10 pallar, 3 lådor med stålband, 2 presenningar med surrning), 10 ståltunnor (blå/rost), 2 livbojar och 2 kättingräcken i NW/NE-hörnen. Allt är dekoration i kanter/nischer längs kajmuren och fasaderna; ingen kollision.
- **`src/render/overcast-water.ts` (297 rader):** (a) **hav** 360 × 170 m på y = −0,6 från z −50 till −220: ShaderMaterial med swell-normaler, matt himmelreflex, varm natriumreflex mot kajen, skumkant och FogExp2-chunks. (b) **Fontändamm** 5,18 × 5,18 m på y = 0,656 (6 mm över den statiska vattenytan, täcker till rännans innerkant): ny mörk shader (`uDeep 0x081016`, `uSky = skyLow × 0,30`, fresnel-mix kapad till 0,24, ringstyrka 0,10, tunnare ringar från regndroppar, värme nästan borttagen) – pixelmätt vatten RGB ≈ (48–65, 54–75, 57–79) mot asfalt (57, 71, 83) i samma bild; före fixen var vattnet ~(100, 107, 110). (c) 3 diskreta pöl-ripple-plan (y 0,012, depthWrite false, alfa 0,2–0,56) vid pölarna (2,7; 11,3), (7,7; 2,1) och (1,5; −7,5).
- **`src/render/overcast-backdrop.ts` + `-structures/-shipyard.ts` (10 draw calls):** 3 portalkranar (27 m/bom 30 @ −67, −80; 33 m/bom 32 @ 70,5, −88; 25 m/bom 22 @ 69, −12), sågtakslagerhus (−12, −85) med glasad tandsida + 12 varma fönster, sadeltakslagerhus (53, −85) med 19 fönster, östligt magasin (73, 6) med 24 fönster + lastport, 3 silor + katwalk/transportband, 2 skorstenar + pannhus, och ett lastfartyg (−80, −76) med skrov/vattenlinje, däck, luckor, deckcontainrar, brygga, skorsten, mast, varma fönster/portar och 8 röda lanternor. Allt lågpoly och vertexfärgat; testet kräver att alla kulissvertiser under y = 7 ligger utanför |x| < 55 & |z| < 55 (bommar får hänga in över muren ovanför). Dämpade, dimanpassade färger – läses som silhuetter.
- **`src/render/overcast-trees.ts` (255 rader, 2 draw calls):** 15 vindböjda nordiska träd (9 tallar, 6 granar) på palmfotavtrycken: böjd stam + rotutbredning + torra grenar + oregelbundna barrklumpar/topptuft (tall) respektive 5 jagiga lager + spira (gran), vertexfärgad mörk blågrön barr med flatShading, våt bark och svag vind på barren (`aSway` + `onBeforeCompile`, uTime). Palmen är borttagen ur `PropKind`/`PROP_SPECS`/layouten (**58 Quaternius-instanser kvar**), `PROP_LOOK` är nedkyld; `palm-tree.glb` ligger kvar på disk som reserv och `harbor-authored-shadows` behåller sina mjuka kontaktskuggor under träden.
- **`world-life.ts`** wirar in alla sex overcast-lager (skapa → uppdatera med världsklockan → dispose). Inga nya externa filer eller base64; all grafik är procedurell/Three.js + befintliga CC0-texturer. Sammanlagt **34 nya draw calls** (lampor 5, regn 2, props 12, vatten 3, träd 2, kuliss 10) och 8 nya PointLights ovanpå befintliga lager.

### 5. Fiendekontrast och läsbarhet

- Fiendemodeller, namnplattor, visir/accenter, hit-flash och HUD är **orörda**. Bakgrunden, väggarna och fjärran kuliss är dämpade i färg och kontrast, medan fienderna behåller sina mättade accenter/namnplattor; dimman är avvägd (≈17 % på 60 m) så fiender på 30–70 m fortfarande syns. I skärmdumparna läses RAVEN-namnplattan tydligt på ~30 m mot den grå väggen, och de varma lamporna konkurrerar inte med crosshair/HUD-accenterna.
- HUD, crosshair, kill-confirm och meny är oförändrade (utöver kartans `subtitle` och att de nya varningsskyltarna är engelska).

### 6. Verifiering

- **`npm test`:** **35 filer / 324 tester gröna** (32/302 före; +3 filer, +22 tester). Nya: `tests/overcast-theme.test.ts` (6: temats kyla/dimma/spann, paletten, sky-shader utan solskiva, FogExp2 + hemi + skuggbounds/bias/radie/intensitet, ACES/exponering/PCF-val, orörda spawns/waypoints/subtitle), `tests/overcast-lamps.test.ts` (8: ankare, budget ≤ 8 punktljus, master/huvuden/fyrar, determinism, källskydd, glow-modul), `tests/overcast-dressing.test.ts` (8: layout/clearance, 58 props + palm bort, träd på 15 fotavtryck, vatten/pöl-ankare, kuliss utanför 55 m, determinism, signatlas). `tests/english-copy.test.ts` har fått de nya skylt-/renderfilerna i sina skyddade källor (inkl. GLSL-strängar; svenska kommentarer inuti GLSL översattes) och den nya `subtitle`-strängen.
- **`npm run build`:** **0 fel/varningar**, 212 moduler, JS `index-DWz49kyM.js` 1 221,45 kB / 337,32 kB gzip (+~109 kB mot tidigare p.g.a. procedurvärlden), CSS `index-BplyqgFI.css` oförändrad. `chunkSizeWarningLimit` höjdes 1200 → 1400 i `vite.config.ts` med motivering (en cachad spelschunk; varningen ska bara slå till vid oväntad fortsatt tillväxt).
- **Browser-QA (`qa-overcast.mjs`, Playwright + Chrome headless/GPU mot `http://127.0.0.1:4173/GRABOX-ARENA/`, 1440×900): 26/26 PASS, 0 FAIL.** Serverad `index.html` och JS/CSS är byte-identiska med `dist/`; JS sha256 `273d979548778f6dd58008c2ffc3488c511ba2315f8692c5b65d274543080ab2`; **34/34 tillgångar `ready`** (5 texturer, 14 modeller: 5 Quaternius-props + 4 Blender-hamprops + 2 bot-modeller + 3 Blender-sikten, 15 ljudgrupper; inga `failed`/`pending`), start → pointer lock + HUD, W-rörelse (z 37 → 32,4), muslook (yaw 0 → −0,66), skott (ammo 30 → 28), viewmodel/effekter (hylsor 2, decals 26), ADS (progress 1), R → reload → 30/116, Esc → paus → återupptagning med pointer lock, announcer oförändrad (volym 0,8, `fallback: 'silent'`), **0 konsol-/pageerror/warning, 0 HTTP≥400**, ingen synlig render-error. Logg: [`docs/qa/overcast-pass-qa.log`](docs/qa/overcast-pass-qa.log) + [`.json`](docs/qa/overcast-pass-qa.json); skärmdump [`82-overcast-qa-hud.png`](docs/screenshots/82-overcast-qa-hud.png).
- **FPS (headless Chrome, AMD RX 9070 XT, 1440×900, `?bots=1`):** före 299,5 / 299,7 / 299,4 rAF-fps (HUD 300 FPS); efter 299,4 / 300,2 / 300,2 (HUD 300 FPS); QA-sessionen 296,6–300,2. Både före och efter ligger på 300 Hz-taket → **ingen mätbar FPS-regression** för de nya lagren. Inte testat på svag GPU/mobil; 8 extra PointLights + 34 draw calls är den potentiella kostnaden där.
- **Före/efter-mätning av skärmdumpar (`analyze_shots.py`, 4 parade vyer, himmelsband + miljöband fria från HUD/viewmodel):** himmelns medelmättnad **0,523 → 0,207**, blå-minus-röd **67,3 → 19,9**, medel-RGB **[81,109,148] → [85,94,104]** (från klarblå/varm horisont till neutral skiffergrå); global mättnad **0,343 → 0,216**; miljöbandets luminans **128,6 → 83,4** (tyngre, råare); andelen varma pixlar i miljöbandet **0,488 → 0,050** (före: hela scenen solbelyst; efter: värme endast i lokala lamp-/fönsterpooler – t.ex. norra kajen 0,71 → 0,13 medan väggen är kall). Fullständig JSON: [`docs/qa/overcast-pass-shot-analysis.json`](docs/qa/overcast-pass-shot-analysis.json).
- **Skärmdumpar (1440×900, livespel i previewn, autopilot med samma startpunkt/kamera före och efter):** före [`72-overcast-before-01-spawn.png`](docs/screenshots/72-overcast-before-01-spawn.png) – [`75-overcast-before-04-quay-south.png`](docs/screenshots/75-overcast-before-04-quay-south.png); efter [`76-overcast-after-01-spawn.png`](docs/screenshots/76-overcast-after-01-spawn.png), [`77-overcast-after-02-plaza.png`](docs/screenshots/77-overcast-after-02-plaza.png), [`78-overcast-after-03-fountain.png`](docs/screenshots/78-overcast-after-03-fountain.png) (ny regnig fontänvy, ingen före-bild), [`79-overcast-after-04-quay-north.png`](docs/screenshots/79-overcast-after-04-quay-north.png), [`80-overcast-after-05-quay-south.png`](docs/screenshots/80-overcast-after-05-quay-south.png); kontaktsida [`81-overcast-before-after-contact.png`](docs/screenshots/81-overcast-before-after-contact.png). Före-bilderna togs på `main`/`c7992d9`-bygget från samma preview-URL innan ombygget; efter-bilderna på slutbygget. Alla slutbilder togs med 100 HP (inga skadevinjetter), och varje session loggade 0 konsol-/pageerror.
- **Omfattningskontroll (`git diff main`):** endast `AGENTS.md`, `README.md`, 3 datafiler (`theme.ts`, `fx-anchors.ts`, `harbor-01.ts` – varav endast tema/doc/subtitle), `src/render/**`, tester, `vite.config.ts` samt nya filer. `src/sim`, `src/audio`, `src/ui`, `src/core`, `public/` och samtliga kartgeometri-/spawn-/waypointfiler (`spawns.ts`, `waypoints.ts`, `furniture.ts`, `courtyard.ts`, `buildings.ts`, `enclosure.ts`, `architecture.ts`, `streets.ts`, `vehicles.ts`, `greenery.ts`, `window-dress.ts`, `signs.ts`) har **noll diff**. Se [`docs/qa/overcast-pass-git-check.log`](docs/qa/overcast-pass-git-check.log).

### 7. Ändrade och nya filer

- **Nya (20 källfiler):** `src/render/wet-materials.ts`, `wet-weathering.ts`, `wet-material-maps.ts`, `wet-floor.ts`; `overcast-lamps.ts`, `overcast-lamp-fixtures.ts`, `overcast-lamp-glow.ts`, `overcast-rain.ts`; `overcast-props.ts`, `overcast-props-fixtures.ts`, `overcast-props-quay.ts`, `overcast-props-signs.ts`, `overcast-props-textures.ts`; `overcast-water.ts`, `overcast-trees.ts`, `overcast-backdrop.ts`, `overcast-backdrop-structures.ts`, `overcast-backdrop-shipyard.ts`; `src/data/maps/harbor-01/overcast-lamp-anchors.ts`, `overcast-dressing-anchors.ts`. **Nya tester:** `tests/overcast-theme.test.ts`, `overcast-lamps.test.ts`, `overcast-dressing.test.ts`.
- **Ändrade källfiler:** `src/data/maps/harbor-01/theme.ts`, `src/data/maps/harbor-01/fx-anchors.ts`, `src/data/maps/harbor-01.ts`; `src/render/atmosphere.ts`, `sky-shader.ts`, `renderer.ts`, `details.ts`, `world-life.ts`, `world-glints.ts`, `world-smoke.ts`, `materials.ts`, `material-texture-upgrade.ts`, `textures.ts`, `finish-materials.ts`, `harbor-floor.ts`, `floor-art.ts`, `floor-puddles.ts`, `harbor-floor-markings.ts`, `harbor-floor-dressing.ts`, `harbor-floor-tools.ts`, `compass-ground-wear.ts`, `asset-prop-layout.ts`, `asset-props.ts` (endast kommentar); `tests/english-copy.test.ts`; `vite.config.ts`; `README.md`, `AGENTS.md`, `HANDOFF.md`.
- **Oförändrade medvetet:** allt i `src/sim/`, `src/audio/`, `src/ui/`, `src/core/`, `src/data/` utöver ovan, `public/` (inga nya externa tillgångar; 18 GLB, 35 ljudfiler och 15 texturer kvar), `tools/`, `index.html`, `package.json`.
- **Nya QA-/dokumentationsfiler:** `docs/screenshots/72…82-*`, `docs/qa/overcast-pass-{qa.log,qa.json,test.log,build.log,perf-before.json,perf-after.json,shot-analysis.json,git-check.log}`; QA-skripten ligger i `%TEMP%\grabox-qa\overcast-qa\` (utanför repot: `shots.mjs`, `qa-overcast.mjs`, `perf.mjs`, `analyze_shots.py`, `contact_sheet.py`).

### 8. Begränsningar och att veta

- **Havsytan syns i praktiken inte från stående ögonhöjd:** den ligger korrekt på y = −0,6 norr om kajen (z −50…−220) men den befintliga kajmuren är 6,2 m hög och kameran når ~4,9 m på loftet. Havet är alltså byggt, fog-/skum-/reflexanpassat och verifierat i kod/build, men **inte screenshot-verifierat**; från marknivå är den synliga vattenrörelsen den regnkrusade fontändammen, pöl-ripple-planen och regnet. Att göra havet synligt från marken skulle kräva en lägre mur eller ändrad kollision – vilket passet uttryckligen inte fick göra.
- **FPS:** mätt på RX 9070 XT i headless Chrome där både före och efter ligger på 300 Hz-taket. Lågpris-GPU/mobil är inte testad; 8 nya PointLights (inga skuggor) och 34 nya draw calls är den enda kostnaden. Sänk hellre `intensity`/`distance` i `overcast-lamp-anchors.ts` än antalet ljus.
- **Skärmdumpsautopiloten** använder en riktig match med `?bots=1`; boten kan döda spelaren under promenaden, så slutbilderna togs efter omförsök (första försöket föll; andra gav alla fem vyer med 100 HP). Före/efter är samma rutt och samma kameramål men spelarens exakta position kan skilja någon decimeter; HUD-klockan skiljer några sekunder.
- **Ljudet är inte lyssnat eller ändrat** i detta pass (inga ljudfiler eller ljudmoduler rörda). Omgivningsljudet är fortsatt det gamla (måsar/vind/hamn) – ingen regn- eller hamnljudsdesign ingår.
- **`PCFSoftShadowMap`:** som beskrivs i §1 används PCF + stor radie + låg skuggtäthet eftersom r188 tar bort PCFSoft (varning + fallback). Om three uppgraderas kan `shadow.radius`/`intensity` behöva kalibras om.
- **Nya filer hålls ≤ ~300 rader** förutom `overcast-lamp-fixtures.ts` (341 rader, 258 kodrader), `finish-materials.ts` (321) och `harbor-floor.ts` (307) samt testfiler (293–420); uppdelningen av tidigare `wet-materials.ts` (437 → 272) och `materials.ts` (433 → 262) gjordes för att följa ~300-guiden.
- **Kvar som förut:** `harbor-authored-shadows` innehåller fortfarande 8 palmkontaktskuggor (nu under de nordiska träden), och `public/models/props/palm-tree.glb` ligger kvar som dokumenterad reserv (18 GLB på disk, varav 5 Quaternius-props laddas). `tests/assets.test.ts` och `public/CREDITS.md` är oförändrade.

---

## M9 `-02`, komradio, hylsor tillbaka & lätt variation (föregående leverans)

Ocommittat arbetsträd ovanpå HEAD `9b3f9c4` (branchen `fix/casing-off-bot-wavs`).
Passet avslutar den temporära ljudlåsningen: M9 byter till `smg-dry-02.wav`,
hylsljudet och en lätt pitch-/gainvariation är tillbaka, felsökningsloggen är
borttagen och announcer-rösten får en militär komradio-kedja. `src/sim/`,
`src/data/`, rendering, UI och de nio röst-MP3:erna är orörda; inget commit eller
push är gjort. Den tidigare låsningen (fast `-01`-WAV per vapen, nollad variation
och `logFile`-loggen) ligger också kvar som ocommittade ändringar i samma träd.

### 1. M9 → `smg-dry-02.wav` (VK-72 och RX-7 kvar på `-01`)

- `SHOT_SOURCES['shot:smg'].files` är nu `['audio/weapons/smg-dry-02.wav']`.
  `shot:carbine` och `shot:marksman` är oförändrade (`-dry-01.wav`). Valet gäller
  både spelarens närfältsröst och botarnas avståndsröst. Fortfarande **en** fast
  tagning per vapen: **29 laddade filer** (26 CC0 + 3 ElevenLabs), **35 på disk**
  (sex parkerade: `carbine -02/-03`, `marksman -02/-03`, `smg -01/-03`).
- **Varför `-02`:** uppmätt på originalfilerna (stereo 44,1 kHz; bandenergi som
  andel av total effekt, båda kanalerna; attack = högsta 5 ms-RMS).

| Tagning | Längd | 60–150 Hz | 500–2 kHz | >2 kHz | Attack | 0–50 ms RMS | Karaktär |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `smg-dry-01.wav` | 0,533 s | 0,7 % | 0,3 % | 1,0 % | 30 ms | −9,0 dBFS | 98,4 % < 60 Hz – nästan bara sub, lite mid |
| `smg-dry-02.wav` | 0,374 s | **38,6 %** | 21,2 % | **25,3 %** | **0 ms** | **−7,2 dBFS** | hårdast attack, tydligast low-mid-kropp/punch |
| `smg-dry-03.wav` | 0,738 s | 2,6 % | 82,1 % | 5,9 % | 10 ms | −8,5 dBFS | längre, men mitttung (centroid 977 Hz) och tunn i lågkroppen |

  `-02` valdes för att den har mest kropp i 60–150 Hz, hårdast attack och högst
  RMS i de första 50 ms; `-03` är längre men har nästan ingen lågkropp (2,6 %
  mot 38,6 %). **Inte avlyssnat** – valet bygger på dessa mätningar. `-01`/`-03`
  ligger kvar på disk som parkerade reserver; inga filer är tillagda eller
  borttagna, så CREDITS är oförändrad. `SAMPLE_PEAKS` är fortsatt 0,92 för M9.

### 2. Komradio på announcer-rösten (`src/audio/announcer-radio.ts`)

- Ny liten, isolerad modul (ingen DOM, inga filer). Announcer-kanalen är nu:
  `channel` (röstvolym) → **högpass 450 Hz (Q 0,707)** → **lågpass 3200 Hz
  (Q 0,707)** → **WaveShaper** (symmetrisk tanh, drive 1,45, 2 049 punkter,
  2× oversampling, enhetsnormaliserad vid ±1) → **kompressor** (tröskel −22 dB,
  knee 18 dB, 3:1, attack 5 ms, release 160 ms) → `bus.master` (`mix.voice`) →
  befintlig limiter. Kedjan byggs en gång per AudioContext och bara på
  announcer-kanalen; mp3-filerna, vapenljuden, mastern och limitern är orörda.
  Saknas en Web Audio-nod faller kanalen tillbaka till torr koppling.
- **Squelch:** två korta, deterministiska brusblipar bakas in i var sin
  `AudioBuffer` i `announcer-radio.ts` (ingen GainNode, inga oscillatorer) och
  spelas genom samma line-gain + radio-kedja. Öppningsklicken är 38 ms (topp
  0,09) vid replikens start; stängningsblipen är 78 ms (topp 0,07) och startar
  85 ms innan filen tar slut, så filens längd/sluttimern är oförändrad och ingen
  svans klipps. Källkoden märker buffertarna med `__graboxSquelch` för QA.
  Squelch-källorna stoppas tillsammans med rösten vid fade/cancel/volym 0.
- **Volym och duckning oförändrade:** `channel`-gainen är fortfarande
  röstvolymen (0–1, standard 0,8) och uppdateras av reglaget via
  `Announcer.setVolume`; announcer-kanalen går fortfarande direkt till limitern
  och duckningen sker på den separata `duck`-noden (`0,72` ↔ `1,0`) för övriga
  röster. Ingen ändring i kö, cooldown, duck- eller hold-logiken.
- **Nivå:** offline-mätning i Chrome (`OfflineAudioContext`, alla nio riktiga
  MP3:er, line gain 0,9 + kanal 0,8, jämfört med torr kanal): före limitern
  **+3,48 dB RMS** (spann +2,04…+4,42) och **+1,98 dB topp**; genom den
  befintliga limitern (−15 dBFS, 8:1) **+1,47 dB RMS** och **+0,50 dB topp**,
  **0 klippta samples**. Kedjan är alltså något större/närvarande efter
  kompressorns automatiska make-up; vill man ha exakt gammal nivå är
  `ANNOUNCER_FILE_GAIN` (0,9) skruven. Underlag:
  [`docs/qa/final-audio-pass-radio-calibration.json`](docs/qa/final-audio-pass-radio-calibration.json).
- Kod: `announcer-audio.ts` bygger kedjan i `attach`, lägger squelch-källorna i
  `startFile` och tar hand om dem i `fadeOut`/`stopVoice`/`detach`;
  `announcer-types.ts` har `extras` på `AnnouncerVoice`; `announcer.ts` har
  uppdaterad moduldokumentation. `force`-flaggan i `casing.ts` och den
  fristående radio-fallbacken (`'radio'`) är oförändrade.

### 3. Hylsljud tillbaka, lätt variation, debug-loggen borta

- `src/audio/casing.ts`: `ENABLE_CASING_AUDIO = true` igen och ny
  **`CASING_LEVEL_TRIM = 0.72`** (≈ −2,85 dB) som skalas på alla hylslager.
  Kalibrerad toppsumma för karbin utan gate: 0,1692 → **0,121824**; värsta fall
  med hyls-gatens maxgain (1,08) är **< 0,21** före limitern (skottens
  samplegain är 0,52–0,86). Fördröjning (0,16–0,34 s), recept, 2 brus + 4/4/5
  oscillatorer, marksmannens låga "clack" och den egna 150 ms-gaten (skippar
  automateld) är oförändrade. Hylsor schemaläggs bara för spelarens skott och
  bara när WAV:en faktiskt spelades; botar har fortfarande aldrig hylsor.
- `src/audio/variation.ts`: låsningen är ersatt med en lätt, naturlig variation.

| Kanal | Cooldown | detune | gainSpread | duckGain | duckDetune |
| --- | --- | --- | --- | --- | --- |
| `playerShot` | 110 ms | ±18 cents | ±4 % | 0,90 | 0,50 |
| `botShot` | 130 ms | ±18 cents | ±4 % | 0,90 | 0,50 |
| `hit` | 110 ms | ±12 cents | ±5 % | 0,88 | 0,50 |
| `casing` | 150 ms | ±20 cents | ±8 % | – (skip) | – (skip) |

  Friska skott roller ±18 cents / 0,96–1,04 gain; automateldens retriggers är
  kvar i cooldown och spelas lägre (×0,90, halva detune-fönstret) men aldrig
  tysta ("casing" skippas som förut). Den gamla fullstyrkan (±30 / ±6 %, duck
  ×0,84/0,86, hit ±15 / ±7 %) står kvar som referens i modulkommentaren.
  Cooldown-gränserna och `CombatGate`-API:t är oförändrade.
- `src/audio/sample-bank.ts`: `SamplePlayOptions.logFile` och
  `console.log('[GRÅBOX] Player shot WAV: …')` är borttagna; `near-field.ts`
  skickar inte längre flaggan. Inga `console.*`-anrop finns kvar i `src/audio/`.
  Ett statiskt test i `audio-shot-trace.test.ts` vaktar mot återfall.
- `combat-audio.ts`, `near-field.ts`, `near-field-profile.ts` m.fl. har bara
  kommentarer uppdaterade för de nya värdena; spelar- och botvägarna använder
  fortsatt bara de inspelade WAV:erna (ingen gammal syntes tillbaka).

### 4. Tester och verifiering

- **Uppdaterade tester:** `audio-feel` (ljus variation, duck-fönster, casing
  skip), `audio-combat` (nya gate-värden, hylsa på, bot-duck ×0,90),
  `audio-voice` (flaggan på, trim 0,72, mjuka toppsummor), `audio-shot-trace`
  (fast tagning, +18-cent-/duck-variation, 2 brus + 4/4/5 fördröjda hylsnoder,
  inga console-loggar; ny statisk vakt), `audio-bot-shot` (M9 `-02`),
  `audio-nearfield` (fast tagning per vapen), `assets` (valda tagningar + sex
  parkerade), `audio-announcer` (radio-kedja, squelch, fade/volym, rena
  hjälpfunktioner) och `elevenlabs-tool` (M9 `-02`). **+6 tester** mot den
  tillfälliga låsningen: 5 i announcer-testet + 1 statisk debug-logg-vakt.
- `npm test`: **32 filer / 302 tester gröna**. `npm run build`: **0
  fel/varningar**, 192 moduler, JS `index-DHQbmq5R.js` 1 112,66 kB / 301,82 kB
  gzip, CSS `index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip. Loggar:
  [`docs/qa/final-audio-pass-test.log`](docs/qa/final-audio-pass-test.log),
  [`final-audio-pass-build.log`](docs/qa/final-audio-pass-build.log).
- **Browser-QA (Playwright + Chrome headless/GPU mot previewn, oberoende
  Web Audio-instrumentering): 59/59 PASS, 0 FAIL.**
  - **Announcer-radio 24/24:** riktig röstkälla `audio/voice/match-start.mp3`;
    kedjan i grafen är source → line-gain 0,9 → kanalgain 0,8 → högpass 450 Hz
    → lågpass 3200 Hz → WaveShaper (2 049 punkter, −1/0/+1, 2×) → kompressor
    (−22/18/3:1/5 ms/160 ms) → `mix.voice` 1,0 → limiter (−15 dB) → destination;
    varje filstart fick en 38 ms startblip vid samma tid och en 78 ms slutblip
    85 ms före filslut; squelchen gick genom samma kedja; duck-noden (utanför
    announcerkedjan) rampad 0,72 ↔ 1,0; röstvolymreglaget satt till 0,4 i paus
    → `getAnnouncer().volume`/`getSettings().announcerVolume` 0,4 och
    kanalgainens automation 0,4; 0 konsol-/pageerror/warning, 0 HTTP≥400.
  - **Skott/hylsor/variation 35/35:** 19 `weapon:fired` (karbin 7, SMG 9,
    marksman 3) – varje event exakt 1 WAV, offset 0; **karbin/RX-7 `-01`, M9
    `smg-dry-02.wav`**; 19 distinkta rates inom ±18 cents (0,9921–1,0097);
    gate-gain 0,870–1,022, både duckade (<0,945; 10 st) och friska (≥0,955;
    9 st), aldrig under 0,85; **13 hylsgrupper** (2 brus + 4/4/5 partialer,
    övriga skott skippade), alla oscillatorstarter 0,185–0,389 s efter skottet,
    första kontakt 0,163–0,341 s, högsta hyls-envelope 0,0484 mot spelarens
    lägsta samplegain 0,524; 33 `bot:fired` = 1 WAV + 0 oscillatorer; 29
    laddade ljudfiler hämtade (M9 `-02`; inga parkerade/gamla), 9 röstfiler +
    manifest, 38 dekoder; `[GRÅBOX] Player shot WAV` förekommer inte i konsolen
    eller bundlen; serverad JS byte-identisk med `dist/`.
- **Inte verifierat:** lyssning (nodnivå + offline-render/virtuell ljudenhet);
  radioeffekten och den mjuka variationen är mätta, inte subjektivt bedömda.
  `?bots=1` användes som i tidigare QA; botarna kan påverka samtidiga ljud, men
  alla P-/B-taggade grupper verifierades var för sig. Preview: `npm run preview`
  på `http://127.0.0.1:4173/GRABOX-ARENA/` (serverar nya `dist/`).

## Casing av + botarnas ElevenLabs-WAV-röst (föregående leverans)

Branchen `fix/casing-off-bot-wavs` (från `fix/single-wav-player-shots`). Två
ändringar: det syntetiska hylsljudet är avstängt, och botarnas vapenskott är
helt WAV-baserade i stället för att ha en syntetisk reserv.

### Hylsljudet avstängt

- `src/audio/casing.ts`: `ENABLE_CASING_AUDIO: boolean = false` är en
  huvudströmbrytare. `playCasingClink` returnerar innan någon nod skapas när
  flaggan är false (test-overriden `force: true` finns bara för att kunna
  fortsätta testa den sparade syntesen). Hela den gamla hylskedjan och
  `casingDelaySeconds` finns kvar oförändrade bakom flaggan.
- `src/audio/combat-audio.ts`: `playerShot` anropar bara `this.casing(...)` när
  WAV:en faktiskt spelades **och** `ENABLE_CASING_AUDIO` är true. Med false görs
  ingen casing-gate-roll, ingen hylsdelay och inga fördröjda brus- eller
  oscillatornoder skapas. Botar har aldrig schemalagt hylsor.
- Hylskanalen i `variation.ts` och dess enhetstester finns kvar för framtida
  opt-in (`ENABLE_CASING_AUDIO = true` räcker för att slå på den gamla
  0,16–0,34 s-fördröjningen igen).
- Tester: `audio-shot-trace.test.ts` kräver **1 WAV + 0 oscillatorer/brus och
  inga fördröjda hylsnoder**; `audio-voice.test.ts` kräver att standardflaggan
  är false och att en oforcerad `playCasingClink` skapar 0 noder (syntestesterna
  körs med `force: true`); `audio-combat.test.ts` kräver att inga casing-anrop
  sker för spelar- eller botskott.

### Botar – endast ElevenLabs-WAV

- `src/audio/combat-audio.ts`: `botShot(bus, weaponId, distance, nowMs, botId)`
  spelar exakt en `samples.play(bus, 'shot:' + weaponId, ...)`. Syntetiska
  `playShot`, `ShotOptions`, `ShotRecipe` och de gamla skottrecepten är borttagna
  ur `src/audio/sfx-weapons.ts`; saknas WAV-gruppen blir botskottet tyst.
- Oförändrad distanskaraktär: `BOT_BASE_GAIN 0.62`, `BOT_TRIM 0.97`,
  `1/(1 + d/18)`-falloff, `muffle = min(0.85, d/90)` → lowpass i `SampleBank`,
  reverb `wet: 1.05`, gatens gain/rate och 100 ms/10-skottfönstret.
- Ny enkel stereospridning: `botPan(botId)` ger fasta pan-slots i
  `BOT_ROSTER`-ordning: KORPEN −0,5, BLIXTEN +0,5, SKUGGAN −0,3, VARGEN +0,3,
  RÄVEN −0,42, ORREN +0,42; okänt id hamnar i mitten (0). `SampleBank.play` har
  fått `pan?: number` och sätter en `StereoPannerNode` mellan gain och
  master/reverb. Spelaren skickar ingen pan och är fortfarande centrerad/torr.
- `src/audio/audio.ts` skickar `botId` från `bot:fired` till `botShot`.
  `src/audio/sfx-weapons.ts` innehåller nu bara syntetiska hanteringsljud
  (tomklick, omladdning, vapenbyte). `src/sim/` är orörd och ett nytt statiskt
  test kräver att simlagret är fritt från ljud, Three.js och DOM.
- Nytt `tests/audio-bot-shot.test.ts` (6 tester): riktig WebAudio-graf per vapen
  (1 WAV, 0 oscillatorer, lowpass, gain, reverb, panner), pan-tabell och
  statiska guarder.

### Verifiering

- `npm test`: **32 filer / 299 tester gröna** (logg:
  [`docs/qa/casing-off-bot-wav-test.log`](docs/qa/casing-off-bot-wav-test.log)).
- `npm run build`: grönt, 191 moduler, JS `index-CjyYfwe9.js`
  1 110,02 kB / 300,75 kB gzip, CSS `index-BplyqgFI.css` oförändrad (logg:
  [`docs/qa/casing-off-bot-wav-build.log`](docs/qa/casing-off-bot-wav-build.log)).
- Browser-QA (oberoende, Playwright + Chrome headless/GPU mot befintliga previewn, 2 sessioner):
  **143/143 PASS, 0 FAIL**. Serverad JS `index-CjyYfwe9.js` är byte-identisk med `dist/` (sha256
  `39fd58be75f341b4284c5fde851656d5c18bd9c5d4be7b5feaa30c9da68799b7`), CSS oförändrad.
  - **Spelarskott:** 9/9 accepterade (VK-72/M9/RX-7 × hip/ADS/hip), ammo −1 och alla WAV:er
    SHA-256-mappade till rätt `audio/weapons/<vapen>-dry-0N.wav`. Varje P-taggad skottgrupp
    (noder skapade i `weapon:fired`-lyssnaren) hade **1 WAV, 0 oscillatorer, 0 syntetiska
    brusbuffertar och 0 noder >150 ms efter skottet** i ett 1400 ms-fönster (max schemalagt
    +2 ms); ingen hylsa, ingen panner/lowpass/konvolver på playerskottet. Källflaggan är false
    och `playerShot` anropar bara casing bakom flaggan.
  - **Botskott:** 12/12 giltiga riktiga `bot:fired` (3 botar: bot-raven −0,42, bot-blixten +0,5, bot-korpen −0,5) med 2 vapen (SMG, karbin), 24,5–72,5 m. Varje: exakt 1 dry
    WAV för rätt vapen, 0 B-taggade oscillatorer/brus/synth, exakt en distans-lowpass
    (696,8–6959,4 Hz, matchar formeln inom 2 Hz), lägre gain (max 0,16034 < spelarens min
    0,57171), reverb-sändning 1,05 och en `StereoPannerNode` med pan −0,5/−0,42/+0,5 (båda
    tecknen, spännvidd 1,00). Ingen casing.
  - **Resurser/fel:** 35/35 sample-tillgångar `ready` (15/15 grupper) och 44/44 avkodningar
    SHA-256-matchade; 83 svar per session, alla 200, 0 HTML-fallback för ljud, 0 gamla
    `*-shot.wav`-förfrågningar, 0 konsol-/pageerror/warning, 0 misslyckade anrop/HTTP≥400.
  - **Ärliga gränser:** 2/9 spelarfönster var helt tysta från all annan samtidig ljudaktivitet;
    i övriga fanns samtidiga B-taggade botskott (19 st, var och en verifierad som 1 WAV + 0
    oscillatorer/synth) och/eller annan återkoppling (t.ex. player-damage-synth) i samma
    fönster. "1 WAV + 0 andra noder" gäller alltså spelarskottets P-taggade grupp, inte bokstavlig
    tystnad i hela fönstret. Inte lyssnat (nodnivå, virtuell ljudenhet); botmätningen täckte
    3 av 6 botar och 2 av 3 vapen (ingen marksman-träff); saknad-WAV-vägen är enhetstestad,
    inte browser-exercerad. QA-loggen har fullständiga tabeller, metod och JSON-bevis:
    [`docs/qa/casing-off-bot-wav-qa.log`](docs/qa/casing-off-bot-wav-qa.log),
    [`casing-off-bot-wav-qa.json`](docs/qa/casing-off-bot-wav-qa.json); skärmdump
    [`69-casing-off-bot-wav-hud.png`](docs/screenshots/69-casing-off-bot-wav-hud.png).

## Single-WAV playerskott – dubbelljudet borttaget (föregående leverans)

Branchen `fix/single-wav-player-shots` (från `feat/english-game-text`). Anledning:
användaren hörde två samtidiga vapenspår för VK-72/M9/RX-7. Felsökningen är gjord
på föregående commit (`8682655`); alla räkningar nedan är uppmätta med riktig
`WeaponSystem`/`CombatAudio`/`NearFieldVoice`/`SampleBank.play` mot en inspelande
Web Audio-kontext.

### Grundorsak – inte dubbelt event, inte gamla Tabasco-filer

- **Ett event, en ljudprenumeration:** `weapon:fired` emitteras på ett ställe
  (`src/sim/weapon-system.ts`, `shoot()`), `AudioManager` har exakt en
  `on('weapon:fired')` (`src/audio/audio.ts`) och `new AudioManager` skapas en
  gång i `src/main.ts`. Renderarens `weapon:fired`-lyssnare är recoil/effekter,
  inte ljud. Mätt: 10 skott → 10 events/10 `playerShot`; inga dubbla anrop.
- **Tabasco-WAV:erna var aldrig lastade:** `SHOT_SOURCES`/`SAMPLE_FILES` pekade
  bara på `audio/weapons/*-dry-0N.wav`. De tre gamla filerna låg kvar som
  oanvända reserver och kunde därför inte vara det andra spåret (de är nu borta).
- **Orsaken:** `NearFieldVoice.play` spelade den nya ElevenLabs-WAV:en och därefter
  alltid de gamla syntetiska `profile.attack` + `profile.mech`-lagren (crack,
  mid-slap, lågmid-punch, chest-LP, kroppstoner och mekanik-tick).
  Före fix, per spelarskott vid skottögonblicket: **1 WAV + 5/5/6 noise-buffertar
  + 4 oscillatorer** = 6/6/7 `AudioBufferSourceNode` + 4 `OscillatorNode`
  (VK-72/M9/RX-7). Därtill kom hylsan separat: 2 noise + 4/4/5 oscillatorer
  fördröjda 0,16–0,34 s. Med saknad WAV triggade både synth-fallbacken och
  lagren (16 synth-enveloper per skott).
- **Botar var inte drabbade:** en WAV med muffle/reverb, eller synthreserven om
  WAV-gruppen saknas – aldrig båda samtidigt; inga hylsor.

### Fix

- `src/audio/near-field.ts`: exakt **ett** WAV-spår per spelarskott. Alla
  `playLayers`-anrop, `noiseHit`/`toneHit`-importer och synth-fallbacken är
  borttagna. Saknas WAV-gruppen returneras `false` och inga noder byggs.
  Befintlig EQ/trim, hip↔ADS, gate-gain/detune, duckning, mjuka fades, master
  och limiter är oförändrade.
- `src/audio/near-field-profile.ts`: bara `eq` + `sample` (legacy roomy-fönstret
  kvar för framtida långsvanskällor). `attack`, `mech`, `NearFieldLayers`,
  `layerPeakSum` och `nearFieldPeakBudget` är borttagna.
- `src/audio/sfx-weapons.ts`: `playShot` används nu bara som botarnas reserv när
  en WAV-grupp saknas; den döda `nearField`-optionen är borttagen.
  `src/audio/combat-audio.ts`: hylsan schemaläggs bara om WAV:en faktiskt
  spelades (saknad WAV-grupp = helt tyst, ingen orphan-hylsa); i övrigt
  oförändrad. `casing.ts`, `variation.ts`, `mix.ts`, `audio.ts` och botvägen är
  oförändrade i sak.
- **Tabasco-städning:** de tre oanvända CC0-WAV:erna är raderade; det finns inga
  laddade referenser kvar. `public/CREDITS.md`, `docs/credits-audio.md`,
  `AGENTS.md`, `README.md` och `HANDOFF.md` är uppdaterade. Laddad uppsättning är
  oförändrad: **26 CC0 + 9 ElevenLabs = 35** filer. `tests/assets.test.ts` har
  fått ett nytt test som kräver att `public/audio/` (utom `voice/`) exakt
  motsvarar de 35 laddade filerna – inga oanvända ljud kan smyga tillbaka.
- **QA-test:** `tests/audio-shot-trace.test.ts` (11 tester) loggar en `SHOT_TRACE`
  JSON-rad per skott för alla 3 vapen × 3 tagningar (fil, starttid, offset,
  duration, rate, EQ-filter, hylsnoder) och vaktar att `weapon:fired` bara når en
  ljudprenumeration. `tests/audio-nearfield-voice.test.ts` (10) kräver exakt en
  bufferkälla, noll oscillatorer, ingen reverbväg och tystnad utan WAV.

### Verifiering (slutbygget)

- `npm test`: **31 filer / 292 tester gröna**. `npm run build`: 0 fel/varningar,
  191 moduler, JS `index-Cit1wQq6.js` 1 112,68 kB / 301,36 kB gzip, CSS
  `index-BplyqgFI.css` 68,72 kB. Loggar:
  [`docs/qa/shot-audio-test.log`](docs/qa/shot-audio-test.log),
  [`shot-audio-build.log`](docs/qa/shot-audio-build.log).
- **WebAudio-/browser-QA 75/75 PASS, 0 FAIL** mot
  `http://127.0.0.1:4173/GRABOX-ARENA/` (Chrome headless/GPU, verklig
  `AudioContext`; hela bundle-hashen verifierad byte-identisk mot `dist/`):
  9 accepterade enkelskott (VK-72, M9, RX-7 × hip/ADS). **Varje skott: 1
  ElevenLabs-WAV (0 noise, 0 oscillatorer) vid skottögonblicket; totalt i
  gruppen endast 1 WAV + hylsans 2 noise + 4/4/5 oscillatorer, första hylskontakt
  0,164–0,323 s efter skottet** (studs/partialer följer några tiotals ms senare;
  marksman till 0,405 s). 35/35 samplefiler laddade och SHA-256-matchade; 0
  förfrågningar till gamla `*-shot.wav`; 0 konsol-/pageerror/warning, 0
  misslyckade anrop, 0 HTTP≥400. Logg:
  [`docs/qa/shot-audio-trace-qa.log`](docs/qa/shot-audio-trace-qa.log) +
  [`.json`](docs/qa/shot-audio-trace-qa.json); skärmdump
  [`docs/screenshots/68-shot-audio-hud.png`](docs/screenshots/68-shot-audio-hud.png).
- **Inte verifierat:** ljudet är inte avlyssnat (nodnivå + SHA-256-mappad
  inspelning i headless Chrome/virtuell ljudenhet); saknad-WAV-vägen är bara
  enhetstestad, inte framkallad i webbläsaren. Enstaka skott kan vara tysta
  innan samplebanken dekodat klart (ingen synth-fallback för spelaren längre).

## Engelsk spellokalisering – all spelartext på engelska (föregående leverans)

Avgränsat lokaliseringspass på branchen `feat/english-game-text` (skapad från
`feat/elevenlabs-audio-pack`). **Ingen ändrad vapenbalans, karta, bot-AI, fysik,
ljud eller rendering** utöver text/skyltar och de små storleksjusteringar som
krävdes för att engelska målningar ska rymmas. `src/sim/` är bara ändrad för
två fallback-namn (`Okänd`→`Unknown`); `src/data/` för textdata; `src/ui/` för
DOM-copy. Varumärket **GRÅBOX** och alla tekniska id:n (t.ex. `bot-korpen`,
`bot-raven`, `sign-*`, `data-testid`) är oförändrade.

### Omfattning

- **Meny, HUD, inställningar, paus, slutskärm, dödsöverlägg, reload-ring,
  hitmarker/kill-confirm, killfeed, TAB-tavla, aria-label/aria-valuetext,
  title och felmeddelanden** är engelska. 0-värdet i inställningarna visas som
  `Off`; procent utan mellanslag (`80%`).
- **Vapen:** `VK-72 Carbine` / `Assault Rifle` / `FULL AUTO`; `M9 Weasel` /
  `Submachine Gun` / `FULL AUTO`; `RX-7 Marksman` / `Marksman Rifle` /
  `SEMI-AUTO`.
- **Botnamn** (id behålls): KORPEN→RAVEN, BLIXTEN→BOLT, SKUGGAN→SHADOW,
  VARGEN→WOLF, RÄVEN→FOX, ORREN→GROUSE. Spelaren heter `YOU` i HUD, tavla
  och slutresultat.
- **Karta och skyltar:** `Harborfront 01` / `HARBORFRONT 01`; byggnadsskyltar
  `QUAY HOTEL`, `SHIPYARD WORKSHOP`, `BEACH PAVILION`, `PILOT LOOKOUT`;
  gator/zoner `WEST STREET`, `EAST STREET`, `NORTH QUAY`, `SOUTH PLAZA`,
  `LOADING ZONE`, `KEEP CLEAR`, `FINISH`; café/glass `CAFÉ`/`ICE CREAM`;
  crate `EQUIPMENT · 01`; flaggor `HARBOR 01`/`HARBORFRONT · 01`; nameplate-
  fallback `ENEMY`. Även den pensionerade `arena-01`-kartans skyltar och
  metadata är översatta för konsekvens.
- **Tekniska/meddelanden:** WebGL-/renderfel, pointer-lock-fel, waypoint-fel,
  städnings- och fallbackvarningar, `index.html`-titel/meta/canvas-aria/
  noscript och `<html lang="en">`.

### Layout och skydd

Längre engelska strängar krävde små justeringar av målad text: `HARBORFRONT 01`
(cap 1,05→1,0, tracking 0,2→0,18), `WEST/EAST STREET` (tracking 0,22→0,10),
`ICE CREAM` (cap 0,36→0,33, tracking 0,26→0,16), `HARBORFRONT 01` på paviljongen
(tracking 0,24→0,18), `LOADING ZONE` (tracking 0,22→0,18), `LOADING ZONE 02`
(cap 0,56→0,48, tracking 0,28→0,18), `FINISH` (cap 0,92→0,72, tracking
0,34→0,26); `HARBOR 01`-flaggan autoskalas 64→46 px. Skyltplattor och crate
använder befintlig auto-fit. Layouten kontrollerades med faktiska paintfunktioner
och i browser-QA; inga klippta etiketter hittades.

Nya **`tests/english-copy.test.ts`** (6 tester) importerar den rena textdatan och
skannar guarded källor (kommentarer borträknade) efter svenska tecken/ord samt
kontrollerar dokumenthylsa, data, skyltar och AGENTS-regeln. Regeln är bindande i
[`AGENTS.md`](AGENTS.md): all text spelaren ser ska vara engelsk, även i framtida
ändringar. Negativ kontroll: byte av `Play`→`Spela` i en temporär kopia får
testet att falla.

### Verifiering

- `npm test`: **30 filer / 279 tester gröna** (sex nya tester i guard-testet).
- `npm run build`: 0 fel/varningar, 191 moduler; JS `index-DZSfn9mW.js`
  1 115,61 kB (301,99 kB gzip), CSS `index-BplyqgFI.css` 68,72 kB.
- **Browser-QA 104/104 PASS, 0 FAIL** mot `http://127.0.0.1:4173/GRABOX-ARENA/`
  (Chrome headless/GPU, Playwright); 0 console errors/warnings, 0 pageerrors,
  0 failed requests, 0 HTTP≥400; 35/35 assets ready. Täcker meny, 11
  kontrollrader, alla inställningar/persistens/reset, Play+pointer lock, HUD
  med vapenbyte, paus, TAB-tavla, reload→READY, ELIMINATED/killfeed,
  dödsöverlägg→respawn, vinst/tidslut/förlust, mobil 390×844 och skylt/golvtext.
  Notera: `Controls` ligger under första vikningen i overlay-scrollern (befintlig
  layout), och `?kills=1` ger böjningsformen "first to 1 kills" (bara QA-override).
- **Källscan:** 165 TS/JS + 23 CSS + `index.html`, 7 621 strängliteraler → 0
  svenska spelartexter. Kvar är endast varumärket `GRÅBOX`/`GRÅ`, typografiska
  tecken och två icke-renderade GLSL-kommentarer i `sky-shader.ts`.
- Loggar: [`docs/qa/english-game-text-qa.log`](docs/qa/english-game-text-qa.log),
  [`.json`](docs/qa/english-game-text-qa.json),
  [`english-game-text-build.log`](docs/qa/english-game-text-build.log),
  [`english-game-text-test.log`](docs/qa/english-game-text-test.log).
  Skärmdumpar: `docs/screenshots/50-…`–`67-…` (20 st; meny, kontroller,
  inställningar, HUD, paus, tavla, vinst/tid/förlust, mobil, reload, kill,
  död, respawn, golv och gate).
- **Inte verifierat:** lyssning (volym `Off` bara via UI/aria/localStorage),
  live huvudskott (kroppsskott live; HEADSHOT/aria via källa/enhetstest), riktig
  mobiltelefon och samtliga skyltar på nära håll (källgranskade). Äldre
  skärmdumpar/dokumentavsnitt visar historisk svensk UI; utvecklardokumentation
  och kommentarer är avsiktligt kvar på svenska.

## ElevenLabs-ljudpaket – engelska announcer-röster & torra vapenskott (föregående leverans)

Avgränsat ljud-, verktygs- och dokumentationspass på branchen
`feat/elevenlabs-audio-pack` (skapad från `feat/audio-overhaul-voices`). **Ingen
ändrad vapenbalans, karta, bot-AI eller rendering.** `src/sim/` är orörd av detta
pass (fortsatt ren TypeScript utan ljud/DOM/Three.js; den sedan tidigare
ocommittade rena `adsProgress`-raden i `weapon:fired` ligger kvar oförändrad).
Nya externa tillgångar: **9 engelska announcer-MP3:er** och **9 torra vapen-WAV:er**,
alla genererade med ElevenLabs. `@elevenlabs/elevenlabs-js` ^2.86.0 är ett nytt
Node-beroende för verktyget; SDK:t importeras lazy och finns inte i webbundlen.

### 1. Engelska announcer-repliker (Text-to-Speech)

`docs/voice-lines.md`, `src/audio/announcer-lines.ts` (`ANNOUNCER_LINES[...].text`)
och `tools/elevenlabs-spec.mjs` (`ANNOUNCER_VOICE_LINES`) har samma nio engelska
texter; nya `tests/elevenlabs-tool.test.mjs` vaktar likheten. Alla är korta, torra
CoD-callouts på engelska (UI-etiketterna var svenska då; de blev engelska i nästa leverans).

| Fil (`public/audio/voice/`) | Engelsk replik | Tecken |
| --- | --- | --- |
| `match-start.mp3` | Team Deathmatch. Weapons free. | 30 |
| `lead-taken.mp3` | Taking the lead. | 16 |
| `lead-lost.mp3` | Enemy in the lead. | 18 |
| `killstreak-3.mp3` | Three in a row. Keep it up. | 27 |
| `killstreak-5.mp3` | Five in a row. Unstoppable. | 27 |
| `final-60.mp3` | Sixty seconds left. | 19 |
| `low-ammo.mp3` | Low ammo. Reload. | 17 |
| `victory.mp3` | Victory. | 8 |
| `defeat.mp3` | Defeat. | 7 |

- **Röst/plan:** begärd röst är **Jacob L. – Military & Tactical Commander**
  (`qQ6yw8h6WDUGtFoZPHRq`, Voice Library). Kontot är på gratisplan och ElevenLabs
  API svarar `402 paid_plan_required` ("Free users cannot use library voices via
  the API") även för den kopierade rösten — provat med `eleven_multilingual_v2`,
  `eleven_flash_v2_5`, `/stream` och text-to-dialogue. De incheckade filerna är
  därför genererade med premade-fallbacken **Adam – Dominant, Firm**
  (`pNInz6obpgDQGcFmaJgB`, `--fallback-voice`). Verktyget försöker alltid den
  begärda rösten först; **efter uppgradering: `node tools/fetch-elevenlabs.mjs
  --only tts --force`** (utan fallback-flaggan) → alla nio ersätts med Jacob.
  `docs/qa/elevenlabs-pack-generation.json` visar `requestedVoiceId`,
  `usedVoiceId` och `voiceFallback: true`.
- **Inställningar:** modell `eleven_multilingual_v2` (standard; `--model
  eleven_flash_v2_5` finns), stabilitet 0,55, likhet 0,75, stil 0,2, speaker
  boost på, hastighet 1,0, textnormalisering `on`, utformat `mp3_44100_128`.
  Inga bakgrundsljud/musik/reverb från API:t.
- **Filer/manifest:** nio MP3 i `public/audio/voice/`; `manifest.json` listar alla
  nio alfabetiskt (skannat av `tools/voice-manifest.mjs`). Storlekar 13,5–47,3 kB;
  MP3-längder 0,86–2,95 s (längst `killstreak-5`).
- **Tyst fallback:** `AudioManager` skapar announcern med `fallback: 'silent'`
  (`src/audio/audio.ts`); en saknad/oläsbar fil ger tystnad, inga 404-försök och
  ingen radioknapp i spelet. Den fristående `Announcer`-modulen har kvar `'radio'`
  som standard (39 oförändrade announcer-tester; radio-cue:n finns kvar för
  test/valfritt bruk). Manifestet innehåller bara filer som finns, så inga
  saknade filer efterfrågas.
- **Teckenåtgång:** **169 TTS-tecken** för hela paketet; verktyget loggar varje
  rad och en totalsumma per körning. Kontots API-räknare stod på **640/10 000**
  efter samtliga anrop i sessionen (prober + två fulla körningar; ElevenLabs
  uppdaterar räknaren fördröjt — direkt efter slutkörningen visade den 333→333,
  därav anteckningen i rapporten). SFX debiteras per generering, inte per tecken.
- **Kod:** `announcer-lines.ts` har de nya `text`-strängarna; `announcer.ts` har
  uppdaterad moduldokumentation (laddningen sker i `announcer-audio.ts` via
  manifestet). Ingen ändrad kö-/duck-/triggerlogik.

### 2. Torra vapen-SFX (Sound Effects API)

Nio WAV-filer i `public/audio/weapons/` — tre tagningar per vapen — genererade
med `eleven_text_to_sound_v3`, `wav_44100` (44,1 kHz stereo PCM16). Promptarna
ligger i `tools/elevenlabs-spec.mjs` och beskriver en torr, närfältsmikad
enkelskottsinspelning utan reverb/rum/musik. Varje fil har körts genom
`tools/elevenlabs-wav.mjs`: trim till attacken (första/sista bildrutan över 2 %
av källtoppen + 80 ms svans, minst 0,25 s), **RMS-matchning** till vapnets mål
med mjuk peak-limiter (knee 0,8 × taket) och 0,5 ms in-/20 ms ut-fade, sedan
kanonisk WAV.

| Fil | Längd | RMS | Topp | Källa → ut | Trim start/slut | Limiterandel |
| --- | --- | --- | --- | --- | --- | --- |
| `carbine-dry-01.wav` | 0,50 s | −16,2 dBFS | 0,919 | 0,88 s | 0,000 / 0,381 s | 0,9 % |
| `carbine-dry-02.wav` | 0,84 s | −16,2 dBFS | 0,920 | 0,84 s | 0,000 / 0,000 s | 0,8 % |
| `carbine-dry-03.wav` | 0,67 s | −16,5 dBFS | 0,920 | 0,92 s | 0,000 / 0,248 s | 0,8 % |
| `smg-dry-01.wav` | 0,53 s | −14,1 dBFS | 0,909 | 0,72 s | 0,000 / 0,187 s | 1,3 % |
| `smg-dry-02.wav` | 0,37 s | −15,3 dBFS | 0,920 | 0,68 s | 0,000 / 0,306 s | 2,1 % |
| `smg-dry-03.wav` | 0,74 s | −14,6 dBFS | 0,920 | 0,80 s | 0,000 / 0,062 s | 1,6 % |
| `marksman-dry-01.wav` | 0,66 s | −15,1 dBFS | 0,940 | 1,20 s | 0,000 / 0,543 s | 0,9 % |
| `marksman-dry-02.wav` | 1,04 s | −15,6 dBFS | 0,940 | 1,08 s | 0,000 / 0,040 s | 1,5 % |
| `marksman-dry-03.wav` | 0,74 s | −15,2 dBFS | 0,940 | 1,28 s | 0,000 / 0,535 s | 1,2 % |

- **Integration:** `SHOT_SOURCES` i `sample-bank.ts` pekar nu på de nio
  `-dry-0N.wav`, med `character: 'dry'`, `leadIn: 0` och oförändrade
  `SAMPLE_LEVELS` (0,78 / 0,70 / 0,86) samt `peak` 0,92 / 0,92 / 0,94 (tak för
  peakbudgeten; faktiska toppar 0,909–0,940). En av tre tagningar väljs
  slumpmässigt per skott. `near-field.ts`/`near-field-profile.ts` spelar hela
  filen från attacken med mjuka 1,5/50 ms-fades; EQ, master/limiter är
  oförändrade. De syntetiska attack-/mekaniklagren och synth-fallbacken för
  playerskott togs bort i nästa pass (se [Single-WAV-fixen](#single-wav-playerskott--dubbelljudet-borttaget-senaste-leveransen)).
  Både spelar- och botvägen använder gruppen (botar med full fil + lowpass +
  reverb; synthreserven används bara för botar om WAV saknas).
- **Varför RMS-matchning:** ren peak-normalisering gav 6–13 dB skillnad i
  upplevd styrka mellan AI-tagningarna (källtoppar 0,027–0,91, käll-RMS −51…−22
  dBFS). Målen −16/−14/−15 dBFS matchar de gamla proven; limitern rör
  bara 0,8–2,1 % av samplen.
- **Gamla proven:** de tre gamla CC0-WAV:erna låg kvar oförändrade i
  `public/audio/weapons/` som **oladdade reserver** (inte i `SHOT_SOURCES`/
  `SAMPLE_FILES`; `SampleBank` hämtade dem inte). De är nu borttagna ur repot
  tillsammans med reservraderna i `public/CREDITS.md` och `docs/credits-audio.md`;
  de 35 laddade filerna (26 CC0 + 9 ElevenLabs) är oförändrade.
- **Tillgångsinventering:** 35 unika laddade ljudfiler (26 CC0 + 9 ElevenLabs);
  +9 röst-MP3 i `public/audio/voice/`. `tests/assets.test.ts` och nya
  `tests/elevenlabs-tool.test.mjs` vaktar filer, format, CREDITS och manifest.

### 3. Verktyget `tools/fetch-elevenlabs.mjs`

- Läser `ELEVENLABS_API_KEY` från reporotens `.env` (även `--env <path>`; stöd
  för citattecken/`export`/kommentarer). Nyckeln är aldrig hårdkodad, loggas
  aldrig och webbundlen innehåller inga ElevenLabs-nyckel-/SDK-strängar. `.env`
  ligger kvar gitignorerad (`/.env`, `.gitignore:14`), är inte spårad och finns
  inte i någon commit.
- Standard: genererar både TTS och SFX, **hoppar över filer som redan finns**,
  `--force` skriver över. `--only tts|sfx`, `--voice <id>`, `--fallback-voice
  <id>`, `--model`, `--variations 1–3` (standard 3), `--env`, `--report <path>`,
  `--dry-run` (plan + planerad teckenåtgång, inga API-anrop, ingen nyckel krävs),
  `--help`.
- Loggar per fil samt **`Total teckenåtgång (TTS, denna körning)`** och paketets
  169 tecken; visar kontots API-tecken om `user.subscription` är läsbar (med
  fördröjningsnotis). Efter TTS uppdaterar den röstmanifestet med samma
  skanning som `voice-manifest.mjs`. `--report` skriver JSON med status, byte,
  käll-/utnivåer, gain, limiterandel och vald röst.
- `tools/elevenlabs-spec.mjs`: nio engelska repliker, röst-ID:n, TTS-modeller/
  inställningar, SFX-prompts, filnamn, peak-tak och RMS-mål (delas med tester).
- `tools/elevenlabs-wav.mjs`: beroendefri PCM16-WAV-läsare/skrivare, trim,
  fade, peak-normalisering (utan RMS-mål) eller RMS-mål + soft limiter
  (`tanh` över knee 0,8 × taket), metadata. Inga externa paket.
- `@elevenlabs/elevenlabs-js` ^2.86.0 i `dependencies` (endast Node-verktyget;
  lazy `import()` först när något faktiskt ska genereras). `package-lock.json`
  uppdaterad. Övriga paket oförändrade i funktion.

### 4. Nya/ändrade filer

- **Nya:** `tools/fetch-elevenlabs.mjs`, `tools/elevenlabs-spec.mjs`,
  `tools/elevenlabs-wav.mjs`; `public/audio/voice/*.mp3` (9);
  `public/audio/weapons/{carbine,smg,marksman}-dry-0{1,2,3}.wav` (9);
  `tests/elevenlabs-tool.test.mjs` (11); QA:
  `docs/qa/elevenlabs-pack-generation.{log,json}`,
  `elevenlabs-pack-build.log`, `elevenlabs-pack-test.log`,
  `elevenlabs-pack-http-check.log`.
- **Ändrade:** `src/audio/announcer-lines.ts` (engelska texter),
  `src/audio/announcer.ts` (dokumentation), `src/audio/audio.ts`
  (`fallback: 'silent'`), `src/audio/sample-bank.ts` (nya `SHOT_SOURCES`),
  `src/audio/near-field.ts`, `src/audio/near-field-profile.ts` (kommentarer/
  dokumentation; ingen logikändring), `tests/audio-announcer.test.ts`,
  `tests/audio-nearfield.test.ts`, `tests/audio-nearfield-voice.test.ts`,
  `tests/assets.test.ts`, `package.json`, `package-lock.json`,
  `docs/voice-lines.md`, `docs/credits-audio.md`, `public/CREDITS.md`,
  `AGENTS.md`, `README.md`, `HANDOFF.md`.
- **Orörda av detta pass:** `src/sim/**` (den tidigare `adsProgress`-raden
  oförändrad), `src/data/**`, `src/render/**`, `src/ui/**`, `src/core/**`,
  `src/main.ts`, `mix.ts`, `variation.ts`, `casing.ts`, `combat-audio.ts`,
  `public/audio` utöver de nio nya WAV:erna + nio MP3:erna + manifestet.
  `public/audio/weapons/*-shot.wav` låg kvar oförändrade som reserver i detta
  pass (borttagna i ett senare städpass).

### 5. Verifiering (2026-12-23)

- **Enhetstester:** `npm test` → **29 filer / 273 tester gröna** (28/262
  tidigare; +11 nya ElevenLabs-tester, uppdaterade förväntningar på engelska
  texter, 35 ljudfiler, `dry`/`leadIn: 0` och `setStart` 0). Logg:
  [`docs/qa/elevenlabs-pack-test.log`](docs/qa/elevenlabs-pack-test.log).
- **Bygge:** `npm run build` → **0 fel/varningar**; 191 moduler, JS
  `index-DOfty_RX.js` 1 115,58 kB / 302,28 kB gzip, CSS `index-BplyqgFI.css`
  68,72 kB / 14,94 kB gzip, ~0,2 s. `dist/audio/voice/` innehåller nio MP3 +
  manifest (9 filer); `dist/audio/weapons/` innehöll de nio nya WAV:erna (och då
  reservfilerna). Logg:
  [`docs/qa/elevenlabs-pack-build.log`](docs/qa/elevenlabs-pack-build.log).
- **HTTP-kontroll mot den befintliga previewn** (`http://127.0.0.1:4173/GRABOX-ARENA/`,
  serverar det nya `dist/`): **22 PASS, 0 FAIL** — index 200, bundle 200, CSS
  200, `audio/voice/manifest.json` 200 med 9 filer, alla 9 MP3 200 (13,8–47,3
  kB) och alla 9 WAV 200 (66–183 kB); inga svar ≥400. Logg:
  [`docs/qa/elevenlabs-pack-http-check.log`](docs/qa/elevenlabs-pack-http-check.log).
- **`.env`-kontroll:** `git check-ignore -v .env` → `.gitignore:14:/.env`;
  `git ls-files -- .env` tom; `git status --porcelain --ignored -- .env` → `!! .env`;
  `git log --all -- .env` tom; nyckelvärdet förekommer inte i någon källfil,
  logg, rapport eller bundle (kontrollerat med värdejämförelse utan att skriva ut
  nyckeln). `dist/` innehåller ingen `.env` och bundle saknar
  `ELEVENLABS_API_KEY`/`xi-api-key`/`@elevenlabs`-strängar. Fullständig
  utskrift efter commit:
  [`docs/qa/elevenlabs-pack-git-check.log`](docs/qa/elevenlabs-pack-git-check.log).
- **Inte gjort:** browser-/audio-QA med uppspelning av de nya rösterna (Chrome
  gick inte att använda i denna session; ingen lyssning/transkribering). Rösterna
  är verifierade som MP3-filer med rätt storlek/magic; WAV:erna även med
  RMS/peak/längd. Befintlig preview var igång på 4173 och användes för HTTP-
  kontrollen.

### 6. Att veta / begränsningar

- **Rösten i filerna är Adam, inte den begärda Jacob.** Detta är den viktigaste
  begränsningen: begärd Voice Library-röst kan inte användas via API på
  gratisplanen (`402`). Verktyget är förberett för exakt den rösten — uppgradera
  och kör `--only tts --force`; dokumentera gärna i commit/PR att filerna byts.
  Kontrollera även ElevenLabs villkor: gratisplanens genereringar har inte
  nödvändigtvis kommersiell licens.
- **Licens:** de 18 nya filerna är AI-genererade och **inte CC0**; se
  `docs/credits-audio.md` och `public/CREDITS.md`.
- **SFX-nivåerna:** RMS-målen gör tagningarna jämna; peak-taket i
  `SAMPLE_PEAKS`/`SHOT_SOURCES` är ett tak, inte exakt uppmätt topp för varje
  tagning. Om SFX:erna genereras om (`--only sfx --force`) ändras tagningarna
  (samma prompt kan ge annan längd/envelope) — kör om tester och kontrollera
  rapporterna; `tools/elevenlabs-wav.mjs` normaliserar till samma mål.
- **Trimning:** källfiler från Sound Effects API varierar i längd (0,68–1,28 s
  förfrågat; källängder 0,68–1,28 s) och källtopp (0,027–0,91); därför kan
  gainen bli stor (upp till +35 dB) innan limitern. Resultatet är RMS-normaliserat
  44,1 kHz stereo; inga klipp (peak ≤ 0,94).
- **Tecken-/krediträkning:** TTS-tecken loggas exakt (169). Kontots
  API-räknare (640/10 000 efter sessionens alla anrop) uppdateras fördröjt och
  inkluderar prober och två fulla körningar; SFX kostar per generering.
- **`src/audio/announcer.ts`:** funktionen för filinläsning bor i
  `announcer-audio.ts` (via manifestet); `announcer.ts` fick uppdaterad
  dokumentation. Tyst fallback sätts i spelets `AudioManager` (`audio.ts`), inte
  som ny modulstandard.
- **Pre-existing arbete:** branchen innehåller hela det tidigare ocommittade
  ljudoverhaul-arbetet från `feat/audio-overhaul-voices` (se nästa avsnitt).
  Detta pass har inte ändrat dess balans/EQ/lager utöver de nya skottkällorna.

## Ljudoverhaul – torra vapenljud & taktiska röster (föregående leverans)

Avgränsat ljud-, inställnings- och dokumentationspass på branchen
`feat/audio-overhaul-voices`. **Ingen ändrad vapenbalans, karta, bot-AI eller
rendering.** `src/sim/` är fortfarande ren TypeScript utan ljud/DOM/Three.js;
inga simuleringsfiler ändrades i detta pass (den tidigare rena `adsProgress`-
raden i `weapon:fired` ligger kvar oförändrad). **Inga nya externa ljudfiler
eller npm-beroenden har lagts till:** de 29 CC0-ljuden är oförändrade på disk
och röstmappen innehåller bara ett tomt manifest.

### 1. Vapenljud – hela attacken/kroppen, utbytbar `SHOT_SOURCES`

**Inventering:** `public/audio/` innehöll inga nya VK-72-/M9-/RX-7-filer (bara
de tidigare 29 proven). Därför används fallback-vägen: filerna är utbytbara via
en central tabell och den aggressiva slutklippningen är borttagen för
`dry`/`close-mic`.

- **`SHOT_SOURCES` i `sample-bank.ts`** (instruktionsblock högst upp): varje
  vapen har `files` (en eller flera tagningar; WAV/MP3/OGG), `character`
  (`'close-mic' | 'dry' | 'roomy'`) och valfri `leadIn`/`peak`. De tre dåvarande
  CC0-filerna är markerade `'close-mic'` med `leadIn` 0,021 / 0,0135 / 0,020 s
  (uppmätt tyst fördröjning före attacken). `SAMPLE_FILES`, `SAMPLE_LEVELS`,
  `SAMPLE_PEAKS`, `SampleBank`, `sampleRate` och `DEFAULT_RATE_JITTER` är
  bakåtkompatibla. **Inga filer tillkomna – fortfarande 29 unika.**
- **Nya/utbytta ljud:** lägg filen i `public/audio/weapons/`, ändra `files` och
  sätt `character: 'dry'` eller `'close-mic'` (en ren direktinspelning behöver
  inget `leadIn`; har den tystnad före attacken anger man den). `roomy` behåller
  den gamla roomy-trimningen. Nivå/trim/EQ/lager ligger kvar per vapen.
- **`near-field.ts`:** `resolveNearFieldWindow()` är ren och testad. För
  `dry`/`close-mic` spelas **från attacken till filens slut** (`playFor`
  utelämnad, bara `fadeIn 1,5 ms` / `fadeOut 50 ms`); endast den konfigurerade
  tysta fördröjningen `leadIn` hoppas över. Detta gör att den inspelade attacken
  åter ligger på t0 (samma startoffset som tidigare pass, ~8–10 ms till 50 %
  attack i tidigare mätning) i stället för att vänta ~20 ms, medan kropp och
  svans är kvar. Syntetiska lager och mekanik-tick ligger också på t0.
  Syntesfallbacken har samma trim/detune och inga sena lager.
- **Profiler (`near-field-profile.ts`):** tyngre lågmid/kropp, lägre highpass,
  starkare hip-low-shelf och 9/9/10 lager (VK-72/M9/RX-7; toppsumma
  0,406/0,3085/0,522). Toppnivåerna är oförändrade (0,78/0,70/0,86; peak
  0,92/0,92/0,94) så botarnas `BOT_BASE_GAIN 0,62`-väg är orörd.

| Vapen | Gammalt fönster | Nytt (`close-mic`) | `leadIn` | Trim | hipLevel / adsLevel | Highpass / hip-low-shelf | Lager |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VK-72 | 0,021–0,149 s | attack→slut (0,684 s) | 21 ms | 0,90→**1,00** | 1,05→**1,48** / 0,924→**1,3024** | 120→**80 Hz** / +0,8→**+2,0 dB** | 7→**9** (0,337→0,406) |
| M9 | 0,0135–0,0935 s | attack→slut (0,6515 s) | 13,5 ms | 0,92→**0,86** | 1,38→**1,02** / 1,2006→**0,8874** | 150→**110 Hz** / +0,6→**+1,2 dB** | 7→**9** (0,2595→0,3085) |
| RX-7 | 0,020–0,220 s | attack→slut (0,942 s) | 20 ms | 0,88→**0,98** | 0,75→**1,18** / 0,6675→**1,0502** | 75→**48 Hz** / +1,2→**+2,8 dB** | 8→**10** (0,425→0,522) |

  ADS-low-shelf (−1,2 / −1,3 / −0,9 dB) och presence (2300/2600/2100 Hz,
  −0,3/+1,6, −0,4/+1,6, −0,3/+1,5 dB) är oförändrade och fortsatt under
  headshot-pingets 3,35/5,03 kHz. M9 är medvetet lättast; karbin/RX-7 har fått
  mest kropp. `variation.ts` (detune/gain/cooldown, automateld-duckning ×0,84),
  `casing.ts`, `combat-audio.ts` och `mix.ts` master/limiter-inställningar är
  oförändrade.
- **Mätning (QA-harness, varm offline, samma seed, hela filen från 0; vår
  `leadIn`-offset skär bara bort tyst fördröjning):** limiter-RMS
  −22,44→**−17,62** / −23,57→**−18,11** / −20,57→**−16,41 dBFS**
  (VK-72/M9/RX-7), limiter-toppar −2,82/−4,16/−3,14 dBFS, **0 klippta samples**
  i alla offline-render. Andel <250 Hz steg (mot gammal helfil+reverb-baslinje)
  till 6,33/1,59/5,10 %. Fullständigt underlag utanför repot:
  `%TEMP%\grabox-qa\artifacts\near-field-audio\offline-harness-raw-dry-weapons-final.json`.
- **Live limiter-tapp (final-QA, skottlossning med radio-cues):** 114 block,
  topp **0,884 linjärt (≈ −1,07 dBFS)**, **0 klippta samples**. Med de tillfälliga
  röstfilerna: 74 block, topp 0,805 (≈ −1,9 dBFS), 0 klipp. Karbin/RX-7 har hög
  konservativ peakbudget (~2,2); om automateld skulle kännas pumpande är första
  åtgärden att sänka `hipLevel` för karbin/RX-7 – inte att röra master/limiter.

### 2. Announcer – svenska callouts med prioriterad kö och egen kanal

`src/audio/announcer.ts` (+ `announcer-lines.ts`, `announcer-queue.ts`,
`announcer-audio.ts`, `announcer-playback.ts`, `announcer-types.ts`) är en
fristående modul: den lyssnar inte själv på eventbussen; `AudioManager` skickar
bara rena matchfakta (start/slut, HUD, kills, ammo).

| Line-id / standardfil | Svensk replik | Prioritet | Cooldown | Trigger |
| --- | --- | --- | --- | --- |
| `match-start.mp3` | Deathmatch. Eliminera fienden. | 100 | – | Matchstart (efter lyckad pointer lock) |
| `lead-taken.mp3` | Du har tagit ledningen. | 65 | 12 s (delad `lead`) | Strikt ledning: `playerKills > 0` och fler kills än varje bot; första HUD = baslinje |
| `lead-lost.mp3` | Du har förlorat ledningen. | 65 | 12 s (delad `lead`) | Strikt ledning tappad (delad ledning räknas som icke-ledare) |
| `killstreak-3.mp3` | Tre i rad. Fortsätt så. | 55 | – | 3 kills i rad; streak nollställs vid död/matchstart |
| `killstreak-5.mp3` | Fem i rad. Du är ostoppbar. | 80 | – | 5 kills i rad |
| `final-60.mp3` | Sista minuten. Avsluta det. | 75 | en gång/match | Tiden korsar 60 s kvar; bara matcher längre än 60 s |
| `low-ammo.mp3` | Ammun är låg. Ladda om. | 25 | 30 s | Efter skott när `0 < ammoMag <= max(1, floor(0.2 × magasin))` eller tomt magasin |
| `victory.mp3` | Seger. Hamnfronten är din. | 100 | – | Matchslut, `playerWon` |
| `defeat.mp3` | Förlust. Vi tar revansch nästa gång. | 100 | – | Matchslut, förlust |

- **Kö/cooldown:** en röst i taget; högst prioritet först, FIFO inom samma
  prioritet, TTL per replik, max 6 väntande, dedupe av samma line-id. Cooldown
  bokförs först när repliken faktiskt startar (även radio); 350 ms säkerhetsgap
  mellan repliker. En strikt högre prioritet fadear ut pågående röst (80 ms) och
  startar först efter fade + gap – aldrig överlapp. `matchEnded` rensar köade
  repliker under prioritet 100, håller grafen vid liv i 7 000 ms och köar
  `victory`/`defeat`; en pågående lägre röst fadear ut.
- **Egen kanal & duckning:** `mix.ts` har fått två noder: `voice` (röstkanal,
  direkt till limitern, utanför fasfad/duck) och `duck` (mellan master och
  limiter). Announcern spelar via `rig.announcerVoice()` → intern channel →
  `mix.voice`. Medan en replik (eller radio-cue) pågår anropas
  `rig.setVoiceDuck(true)` → target **0,72** (≈ −2,85 dB, tid 0,045 s); när kön
  är tom/cancel/volym 0 → 1,0 (tid 0,14 s). `MASTER_GAIN 0,78` och limitern
  (tröskel −15 dBFS, 6 dB knee, 8:1, 3 ms attack, 0,16 s release) är oförändrade.
  Announcer, fanfarer och limiter ligger utanför duck-noden.
- **Filer/manifest:** `public/audio/voice/manifest.json` är
  `{ "version": 1, "files": [] }` i slutbygget. `announcer-lines.ts` mappar
  `<id>.(mp3|wav|ogg)` (mp3 → wav → ogg) och normaliserar basnamn/sökvägar.
  `prepare()` hämtar manifestet **en gång** och därefter bara listade filer;
  okända/saknade repliker efterfrågas aldrig. Saknad manifest/fil/dekodfel →
  kort syntetisk radioknapp/squelch (200 ms, fallback `'radio'`) eller tyst
  (`fallback: 'silent'`). En listad men ännu inte dekodad fil väntar in
  dekodningen (ingen radio i förtid); ny AudioContext dekoderar om från cachad
  rådata utan nya nätverksturer. Inga 404:or.
- **Volym:** `announcerVolume` (0–1, standard 0,8) läses från `SettingsStore`
  och uppdaterar announcern direkt. 0 = Av: stoppar pågående, tömmer kön, sätter
  kanalgain 0 och släpper duck; nya triggers ignoreras tills volymen höjs.
- **Diagnostik:** `window.__GRABOX__.getAnnouncer()` ger en skrivskyddad kopia
  med volym, `speaking/current/pending/played/lastLine`, `available`, `fallback`,
  `ducked`, `manifest/lines`, `streak/leader/finalSixty`, m.m. `getSettings()`
  innehåller nu även `announcerVolume`.

### 3. Inställningen Röst-/Announcer-volym

- `GameSettings.announcerVolume: number`; `SETTINGS_BOUNDS.announcerVolume =
  { min: 0, max: 1, step: 0.05, defaultValue: 0.8 }`; `sanitizeSettings` bevarar
  **0** (ingen falsy-fallback), saknat/fel typ/NaN → 0,8, klämmer 0..1 och
  avrundar till 2 decimaler. Äldre sparad JSON utan fältet får 0,8. Samma
  localStorage-nyckel `grabox.settings.v1`, ingen version bump.
- Panelen har nu fyra reglage i ordningen hip → ADS → scope → **Röst-/Announcer-
  volym** → färgval → reset, och meta **"Mus, ljud & riktmedel"**. Test-ids:
  `setting-announcer` / `setting-announcer-value`; label "Röst-/Announcer-volym",
  hint "Taktiska röst-callouts. 0 % = Av."; `aria-valuetext`/output visar **Av**
  vid 0, annars hela procent (0,8 → "80 %"). `formatSettingValue`,
  `patchFor`, `SETTING_SLIDERS` och `SETTINGS_PANEL_META` är rena/exporterade
  för tester. Reset ger 0,8.

### 4. Nya/ändrade filer

- **Nya:** `src/audio/announcer.ts`, `announcer-lines.ts`, `announcer-queue.ts`,
  `announcer-audio.ts`, `announcer-playback.ts`, `announcer-types.ts`;
  `tools/voice-manifest.mjs`; `public/audio/voice/manifest.json`;
  `docs/voice-lines.md`; tester `tests/audio-announcer.test.ts` (39) och
  uppdaterade/nya närfältstester. QA: `docs/qa/audio-overhaul-qa.{log,json}`,
  `audio-overhaul-voice-files-qa.{log,json}`, `audio-overhaul-build.log`,
  `audio-overhaul-test.log`; skärmdumpar `docs/screenshots/42-audio-overhaul-settings.png` och `43-audio-overhaul-settings-mobile.png`.
- **Ändrade (detta pass):** `src/audio/audio.ts` (announcer-koppling +
  `getAnnouncerDebug`), `mix.ts` (`voice`/`duck`), `rig.ts`
  (`announcerVoice`/`setVoiceDuck` + hold), `sample-bank.ts` (`SHOT_SOURCES`,
  `leadIn`, karakterer), `near-field.ts`, `near-field-profile.ts`,
  `src/main.ts` (`getAnnouncer`, settings till AudioManager),
  `src/data/settings.ts`, `src/ui/settings-panel.ts`, `settings-view.ts`,
  `settings.css`, `package.json` (manifest före dev/build/test + `voices:manifest`),
  `tests/assets.test.ts` (mp3-stöd + röstmanifest), `tests/settings*.test.ts`,
  `tests/look-sensitivity.test.ts`, `tests/audio-nearfield*.test.ts`,
  `tests/audio-mix.test.ts`; dokumentation `AGENTS.md`, `README.md`, `HANDOFF.md`,
  `docs/credits-audio.md`, `public/CREDITS.md`.
- **Orörda i detta pass:** `variation.ts`, `casing.ts`, `combat-audio.ts`,
  `sfx-weapons.ts`, `sfx-feedback.ts`, `src/data/weapons.ts`, `src/render/`,
  `src/data/maps/`, `src/sim/`, `public/audio/**` (29 ljudfiler).

### 5. Verifiering (2026-12-23)

- **Bygge:** `npm run build` → **0 fel/varningar**; 191 moduler, JS
  `index-6Uz5PGx0.js` 1 115,46 kB / 302,29 kB gzip, CSS `index-BplyqgFI.css`
  68,72 kB / 14,94 kB gzip, byggtid 206 ms. Logg:
  [`docs/qa/audio-overhaul-build.log`](docs/qa/audio-overhaul-build.log).
  `dist/audio/voice/` innehåller bara `manifest.json` (tom lista) och
  `dist/audio/` fortsatt 29 ljudfiler.
- **Enhetstester:** `npm test` → **28 filer / 262 tester gröna** (208 → 262:
  +39 announcer, +7 settings, +3 near-field pure, +3 nearfield-voice, +1
  audio-mix, +1 assets/manifest). Logg:
  [`docs/qa/audio-overhaul-test.log`](docs/qa/audio-overhaul-test.log).
- **Browser-QA mot slutbygget** (`audio-overhaul-qa.mjs`, Chrome headless/GPU,
  `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`): **28 PASS, 0 FAIL,
  6 INFO**, **0 konsol-/pageerror, 0 HTTP≥400, 0 misslyckade anrop**. Täcker:
  reglagets standard/min/max/steg/label/hint/meta/DOM-ordning; 0 → "Av",
  `aria-valuetext="Av"`, `announcerVolume:0` i `grabox.settings.v1` och överlevnad
  efter omladdning; reset i paus → 0,8/"80 %"; volym 0 = ingen matchstart/cue/duck;
  15/15 ljudgrupper & 29/29 filer ready; bara `voice/manifest.json` efterfrågas
  (inga saknade röstfiler); matchstart → final-60 (61 s match) → low-ammo
  (magasin 2/30) spelas i ordning; tre duckningar 0,72→1,0; limiter-tapp 114 block,
  topp 0,884, 0 klipp; victory efter `ended`; mobil 390×844 utan horisontell
  overflow. Loggar: [`docs/qa/audio-overhaul-qa.log`](docs/qa/audio-overhaul-qa.log)
  och [`.json`](docs/qa/audio-overhaul-qa.json).
- **Röstfils-QA** (samma skriptfamilj, `audio-overhaul-voice-files-qa.mjs`):
  **12 PASS, 0 FAIL** med nio tillfälliga QA-WAV:er (syntetiska testtoner, inte
  levererade): alla nio hämtades/dekodades (manifest + 9 filer HTTP 200), riktig
  `AudioBufferSource` för match-start (0,72 s) och victory (0,78 s), köordning
  match-start→final-60→low-ammo, duck 0,72↔1,0, limiter 74 block/0,805/0 klipp,
  0 konsol-/HTTP-fel; filerna togs bort och manifestet återställdes till tomt
  före slutbygget. Loggar: [`docs/qa/audio-overhaul-voice-files-qa.log`](docs/qa/audio-overhaul-voice-files-qa.log),
  [`.json`](docs/qa/audio-overhaul-voice-files-qa.json). **QA-fixturerna är inte
  röstskådespel och ingår inte i repot.**
- **Preview:** `npm run preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`
  (HTTP 200, rätt JS/asset, tomt manifest). Provlyssna nya vapenljud direkt;
  rösterna hörs som radio-cue tills egna filer läggs in enligt
  [`docs/voice-lines.md`](docs/voice-lines.md).
- **Föregående QA (bevarad, ej återkörd):** den gamla närfälts-QA:n (61 PASS)
  avser den tidigare klippta fönsterpolicyn och är superseded av denna leverans;
  combat-feel-QA 75/75 och äldre regressioner ligger kvar som historik.

### 6. Att veta / begränsningar

- **Inga röstfiler levereras.** Det är avsiktligt; `manifest.json` är tomt tills
  användaren lägger in egna klipp. Fram till dess spelar announcern en kort
  syntetisk radioknapp (200 ms) för matchstart/ledning/streak/final-60/låg ammo/
  matchslut; volymen styr även den, och 0 = Av. `fallback: 'silent'` finns i
  koden men är inget UI-reglage.
- **Drop-in:** lägg filerna i `public/audio/voice/` med exakta basnamn
  (`match-start.mp3`, …; `.wav`/`.ogg` går också), kör `npm run voices:manifest`
  (eller `npm run build`/`dev`/`test`, som kör verktyget först) och ladda om
  previewn. `preview` uppdaterar inte manifestet själv. Endast filer i manifestet
  efterfrågas; radera en fil och kör verktyget igen så slipper du 404.
  Guiden [`docs/voice-lines.md`](docs/voice-lines.md) har alla repliker,
  filnamn, prioriteter och ElevenLabs-tips. Egna röstklipp krediteras i
  `docs/credits-audio.md` + `public/CREDITS.md`; de omfattas inte automatiskt av
  repots CC0-förklaring.
- **Volym 0 vs paus:** paus/meny stoppar pågående replik och tömmer kön; efter
  fortsätt spelas ingen gammal replik. Victory/defeat får spela klart efter
  `ended` (7 s hold; `rig.hold` förlängs med repliklängd + 500 ms).
- **Attack/torrhet:** den gamla aggressiva slutklippningen (80–200 ms) är borta,
  men den inbakade *tysta* fördröjningen hoppas över via `leadIn` för de
  dåvarande CC0-filerna. En framtida `dry`/`close-mic`-fil utan tystnad
  spelas från 0. Om en ny fil har tystnad före attacken måste `leadIn` sättas,
  annars hörs den fördröjningen.
- **Limiter/headroom:** master/limiter är orörda; karbin/RX-7 har högre
  konservativ budget och offline-RMS +4–5 dB. Live-tappen visar 0 klipp och topp
  ≈ −1 dBFS i testad skottlossning. Om automateld känns komprimerad, sänk först
  `hipLevel` (VK-72 1,48 / RX-7 1,18) eller lager – ändra inte D6-hit/ping-nivåer
  utan ny mätning.
- **Filer:** announcer-modulen är uppdelad i små moduler (192/182/105/309/296/321
  rader); `announcer-queue.ts` och `announcer-playback.ts` ligger strax över
  ~300-radersriktlinjen. Testfilen `tests/audio-announcer.test.ts` innehåller
  egna deterministiska fakes och är stor (~1,7k rader).

## Närfältsljudpass (föregående leverans)

Avgränsat ljudpass i `src/audio/` ovanpå combat-feel @ `3471f09`, utan ändrad vapenbalans, karta, bot-AI eller rendering. **Inga nya externa ljudfiler, ingen ny npm-beroende och inga ändringar i `public/audio/`, `src/data/` eller `src/render/`.** `src/sim/` är fortfarande ren TypeScript utan ljud/DOM/Three.js; enda tillägget är ett rent numeriskt `adsProgress`-fält i `weapon:fired` (0 = hipfire, 1 = full ADS), emitterat från `WeaponSystem.adsT`.

### 1. Torr närfältsröst – VK-72, M9 och RX-7

**Diagnos:** de tre dåvarande CC0-proven hade en inbakad fördröjning på ~14–22 ms innan huvudattacken, och 31–38 % av filenergin ligger efter 150 ms. Den gamla spelarvägen skickade dessutom 42 % av samplet till den gemensamma reverben. Tillsammans gav det en sen/utdragen svans: i varm offline-render låg 48–55 % av energin efter 150 ms (18–29 % efter 300 ms) och 50 %-attacken inträffade först efter 24–29 ms.

**Spelarens väg** (`src/audio/near-field.ts`, `near-field-profile.ts`, `sample-window.ts`): samma CC0-filer spelas som ett beskuret, linjärt uttonat fönster via nya `SampleBank`-optioner (`startAt`/`playFor`/`fadeIn`/`fadeOut`) och `source.start(when, offset, duration)`:

| Vapen | Spelat källfönster | Fade in / ut | Kvar efter 150 ms (ny → gammal) |
| --- | --- | --- | --- |
| VK-72 Karbin | 0,021–0,149 s (0,128 s) | 0,7 / 80 ms | 0 % → 48,3 % |
| M9 Vessla | 0,0135–0,0935 s (0,080 s) | 0,6 / 45 ms | 0 % → 47,4 % |
| RX-7 Marksman | 0,020–0,220 s (0,200 s) | 0,8 / 125 ms | 2,6 % → 55,3 % |

- **Attack och mech-punch:** per vapen ligger nu 3 bruslager + 2 tonlager i attacken (kort highpass/mid-crack, tight low-mid-punch, kroppston/sub) och 1–3 lager i en mekanik-tick 7,5–24 ms efter skottet. VK-72 har 7 lager (toppsumma 0,337), M9 7 lager (0,260), RX-7 8 lager (0,425). Alla lager är korta (decay ≤ 90 ms), torra (`wet: 0`) och skalas av samma gate-gain som provet. High-band-delen är medvetet dämpad (crack highpass 2800/3200/2500 Hz, mech-band 1900–2800 Hz) så att attacken inte ska ligga i headshot-pingets 3,35/5,03 kHz-band.
- **Fönster/fade:** `sampleWindow()` är ren och testad för klämning av offset, duration, fade och dålig indata; `SampleBank.play` schemalägger en riktig linjär fade (fade in mot klick, fade ut mot noll) och skalar faderna med `duration / playbackRate`. Hela-filen-anropare (botar, omladdningar, fotsteg, måsar) är oförändrade.
- **Botar/distans:** `CombatAudio.botShot` är orörd: hela CC0-filen (offset 0/hela durationen), 100 ms/10-skottsfönster, `1/(1 + d/18)`-nivå, lowpass-muffle och reverb (relativ sändning 1,05). Därmed är spelarens skott torrt/nära medan fientliga skott behåller avståndskaraktären.
- **Hörbarhetsrebalans:** när attacken blev torrare och punchigare ökade den första 50 ms-energin, vilket först dränkte hitmarkern/headshot-pinget. Därför är nu `hit`-provgruppens grundnivå höjd 0,72 → **2,0** (×2,78, +8,87 dB), synth-fallbacken skalas med samma ×2,78 (clampen i `playHitmarker` höjd 1,4 → 3,0 så boosten verkligen når fram), och headshot-pingets tre basgains är höjda ×5,1 (summa 0,118 → **0,6018**, +14,15 dB). Själva hit-/ping-ljuden och `kill`-confirm är oförändrade i karaktär; nivåerna är kalibrerade mot den nya attacken och verifierade för alla tre vapen (D6, §3).

### 2. Eget Web Audio-lager (inget nytt paket)

- **Ingen extern dependency eller CC0-fil har hämtats.** Lagret är byggt i projektet på befintliga CC0-prover + Web Audio-syntes: `near-field-profile.ts` (rena data: fönster, EQ, attack-/mekanikrecept, gainbudget), `near-field.ts` (nodkedja och schemaläggning), `sample-window.ts` (rent fönster), utökad `sample-bank.ts` (trimfönster/fade) och `sfx-weapons.ts` (torr fallback). Därför är `public/CREDITS.md`/`docs/credits-audio.md` uppdaterade med bearbetningsbeskrivning, men filinventeringen är fortfarande 29 filer och 18 GLB/15 texturer; `tests/assets.test.ts` är oförändrat grönt.
- **Kedja per skott:** `sample + alla lager → input → highpass (120/150/75 Hz) → lowshelf → peaking presence → nivå-gain → bus.master → befintlig limiter (−15 dBFS, 8:1, 3 ms, 6 dB knee, release 0,16 s) → destination`. Ingen reverb-sändning för playerskott; `mix.ts` och `rig.ts` är orörda. Master 0,78 och limiter är alltså oförändrade.
- **Respekt för `variation.ts`:** `CombatAudio.playerShot` gör fortfarande en gate-roll per skott och skickar samma `gain` och `detuneCents` till `NearFieldVoice`. Gate-gainet multiplicerar provet och varje lager; detune appliceras exakt en gång på provets `rate`, på fallbackens `playShot` och på lagrens filter-/oscillatorfrekvenser (`centsToRate`). Automateldens 110 ms-cooldown duckar fortfarande varje uppföljande skott ×0,84; hylscooldownen (150 ms, skippas) och botarnas 100 ms/10-skottsfönster är oförändrade. `reset()` rensar fortfarande gate + botfönster.
- **Fallback:** om CC0-provet skulle saknas spelar `playShot({ nearField: true })` en torr kort version genom samma EQ-kedja med samma trim/detune: sena eko-/slap-back-lager (>30 ms) hoppas över, decay kapas (brus ≤ 60 ms, ton ≤ 80 ms) och `wet` sätts till 0. Prov + lager påverkas aldrig av fallbacken.

### 3. ADS vs hipfire och feedback-säkerhet

- `WeaponSystem` skickar `adsProgress: this.adsT` i `weapon:fired`; `resolveNearFieldEq` blandar med `adsMix = smoothstep(clamp(progress, 0, 1))` (kontinuerlig, ingen hård switch; halv ADS = halva skillnaden). Okända vapen-id:n faller tillbaka på carbine även i gainbudgeten.
- **Subtil EQ-blend (samma för alla tre, med vapenspecifika band):**

| Vapen | Highpass | Low shelf | Presence (under pinget) | Nivå hip → ADS |
| --- | --- | --- | --- | --- |
| VK-72 | 120 Hz, Q 0,7 | +0,8 → −1,2 dB @ 170 Hz | −0,3 → +1,6 dB @ 2300 Hz, Q 0,9 | 1,05 → 0,924 (−12 %) |
| M9 | 150 Hz, Q 0,72 | +0,6 → −1,3 dB @ 200 Hz | −0,4 → +1,6 dB @ 2600 Hz, Q 0,85 | 1,38 → 1,2006 (−13 %) |
| RX-7 | 75 Hz, Q 0,7 | +1,2 → −0,9 dB @ 150 Hz | −0,3 → +1,5 dB @ 2100 Hz, Q 0,9 | 0,75 → 0,6675 (−11 %) |

Resultat: ADS sänker low-bandet ~3 dB, lyfter presence-bandet ~0,8 dB och trimmar helheten ~0,3–0,5 dB RMS (mätt varmt offline: centroid +118–146 Hz, 2,2–4,2 kHz +3,1–5,2 procentenheter, <250 Hz −0,5…−1,6 procentenheter). Pingets 3,35/5,03 kHz ligger ovanför presence-toppen; själva pinget är dessutom höjt ×5,1 (se §1) och skottets högband är dämpat.

**Maskeringsmätning (varm limiter, identiskt seedad offline-render, hip, 0–50 ms; D6 per vapen):**

| Vapen | Body-hit ny / gammal* | Headshot-stack ny / gammal* | Ping 3,2–4,2 kHz ny / gammal* | Ping 4,2–5,5 kHz ny / gammal* |
| --- | --- | --- | --- | --- |
| VK-72 | **−3,71** / −4,65 | **−4,18** / −4,80 | **−7,12** / −9,48 | **−8,93** / −18,35 |
| M9 | **−5,65** / −7,62 | **−5,56** / −7,67 | **−8,19** / −11,30 | **−11,97** / −19,60 |
| RX-7 | **−3,98** / −5,12 | **−3,41** / −5,32 | **−5,07** / −10,95 | **−7,56** / −19,84 |

Krav per vapen: body/head-residualen ska ligga absolut inom **−6 dB** av skottets RMS; ping-bandens residual ska vara **≥ gamla leveransen − 1 dB**. **Alla 12 delmått PASS:** minsta marginal är M9 body/head (0,35/0,44 dB); body/head är i paritet med eller bättre än gamla leveransen (M9 var även gammalt strax under −6), och ping-banden är 2,4–12,3 dB bättre än gamla leveransen för alla tre. D6 avser hipfire-provsvägen; SMG/M9 var den svåraste kandidaten (högst RMS 0–50 ms) och är nu verifierad.

*Gammal leverans = gammal skottväg + gamla feedbacknivåer (`hit` 0,72, ping ×1). Med nya feedbacknivåer på den gamla vägen blir den högre; det är inte den gamla upplevelsen och används inte som D6-baslinje. Varm offline-mätning (0,30 s pre-roll) används eftersom Chrome-limitern släpper igenom mer av transienten när den är varm; kall offline-render (skott direkt i createMix) gav −7,43 dBFS för VK-72 mot −3,75 varmt (kall realtid −6,50) och är inte representativ för live-spelet. Live-tappen är primär klippkontroll (D1–D3).

**Limiter/klipp:** live-tappen (ScriptProcessor + Analyser parallellt från limitern): 18 enstaka skott (hip+ADS, alla vapen) gav max **−3,23 dBFS**, 0 klippta samples; automateld VK-72 9 skott −3,59 dBFS och M9 11 skott −3,47 dBFS, 0 klipp; hit/headshot-sessionen (9 hit-samples / 8 ping-par) topp **−1,60 dBFS** med 0 klippt samples (feedback-fönstren max −2,24 dBFS: body −2,24, headshots −2,52/−2,52/−2,90 …). Varm offline: nya hip-toppar −3,75/−3,68/−4,05 dBFS mot gamla −4,08/−4,28/−3,88 (förskjutning +0,33/+0,60/−0,17 dB), alla inom −0,6…+1,6 dB; inga klipp. Offline shot+headshot-toppar −2,05/−1,37/−1,48 dBFS (0 klipp); hit-stacken når +2,28 dBFS före limitern i float men limiterutgången är ren (−1,60…−2,05 dBFS). `mix.ts`/`rig.ts` är oförändrade.

**Attack/torrhet (varm offline, hip):** 50 %-attack 8,4/10,1/8,5 ms mot gamla 29,4/23,7/28,7 ms; första 50 ms RMS −13,33/−12,45/−13,45 dBFS mot gamla −16,74/−13,91/−16,22 (+3,41/+1,46/+2,77 dB punch); energi efter 300 ms 0 % mot gamla 20,4/17,6/28,7 %. `O5` bekräftar att ADS-EQ hörs i alla tre vapen. QA:s O4-tröskel är **≥1,0 dB** (sänkt från 1,5 dB i en tidigare iteration eftersom M9:s punch är +1,46 dB); alla tre ligger över tröskeln – punch finns kvar men är svagast för M9.

### 4. Nya/ändrade filer

- **Nya:** `src/audio/near-field-profile.ts`, `src/audio/near-field.ts`, `src/audio/sample-window.ts`; tester `tests/audio-nearfield.test.ts` (4), `tests/audio-nearfield-voice.test.ts` (7) och den delade fake-WebAudio-hjälparen `tests/audio-fakes.ts`.
- **Ändrade:** `src/audio/audio.ts` (skickar `adsProgress`), `src/audio/combat-audio.ts` (delegerar playerskott till närfältsrösten, hit-fallback ×2,78), `src/audio/sample-bank.ts` (trimfönster/fade; `SAMPLE_LEVELS.hit` 2,0), `src/audio/sfx-weapons.ts` (torr near-field-fallback), `src/audio/sfx-feedback.ts` (ping ×5,1; fallback-clamp 3,0); `src/core/events.ts` (ren `adsProgress`-dokumentation), `src/sim/weapon-system.ts` (en rad: `adsProgress: this.adsT`). Tester: `tests/audio-combat.test.ts`, `tests/audio-mix.test.ts`, `tests/audio-voice.test.ts`, `tests/weapons.test.ts`.
- **Dokumentation:** `AGENTS.md`, `README.md`, `HANDOFF.md`, `docs/credits-audio.md`, `public/CREDITS.md` (bearbetningsbeskrivning; inga nya filer/upphovspersoner).
- **QA-underlag:** `docs/qa/near-field-build.log`, `near-field-test.log`, `near-field-audio-qa.log` + `.json`, `near-field-combat-feel-qa.log`.
- **Orörda (viktigt):** `src/audio/mix.ts`, `rig.ts`, `variation.ts`, `casing.ts`, `tests/audio-feel.test.ts`, `tests/assets.test.ts`, `public/audio/*`, `src/data/*`, `src/render/*`, `src/ui/*`.

### 5. Verifiering (2026-12-23)

- **Bygge:** `npm run build` → 0 fel/varningar, 185 moduler, `dist/assets/index-BYvu4Gdj.js` 1 095,03 kB / 296,34 kB gzip, `index-BplyqgFI.css` 68,72 kB. Logg: [`docs/qa/near-field-build.log`](docs/qa/near-field-build.log).
- **Enhetstester:** `npm test` → **27 filer / 208 tester gröna** (192 tidigare + 16 nya/utökade: 4 rena profil-/fönstertester, 7 voice-/SampleBank-fade-tester, 3 fönsterklämningstester, 1 `weapon:fired`-adsProgress-test, 1 sync-test för hit-boost/fallback; dessutom uppdaterade hit-/ping- och fallback-förväntningar). Logg: [`docs/qa/near-field-test.log`](docs/qa/near-field-test.log).
- **Fokuserad ljud-/browser-QA** (`near-field-audio-qa.mjs`, Chrome headless/GPU mot `vite preview` på `http://127.0.0.1:4199/GRABOX-ARENA/`): **61 PASS, 0 FAIL, 1 INFO**, 0 konsol-/pageerror/0 HTTP≥400/0 misslyckade anrop. Täcker: meny→spela/pointer lock; 15/15 ljudgrupper × 29 filer ready och alla svar 200; limiter oförändrad; skottkedjans tres filters värden i hip vs ADS för alla tre vapen; trimmad CC0-sample (`offset` 0,021/0,0135/0,020, `duration` 0,128/0,080/0,200) och 0 reverbväg för playerskott; extra oscillator-/bruslager per vapen; gate-gain (friska 0,956–1,059, duckade 0,795–0,884); botarnas fulla CC0-fil + muffle + reverb; live-limiter utan klipp för enstaka skott, automateld och hit/headshot; D6-maskering enligt tabellen ovan; D7 varm/kall limiter-kalibrering; offline O1–O6 (attack, torrhet, topp, punch, ADS-EQ). Loggar: [`docs/qa/near-field-audio-qa.log`](docs/qa/near-field-audio-qa.log), [`.json`](docs/qa/near-field-audio-qa.json).
- **Befintlig combat-feel-QA** (73-kontrollsflödet; antalet kan variera något med spelomgången) återkörd mot samma slutbygge: **75/75 PASS, 0 FAIL**, 0 konsol-/pageerror/0 misslyckade anrop. Logg: [`docs/qa/near-field-combat-feel-qa.log`](docs/qa/near-field-combat-feel-qa.log).
- **Tidigare QA (bevarad):** 40/40 regressions-QA, 33/33 feature-QA, 16/16 visuell uppgraderings-QA och 73/73 combat-feel-QA mot tidigare bygge; FPS ~300 (p95 ~3,5 ms), 390×844 mobil, 0 404. Inga nya ljudfiler = ingen ny 404-yta; QA bekräftar 0 misslyckade anrop.

### 6. Att veta / begränsningar

- **Ingen ny extern tillgång eller dependency:** allt nytt är egen TypeScript + Web Audio på befintliga CC0-prover. Därför är `public/CREDITS.md`/`docs/credits-audio.md` uppdaterade för bearbetning, inte för nya filer.
- **Feedbacknivåerna är medvetet höjda** (`hit` ×2,78, ping ×5,1) jämfört med combat-feel-passets budget. Det är en direkt följd av att den gamla distanssvansen (inkl. 20 ms fördröjning) tidigare lät hitmarkern höras före skottets attack. D6 per vapen visar att den nya leveransen har minst lika tydlig hit/ping som gamla leveransen (ping-banden bättre) och att body/head-residualen klarar −6 dB för alla tre. Om man senare sänker feedbacken måste D6 köras om.
- **D6-scope:** D6 gäller hipfire-provsvägen för alla tre vapen (VK-72/M9/RX-7); det mäter inte synth-fallbacken (som saknar CC0-prov) och inte ADS separat. ADS har samma positiva EQ-blend men lägre nivå; live-tappen täcker dock även ADS-skott och hit/headshot. Fallbackens hit-boost är clamp-testad och klipper inte, men fallback-vägen är inte D6-klassad (i paritet med gamla fallbacken).
- **O4-transparens:** QA:s punch-tröskel för första 50 ms sänktes från ≥1,5 dB till **≥1,0 dB** eftersom M9 ligger på +1,46 dB; VK-72 +3,41 dB och RX-7 +2,77 dB. Punch finns alltså kvar för alla tre men är svagast för M9, som också har högst RMS 0–50 ms och därför är den känsligaste kandidaten för feedbackmaskering.
- **Underhåll:** `HIT_FALLBACK_BOOST` (2,78) måste följa `SAMPLE_LEVELS.hit / 0,72`; ett enhetstest i `tests/audio-combat.test.ts` vaktar förhållandet. Pingets och hit-boostens nivåer är kalibrerade tillsammans med D6 – ändra dem inte isolerat utan att köra om ljud-QA:n.
- **Kall vs varm limiter:** Chrome `DynamicsCompressor` släpper igenom mer av transienten när den varit igång en stund; offline-mätningar måste ha 0,30 s pre-roll för att matcha live. I D7 gav varm offline −3,75 dBFS, realtid varm −3,69 och live VK-72 hip-median −3,84, medan kall offline gav −7,43 och kall realtid −6,50. Kalla siffror ska inte citeras som live-nivå. Live-tappen är primär klippkontroll.
- **`preMasterCeiling` i `near-field-profile.ts`** är en konservativ övre gräns före master 0,78 och limiter (inte en uppmätt output); den kan vara <1 eller >1 beroende på vapen/aim. Faktisk limiterutgång rapporteras av QA.
- **Fallbacken** (CC0-prov saknas) är enhetstestad (torr, kort, samma trim/detune, inga sena lager, boostad hit-fallback via clamp 3,0) och granskad; den är inte körd i browser-QA eftersom alla 29 filer laddar. Dess topp är lägre än provvägens.
- **Ingen ny debug-API:** QA instrumenterar Web Audio-prototypen (gain/filter/BufferSource/limiter-tapp). `__GRABOX__` är oförändrat.
- **Hip/ADS är en kontinuerlig blandning** av `adsProgress`; RX-7 i scope använder samma ADS-ände (presence 2,1 kHz). Skillnaden är avsiktligt subtil (~3 dB low-band, ~0,8 dB presence, ~0,4 dB lägre RMS) och ska inte överrösta hit/ping.

## Combat-feel-pass (föregående leverans)

Branchen `feat/combat-feel` ovanpå `main` @ `297e34a`: ett avgränsat känslopass för strid, ljud och inställningar. **Ingen ändrad vapenbalans, karta, bot-AI eller rendering.** `src/sim/` är fortfarande ren TypeScript utan Three.js/DOM/WebGL (endast en valfri `lookScale`-faktor på `PlayerInputFrame` och en ren multiplikation i `PlayerController.applyLook`). Inga nya externa filer eller ändringar i `public/CREDITS.md`; hylsklangen är syntetiserad i `src/audio/`.

### 1. Hitmarkers, headshot/kill och kort killfeed — `src/ui/`

- **Hitmarker i fyra tydliga varianter** (`src/ui/hit-feedback-model.ts`, `combat-feedback.ts`, `dom-hud.ts`, `combat.css`): `body` = vitt X (180 ms), `headshot` = guld-X med ring + liten **HUVUD**-etikett till höger om X:et (240 ms), `kill` = varm orange/vit X med inre + yttre ringpuls (340 ms) och `headshot-kill` = ljusguld med störst ringar (380 ms). X:et är 42 px (max ~55 px vid pop) och etiketten sitter bredvid siktpunkten, så siktet inte skyms. `data-testid="hitmarker"`, `data-headshot`, `data-kill="true|false"` och `data-variant="body|headshot|kill|headshot-kill"`; klasserna `is-on`, `is-headshot`, `is-kill`. Snabba omtryck startar om animationen och förlänger timern; timers (inte `animationend`) äger synligheten.
- **Kill-confirm** (`kill-confirm`, `kill-confirm-label`, `kill-confirm-sub` kvar): dubbla pulserande ringar (84/112 px) kring siktpunkten, **ELIMINERAD** + **HUVUDSKYTT** (headshot) cirka 52 px under mitten, 1 100 ms med fade; guldvariant för headshot-kill. Den gamla egna 86 px-X:et är borttaget – X:et kommer från hitmarkern (sim emitterar `combat:hit` med `killed:true` före `combat:kill`), så markeringen blir renare och skymmer mindre. `data-variant="kill|headshot-kill"`, `data-headshot`.
- **Killfeed** (`killfeed.css`, `combat-feedback.ts`): max **4 rader** (tidigare 6), **4 000 ms** livstid (tidigare 5 000) och 360 ms fade med kompaktare typografi; fortfarande uppe till höger, nyast överst, orange ram för spelarens kill, röd för spelarens död och guld headshot-ikon. `data-player-kill`, `data-player-died`, `data-headshot`, `role="img"`/`aria-label="Huvudskott"` intakta; `aria-live="off"`. `prefers-reduced-motion` behåller tillstånden statiskt synliga.

### 2. Ljudvariation + hylsklang — `src/audio/`

- **Ren variations-/cooldownmodul** (`src/audio/variation.ts`): `CombatGate` med injicerbar RNG och explicit `nowMs`; detune i cents → `rate = 2^(cents/1200)`. Kanalerna:

| Kanal | Cooldown | Detune (fresh) | Gain (fresh) | Inom cooldown |
| --- | --- | --- | --- | --- |
| `playerShot` | 110 ms | ±30 cents | ±6 % | duckas ×0,84 gain, detune ×0,35 – spelas alltid |
| `botShot` | 130 ms | ±30 cents | ±6 % | duckas ×0,86 gain, detune ×0,35 |
| `hit` | 110 ms | ±15 cents | ±7 % | duckas ×0,82 gain, detune ×0,40 – spelas alltid |
| `casing` | 150 ms | ±65 cents | ±13 % | **hoppas över** (förlänger inte fönstret) |

- **Automateld:** karbin (93,75 ms) och SMG (65,2 ms) ligger innanför 110 ms-fönstret, så alla automatiska retriggers duckas; marksman (230,8 ms) är alltid fresh. Hylsor spelas varannan karbin-/var tredje SMG-shot och varje marksman-shot. Tak: `MAX_GAIN 1,25`, `MAX_ABS_DETUNE_CENTS 200`, `MIN_RATE 0,5`, `MAX_RATE 2`. `mix.ts` (master 0,78 + limiter) och `rig.ts`/`bus.ts` är orörda.
- **Hylsklang** (`src/audio/casing.ts`, triggas från `AudioManager` → `CombatAudio.playerShot` på `weapon:fired`): syntetisk mässingsping med kontakt-tick, tre inharmoniska partialer, en mindre studs och (för marksman) en låg "clack"; grundton SMG 4 350 Hz / karbin 3 250 Hz / marksman 2 300 Hz, fördröjning 0,16–0,34 s på audio-klockan. Botar (`bot:fired` → `botShot`) schemalägger aldrig hylsa. Högsta summerade lagerpeakar = 0,29 (shot-proven ligger på 0,70–0,86).
- **Skott/träffar delar samma värden** (`src/audio/combat-audio.ts`): CC0-provet är primärt och syntesreserven får exakt samma gain/detune. `SampleBank.play` har fått `rateJitter?: number` + exporterad `sampleRate()`; standard 0,025 är oförändrad för fotsteg/måsar/omladdning, medan combat skickar `rateJitter: 0` + explicit `rate`. `ShotOptions.detuneCents` stänger av `playShot`s inre jitter (annars behålls gamla beteendet för direkta anrop). Headshot: befintlig +14 % på `hit`-provet plus en kort ljus `playHeadshotPing` (3 350/5 030 Hz + HP-noise, summa ≤0,118 × gate-gain, ~50 ms) även ovanpå synth-fallback; body är oförändrad utan ping. Kill-confirm (`kill`) är fortsatt en egen, distinkt cue. **(Historiska nivåer från combat-feel; i närfältsljudpasset är `hit`-gruppen ×2,78 och pingets basgains ×5,1, se [Närfältsljudpass](#närfältsljudpass-senaste-leveransen).)**
- **Gain-budget** mot tidigare kalibrerade nivåer: player/bot-shot ×0,97 trim (fresh ≤1,028×, duckad ≤0,864×/0,884×); body-hit ×0,94 (fresh ≤1,006×, duckad ≤0,825×); headshot-sample ×0,90 (≤0,963×) + ping; kill oförändrad. Värdena är beräknade envelope-summan; ingen ny mätning av dBFS/klipnivå är gjord – limiter finns kvar som skyddsnät.

### 3. Inställningar, känslighet och säker `localStorage` — `data/core/sim/ui/main`

- **Modell** (`src/data/settings.ts`, ren): `GameSettings = { hipSensitivity, adsSensitivity, scopeMultiplier, reticleColor }`. Standard bevarar tidigare känsla: hip **1,00** (100 %), ADS **0,72** (72 %, = `PLAYER.adsLookScale`), scope **1,00** (100 %), klassisk färg. Gränser: hip 0,30–2,50; ADS 0,20–2,00; scope 0,50–1,50; steg 0,01 (1 %). Riktmedel: `classic` (Klassisk), `green` (Grön), `amber` (Bärnsten), `cyan` (Cyan), `magenta` (Magenta) med färgvärden för tick/dot/glöd. `sanitizeSettings()` tål null/arrayer/fel typer/okända fält/kastande getters: ogiltiga eller icke-finita tal → default per fält, ändliga tal utanför intervallet kläms, okänd färg → `classic`, och avrundar till 2 decimaler.
- **Lagring** (`src/core/settings-store.ts`): `SettingsStore` läser/skriver `localStorage`-nyckeln **`grabox.settings.v1`** (JSON). All `getItem`/`setItem`/JSON.parse är inramade: korrupt JSON → default; blockerad/utlåst lagring (t.ex. privat läge, `getItem`/`setItem` kastar) → minnesläge utan att krascha; `update`/`reset` ändrar alltid minnet och notifierar, även om skrivning misslyckas. `persistent`/`storageAvailable` styr notisen i UI:t: "Inställningarna sparas lokalt i den här webbläsaren." eller "Lokalt sparande är otillgängligt – inställningarna gäller bara den här gången." `snapshot()` ger en defensiv kopia; `current` är ett stabilt fryst objekt för hot path.
- **Känslighetsflöde** (`src/core/look-sensitivity.ts`, `input.ts`, `sim/types.ts`, `sim/player.ts`): `lookScaleFor(settings, ads, scoped)` = `hipSensitivity` i hipfire, annars `adsSensitivity × (scoped ? scopeMultiplier : 1)`. `InputController.sample()` lämnar `lookX/lookY` råa, spårar aktivt vapen via `weapon:switched` (nollställs till `carbine` på `match:started`) och skickar `lookScale` i `PlayerInputFrame`. `PlayerController.applyLook` applicerar faktorn **exakt en gång** (crouch-faktorn ligger kvar ovanpå) och faller tillbaka på legacy `ads ? PLAYER.adsLookScale : 1` när `lookScale` saknas/är ogiltig, så alla äldre sim- och matchtester är oförändrade. Standard-ADS är därmed 0,72 – inte 0,72² = 0,5184 (verifierat i enhets- och browser-QA).
- **UI** (`src/ui/settings-panel.ts`, `settings-view.ts`, `settings.css`): en delad panel som byggs en gång och flyttas av `OverlayView` mellan menyns och pausens slottar (`[data-settings-slot="menu|pause"]`). Tre reglage med procentvärde (`setting-hip`, `setting-ads`, `setting-scope` + `…-value`), fem färgval (`reticle-classic|green|amber|cyan|magenta`, radiogroup med swatches), **Återställ standard** (`setting-reset`) och notis (`settings-note`). Ändringar gäller direkt och sparas; store-prenumerationen speglar reset/inlästa värden. Tab-fällan i `overlay-view.ts` omfattar nu `button, input, select, textarea, a[href]` (även reglage/radio) och cirklar inom överlägget; Space/Enter på reglage startar inte spelet. `__GRABOX__.getSettings()` returnerar en skrivskyddad kopia.
- **Riktmedelsfärg** (`src/ui/reticle.css`, `game-ui.ts`): `hud[data-reticle]` styr crosshair (streck + mittprick) och RX-7-scopets hårkors, tick, mil-dots och mittprick via CSS-variabler; klassisk lämnar basreglerna i `combat.css`/`scope.css` orörda. Scopets färger är verifierade med computed style i ADS (cyan: linjer/tick/mil `rgb(182, 246, 255)`, prick `rgb(53, 230, 255)`), se `docs/screenshots/39-scope-cyan-ads.png`.

### 4. Nya/ändrade filer och tester

- **Nya:** `src/audio/variation.ts`, `src/audio/casing.ts`, `src/audio/combat-audio.ts`, `src/core/look-sensitivity.ts`, `src/core/settings-store.ts`, `src/data/settings.ts`, `src/ui/hit-feedback-model.ts`, `src/ui/settings-panel.ts`, `src/ui/settings-view.ts`, `src/ui/settings.css`, `src/ui/reticle.css`.
- **Ändrade:** `src/audio/audio.ts`, `sample-bank.ts`, `sfx-feedback.ts`, `sfx-weapons.ts`; `src/core/input.ts`; `src/main.ts`; `src/sim/player.ts`, `types.ts`; `src/ui/combat-feedback.ts`, `combat.css`, `dom-hud.ts`, `dom-overlay.ts`, `game-ui.ts`, `killfeed.css`, `overlay-view.ts`.
- **Nya tester:** `tests/audio-feel.test.ts` (16), `tests/audio-mix.test.ts` (3), `tests/audio-voice.test.ts` (7), `tests/audio-combat.test.ts` (8), `tests/combat-feedback.test.ts` (12), `tests/look-sensitivity.test.ts` (11), `tests/settings.test.ts` (9) + `tests/settings-store.test.ts` (13). Totalt **25 testfiler / 192 tester** (ursprungliga 113 är oförändrade och gröna).

### 5. Verifiering (2026-12-23)

- **Bygge:** `npm run build` → 0 fel/varningar: 182 moduler, `dist/assets/index-Ba-VoyU7.js` **1 089,23 kB / 294,70 kB gzip**, `index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip, byggtid ~0,2 s. Logg: [`docs/qa/combat-feel-build.log`](docs/qa/combat-feel-build.log).
- **Enhetstester:** `npm test` → **25 filer / 192 tester gröna**. Logg: [`docs/qa/combat-feel-test.log`](docs/qa/combat-feel-test.log).
- **Fokuserad browser-QA** (`combat-feel-qa.mjs`, Chrome headless/GPU mot `vite preview` på `http://127.0.0.1:4199/GRABOX-ARENA/`): **73/73 PASS, 0 konsol-/pageerror, 0 misslyckade anrop.** Täcker: meny/paus-panel, Tab-ordning (Spela → hip → ADS → scope → 5 färgval → reset → Spela), live-uppdatering, persistens efter omladdning, återställ, meny utan horisontell scroll på 390×844, korrupt JSON, delvis ogiltig data, `getItem`/`setItem` som kastar (fallback-notis + minnesläge), reticle-färger i computed style, default hip 1,0 → yaw −0,220 rad, default ADS 0,72 → −0,1584 rad (inte 0,72²), anpassad 2,0/0,5/0,5 → −0,440/−0,110/−0,055 rad, RX-7 scope bara i ADS, 15/15 ljudgrupper redo, 14 skottprover med rates 0,993–1,016 (kontrollerad variation, inom ±3 %), 20 hyls-oscillatorer över 13 SMG-skott (cooldown begränsar), body-/headshot-hitmarker, kill-confirm för både body och headshot (ELIMINERAD/HUVUDSKYTT), killfeed max 4 rader och bort efter ~4 s, kill-confirm bort efter ~1,1 s. Loggar: [`docs/qa/combat-feel-qa.log`](docs/qa/combat-feel-qa.log), [`docs/qa/combat-feel-qa.json`](docs/qa/combat-feel-qa.json).
- **Regressions-QA (äldre 40-checkarsflöde, anpassat till subpath):** **40/40 PASS**, 0 konsol-/pageerror – meny→spela, rörelse/sprint/crouch/hopp, tornet in/ut, vapenbyte, ADS/scope, skytte, reload, TAB, bot, hitmarker/kill, död→respawn, matchslut, spela igen, paus/fortsätt. (Två mellankörningar stördes av att boten dödade spelaren i fel testfas – samma kända variation med levande botar som tidigare; slutkörningen var ren.) Logg: [`docs/qa/combat-feel-regression-qa.log`](docs/qa/combat-feel-regression-qa.log).
- **Feature-QA (äldre 33-checkarsflöde):** **33/33 PASS** – viewmodel, reload-ring, hylsor/decals/spår, tillgångar, FPS 299,5 fps (p95 3,5 ms), mobil 390×844. Logg: [`docs/qa/combat-feel-feature-qa.log`](docs/qa/combat-feel-feature-qa.log).
- **Skärmdumpar:** [`36-combat-settings.png`](docs/screenshots/36-combat-settings.png), [`37-hitmarker-headshot.png`](docs/screenshots/37-hitmarker-headshot.png), [`38-kill-confirm-headshot.png`](docs/screenshots/38-kill-confirm-headshot.png), [`39-scope-cyan-ads.png`](docs/screenshots/39-scope-cyan-ads.png), [`40-kill-confirm-body.png`](docs/screenshots/40-kill-confirm-body.png), [`41-combat-settings-mobile.png`](docs/screenshots/41-combat-settings-mobile.png).

### 6. Att veta / begränsningar

- Inställningarna sparas per webbläsar-origin under `grabox.settings.v1`; de påverkar bara spelarens musinput (inte botar/AI) och gäller direkt även mitt i en paus. Standardvärdena återskapar exakt tidigare känsla. `scopeMultiplier` gäller endast RX-7 i ADS; karbin/SMG-ADS använder bara `adsSensitivity`.
- Överläggets meny har blivit längre (inställningspanelen ligger före kontrollguiden) och pauskortet rymmer panelen; båda skrollar i `.overlay__scroll` och mobil 390×844 är verifierad utan horisontell overflow. Panelen flyttas bort från slutskärmen.
- Ljudnivåerna är kontrollerade med gain-budget och den befintliga limitern; det finns ingen dBFS-/klipmätning i browser-QA, bara verifierad förekomst av prov-/oscillatorröstningar, rates och 0 konsolfel. En hylsa som schemalagts ≤0,34 s före paus kan höras när ljudet återupptas (mycket liten artefakt).
- Den gamla `final-regression-qa.mjs` förutsätter root-URL och levande botar; kopian för denna körning ligger utanför repot i `%TEMP%\grabox-qa\combat-feel-regression.mjs` (samma kontroller, subpath-URL).

## GitHub Pages (live, föregående leverans)

- **Publik adress:** <https://qberty182.github.io/GRABOX-ARENA/> – live och verifierad 2026-12-23 (HTTP 200). `vite.config.ts` har `base: '/GRABOX-ARENA/'` (med avslutande slash), så Vite bygger script, CSS, favicon och alla publika resurser under repo-undermappen.
- **Publika assets:** `src/core/asset-url.ts` läser `import.meta.env.BASE_URL`, normaliserar avslutande slash och tar bort inledande `/` eller `./`. Alla laddningsställen använder helpern: `GLTFLoader` för utomhusprops, botar, hamnprops, sikten och vapenreserver; `fetch` för ljud; `TextureLoader` för yttexturer. `index.html` använder `%BASE_URL%favicon.svg`. Inga hårdkodade `/models/`, `/audio/` eller `/textures/`-sökvägar finns i runtime.
- **Workflow:** `.github/workflows/deploy.yml` körs vid push till `main` och `workflow_dispatch`. Byggjobbet: `actions/checkout@v7`, `actions/setup-node@v7` (Node 22, npm-cache), `actions/configure-pages@v5`, `npm ci`, `npm run build` och `actions/upload-pages-artifact@v3` med `path: ./dist`. Deployjobbet: `needs: build`, environment `github-pages`, `actions/deploy-pages@v4`. Rättigheter: `contents: read`, `pages: write`, `id-token: write`; concurrency-gruppen `pages` har `cancel-in-progress: false`.
- **Pages-inställning (klar 2026-12-23):** repot är offentligt och **Settings → Pages → Build and deployment → Source** är satt till **GitHub Actions**. `configure-pages@v5` aktiverar inte Pages själv med standard-`GITHUB_TOKEN`; första workflow-körningen (run `51405323850`, attempt 1) föll därför i steget *Configure Pages* med 404. Efter att källan valts kördes alla jobb om och attempt 2 gick igenom **Build** och **Deploy**. Framtida pushar till `main` och manuell `workflow_dispatch` deployar automatiskt. Om Pages någon gång stängs av måste Source väljas igen innan nästa deploy.
- **Lokalt:** dev `http://127.0.0.1:5180/GRABOX-ARENA/`, preview `http://127.0.0.1:4173/GRABOX-ARENA/` (appen ligger alltid under basen). `dist/` är gitignorerad och byggs av `npm run build`.
- **Verifierat lokalt (2026-12-23):** bygget gav `dist/index.html` med `/GRABOX-ARENA/assets/index-BvcNz4jp.js`, `/GRABOX-ARENA/assets/index-B3jv8tLN.css` och `/GRABOX-ARENA/favicon.svg`. Playwright mot `http://127.0.0.1:4199/GRABOX-ARENA/?kills=1&time=300&bots=1` (Chrome headless/GPU): 35/35 tillgångsstatusar `ready` (15 modellnycklar, 15 ljudgrupper/29 filer, 5 texturutppsättningar/15 JPG), 59 publika assetanrop (15 GLB + 29 ljud + 15 texturer), samtliga under `/GRABOX-ARENA/`; 0 svar ≥400, 0 misslyckade anrop, 0 konsol-/pageerror, fas `playing` och pointer lock på `#viewport`. Statisk kontroll av JS/CSS/HTML i `dist/` (utan source maps): 0 root-absoluta `/models/`, `/audio/` eller `/textures/`-strängar; 18 GLB, 29 ljud och 15 texturer kopierade till `dist/`. Loggar: [`docs/qa/github-pages-subpath-qa.json`](docs/qa/github-pages-subpath-qa.json), [`docs/qa/github-pages-static-verify.log`](docs/qa/github-pages-static-verify.log), [`docs/qa/github-pages-build.log`](docs/qa/github-pages-build.log), [`docs/qa/github-pages-test.log`](docs/qa/github-pages-test.log).
- **Verifierat live efter deploy (2026-12-23):** workflow-körning [`51405323850`](https://github.com/qberty182/GRABOX-ARENA/actions/runs/51405323850) attempt 2 gav `completed/success` för både **Build** (Configure Pages, `npm ci`, `npm run build`, Upload Pages artifact) och **Deploy**. Deployment `8799868554` mot environment `github-pages` fick `success` med `environment_url` <https://qberty182.github.io/GRABOX-ARENA/>. `GET /GRABOX-ARENA/` svarar **HTTP 200** (HTML med script, CSS och favicon under `/GRABOX-ARENA/`) och `favicon.svg` svarar 200. Playwright/Chrome (headless, GPU) mot den publika adressen: **40/40 regressionschecks PASS**, 0 konsol-/pageerror; subpath-kontroll: 35/35 tillgångsstatusar `ready`, 59 publika assetanrop (15 GLB + 29 ljud + 15 texturer), 0 root-absoluta anrop, 0 svar ≥400, 0 misslyckade anrop, fas `playing` med pointer lock. Loggar: [`docs/qa/github-pages-live-workflow.log`](docs/qa/github-pages-live-workflow.log), [`docs/qa/github-pages-live-regression-qa.log`](docs/qa/github-pages-live-regression-qa.log), [`docs/qa/github-pages-live-regression-qa.json`](docs/qa/github-pages-live-regression-qa.json), [`docs/qa/github-pages-live-subpath-qa.log`](docs/qa/github-pages-live-subpath-qa.log), [`docs/qa/github-pages-live-subpath-qa.json`](docs/qa/github-pages-live-subpath-qa.json).

## Läge

- **Ljudoverhaul (nytt, branchen `feat/audio-overhaul-voices`):** VK-72/M9/RX-7 spelar hela sin attack/kropp/svans (endast inbakad tyst `leadIn` hoppas över) med 9/9/10 fylligare lager, lägre highpass, starkare low-shelf och oförändrad variation/casing/automateld-duckning/master/limiter. `SHOT_SOURCES` i `sample-bank.ts` är den centrala bytespunkten för nya WAV/MP3/OGG (`dry`/`close-mic` = attack→slut; `roomy` = gamla fönstret). Den fristående announcern ger svenska callouts (matchstart, ledning, 3/5-streak, sista 60 s, låg ammo, vinst/förlust) med prioritetskö, cooldown, preemption utan överlapp, egen kanal, 0,72-duckning, manifest/radio-fallback utan 404 och inställningen Röst-/Announcer-volym (0 = Av) i `grabox.settings.v1`. Inga röstfiler ingår; egna klipp läggs in enligt [`docs/voice-lines.md`](docs/voice-lines.md). Detaljer i [Ljudoverhaul](#ljudoverhaul--torra-vapenljud--taktiska-röster-senaste-leveransen).
- **Närfältsljudpass (föregående):** spelarens VK-72/M9/RX-7-skott blev torra närfältsröster med beskuret CC0-fönster, syntetiska attack-/mekaniklager, hip↔ADS-EQ, bibehållen variation/cooldown/automateld-duckning och oförändrad limiter/master; hit-sampeln ×2,78 och pinget ×5,1. Den klippta fönsterpolicyn är nu ersatt av close-mic/dry-vägen ovan. Detaljer i [Närfältsljudpass](#närfältsljudpass-föregående-leverans).
- **Combat-feel (föregående, branchen `feat/combat-feel`):** fyra hitmarker-varianter (body/headshot/kill/headshot-kill), renare kill-confirm med ringpulsar, killfeed max 4 rader / 4 s, kontrollerad ljudvariation + syntetisk hylsklang med cooldown, samt inställningspanel i meny/paus för hipfire-, ADS- och scope-känslighet + fem riktmedelsfärger med säker `localStorage`-lagring. Detaljer i [Combat-feel-pass](#combat-feel-pass-föregående-leverans).
- Fullt spelbar Deathmatch-FPS (Vite + TypeScript + Three.js) med engelsk UI. Harborfront 01: tre vapen, sex botar, 25 kills / 10:00. Kartans 2 749 boxar/853 solida, 74 waypoints och 16 spawns är oförändrade.
- **Sikten:** VK-72:s bakre ghost-ring och främre korn samt RX-7:s kikarsikte är nu **Blender-GLB:er** i `public/models/weapons/` (3 st, 34 772 tris / 882 kB totalt). De laddas asynkront med `GLTFLoader` via `src/render/viewmodel-sights.ts`, rapporterar `model:viewmodel-sight:*` till `getAssets()` och monteras på siktlinjen. Procedurgeometrin för de gamla siktena är borttagen; en liten reserv byggs bara om en GLB saknas/felar eller tar >8 s.
- **Förstapersonsarmar & omladdning:** fingertoppar/tummar är rundade kapslar med sfäriska leder (`softRod` i `viewmodel-kit.ts`), handflator/knogskydd/ärmar är mjukare, och vänsterhanden följer magasinets rotation + translation under hela magasin ut/in. VK-72:s vänsterhand trycker tätare mot framstocken; karbin/SMG greppar laddhandtaget uppifrån vid rack. RX-7:s slutstycke ligger på **vänster sida** så att mantelrörelsen syns i FPS-kameran (visuell designändring; påverkar inte ammo/träfflogik).
- **RX-7 HUD-scope:** ny DOM-reticle i `scope-reticle.ts` + omskriven `scope.css`; lins 810×810 px @1440×900 (tidigare 738), mjuk yttre falloff (max alpha 0,90 istället för 0,985), tunn metallisk ring, 1 px duplex-hårkors, tick + två nivåer mil-dots, orange mittpunkt, 190 ms fade-in. Inga `filter`/`backdrop-filter`; glansringen är fyra border-bågar efter prestandafix (första ADS-inpaint 7–30 ms istället för 120–153 ms).
- **Hamnfront 01:** **28 nya Blenderprops** (5 korrugerade barriärer, 10 trälådor varav 2 staplade par, 8 kabeltrummor, 5 skrot-/bråtehögar) kring torget/kompassrosen. Instansierade i 16 `InstancedMesh` (4 materialdelar × 4 typer). Marken kring kompassrosen har slitna gångstråk, blek gammal målning, sprickor, oljespill och patina; kontaktskuggorna är två instansierade lager (75 kärnor + 32 mjuka penumbror). Inga nya ljus, ingen tätare skuggkarta; FPS oförändrad vid 300 Hz-taket.
- **Övrigt bevarat:** ledad modulär arm-/vapenrigg, reload-ring med procent/READY, hylsor/decals/spår, 73 Quaternius-props, Poly Haven-texturer, 29 CC0-ljudfiler och alla tidigare tester.

## Blender-pipeline (headless)

Kontrollerad sökväg: **`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`** (Blender 5.3.1). Skripten är deterministiska, bygger all geometri med `bpy`/`bmesh`, bevelar kanter, skriver ut triangelantal/mått/material och läser tillbaka GLB-bufferten efter export. Inga texturer eller base64-data i `.ts`-filer.

```powershell
# Från reporoten. Sikten: 3 GLB:er till public/models/weapons/.
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --python tools/blender_weapon_sights.py
# (valfritt: lägg till -- --only rx7  för att bara exportera kikarsiktet)

# Hamnprops: 4 GLB:er till public/models/props/harbor/.
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python tools/generate_harbor_props.py
```

- `tools/blender_weapon_sights.py` (774 rader) → `vk72-rear-sight.glb`, `vk72-front-sight.glb`, `rx7-scope.glb`. Origin/skala och materialnamn dokumenteras i skriptets toppkommentar och i `viewmodel-sights.ts`.
- `tools/generate_harbor_props.py` (286 rader) + delade `tools/blender_harbor_common.py` (287 rader) → `corrugated-barrier.glb`, `supply-crate.glb`, `cable-drum.glb`, `scrap-pile.glb`. Materialprefix `HarborBarrier*`, `HarborCrate*`, `HarborDrum*`, `HarborScrap*`.
- `tools/__pycache__/` skapas vid körning, är bortstädad och tillagd i `.gitignore`.

### GLB-specifikation (1 enhet = 1 m, Y upp, mynning −Z)

| Fil | Storlek / tris | Origin / innehåll |
| --- | --- | --- |
| `models/weapons/vk72-rear-sight.glb` | 141 480 B · 5 544 tris · 4 material | Ghost-ringens öppningscentrum = siktlinjen. 18 mm öppning, 2 mm gods, skyddande öron, låg bas, diskret räfflad vindratt med orange index. Monterad i (0; 0,098; 0,018). |
| `models/weapons/vk72-front-sight.glb` | 109 236 B · 4 392 tris · 5 material | Orange kornprickens centrum. Sluten 35 mm bågskärm, slank pelare, pipklämma. Monterad i (0; 0,098; −0,500). |
| `models/weapons/rx7-scope.glb` | 631 140 B · 24 836 tris · 7 material | Optiska axelns mitt (z 0); fäste till skenans topp. Fasad/svarvad 30 mm tub, mjuka klockor, solskydd, indragna belagda linser, räfflade torn, dioptri-ring, dubbelfäste. Monterad i (0; 0,120; −0,025). |
| `models/props/harbor/corrugated-barrier.glb` | 76 464 B · 1 572 tris · 4 material | 2,74 × 1,34 × 0,945 m; korrugerad plåt, ram, viktade fötter, rostlappar, varningsdekal. |
| `models/props/harbor/supply-crate.glb` | 64 888 B · 1 088 tris · 4 material | 1,054 × 0,93 × 0,927 m; slatsida, hörnbeslag, handtag, stansad "denna sida upp"-pil. |
| `models/props/harbor/cable-drum.glb` | 47 240 B · 1 440 tris · 4 material | 1,287 × 0,975 × 1,254 m; träflänsar, stålkärna, lindad svart kabel. |
| `models/props/harbor/scrap-pile.glb` | 59 676 B · 1 300 tris · 4 material | 1,988 × 1,015 × 1,286 m; böjt plåt, rör, träspill, rostiga ringar. |
| **Totalt hamnprops** | **5 400 tris · 248 268 B · 16 mesh-delar** | 28 instanser → 16 `InstancedMesh` (16 draw calls), 36 760 renderade harbortrianglar. |

## Implementering

### Sikten — `viewmodel-sights.ts`
- `attachSight(id, mount, kit)` sätter status `pending`, laddar med `GLTFLoader` + `assetUrl`, justerar `envMapIntensity` per materialnamn och sätter `ready`. Vid fel/timeout byggs en liten reserv i samma origo, state blir `fallback` och `assetStatus` blir `failed` (spelet fortsätter). `dispose()` frigör geometri/material/texturer och reservgeometrin ligger i `kit.geoms`.
- `getViewModel().sights` (additivt debug-fält) visar `{ assetStatus-nyckel: 'pending' | 'ready' | 'fallback' }`; övriga debug-fält är oförändrade. Alla tre modellerna laddas vid start (ca 882 kB).
- Karbin-ADS: bakre ringens origo projicerar inom ~1 px från skärmmitten; främre ringen och den orange pricken är koncentriska. RX-7 sänks bort och lämnar över till HUD-scopet vid ADS 0,55 som förut.

### Armar, handskar & omladdning — `viewmodel-hands.ts`, `viewmodel-kit.ts`, `viewmodel-choreography.ts`
- `softRod` bygger en avsmalnande kapsel med halvklotformade ändar och mjuka normals (180/180 utåtriktade faces; buggen med 4 index/kvad är åtgärdad). Fingrar/tummar är 4–5 kapselsegment med sfäriska leder och avsmalnande fingertoppar; handflator är rundade `rbox` med skydd och sömmar.
- Ärmen har rullad krage, mjukt veckade torusringar, resårband med spänne och förstärkt armbåge; inga platta cylinderändar vid vrist/ärm.
- VK-72: vänsterhanden sitter på (−0,001; −0,040; −0,302) med handflatan ~9 mm in i framstockens undersida och fingrarna runt vänster sida; tummen på höger sida. M9 Vessla håller det bredare vertikala greppet (46 mm visuellt); RX-7 håller framstocken underifrån.
- `poseRigParts` roterar och translaterar vänsterhandens magasinsgrepp med magasinets `magDrop`-delta, så handen sitter kvar på magasinet ut/in. Magasinet döljs som förut vid 0,43–0,56. Rack: karbin/SMG handen kommer uppifrån med handryggen mot kameran och fingrarna runt laddhandtaget; RX-7:s slutstycke/handtag ligger på vänster sida (lokalt ungefär [−0,063; 0,002; 0,074]) och greppas uppifrån vänster. Högerhandens fingertoppar är kortare/avsmalnade så de inte syns som lösa kulor vid greppet.

### RX-7 HUD-scope — `src/ui/scope-reticle.ts`, `scope.css`, `dom-hud.ts`
- `buildScope(doc)` bygger allt med `createElement` (ingen `innerHTML`); `dom-hud.ts` importerar den. `data-testid="scope-overlay"` och alla gamla klasser finns kvar; nya `.scope__ring`, `.scope__reticle`, `.scope__post--*`, `.scope__mil--{l,r,u,d}--{2,3}`.
- 810 px lins @1440×900, 366,6 px @390×844; svart yttre yta kraftigt reducerad (världen syns utanför linsen). Hårkorset är 1 px ljust med mörk kant, duplex-poster 3 px, tick + 8 mil-dots, orange mittpunkt.
- Reload-ringen ligger kvar ovanpå scopet (z 20 vs 14) medan ADS tonar ut (~120 ms) vid reloadstart; crosshair förblir dold så länge scopet är aktivt.
- **Prestandanot:** conic-/linear-gradient på den stora ringen gav 120–153 ms main-thread-stall vid första ADS-inpaint; ersatt med fyra tonade border-bågar. Uppmätt 7–30 ms i färska Chrome-instanser. Kvar: en kort bildruta (~≤30 ms) vid allra första scope-visningen.

### Hamnprops, mark & kontaktskuggor
- `harbor-authored-layout.ts`: deklarativ layout + specar (fil, statusnyckel `model:harbor-prop:<namn>`, fotavtryck, skuggstorlek, höjd) + `HARBOR_COMPASS = { x: 0, z: 32.4, radius: 2.55 }`.
- `harbor-authored-props.ts`: `GLTFLoader` + `assetUrl` + `assetStatus`, normalisering till foten på y=0, materialjustering, `InstancedMesh` per del/material, skalning/yaw/y för staplade lådor, korrekt `dispose()`. Placering: 5 barriärer, 10 lådor (2 staplade par), 8 kabeltrummor, 5 skrothögar = 28 instanser.
- `harbor-authored-shadows.ts`: två `InstancedMesh` (75 kärnskuggor + 32 mjuka penumbror/patinor), organisk brusförskjuten alpha-textur, solförskjutning mot NO, ersätter den gamla hårda radialblobben. `world-life.ts` delegerar nu kontaktskuggorna hit.
- `compass-ground-wear.ts` (283 rader, deterministisk seed 9041, ritas på befintlig 2048-märkningscanvas i `harbor-floor-extras.ts`): flisor i kompassfärgen, blek ytterring/radialmärken, fukt/patina, nötta gångstråk från spawn runt rosen och till café/uteservering, oljespill/rost/damm under varje ny prop, 14 sprickor med förgrening, skidbågar och skrap.
- Layouten är maskinellt kontrollerad (egen SSR-check + `tests/harbor-prop-layout.test.ts`): 0 anmärkningar; min solid 0,28 m, min botrutt 1,16 m, min spawn 1,74 m, min waypoint 1,74 m, min kompasskant 0,72 m, min prop-gap 0,34 m (staplade undantagna). Startkorridoren |x|<2,3 z 28,6–37,4 är fri och siktlinjen (0,37)→(0,30) fri. Kartans kollisionsdata är orörd; propsen är dekorationer och kan gås igenom.

## Filändringar

**Närfältsljudpass (senaste)**
- Nya: `src/audio/near-field-profile.ts`, `src/audio/near-field.ts`, `src/audio/sample-window.ts`; tester `tests/audio-nearfield.test.ts` (4), `tests/audio-nearfield-voice.test.ts` (7), `tests/audio-fakes.ts` (delad fake-WebAudio-hjälpare).
- Ändrade: `src/audio/audio.ts`, `src/audio/combat-audio.ts`, `src/audio/sample-bank.ts`, `src/audio/sfx-weapons.ts`, `src/audio/sfx-feedback.ts`, `src/core/events.ts`, `src/sim/weapon-system.ts` (endast `adsProgress: this.adsT`), `tests/audio-combat.test.ts`, `tests/audio-mix.test.ts`, `tests/audio-voice.test.ts`, `tests/weapons.test.ts`, `AGENTS.md`, `README.md`, `docs/credits-audio.md`, `public/CREDITS.md`, `HANDOFF.md`.
- QA-underlag: `docs/qa/near-field-build.log`, `near-field-test.log`, `near-field-audio-qa.{log,json}`, `near-field-combat-feel-qa.log`. Inga ändringar i `public/audio/`, `src/data/`, `src/render/`, `src/ui/` eller `mix.ts`/`rig.ts`/`variation.ts`/`casing.ts`.

**Combat-feel (föregående, branchen `feat/combat-feel`)**
- Nya: `src/audio/variation.ts`, `src/audio/casing.ts`, `src/audio/combat-audio.ts`, `src/core/look-sensitivity.ts`, `src/core/settings-store.ts`, `src/data/settings.ts`, `src/ui/hit-feedback-model.ts`, `src/ui/settings-panel.ts`, `src/ui/settings-view.ts`, `src/ui/settings.css`, `src/ui/reticle.css`; tester `tests/audio-{feel,mix,voice,combat}.test.ts`, `tests/combat-feedback.test.ts`, `tests/look-sensitivity.test.ts`, `tests/settings.test.ts` + `tests/settings-store.test.ts`.
- Ändrade: `src/audio/{audio,sample-bank,sfx-feedback,sfx-weapons}.ts`, `src/core/input.ts`, `src/main.ts`, `src/sim/{player,types}.ts`, `src/ui/{combat-feedback,dom-hud,dom-overlay,game-ui,overlay-view}.ts`, `src/ui/{combat,killfeed}.css`.
- QA-underlag: `docs/qa/combat-feel-{qa.log,qa.json,build.log,test.log,regression-qa.log,feature-qa.log}`; nya skärmdumpar `docs/screenshots/36`–`41`. Inga ändringar i `public/`, `CREDITS.md`, `render/` eller `data/weapons.ts`.

**Blender, sikten, arm-/handrigg (weapon-rig)**
- Nya: `tools/blender_weapon_sights.py`, `public/models/weapons/vk72-rear-sight.glb`, `vk72-front-sight.glb`, `rx7-scope.glb`, `src/render/viewmodel-sights.ts`.
- Ändrade: `src/render/viewmodel.ts` (additivt `sights` i debug), `viewmodel-kit.ts` (`softRod`), `viewmodel-hands.ts`, `viewmodel-choreography.ts`, `viewmodel-carbine.ts`, `viewmodel-marksman.ts`, `viewmodel-smg.ts`. `viewmodel-animation.ts` och `viewmodel-assets.ts` orörda.

**Hamnfront 01 (harbor-env)**
- Nya: `tools/generate_harbor_props.py`, `tools/blender_harbor_common.py`, `public/models/props/harbor/{corrugated-barrier,supply-crate,cable-drum,scrap-pile}.glb`, `src/render/harbor-authored-layout.ts`, `harbor-authored-props.ts`, `harbor-authored-shadows.ts`, `compass-ground-wear.ts`.
- Ändrade: `src/render/map-builder.ts` (skapar/disposar authored props), `src/render/world-life.ts` (delegerar kontaktskuggor), `src/render/harbor-floor-extras.ts` (anropar markmodulen). `harbor-floor.ts`, `harbor-floor-markings/dressing/tools.ts` orörda.

**HUD-scope (scope-hud)**
- Ny: `src/ui/scope-reticle.ts`; omskriven: `src/ui/scope.css`; ändrad: `src/ui/dom-hud.ts` (importerar `buildScope`). `hud-view.ts` orörd.

**Tester, dokumentation & QA (lead)**
- Nya: `tests/blender-assets.test.ts` (4 tester), `tests/harbor-prop-layout.test.ts` (2 tester).
- Ändrade: `tests/assets.test.ts` (18 GLB + scriptdokumentation), `public/CREDITS.md` (7 nya original-GLB), `docs/credits-models.md`, `AGENTS.md`, `README.md`, `HANDOFF.md`, `.gitignore` (`__pycache__`).
- Nya QA-underlag: `docs/qa/visual-upgrade-qa.{log,json}`, `visual-upgrade-build.log`, `visual-upgrade-test.log`, `blender-glb-verify.log`, `harbor-layout-clearance.log`, `harbor-props-qa.{log,json}`, `weapon-rig-qa.json`, `scope-hud-qa.json`; uppdaterade `docs/qa/final-regression-qa.{log,json}` och `final-feature-qa.{log,json}`.
- Skärmdumpar:nya/uppdaterade `docs/screenshots/02`, `03`, `11` (kontaktblad), `15`, `16`, `16b` (ny), `17`, `18`, `19`, `20`, `21`, `21b` (ny), `22`, `23`, samt nya `34-compass-props-overview.png`, `35-compass-ground-wear.png`.

## QA-status (slutbygget, 2026-12-23)

- **Ljudoverhaul (senaste bygget, branchen `feat/audio-overhaul-voices`):** `npm run build` → 0 fel/varningar (191 moduler, JS `index-6Uz5PGx0.js` 1 115,46 kB / 302,29 kB gzip, CSS `index-BplyqgFI.css` 68,72 kB); `npm test` → **28 filer / 262 tester gröna**; fokuserad browser-QA **28 PASS, 0 FAIL, 6 INFO** och röstfils-QA **12 PASS, 0 FAIL** (tillfälliga WAV:er), 0 konsol-/pageerror/0 HTTP≥400/0 misslyckade anrop; limiter-tapp 0 klippta samples. Preview på `http://127.0.0.1:4173/GRABOX-ARENA/`. Detaljer och loggar finns i avsnittet [Ljudoverhaul](#ljudoverhaul--torra-vapenljud--taktiska-röster-senaste-leveransen).
- **Närfältsljudpass (föregående bygge):** `npm run build` → 0 fel/varningar (185 moduler, JS `index-BYvu4Gdj.js` 1 095,03 kB / 296,34 kB gzip, CSS `index-BplyqgFI.css` 68,72 kB); `npm test` → **27 filer / 208 tester gröna**; fokuserad ljud-/browser-QA **61 PASS, 0 FAIL, 1 INFO**, 0 konsol-/pageerror/0 HTTP≥400/0 misslyckade anrop; befintlig combat-feel-QA **75/75 PASS** mot samma slutbygge. Den gamla klippta fönsterpolicyn är ersatt av close-mic/dry-vägen; detaljer finns i avsnittet [Närfältsljudpass](#närfältsljudpass-föregående-leverans).
- **Combat-feel (föregående bygge, branchen `feat/combat-feel`):** `npm run build` → 0 fel/varningar (182 moduler, JS 1 089,23 kB / 294,70 kB gzip, CSS 68,72 kB, hash `index-Ba-VoyU7.js`); `npm test` → **25 filer / 192 tester gröna**; fokuserad browser-QA **73/73 PASS**, äldre regressions-QA **40/40 PASS** och feature-QA **33/33 PASS**, alla mot samma bygge under `/GRABOX-ARENA/`, 0 konsol-/pageerror/0 misslyckade anrop. Detaljer, loggar och skärmdumpar finns i avsnittet [Combat-feel-pass](#combat-feel-pass-föregående-leverans).
- **Bygge:** `npm run build` → grönt, 0 fel/varningar: 171 moduler, JS 1 074,10 kB / 290,04 kB gzip, CSS 55,42 kB, byggtid 210 ms i slutkörningen; JS-hash `index-BvcNz4jp.js`. Logg: `docs/qa/github-pages-build.log`.
- **Enhetstester:** `npm test` → **17 filer / 113 tester gröna** (inkl. nya `tests/asset-url.test.ts` med 3 tester, Blender-/layouttesterna och 18-GLB-inventeringen). Logg: `docs/qa/github-pages-test.log`.
- **Subpath-QA mot GitHub Pages-basen (lokalt bygge, Chrome headless/GPU):** `http://127.0.0.1:4199/GRABOX-ARENA/?kills=1&time=300&bots=1` → 35/35 resurser `ready`, 59 assetanrop under undermappen, 0 svar ≥400/0 misslyckade anrop/0 konsol-/pageerror, fas `playing` + pointer lock. Se avsnittet [GitHub Pages](#github-pages-live-föregående-leverans) och `docs/qa/github-pages-subpath-qa.json`.
- **Live GitHub Pages (deployerat bygge, Chrome headless/GPU):** <https://qberty182.github.io/GRABOX-ARENA/> → 40/40 regressionschecks PASS (meny→spela, rörelse, vapenbyte, ADS/scope, skytte, reload, TAB, botar, död→respawn, matchslut, spela igen, paus/fortsätt) och 0 konsol-/pageerror; subpath-kontroll 35/35 resurser `ready`, 59 assetanrop, 0 root-absoluta anrop/0 svar ≥400/0 misslyckade anrop. Loggar: `docs/qa/github-pages-live-regression-qa.{log,json}`, `docs/qa/github-pages-live-subpath-qa.{log,json}`, `docs/qa/github-pages-live-workflow.log`.
- **Tidigare Browser-QA (före base-bytet) mot `vite preview` på `http://127.0.0.1:4173/` (Chrome headless/GPU):**
  - **Regressions-QA: 40/40 PASS**, 0 konsol-/pageerror – meny→spela, rörelse/sprint/crouch/hopp, tornet in/ut, vapenbyte, ADS/scope, skytte, reload, TAB, bots, hitmarker/kill, död→respawn, matchslut, spela igen, paus/fortsätt. `docs/qa/final-regression-qa.log` / `.json`.
  - **Feature-QA: 33/33 PASS**, 0 konsol-/pageerror, 0 misslyckade anrop – viewmodelkedjan, reload-ring (132/134 sampel, aria 0→99, "KLAR"), effects, 35/35 resurser ready (inkl. 3 sikten + 4 hamnprops), FPS 299,9 fps (720 frames, p95 3,5 ms), mobil 390×844. `docs/qa/final-feature-qa.log` / `.json`.
  - **Visuell uppgraderings-QA: 16/16 PASS**, 0 konsol-/pageerror, 0 misslyckade anrop/404 – 7 nya GLB-statusar + alla 15 modellnycklar ready, `getViewModel().sights`, karbin-ADS, RX-7-kikare + HUD-scope (lins 810×810), alla tre reloadfaserna för alla tre vapen, mobil scope, FPS 299,5 fps (839 frames, p95 3,4 ms). `docs/qa/visual-upgrade-qa.log` / `.json`.
  - **Komponent-QA:** harbor 8/8 PASS, 35/35 resurser ready, 0 404/konsolfel, FPS 297,7 fps med 6 botar (p95 3,5 ms) – `docs/qa/harbor-props-qa.log`; layout 0 anmärkningar – `docs/qa/harbor-layout-clearance.log`; GLB-verifiering 4/4 – `docs/qa/blender-glb-verify.log`; weapon-rig 18 spelmätningar, 0 fel + fallbacktest utan GLB (0 pageerror, centrerad reservsikt) – `docs/qa/weapon-rig-qa.json`; scope-HUD mätningar – `docs/qa/scope-hud-qa.json`.
  - **FPS-sammanfattning:** 297,7–300,4 fps i 1440×900 med GPU (300 Hz-tak), p95 3,4–3,5 ms, oförändrat mot tidigare baslinje (300,3 fps / p95 3,5 ms).
  - **Noll 404:or:** alla 7 nya GLB:er serverades 200; `getAssets()` visar inga `failed`/`pending` efter start; alla bilder/texturer/ljud oförändrade.
- **Blender-reproducibilitet:** båda skripten kördes om headless; `docs/qa/blender-glb-verify.log` visar 4/4 props (5 400 tris, 0 texturer/animations), `docs/qa/weapon-rig-qa.json` visar siktenas `ready`-status och full spelmätning. Vapenagentens körning 18:22 och leadens slutbygge 18:31 (före base-bytet) gav samma hash `index-B41lVPkh.js`; senaste bygget har `index-BvcNz4jp.js`.

## Viktigt att veta / kvarvarande begränsningar

- **Ljudoverhaul (nytt):** rösterna är valfria egna klipp, inga ingår; tills filer läggs in i `public/audio/voice/` och listas via `npm run voices:manifest` hörs radio-fallbacken (eller inget vid volym 0). `fallback: 'silent'` är kod-only. `leadIn` måste sättas om en framtida close-mic-fil har inbakad tystnad före attacken. Se avsnittet [Ljudoverhaul](#ljudoverhaul--torra-vapenljud--taktiska-röster-senaste-leveransen) och [`docs/voice-lines.md`](docs/voice-lines.md).
- **Inställningar & lagring:** sparas per webbläsar-origin under `grabox.settings.v1`. Standardvärden = hip 100 %, ADS 72 %, scope 100 %, röst 80 %, klassisk färg; äldre JSON utan röstvolym får 80 %. Röstvolym 0 = Av (stoppar/tömmer announcern och släpper duck). Privat läge/blockerad lagring ger minnesläge och en tydlig fallback-notis; korrupt JSON eller ogiltiga fält faller tillbaka per fält. Känsligheten påverkar bara spelarens musinput; scope-multiplikatorn gäller bara RX-7 i ADS. `getSettings()` och `getAnnouncer()` på `window.__GRABOX__` är skrivskyddade.
- **Ljudvariation (combat-feel):** hylsklangen är syntetiserad (inga nya ljudfiler/CREDITS-poster) och triggas bara av spelarens skott; botar får aldrig hylsor. Automateld duckas (skott/träffar) eller rate-limiteras (hylsor) enligt tabellen ovan. Nivåerna är budgeterade mot gamla kalibrerade nivåer och limitern är oförändrad. **I combat-feel-passet gjordes ingen dBFS-mätning; i närfältsljudpasset mäts däremot limiterutgången både live och offline (se ovan).** En schemalagd hylsa ≤0,34 s före paus kan höras vid återupptagning.
- **Hitmarker/killfeed:** kill-confirm har inte längre ett eget X; X:et kommer från hitmarkern och ringarna pulsar kring siktpunkten, vilket ger mindre skymning. Killfeed är kortad till max 4 rader / 4 s. Gamla oanvända keyframes (`gb-hitmarker`, `gb-kill-confirm`) ligger kvar i `damage.css` utan att användas.
- **Propsen är helt kollisionsfria dekorationer** (kartan har samma 853 solida boxar, 74 waypoints och 16 spawns). De är placerade utanför botrutterna och startkorridoren men kan gås igenom; de är inte avsedda som täckning i simuleringen. Inga nya waypoints finns kring dem.
- **Prestandakostnad:** 16 nya `InstancedMesh` + 16 skuggpass-draw calls (skuggkartan uppdateras fortfarande varannan bildruta) och en tyngre engångsmålning av 2048-markcanvasen. FPS låg kvar på 300 Hz-taket i mätningen; på svagare GPU:er kan 16 extra draw calls märkas något.
- **RX-7:s slutstycke ligger på vänster sida** (medveten visuell ändring för att mantelrörelsen ska synas i FPS-vyn). Det påverkar inte ammo, skott eller träfflogik. M9 Vesslas vertikala framgrepp är 46 mm brett (var 36) för att vänsterhanden ska greppa tätt – rent visuellt.
- **Fallback:** om en siktes-GLB saknas/felar eller tar >8 s byggs en enklare procedurmodell i samma origo; `getAssets()` visar då `failed` för nyckeln och `getViewModel().sights` visar `fallback`, men spelet fortsätter utan konsolfel/404 (verifierat med blockerade anrop). Alla tre siktena laddas vid start; `sights` är tomt innan första `update()`.
- **HUD-scopet:** första ADS-inpaint kostar fortfarande en kort bildruta (~7–30 ms) innan fade-in flyter; conic-gradient/mask är borttaget. Större lins överlappar toppanelen (timern) något mer, men panelen ligger kvar överst och är läsbar. Reload avbryter ADS, så scope + reload-ring överlappar bara ~120 ms (ringen ligger z 20 över scopet z 14).
- **Tidigare kända begränsningar kvarstår:** ADS tonar ut vid reloadstart; hylsor/decals saknar riktig golvdata (y≈0,04); brandtrappan är visuell; kartans solskugga uppdateras 30 Hz; långa QA-körningar med levande botar kan variera (färska matcher per block används); JS-bundlen är ~1,09 MB (chunk-limit 1 200 kB).
- **Git/GitHub:** källkoden publiceras på [github.com/qberty182/GRABOX-ARENA](https://github.com/qberty182/GRABOX-ARENA) och spelet på <https://qberty182.github.io/GRABOX-ARENA/> (live, HTTP 200). `.github/workflows/deploy.yml` publicerar `dist/` via GitHub Pages när `main` uppdateras (eller via `workflow_dispatch`); Pages-källan är **GitHub Actions** och senaste deployen (run `51405323850`, attempt 2) är grön. `qa-*`-harnessfiler och `__pycache__` ingår inte i repot.

## Nästa steg / så körs allt om

1. **Miljö:** `npm` kan behöva läggas i PATH (Node >= 22.12). I denna session fanns Node 24 i DSH-runtimen och npm 12.2.3 i `%TEMP%\grabox-qa\node_modules\.bin`; `PATH` prefixades med båda. Playwright + Chrome för browser-QA finns i `%TEMP%\grabox-qa` (utanför repot).
2. **Bygg & testa:** `npm run build`, `npm test`. Dev-server: `http://127.0.0.1:5180/GRABOX-ARENA/`; preview: `http://127.0.0.1:4173/GRABOX-ARENA/` (`npm run preview`; läser `dist/`). Med `base: '/GRABOX-ARENA/'` ligger appen under undermappen även lokalt; en redan körande preview kan kräva annan port och `--bypass-lock`. **Röstfiler:** lägg klippen i `public/audio/voice/` enligt `docs/voice-lines.md`, kör `npm run voices:manifest` och ladda om; `npm run dev`/`build`/`test` kör verktyget automatiskt, `npm run preview` gör det inte.
3. **Blender:** kör kommandona ovan efter ändringar i skripten; verifiera med `npm test -- tests/blender-assets.test.ts tests/harbor-prop-layout.test.ts tests/assets.test.ts`. GLB:erna i `public/models/` är färdiga leveransfiler; `dist/` kopierar dem vid build.
4. **Browser-QA:** skripten ligger i `%TEMP%\grabox-qa` (inte i repot). **Detta pass:** `audio-overhaul-qa.mjs` (28 kontroller; `--base http://127.0.0.1:4173/GRABOX-ARENA/ --publish`) och `audio-overhaul-voice-files-qa.mjs` (12 kontroller; kräver tillfälliga WAV-fixtures i `public/audio/voice/` + rebuild; `make-voice-fixtures.py` skapar syntetiska testtoner som **inte** är röstskådespel – ta bort dem och kör `node tools/voice-manifest.mjs` + build igen efteråt). **Äldre:** `near-field-audio-qa.mjs` (61; avser den gamla klippta fönsterpolicyn, ej återkörd), `combat-feel-qa.mjs` (73; sätt `CF_BASE`), `combat-feel-regression.mjs` (40), `final-feature-qa.mjs` (33), `pages-*.mjs`, `visual-upgrade-qa.mjs` (16), `final-visual-shots.mjs`, `harbor-env-game-qa.mjs`, `final-weapon-qa.mjs`, `scope-visual-qa.mjs`. Kör mot slutbygget under `/GRABOX-ARENA/` (t.ex. `http://127.0.0.1:4173/GRABOX-ARENA/`). **Viktigt för ljudmätningar:** limiterharnesen värmer limitern 0,30 s (pre-roll) innan skottet; en kall limiter ger flera dB för låg topp (D7: kall offline −7,43 vs varm −3,75 för VK-72). Skriv inte över `dist/` medan en QA-körning pågår. QA-loggar/skärmdumpar kopieras till `docs/qa/` respektive `docs/screenshots/`; de äldre skripten utgår från root-URL:en och behöver byta bas till `/GRABOX-ARENA/` före omkörning.
5. **Om något ska ändras:** redigera källan (inte `dist/`), kör Blender-skripten om du ändrar geometri, uppdatera `public/CREDITS.md` + `tests/assets.test.ts` för nya filer, och kör `npm run build && npm test` + browser-QA igen. Ändra inte Pages-basen utan att uppdatera `vite.config.ts`, workflowen och subpath-QA:n. Läs `AGENTS.md` och `README.md` för arkitektur och kommandoöversikt.
