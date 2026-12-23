# CREDITS — CC0-tillgångar i GRÅBOX

GRÅBOX använder riktiga, fritt nedladdade tillgångar i `public/models/`,
`public/audio/` och `public/textures/`, plus en serie originalmodeller som
genereras i Blender för projektet. **Alla filer nedan är CC0 1.0 Universal**
(public domain dedication, https://creativecommons.org/publicdomain/zero/1.0/) –
inga attributioner krävs, men upphovspersonerna listas här för spårbarhet och
tack. Alla nedladdningar lyckades; ingen källa blockerades och ingen modell,
textur eller ljudfil behövde ersättas med egna primitiver/syntes i huvudflödet.
Syntetiska WebAudio-röster finns bara kvar som tyst fallback om en fil inte kan
laddas.

Detaljerade bearbetningsanteckningar finns i
[`../docs/credits-models.md`](../docs/credits-models.md),
[`../docs/credits-audio.md`](../docs/credits-audio.md) och
[`../docs/credits-textures.md`](../docs/credits-textures.md).

## 1. 3D-modeller — `public/models/` (18 st, CC0 1.0)

De externa modellerna är skapade av **Quaternius** (https://quaternius.com/) och
hämtade från **Poly Pizza** via `https://static.poly.pizza/<resurs-id>.glb`.
Den nya siktes- och hamnprops-serien är originalverk för GRÅBOX, procedurellt
byggda och exporterade i **Blender 5.3.1** med skripten i `tools/`.

### Förstapersonsvapen

| Fil | Titel | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `models/weapons/carbine-assault-rifle.glb` | Assault Rifle | Quaternius | https://poly.pizza/m/K2lXTYFSLC | CC0 1.0 |
| `models/weapons/smg-submachine-gun.glb` | Submachine Gun | Quaternius | https://poly.pizza/m/7ehatxr7FY | CC0 1.0 |
| `models/weapons/marksman-sniper-rifle.glb` | Sniper Rifle | Quaternius | https://poly.pizza/m/ASOMZIErq3 | CC0 1.0 |

### Karaktärer / botar

| Fil | Titel | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `models/characters/swat.glb` | SWAT (riggad, 24 animationer) | Quaternius | https://poly.pizza/m/Btfn3G5Xv4 | CC0 1.0 |
| `models/characters/pistol.glb` | Pistol (botsidarm) | Quaternius | https://poly.pizza/m/Jyn9qex4ba | CC0 1.0 |

### Utomhusprops på Hamnfront 01

| Fil | Titel | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `models/props/crate.glb` | Crate | Quaternius | https://poly.pizza/m/3VGWnZPXmG | CC0 1.0 |
| `models/props/traffic-barrier.glb` | Traffic Barrier | Quaternius | https://poly.pizza/m/cM3aJPU9NS | CC0 1.0 |
| `models/props/palm-tree.glb` | Palm Tree | Quaternius | https://poly.pizza/m/A6cKJYFsIb | CC0 1.0 |
| `models/props/shipping-container.glb` | Shipping Container | Quaternius | https://poly.pizza/m/dQXRtm5GbO | CC0 1.0 |
| `models/props/barrel.glb` | Barrel | Quaternius | https://poly.pizza/m/ONdghDBByN | CC0 1.0 |
| `models/props/barrier-large.glb` | Barrier Large | Quaternius | https://poly.pizza/m/gLbBiYwt7l | CC0 1.0 |

### Sikten och hamnprops byggda i Blender för GRÅBOX (7 st, CC0 1.0)

Alla sju är egenproducerade originalmodeller utan externa texturer eller
nedladdade meshar. De genereras om med skripten i `tools/` (se `HANDOFF.md`);
`.glb`-filerna i `public/models/` är de färdiga, fasade exportfilerna.

| Fil | Titel | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `models/weapons/vk72-rear-sight.glb` | VK-72 bakre ghost-ring-sikte | GRÅBOX (Blender 5.3.1) | `tools/blender_weapon_sights.py` | CC0 1.0 |
| `models/weapons/vk72-front-sight.glb` | VK-72 främre korn med bågskydd | GRÅBOX (Blender 5.3.1) | `tools/blender_weapon_sights.py` | CC0 1.0 |
| `models/weapons/rx7-scope.glb` | RX-7 kikarsikte med fasad tub | GRÅBOX (Blender 5.3.1) | `tools/blender_weapon_sights.py` | CC0 1.0 |
| `models/props/harbor/corrugated-barrier.glb` | Korrugerad byggbarriär | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_props.py` | CC0 1.0 |
| `models/props/harbor/supply-crate.glb` | Detaljerad trälåda | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_props.py` | CC0 1.0 |
| `models/props/harbor/cable-drum.glb` | Kabeltrumma | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_props.py` | CC0 1.0 |
| `models/props/harbor/scrap-pile.glb` | Skrot- och bråtehög | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_props.py` | CC0 1.0 |

**Bearbetning av Blender-modellerna:** geometrin byggs med bmesh/primitiver,
fasas med bevels och exporteras som glTF 2.0 (GLB) med PBR-material och utan
inbäddade bilder eller animationer. Siktena ligger i vapnets lokala rum (meter,
Y upp, mynning mot −Z) och laddas av `src/render/viewmodel-sights.ts` via
`GLTFLoader`; hamnpropsen normaliseras och instansieras i
`src/render/harbor-authored-props.ts`. Materialnamn, triangelantal och
siktlinjeorigon dokumenteras i respektive skripts toppkommentar.

**Bearbetning av Quaternius-modellerna:** filerna är oförändrade meshar. De centreras, roteras och skalas
vid laddning (vapen 0,76–1,28 m; bot 1,89 m; props i verklig skala). Materialens
färger/ytor har justerats för Hamnfrontens ljus i `src/render/viewmodel-assets.ts`,
`bot-avatar-glb.ts` och `asset-props.ts`. Vapen- och ADS-poserna ligger i
`src/data/weapons.ts`; SWAT:ens animationer spelas via `AnimationMixer`.

**Viktig anmärkning om förstapersonsvapnen:** de tre Quaternius-GLB:erna är
statiska enmesh-modeller utan separata magasin-/slutstycken och utan
animationsklipp. För att få riktiga arm-/handrörelser, magasin ut/in och
mantel-/slutstyckescykler använder huvudvyn den ledade modulära riggen i
`src/render/viewmodel*.ts` (se README). GLB-vapnen ligger kvar i `public/` som
dokumenterade CC0-tillgångar/reserv och kan bytas in igen om en framtida källa
har animerbara delar.

## 2. Ljudeffekter — `public/audio/` (29 filer, CC0 1.0)

### Vapenskott — ”Gunshot Sounds” av **Tabasco**

Källa: https://opengameart.org/content/gunshot-sounds (filen `sounds.zip`) · CC0 1.0

| Lokal fil | Original | Bearbetning |
| --- | --- | --- |
| `audio/weapons/carbine-shot.wav` | `sks.wav` (skott 0,325–1,03 s) | Trimmad, normaliserad till 0,92, fade in/out |
| `audio/weapons/smg-shot.wav` | `cz.wav` (skott 2,805–3,47 s) | Trimmad, normaliserad till 0,92, fade in/out |
| `audio/weapons/marksman-shot.wav` | `mosin.wav` (skott 0,418–1,38 s) | Trimmad, normaliserad till 0,94, fade in/out |

### Omladdning, tomklick och mekanik

| Lokal fil | Original | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `audio/reload/carbine-reload.wav` | `assaultriflereload1_0.wav` | SpringySpringo | https://opengameart.org/content/gun-reload-sounds | CC0 1.0 |
| `audio/reload/smg-reload.wav` | `gunreload1.wav` | SpringySpringo | https://opengameart.org/content/gun-reload-sounds | CC0 1.0 |
| `audio/reload/marksman-reload.ogg` | `gun_reload.2.ogg` | StarNinjas | https://opengameart.org/content/2-gun-reloads | CC0 1.0 |
| `audio/reload/reload-end.wav` | `clipload2.wav` | BMacZero | https://opengameart.org/content/gun-reload-sound-effects | CC0 1.0 |
| `audio/weapons/empty-click.wav` | `equipmentclicks.wav` (klick 0,105–0,37 s) | LFA | https://opengameart.org/content/equipment-clicks-ii | CC0 1.0 |

**Bearbetning:** wav-filerna är trimmade/DC-borttagna/peak-normaliserade och
fade:ade i Python; marksman-ogg:n är omdöpt oförändrad. Se `docs/credits-audio.md`.

### Feedback

| Lokal fil | Original | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `audio/feedback/hitmarker.ogg` | `select_001.ogg` | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 |
| `audio/feedback/kill-confirm.ogg` | `confirmation_001.ogg` | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 |

### Fotsteg

| Lokala filer | Original | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `audio/footsteps/concrete-01.ogg`, `audio/footsteps/concrete-02.ogg`, `audio/footsteps/concrete-03.ogg`, `audio/footsteps/concrete-04.ogg`, `audio/footsteps/concrete-05.ogg` | `footstep_concrete_000.ogg` … `footstep_concrete_004.ogg` | Kenney | https://kenney.nl/assets/impact-sounds | CC0 1.0 |
| `audio/footsteps/wood-01.ogg`, `audio/footsteps/wood-02.ogg`, `audio/footsteps/wood-03.ogg`, `audio/footsteps/wood-04.ogg`, `audio/footsteps/wood-05.ogg` | `footstep_wood_000.ogg` … `footstep_wood_004.ogg` | Kenney | https://kenney.nl/assets/impact-sounds | CC0 1.0 |
| `audio/footsteps/metal-01.wav`, `audio/footsteps/metal-02.wav`, `audio/footsteps/metal-03.wav`, `audio/footsteps/metal-04.wav`, `audio/footsteps/metal-05.wav` | `metal_steps_01, 04, 06, 09, 12.wav` | Thimras | https://opengameart.org/content/metal-footsteps-on-concrete | CC0 1.0 |

**Bearbetning:** Kenney-ogg:erna är oförändrade (omdöpta); metallstegen är
konverterade 24→16-bit PCM, normaliserade till 0,78 och fade:ade.

### Hamnambient — fiskmåsar

| Lokala filer | Original | Upphovsperson | Källa | Licens |
| --- | --- | --- | --- | --- |
| `audio/ambient/gull-01.wav`, `audio/ambient/gull-02.wav`, `audio/ambient/gull-03.wav`, `audio/ambient/gull-04.wav` | `Seagull Ambient 1, 3, 6, 7.wav` | Rango Mango | https://opengameart.org/content/solo-seagull-sound-effects | CC0 1.0 |

**Bearbetning:** oförändrade stereo-WAV (44,1 kHz / 16-bit, 0,9–3,9 s), bara
omdöpta. De spelas glest (en mås var 6–15:e sekund, ibland med ett kort svar)
och lågt ovanpå vind-/havsbädden via `src/audio/ambient-gulls.ts`.

**Uppspelning:** `src/audio/sample-bank.ts` hämtar alla 29 filer asynkront.
Först efter CTA-klicket (Spela/Spela igen) skapas AudioContext och filerna
dekodas. Skott, omladdningar, tomklick, hitmarker, kill-confirm, fotsteg och
måsar spelas från proven med distansdämpning, slumpad
tonhöjd/nivå och samma reverb/master/limiter som tidigare. Syntetiska röster
används endast som fallback samt för hopp/landning, skada/död, respawn,
start-/slutfanfarer och vapenbyte.

## 3. Texturer — `public/textures/` (15 JPG, CC0 1.0)

Alla är hämtade från **Poly Haven** (https://polyhaven.com/license anger CC0
1.0), 1k JPEG via `https://api.polyhaven.com/files/<asset>`. Filerna är
oförändrade; de används som albedo/normal/roughness. Se
`docs/credits-textures.md` för användning och bearbetning.

| Asset | Titel | Upphovspersoner | Källa | Lokala filer |
| --- | --- | --- | --- | --- |
| `concrete_wall_008` | Concrete Wall 008 | Dario Barresi, Charlotte Baglioni | https://polyhaven.com/a/concrete_wall_008 | `textures/concrete_wall_008_diff_1k.jpg`, `textures/concrete_wall_008_nor_gl_1k.jpg`, `textures/concrete_wall_008_rough_1k.jpg` |
| `corrugated_iron_02` | Corrugated Iron 02 | Jenelle van Heerden, Sergej Majboroda | https://polyhaven.com/a/corrugated_iron_02 | `textures/corrugated_iron_02_diff_1k.jpg`, `textures/corrugated_iron_02_nor_gl_1k.jpg`, `textures/corrugated_iron_02_rough_1k.jpg` |
| `metal_plate` | Metal Plate | Rob Tuytel | https://polyhaven.com/a/metal_plate | `textures/metal_plate_diff_1k.jpg`, `textures/metal_plate_nor_gl_1k.jpg`, `textures/metal_plate_rough_1k.jpg` |
| `metal_grate_rusty` | Metal Grate Rusty | Rob Tuytel, Dimitrios Savva | https://polyhaven.com/a/metal_grate_rusty | `textures/metal_grate_rusty_diff_1k.jpg`, `textures/metal_grate_rusty_nor_gl_1k.jpg`, `textures/metal_grate_rusty_rough_1k.jpg` |
| `asphalt_floor` | Asphalt Floor | eye-candy.xyz | https://polyhaven.com/a/asphalt_floor | `textures/asphalt_floor_diff_1k.jpg`, `textures/asphalt_floor_nor_gl_1k.jpg`, `textures/asphalt_floor_rough_1k.jpg` |

**Integrering:** `src/render/surface-textures.ts` + `src/render/materials.ts`
bygger asynkront in betong (väggar/barriärer), korrugerad plåt (plåttak/dark),
metallplatta, galler och asfalt (tiling-overlay på Hamnfrontens målade golv).
De tidigare procedurella texturerna används som fallback tills filerna laddats
eller om en fil skulle saknas. `roofMetal`-taken använder corrugated_iron_02.

## Verifiering (sammanfattning)

- `npm run build`: typkontroll + Vite-bygge grönt.
- `npm test`: alla enhetstester gröna (inkl. ny tillgångsinventering).
- Browser-QA mot produktionsbygget: samtliga 18 modeller på disk och alla
  laddade modellstatusar (15 st, inkl. 3 siktes-GLB och 4 hamnprops-GLB) `ready`, 5/5 texturer
  `ready`, 29/29 ljudfiler hämtade (HTTP 200), dekodade och spelade
  (skott för alla tre vapen, omladdning, reload-end, tomklick, hitmarker,
  kill-confirm, fotsteg, måsar) – inga 404:or, inga konsol- eller pageerror.
- Läs `window.__GRABOX__.getAssets()` för live-status per resurs.

## Källor i sammanfattning

| Källa | Innehåll | Licens | Webbplats |
| --- | --- | --- | --- |
| Quaternius / Poly Pizza | 3 vapen-GLB (reserv), SWAT-bot, pistol, 6 utomhusprops | CC0 1.0 | https://quaternius.com/ · https://poly.pizza/ |
| GRÅBOX / Blender 5.3.1 | 3 siktes-GLB + 4 hamnprops-GLB (egenproducerade original) | CC0 1.0 | `tools/blender_weapon_sights.py` · `tools/generate_harbor_props.py` |
| Poly Haven | 5 texturutppsättningar (15 JPG) | CC0 1.0 | https://polyhaven.com/ |
| OpenGameArt | 3 vapenskott, 3 omladdningar, reload-click, tomklick, 5 metallfotsteg, 4 måsprover | CC0 1.0 | https://opengameart.org/ |
| Kenney | hitmarker, kill-confirm, 10 betong-/träfotsteg | CC0 1.0 | https://kenney.nl/ |

Ingen URL misslyckades under nedladdningen; därför finns ingen URL att rapportera
som blockerad och ingen fil är ersatt av egen primitiv/syntes i huvudflödet.
