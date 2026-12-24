# GRÅBOX — Deathmatch på Harborfront 01

En webbläsarbaserad förstapersonsskjutare i Call of Duty-anda, byggd från grunden med **Vite + TypeScript + Three.js**. Du möter sex botar i en mulen nordisk hamn i november: rör dig tight, sikta med ADS, byt mellan tre vapen och var först till 25 kills – eller led när 10:00 rinner ut.

Kartan, byggnaderna, trapporna, fordonen och den ledade förstapersonsriggen byggs i TypeScript. Botar, utomhusprops, de flesta ljudeffekter och yttexturer är **riktiga CC0-tillgångar** som laddas asynkront från `public/`; dessutom finns nio engelska announcer-röster och nio torra vapenskott (varav en fast tagning per vapen är aktiv) **genererade med ElevenLabs** (inte CC0 – se credits). De tre CC0-vapnen finns kvar som statiska reservmodeller eftersom originalen saknar separata magasin/slutstycken och animationer. Siktena till VK-72 och RX-7 samt en serie detaljerade hamnprops är **egenproducerade CC0-modeller som genereras och exporteras i Blender** med skripten i `tools/`. Se [`public/CREDITS.md`](public/CREDITS.md) och avsnittet [Tillgångar och ljud](#tillgångar-och-ljud).

> **Språk:** all text som spelaren ser är på engelska – meny, HUD, felmeddelanden, vapen- och botnamn samt skyltar och målad text i spelvärlden. Varumärket `GRÅBOX` behålls som egennamn. Regeln är bindande i [`AGENTS.md`](AGENTS.md) och bevakas av [`tests/english-copy.test.ts`](tests/english-copy.test.ts). Utvecklardokumentationen är fortfarande på svenska; historiska avsnitt kan nämna de tidigare svenska etiketterna och den tidigare kartbenämningen Hamnfront 01.

## Skärmdumpar

| Startskärm | I spel – Hamnfront 01 |
| --- | --- |
| ![Startskärmen för GRÅBOX](docs/screenshots/01-start.png) | ![Deathmatch i Hamnfront 01](docs/screenshots/02-gameplay.png) |

| RX-7 Marksman med kikarsikte | Tab-scoreboard |
| --- | --- |
| ![RX-7 i ADS med scope-overlay](docs/screenshots/03-marksman-scope.png) | ![Poängtavla med spelare och botar](docs/screenshots/04-scoreboard.png) |

| Slutskärm med resultat | Pausskärm |
| --- | --- |
| ![Slutskärmen efter vinst](docs/screenshots/05-end-screen.png) | ![Pausskärmen](docs/screenshots/06-paused.png) |

| Lotsutkiken från torget | Träff- och killbekräftelse |
| --- | --- |
| ![Lotsutkiken från torget](docs/screenshots/07-tower-inside.png) | ![Hitmarker och ELIMINERAD-bekräftelse](docs/screenshots/10-kill-confirm.png) |

| Mobil meny (390×844) | Mobil HUD |
| --- | --- |
| ![Mobilmenyn](docs/screenshots/08-mobile-menu.png) | ![Mobil HUD](docs/screenshots/09-mobile-hud.png) |

### Förstapersonsrigg, omladdning och stridseffekter

| Ledade armar, vapen och animationer (kontaktblad) | Hylsor, mynningsflamma och skottspår |
| --- | --- |
| ![VK-72 Karbin, M9 Vessla och RX-7 Marksman i höftläge, ADS, kikarsikte och omladdning](docs/screenshots/11-viewmodels.jpg) | ![Eld, mynningsflamma och utkastade mässingshylsor](docs/screenshots/19-fire-casings.png) |

| Omladdning – magasin ut, ring 18 % | Omladdning – mantel/slutstycke, ring 87 % |
| --- | --- |
| ![Vänsterhanden drar ut magasinet medan reload-ringen fylls](docs/screenshots/16-reload-mag-out.png) | ![Vänsterhanden drar manteln bakåt, ringen nästan full](docs/screenshots/17-reload-rack.png) |

| Omladdning – nytt magasin på väg in, ring 66 % | M9 Vessla i ADS |
| --- | --- |
| ![Vänsterhanden bär in det nya magasinet med orange bottenplatta](docs/screenshots/16b-reload-mag-in.png) | ![M9 Vessla med reflexsikte i ADS](docs/screenshots/21b-smg-ads.png) |

| Karbin-ADS – siktet i mitten, armarna ur vägen | Marksman-omladdning |
| --- | --- |
| ![Karbin i ADS med järnsikte och ren siktlinje](docs/screenshots/20-carbine-ads.png) | ![RX-7 Marksman laddar om med scope och reload-ring](docs/screenshots/23-marksman-reload.png) |

### Hamnfront 01 – kompassrosen och de nya Blender-propsen

| Kompassrosen med nya barriärer, lådor, kabeltrummor och skrothögar | Slitna marklinjer, olja och barriärer vid caféet |
| --- | --- |
| ![Översikt över kompassrosen med 28 nya Blenderprops och mjukare kontaktskuggor](docs/screenshots/34-compass-props-overview.png) | ![Nötta gångstråk, oljefläckar och korrugerade barriärer kring torget](docs/screenshots/35-compass-ground-wear.png) |

### Hamnfront 01 – nya vyer

| Kajhotellet från söder | Norra kajen |
| --- | --- |
| ![Kajhotellet med balkonger, brandtrappa och fönsterkarmar](docs/screenshots/24-world-hotel.png) | ![Norra kajen med kajbräda, lyktor och utsikt](docs/screenshots/25-world-quay.png) |

| Brandtrappa och balkonger | Utbränd bil vid östra gatan |
| --- | --- |
| ![Hotellets brandtrappa, landningar och blomlådor](docs/screenshots/26-world-fire-escape.png) | ![Utbränd bil med öppet motorrum vid östra gatan](docs/screenshots/27-world-burnt-car.png) |

| Innergård med kiosk, bänk och plantering | Östra gatan med trottoar, övergångsställe och lyktor |
| --- | --- |
| ![Innergård med kiosk, bänk, plantering och skylt](docs/screenshots/28-world-courtyard.png) | ![Östra gatan med trottoar, övergångsställe, lyktor och kablar](docs/screenshots/30-world-east-street.png) |

| Marknad och uteservering | Stadsporten mot kajen |
| --- | --- |
| ![Marknadsstånd, uteservering och vimplar på torget](docs/screenshots/31-world-market.png) | ![Stadsporten och vimplar mot kajen](docs/screenshots/32-world-gate.png) |

Bilderna 01–10 och 15–23 är tagna mot det byggda spelet i Chrome (1440×900 respektive 390×844); 16, 16b, 17, 18 och 23 visar den nya omladdningen och reload-ringen mitt i förloppet. Bild 24–35 är tagna i världens QA-läge utan HUD mot samma bygge (1440×900). Kontaktbladet 11 visar den nya ledade vapenriggen med Blender-siktena, mjukare handskar och de nya hamnpropsen i bakgrunden; 12 är en isolerad SWAT-bot-QA från asset-uppgraderingen.

## Kom igång

Krav: **Node.js 22.12 eller nyare** (utvecklat och verifierat med Node 24).

Spelet är live på **https://qberty182.github.io/GRABOX-ARENA/** via GitHub Pages (deployerat och liveverifierat 2026-12-23). Vite `base` är `/GRABOX-ARENA/`, så både byggda och lokala adresser ligger under den sökvägen.

```bash
npm install
npm run dev       # http://127.0.0.1:5180/GRABOX-ARENA/
npm run build     # typkontroll + produktionsbygge i dist/
npm run preview   # http://127.0.0.1:4173/GRABOX-ARENA/
npm test          # enhets- och invarianttester
npm run voices:manifest  # skannar public/audio/voice och uppdaterar manifest.json
```

### ElevenLabs-ljudpaket (engelska röster + torra vapenskott)

Nio engelska announcer-repliker och nio torra vapen-SFX (tre per vapen på disk; en fast per vapen laddas)
genereras med ElevenLabs via `tools/fetch-elevenlabs.mjs`. Verktyget läser
`ELEVENLABS_API_KEY` från reporotens `.env` (gitignorerad; aldrig hårdkodad eller
utskriven) och använder Node-beroendet `@elevenlabs/elevenlabs-js`. Det skriver
bara i `public/audio/voice/` och `public/audio/weapons/`, uppdaterar
röstmanifestet och hoppar över filer som redan finns (`--force` skriver över).
Läs [`docs/voice-lines.md`](docs/voice-lines.md) och
[`docs/credits-audio.md`](docs/credits-audio.md) innan du kör.

```bash
node tools/fetch-elevenlabs.mjs --dry-run     # plan + teckenåtgång, inga API-anrop
node tools/fetch-elevenlabs.mjs               # genererar det som saknas
node tools/fetch-elevenlabs.mjs --only tts    # bara rösterna
node tools/fetch-elevenlabs.mjs --only sfx    # bara vapenljuden
node tools/fetch-elevenlabs.mjs --force       # skriv över befintliga filer
```

Den begärda rösten **Jacob L. – Military & Tactical Commander**
(`qQ6yw8h6WDUGtFoZPHRq`) är en Voice Library-röst; kontots gratisplan får `402
paid_plan_required` via API. De incheckade filerna är därför genererade med
premade-fallbacken **Adam – Dominant, Firm** (`pNInz6obpgDQGcFmaJgB`) via
`--fallback-voice pNInz6obpgDQGcFmaJgB`. Efter uppgradering: kör
`node tools/fetch-elevenlabs.mjs --only tts --force` (utan fallback-flaggan) så
ersätts alla nio med den begärda rösten. Verktyget loggar total teckenåtgång för
TTS (169 tecken för hela paketet) och kan skriva en JSON-rapport med
`--report <path>`.

### Publicering (GitHub Pages)

Push till `main` eller en manuell `workflow_dispatch` kör [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): `npm ci`, `npm run build`, `actions/upload-pages-artifact@v3` av `./dist` och `actions/deploy-pages@v4`. Under **Settings → Pages → Build and deployment** är **Source** satt till **GitHub Actions**, och senaste körningen (run `51405323850`, attempt 2) gick igenom både **Build** och **Deploy**. `configure-pages@v5` aktiverar inte Pages själv med standard-`GITHUB_TOKEN`; den första körningen föll därför i *Configure Pages* tills källan valdes. Publika resurser laddas via `assetUrl()` i `src/core/asset-url.ts`, som följer `import.meta.env.BASE_URL`; faviconen använder `%BASE_URL%` i `index.html`.

### Blender-pipeline (headless)

Siktesmodellerna och hamnpropsen är rena `.glb`-filer i `public/models/` – inga
base64-data i TypeScript. De genereras med `bpy` i Blender 5.3.1. Kontrollera
sökvägen till `blender.exe` (här `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`)
och kör från reporoten:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --python tools/blender_weapon_sights.py
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --python tools/generate_harbor_props.py
```

Det första skriptet exporterar `vk72-rear-sight.glb`, `vk72-front-sight.glb` och
`rx7-scope.glb`; det andra exporterar `corrugated-barrier.glb`,
`supply-crate.glb`, `cable-drum.glb` och `scrap-pile.glb`. Skripten är
deterministiska, bevelar kanterna och skriver ut triangelantal, mått, material
och bounding box efter export. `tools/blender_harbor_common.py` är delad
mesh-/materialhjälp. Se [`HANDOFF.md`](HANDOFF.md) för detaljer och QA.

Klicka **Play** (eller aktivera knappen med tangentbordet) för att låsa muspekaren och starta matchen. Esc släpper muspekaren och pausar.

## Styrning

| Inmatning | Åtgärd |
| --- | --- |
| `W` `A` `S` `D` / piltangenter | Rörelse |
| Mus | Sikta (yaw/pitch; känsligheten styrs av inställningarna för hipfire, ADS och RX-7-scope) |
| Vänster musknapp | Skjut (helautomatiskt på karbin/SMG, enkelskott på marksman) |
| Höger musknapp (håll) | ADS – mjuk zoom, tätare spridning, lägre gångfart, crosshair dold |
| `R` | Manuell omladdning (automatisk omladdning sker också när magasinet tar slut och reserv finns) |
| `1` `2` `3` / scrollhjul | Byt vapen: VK-72 Carbine / M9 Weasel / RX-7 Marksman |
| `Shift` (håll, framåt) | Sprint – snabb vapensänkning, kameratilt och lite vidare FOV |
| `C` / `Ctrl` (håll) | Crouch – lägre kamera och kollisionsbox, långsammare gång, tätare spridning |
| `Space` | Hoppa (coyote time och buffrat hopp) |
| `Tab` (håll) | Poängtavla (släpper inte muspekaren) |
| `Esc` | Pausa och släpp muspekaren |

I meny, paus och slutskärm fungerar `Enter`/`Space` på fokuserad knapp och `Tab` håller fokus inom överlägget. Under spelet går det att gå uppför trapporna i Kajhotellet, Varvsverkstaden och Strandpaviljongen utan att hoppa. Dörrar och fönster är verkliga öppningar i kollisionen – man kan både gå, se och skjuta genom dem.

### Inställningar

Inställningspanelen finns i startmenyn och pausmenyn (samma nod flyttas mellan vyerna) och innehåller fyra reglage, fem riktmedelsfärger och **Återställ standard**:

| Inställning | Intervall | Standard | Effekt |
| --- | --- | --- | --- |
| Hipfire-känslighet | 30–250 % | 100 % | Musfaktor i höftläge |
| ADS-känslighet | 20–200 % | 72 % | Egen musfaktor i ADS (karbin/SMG) |
| Kikarsikte (scope-multiplikator) | 50–150 % | 100 % | Extra faktor ovanpå ADS-känsligheten, endast RX-7 i ADS |
| Röst-/Announcer-volym | 0–100 % (steg 5 %) | 80 % | Taktiska röst-callouts; **0 % = Av** (tystnar och duckar inte) |
| Riktmedelsfärg | Klassisk / Grön / Bärnsten / Cyan / Magenta | Klassisk | Färg på crosshair (streck + mittprick) och RX-7-scopets hårkors, tick, mil-dots och mittprick |

Ändringar gäller omedelbart (även mitt i en paus) och sparas lokalt under `localStorage`-nyckeln `grabox.settings.v1`. Standardvärdena motsvarar den tidigare känslan (hip 1,0, ADS 0,72 – faktorn appliceras exakt en gång – och röst 0,8); äldre sparade inställningar utan röstvolym får 0,8. Inläsningen är defensiv: korrupt JSON eller ogiltiga fält faller tillbaka på standard/clamp, och om lagringen är blockerad (t.ex. privat läge) fortsätter spelet i minnesläge med en tydlig notis i panelen. `window.__GRABOX__.getSettings()` ger en skrivskyddad kopia för QA; `getAnnouncer()` visar röstkön, volym, laddade klipp och fallback.

## Vapen och strid

All balans ligger i [`src/data/weapons.ts`](src/data/weapons.ts). Vapnen har egna modeller, ljud, rekyl, kick, spridningskurvor och skadefalloff.

| Vapen | Roll | Skada (kropp / huvud) | Eldhastighet | Magasin / reserv | Laddtid | ADS-FOV | Karaktär |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **VK-72 Karbin** | Automatkarbin | 26 / 42,9 | 640 rpm, helauto | 30 / 120 | 2,05 s | 52° | Allround, stadig rekyl, falloff 34–72 m |
| **M9 Vessla** | Kulsprutepistol | 15,5 / 24,0 | 920 rpm, helauto | 32 / 160 | 1,70 s | 58° | Snabbast eld, ADS (0,12 s) och sprint (+6 %), falloff 14–38 m |
| **RX-7 Marksman** | Prickskyttegevär | 70 / 126 | 260 rpm, enkelskott | 8 / 32 | 2,55 s | 26° | Stark kikarzoom (HUD-scope), stor rekyl; 1 skott i huvudet |

### Förstapersonsrigg och animationer

Förstapersonsvyn är en riktig **modulär arm-/handrigg kopplad till varje vapens ankarpunkter** – inte ett statiskt vapen med en lös hand. Varje vapen i `viewmodel-carbine.ts`, `viewmodel-smg.ts` och `viewmodel-marksman.ts` äger sin högerhandsgrepp, vänsterhandens stöd, magasinets fästpunkt, slutstyckets/mantelns rörelseaxel, armbågspunkter och separata magasin-/slutstyckesgrupper. Handskar, fingrar, tummar, knogskydd, handleder och manschetter byggs i `viewmodel-hands.ts` med rundade kapselsegment (`softRod` i `viewmodel-kit.ts`) och sfäriska leder – inga platta cylinderändar. Ärmen har rullad krage, mjuka veckringar, resårband med spänne och sträcks från handleden till armbågen så att den följer handen när den lämnar handskyddet. Riggen ritas i en egen scen efter världen, så den kan aldrig klippa in i väggar.

**Siktena är Blender-GLB:er:** `viewmodel-sights.ts` laddar `vk72-rear-sight.glb`, `vk72-front-sight.glb` och `rx7-scope.glb` asynkront via `GLTFLoader` + `assetUrl`, rapporterar `model:viewmodel-sight:*` till `getAssets()` och monterar dem på siktlinjen. VK-72 har ett tunt ghost-ring-sikte (18 mm öppning, 2 mm gods, låg bas och diskret vindratt) och ett koncentriskt, öppet främre korn med orange självlysande prick; RX-7 har en fasad tub med mjuka klockor, solskydd, indragna belagda linser, räfflade torn och integrerat dubbelfäste. Procedurgeometrin är borttagen från karbinen/marksmannen; om en fil skulle saknas byggs en liten reserv i samma origo och spelet fortsätter utan 404.

Koreografin är **tidsstyrd** och bor i `viewmodel-animation.ts` (rena kurvor) + `viewmodel-choreography.ts` (poseberäkning). `viewmodel.ts` äger tillståndet och läser simuleringens `reload`-progress, vapen-id, ADS, sprint, gångbob, rekyl och mynningsflamma:

- **Idle** – andning, långsam viktförskjutning och mikroskopisk siktvandring.
- **Walk / Sprint** – stegsynkad bob, dubbelstuds, sidoroll och armfördröjning; sprint sänker vapnet, roterar det över kroppen och ger bredare steg.
- **ADS** – mjuk easing från höftläge till det nya Blender-siktet/optiken; andning och sway dämpas, kameran zoomar och crosshairen göms. Marksmannens kikare lämnar över till HUD-scopet vid 0,55: en större lins (810 px @ 1440×900, tidigare 738), mjuk yttre falloff utan tung svart vinjettering, tunn metallisk ring, duplex-hårkors med mittpunkt och två nivåer mil-dots.
- **Fire** – rekylpuls bakåt/uppåt med sidovick, mantel-/slutstyckescykel (karbin/SMG: snabb retur per skott; marksman: fördröjd hel cykel) samt mynningsflamma och ljus.
- **Reload** – 0–100 %: tilt → vänsterhand till magasinet → magasin ut → handen bär ut det ur bild → nytt magasin in → handen sätter det → handen går till manteln → manteln dras bak och stängs → handen tillbaka. Vänsterhanden roterar och följer magasinets translation hela vägen ut/in i stället för att sväva vid magbrunnen; karbin/SMG greppar laddhandtaget uppifrån och RX-7:s slutstycke ligger på vänster sida så att mantelrörelsen syns i kameran. Magasinet döljs när det är utanför ramen, och stegen följer `reloadProgress` som också styr ljudet och HUD-ringen.
- **Equip / Swap** – ett nytt vapen reser sig in underifrån med roll och sätter sig; vapenbyte har tyngre roll och kan avbryta en pågående omladdning.

`window.__GRABOX__.getViewModel()` exponerar skrivskyddad diagnostik (`state`, `reloadStage`, `leftTarget`, `switchKind`, `switchProgress`, `bolt`, `magDrop`, `sights` m.m.) för browser-QA.

- **Träffar:** hitscan mot kartans AABB:er och soldaternas träffboxar; huvudzonen ger headshot-multiplikator. Skada faller av med avstånd enligt vapnets kurva.
- **Feedback:** fyra tydligt skilda **hitmarkers** – vitt X för kropp, guld-X med ring + liten **HUVUD**-etikett för huvudskott, orange/vitt X med dubbel ringpuls för kill och ljusguld med största ringarna för headshot-kill – samt **ELIMINERAD**-kill-confirm med pulserande ringar och **HUVUDSKYTT** vid huvudskott. Korta kamerarekylfjädrar, vapenkick, additiv mynningsflamma + ljuspuls, riktiga ElevenLabs-vapenskott (en WAV per skott, både spelare och botar; ingen synthreserv), skottspår från både spelare och botar, utkastade mässingshylsor som studsar och försvinner, samt kulhål/dammdecals med livslängd på träffytorna. Skott och träffar får en lätt pitch-/gain-variation med cooldown (automateld duckas svagt) och headshots har en ljus extra ping; det syntetiska hylsljudet är på igen men mjukare (0,72 trim) och spelas 0,16–0,34 s efter skottet med egen 150 ms-gate.
- **Hälsa:** 100 HP. Efter 3,0 s utan skada regenererar spelaren 28 HP/s. Låg hälsa ger röd panel och puls; skada ger vignett, skak och riktningskänsla.
- **Omladdning:** manuell `R`; torrt magasin ger torrklick och startar sedan automatisk omladdning om reserv finns. En guldring kring siktet visar exakt hur långt laddningen kommit (med procent, "LADDAR OM" och en kort "KLAR"-kvittens), utöver statusraden i vapenpanelen. Vapenbyte avbryter en pågående laddning och släcker ringen direkt.
- **ADS:** mjuk övergång per vapen. Karbin/SMG siktar med sina järn-/reflexsikten; RX-7 visar ett scope-overlay och vapenmodellen sänks bort när ADS passerar 0,55. Crosshair döljs redan vid 0,2. Armarna hålls utanför siktlinjen i ADS.

## Deathmatch – Free-for-All

- **Läge:** spelaren (`DU`) mot sex botar: **KORPEN**, **BLIXTEN**, **SKUGGAN**, **VARGEN**, **RÄVEN** och **ORREN** (karbin, SMG, marksman blandat). Alla är fiender.
- **Regler:** först till **25 kills** eller högst **10:00**. Matchen avslutas direkt vid poänggräns eller när tiden tar slut; vinnaren är den med flest kills (färre dödsfall vid lika ställning).
- **Respawn:** spelaren respawnar automatiskt efter 2,2 s på en säker punkt med full hälsa, fyllda vapen och 1,5 s respawnskydd. Botarna respawnar efter ca 3,6–5,0 s.
- **Säker spawn:** 16 spawnpunkter (torg, gator, kaj och byggnadsinteriörer). Varje respawn poängsätter punkterna efter avstånd till fiender, fri sikt och om en fiende står vänd mot punkten – en punkt rakt framför en fiende med skottlinje väljs i praktiken aldrig. Se [`src/sim/spawn.ts`](src/sim/spawn.ts).
- **Botar:** sex riggade SWAT-soldater med riktiga CC0-modeller och skelettanimationer (`Idle_Gun`, `Idle_Gun_Pointing`, `Walk`, `Run_Shoot`, `Gun_Shoot`, `Death`) plus en liten pistol i höger hand. De patrullerar på en deklarativ waypoint-graf (74 noder), söker mål med line-of-sight var 0,12 s, siktar mjukt, skjuter salvor med avstånds-/rörelseberoende spridning, strafar sidleds, söker skydd vid låg hälsa och byter mål med några sekunders intervall. De blir också aggressiva mot den som skadat dem. Se [`src/sim/bot.ts`](src/sim/bot.ts), [`src/render/bot-swat.ts`](src/render/bot-swat.ts) och [`src/render/bot-avatar-glb.ts`](src/render/bot-avatar-glb.ts).
- **HUD:** timer + poängmål med progressbar, hälsa, ammunition/reserv, vapennamn, eldläge, magasinstorlek och tre vapenplatser, crosshair med dynamiskt gap (riktmedelsfärg enligt inställningarna), **omladdningsring med procent och "KLAR"-kvittens**, hitmarker med fyra varianter, kill-confirm, killfeed (max 4 rader, 4 s, uppe till höger), dödsöverlägg med nedräkning, scope-overlay och TAB-poängtavla.
- **Överlägg:** startskärm med **Spela**, pausskärm med **Fortsätt**/**Till startskärmen**, slutskärm med vinnare, dina kills/dödsfall/placering, fullständig resultattabell, **Spela igen** och **Till startskärmen**.

## Kartan Hamnfront 01

Aktiv karta är [`src/data/maps/harbor-01.ts`](src/data/maps/harbor-01.ts) med deklarativa moduler i `src/data/maps/harbor-01/`. Den gamla 36×36-arenan (`ARENA_01`) finns kvar som regressionskarta för steg 1-testerna men används inte i spelet.

- **Yta:** 96 × 96 m spelbar yta (x,z ∈ [−48, 48]) på ett 100 × 100 m golv, slutna kajmurar och fyra kvarter. Totalt **2749 boxar varav 853 solida**; resten är dekor, skyltar och en hamnkuliss utanför muren.
- **Kajhotellet (NV):** två våningar i varm puts med skiffertak. Lobby med receptionsdisk och lådor, övre loft via trappa, två södra entréer och en östlig entré. 6,4 m höga väggar, fönster i två plan.
- **Varvsverkstaden (NO):** hög röd tegelsal med plåt-/tegeltak, stora portar i söder och väster, östlig dörr, verktygsbänk, maskin och en övre mezzanin med trappa längs norra väggen.
- **Strandpaviljongen (SV):** tvåvåningspaviljong med koppartak, kafébord, disk och loft. Entréer från norr (två dörrar) och öster; markis och fönster i två plan.
- **Lotsutkiken (SO):** stentorn med observationsrum, tre entréer, stora fönster i två plan, lykthus, tak och spira – kartans tydligaste vertikala landmärke.
- **Torget:** HAMNFRONT-fontänen med bronsbåt i mitten, marknadsstånd med randiga markiser, containrar, låg täckning i form av betongbarriärer och GRÅBOX-lådor, planteringslådor med träd och häckar, gatlyktor, uteserveringar, kiosker, sandlådor, bänkar, cykelställ, sandsäckar och stadsporten mot norra kajen. Flera nya gångvägar och sidopassager gör att torget kan korsas på flera sätt.
- **Stadsväv och gator:** trottoarer med kantsten längs kvarteren och yttermurarna, **9 målade övergångsställen**, 7 parkeringsbåsar, 12 brunnar/galler, uteserveringsmattor, gångstråk, kompassros och målade detaljer i `harbor-floor-extras.ts` (mörkare asfalt skiljer gata från stenplaza). Sidogatorna runt kvarteren binder ihop södra torget, kajen, östgatan och västgatan; skåpbilen och de utbrända bilarna står längs gatorna som täckning och miljöberättande.
- **Fordon och möblering:** **10 fordon** (6 personbilar, 2 skåpbilar, 2 utbrända bilar med öppet motorrum, sot, rost och glöd), 11 gatlyktor med varma ljuspölar, 8 bänkar, 5 soptunnor, kiosker, cafébord, dumpstrar, lastpallar, bråte, cykelställ, svetsbord med gnistor och en eldtunna i hotellets bakgård.
- **Vertikalitet:** tre innertrappor med 12 steg à 0,25 m (totalt 13 nivåer inklusive däcket på 3,25 m) och nya yttre detaljer: tre balkonger med räcken och blomlådor på Kajhotellet och Strandpaviljongen, en brandtrappa med landning, stege och tio steg upp mot hotellet tak, skorstenar, takkupor, takfönster, vattentank och stuprör. Trapporna är AABB-baserade och spelaren klättrar dem automatiskt via stegklättring (max 0,30 m) utan rampor; varje trappa har kontrollerad takhöjd och räcken.
- **Fönster/dörrar:** väggarna delas i segment kring varje öppning, så dörrar och fönster är helt öppna i både kollision och rendering. 13 dörröppningar (2,2–2,6 m breda) leder in i byggnaderna; fönstren är 1,8–3,6 m breda.
- **Fasad & fönster:** **76 fönsterpartier** har fått karm, spröjs, glas, luckor och blomlådor i `window-dress.ts`; 18 vägglyktor, tända fönster, markiser, klätterväxter och takdetaljer ger fasaderna djup. Tre innergårdspocketar (hotellets baksida, kajen och sydvästra hörnet) är möblerade med fordon, bråte och eldtunna.
- **Spawns/nav:** 16 spawns, 74 waypoint-noder med symmetriska kanter; alla noder och kanter är maskinellt verifierade fria för en botradie på 0,45 m. Alla byggnaders dörröppningar är testade med samma radie.
- **Liv & rörelse:** 8 vajande flaggor, 3 vimpellinor (104 vimplar) och 6 hängkablar (`world-flags.ts`, `world-bunting.ts`), GPU-rök från 8 källor (skorstenar, utbrända bilar och eldtunnan), 66 svetsgnistor, 130 askflingor/damm, 7 blinkande varningsljus, 16 fönsterglimmer, 16 fåglar och 49 kontaktskuggor (`world-smoke.ts`, `world-sparks.ts`, `world-glints.ts`, `world-life.ts`). Overcast-lagret tillför **10 natriumarmaturer** (8 lokala punktljus, 2 pollarlyktor), **3 floodlightmastar** med 9 strålkastare, **7 långsamt blinkande fyrar**, 340 regnsträck + 26 dimslöjor, 15 nordiska träd, 3 pöl-rippleplan samt animerat hav och fontändamm (`overcast-lamps.ts`, `overcast-rain.ts`, `overcast-props*.ts`, `overcast-water.ts`, `overcast-trees.ts`, `overcast-backdrop*.ts`). Allt drivs av en världsklocka och påverkar inte simuleringen.
- **Utseende (mulen nordisk hamn):** novembergrå himmel byggd som en gradient-skybox med tunga skiffermoln, blek horisontdis och svaga regnslöjor (`sky-shader.ts`), som smälter in i kall `FogExp2` (`#99a5af`, densitet 0,0072). Mjukt `HemisphereLight`-ljus (kall himmel, mörk våt betong), en dämpad sned `DirectionalLight` med `PCFShadowMap` + stor radie (5,2) och låg skuggtäthet (0,56) samt ACES Filmic med exponering 1,18. Värme kommer från natrium-/amberlampor (ca 2800 K) med glöd, ljuskoner och lokala punkter; PMREM-miljön kommer från en egen mulen equirect-karta med varma horisontsmörjor. Alla ytor är nedkylda och regnvåta: Poly Haven-texturerna får en våt-roughness-modulering (blanka pölar mot matt asfalt), fukt-/rost- och nedsmutsningseffekter, mörk fuktband nära marken och blekta slitna målningar (`wet-materials.ts`, `wet-floor.ts`, `material-texture-upgrade.ts`, `harbor-floor*.ts`). Fasader och detaljer (puts, tegel, sten, trä, skiffer, koppar, markiser, containrar, grönska) är procedurella. Fiender, HUD-accenter och varma lampor hålls högkontrastiga mot den dämpade bakgrunden; sikten är dimmad men skarp (ca 18 % dimma på 60 m).
- **Utomhusprops:** **58 riktiga Quaternius-CC0-instanser** (sjöcontainrar, trafikbarriärer, staketbarriärer, trälådor, tunnor; palmerna är ersatta av 15 nordiska tallar/granar, palm-GLB:en ligger kvar som reserv) längs kajmurar, containrar, torgkanter och i innergårdar med `InstancedMesh`. Dessutom **28 Blender-byggda GRÅBOX-props** (5 korrugerade barriärer, 10 trälådor varav 2 staplade par, 8 kabeltrummor, 5 skrot-/bråtehögar) kring kompassrosen och torget. Overcast-passet lägger till rena dekorationslager: gjutjärnspollare, förtöjningstampar (även över kajmuren), elskåp, rör/konduktörer och kabelstegar, engelska varningsplåtar, lastpallar med presenning, ståltunnor, livbojar och kättingräcken längs norra kajmuren och byggnadsfasaderna (`overcast-props*.ts`, `overcast-dressing-anchors.ts`), samt extra kranar, lagerhus, silor och ett fartygsskrov i fjärran (`overcast-backdrop*.ts`). Allt är dekorationer; kartans kollision, spawns och waypoints är oförändrade, och layouten är maskinellt kontrollerad (`tests/harbor-prop-layout.test.ts`, `tests/overcast-dressing.test.ts`, `tests/overcast-lamps.test.ts`).
- **Kompassrosen och marken:** runt startens kompassros bryts den stora stenytan upp av slitna gångstråk, gamla målade linjer, oljefläckar, skrap och patina (`src/render/compass-ground-wear.ts`). Mjuka, instansade kontaktskuggor (`src/render/harbor-authored-shadows.ts`, två draw calls) ankrar de nya propsen, fordonen och möblerna i underlaget; markmodulerna ritar på samma befintliga golvcanvas, så kostnaden är en textur och inga nya ljus eller skuggkartor.

## Arkitektur

```text
src/
  core/       engine.ts (fast 120 Hz-loop), input.ts (råinput + pointer lock + känslighetsfaktor),
              events.ts (typad buss), settings-store.ts (säker localStorage + prenumerationer),
              look-sensitivity.ts (hip/ADS/scope-faktor), asset-url.ts, asset-status.ts
  sim/        player.ts, step.ts, collision.ts, motion-math.ts   rörelse, kollision, trappklättring
              weapon-system.ts (ammo, eld, ADS, omladdning, spridning)
              raycast.ts (AABB-hitscan, line-of-sight, spridning)
              bot.ts, bot-movement.ts, bot-targeting.ts, nav.ts (AI, rörelse, målval, waypoint-BFS)
              match.ts, match-base.ts, match-respawns.ts, match-targets.ts, match-view.ts
              spawn.ts, hud-state.ts, types.ts
  data/       config.ts, types.ts, settings.ts (gränser, standardvärden, riktmedelspalett, sanitize),
              weapons.ts, match.ts, maps/harbor-01.ts + harbor-01/
              (buildings, courtyard, enclosure, environs, shell, signs, spawns, waypoints, theme,
              streets, furniture, vehicles, greenery, window-dress, architecture, fx-anchors)
  render/     renderer.ts, motion.ts, viewmodel.ts + viewmodel-animation.ts +
              viewmodel-choreography.ts + viewmodel-hands/kit/carbine/smg/marksman/fx/materials +
              viewmodel-sights.ts (GLTFLoader för VK-72/RX-7-sikten med reserv),
              viewmodel-assets.ts (statiska CC0-vapen som reserv), bot-*.ts,
              bot-swat.ts + bot-avatar-glb.ts (SWAT + animationer), effects.ts + fx-player-shot.ts +
              fx-bot-shot.ts + casings.ts + combat-decals.ts + decal-textures.ts + combat-fx.ts,
              map-builder.ts, atmosphere.ts, world-life.ts, world-flags.ts, world-flag-paint.ts,
              world-bunting.ts, world-smoke.ts, world-sparks.ts, world-glints.ts,
              materials.ts, surface-textures.ts + material-texture-upgrade.ts (Poly Haven),
              asset-props.ts + asset-prop-layout.ts (Quaternius-instanser),
              harbor-authored-props.ts + harbor-authored-layout.ts (Blender-byggda hamnprops),
              compass-ground-wear.ts, finish-materials.ts,
              floor-art.ts, harbor-floor.ts, harbor-floor-extras/markings/dressing/tools.ts,
              textures.ts, signs.ts, sky-shader.ts, details.ts …
  ui/         game-ui.ts + dom-*.ts, reload-indicator.ts, dom-reload-ring.ts, hud-view.ts,
              overlay-view.ts, combat-feedback.ts + hit-feedback-model.ts (hitmarker-/killvarianter),
              settings-panel.ts + settings-view.ts (delad meny/paus-panel), reticle.css,
              scoreboard-view.ts, standings.ts, end-view.ts samt CSS-moduler
              (bl.a. settings.css, combat.css, killfeed.css, reload-ring.css, hud-top.css)
  audio/      audio.ts, sample-bank.ts (29 laddade prover: 26 CC0 + 3 valda ElevenLabs-vapenskott; 35 på disk), ambient-gulls.ts, rig.ts, bus.ts,
              mix.ts, synth.ts, sfx-weapons.ts, sfx-feedback.ts, ambient.ts, reload-voice.ts,
              variation.ts (lätt detune/gain ±18 cents / ±4 % + cooldown, duckade ×0,90), combat-audio.ts,
              casing.ts (hylsklang PÅ, CASING_LEVEL_TRIM 0,72, egen 150 ms-gate),
              near-field-profile.ts + near-field.ts + sample-window.ts (single-WAV-närfältsröst, EQ, fades),
              announcer.ts + announcer-lines.ts + announcer-queue.ts + announcer-audio.ts + announcer-playback.ts
              + announcer-types.ts + announcer-radio.ts (prioriterad röstkö, cooldown, duckning, nio engelska
              ElevenLabs-repliker; komradio: HP 450 → LP 3200 → WaveShaper → kompressor + squelch; spelets fallback = tyst)
  main.ts     kompositionsrot: kopplar ihop input, simulering, rendering, UI, ljud och eventbuss
  styles.css  globala tokens och appram
tools/        blender_weapon_sights.py, generate_harbor_props.py, blender_harbor_common.py, voice-manifest.mjs,
              fetch-elevenlabs.mjs + elevenlabs-spec.mjs + elevenlabs-wav.mjs (engelsk TTS + torra vapen-SFX)
public/       favicon.svg, CREDITS.md; audio/ (26 CC0-prover + 9 ElevenLabs-SFX på disk, varav 3 vapen-WAV laddas, + 9 röst-MP3 + voice/manifest.json),
              models/ (18 GLB: 11 externa + 3 sikten + 4 hamnprops), textures/ (15 JPG)
tests/        vitest: rörelse, vapen, strålkastning, karta, botar, hela matcher, viewmodel-animation,
              ljudvariation/cooldown, närfältsljud, bot-WAV-graf, hylsljud, announcer-kö/triggers/fallback/radio-kedja, hitmarker-/killfeedback,
              känslighet + inställningar,
              assets, Blender-pipeline, hamnprops-layout och gamla arenan
docs/         skärmdumpar, QA-loggar samt voice-lines.md, credits-models.md, credits-audio.md, credits-textures.md
```

Läs [`AGENTS.md`](AGENTS.md) för de bindande reglerna. Kort:

- **`src/sim/` är helt fritt från Three.js, DOM och WebGL.** Simuleringen läser `src/data/`, emitterar på `events` och returnerar rena snapshots. Den enda kopplingen till renderingen är den rena `RenderFrame`-typen i `src/sim/types.ts`; UI läser `HudSnapshot` via `hud:update`.
- **Allt deklarativt innehåll ligger i `src/data/`:** vapen/balans i `weapons.ts`, matchregler och botroster i `match.ts`, kartor + spawns/waypoints i `maps/`.
- **Händelsebussen** i `src/core/events.ts` är kontraktet mellan lager: `game:phase`, `hud:update`, `weapon:fired/empty/reload-*/switched`, `combat:hit/kill/impact`, `player:damaged/died/respawned`, `bot:fired`, `match:started/ended`, `ui:start/restart/menu-requested`, `input:scoreboard-changed`, `input:lock-changed/error`, `fps:update` m.fl.
- **Rendering:** `GameRenderer` äger WebGL-kontext, scen, kamera och viewmodel-pass. `renderer.render(frame)` tar en `RenderFrame` (spelarstate, stance, vapen, ADS/sprint/reload, botar). Skuggor uppdateras varannan bildruta (30 Hz) eftersom soldaterna rör sig; scenen är batchad per material och CC0-propsen instansierade. Viewmodel-, hyls-/decal- och världslivsdiagnostik nås skrivskyddat via `window.__GRABOX__` (`getViewModel()`, `getEffects()`, `getAssets()`).
- **UI:** byggs med `createElement`/`textContent` (ingen `innerHTML` med data), `#ui-root[data-phase]` speglar fasen, alla primärelement har stabila `data-testid` (se `src/ui/`).
- **Ljud:** `sample-bank.ts` hämtar **29 ljudfiler** (26 CC0 + 3 valda torra ElevenLabs-vapenskott; sex tagningar ligger parkerade på disk, 35 totalt) och dekoder dem först när spelaren klickat på Spela/Spela igen (AudioContext skapas aldrig före gesten). Omladdning, tomklick, hitmarker, kill-confirm, fotsteg och fiskmåsar spelas från CC0-proven. Web Audio-syntesen i `synth.ts`/`sfx-*.ts` används för vapenhantering (tomklick, omladdning, byte), hopp/landning, skada/död, respawn, fanfarer och ambiens; vapenskotten är helt WAV-baserade (ingen synthreserv). Steg- och hylsljuden är syntetiska. `variation.ts` ger skott ±18 cents / ±4 % (duckade retriggers ×0,90 och halva detune-fönstret), hit ±12 / ±5 % och hylsor ±20 / ±8 %; cooldown 110/130/150 ms, hylsan skippas i sitt fönster. **Hylsljudet är på** (`ENABLE_CASING_AUDIO = true`) med `CASING_LEVEL_TRIM = 0.72` (≈ −2,85 dB), 0,16–0,34 s fördröjning och egen 150 ms-gate; 2 brus + 4/4/5 mässingspartialer, bara för spelarskott. Måsarna spelas glest av `ambient-gulls.ts` ovanpå vind-/havsbädden. Taktiska callouts ägs av den fristående `announcer.ts` (egen kanal, prioriterad kö, cooldown och duckning); de nio **engelska** replikerna listas i `public/audio/voice/manifest.json` (se [`docs/voice-lines.md`](docs/voice-lines.md)) och saknade filer ger tyst fallback. Rösten går genom komradio-kedjan i `announcer-radio.ts` (högpass 450 Hz → lågpass 3200 Hz → mjuk WaveShaper → kompressor) med korta squelch-blipar i början/slutet; volymen är kvar på kanalens gain och duckningen oförändrad. Inga base64-ljud; AudioContext skapas först vid ett klick på Spela/Spela igen.
- **Filer:** modulerna är små och fokuserade (de flesta ≤ ~300 rader). Inga `any` i gränssnitt, strikt TypeScript.

### Flöde

```text
klick "Spela" → ui:start-requested → main: match.start() + requestPointerLock
              → input:lock-changed {locked:true} → game:phase 'playing' → engine startar
varje 120 Hz-tick: input.sample() → match.update(dt, frame)
              → spelarens PlayerController + WeaponSystem + botar + respawns + timer
              → events: weapon:*, bot:fired, combat:*, player:*, hud:update (ca 20 Hz)
varje rAF: match.getRenderFrame() → renderer.render(frame)
              → kamerarörelse, botar, effekter, viewmodel + HUD via events
match:ended → game:phase 'ended' → input.exitLock() → slutskärm → "Spela igen" → ny match
```

## Verifiering

### Automatiska tester och bygge

- **`npm run build`**: typkontroll (`tsc --noEmit`) + Vite-produktionsbygge – **grönt utan varningar** (191 moduler, JS `index-Cit1wQq6.js` 1 112,68 kB / 301,36 kB gzip, CSS `index-BplyqgFI.css` 68,72 kB / 14,94 kB gzip, byggtid ~0,25 s; `chunkSizeWarningLimit` satt till 1 200 kB för den samlade spellastningen). Logg: [`docs/qa/shot-audio-build.log`](docs/qa/shot-audio-build.log).
- **`npm test`**: **31 testfiler / 292 tester – alla gröna.** Testerna täcker bl.a.:
  - rörelse, kollision, coyote/jump-buffer, crouch, ADS-broms, sprintboost, trappklättring;
  - tre vapens eldhastighet, magasin, omladdning, torrklick/auto-omladdning, ADS, spridning, vapenbyte;
  - ray-AABB, hitscan, line-of-sight, träffzoner och säker spawn;
  - kartdata: 96 × 96 m, fyra byggnader, 16 spawns, 74 waypoints, symmetri/sammanhang, fria kanter och dörrar, riktiga fönsterhål, 12-stegs­trappor och att spelaren faktiskt går uppför alla tre;
  - Deathmatch: botrörelse, målval, skytte, täckning, poänggräns, tidsslut, död/respawn, hälsoregenerering, HUD-snapshots och skrivskyddade debug-snapshots;
  - **viewmodel-animation:** 7 tester för omladdningskurvan (magasin ut/in, dold magasinwindow, handmål, mantelrack, kroppstilt) samt tillståndsprioritet och equip/swap-kurva;
  - tillgångsinventering (`tests/assets.test.ts`, 8 tester): att alla **18 GLB-modeller** (11 Quaternius varav 3 statiska vapenreserver + 3 Blender-sikten + 4 Blender-hamnprops), **29 laddade ljudfiler** (26 CC0 inkl. 4 måsar + 3 valda ElevenLabs-vapenskott; WAV/OGG/MP3; de sex övriga tagningarna ligger parkerade på disk) och 15 texturer finns på disk, har rätt filformat, är dokumenterade i `public/CREDITS.md`, att `public/audio/voice/manifest.json` bara listar filer som faktiskt finns (de nio engelska MP3:erna), att inga gamla Tabasco-reserver ligger kvar i `public/audio/` och att de sex parkerade tagningarna finns kvar men inte laddas, samt att inga tunga base64-data-URI:er finns i källkoden;
  - **Blender-pipelinen** (`tests/blender-assets.test.ts`, 4 tester): giltig glTF 2.0-container, triangelbudget, materialprefix, mått, siktlinjeorigon, frånvaro av inbäddade texturer/bilder och att varje hamnprops matchar sin layout-specifikation;
  - **hamnproplagret** (`tests/harbor-prop-layout.test.ts`, 2 tester): alla fyra typer och minst 24 instanser, samt maskinell clearance mot solida kartboxar, spawns, waypoint-noder och -korridorer, kompassrosen, andra props och startkorridoren;
  - **asset-URL:er** (`tests/asset-url.test.ts`, 3 tester): `assetUrl()` respekterar Vite-basen `/GRABOX-ARENA/` (även bas utan avslutande slash), hanterar inledande `/` och `./` samt behåller relativ bas;
  - **ljud/combat:** `tests/audio-feel.test.ts` (16), `tests/audio-mix.test.ts` (7), `tests/audio-voice.test.ts` (6) och `tests/audio-combat.test.ts` (12) för den lätta variationsgaten (skott ±18 cents / ±4 %, duck ×0,90; hit ±12 / ±5 %), cooldown/duckning, det påslagna mjukare hylsljudet (trim 0,72, toppsumma 0,121824), hylsdelay/syntes, hit-boost/fallback-paritet, headshot-ping och att saknad WAV inte ger orphan-ljud; `tests/audio-bot-shot.test.ts` (6) för botarnas WAV-graf (en WAV, 0 oscillatorer/brus, muffle, låg gain, reverb, per-bot-pan), den statiska rensningen av syntetiska skott och att `src/sim` är fritt från ljud/Three/DOM; `tests/combat-feedback.test.ts` (12) för hitmarker-/kill-confirm-varianter och killfeed-gränser; `tests/look-sensitivity.test.ts` (11) för hip/ADS/scope-faktorn och att standard-ADS 0,72 appliceras exakt en gång; `tests/settings.test.ts` (13) + `tests/settings-store.test.ts` (16) för sanitize, korrupt JSON, kastande `getItem`/`setItem`, persistens, prenumerationer och `announcerVolume` (inkl. 0/Av och äldre JSON);
  - **närfältsljud:** `tests/audio-nearfield.test.ts` (7) för den utbytbara `SHOT_SOURCES`-konfigurationen (en fast `dry`-tagning per vapen, 29 laddade filer; sex parkerade), dry/close-mic-fönstret (attack→slut, `leadIn` 0 / valfri legacy-override), roomy-fönstret, avsaknaden av syntetiska lager och hip↔ADS-EQ; `tests/audio-nearfield-voice.test.ts` (10) för den verkliga Web Audio-kedjan, filspelning från attacken till slutet + fade-automationen i `SampleBank.play`, exakt en bufferkälla och noll oscillatorer per spelarskott, tystnad (ingen synth-fallback) när en WAV-grupp saknas samt att dry/close-mic/roomy behandlas rätt; `tests/audio-shot-trace.test.ts` (9) loggar varje spelarskott (en fast tagning per vapen, M9 `-02`) med exakt fil, tid och EQ-filter och bekräftar 1 WAV vid skottet, lätt ±18-cent-/duck-variation, 2 brus + 4/4/5 fördröjda hylsnoder, ingen debug-logg och att `weapon:fired` bara når en ljudprenumeration; `tests/audio-mix.test.ts` täcker fönsterklämning och `tests/weapons.test.ts` att `weapon:fired` bär ren `adsProgress` (0–1);
  - **announcer:** `tests/audio-announcer.test.ts` (44) med egna deterministiska fakes för klocka, timers, fetch/manifest, WebAudio och röstkanal: engelska texter (exakta mot spec), prioritetskö/FIFO/TTL/dedupe/maxkö, en röst i taget, gap och preemption utan överlapp, cooldown (lead 12 s, low-ammo 30 s), alla triggers (matchstart, strikt ledning, streak 3/5, final-60, low-ammo/empty, victory/defeat), egen kanal, duck/hold, volym 0/Återställ, manifestmappning mp3/wav/ogg, radio/tyst fallback, dekodfel och 0 saknade fil-fetchar, radio-kedjan (högpass 450 → lågpass 3200 → WaveShaper → kompressor), start-/slut-squelch, squelch-fade/stopp samt volymreglaget;
  - **ElevenLabs-paketet:** `tests/elevenlabs-tool.test.mjs` (11) för att de nio engelska calloutsen är identiska i spec, announcer och docs, att varje vapen har tre `dry`-tagningar i specen och att `SHOT_SOURCES` väljer rätt fast tagning (VK-72/RX-7 `-01`, M9 `-02`), WAV-filernas format/längd/RMS/peak-tak, trim- och RMS-processningen på syntetiska WAV:er, `.env`-parsern, CLI-flaggor och `--dry-run`, samt röstfiler/manifest/credits på disk;
  - den gamla arenans rörelse-, kollisions- och kartinvariants (oförändrade).

### Browser-QA (Playwright + Chrome, mot produktionsbygget)

**M9 `-02`, komradio, hylsor tillbaka & lätt variation (`index-DHQbmq5R.js`, `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`):** fokuserad browser-QA **59/59 PASS, 0 FAIL** – **0 konsol-/pageerror/warning, 0 HTTP≥400**, serverad JS byte-identisk med `dist/` (sha256 `396dff57…ff8bac`), 35/35 resurser `ready` och 29/29 laddade ljudfiler + 9 röstfiler. **Announcer-radio 24/24:** riktig `match-start.mp3` gick genom source → line-gain 0,9 → kanalgain 0,8 → högpass 450 Hz → lågpass 3200 Hz → WaveShaper (2 049 punkter, ±1, 2×) → kompressor (−22 dB/18 dB/3:1/5 ms/160 ms) → limiter; 38 ms startblip + 78 ms slutblip 85 ms före filslut, duck 0,72↔1,0 och röstvolymreglaget 0,4 → kanalgain 0,4 verifierade. **Skott/hylsor/variation 35/35:** 19 `weapon:fired` med exakt 1 WAV, offset 0; VK-72/RX-7 `-01`, M9 `smg-dry-02.wav`; rates 0,9921–1,0097 (±18 cents, 19 olika); gate-gain 0,870–1,022 (10 duckade, 9 friska); 13 hylsgrupper (2 brus + 4/4/5 partialer, 0,185–0,389 s efter skottet, högsta envelope 0,0484 mot samplegain ≥ 0,524); 33 bot-events = 1 WAV + 0 oscillatorer; inga `[GRÅBOX] Player shot WAV`-loggar. Loggar: [`docs/qa/final-audio-pass-announcer-radio.log`](docs/qa/final-audio-pass-announcer-radio.log), [`final-audio-pass-announcer-radio.json`](docs/qa/final-audio-pass-announcer-radio.json), [`final-audio-pass-shots-casing-variation.log`](docs/qa/final-audio-pass-shots-casing-variation.log), [`final-audio-pass-shots-casing-variation.json`](docs/qa/final-audio-pass-shots-casing-variation.json), [`final-audio-pass-test.log`](docs/qa/final-audio-pass-test.log), [`final-audio-pass-build.log`](docs/qa/final-audio-pass-build.log), [`final-audio-pass-radio-calibration.json`](docs/qa/final-audio-pass-radio-calibration.json); skärmdumpar [`70-announcer-radio.png`](docs/screenshots/70-announcer-radio.png), [`71-shots-casing-variation.png`](docs/screenshots/71-shots-casing-variation.png). **Inte lyssnat** (nodnivå + offline-render); radioeffekten är mätt +3,48 dB RMS / +1,98 dB topp före limitern och +1,47 / +0,50 dB genom den, 0 klipp.

**Föregående bygge – Casing av + botarnas WAV-röst (`index-CjyYfwe9.js`, `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`):** fokuserad WebAudio-/browser-QA **143/143 PASS, 0 FAIL** – **0 konsol-/pageerror/warning, 0 misslyckade anrop, 0 HTTP≥400** (83 svar per session, alla 200), 35/35 sample-tillgångar `ready` och byte-identisk serverad JS/CSS mot `dist/` (sha256 `39fd58be75f341b4284c5fde851656d5c18bd9c5d4be7b5feaa30c9da68799b7`). **9/9 spelarskott** (VK-72/M9/RX-7 × hip/ADS/hip): varje P-taggad skottgrupp har exakt 1 ElevenLabs-WAV, 0 oscillatorer, 0 syntetiska brusbuffertar och 0 noder >150 ms efter skottet i ett 1400 ms-fönster (max schemalagt +2 ms); hylsljudet är alltså borta, och skotten är fortsatt torra/centrerade utan panner, lowpass eller reverb. **12/12 riktiga bot:fired** (3 botar, 2 vapen, 24,5–72,5 m): varje botskott har exakt 1 dry WAV för rätt vapen, 0 oscillatorer/brus/synth, en distans-lowpass (696,8–6959,4 Hz enligt formeln), lägre gain (max 0,16034 < spelarens min 0,57171), reverb-sändning 1,05 och `StereoPanner` −0,5/−0,42/+0,5 (båda tecknen, spännvidd 1,00). **Gränser:** 2/9 spelarfönster var helt fria från all annan samtidig ljudaktivitet; övriga hade samtidiga B-taggade botskott (separat verifierade) eller annan återkoppling (t.ex. player-damage-synth) i samma fönster – "1 WAV + 0 andra noder" gäller skottets egen P-taggade grupp. Inte lyssnat (nodnivå + virtuell ljudenhet); 3 av 6 botar och 2 av 3 vapen täcktes (ingen marksman-träff); saknad-WAV-vägen är enhetstestad, inte browser-exercerad. Loggar: [`docs/qa/casing-off-bot-wav-qa.log`](docs/qa/casing-off-bot-wav-qa.log), [`casing-off-bot-wav-qa.json`](docs/qa/casing-off-bot-wav-qa.json), [`casing-off-bot-wav-test.log`](docs/qa/casing-off-bot-wav-test.log), [`casing-off-bot-wav-build.log`](docs/qa/casing-off-bot-wav-build.log); skärmdump [`69-casing-off-bot-wav-hud.png`](docs/screenshots/69-casing-off-bot-wav-hud.png).

**Single-WAV-fixens bygge (`index-Cit1wQq6.js`, `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`):** fokuserad WebAudio-/browser-QA **75/75 PASS, 0 FAIL** – **0 konsol-/pageerror/warning, 0 misslyckade anrop, 0 HTTP≥400** (83 svar, alla 200) och 35/35 sample-tillgångar `ready`. 9 accepterade enkelskott (VK-72, M9, RX-7 × hip/ADS) med SHA-256-mappade buffertar: varje skott har **exakt 1 ElevenLabs-WAV, 0 noise-buffertar, 0 oscillatorer** vid skottögonblicket; totalt i gruppen endast 1 WAV + hylsans 2 noise + 4/4/5 oscillatorer, första kontakt 0,164–0,323 s senare (studs/partialer följer; marksman till 0,405 s). 0 förfrågningar till gamla `*-shot.wav`; serverad JS/CSS byte-identisk med `dist/`; ammo minskar exakt 1 per skott. **Inte lyssnat** (nodnivå + virtuell ljudenhet); saknad-WAV-vägen är enhetstestad, inte browser-exercerad. Loggar: [`docs/qa/shot-audio-trace-qa.log`](docs/qa/shot-audio-trace-qa.log), [`shot-audio-trace-qa.json`](docs/qa/shot-audio-trace-qa.json), [`shot-audio-build.log`](docs/qa/shot-audio-build.log), [`shot-audio-test.log`](docs/qa/shot-audio-test.log); skärmdump [`68-shot-audio-hud.png`](docs/screenshots/68-shot-audio-hud.png).

**Engelska lokaliseringens bygge (`index-DZSfn9mW.js`, `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`):** fokuserad browser-QA **104/104 PASS, 0 FAIL** – **0 konsol-/pageerror/warning, 0 misslyckade anrop, 0 HTTP≥400** över sex huvudsessioner + extraruns (644 svar) och 35/35 tillgångar `ready`. Verifierat: `lang="en"`, titel/meta, menyns engelska strängar + 11/11 kontrollrader, inställningar (100 %/72 %/100 %/80 %, "Off" vid 0, persistens, reset), Play/pointer lock, HUD för alla tre vapen (`VK-72 Carbine`, `M9 Weasel`, `RX-7 Marksman`), paus, TAB-tavla med sju rader (`YOU`, `RAVEN`, `BOLT`, `SHADOW`, `WOLF`, `FOX`, `GROUSE`), reload (`RELOADING`→`READY`), `ELIMINATED`/killfeed, dödsöverlägg, vinst, tidslut och förlust, mobil 390×844 utan overflow/clipping samt skylten `HARBORFRONT 01` och golvmålningen i världen. Källgranskning av **165 TS/JS + 23 CSS + index.html (7 621 strängliteraler)** gav **0 svenska spelartexter**; bara varumärket `GRÅBOX`, typografi och två icke-renderade GLSL-kommentarer återstår. Guard-testet `tests/english-copy.test.ts` (6 tester) är negativt kontrollerat: att byta `Play` mot `Spela` får det att falla. **Inte verifierat:** lyssning (endast UI/aria/state för `Off`), live-huvudskott (kroppsskott verifierat live; `HEADSHOT`/aria täcks av källa/enhetstester), riktig mobiltelefon och alla skyltar på nära håll (källgranskade). Loggar: [`docs/qa/english-game-text-qa.log`](docs/qa/english-game-text-qa.log), [`.json`](docs/qa/english-game-text-qa.json), [`english-game-text-build.log`](docs/qa/english-game-text-build.log), [`english-game-text-test.log`](docs/qa/english-game-text-test.log); skärmdumpar [`50-english-menu.png`](docs/screenshots/50-english-menu.png), [`50b-english-menu-controls.png`](docs/screenshots/50b-english-menu-controls.png), [`51-english-hud.png`](docs/screenshots/51-english-hud.png), [`52-english-settings.png`](docs/screenshots/52-english-settings.png), [`53-english-pause.png`](docs/screenshots/53-english-pause.png), [`54-english-scoreboard.png`](docs/screenshots/54-english-scoreboard.png), [`55-english-end-win.png`](docs/screenshots/55-english-end-win.png), [`56-english-end-time.png`](docs/screenshots/56-english-end-time.png), [`56b-english-end-loss.png`](docs/screenshots/56b-english-end-loss.png), [`57-english-mobile-menu.png`](docs/screenshots/57-english-mobile-menu.png), [`59-english-mobile-hud.png`](docs/screenshots/59-english-mobile-hud.png), [`64-english-world-floor.png`](docs/screenshots/64-english-world-floor.png), [`65-english-world-gate.png`](docs/screenshots/65-english-world-gate.png).

**ElevenLabs-passets bygge (`index-DOfty_RX.js`, `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`):** HTTP-kontroll mot det nya `dist/`: **22 PASS, 0 FAIL** – index, bundle, CSS, `audio/voice/manifest.json` (9 filer), alla 9 nya MP3-röster och alla 9 nya WAV-vapenskott svarade **200**; inga svar ≥400. Röst- och vapenfilerna är också verifierade lokalt (MP3-magic/storlek, WAV-format/längd/RMS/peak-tak). **Ingen browser-/uppspelnings-QA eller lyssning gjordes i detta pass** (Chrome kunde inte användas i sessionen; inget påstående om hur rösterna låter). Logg: [`docs/qa/elevenlabs-pack-http-check.log`](docs/qa/elevenlabs-pack-http-check.log). **Git/.env:** branchen `feat/elevenlabs-audio-pack`, commit `0ea9898`; `.env` är ignorerad (`!! .env`), inte spårad och finns inte i någon commit; nyckelvärdet förekommer inte i källfiler/loggar/bundle, och webbundlen saknar ElevenLabs-SDK/nyckelsträngar. Fullständig utskrift: [`docs/qa/elevenlabs-pack-git-check.log`](docs/qa/elevenlabs-pack-git-check.log).

**Ljudoverhaulens slutbygge (föregående bygge, `index-6Uz5PGx0.js`, `vite preview` på `http://127.0.0.1:4173/GRABOX-ARENA/`):** fokuserad browser-QA **28 PASS, 0 FAIL, 6 INFO**, **0 konsol-/pageerror/0 HTTP≥400/0 misslyckade anrop**. Täcker röstreglaget (standard 80 %, "Av" vid 0, sparat i `grabox.settings.v1` över omladdning, reset i paus, DOM-ordning/meta/label/hint), volym 0 = ingen matchstart/duck, 15/15 ljudgrupper & 29/29 filer ready, bara `audio/voice/manifest.json` efterfrågad (inga saknade röstfiler/404), matchstart → final-60 (61 s match) → low-ammo (2/30) i ordning, tre duckningar 0,72→1,0, limiter-tapp 114 block/0,884 linjärt/0 klippta samples, victory efter ended samt mobil 390×844 utan overflow. **Röstfils-QA** med nio tillfälliga QA-WAV:er (syntetiska testtoner; borttagna före slutbygget): **12 PASS, 0 FAIL** – alla nio filer HTTP 200/dekodade, riktiga `AudioBufferSource` för matchstart (0,72 s) och victory (0,78 s), kö + duck + limiter (74 block/0,805/0 klipp), 0 konsol-/HTTP-fel. Loggar: [`docs/qa/audio-overhaul-qa.log`](docs/qa/audio-overhaul-qa.log), [`.json`](docs/qa/audio-overhaul-qa.json), [`audio-overhaul-voice-files-qa.log`](docs/qa/audio-overhaul-voice-files-qa.log), [`audio-overhaul-build.log`](docs/qa/audio-overhaul-build.log), [`audio-overhaul-test.log`](docs/qa/audio-overhaul-test.log); skärmdumpar [`42-audio-overhaul-settings.png`](docs/screenshots/42-audio-overhaul-settings.png) och [`43-audio-overhaul-settings-mobile.png`](docs/screenshots/43-audio-overhaul-settings-mobile.png).

**Närfältsljudpassets slutbygge (föregående bygge, `index-BYvu4Gdj.js`, `vite preview` på `http://127.0.0.1:4199/GRABOX-ARENA/`):** fokuserad ljud-/browser-QA **61 PASS, 0 FAIL, 1 INFO**, **0 konsol-/pageerror/0 HTTP≥400/0 misslyckade anrop**: 15/15 ljudgrupper redo och 29/29 filer HTTP 200; faktiska skott använde trimmade CC0-fönster (VK-72 offset 0,021 s/duration 0,128 s; M9 0,0135/0,08; RX-7 0,02/0,2), 3 oscillatorer + 4–5 bruslager per skott, ingen reverbväg för playerskott, hip↔ADS-filtervärden för alla tre vapen, gate-gain (friska 0,94–1,06, duckade 0,79–0,89) och botarnas oförändrade fullfil + muffle + reverb. Live-limiterutgång (ScriptProcessor-tapp, 0 klippta samples): enstaka skott max **−3,23 dBFS**, automateld −3,59/−3,47 dBFS, hit/headshot-sessionens topp **−1,60 dBFS** (feedbackfönster max −2,24). D6 per vapen (hip, varm offline, mot gamla leveransen): body/head −3,71/−4,18 (VK-72), −5,65/−5,56 (M9), −3,98/−3,41 dB (RX-7) – alla inom −6 dB; ping-banden −7,12/−8,93, −8,19/−11,97 respektive −5,07/−7,56 dB, alla bättre än gamla leveransen (−9,48/−18,35, −11,30/−19,60, −10,95/−19,84). Varm offline: attack50 8,40/10,08/8,48 ms (gamla 29,40/23,71/28,71), energi efter 150 ms 0/0/2,64 % (gamla 48/47/55 %), första 50 ms +3,41/+1,46/+2,77 dB; offline shot+headshot-toppar −2,05/−1,37/−1,48 dBFS, 0 klipp. Den klippta fönsterpolicyn är ersatt av close-mic/dry-vägen i denna leverans; loggar: [`docs/qa/near-field-audio-qa.log`](docs/qa/near-field-audio-qa.log), [`.json`](docs/qa/near-field-audio-qa.json), [`near-field-build.log`](docs/qa/near-field-build.log), [`near-field-test.log`](docs/qa/near-field-test.log). Befintlig combat-feel-QA **75/75 PASS** mot samma bygge: [`near-field-combat-feel-qa.log`](docs/qa/near-field-combat-feel-qa.log).

**Combat-feel-passets bygge (branchen `feat/combat-feel`, `vite preview` på `http://127.0.0.1:4199/GRABOX-ARENA/`):** fokuserad QA **73/73 PASS** (inställningspanel/Tab/persistens/återställning, korrupt JSON, blockerad lagring, mobil 390×844, känslighetsmätningar hip/ADS/RX-7-scope, 14 skottprover med rates 0,993–1,016, 20 hyls-oscillatorer över 13 skott, body-/headshot-hitmarker, kill-confirm för body och headshot, killfeed 4 s) med 0 konsol-/pageerror/0 misslyckade anrop, se [`docs/qa/combat-feel-qa.log`](docs/qa/combat-feel-qa.log) och [`.json`](docs/qa/combat-feel-qa.json). Äldre **regressions-QA 40/40 PASS** och **feature-QA 33/33 PASS** återkördes mot samma bygge ([`combat-feel-regression-qa.log`](docs/qa/combat-feel-regression-qa.log), [`combat-feel-feature-qa.log`](docs/qa/combat-feel-feature-qa.log)).

GitHub Pages-undermappen verifierades först lokalt med Playwright mot `vite preview` på `http://127.0.0.1:4199/GRABOX-ARENA/` (Chrome headless/GPU, `?kills=1&time=300&bots=1`): sidan laddade script, CSS och favicon under `/GRABOX-ARENA/`; alla 35 tillgångsstatusar blev `ready`; 59 publika assetanrop (15 GLB + 29 ljud + 15 texturer) gick till undermappen; 0 svar ≥400, 0 misslyckade anrop, 0 konsol-/pageerror och fasen blev `playing` med pointer lock. Resultat: [`docs/qa/github-pages-subpath-qa.json`](docs/qa/github-pages-subpath-qa.json). Statisk dist-kontroll (JS/CSS/HTML utan source maps) gav 0 root-absoluta `/models/`, `/audio/` eller `/textures/`-strängar: [`docs/qa/github-pages-static-verify.log`](docs/qa/github-pages-static-verify.log).

Efter publiceringen verifierades den riktiga GitHub Pages-adressen med Chrome headless/GPU:

- **Workflow och deploy:** run [`51405323850`](https://github.com/qberty182/GRABOX-ARENA/actions/runs/51405323850) attempt 2 gav `completed/success` för både **Build** och **Deploy**; deployment `8799868554` mot environment `github-pages` fick `success` med `environment_url` <https://qberty182.github.io/GRABOX-ARENA/>. `GET /GRABOX-ARENA/` svarar **HTTP 200** med HTML som pekar på script, CSS och favicon under undermappen; `favicon.svg` svarar 200. Se [`docs/qa/github-pages-live-workflow.log`](docs/qa/github-pages-live-workflow.log).
- **Live subpath-QA:** `https://qberty182.github.io/GRABOX-ARENA/?kills=1&time=300&bots=1` → 35/35 tillgångsstatusar `ready`, 59 publika assetanrop (15 GLB + 29 ljud + 15 texturer), 0 root-absoluta anrop/resurser, 0 svar ≥400, 0 misslyckade anrop, 0 konsol-/pageerror, fas `playing` med pointer lock. Se [`docs/qa/github-pages-live-subpath-qa.json`](docs/qa/github-pages-live-subpath-qa.json) och [`.log`](docs/qa/github-pages-live-subpath-qa.log).
- **Live regressions-QA: 40/40 PASS, 0 konsol-/pageerror** – hela flödet mot den publika adressen: meny → Spela → pointer lock/HUD; W/Shift-sprint, C-crouch, Space-hopp; tornet in/ut; vapenbyte 1–3; karbin- och marksman-ADS/scope; skytte; R-omladdning med `LADDAR…`; TAB-scoreboard; bot som patrullerar/engagerar; hitmarker, ELIMINERAD, killfeed och poäng; död → nedräkning → respawn med 100 HP; poänggräns → slutskärm; Spela igen med nollställd poäng/tid; Esc-paus och Fortsätt. Se [`docs/qa/github-pages-live-regression-qa.log`](docs/qa/github-pages-live-regression-qa.log) och [`docs/qa/github-pages-live-regression-qa.json`](docs/qa/github-pages-live-regression-qa.json).

Funktions- och regressionskörningarna nedan gjordes före base-bytet mot `vite preview` på `http://127.0.0.1:4173` med hårdvaruaccelererad Chrome (headless, AMD/ANGLE, 300 FPS) på det dåvarande produktionsbygget:

- **Regressions-QA: 40/40 PASS, 0 konsol-/pageerror** – [`docs/qa/final-regression-qa.log`](docs/qa/final-regression-qa.log). Täcker meny → Spela → pointer lock/HUD; W/Shift-sprint, C-crouch, Space-hopp; fri väg genom nya kartan in i Lotsutkiken och ut igen; vapenbyte 1–3; karbin- och marksman-ADS/scope; skytte; R-omladdning med `LADDAR…`; TAB-scoreboard; bot som patrullerar/engagerar; hitmarker, ELIMINERAD, killfeed och poäng; död → nedräkning → respawn med 100 HP; poänggräns → slutskärm; Spela igen med nollställd poäng/tid; Esc-paus och Fortsätt.
- **Feature-QA: 33/33 PASS, 0 konsol-/pageerror, 0 misslyckade anrop** – [`docs/qa/final-feature-qa.log`](docs/qa/final-feature-qa.log) och [`docs/qa/final-feature-qa.json`](docs/qa/final-feature-qa.json). Verifierade de nya delarna:
  - **viewmodel:** equip vid matchstart, idle/walk/sprint, fire med `bolt`-rörelse, ADS, swap med `switchKind: 'swap'`, avbruten omladdning och hela kedjan `reach → mag-out → mag-in → seat → rack → settle`; vänsterhanden går till `magazine` och därefter `charge`; magasinet når `magDrop > 0.98` och döljs, slutstycket passerar 0,4 under rackningen.
  - **reload-ring:** 132 av 134 sampel under laddningen visade ringen; `aria-valuenow` steg 0→99, `stroke-dashoffset` minskade 289,03→3,52, `role=progressbar` och "LADDAR OM" fanns; "KLAR" visades vid slut och ringen försvann; ammo fylldes till 30. Vapenbyte mitt i laddningen släcker ringen direkt och `reloading` blir false.
  - **effekter:** en kort karbinsalva gav max 7 hylsor, 7 nya decals och 1 spår; marksmanskottet minskade ammo 8→7→6 och slutstycket cyklade (max 0,92); marksman-omladdning visade ringen vid mag-out.
  - **assets:** 35/35 statusar `ready` efter start: 6 Quaternius-props, 5 texturer, 15 ljudgrupper inkl. `audio:ambient:gull`, 2 botmodeller, 4 Blender-hamnprops och 3 siktes-GLB:er. Före start var alla 15 ljudgrupper `pending`; inga `model:viewmodel:*`-reservvapen laddas i huvudvyn.
  - **FPS:** 720 bildrutor över 2,4 s i utomhusmiljön, medel 3,33 ms = **299,9 fps**, p95 3,5 ms, max 6,8 ms (HUD: 300 FPS).
  - **mobil 390×844:** ingen horisontell scroll i meny eller HUD; reload-ringen syns och layouten håller; skärmdumpar 13–15 i feature-körningen.
- **Visuell uppgraderings-QA: 16/16 PASS, 0 konsol-/pageerror, 0 misslyckade anrop/404** – [`docs/qa/visual-upgrade-qa.log`](docs/qa/visual-upgrade-qa.log) och [`docs/qa/visual-upgrade-qa.json`](docs/qa/visual-upgrade-qa.json). Verifierar alla sju nya GLB-statusar (`model:viewmodel-sight:*` + `model:harbor-prop:*`) och 15 modellnycklar `ready`, `getViewModel().sights`, karbinens nya ghost-ring-sikte i ADS, RX-7-kikaren och HUD-scopets 810 px-lins, alla reloadfaser (`mag-out → mag-in → rack`) för karbin, SMG och marksman, mobil 390×844 utan horisontell scroll, samt FPS med standardmatch (6 botar): **839 bildrutor, 3,34 ms = 299,5 fps**, p95 3,4 ms.
- **Blender- och komponent-QA:** [`docs/qa/blender-glb-verify.log`](docs/qa/blender-glb-verify.log) (4 props: 5 400 tris, 0 texturer, giltiga GLB:er), [`docs/qa/harbor-layout-clearance.log`](docs/qa/harbor-layout-clearance.log) (0 anmärkningar: min solid 0,28 m, botrutt 1,16 m, spawn 1,74 m, kompasskant 0,72 m, prop-gap 0,34 m), [`docs/qa/harbor-props-qa.log`](docs/qa/harbor-props-qa.log) (8/8 PASS; 0 konsol-/404-fel; 6 botar: **297,7 fps**, p95 3,5 ms; alla 35 resurser ready), [`docs/qa/weapon-rig-qa.json`](docs/qa/weapon-rig-qa.json) (18 spelmätningar, 0 konsol-/pageerror, 0 misslyckade anrop; fallback utan GLB-filer ger 0 pageerrors och centrerad reservsikt) och [`docs/qa/scope-hud-qa.json`](docs/qa/scope-hud-qa.json) (stor lins, crosshair dold, reload-ring ovanpå scopet; första ADS-inpaint 7–30 ms efter att gradient-ringen bytts mot border-bågar).

Tidigare QA-loggar (före denna uppgradering) finns kvar i [`docs/qa/`](docs/qa/): `full-qa-assets.log`, `asset-upgrade-qa.log` m.fl. QA-skripten ligger i `%TEMP%\grabox-qa` (inte i repot; `final-regression-qa.mjs`, `final-feature-qa.mjs`, `visual-upgrade-qa.mjs`, `final-visual-shots.mjs`, `pages-subpath-smoke.mjs`, `pages-live-smoke.mjs`, `pages-live-regression.mjs` m.fl.) och resultaten är kopierade till `docs/qa/`. Bygg- och testloggar för denna slutkörning: [`docs/qa/github-pages-build.log`](docs/qa/github-pages-build.log), [`docs/qa/github-pages-test.log`](docs/qa/github-pages-test.log); workflow- och live-QA-loggar: [`docs/qa/github-pages-live-workflow.log`](docs/qa/github-pages-live-workflow.log), [`docs/qa/github-pages-live-regression-qa.log`](docs/qa/github-pages-live-regression-qa.log), [`docs/qa/github-pages-live-subpath-qa.log`](docs/qa/github-pages-live-subpath-qa.log); loggar från föregående visuella slutbygge: `docs/qa/visual-upgrade-build.log`, `docs/qa/visual-upgrade-test.log`.

#### Kortare QA-matcher

Standardvärdena är alltid 25 kills / 10:00 / 6 botar. För snabb rök- och slutskärmstestning kan URL:en överstyra reglerna (endast för QA, aldrig spel-logik):

```text
/?kills=4&time=240&bots=1     # kort match till 4 kills
/?kills=1&time=120&bots=1     # testa slutskärm/Spela igen direkt
/?time=10&kills=25&bots=1     # testa tidsslut
```

För automatiserad diagnostik finns `window.__GRABOX__` (skrivskyddat): `getState()` returnerar fas, spelarposition/hälsa/vapen, botarnas position/hälsa/läge, poäng, timer m.m.; `getHud()` returnerar senaste HUD-snapshoten; `getAssets()` returnerar live-status (`pending`/`ready`/`failed`) för varje laddad resurs (props, botar, texturer, ljudgrupper); `getViewModel()` returnerar viewmodel-state, reloadStage, handmål, magasin/mantel och byte; `getEffects()` returnerar antal aktiva hylsor/decals/spår och deras kapacitet; `getSettings()` ger en kopia av inställningarna och `getAnnouncer()` visar announcerns volym, kö, spelade repliker, laddade röstfiler och fallback. `#ui-root[data-phase]`, `[data-testid=…]` och `hidden`-attribut används av QA-skripten. `?kills`, `?time` och `?bots` påverkar bara matchreglerna – inte vapen, karta eller AI.

## Tillgångar och ljud

Den tidigare procedurella/syntetiska basen har uppgraderats: i huvudflödet används **riktiga CC0-tillgångar** som laddas asynkront från `public/`. Alla externa filer som spelet pekar på laddas; de tre CC0-vapen-GLB:erna är kvar som dokumenterade statiska reservmodeller eftersom de saknar animerbara magasin/slutstycken (förstapersonsvyn använder den ledade riggen ovan). Samtliga filer, upphovspersoner, käll-URL:er och licenser listas i [`public/CREDITS.md`](public/CREDITS.md) (bearbetning i [`docs/credits-models.md`](docs/credits-models.md), [`docs/credits-audio.md`](docs/credits-audio.md) och [`docs/credits-textures.md`](docs/credits-textures.md)).

| Kategori | I spelet | Mängd | Källa | Licens |
| --- | --- | --- | --- | --- |
| Förstapersonsvapen | VK-72 karbin, M9 Vessla, RX-7 Marksman – ledad modulär arm-/vapenrigg i huvudvyn; 3 statiska CC0-GLB finns kvar som reserv/referens | 3 GLB (reserv) | Quaternius via Poly Pizza | CC0 1.0 |
| Sikten i förstapersonsvyn | VK-72 bakre ghost-ring + främre korn, RX-7 fasad kikartub med belagda linser och fäste – laddade via `GLTFLoader` | 3 GLB (original) | GRÅBOX, genererade i Blender 5.3.1 (`tools/blender_weapon_sights.py`) | CC0 1.0 |
| Fiender | SWAT-soldat med skelettanimationer + pistol i höger hand | 2 GLB | Quaternius via Poly Pizza | CC0 1.0 |
| Utomhusprops | Sjöcontainrar, trafikbarriärer, staketbarriärer, trälådor, tunnor – 58 instanser på Hamnfront 01 (palm-GLB:en kvar som reserv; 15 nordiska träd är procedurella) | 6 GLB (5 laddade) | Quaternius via Poly Pizza | CC0 1.0 |
| Hamnprops (Blender) | Korrugerade barriärer, trälådor, kabeltrummor och skrot-/bråtehögar – 28 instanser kring kompassrosen och torget | 4 GLB (original) | GRÅBOX, genererade i Blender 5.3.1 (`tools/generate_harbor_props.py`) | CC0 1.0 |
| Yttexturer | Betong (murar), korrugerad plåt (tak/dark), metallplatta, rostigt galler, asfalt (golv-overlay) – albedo + normal + roughness | 5 set / 15 JPG | Poly Haven | CC0 1.0 |
| Ljud (CC0) | Omladdning per vapen, reload-end, tomklick, hitmarker, kill-confirm, 5+5+5 fotsteg, 4 fiskmåsar | 26 laddade filer (WAV/OGG) | OpenGameArt (SpringySpringo, StarNinjas, BMacZero, LFA, Thimras, Rango Mango) + Kenney | CC0 1.0 |
| Ljud (ElevenLabs) | 3 torra skottagningar per vapen (VK-72, M9, RX-7) + 9 engelska announcer-röster | 9 WAV + 9 MP3 | ElevenLabs (https://elevenlabs.io), AI-genererade 2026-12-23 på användarens konto | Ej CC0 – ElevenLabs villkor (gratisplan) |

- **Modeller:** Förstapersonsvyn byggs av `viewmodel.ts` + `viewmodel-choreography.ts` + `viewmodel-animation.ts` + `viewmodel-carbine/smg/marksman.ts` + `viewmodel-hands.ts` med mjuka, ledade handskar/armar, magasin och slutstycken. Den nya `viewmodel-sights.ts` laddar de tre Blender-GLB:erna asynkront via `GLTFLoader` och monterar dem på siktlinjen (med en liten procedurell reserv om en fil skulle saknas). `viewmodel-assets.ts` finns kvar för de tre Quaternius CC0-GLB:erna (statiska enmesh-modeller; centrering/rotation/skalning enligt `WeaponViewModelAsset` i `src/data/weapons.ts`) som reserv/referens. `bot-swat.ts` + `bot-avatar-glb.ts` klonar SWAT-skelettet per bot och kör `AnimationMixer`. `asset-props.ts` placerar 58 Quaternius-instanser och `harbor-authored-props.ts` 28 Blender-instanser med `InstancedMesh` utanför kollisions- och waypoint-ytorna; alla modeller har riktiga material och kastar skuggor där det är relevant. Overcast-dekoren (pollare, tampar, skåp, rör, skyltar, pallar, tunnor, träd, vatten, kranar och lagerhus) är helt procedurella Three.js-grupper med delade material och canvastexturer – inga nya externa filer.
- **Texturer:** `surface-textures.ts` + `material-texture-upgrade.ts` + `materials.ts` laddar Poly Haven-kartorna asynkront och byter in albedo/normal/roughness på betong, plåt, metall och galler; `roofMetal`-tak får korrugerad plåt och hamnens målade golv får en tiling asfaltsstruktur. De målade canvas-texturerna är kvar som fallback tills filerna anlänt (eller om en fil saknas).
- **Ljud:** `sample-bank.ts` hämtar **29 ljudfiler** (26 CC0 + 3 valda torra ElevenLabs-vapenskott; sex tagningar ligger parkerade på disk, 35 totalt) och dekoder dem först när spelaren klickat på Spela/Spela igen (AudioContext skapas aldrig före gesten). Omladdning, tomklick, hitmarker, kill-confirm, fotsteg och fiskmåsar spelas från CC0-proven; vapenskott använder en fast tagning per vapen (**VK-72 `carbine-dry-01.wav`, M9 `smg-dry-02.wav` — vald för mest low-mid-kropp/punch — och RX-7 `marksman-dry-01.wav`**) med olika väg för spelare och botar (se nedan). Den gamla CC0-uppsättningen av vapenskott är borttagen ur repot. **Närfält:** `SHOT_SOURCES` markerar de valda tagningarna som `dry` med `leadIn: 0`; de är trimmade till attacken av `tools/fetch-elevenlabs.mjs` (RMS-matchade till −16/−14/−15 dBFS med mjuk peak-limiter, topp ≤ 0,92/0,92/0,94). `near-field.ts` spelar hela filen från attacken till slutet med bara mjuka 1,5/50 ms-fades – ingen slutklippning. `near-field-profile.ts` innehåller bara EQ och trim. Varje spelarskott är exakt en WAV-bufferkälla genom EQ-kedjan: highpass (80/110/48 Hz) → low shelf (+2,0/+1,2/+2,8 dB i hip) → presence-peak (2,1–2,6 kHz) → nivåtrim → master/limiter. Ingen reverb för spelarskott. **Variation:** `variation.ts` ger skott ±18 cents / ±4 % (duckade retriggers ×0,90 och halva detune-fönstret), hit ±12 / ±5 % och hylsor ±20 / ±8 %; cooldown 110/130/150 ms, hylsan skippas i sitt fönster. **Hylsljud:** på igen (`ENABLE_CASING_AUDIO = true`) med `CASING_LEVEL_TRIM = 0.72` (≈ −2,85 dB), 0,16–0,34 s fördröjning och egen 150 ms-gate: 2 brus + 4/4/5 mässingspartialer, bara spelarskott. **Botar:** samma fasta WAV per vapen, en per skott, med lägre gain (`0.62/(1 + d/18) * 0,97 * gate`), distans-lowpass, reverb och stabil per-bot-stereopan (`-0,5 / +0,5 / -0,3 / +0,3 / -0,42 / +0,42`); ingen synthreserv och aldrig hylsor. Ett headshot lägger en kort ljus ping ovanpå `hit`-provet; kill-confirm är en egen cue. Måsarna (`ambient-gulls.ts`) spelas glest och lågt ovanpå vind-/havsbädden. Syntetiska röster i `synth.ts`, `sfx-weapons.ts` och `sfx-feedback.ts` används för vapenhantering (tomklick, omladdning, byte), hopp/landning, skada/död, respawn, start-/slutfanfarer och ambiens; vapenskotten är helt WAV-baserade (saknad grupp = tyst).
- **Taktiska röst-callouts:** den fristående `announcer.ts` (med `announcer-lines.ts`, `announcer-queue.ts`, `announcer-audio.ts`, `announcer-playback.ts`, `announcer-types.ts`, `announcer-radio.ts`) äger en prioriterad kö, cooldown, egen röstkanal och duckning. Utlöses av matchstart, ledning tagen/förlorad, 3/5 kills i rad, sista 60 sekunderna, låg ammo/omladdning samt vinst/förlust. Rösterna är **engelska** – nio ElevenLabs-MP3:er i `public/audio/voice/` enligt [`docs/voice-lines.md`](docs/voice-lines.md) och manifestet från `tools/voice-manifest.mjs`. Saknade filer efterfrågas aldrig (manifestet listar bara befintliga); spelets `AudioManager` använder `fallback: 'silent'` – en saknad/oläsbar fil blir tyst utan 404 eller radioknapp. (Den fristående `Announcer`-modulen har fortfarande `'radio'` som standard för test/valfritt bruk.) Medan en replik talar duckas övriga röster till `VOICE_DUCK_GAIN` 0,72 (ca −2,85 dB) genom en egen nod mellan master och limiter; rösten går direkt till limitern i sin egen kanal. En högre prioritet fadear ut en lägre (80 ms) innan nästa startar, så två röster talar aldrig samtidigt. Volymen styrs av **Röst-/Announcer-volym** (`announcerVolume`, 0 = Av) och sparas i `grabox.settings.v1`. Rösten går genom komradio-kedjan i `announcer-radio.ts`: högpass 450 Hz → lågpass 3200 Hz → mjuk WaveShaper (tanh, drive 1,45, 2 049 punkter, 2×) → kompressor (tröskel −22 dB, knee 18 dB, 3:1, attack 5 ms, release 160 ms) → befintlig limiter, plus en 38 ms startblip och en 78 ms slutblip som startar 85 ms före filslut. Volymen ligger kvar på kanalens gain före kedjan; duckningen på `duck`-noden är oförändrad.
- **Avståndsdämpning & mix:** fientliga skott använder samma WAV-grupp som spelarens vapen men med `1/(1 + d/18)`-nivå, lowpass-dämpning, reverb och en stabil per-bot-stereopan (sex pan-slots i rosterordningen); spelarens skott är torra, centrerade och från attack till slut. Ingen synthreserv finns för skott. Master/limiter i `mix.ts` är oförändrade; announcer-duckningen är en separat gain-nod (`duck`) före limitern och rösten en egen kanal (`voice`) direkt till limitern. Se `src/audio/sample-bank.ts`, `src/audio/near-field.ts`, `src/audio/announcer.ts` och `src/audio/audio.ts`.
- **Ingen base64-data i `.ts`-filer.** Tunga statiska resurser ligger i `public/`; enhetstestet `tests/assets.test.ts` vaktar både filerna och CREDITS-dokumentationen.
- **Fallback:** om en enskild fil mot förmodan inte kan laddas behåller spelet den procedurella modellen/texturen eller syntesrösten för just den delen – utom vapenskott, som blir tysta utan WAV; inga konsolfel eller 404. Förstapersonsvapnen är alltid den ledade modulära riggen; de statiska GLB-vapnen laddas inte i huvudflödet. I den verifierade körningen var all status `ready` för samtliga laddade resurser.

## Felsökning

- **Muspekaren låser sig inte:** klicka igen och tillåt pointer lock för sidan; vissa inbäddade vyer blockerar den. Felbanner visas i överlägget. Efter Esc kan webbläsaren kräva en kort paus innan nästa låsning.
- **3D-vyn startar inte:** kontrollera WebGL 2 och hårdvaruacceleration. Renderaren visar en läsbar felpanel och loggar felet.
- **Ljud hörs inte:** ljudet startar först efter ett klick på Play/Play again (webbläsarnas autoplay-regler). Kontrollera flikens ljud och systemvolymen.
- **Låg FPS:** skuggor och 3D kräver GPU. Webbplatsen fungerar i mjukvarurendering men blir mycket långsam; använd en webbläsare med hårdvaruacceleration.
- **Porten 5180 är upptagen:** ändra `server.port` i `vite.config.ts`.
- **Fönstret är litet/smal:** HUD och överlägg är responsiva; spelet är främst avsett för tangentbord + mus. Touchstyrning finns inte.

## Historik / omfattning

- **Steg 1 (bevarat):** Vite + TypeScript + Three.js, gråboxarena, fast tidssteg, pointer lock, WASD/hopp, HUD. Den gamla kartan `ARENA_01` och dess tester ligger kvar för regressionskontroll.
- **Föregående steg (bevarat):** CC0-assetuppgraderingen med animerade SWAT-botar, riktiga utomhusprops, Poly Haven-texturer och inspelade ljudeffekter. De tre statiska Quaternius-vapen-GLB:erna finns kvar som reserv.
- **Föregående steg (bevarat):** **AAA-lyftet** – ledad modulär förstapersonsrigg med handskar/ärmar och tidsstyrda animationer för idle, walk/sprint, ADS, fire, reload, equip/swap; reload-ring med procent och "KLAR"; hylsor, spår och decals; tätare Hamnfront 01 med 2 749 boxar (853 solida), 73 Quaternius-props, 10 fordon, 76 fönsterpartier, balkonger, brandtrappa, 9 övergångsställen, flaggor/vimplar, rök, gnistor, aska, varningsljus, fåglar och 29 CC0-ljudfiler.
- **Föregående steg (bevarat):** **Visuellt lyft med Blender-pipeline** – tre fasad/ren Blender-GLB:er för VK-72:s tunna ghost-ring + främre korn och RX-7:s kikarsikte, inladdade via `GLTFLoader` med status och fallback; mjukare, rundade handskar/fingrar och tätare vänsterhandsstöd på VK-72, magasinföljande omladdningsgrepp och synlig mantelrörelse på alla tre vapen; större, ljusare RX-7 HUD-scope med skarpt duplex-hårkors, mil-dots och lätt metallring; fyra nya Blender-hamnprops (28 instanser; 5 400 tris, 16 instansierade mesh-delar) kring en nött kompassros med slitna gångstråk, oljefläckar, sprickor och tvålagers kontaktskuggor. Verifierat då med **16 testfiler / 110 tester**, **40/40 regressions-QA**, **33/33 feature-QA** och **16/16 visuell uppgraderings-QA**, 0 konsol-/pageerror, 0 misslyckade anrop/404, **299,5–299,9 fps** (6 botar, 300 Hz-tak) och oförändrad mobil layout.
- **Föregående steg (bevarat):** **GitHub Pages-deploy** – `base: '/GRABOX-ARENA/'` i Vite, `BASE_URL`-baserad `assetUrl()` för samtliga GLB-, ljud- och texturladdningar, `%BASE_URL%`-favicon, GitHub Actions-workflow för Pages (Node 22, `npm ci`, `npm run build`, `upload-pages-artifact@v3`, `deploy-pages@v4`). Spelet är livepublicerat och verifierat mot den riktiga adressen: workflow Build + Deploy gröna, **40/40 regressionschecks**, 35/35 resurser `ready`, 0 404/konsol-/pageerror under `/GRABOX-ARENA/`.
- **Föregående steg (bevarat):** **Combat-feel-pass** (branchen `feat/combat-feel`) – fyra hitmarker-varianter (body/headshot/kill/headshot-kill) med HUVUD-etikett och ringpulsar, renare ELIMINERAD-kill-confirm, killfeed max 4 rader / 4 s; kontrollerad pitch-/gain-variation med cooldown för skott, träffar och hylsor, syntetisk hylsklang och ljus headshot-ping; inställningar i meny/paus för hipfire-känslighet (30–250 %), ADS-känslighet (20–200 %), scope-multiplikator (50–150 %, bara RX-7 i ADS) och fem riktmedelsfärger, sparat säkert under `grabox.settings.v1` med fallback vid privat läge/korrupt data. `lookScale` bärs i `PlayerInputFrame` och appliceras exakt en gång i `PlayerController`; standard ADS är kvar på 0,72. **25 testfiler / 192 tester**, **73/73 fokuserad browser-QA**, **40/40 regressions-QA** och **33/33 feature-QA** mot slutbygget, 0 konsol-/pageerror/0 misslyckade anrop.
- **Föregående steg (bevarat):** **Ljudoverhaul – torra vapenljud & taktiska röster** (branchen `feat/audio-overhaul-voices`) – VK-72/M9/RX-7 spelar hela sin attack/kropp/svans (endast inbakad tyst `leadIn` hoppas över) med fylligare lågmid, lägre highpass, starkare lager/EQ och bibehållen variation, hylsor, automateld-duckning och master/limiter. `sample-bank.ts` har en tydlig `SHOT_SOURCES`-tabell. Ett fristående announcer-system gav då svenska callouts med prioriterad kö, cooldown, duckning, manifest/radio-fallback och inställningen Röst-/Announcer-volym (0 = Av) i `grabox.settings.v1`. Inga externa ljudfiler ingick då; detaljer, mätvärden, filändringar och QA i [`HANDOFF.md`](HANDOFF.md).
- **Föregående steg (bevarat):** **ElevenLabs-ljudpaket – engelska announcer-röster & torra vapenskott** (branchen `feat/elevenlabs-audio-pack`) – nio engelska callouts (TTS, `eleven_multilingual_v2`, MP3) ersätter de svenska; nio torra vapen-SFX (t.ex. tre tagningar per vapen, `eleven_text_to_sound_v3`, WAV) är nu de aktiva skotten i `SHOT_SOURCES` (`dry`, `leadIn: 0`), RMS-matchade till samma nivåer som de gamla proven. `tools/fetch-elevenlabs.mjs` läser nyckeln från `.env` och genererar/skippar filer, loggar teckenåtgång och uppdaterar manifestet; `tools/elevenlabs-spec.mjs` + `elevenlabs-wav.mjs` håller data respektive trim/RMS/limiter. Begärd Voice Library-röst (Jacob L.) avvisas med 402 på gratisplanen → filerna använder fallback-rösten Adam; efter uppgradering kör `--only tts --force`. Announcer-fallback i spelet är tyst (`'silent'`); gamla CC0-WAV låg då kvar som oladdade reserver (de togs bort i ett senare pass). **29 testfiler / 273 tester**, **22/22 HTTP-kontroller** (inget 404), inga browser-/lyssnar-QA i detta pass. Detaljer i [`HANDOFF.md`](HANDOFF.md), [`docs/voice-lines.md`](docs/voice-lines.md) och [`docs/credits-audio.md`](docs/credits-audio.md).
- **Föregående steg (bevarat):** **Single-WAV playerskott – dubbelljudet borttaget** (branchen `fix/single-wav-player-shots`, från `feat/english-game-text`) – varje VK-72/M9/RX-7-skott spelar exakt en ElevenLabs-WAV genom den befintliga EQ-kedjan (0 syntetiska skottlager, 0 oscillatorer/brus vid skottet, ingen synth-fallback för spelaren), följd av en separat, fördröjd hylsa. De tre oanvända Tabasco-CC0-WAV:erna är borttagna och krediteringen matchar de 35 laddade filerna. **31 testfiler / 292 tester**, `npm run build` grönt (191 moduler, JS `index-Cit1wQq6.js` 1 112,68 kB / 301,36 kB gzip, CSS `index-BplyqgFI.css`), **75/75 WebAudio-/browser-QA**, 0 konsol-/pageerror/0 HTTP≥400; exakt per-skott-trace i [`docs/qa/shot-audio-trace-qa.log`](docs/qa/shot-audio-trace-qa.log) och [`tests/audio-shot-trace.test.ts`](tests/audio-shot-trace.test.ts). Detaljer i [`HANDOFF.md`](HANDOFF.md); tidigare engelska lokalisering kvar i [`docs/qa/english-game-text-qa.log`](docs/qa/english-game-text-qa.log).
- **Nuvarande steg:** **Mulen nordisk hamn – AAA-lyft av Harborfront 01** (branchen `feat/map-nordic-overcast`, från `main`/`c7992d9`) – overcast gradient-skybox + `FogExp2` i kall blågrått, mjukt hemi-/riktningsljus med lågkontrastiga skuggor, ACES-exponering, varm natrium-/amberkontrast (arbetslampor, kajlyktor, floodlightmastar, blinkfyrar), regnvåta PBR-ytor med våt-roughness/pölar/fuktband/rost, blekta slitna markeringar, nya nordiska hamnprops (pollare, tampar, skåp, rör, skyltar, pallar, tunnor, livbojar), kranar/lagerhus/fartyg i fjärran, nordiska träd i stället för palmer samt animerat hav, regnig fontändamm, regnsträck och långsamt blinkande varningsljus. **Ingen ändring i `src/sim/`, kollisioner, spawns eller waypoints.** Före/efter-skärmdumpar, mätningar och QA-loggar: [`docs/screenshots/81-overcast-before-after-contact.png`](docs/screenshots/81-overcast-before-after-contact.png), [`docs/qa/overcast-pass-qa.log`](docs/qa/overcast-pass-qa.log) och [`HANDOFF.md`](HANDOFF.md).
- **Föregående steg (bevarat):** **M9 `-02`, komradio, hylsor tillbaka & lätt variation** (ocommittat arbetsträd ovanpå `fix/casing-off-bot-wavs`, HEAD `9b3f9c4`) – M9 spelar `smg-dry-02.wav` (mest low-mid-kropp/punch av SMG-tagningarna), VK-72/RX-7 stannar på `-01`; announcer-rösten får en komradio-kedja (högpass 450 Hz → lågpass 3200 Hz → mjuk WaveShaper → kompressor) med korta squelch-blipar vid start/slut, medan volym och duckning är oförändrade; hylsljudet är på igen (`ENABLE_CASING_AUDIO = true`, `CASING_LEVEL_TRIM = 0.72`) och variationen är lätt (±18 cents / ±4 % för skott, duckade ×0,90); `[GRÅBOX] Player shot WAV`-loggen är borttagen. **32 testfiler / 302 tester**, `npm run build` grönt (192 moduler, JS `index-DHQbmq5R.js` 1 112,66 kB / 301,82 kB gzip, CSS `index-BplyqgFI.css`), **59/59 WebAudio-/browser-QA**, 0 konsol-/pageerror/warning/0 HTTP≥400; loggar i [`docs/qa/final-audio-pass-announcer-radio.log`](docs/qa/final-audio-pass-announcer-radio.log), [`final-audio-pass-shots-casing-variation.log`](docs/qa/final-audio-pass-shots-casing-variation.log) och [`final-audio-pass-test.log`](docs/qa/final-audio-pass-test.log). Detaljer i [`HANDOFF.md`](HANDOFF.md).
- **Föregående steg (bevarat):** **Casing av + botarnas ElevenLabs-WAV-röst** (branchen `fix/casing-off-bot-wavs`, från `fix/single-wav-player-shots`) – det syntetiska hylsljudet är avstängt via `ENABLE_CASING_AUDIO = false` (inga fördröjda brus-/oscillatornoder efter skott; rösten finns kvar bakom flaggan), och botarna spelar uteslutande de nio ElevenLabs-WAV:erna med bibehållen låg gain, distans-lowpass, reverb och ny stabil per-bot-stereopan (`-0,5 / +0,5 / -0,3 / +0,3 / -0,42 / +0,42`). Syntetisk `playShot`/recepten är borttagna, `src/sim/` är orörd och saknad WAV ger tystnad. **32 testfiler / 299 tester**, `npm run build` grönt (191 moduler, JS `index-CjyYfwe9.js` 1 110,02 kB / 300,75 kB gzip, CSS `index-BplyqgFI.css`), **143/143 WebAudio-/browser-QA**, 0 konsol-/pageerror/0 HTTP≥400; loggar i [`docs/qa/casing-off-bot-wav-qa.log`](docs/qa/casing-off-bot-wav-qa.log) och [`casing-off-bot-wav-test.log`](docs/qa/casing-off-bot-wav-test.log). Detaljer i [`HANDOFF.md`](HANDOFF.md).
