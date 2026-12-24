# Ljudkrediter — GRÅBOX

De flesta ljudfiler i `public/audio/` är hämtade från fritt tillgängliga CC0-källor
(OpenGameArt och Kenney). CC0 1.0 Universal kräver ingen attribution; listan finns
för spårbarhet och tack till upphovspersonerna. Källfilerna är bearbetade till
korta, spelklara prover (trimmade, normaliserade, ev. omkodade till 16-bit PCM).
Inga base64-ljud finns i källkoden — `src/audio/sample-bank.ts` hämtar och dekodar
filerna asynkront från denna mapp.

**Nytt 2026-12-23:** nio engelska announcer-röster (ElevenLabs Text-to-Speech) och
nio torra vapen-SFX (ElevenLabs Sound Effects) har tillkommit. De är AI-genererade
och **omfattas inte av CC0-förklaringen**; se
[ElevenLabs-genererat ljud](#elevenlabs-genererat-ljud--röster-och-vapen-sfx-2026-12-23).
Den tidigare CC0-uppsättningen av vapenskott (tre oladdade reserver) har tagits
bort ur `public/audio/weapons/`; eftersom filerna inte längre finns krediteras de
inte heller i tabellerna nedan.

**Aktuell laddning (2026-12-24):** av de nio vapenskotten laddas bara en fast
tagning per vapen: VK-72 `carbine-dry-01.wav`, M9 `smg-dry-02.wav` och RX-7
`marksman-dry-01.wav`. Övriga sex ligger kvar på disk som parkerade reserver
(`carbine -02/-03`, `marksman -02/-03`, `smg -01/-03`). M9 `-02` valdes för att
den har mest low-mid-kropp (60–150 Hz: 38,6 % av effekten, mot 2,6 % för `-03`)
och hårdast attack (topp vid 0 ms, −7,2 dBFS RMS i de första 50 ms); `-03` är
längre (0,74 s) men mitttung (82 % i 500–2 000 Hz). Valet bygger på mätningar,
inte lyssning.

## Vapen — skott (aktiva: ElevenLabs-tagningar)

Det finns **nio torra närfältsljud** genererade med ElevenLabs Sound Effects
(`eleven_text_to_sound_v3`, `wav_44100`) — tre tagningar per vapen på disk; en
fast tagning per vapen laddas. Alla ligger i `public/audio/weapons/`:

| Vapen | Filer | Källa |
| --- | --- | --- |
| VK-72 Karbin (`carbine`) | `audio/weapons/carbine-dry-01.wav`, `carbine-dry-02.wav`, `carbine-dry-03.wav` | ElevenLabs Sound Effects, 2026-12-23 |
| M9 Vessla (`smg`) | `audio/weapons/smg-dry-01.wav`, `smg-dry-02.wav`, `smg-dry-03.wav` | ElevenLabs Sound Effects, 2026-12-23 |
| RX-7 Marksman (`marksman`) | `audio/weapons/marksman-dry-01.wav`, `marksman-dry-02.wav`, `marksman-dry-03.wav` | ElevenLabs Sound Effects, 2026-12-23 |

- **Upphovsperson/källa:** ElevenLabs (https://elevenlabs.io), genererat på
  användarens konto med `tools/fetch-elevenlabs.mjs` och promptarna i
  `tools/elevenlabs-spec.mjs`. Modell `eleven_text_to_sound_v3`, utformat
  `wav_44100` (44,1 kHz stereo PCM). Varje prompt beskriver en torr, närfältsmikad
  enkelskottsinspelning utan reverb, rumsek och musik.
- **Licens/användningsrätt:** AI-genererat — **inte CC0**. Användningsrätten följer
  ElevenLabs villkor för kontots plan (gratisplan vid genereringen); kontrollera
  villkoren innan kommersiell användning.
- **Bearbetning i `tools/elevenlabs-wav.mjs`:** varje rå WAV trimmas till attacken
  (första/sista bildrutan över 2 % av källtoppen + 80 ms svans, minst 0,25 s),
  RMS-matchas till vapnets mål (−16 / −14 / −15 dBFS, samma nivåer som de gamla
  proven) med en mjuk peak-limiter (knee 0,8 × taket; tak 0,92 / 0,92 / 0,94),
  får 0,5 ms in- och 20 ms ut-fade och skrivs som en kanonisk 44-byte-header-WAV.
  Uppmätta värden (2026-12-23):

| Fil | Längd | RMS | Topp | Källa → ut | Trim start/slut |
| --- | --- | --- | --- | --- | --- |
| `carbine-dry-01.wav` | 0,50 s | −16,2 dBFS | 0,919 | 0,88 s | 0,000 / 0,381 s |
| `carbine-dry-02.wav` | 0,84 s | −16,2 dBFS | 0,920 | 0,84 s | 0,000 / 0,000 s |
| `carbine-dry-03.wav` | 0,67 s | −16,5 dBFS | 0,920 | 0,92 s | 0,000 / 0,248 s |
| `smg-dry-01.wav` | 0,53 s | −14,1 dBFS | 0,909 | 0,72 s | 0,000 / 0,187 s |
| `smg-dry-02.wav` | 0,37 s | −15,3 dBFS | 0,920 | 0,68 s | 0,000 / 0,306 s |
| `smg-dry-03.wav` | 0,74 s | −14,6 dBFS | 0,920 | 0,80 s | 0,000 / 0,062 s |
| `marksman-dry-01.wav` | 0,66 s | −15,1 dBFS | 0,940 | 1,20 s | 0,000 / 0,543 s |
| `marksman-dry-02.wav` | 1,04 s | −15,6 dBFS | 0,940 | 1,08 s | 0,000 / 0,040 s |
| `marksman-dry-03.wav` | 0,74 s | −15,2 dBFS | 0,940 | 1,28 s | 0,000 / 0,535 s |

  Fullständig prompt, källtopp/RMS, gain och limiterandel per fil finns i
  [`docs/qa/elevenlabs-pack-generation.json`](qa/elevenlabs-pack-generation.json)
  (logg: [`elevenlabs-pack-generation.log`](qa/elevenlabs-pack-generation.log)).
  Kör om med `node tools/fetch-elevenlabs.mjs --only sfx --force`.

### Närfältsbearbetning i webbläsaren (spelarens skott)

De nya tagningarna är redan trimmade till attacken (`leadIn: 0`) och märkta
`'dry'` i `SHOT_SOURCES` i `src/audio/sample-bank.ts`, så `NearFieldVoice` spelar
hela filen från början till slut med bara mjuka anti-klick-fades (1,5 ms in /
50 ms ut). Inbakad tystnad hoppas inte över (det finns ingen). De tidigare
proven hade 21 / 13,5 / 20 ms tystnad före attacken och använde
`leadIn`; den mekanismen finns kvar för källor som behöver den.

**Endast en WAV per skott (fix 2026-12-23):** `NearFieldVoice` spelar enbart
den valda ElevenLabs-tagningen. De tidigare syntetiska attack-/mekaniklagren
(crack, mid-snap, lågmid-punch, chest-LP, kroppstoner och mekanik-tick) är
borttagna, liksom synth-fallbacken för playerskott. Det gör att ett skott inte
längre låter som två samtidiga spår. Den syntetiska hylsklangen i `casing.ts` är
**på igen** (`ENABLE_CASING_AUDIO = true`) med `CASING_LEVEL_TRIM = 0.72`
(≈ −2,85 dB): 0,16–0,34 s efter skottet spelas 2 bruslager + 4/4/5
mässingspartialer, skyddade av hylsans egen 150 ms-gate (automateld skippas).
Spelarens hylsa schemaläggs bara om WAV:en faktiskt spelades; botar har aldrig
hylsor. Inspektion av noderna per skott finns i `tests/audio-shot-trace.test.ts`.

Den ena WAV:en går genom en ren EQ- och nivåkedja: highpass (80/110/48 Hz) →
low shelf (+2,0/+1,2/+2,8 dB i hip) → presence-peak (2,1–2,6 kHz, under
headshot-pingets 3,35/5,03 kHz) → nivåtrim → befintlig master/limiter. Hipfire
är fylligare; ADS sänker low shelf, lyfter presence och trimmar nivån något.
Ingen reverb-sändning används för spelarens skott. `variation.ts` ger en lätt
naturlig variation: skott ±18 cents / ±4 % (duckade retriggers ×0,90 och halva
detune-fönstret), hit ±12 / ±5 % och hylsor ±20 / ±8 %; cooldown är
110/130/150 ms. Master/limiter är oförändrade.
Fientliga botar använder samma nio WAV:er: en tagning per skott med lägre gain
(`0.62/(1 + d/18) * 0.97 * gate`), lowpass-muffle, reverb och en stabil
per-bot-`StereoPanner` (vänster/höger i rosterordning). Det finns ingen
syntetisk reserv för botarnas skott; saknas WAV-gruppen blir skottet tyst.
Detaljer och mätvärden finns i [`../HANDOFF.md`](../HANDOFF.md).

## Vapen — mekanik

| Lokal fil | Original | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `audio/reload/carbine-reload.wav` | `assaultriflereload1_0.wav` | SpringySpringo | https://opengameart.org/content/gun-reload-sounds | CC0 1.0 | DC-borttagen, peak-normaliserad till 0,90, kort fade-out |
| `audio/reload/smg-reload.wav` | `gunreload1.wav` | SpringySpringo | https://opengameart.org/content/gun-reload-sounds | CC0 1.0 | DC-borttagen, peak-normaliserad till 0,90, kort fade-out |
| `audio/reload/marksman-reload.ogg` | `gun_reload.2.ogg` | StarNinjas | https://opengameart.org/content/2-gun-reloads | CC0 1.0 | Oförändrad (omdöpt) |
| `audio/reload/reload-end.wav` | `clipload2.wav` | BMacZero | https://opengameart.org/content/gun-reload-sound-effects | CC0 1.0 | DC-borttagen, peak-normaliserad till 0,85, fade-out |
| `audio/weapons/empty-click.wav` | `equipmentclicks.wav` (första klicket, 0,105–0,37 s) | LFA | https://opengameart.org/content/equipment-clicks-ii | CC0 1.0 | Utsnittet trimmad, DC-borttagen, peak-normaliserad till 0,80, fade in/out |

## Feedback

| Lokal fil | Original | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `audio/feedback/hitmarker.ogg` | `select_001.ogg` | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 | Oförändrad (omdöpt) |
| `audio/feedback/kill-confirm.ogg` | `confirmation_001.ogg` | Kenney | https://kenney.nl/assets/interface-sounds | CC0 1.0 | Oförändrad (omdöpt) |

## Fotsteg

| Lokal fil | Original | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `audio/footsteps/concrete-01.ogg` … `concrete-05.ogg` | `footstep_concrete_000.ogg` … `footstep_concrete_004.ogg` | Kenney | https://kenney.nl/assets/impact-sounds | CC0 1.0 | Oförändrade (omdöpta) |
| `audio/footsteps/wood-01.ogg` … `wood-05.ogg` | `footstep_wood_000.ogg` … `footstep_wood_004.ogg` | Kenney | https://kenney.nl/assets/impact-sounds | CC0 1.0 | Oförändrade (omdöpta) |
| `audio/footsteps/metal-01.wav` … `metal-05.wav` | `metal_steps_01, 04, 06, 09, 12.wav` | Thimras | https://opengameart.org/content/metal-footsteps-on-concrete | CC0 1.0 | 24-bit → 16-bit PCM, DC-borttagen, peak-normaliserad till 0,78, kort fade-out |

## Hamnambient — fiskmåsar

| Lokal fil | Original | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `audio/ambient/gull-01.wav` | `Seagull Ambient 1.wav` | Rango Mango | https://opengameart.org/content/solo-seagull-sound-effects | CC0 1.0 | Oförändrad (omdöpt), 3,89 s |
| `audio/ambient/gull-02.wav` | `Seagull Ambient 3.wav` | Rango Mango | https://opengameart.org/content/solo-seagull-sound-effects | CC0 1.0 | Oförändrad (omdöpt), 1,13 s |
| `audio/ambient/gull-03.wav` | `Seagull Ambient 6.wav` | Rango Mango | https://opengameart.org/content/solo-seagull-sound-effects | CC0 1.0 | Oförändrad (omdöpt), 1,08 s |
| `audio/ambient/gull-04.wav` | `Seagull Ambient 7.wav` | Rango Mango | https://opengameart.org/content/solo-seagull-sound-effects | CC0 1.0 | Oförändrad (omdöpt), 0,88 s |

## ElevenLabs-genererat ljud — röster och vapen-SFX (2026-12-23)

Nio engelska announcer-röster och nio torra vapen-SFX är genererade med
ElevenLabs via [`tools/fetch-elevenlabs.mjs`](../tools/fetch-elevenlabs.mjs).
Verktyget läser `ELEVENLABS_API_KEY` från reporotens gitignorerade `.env` (nyckeln
är aldrig hårdkodad, utskriven eller inbunden i webbappen) och använder det
officiella `@elevenlabs/elevenlabs-js`. **Dessa filer är AI-genererade och omfattas
inte av CC0**; användningsrätten följer ElevenLabs villkor för kontots plan
(gratisplan vid genereringen).

### Announcer-röster — `public/audio/voice/` (9 MP3)

| Fil | Engelsk replik | Tecken | Längd (MP3) |
| --- | --- | --- | --- |
| `match-start.mp3` | Team Deathmatch. Weapons free. | 30 | 2,06 s |
| `lead-taken.mp3` | Taking the lead. | 16 | 1,23 s |
| `lead-lost.mp3` | Enemy in the lead. | 18 | 1,36 s |
| `killstreak-3.mp3` | Three in a row. Keep it up. | 27 | 1,54 s |
| `killstreak-5.mp3` | Five in a row. Unstoppable. | 27 | 2,95 s |
| `final-60.mp3` | Sixty seconds left. | 19 | 1,59 s |
| `low-ammo.mp3` | Low ammo. Reload. | 17 | 1,72 s |
| `victory.mp3` | Victory. | 8 | 0,86 s |
| `defeat.mp3` | Defeat. | 7 | 0,86 s |

- **Röst:** begärd **Jacob L. – Military & Tactical Commander**
  (`qQ6yw8h6WDUGtFoZPHRq`, Voice Library). Kontot är på gratisplan och ElevenLabs
  API svarar `402 paid_plan_required` för Voice Library-röster via API. De
  incheckade filerna är därför genererade med premade-fallbacken **Adam –
  Dominant, Firm** (`pNInz6obpgDQGcFmaJgB`) och verktyget rapporterar
  `voiceFallback: true`. Efter uppgradering: `node tools/fetch-elevenlabs.mjs
  --only tts --force` (utan `--fallback-voice`) ersätter alla nio med den begärda
  rösten. Rapport: [`docs/qa/elevenlabs-pack-generation.json`](qa/elevenlabs-pack-generation.json).
- **Modell/inställningar:** `eleven_multilingual_v2`; stabilitet 0,55, likhet
  0,75, stil 0,2, speaker boost på, hastighet 1,0, textnormalisering `on`.
  Utformat `mp3_44100_128`. Ingen bakgrund, musik eller reverb från API:t.
- **Omfång:** **169 tecken** totalt över nio repliker (loggat av verktyget; se
  [`docs/qa/elevenlabs-pack-generation.log`](qa/elevenlabs-pack-generation.log)).
  Filernas innehåll och text står i [`voice-lines.md`](voice-lines.md).
- **Upphovsperson/källa:** ElevenLabs (https://elevenlabs.io), AI-genererade på
  användarens konto 2026-12-23. Röstnamnen ovan är ElevenLabs röstbiblioteksnamn.

### Vapen-SFX — `public/audio/weapons/` (9 WAV)

Se [Vapen — skott](#vapen--skott-aktiva-elevenlabs-tagningar) ovan för filer,
mätvärden och bearbetning. Promptar och målvärden står i
`tools/elevenlabs-spec.mjs`; rapporten per fil (källtopp, RMS, gain,
limiterandel) i [`docs/qa/elevenlabs-pack-generation.json`](qa/elevenlabs-pack-generation.json).

## Taktiska röst-callouts — `public/audio/voice/`

`public/audio/voice/manifest.json` listar nu alla nio MP3-filer (genererat av
`tools/voice-manifest.mjs`). `tools/voice-manifest.mjs` skannar mappen och skriver
manifestet; `npm run voices:manifest`, `npm run dev`, `npm run build` och `npm test`
uppdaterar det automatiskt.

- **Spårning:** endast filer som står i manifestet hämtas. Saknade repliker
  efterfrågas aldrig, så det blir inga 404:or. Saknas manifest, fil eller
  dekodning faller announcern tillbaka på vald `fallback`: **spelets
  `AudioManager` använder `'silent'`** (tystnad, ingen radioknapp, ingen duckning).
  Den fristående `Announcer`-modulen har `'radio'` som standard (en kort syntetisk
  radioknapp/squelch i `announcer-audio.ts`); `fallback: 'silent'` finns som
  alternativ. Inga 404:or eller konsolfel i något fall.
- **Kanal & mix:** rösterna spelar i en egen kanal (`mix.voice` → limitern),
  utanför fasfaden och utan reverb. Medan en replik talar sänks övriga röster
  (vapen, fotsteg, ambiens och feedback) via en separat duck-nod från 1,0 till
  `VOICE_DUCK_GAIN = 0,72` (ca −2,85 dB). Announcern och fanfarerna ligger
  utanför duck-noden. `MASTER_GAIN = 0,78` och limiterns inställningar
  (tröskel −15 dBFS, 8:1, 3 ms attack, 6 dB knee, 0,16 s release) är oförändrade.
  Rösten passerar sedan komradio-kedjan i `announcer-radio.ts`: högpass 450 Hz
  → lågpass 3200 Hz → mjuk WaveShaper (tanh, drive 1,45, 2×) → kompressor
  (−22 dB/18 dB/3:1/5 ms/160 ms), plus en 38 ms startblip och en 78 ms
  slutblip som börjar 85 ms före filslut. Volymen är kvar på kanalens gain före
  kedjan och duckningen är oförändrad.
- **Kö & cooldown:** en röst i taget, prioritetskö (högst först, FIFO inom
  samma prioritet), TTL per replik och cooldowngrupper: `lead` 12 s för
  `lead-taken`/`lead-lost`, `low-ammo` 30 s. En strikt högre prioritet fadear
  ut pågående replik (80 ms) och startar först efter fade + 350 ms gap – aldrig
  överlapp. `victory`/`defeat` (prioritet 100) rensar köade lägre repliker.
- **Volym:** `announcerVolume` (0–1, standard 0,8) i `grabox.settings.v1`.
  Reglaget **Röst-/Announcer-volym** visar **Av** vid 0; då stoppas pågående
  replik, kön töms och duckningen släpps. Kanalens gain äger volymen; filerna
  spelas på fast `ANNOUNCER_FILE_GAIN = 0,9`.
- **Kreditering:** de nio filerna är ElevenLabs-genererade (se ovan). Byts de ut
  mot egna klipp gäller att lägga till upphovsperson/källa, licens eller
  användningsrätt och filnamn i detta dokument och i
  [`../public/CREDITS.md`](../public/CREDITS.md). De omfattas inte automatiskt av
  repots CC0-förklaring.

## Mappning i spelet

- Vapenskott: `carbine` → `carbine-dry-01.wav`, `smg` → `smg-dry-02.wav`, `marksman` → `marksman-dry-01.wav` (fast tagning per vapen via `SHOT_SOURCES` i `sample-bank.ts`; övriga sex `-dry-0N` är parkerade). Spelarens egna skott spelar endast den valda tagningen från attacken (`'dry'`, `leadIn: 0`) genom EQ-kedjan; inga syntetiska skottlager eller synth-fallback. Fientliga skott spelar samma fasta tagning per vapen (en per skott) med lägre gain, avstånds-lowpass, reverb och per-bot-stereopan; ingen synth-fallback.
- Omladdning: `carbine` → `carbine-reload.wav`, `smg` → `smg-reload.wav`, `marksman` → `marksman-reload.ogg`; avslutande klick `reload-end.wav`.
- Tomt magasin: `empty-click.wav`. Träff: `hitmarker.ogg` (högre tonhöjd för headshot). Kill: `kill-confirm.ogg`.
- Fotsteg: `concrete`/`hazard` → concrete, `dark` → wood, `metal`/`grate` → metal. Slumpmässig variation i fil, tonhöjd och nivå.
- Fiskmåsar: `ambient-gulls.ts` spelar en slumpad av de fyra `gull-*.wav`-proven lågt ovanpå vind-/havsbädden, en mås var 6–15:e sekund och ibland med ett kort svar. Tystnar i paus/meny/slutskärm och kräver att ljudkontexten redan är upplåst av CTA-klicket.
- Syntetiska röster i `src/audio/synth.ts`, `sfx-weapons.ts` och `sfx-feedback.ts` används för vapenhantering (tomklick, omladdning, byte), jump/land, skada/död, respawn, start-/slutfanfarer och ambiens. Vapenskott (både spelare och botar) är helt WAV-baserade; saknad provgrupp ger tystnad. Hylsklangen i `casing.ts` är på (`ENABLE_CASING_AUDIO = true`, `CASING_LEVEL_TRIM = 0.72`) och spelas 0,16–0,34 s efter spelarskottet med egen 150 ms-gate.
- Taktiska röster: `announcer-lines.ts` mappar de nio line-id:na mot engelska `audio/voice/<line-id>.mp3` via manifestet. `announcer.ts` äger kö/cooldown/duck/fallback och egen kanal; `announcer-radio.ts` äger komradio-kedjan och squelch-bliparna; `audio.ts` skickar bara rena matchfakta (start/slut, HUD:ens ledning och tid, streak, ammo). Se [`voice-lines.md`](voice-lines.md).
