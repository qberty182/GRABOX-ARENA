# Ljudkrediter — GRÅBOX

Alla ljudfiler i `public/audio/` är hämtade från fritt tillgängliga CC0-källor
(OpenGameArt och Kenney). CC0 1.0 Universal kräver ingen attribution; listan
finns för spårbarhet och tack till upphovspersonerna. Källfilerna är bearbetade
till korta, spelklara prover (trimmade, normaliserade, ev. omkodade till 16-bit
PCM). Inga base64-ljud finns i källkoden — `src/audio/sample-bank.ts` hämtar
och dekodar filerna asynkront från denna mapp.

## Vapen — skott

| Lokal fil | Original | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `audio/weapons/carbine-shot.wav` | `sks.wav` (ett skott, 0,325–1,03 s) ur `sounds.zip` | Tabasco | https://opengameart.org/content/gunshot-sounds | CC0 1.0 | Trimmad, DC-borttagen, peak-normaliserad till 0,92, fade in/out |
| `audio/weapons/smg-shot.wav` | `cz.wav` (ett skott, 2,805–3,47 s) ur `sounds.zip` | Tabasco | https://opengameart.org/content/gunshot-sounds | CC0 1.0 | Trimmad, DC-borttagen, peak-normaliserad till 0,92, fade in/out |
| `audio/weapons/marksman-shot.wav` | `mosin.wav` (ett skott, 0,418–1,38 s) ur `sounds.zip` | Tabasco | https://opengameart.org/content/gunshot-sounds | CC0 1.0 | Trimmad, DC-borttagen, peak-normaliserad till 0,94, fade in/out |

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

## Mappning i spelet

- Vapenskott: `carbine` → `carbine-shot.wav`, `smg` → `smg-shot.wav`, `marksman` → `marksman-shot.wav` (även fientliga skott, med avståndsdämpning och lowpass).
- Omladdning: `carbine` → `carbine-reload.wav`, `smg` → `smg-reload.wav`, `marksman` → `marksman-reload.ogg`; avslutande klick `reload-end.wav`.
- Tomt magasin: `empty-click.wav`. Träff: `hitmarker.ogg` (högre tonhöjd för headshot). Kill: `kill-confirm.ogg`.
- Fotsteg: `concrete`/`hazard` → concrete, `dark` → wood, `metal`/`grate` → metal. Slumpmässig variation i fil, tonhöjd och nivå.
- Fiskmåsar: `ambient-gulls.ts` spelar en slumpad av de fyra `gull-*.wav`-proven lågt ovanpå vind-/havsbädden, en mås var 6–15:e sekund och ibland med ett kort svar. Tystnar i paus/meny/slutskärm och kräver att ljudkontexten redan är upplåst av CTA-klicket.
- Syntetiska röster i `src/audio/synth.ts`, `sfx-weapons.ts` och `sfx-feedback.ts` används endast som fallback om en provgrupp inte kunde laddas/dekodas, samt för jump/land, skada/död, respawn, start-/slutfanfarer och vapenbyte.
