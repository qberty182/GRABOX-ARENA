import * as THREE from 'three';
import type { MapDefinition } from '../data/types';
import { paintDust, paintEquirect, paintGlow } from './details';
import { SKY_FRAG, SKY_VERT } from './sky-shader';

/**
 * Mulen nordisk hamnatmosfär: overcast gradient-himmel som smälter in i kall
 * FogExp2, mjukt riktningsljus med låg skuggtäthet, PMREM från en mulen
 * equirect-karta, varma natriumhalos/punktljus och långsamt drivande regndis.
 * Allt här är ren presentation och styrs av MapDefinition.theme + beckonboxar.
 */

export interface Atmosphere {
  readonly environment: THREE.Texture | null;
  update(time: number): void;
  refreshEnvironment(renderer: THREE.WebGLRenderer): void;
  /** Drop GPU references after context loss without touching the dead context. */
  forgetEnvironment(): void;
  dispose(): void;
}

export function createAtmosphere(renderer: THREE.WebGLRenderer, scene: THREE.Scene, map: MapDefinition): Atmosphere {
  const theme = map.theme;
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity);
  scene.background = new THREE.Color(theme.fog);

  // --- Sky dome -------------------------------------------------------------
  const sunDir = new THREE.Vector3(...theme.sunPosition).normalize();
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(theme.skyTop) },
      uHorizon: { value: new THREE.Color(theme.skyHorizon) },
      uSunColor: { value: new THREE.Color(theme.sunColor) },
      uSunDir: { value: sunDir.clone() },
      // Ljusare blek dis + tunga molnundersidor; härleds ur temat så att en
      // annan karta kan byta palett utan att röra shadern.
      uHaze: { value: new THREE.Color(theme.skyHorizon).lerp(new THREE.Color(0xd3dade), 0.42) },
      uCloudDark: { value: new THREE.Color(theme.skyTop).multiplyScalar(0.58) },
      uTime: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const sky = new THREE.Mesh(track(new THREE.SphereGeometry(420, 48, 24)), track(skyMat));
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  scene.add(sky);

  // --- Lights (mjukt, kallt overcast-dagsljus) -------------------------------
  // Himlen är den stora ljuskällan; marken underifrån är mörk våt betong. Den
  // sneda "solen" är dämpad och diffus med mjuka, lågkontrastiga skuggor.
  const hemi = new THREE.HemisphereLight(theme.ambientColor, 0x3b4248, theme.ambientIntensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
  sun.position.copy(sunDir).multiplyScalar(96);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  const shadowSize = renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  // Bounds täcker hela 96 × 96 m-arenan + byggnadshöjder; near/far rymmer både
  // höga fasader och gatumarken utan att klippa skuggor.
  sun.shadow.camera.left = -64;
  sun.shadow.camera.right = 64;
  sun.shadow.camera.top = 64;
  sun.shadow.camera.bottom = -64;
  sun.shadow.camera.near = 12;
  sun.shadow.camera.far = 250;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.055;
  sun.shadow.radius = 5.2;
  // Mjuk, låg skuggtäthet: overcast-skuggor är svaga och aldrig svarta.
  sun.shadow.intensity = 0.56;
  scene.add(sun, sun.target);
  // Sval, svag himmelsfyllnad från nordost och en mycket dämpad varm studs från
  // sydväst (sodiumljus som studsar tillbaka från den våta hamnen).
  const fill = new THREE.DirectionalLight(0xa9c0d0, 0.42);
  fill.position.set(30, 24, -32);
  scene.add(fill);
  const bounce = new THREE.DirectionalLight(0xcdb59a, 0.2);
  bounce.position.set(-34, 8, 30);
  scene.add(bounce);

  // --- Environment (reflections for metal + wet floor) ----------------------
  const glowCanvas = paintGlow();
  const glowTex = track(new THREE.CanvasTexture(glowCanvas));
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const envSource = track(new THREE.CanvasTexture(paintEquirect(theme)));
  envSource.mapping = THREE.EquirectangularReflectionMapping;
  envSource.colorSpace = THREE.SRGBColorSpace;
  let envTarget: THREE.WebGLRenderTarget | null = null;
  const refreshEnvironment = (r: THREE.WebGLRenderer): void => {
    const pmrem = new THREE.PMREMGenerator(r);
    const next = pmrem.fromEquirectangular(envSource);
    pmrem.dispose();
    envTarget?.dispose();
    envTarget = next;
    scene.environment = next.texture;
    // Våt metall och pölar ska spegla den ljusa grå himlen tydligt.
    scene.environmentIntensity = 0.9;
  };
  refreshEnvironment(renderer);
  const forgetEnvironment = (): void => {
    // The old target's GPU objects died with the context. Disposing it after a
    // restore would send deletes for old handles to the new context and only
    // produce INVALID_OPERATION warnings; let GC reclaim the JS wrapper instead.
    envTarget = null;
    scene.environment = null;
  };

  // --- Beacon halos ---------------------------------------------------------
  const accent = new THREE.Color(theme.accent);
  const lampGlowMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: accent.clone().multiplyScalar(1.2),
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    }),
  );
  const windowGlowMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(0xff9d58),
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    }),
  );
  const pulses: { sprite: THREE.Sprite; base: number; phase: number; rate: number; amp: number }[] = [];
  const windowCentroids: THREE.Vector3[] = [];
  for (const box of map.boxes) {
    if (box.role !== 'beacon') continue;
    const [x, y, z] = box.position;
    const [w, h, d] = box.size;
    // Stora fönsterband i fjärran kuliss är målade och behöver ingen glöd.
    if (box.surface !== 'grate' && Math.max(w, h, d) > 1.5) continue;
    if (box.surface === 'grate') {
      const sprite = new THREE.Sprite(windowGlowMat);
      sprite.position.set(x, y, z + (z < 0 ? 0.18 : 0.14));
      const base = Math.max(w, h) * 1.45;
      sprite.scale.set(base, base * 0.92, 1);
      scene.add(sprite);
      pulses.push({ sprite, base, phase: x * 0.7 + z * 0.3, rate: 6.4, amp: 0.035 });
      if (z < -10) windowCentroids.push(new THREE.Vector3(x, y, z));
    } else {
      const sprite = new THREE.Sprite(lampGlowMat);
      sprite.position.set(x, y, z);
      const m = Math.max(w, h, d);
      const base = Math.min(5.2, Math.max(0.85, m * 2.5 + (m > 3 ? 2.2 : 0)));
      sprite.scale.set(base, base, 1);
      scene.add(sprite);
      pulses.push({ sprite, base, phase: x * 1.3 + y * 0.9 + z * 0.5, rate: 2.1 + (Math.abs(x * 7 + z) % 1), amp: 0.07 });
    }
  }

  // --- Warm practical point lights under the gantry lamps + at the gate -----
  const candidates = map.boxes.filter((b) => {
    if (b.role !== 'beacon' || b.surface !== 'hazard') return false;
    const m = Math.max(b.size[0], b.size[1], b.size[2]);
    return m <= 2.4 && b.position[1] >= 4.5 && b.position[1] <= 7.5;
  });
  const chosen: (typeof candidates)[number][] = [];
  for (const box of candidates) {
    if (chosen.length >= 4) break;
    const close = chosen.some((c) => Math.hypot(c.position[0] - box.position[0], c.position[2] - box.position[2]) < 3.5);
    if (!close) chosen.push(box);
  }
  for (const box of chosen) {
    // Fysiskt avtagande (decay 2): en varm natriumpöl på marken under balken.
    const p = new THREE.PointLight(0xffb066, 30, 14, 2);
    p.position.set(box.position[0], box.position[1] - 0.28, box.position[2]);
    scene.add(p);
  }
  if (windowCentroids.length > 0) {
    const c = new THREE.Vector3();
    for (const p of windowCentroids) c.add(p);
    c.multiplyScalar(1 / windowCentroids.length);
    // Mjuk, vidare pool framför grinden (inte en brännhet punkt mitt på golvet).
    const gate = new THREE.PointLight(0xffa45c, 60, 22, 2);
    gate.position.set(c.x, 2.7, c.z + 2.6);
    scene.add(gate);
  }

  // --- Varma pooler under gatlyktorna runt torget och södra gatan -----------
  const warmLamps = [
    'slamp-plaza-w-globe', 'slamp-plaza-e-globe',
    'slamp-south-w-globe', 'slamp-south-e-globe',
    'slamp-west-n-globe', 'slamp-east-n-globe',
  ];
  for (const id of warmLamps) {
    const box = map.boxes.find((b) => b.id === id);
    if (!box) continue;
    const lampLight = new THREE.PointLight(0xffb066, 24, 13.5, 2);
    lampLight.position.set(box.position[0], box.position[1] - 0.34, box.position[2]);
    scene.add(lampLight);
  }

  // --- Diffus ljusöppning + drivande regndis ---------------------------------
  const sunGlowMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(theme.sunColor).lerp(new THREE.Color(0xc9d2d8), 0.55),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    }),
  );
  const sunGlow = new THREE.Sprite(sunGlowMat);
  sunGlow.position.copy(sunDir).multiplyScalar(340);
  sunGlow.scale.set(150, 110, 1);
  sunGlow.renderOrder = -900;
  scene.add(sunGlow);

  const DUST = 300;
  const dustBase = new Float32Array(DUST * 3);
  const dustPhase = new Float32Array(DUST);
  const dustPos = new Float32Array(DUST * 3);
  let seed = 4242;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < DUST; i++) {
    dustBase[i * 3] = (rnd() * 2 - 1) * 38;
    dustBase[i * 3 + 1] = 0.35 + rnd() * 7.5;
    dustBase[i * 3 + 2] = (rnd() * 2 - 1) * 38;
    dustPhase[i] = rnd() * Math.PI * 2;
  }
  dustPos.set(dustBase);
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustTex = track(new THREE.CanvasTexture(paintDust()));
  dustTex.colorSpace = THREE.SRGBColorSpace;
  const dustMat = track(
    new THREE.PointsMaterial({
      map: dustTex,
      color: 0xc4d0d8,
      size: 0.05,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: true,
      toneMapped: true,
    }),
  );
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  dust.name = 'drizzle-motes';
  scene.add(dust);

  let lastDustTime = -1;
  const update = (time: number): void => {
    skyMat.uniforms.uTime!.value = time;
    for (const p of pulses) {
      const s = p.base * (1 + p.amp * Math.sin(time * p.rate + p.phase));
      p.sprite.scale.set(s, s, 1);
    }
    if (Math.abs(time - lastDustTime) < 1 / 120) return;
    lastDustTime = time;
    for (let i = 0; i < DUST; i++) {
      const ph = dustPhase[i]!;
      // Sakta fallande fuktdroppar som driver med vinden; omsluts mjukt i höjd.
      const fall = (time * 0.34 + ph * 0.6) % 1;
      dustPos[i * 3] = dustBase[i * 3]! + Math.sin(time * 0.13 + ph) * 0.75;
      dustPos[i * 3 + 1] = dustBase[i * 3 + 1]! - fall * 0.7 + Math.sin(time * 0.21 + ph * 1.7) * 0.14;
      dustPos[i * 3 + 2] = dustBase[i * 3 + 2]! + Math.cos(time * 0.11 + ph * 0.6) * 0.75;
    }
    dustGeo.attributes.position!.needsUpdate = true;
  };

  return {
    get environment(): THREE.Texture | null {
      return envTarget ? envTarget.texture : null;
    },
    update,
    refreshEnvironment,
    forgetEnvironment,
    dispose(): void {
      scene.remove(sky, hemi, sun, sun.target, fill, bounce, sunGlow, dust);
      scene.fog = null;
      scene.environment = null;
      envTarget?.dispose();
      envTarget = null;
      for (const item of disposables) item.dispose();
      disposables.length = 0;
    },
  };
}
