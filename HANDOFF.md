# HANDOFF — GRÅBOX

**Status:** Klart, publicerat och liveverifierat. Senaste leverans: **GitHub Pages-deploy i undermappen** – Vite-base `/GRABOX-ARENA/`, `BASE_URL`-baserad asset-helper och GitHub Actions-workflow för Pages. Spelet ligger nu live på <https://qberty182.github.io/GRABOX-ARENA/>. Tidigare leverans: visuellt lyft med Blender-pipeline (sikten, armar/handskar, HUD-scope och hamnprops).  
**Projekt:** GRÅBOX · **GitHub:** [qberty182/GRABOX-ARENA](https://github.com/qberty182/GRABOX-ARENA) · **Datum:** 2026-12-23  
**Bygge/QA:** `npm run build` 0 fel/varningar · `npm test` 17 filer / 113 tester gröna · **live mot <https://qberty182.github.io/GRABOX-ARENA/>: 40/40 regressions-QA PASS**, 35/35 resurser ready, 59 assetanrop + favicon/script/CSS under undermappen, 0 misslyckade anrop/404, 0 konsol-/pageerror; GitHub Actions Build + Deploy gröna · Subpath-QA lokalt mot `vite preview`: 35/35 ready och 0 fel · Tidigare lokal Browser-QA: 40/40 regression + 33/33 feature + 16/16 visuell uppgradering.

## GitHub Pages (senaste leveransen)

- **Publik adress:** <https://qberty182.github.io/GRABOX-ARENA/> – live och verifierad 2026-12-23 (HTTP 200). `vite.config.ts` har `base: '/GRABOX-ARENA/'` (med avslutande slash), så Vite bygger script, CSS, favicon och alla publika resurser under repo-undermappen.
- **Publika assets:** `src/core/asset-url.ts` läser `import.meta.env.BASE_URL`, normaliserar avslutande slash och tar bort inledande `/` eller `./`. Alla laddningsställen använder helpern: `GLTFLoader` för utomhusprops, botar, hamnprops, sikten och vapenreserver; `fetch` för ljud; `TextureLoader` för yttexturer. `index.html` använder `%BASE_URL%favicon.svg`. Inga hårdkodade `/models/`, `/audio/` eller `/textures/`-sökvägar finns i runtime.
- **Workflow:** `.github/workflows/deploy.yml` körs vid push till `main` och `workflow_dispatch`. Byggjobbet: `actions/checkout@v7`, `actions/setup-node@v7` (Node 22, npm-cache), `actions/configure-pages@v5`, `npm ci`, `npm run build` och `actions/upload-pages-artifact@v3` med `path: ./dist`. Deployjobbet: `needs: build`, environment `github-pages`, `actions/deploy-pages@v4`. Rättigheter: `contents: read`, `pages: write`, `id-token: write`; concurrency-gruppen `pages` har `cancel-in-progress: false`.
- **Pages-inställning (klar 2026-12-23):** repot är offentligt och **Settings → Pages → Build and deployment → Source** är satt till **GitHub Actions**. `configure-pages@v5` aktiverar inte Pages själv med standard-`GITHUB_TOKEN`; första workflow-körningen (run `51405323850`, attempt 1) föll därför i steget *Configure Pages* med 404. Efter att källan valts kördes alla jobb om och attempt 2 gick igenom **Build** och **Deploy**. Framtida pushar till `main` och manuell `workflow_dispatch` deployar automatiskt. Om Pages någon gång stängs av måste Source väljas igen innan nästa deploy.
- **Lokalt:** dev `http://127.0.0.1:5180/GRABOX-ARENA/`, preview `http://127.0.0.1:4173/GRABOX-ARENA/` (appen ligger alltid under basen). `dist/` är gitignorerad och byggs av `npm run build`.
- **Verifierat lokalt (2026-12-23):** bygget gav `dist/index.html` med `/GRABOX-ARENA/assets/index-BvcNz4jp.js`, `/GRABOX-ARENA/assets/index-B3jv8tLN.css` och `/GRABOX-ARENA/favicon.svg`. Playwright mot `http://127.0.0.1:4199/GRABOX-ARENA/?kills=1&time=300&bots=1` (Chrome headless/GPU): 35/35 tillgångsstatusar `ready` (15 modellnycklar, 15 ljudgrupper/29 filer, 5 texturutppsättningar/15 JPG), 59 publika assetanrop (15 GLB + 29 ljud + 15 texturer), samtliga under `/GRABOX-ARENA/`; 0 svar ≥400, 0 misslyckade anrop, 0 konsol-/pageerror, fas `playing` och pointer lock på `#viewport`. Statisk kontroll av JS/CSS/HTML i `dist/` (utan source maps): 0 root-absoluta `/models/`, `/audio/` eller `/textures/`-strängar; 18 GLB, 29 ljud och 15 texturer kopierade till `dist/`. Loggar: [`docs/qa/github-pages-subpath-qa.json`](docs/qa/github-pages-subpath-qa.json), [`docs/qa/github-pages-static-verify.log`](docs/qa/github-pages-static-verify.log), [`docs/qa/github-pages-build.log`](docs/qa/github-pages-build.log), [`docs/qa/github-pages-test.log`](docs/qa/github-pages-test.log).
- **Verifierat live efter deploy (2026-12-23):** workflow-körning [`51405323850`](https://github.com/qberty182/GRABOX-ARENA/actions/runs/51405323850) attempt 2 gav `completed/success` för både **Build** (Configure Pages, `npm ci`, `npm run build`, Upload Pages artifact) och **Deploy**. Deployment `8799868554` mot environment `github-pages` fick `success` med `environment_url` <https://qberty182.github.io/GRABOX-ARENA/>. `GET /GRABOX-ARENA/` svarar **HTTP 200** (HTML med script, CSS och favicon under `/GRABOX-ARENA/`) och `favicon.svg` svarar 200. Playwright/Chrome (headless, GPU) mot den publika adressen: **40/40 regressionschecks PASS**, 0 konsol-/pageerror; subpath-kontroll: 35/35 tillgångsstatusar `ready`, 59 publika assetanrop (15 GLB + 29 ljud + 15 texturer), 0 root-absoluta anrop, 0 svar ≥400, 0 misslyckade anrop, fas `playing` med pointer lock. Loggar: [`docs/qa/github-pages-live-workflow.log`](docs/qa/github-pages-live-workflow.log), [`docs/qa/github-pages-live-regression-qa.log`](docs/qa/github-pages-live-regression-qa.log), [`docs/qa/github-pages-live-regression-qa.json`](docs/qa/github-pages-live-regression-qa.json), [`docs/qa/github-pages-live-subpath-qa.log`](docs/qa/github-pages-live-subpath-qa.log), [`docs/qa/github-pages-live-subpath-qa.json`](docs/qa/github-pages-live-subpath-qa.json).

## Läge

- Fullt spelbar Deathmatch-FPS (Vite + TypeScript + Three.js) med svensk UI. Hamnfront 01: tre vapen, sex botar, 25 kills / 10:00. Kartans 2 749 boxar/853 solida, 74 waypoints och 16 spawns är oförändrade.
- **Sikten:** VK-72:s bakre ghost-ring och främre korn samt RX-7:s kikarsikte är nu **Blender-GLB:er** i `public/models/weapons/` (3 st, 34 772 tris / 882 kB totalt). De laddas asynkront med `GLTFLoader` via `src/render/viewmodel-sights.ts`, rapporterar `model:viewmodel-sight:*` till `getAssets()` och monteras på siktlinjen. Procedurgeometrin för de gamla siktena är borttagen; en liten reserv byggs bara om en GLB saknas/felar eller tar >8 s.
- **Förstapersonsarmar & omladdning:** fingertoppar/tummar är rundade kapslar med sfäriska leder (`softRod` i `viewmodel-kit.ts`), handflator/knogskydd/ärmar är mjukare, och vänsterhanden följer magasinets rotation + translation under hela magasin ut/in. VK-72:s vänsterhand trycker tätare mot framstocken; karbin/SMG greppar laddhandtaget uppifrån vid rack. RX-7:s slutstycke ligger på **vänster sida** så att mantelrörelsen syns i FPS-kameran (visuell designändring; påverkar inte ammo/träfflogik).
- **RX-7 HUD-scope:** ny DOM-reticle i `scope-reticle.ts` + omskriven `scope.css`; lins 810×810 px @1440×900 (tidigare 738), mjuk yttre falloff (max alpha 0,90 istället för 0,985), tunn metallisk ring, 1 px duplex-hårkors, tick + två nivåer mil-dots, orange mittpunkt, 190 ms fade-in. Inga `filter`/`backdrop-filter`; glansringen är fyra border-bågar efter prestandafix (första ADS-inpaint 7–30 ms istället för 120–153 ms).
- **Hamnfront 01:** **28 nya Blenderprops** (5 korrugerade barriärer, 10 trälådor varav 2 staplade par, 8 kabeltrummor, 5 skrot-/bråtehögar) kring torget/kompassrosen. Instansierade i 16 `InstancedMesh` (4 materialdelar × 4 typer). Marken kring kompassrosen har slitna gångstråk, blek gammal målning, sprickor, oljespill och patina; kontaktskuggorna är två instansierade lager (75 kärnor + 32 mjuka penumbror). Inga nya ljus, ingen tätare skuggkarta; FPS oförändrad vid 300 Hz-taket.
- **Övrigt bevarat:** ledad modulär arm-/vapenrigg, reload-ring med procent/KLAR, hylsor/decals/spår, 73 Quaternius-props, Poly Haven-texturer, 29 CC0-ljudfiler och alla tidigare tester.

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

- **Bygge:** `npm run build` → grönt, 0 fel/varningar: 171 moduler, JS 1 074,10 kB / 290,04 kB gzip, CSS 55,42 kB, byggtid 210 ms i slutkörningen; JS-hash `index-BvcNz4jp.js`. Logg: `docs/qa/github-pages-build.log`.
- **Enhetstester:** `npm test` → **17 filer / 113 tester gröna** (inkl. nya `tests/asset-url.test.ts` med 3 tester, Blender-/layouttesterna och 18-GLB-inventeringen). Logg: `docs/qa/github-pages-test.log`.
- **Subpath-QA mot GitHub Pages-basen (lokalt bygge, Chrome headless/GPU):** `http://127.0.0.1:4199/GRABOX-ARENA/?kills=1&time=300&bots=1` → 35/35 resurser `ready`, 59 assetanrop under undermappen, 0 svar ≥400/0 misslyckade anrop/0 konsol-/pageerror, fas `playing` + pointer lock. Se avsnittet [GitHub Pages](#github-pages-senaste-leveransen) och `docs/qa/github-pages-subpath-qa.json`.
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

- **Propsen är helt kollisionsfria dekorationer** (kartan har samma 853 solida boxar, 74 waypoints och 16 spawns). De är placerade utanför botrutterna och startkorridoren men kan gås igenom; de är inte avsedda som täckning i simuleringen. Inga nya waypoints finns kring dem.
- **Prestandakostnad:** 16 nya `InstancedMesh` + 16 skuggpass-draw calls (skuggkartan uppdateras fortfarande varannan bildruta) och en tyngre engångsmålning av 2048-markcanvasen. FPS låg kvar på 300 Hz-taket i mätningen; på svagare GPU:er kan 16 extra draw calls märkas något.
- **RX-7:s slutstycke ligger på vänster sida** (medveten visuell ändring för att mantelrörelsen ska synas i FPS-vyn). Det påverkar inte ammo, skott eller träfflogik. M9 Vesslas vertikala framgrepp är 46 mm brett (var 36) för att vänsterhanden ska greppa tätt – rent visuellt.
- **Fallback:** om en siktes-GLB saknas/felar eller tar >8 s byggs en enklare procedurmodell i samma origo; `getAssets()` visar då `failed` för nyckeln och `getViewModel().sights` visar `fallback`, men spelet fortsätter utan konsolfel/404 (verifierat med blockerade anrop). Alla tre siktena laddas vid start; `sights` är tomt innan första `update()`.
- **HUD-scopet:** första ADS-inpaint kostar fortfarande en kort bildruta (~7–30 ms) innan fade-in flyter; conic-gradient/mask är borttaget. Större lins överlappar toppanelen (timern) något mer, men panelen ligger kvar överst och är läsbar. Reload avbryter ADS, så scope + reload-ring överlappar bara ~120 ms (ringen ligger z 20 över scopet z 14).
- **Tidigare kända begränsningar kvarstår:** ADS tonar ut vid reloadstart; hylsor/decals saknar riktig golvdata (y≈0,04); brandtrappan är visuell; kartans solskugga uppdateras 30 Hz; långa QA-körningar med levande botar kan variera (färska matcher per block används); JS-bundlen är ~1,07 MB (chunk-limit 1 200 kB).
- **Git/GitHub:** källkoden publiceras på [github.com/qberty182/GRABOX-ARENA](https://github.com/qberty182/GRABOX-ARENA) och spelet på <https://qberty182.github.io/GRABOX-ARENA/> (live, HTTP 200). `.github/workflows/deploy.yml` publicerar `dist/` via GitHub Pages när `main` uppdateras (eller via `workflow_dispatch`); Pages-källan är **GitHub Actions** och senaste deployen (run `51405323850`, attempt 2) är grön. `qa-*`-harnessfiler och `__pycache__` ingår inte i repot.

## Nästa steg / så körs allt om

1. **Miljö:** `npm` kan behöva läggas i PATH (Node >= 22.12). Playwright + Chrome för browser-QA finns i `%TEMP%\grabox-qa` (utanför repot).
2. **Bygg & testa:** `npm run build`, `npm test`. Dev-server: `http://127.0.0.1:5180/GRABOX-ARENA/`; preview: `http://127.0.0.1:4173/GRABOX-ARENA/` (`npm run preview`; läser `dist/`). Med `base: '/GRABOX-ARENA/'` ligger appen under undermappen även lokalt; en redan körande preview kan kräva annan port och `--bypass-lock`.
3. **Blender:** kör kommandona ovan efter ändringar i skripten; verifiera med `npm test -- tests/blender-assets.test.ts tests/harbor-prop-layout.test.ts tests/assets.test.ts`. GLB:erna i `public/models/` är färdiga leveransfiler; `dist/` kopierar dem vid build.
4. **Browser-QA:** skripten ligger i `%TEMP%\grabox-qa` (inte i repot): `pages-subpath-smoke.mjs` (subpath/asset-kontroll lokalt), `pages-live-smoke.mjs` och `pages-live-regression.mjs` (samma kontroller mot den publika adressen), `final-regression-qa.mjs` (40), `final-feature-qa.mjs` (33), `visual-upgrade-qa.mjs` (16 + skärmdumpar), `final-visual-shots.mjs` (hero-bilder), `harbor-env-game-qa.mjs`, `final-weapon-qa.mjs`, `scope-visual-qa.mjs`. Kör mot slutbygget under `/GRABOX-ARENA/` (t.ex. `http://127.0.0.1:4173/GRABOX-ARENA/` eller port 4199 med `--bypass-lock`). QA-loggar/skärmdumpar kopieras till `docs/qa/` respektive `docs/screenshots/`; de äldre skripten utgår från root-URL:en och behöver byta bas till `/GRABOX-ARENA/` före omkörning.
5. **Om något ska ändras:** redigera källan (inte `dist/`), kör Blender-skripten om du ändrar geometri, uppdatera `public/CREDITS.md` + `tests/assets.test.ts` för nya filer, och kör `npm run build && npm test` + browser-QA igen. Ändra inte Pages-basen utan att uppdatera `vite.config.ts`, workflowen och subpath-QA:n. Läs `AGENTS.md` och `README.md` för arkitektur och kommandoöversikt.
