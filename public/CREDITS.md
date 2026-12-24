# CREDITS — CC0-tillgångar i GRÅBOX

GRÅBOX använder riktiga, fritt nedladdade tillgångar i `public/models/`,
`public/audio/` och `public/textures/`, plus en serie originalmodeller som
genereras i Blender för projektet. **Alla CC0-filer nedan är CC0 1.0 Universal**
(public domain dedication, https://creativecommons.org/publicdomain/zero/1.0/) –
inga attributioner krävs, men upphovspersonerna listas här för spårbarhet och
tack. **Undantag:** nio engelska announcer-röster och nio torra vapen-SFX är
genererade med ElevenLabs (2026-12-23) och är **inte CC0**; de listas separat i
avsnitt 2 med källa, röst/modell och användningsvillkor.
Syntetiska WebAudio-röster används för vapenhantering, hopp/landning,
skada/död, respawn, fanfarer, ambiens och hylsklang. Vapenskott (spelare och
botar) är helt WAV-baserade och blir tysta om en fil inte kan laddas;
hylsklangen är på igen (`ENABLE_CASING_AUDIO = true`) men spelar mjukare.

Detaljerade bearbetningsanteckningar finns i
[`../docs/credits-models.md`](../docs/credits-models.md),
[`../docs/credits-audio.md`](../docs/credits-audio.md) och
[`../docs/credits-textures.md`](../docs/credits-textures.md).

## 1. 3D-modeller — `public/models/` (24 st, CC0 1.0)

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
| `models/harbor-hero/gantry-crane.glb` | Portalkran (hero) | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_v2.py` | CC0 1.0 |
| `models/harbor-hero/distant-ship.glb` | Kustlastfartyg (hero) | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_v2.py` | CC0 1.0 |
| `models/harbor-hero/bollard-rope.glb` | Gjutjärnspollare med tross | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_v2.py` | CC0 1.0 |
| `models/harbor-hero/worn-pallet.glb` | Sliten träpall | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_v2.py` | CC0 1.0 |
| `models/harbor-hero/electrical-cabinet.glb` | Elskåp med driftlampa | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_v2.py` | CC0 1.0 |
| `models/harbor-hero/conduit-run.glb` | Konduktörssträcka (4 m) | GRÅBOX (Blender 5.3.1) | `tools/generate_harbor_v2.py` | CC0 1.0 |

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

## 2. Ljudeffekter — `public/audio/` (29 laddade filer: 26 CC0 + 3 ElevenLabs; 35 på disk; plus 9 röster)

`sample-bank.ts` laddar 29 filer: 26 CC0-ljud och tre valda ElevenLabs-genererade
vapenskott (en fast tagning per vapen). Alla nio vapenskott ligger kvar på disk;
sex av dem är parkerade reserver som inte laddas. Dessutom finns nio
ElevenLabs-röster i `public/audio/voice/`.
ElevenLabs-filerna är AI-genererade och omfattas **inte** av CC0-förklaringen;
de krediteras i slutet av detta avsnitt. Fullständig spårbarhet och bearbetning:
[`../docs/credits-audio.md`](../docs/credits-audio.md).

### Vapenskott — aktiva: ElevenLabs-tagningar (ej CC0)

Nio torra WAV-filer, tre per vapen, genererade 2026-12-23 med ElevenLabs Sound
Effects (`eleven_text_to_sound_v3`, `wav_44100`). **Upphovsperson/källa:**
ElevenLabs (https://elevenlabs.io), genererade på användarens konto via
`tools/fetch-elevenlabs.mjs`. **Licens/användningsrätt:** AI-genererat, inte CC0;
följer ElevenLabs villkor för kontots plan (gratisplan vid genereringen).
Promptar: `tools/elevenlabs-spec.mjs`; mätvärden:
`docs/qa/elevenlabs-pack-generation.json`.

**Aktiv tagning per vapen:** VK-72 `carbine-dry-01.wav`, M9
`smg-dry-02.wav`, RX-7 `marksman-dry-01.wav` (`SHOT_SOURCES` i
`src/audio/sample-bank.ts`). Övriga sex tagningar är parkerade på disk och
laddas inte. M9-valet (`-02`) gjordes för att den har starkast low-mid-kropp
(60–150 Hz) och hårdast attack; se `docs/credits-audio.md`.

| Lokal fil | Vapen | Bearbetning |
| --- | --- | --- |
| `audio/weapons/carbine-dry-01.wav` | VK-72 Karbin | trim till attack, RMS −16,2 dBFS, topp 0,919, 0,50 s |
| `audio/weapons/carbine-dry-02.wav` | VK-72 Karbin | trim till attack, RMS −16,2 dBFS, topp 0,920, 0,84 s |
| `audio/weapons/carbine-dry-03.wav` | VK-72 Karbin | trim till attack, RMS −16,5 dBFS, topp 0,920, 0,67 s |
| `audio/weapons/smg-dry-01.wav` | M9 Vessla | trim till attack, RMS −14,1 dBFS, topp 0,909, 0,53 s |
| `audio/weapons/smg-dry-02.wav` | M9 Vessla | trim till attack, RMS −15,3 dBFS, topp 0,920, 0,37 s |
| `audio/weapons/smg-dry-03.wav` | M9 Vessla | trim till attack, RMS −14,6 dBFS, topp 0,920, 0,74 s |
| `audio/weapons/marksman-dry-01.wav` | RX-7 Marksman | trim till attack, RMS −15,1 dBFS, topp 0,940, 0,66 s |
| `audio/weapons/marksman-dry-02.wav` | RX-7 Marksman | trim till attack, RMS −15,6 dBFS, topp 0,940, 1,04 s |
| `audio/weapons/marksman-dry-03.wav` | RX-7 Marksman | trim till attack, RMS −15,2 dBFS, topp 0,940, 0,74 s |

**Bearbetning:** `tools/elevenlabs-wav.mjs` trimmar tystnad, RMS-matchar med mjuk
peak-limiter, 0,5 ms in-/20 ms ut-fade och skriver 44,1 kHz stereo PCM16.
Spelarens skott är torra från attack till slut; botar spelar samma filer med
lägre gain, lowpass, reverb och per-bot-stereopan. Detaljer i `docs/credits-audio.md`.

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

**Uppspelning:** `src/audio/sample-bank.ts` hämtar de 29 laddade filerna asynkront.
Först efter CTA-klicket (Spela/Spela igen) skapas AudioContext och filerna
dekodas. Skott, omladdningar, tomklick, hitmarker, kill-confirm, fotsteg och
måsar spelas från proven med distansdämpning, slumpad
tonhöjds-/nivåvariation och samma reverb/master/limiter som tidigare. Spelarens
egna VK-72/M9/RX-7-skott använder sin fasta tagning (VK-72/RX-7 `-01`, M9
`-02`): hela den trimmade filen från attacken (`'dry'`, `leadIn: 0`) med mjuka
1,5/50 ms-fades, genom en subtil hip↔ADS-EQ. Endast den ena WAV-tagningen
spelas; syntetiska attack-/mekaniklager och synth-fallback för playerskott är
borttagna. En lätt pitch-/gainvariation (±18 cents / ±4 %, duckade retriggers
×0,90) läggs på av `variation.ts`. Hylsklangen är på igen
(`ENABLE_CASING_AUDIO = true`) och mjukare (`CASING_LEVEL_TRIM = 0,72`): 2 brus
+ 4/4/5 mässingspartialer 0,16–0,34 s efter skottet, med egen 150 ms-gate.
Fientliga skott spelar samma WAV-bibliotek, en tagning per skott, med lägre gain
(`0.62/(1 + d/18)`), lowpass-muffle, reverb och stabil per-bot-stereopan. Det
finns ingen synth-fallback för botar heller; saknas WAV-gruppen blir skottet
tyst. Taktiska röst-callouts är nio engelska MP3:er i
`public/audio/voice/` (manifest + `docs/voice-lines.md`); saknas en fil blir
spelet tyst (`fallback: 'silent'`) och inga saknade filer efterfrågas. Rösten
går genom komradio-kedjan i `announcer-radio.ts` (högpass 450 Hz → lågpass
3200 Hz → mjuk WaveShaper → kompressor) med korta squelch-blipar vid start/slut;
volymreglaget och duckningen är oförändrade.
Bearbetningen beskrivs i `docs/credits-audio.md`. Syntetiska röster används för
vapenhantering (tomklick, omladdning, vapenbyte), hopp/landning, skada/död,
respawn, start-/slutfanfarer och ambiens – inte för vapenskott.

### Taktiska röst-callouts — `public/audio/voice/` (9 MP3, ElevenLabs, ej CC0)

Genererade 2026-12-23 med ElevenLabs Text-to-Speech (`eleven_multilingual_v2`,
`mp3_44100_128`), upphovsperson/källa: **ElevenLabs** (https://elevenlabs.io),
genererade på användarens konto. **Licens/användningsrätt:** AI-genererat, inte
CC0; följer ElevenLabs villkor för kontots plan (gratisplan vid genereringen).
Begärd röst: Jacob L. – Military & Tactical Commander
(`qQ6yw8h6WDUGtFoZPHRq`, Voice Library). Kontots gratisplan får `402
paid_plan_required` för Voice Library-röster via API, så filerna är genererade
med premade-fallbacken Adam – Dominant, Firm (`pNInz6obpgDQGcFmaJgB`); kör
`node tools/fetch-elevenlabs.mjs --only tts --force` efter uppgradering för att
byta till den begärda rösten. Totalt 169 tecken över nio repliker. Se
`docs/voice-lines.md` och `docs/qa/elevenlabs-pack-generation.json`.

| Lokal fil | Engelsk replik |
| --- | --- |
| `audio/voice/match-start.mp3` | Team Deathmatch. Weapons free. |
| `audio/voice/lead-taken.mp3` | Taking the lead. |
| `audio/voice/lead-lost.mp3` | Enemy in the lead. |
| `audio/voice/killstreak-3.mp3` | Three in a row. Keep it up. |
| `audio/voice/killstreak-5.mp3` | Five in a row. Unstoppable. |
| `audio/voice/final-60.mp3` | Sixty seconds left. |
| `audio/voice/low-ammo.mp3` | Low ammo. Reload. |
| `audio/voice/victory.mp3` | Victory. |
| `audio/voice/defeat.mp3` | Defeat. |

Manifestet `audio/voice/manifest.json` listar exakt de filer som finns; endast
listade filer hämtas (inga 404:or). Saknas/oläsbar fil → tyst fallback i spelet.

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
| OpenGameArt | 3 omladdningar, reload-click, tomklick, 5 metallfotsteg, 4 måsprover | CC0 1.0 | https://opengameart.org/ |
| Kenney | hitmarker, kill-confirm, 10 betong-/träfotsteg | CC0 1.0 | https://kenney.nl/ |

Ingen URL misslyckades under nedladdningen; därför finns ingen URL att rapportera
som blockerad och ingen fil är ersatt av egen primitiv/syntes i huvudflödet.
