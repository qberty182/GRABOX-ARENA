# Modellkrediter — GRÅBOX

De externa 3D-modellerna i `public/models/` är hämtade från **Poly Pizza** och
skapade av **Quaternius** (https://quaternius.com/). Poly Pizza-sidan för varje
modell anger licensen **CC0 1.0 Universal** – fri användning, även kommersiellt,
utan attribution. Listan nedan finns för spårbarhet och tack.

Utöver dessa finns sju **egenproducerade originalmodeller** för GRÅBOX: tre
siktes-GLB:er och fyra hamnprops, alla procedurellt byggda och exporterade i
Blender 5.3.1 med skripten i `tools/` (se avsnittet längst ned). Även de är
CC0 1.0 och har inga externa texturer eller nedladdade meshar.

Filen `public/models/characters/swat.glb` är Quaternius riggade SWAT-soldat
(5 444 trianglar, 24 animationer). Övriga externa modeller är statiska
low-poly-meshar. De externa GLB-filerna är nedladdade direkt från Poly Pizzas
CDN (`https://static.poly.pizza/<resurs-id>.glb`) och har kontrollerats med
`glTF`-header och lyckad laddning i spelet. **Inga nedladdningar misslyckades
och ingen extern modell har ersatts av en egen primitiv.**

## Förstapersonsvapen (spelaren)

| Lokal fil | Titel | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `models/weapons/carbine-assault-rifle.glb` | Assault Rifle | Quaternius | https://poly.pizza/m/K2lXTYFSLC | CC0 1.0 | Originalfilens mesh; centreras, roteras (mynning mot −Z), skalas till 1,02 m och poseras per vapen i `src/data/weapons.ts`. Materialfärger/ytor justeras i `viewmodel-assets.ts` (trä, stål, polymer). |
| `models/weapons/smg-submachine-gun.glb` | Submachine Gun | Quaternius | https://poly.pizza/m/7ehatxr7FY | CC0 1.0 | Samma normalisering; 0,76 m lång. Materialfärger/ytor justeras. |
| `models/weapons/marksman-sniper-rifle.glb` | Sniper Rifle | Quaternius | https://poly.pizza/m/ASOMZIErq3 | CC0 1.0 | Samma normalisering; 1,28 m lång; kikaraxeln används som ADS-referens. Materialfärger/ytor justeras. |

ADS-poserna (`adsPos`, `adsRot`) är framräknade så att karbinens/SMG:ns korn
och marksman-kikarens axel hamnar rakt på skärmens mitt; karbinens och SMG:ns
vapen lutas några grader uppåt så att den främre/korrekta siktlinjen syns över
den bakre siktbasen. Marksman-modellen sänks bort vid ADS ≥ 0,55 och lämnar
över till HUD-scopet, precis som tidigare.

## Fiender / botar

| Lokal fil | Titel | Upphovsperson | Källa | Licens | Bearbetning |
| --- | --- | --- | --- | --- | --- |
| `models/characters/swat.glb` | SWAT | Quaternius | https://poly.pizza/m/Btfn3G5Xv4 | CC0 1.0 | Riggad karaktär (1,82 m) roteras 180° till spelets −Z-front och skalas 1,04× till ca 1,89 m. Skelettet klonas per bot; `Idle_Gun`, `Idle_Gun_Pointing`, `Walk`, `Run_Shoot`, `Gun_Shoot`, `Death` används via `THREE.AnimationMixer`. Materialfärger ljusas upp och visir/emissive får botens accentfärg. |
| `models/characters/pistol.glb` | Pistol | Quaternius | https://poly.pizza/m/Jyn9qex4ba | CC0 1.0 | Normaliserad till 24 cm, mynning mot −Z, bbox-centrerad; fästs i höger hand (benet `Wrist.R` → `WristR`) eftersom SWAT-riggens skytteanimationer är enhands. Materialfärger/ytor justeras. |

## Utomhusprops på Hamnfront 01

| Lokal fil | Titel | Upphovsperson | Källa | Licens | Bearbetning / användning |
| --- | --- | --- | --- | --- | --- |
| `models/props/crate.glb` | Crate | Quaternius | https://poly.pizza/m/3VGWnZPXmG | CC0 1.0 | Normaliserad (fot på y=0, centrerad), skalad 1,05×; 8 instanser i lådklungor. |
| `models/props/traffic-barrier.glb` | Traffic Barrier | Quaternius | https://poly.pizza/m/cM3aJPU9NS | CC0 1.0 | Skalad 1,0×; 8 instanser längs murar/containrar. |
| `models/props/palm-tree.glb` | Palm Tree | Quaternius | https://poly.pizza/m/A6cKJYFsIb | CC0 1.0 | Skalad 1,55× (ca 4,2 m hög); 8 instanser, bl.a. två synliga från startplatsen. |
| `models/props/shipping-container.glb` | Shipping Container | Quaternius | https://poly.pizza/m/dQXRtm5GbO | CC0 1.0 | Skalad 1,25× (ca 5,45 × 2,7 × 2,6 m); 3 instanser mot murarna, materialfärger (röd/grå) återställda. |
| `models/props/barrel.glb` | Barrel | Quaternius | https://poly.pizza/m/ONdghDBByN | CC0 1.0 | Skalad 0,9×; 5 instanser vid containrar/lådor. |
| `models/props/barrier-large.glb` | Barrier Large | Quaternius | https://poly.pizza/m/gLbBiYwt7l | CC0 1.0 | Skalad 1,0× (3,8 × 3,2 m); 4 instanser längs kaj och murar; stakettexturen (alpha blend) bevaras. |

## Gemensam bearbetning

- **Normalisering:** varje modell laddas med `GLTFLoader`, roteras där det behövs, centreras i x/z och sätts med lägsta punkten på y=0. Skalningen sker i en wrapper-grupp, så originalgeometrin är orörd.
- **Material:** Quaternius-exporter använder mycket mörka linjära basfärger och enhetlig metall/roughness. I `viewmodel-assets.ts`, `bot-avatar-glb.ts` och `asset-props.ts` får trä, stål, polymer, tyg och hy läsbara färger/ytvärden anpassade till Hamnfrontens varma eftermiddagsljus. Texturerade atlaser (palm, trafikbarriär, staket) behåller sina inbäddade bilder.
- **Instanser & minne:** viewmodel- och prop-typ laddas en gång; props delar geometri/material mellan sina instanser. Botar klonar skelettet med `SkeletonUtils.clone` och får egna materialkopior för hit-flash/accent. Allt frigörs via `dispose()`.
- **Status:** `window.__GRABOX__.getAssets()` rapporterar `model:viewmodel:<id>`, `model:bot:<namn>` och `model:prop:<typ>` som `pending` / `ready` / `failed`.
- Källor: https://poly.pizza/ och https://quaternius.com/ (Quaternius' egna modellbibliotek för spel – vapen, karaktärer och miljöprops).

## Egenproducerade Blender-modeller (GRÅBOX, CC0 1.0)

| Lokal fil | Titel | Upphovsperson | Källa | Licens | Användning |
| --- | --- | --- | --- | --- | --- |
| `models/weapons/vk72-rear-sight.glb` | VK-72 bakre ghost-ring-sikte | GRÅBOX / Blender 5.3.1 | `tools/blender_weapon_sights.py` | CC0 1.0 | Montering i vapenorigin (0; 0,098; 0,018); siktlinjen genom ghost-ringens origo. 5 544 trianglar. |
| `models/weapons/vk72-front-sight.glb` | VK-72 främre korn med bågskydd | GRÅBOX / Blender 5.3.1 | `tools/blender_weapon_sights.py` | CC0 1.0 | Montering i (0; 0,098; −0,500); orange kornprick på siktlinjen. 4 392 trianglar. |
| `models/weapons/rx7-scope.glb` | RX-7 kikarsikte | GRÅBOX / Blender 5.3.1 | `tools/blender_weapon_sights.py` | CC0 1.0 | Montering i (0; 0,120; −0,025); svarvad tub med fasade klockor, solskydd, belagda linser, torn och dubbelfäste. 24 836 trianglar. |
| `models/props/harbor/corrugated-barrier.glb` | Korrugerad byggbarriär | GRÅBOX / Blender 5.3.1 | `tools/generate_harbor_props.py` | CC0 1.0 | Instansierad dekor kring torget/kompassrosen. 1 572 trianglar. |
| `models/props/harbor/supply-crate.glb` | Detaljerad trälåda | GRÅBOX / Blender 5.3.1 | `tools/generate_harbor_props.py` | CC0 1.0 | Instansierad dekor, bl.a. staplad. 1 088 trianglar. |
| `models/props/harbor/cable-drum.glb` | Kabeltrumma | GRÅBOX / Blender 5.3.1 | `tools/generate_harbor_props.py` | CC0 1.0 | Instansierad dekor. 1 440 trianglar. |
| `models/props/harbor/scrap-pile.glb` | Skrot- och bråtehög | GRÅBOX / Blender 5.3.1 | `tools/generate_harbor_props.py` | CC0 1.0 | Instansierad dekor. 1 300 trianglar. |

- **Sikten:** Origin, skala och materialnamn dokumenteras i toppkommentaren i
  `tools/blender_weapon_sights.py` och i `src/render/viewmodel-sights.ts`.
  Modellerna har inga nodtransformeringar och laddas asynkront via
  `GLTFLoader`; `assetStatus` nycklar är `model:viewmodel-sight:<namn>`.
  Procedurgeometrin i vapenriggen fungerar som reserv om en fil saknas.
- **Hamnprops:** Fyra material per prop, bevels och inga texturer. De normaliseras
  till foten på y=0 och instansieras med `InstancedMesh` via
  `src/render/harbor-authored-props.ts`; layouten ligger i
  `src/render/harbor-authored-layout.ts` och kontrolleras av
  `tests/harbor-prop-layout.test.ts`. Statusnycklar:
  `model:harbor-prop:<namn>`.
- **Omkörning:** se `HANDOFF.md` (Blender-pipeline). Skripten är deterministiska
  och skriver ut triangelantal, mått och material efter export.
