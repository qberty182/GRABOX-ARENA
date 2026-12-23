# Texturkrediter — GRÅBOX

Alla yttexturer i `public/textures/` är hämtade från **Poly Haven** och är
utgivna under **CC0 1.0 Universal** (Poly Havens licens: https://polyhaven.com/license).
De är nedladdade i 1k-upplösning som JPEG (albedo, OpenGL-normalmap och
roughness) via Poly Havens öppna API (`https://api.polyhaven.com/files/<asset>`)
och används oförändrade som texturkartor. Inga bilder är inbäddade i källkoden.

| Poly Haven-asset | Titel | Upphovspersoner | Källa | Licens | Lokala filer (diff / nor_gl / rough) | Används till |
| --- | --- | --- | --- | --- | --- | --- |
| `concrete_wall_008` | Concrete Wall 008 | Dario Barresi, Charlotte Baglioni | https://polyhaven.com/a/concrete_wall_008 | CC0 1.0 | `concrete_wall_008_diff_1k.jpg`, `concrete_wall_008_nor_gl_1k.jpg`, `concrete_wall_008_rough_1k.jpg` | `concrete`: murar, betongbarriärer, planteringslådor, socklar (kakel 2,71 m) |
| `corrugated_iron_02` | Corrugated Iron 02 | Jenelle van Heerden, Sergej Majboroda | https://polyhaven.com/a/corrugated_iron_02 | CC0 1.0 | `corrugated_iron_02_diff_1k.jpg`, `corrugated_iron_02_nor_gl_1k.jpg`, `corrugated_iron_02_rough_1k.jpg` | `dark`-ytor samt `roofMetal`-tak (kakel 2,7 m) |
| `metal_plate` | Metal Plate | Rob Tuytel | https://polyhaven.com/a/metal_plate | CC0 1.0 | `metal_plate_diff_1k.jpg`, `metal_plate_nor_gl_1k.jpg`, `metal_plate_rough_1k.jpg` | `metal`: plåtskivor, containrar, fordon (kakel 1,6 m) |
| `metal_grate_rusty` | Metal Grate Rusty | Rob Tuytel, Dimitrios Savva | https://polyhaven.com/a/metal_grate_rusty | CC0 1.0 | `metal_grate_rusty_diff_1k.jpg`, `metal_grate_rusty_nor_gl_1k.jpg`, `metal_grate_rusty_rough_1k.jpg` | `grate`: galler, brunnar, planteringskanter (kakel 1,0 m) |
| `asphalt_floor` | Asphalt Floor | eye-candy.xyz | https://polyhaven.com/a/asphalt_floor | CC0 1.0 | `asphalt_floor_diff_1k.jpg`, `asphalt_floor_nor_gl_1k.jpg`, `asphalt_floor_rough_1k.jpg` | Hamnfrontens målade mark: asfaltskorn läggs som `overlay`/`multiply` över den målade kartan (kakel 2,35 m); normal/roughness laddas för framtida bruk |

## Bearbetning och integration

- **Ingen beskärning eller omfärgning av själva texturfilerna.** Färgtonen kommer från kartans temafärger som materialet multiplicerar med (samma princip som de tidigare målade texturerna).
- `src/render/surface-textures.ts` definierar filnamn, sRGB/linjär färgrymd, wrapping, anisotropi och de verkliga kakelmåtten.
- `src/render/material-texture-upgrade.ts` (anropad från `materials.ts`) byter asynkront in albedo + normalmap + roughness på `concrete`, `dark`, `metal` och `grate` när filerna laddats. `roofMetal`-taken får den korrugerade plåten. Tills dess (eller vid laddfel) ritas de tidigare procedurella canvas-texturerna i `textures.ts` / `finish-materials.ts`.
- Hamnfrontens golv ritas fortfarande som en stor målning (`harbor-floor.ts`: gångstråk, fontänring, kajbräda, vägmarkeringar). När `asphalt_floor` anlänt läggs en sömlös tiling med 2,35 m-kakel ovanpå i 2D-canvasen (46 % overlay + 14 % multiply) och golvtexturen markeras för omuppladdning. Målade linjer och stråk ligger kvar.
- Texturerna laddas bara en gång per `MaterialLibrary` och frigörs i `dispose()`. Status syns i `window.__GRABOX__.getAssets()` som `texture:<nyckel>`.
