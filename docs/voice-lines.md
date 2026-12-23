# Taktiska röster – engelska ElevenLabs-repliker

GRÅBOX har ett engelskt gränssnitt och **engelska taktiska röst-repliker** i kort, torr
CoD-stil. Nio röstklipp ingår i `public/audio/voice/` och listas i det genererade
`public/audio/voice/manifest.json`. De är genererade med ElevenLabs och krediteras i
[credits-audio.md](credits-audio.md) och [public/CREDITS.md](../public/CREDITS.md).
Tekniken bakom replikerna finns i [`src/audio/announcer.ts`](../src/audio/announcer.ts)
och [`src/audio/announcer-lines.ts`](../src/audio/announcer-lines.ts); övrig status
står i [HANDOFF.md](../HANDOFF.md).

> **Röst och plan (viktigt):** den begärda rösten är **Jacob L. – Military &
> Tactical Commander** (`qQ6yw8h6WDUGtFoZPHRq`). Den är en Voice Library-röst, och
> kontots gratisplan får `402 paid_plan_required` när Voice Library-röster används
> via API. De incheckade filerna är därför genererade med premade-fallbacken
> **Adam – Dominant, Firm** (`pNInz6obpgDQGcFmaJgB`). Verktyget försöker alltid den
> begärda rösten först; efter uppgradering kör du
> `node tools/fetch-elevenlabs.mjs --only tts --force` så ersätts filerna med
> Jacob-rösten. Se [Generera om rösterna](#generera-om-rösterna).

## Så ska rösten låta

Tänk dig en **vuxen, lugn och auktoritär taktisk stridsspelledare/radiooperatör** – inte en actionfilm-trailer. Rösten ska höras tydligt över skottlossning och hitmarkers, men aldrig skrika eller ta över ljudbilden.

- Tydlig artikulation och jämn takt; korta pauser mellan meningar.
- Kontrollerad angelägenhet – bestämd, men aldrig panikslagen eller ilsken.
- Lätt komprimerad radio-känsla: stadig, mörk grundton med tydlig närhet. Undvik hård distorsion, långt eko och stort reverb.
- Ett genomgående röstläge: samma röst, samma karaktär och ungefär samma nivå i alla nio klipp.
- **Engelska** genomgående – inklusive ”Team Deathmatch”, ”Killstreak” och ”Weapons free”.

## ElevenLabs – praktiskt

| Inställning | Värde i `tools/elevenlabs-spec.mjs` |
| --- | --- |
| Språk | **Engelska** (en-US, amerikansk militär/berättarröst). |
| Röst | Begärd: Jacob L. – Military & Tactical Commander (`qQ6yw8h6WDUGtFoZPHRq`). Fallback på gratisplan: Adam – Dominant, Firm (`pNInz6obpgDQGcFmaJgB`). |
| Modell | `eleven_multilingual_v2` (standard; `eleven_flash_v2_5` kan väljas med `--model`). |
| Röststil / prompt | Ingen separat prompt – röstinställningar: stabilitet **0,55**, likhet **0,75**, stil **0,2**, speaker boost **på**, hastighet 1,0. Textnormalisering `on`. |
| Normalisering | Klippen är MP3 44,1 kHz / 128 kbps och spelas på fast `ANNOUNCER_FILE_GAIN = 0,9` via röstkanalen; announcer-volymen (0–1) skalar kanalen. |
| Format | `mp3_44100_128` (MP3 44,1 kHz, 128 kbps). |
| Längd | Korta och koncisa; de incheckade klippen är 0,86–2,95 s (kortast `victory`/`defeat`, längst `killstreak-5`). |
| Bakgrund | **Inga bakgrundsljud eller musik**, inget eko och inget stort reverb. Bara rösten; radio-känslan ligger i announcerns egen kanal. |

Exakta reglage ser olika ut i olika ElevenLabs-versioner – lyssna efter resultatet: lugn, tydlig och jämn röst. Ändra gärna inställningarna i spec-filen och kör om med `--force`; texten och filnamnen ska inte ändras.

## Repliker och filnamn

Filnamnen nedan är exakta. Varje klipp ligger i `public/audio/voice/` med samma
basnamn; announcern väljer `.mp3` före `.wav` före `.ogg` om manifestet listar
flera format. Använd **ett** filformat per replik. Texten i tabellen är samma text
som `ANNOUNCER_LINES[...].text` i `src/audio/announcer-lines.ts` och som
`ANNOUNCER_VOICE_LINES` i `tools/elevenlabs-spec.mjs`; ett enhetstest vaktar att
de tre ställena är identiska.

| Fil | Engelsk replik | När den spelas | Leverans |
| --- | --- | --- | --- |
| `match-start.mp3` | Team Deathmatch. Weapons free. | När matchen börjar. | Lugn men bestämd; sätt tempot direkt. |
| `lead-taken.mp3` | Taking the lead. | När du tar en strikt ledning (fler kills än varje bot). | Nöjd men kontrollerad – bekräfta, skryt inte. |
| `lead-lost.mp3` | Enemy in the lead. | När du tappar en strikt ledning (även om du blir delad etta). | Allvarlig och samlad; konstatera läget. |
| `killstreak-3.mp3` | Three in a row. Keep it up. | När du har 3 kills i rad utan att dö emellan. | Erkännande och lätt uppmaning; håll tillbaka energin. |
| `killstreak-5.mp3` | Five in a row. Unstoppable. | När du har 5 kills i rad utan att dö emellan. | Större tyngd än 3-raden, men fortfarande behärskad. |
| `final-60.mp3` | Sixty seconds left. | När klockan passerar 60 s kvar, en gång per match (bara matcher längre än 60 s). | Skärpt och fokuserad; mer angelägen, men inte stressad. |
| `low-ammo.mp3` | Low ammo. Reload. | När magasinet är tomt eller har ≤20 % kvar (minst 1 patron). | Kort och saklig påminnelse; tydlig, inte skrikig. |
| `victory.mp3` | Victory. | När matchen slutar med vinst. | Torrt och avslutat; en tydlig avrundning. |
| `defeat.mp3` | Defeat. | När matchen slutar med förlust. | Lågt och kort; ingen dramatik. |

## Prioritet, cooldown och trigger

| Replik | Prioritet | Cooldown | Trigger |
| --- | --- | --- | --- |
| `match-start` | 100 | – | Vid matchstart. |
| `lead-taken` / `lead-lost` | 65 | **12 s, delad mellan båda** | Strikt ledning = fler kills än varje bot (delad ledning räknas inte). `lead-taken` när du går från icke-ledare till ledare; `lead-lost` när du går från ledare till icke-ledare. Första HUD-läget i en match triggar inget. |
| `killstreak-3` | 55 | – | Vid exakt 3 kills i rad; nollställs om du dör. |
| `killstreak-5` | 80 | – | Vid exakt 5 kills i rad; nollställs om du dör. |
| `final-60` | 75 | En gång per match | När tiden korsar 60 s kvar (>60 → ≤60); kräver matchlängd >60 s. |
| `low-ammo` | 25 | 30 s | När ≤20 % magasin kvar (minst 1 patron) eller tomt magasin. |
| `victory` / `defeat` | 100 | – | Vid matchslut. |

Kön spelar bara **en replik i taget** – två röster talar aldrig samtidigt. En replik med **strikt högre prioritet** kan avbryta en lägre som redan talar: den lägre tonar ut (ca 80 ms) och nästa startar först efter ett kort gap, så rösterna aldrig överlappar. I övrigt respekteras prioritet och cooldown. Medan en replik talar duckas övriga ljud något, så att rösten hörs utan att skotten försvinner.

Röstvolymen styrs i meny och paus med reglaget **Röst-/Announcer-volym** (`announcerVolume`, 0–1, standard 0,8). **0 = Av** och påverkar bara rösterna, inte övriga ljud. Reglaget har test-id `setting-announcer` (värdet `setting-announcer-value`) för browser-QA.

## Kopieringsbara repliker

Kopiera texten i blocket rakt in i ElevenLabs. Filnamnet står i rubriken.

### 1. `match-start.mp3`
*Lugn men bestämd – sätt tempot för matchen.*

```text
Team Deathmatch. Weapons free.
```

### 2. `lead-taken.mp3`
*Nöjd men kontrollerad – bekräfta, skryt inte.*

```text
Taking the lead.
```

### 3. `lead-lost.mp3`
*Allvarlig och samlad; konstatera läget.*

```text
Enemy in the lead.
```

### 4. `killstreak-3.mp3`
*Erkännande och lätt uppmaning; håll tillbaka energin.*

```text
Three in a row. Keep it up.
```

### 5. `killstreak-5.mp3`
*Större tyngd än 3-raden, men fortfarande behärskad.*

```text
Five in a row. Unstoppable.
```

### 6. `final-60.mp3`
*Skärpt och fokuserad; mer angelägen, men inte stressad.*

```text
Sixty seconds left.
```

### 7. `low-ammo.mp3`
*Kort och saklig påminnelse; tydlig, inte skrikig.*

```text
Low ammo. Reload.
```

### 8. `victory.mp3`
*Torrt och avslutat; en tydlig avrundning.*

```text
Victory.
```

### 9. `defeat.mp3`
*Lågt och kort; ingen dramatik.*

```text
Defeat.
```

## Generera om rösterna

Allt som genereras styrs av [`tools/elevenlabs-spec.mjs`](../tools/elevenlabs-spec.mjs) (nio engelska rader + nio torra vapen-SFX). Verktyget läser `ELEVENLABS_API_KEY` från reporotens `.env` (gitignorerad, aldrig hårdkodad eller utskriven) och använder det officiella `@elevenlabs/elevenlabs-js`. Kör från reporoten:

```bash
node tools/fetch-elevenlabs.mjs --dry-run        # plan + teckenåtgång, inga API-anrop
node tools/fetch-elevenlabs.mjs                  # genererar det som saknas
node tools/fetch-elevenlabs.mjs --only tts       # bara rösterna
node tools/fetch-elevenlabs.mjs --only sfx       # bara vapenljuden
node tools/fetch-elevenlabs.mjs --force          # skriv över allt befintligt
```

- **Hoppar över filer som redan finns** på disk; `--force` skriver över. Verktyget skriver ut varje fil och **total teckenåtgång** för TTS (samt paketets totala antal tecken: 169).
- **Gratisplan:** den begärda Voice Library-rösten avvisas med `402 paid_plan_required`; lägg till `--fallback-voice pNInz6obpgDQGcFmaJgB` för att generera med Adam. Verktyget försöker alltid den begärda rösten först och rapporterar tydligt när fallback används. Efter uppgradering: kör `--only tts --force` **utan** fallback-flaggan.
- `--voice <id>` byter röst, `--model eleven_flash_v2_5` byter modell, `--variations 1–3` styr antal SFX-tagningar per vapen, `--report <path>` skriver en JSON-rapport. Se `--help`.
- Efter röstgenerering uppdaterar verktyget `public/audio/voice/manifest.json` (samma skanning som `npm run voices:manifest`). Bygget/testen kör också manifestverktyget först.
- Toolen trimmar SFX till attacken, RMS-matchar och peak-limiterar (se [`docs/credits-audio.md`](credits-audio.md)). Den skriver bara i `public/audio/voice/` och `public/audio/weapons/` samt (valfritt) rapportfilen.

## Lägg in rösterna – drop-in

1. **Filerna finns redan i `public/audio/voice/`** (nio MP3). Vill du byta ut en fil: behåll exakt basnamn och gemena ändelser enligt tabellen och lägg filerna direkt i mappen – inte i underkataloger. Verktyget hoppar över dolda och tillfälliga filer. Välj ett format per replik och lägg inte både `match-start.mp3` och `match-start.wav`.
2. **Uppdatera manifestet.** Kör `npm run voices:manifest` från reporoten. `npm run dev`, `npm run build` och `npm test` kör också verktyget först; `npm run preview` gör det inte. Verktyget skannar mappen, sorterar filnamnen och skriver `public/audio/voice/manifest.json` med formatet:
   ```json
   {
     "version": 1,
     "files": [
       "match-start.mp3",
       "victory.mp3"
     ]
   }
   ```
   Endast filer som faktiskt finns listas. När listan ändras skrivs t.ex. `voice-manifest: 9 filer`; annars är verktyget tyst och rör inte filen. Det läser bara filnamn, aldrig ljudinnehåll, och ändrar aldrig ljudfiler.
3. **Starta eller uppdatera previewn och provlyssna.** Kör `npm run dev` på <http://127.0.0.1:5180/GRABOX-ARENA/> eller bygg och kör `npm run preview` på <http://127.0.0.1:4173/GRABOX-ARENA/>. Ladda om sidan så att manifestet läses på nytt. Utlös replikerna i en match – matchstart, ledning, 3 kills i rad och matchslut – och kontrollera att rätt röst hörs. Om dev-servern redan kör: kör `npm run voices:manifest` och ladda om sidan efter att du ändrat filer. `npm run preview` serverar bygget i `dist/`, så kör `npm run build` igen efter varje filändring innan du laddar om.

## Fallback och felsökning

- **Bara befintliga filer efterfrågas.** Manifestet byggs från mappen och innehåller bara filer som finns. Saknade repliker efterfrågas aldrig och ger inga 404:or.
- **Saknas manifest, fil eller avkodning?** Då faller announcern tillbaka på vald `fallback`. **Spelets `AudioManager` använder `'silent'`** – en saknad/oläsbar röstfil ger tystnad, ingen radioknapp och inget 404-försök. Den fristående `Announcer`-modulen har `'radio'` som standard (en kort syntetisk radioknapp/squelch, ca 0,2 s) för test och andra anrop; `fallback: 'silent'` finns som alternativ. Tills en replik är dekodad väntar kön in den; en oläsbar fil konsumeras tyst och cooldown bokförs.
- **Ingen röst hörs?** Kontrollera att filen ligger direkt i `public/audio/voice/`, att basnamnet och ändelsen stämmer, att filen står i manifestet efter `npm run voices:manifest`, att sidan laddats om och att Röst-/Announcer-volym inte står på **Av**. Röster kräver också att ljudet har låsts upp genom att du klickat **Spela** eller **Spela igen**. Filer med andra namn än de nio ovan listas i manifestet men används inte av announcern. I webbläsarkonsolen visar `window.__GRABOX__.getAnnouncer()` bl.a. `manifest`, `lines`, `available`, `fallback` och `lastLine`.
- **Ljudet klipper eller låter för hårt?** Sänk volymen i efterbearbetningen och ersätt filen med samma namn – manifestet behöver inte ändras. Ladda om sidan (gärna hårt, så att webbläsaren inte använder en cachad kopia) och provlyssna igen. Verktyget läser bara filnamn och ändrar aldrig ljudfiler.
- **Fel röst hörs?** De incheckade filerna använder fallback-rösten Adam eftersom kontot är på gratisplan (se rutan högst upp). Kör `--only tts --force` efter uppgradering; `docs/qa/elevenlabs-pack-generation.json` visar vilken röst som faktiskt användes.

## Bra att veta

- **Nio engelska röstfiler ingår** i `public/audio/voice/` (MP3, genererade 2026-12-23 med ElevenLabs; manifestet listar alla nio). De är inte CC0 – se [credits-audio.md](credits-audio.md) och [public/CREDITS.md](../public/CREDITS.md).
- **Egna klipp ska krediteras.** Lägg till upphovsperson/källa, licens eller användningsrätt och filnamn i [docs/credits-audio.md](credits-audio.md) och [public/CREDITS.md](../public/CREDITS.md) när du byter ut röster.
- **Filval:** om flera format för samma replik står i manifestet väljer announcern `.mp3` före `.wav` före `.ogg`. Filer med andra namn än de nio används inte.
- **Verktyget** [`tools/voice-manifest.mjs`](../tools/voice-manifest.mjs) är ren Node ESM utan externa beroenden och fungerar på Windows, macOS och Linux. Det tar `.mp3`, `.wav` och `.ogg` (skiftlägesokänsligt), ignorerar dolda/tempfiler och underkataloger och sorterar namnen deterministiskt. Det skriver bara om manifestet när innehållet ändrats; exitkod 1 med tydligt felmeddelande används bara om manifestet inte kan skrivas.
- **Läs mer:** [`src/audio/announcer.ts`](../src/audio/announcer.ts) (röstkö, manifestladdning, fallback), [`src/audio/announcer-lines.ts`](../src/audio/announcer-lines.ts) (repliker, prioriteter och triggers), [`src/audio/audio.ts`](../src/audio/audio.ts) (kopplingen mot matchhändelser), [`public/audio/voice/manifest.json`](../public/audio/voice/manifest.json), [HANDOFF.md](../HANDOFF.md) och [docs/credits-audio.md](credits-audio.md).
