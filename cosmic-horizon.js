/* ==========================================================================
   TG @site7770 · Space Portfolio v7 · 3D Planet Roulette & Cosmic Horizon
   Clean 5-World AAA Production System:
   - 0: Earth (Home/Start · Unified Curved Orbital Chrome-Glass Arc + 2-Layer Rayleigh)
   - 1: Mars (White-Label · Curved Stencil-Split Copper Arc + Custom Bump-Relief Shader)
   - 2: Sun (Cases · Sculpted Solar-Gold Bevel Arc + Animated 1.24x SDO Streamers)
   - 3: Black Hole (Pricing · Obsidian-Champagne Lensed Arc + Real-Time GLSL Gargantua)
   - 4: Asteroid (About · Curved Basalt-Titanium Arc + Tripo 8K PBR GLB)
   + Full Interactive Raycast on ALL 5 Center & Side Worlds, 3D Orbital Lock-On
     Reticle, Spring Hover Scale, Click Drag-Guard, 280ms Cinematic Camera Dive
     & Smooth Cloud-to-3D-Earth Match-Cut Handoff API (setEnterProgress)
   ========================================================================== */

import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const WORLD_COUNT = 5;
const EARTH_R = 4.35;
const SIDE_TARGET_RADIUS = 0.72;
const BASE_FOV = 42;
const MAX_FOV = 46;
const SPRING_STIFFNESS = 28.0;
const SPRING_DAMPING = 9.2;

const WORLD_ID_TO_INDEX = {
  earth: 0,
  mars: 1,
  sun: 2,
  blackhole: 3,
  asteroid: 4
};

const WORLD_ACCENT_HEX = [
  0x54c4ff, // 0: Earth (Orbital Ice-Azure)
  0xff824a, // 1: Mars (Burnt Terracotta-Amber)
  0xffbc48, // 2: Sun (Incandescent Solar Gold)
  0xffd699, // 3: Black Hole (Gargantua Champagne Gold)
  0x84cfff  // 4: Asteroid (Chiseled Titanium Ice-Cyan)
];

const TYPO_SPECS = [
  {
    id: 'earth',
    style: 'earth-chrome-arc',
    text: 'ГЛАВНАЯ',
    wl: 'ГЛАВНАЯ',
    telemetry: 'ORBIT 01 · 55°N · 0.4S'
  },
  {
    id: 'mars',
    style: 'mars-stencil',
    text: 'WHITE-LABEL',
    wl: 'ИНКОГНИТО',
    telemetry: 'SECTOR 03 · NDA STEALTH'
  },
  {
    id: 'sun',
    style: 'sun-corona',
    text: 'ПРИМЕРЫ',
    wl: 'ПРОЕКТЫ',
    telemetry: 'SOLAR CORONA · DEMO CASES'
  },
  {
    id: 'blackhole',
    style: 'bh-lensed',
    text: 'ПРАЙС',
    wl: 'ФОРМАТЫ',
    telemetry: 'GARGANTUA · EVENT HORIZON'
  },
  {
    id: 'asteroid',
    style: 'asteroid-seismic',
    text: 'КТО Я',
    wl: 'ПОДХОД',
    telemetry: 'BELT 02 · PRODUCTION'
  }
];

function wrapMod(v, n) {
  return ((v % n) + n) % n;
}

function wrapSigned(delta, n) {
  let d = wrapMod(delta, n);
  if (d > n * 0.5) d -= n;
  return d;
}

function smoothstep01(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function resolveWorldIndex(indexOrId) {
  if (typeof indexOrId === 'number' && Number.isFinite(indexOrId)) {
    return wrapMod(Math.round(indexOrId), WORLD_COUNT);
  }
  if (typeof indexOrId === 'string' && indexOrId in WORLD_ID_TO_INDEX) {
    return WORLD_ID_TO_INDEX[indexOrId];
  }
  return 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCosmicHorizon(
  canvas,
  { onSelectWorld, onEnterWorld, onHoverSide, onHoverWorld } = {}
) {
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
  const SPHERE_SEG_W = isMobile ? 48 : 96;
  const SPHERE_SEG_H = isMobile ? 32 : 64;
  let contextLost = false;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: false,
    powerPreference: isMobile ? 'default' : 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(
    canvas.clientWidth || window.innerWidth,
    canvas.clientHeight || window.innerHeight,
    false
  );
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize();
  }, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020409);

  const camera = new THREE.PerspectiveCamera(
    BASE_FOV,
    (canvas.clientWidth || window.innerWidth) / Math.max(1, canvas.clientHeight || window.innerHeight),
    0.1,
    240
  );
  const BASE_CAM_Y = 0.58;
  const BASE_CAM_Z = 7.85;
  const LOOK_TARGET_Y = 0.26;
  camera.position.set(0, BASE_CAM_Y, BASE_CAM_Z);
  camera.lookAt(0, LOOK_TARGET_Y, 0);

  const maxAniso = isMobile ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texLoader = new THREE.TextureLoader();
  const loadTex = (path, srgb = true) => {
    const t = texLoader.load(path);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    if (isMobile) {
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
    }
    return t;
  };

  // Load 1K WebP maps on mobile (397 KB / 14 MB VRAM -> ZERO iOS Safari OOM!) and 4K NASA maps on Desktop!
  const texStars4k = loadTex(isMobile ? 'media/planets/mob/stars_1k.webp' : 'media/planets/stars_4k.jpg', true);
  texStars4k.wrapS = THREE.RepeatWrapping;
  texStars4k.wrapT = THREE.ClampToEdgeWrapping;

  const texMilkyWay = loadTex(isMobile ? 'media/planets/mob/milky_way_1k.webp' : 'media/planets/milky_way.jpg', true);
  texMilkyWay.wrapS = THREE.RepeatWrapping;
  texMilkyWay.wrapT = THREE.ClampToEdgeWrapping;

  const texEarthDay = loadTex(isMobile ? 'media/planets/mob/earth_day_1k.webp' : 'media/planets/earth_day.jpg', true);
  texEarthDay.wrapS = THREE.RepeatWrapping;
  texEarthDay.wrapT = THREE.ClampToEdgeWrapping;

  const texEarthNight = loadTex(isMobile ? 'media/planets/mob/earth_night_1k.webp' : 'media/textures/earth_night_8k.webp?v=71', true);
  texEarthNight.wrapS = THREE.RepeatWrapping;
  texEarthNight.wrapT = THREE.ClampToEdgeWrapping;

  const texEarthClouds = loadTex(isMobile ? 'media/planets/mob/earth_clouds_1k.webp' : 'media/planets/earth_clouds.jpg', false);
  texEarthClouds.wrapS = THREE.RepeatWrapping;
  texEarthClouds.wrapT = THREE.ClampToEdgeWrapping;

  const texMars = loadTex(isMobile ? 'media/planets/mob/mars_1k.webp' : 'media/planets/mars.jpg', true);
  texMars.wrapS = THREE.RepeatWrapping;
  texMars.wrapT = THREE.ClampToEdgeWrapping;

  const texSun = loadTex(isMobile ? 'media/planets/mob/sun_1k.webp' : 'media/planets/sun.jpg', true);
  texSun.wrapS = THREE.RepeatWrapping;
  texSun.wrapT = THREE.RepeatWrapping;

  const texAsteroidRock = loadTex('media/textures/tex_asteroid_rock.webp', true);
  texAsteroidRock.wrapS = THREE.RepeatWrapping;
  texAsteroidRock.wrapT = THREE.RepeatWrapping;

  // ------------------------------------------------------------------------
  // 0. PROCEDURAL STUDIO PMREM ENVIRONMENT MAP (EXCLUSIVELY FOR TRIPO PBR GLBs)
  // ------------------------------------------------------------------------
  function createTripoEnvMap() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x060a14);

    const panels = [
      { pos: [6, 7, 6],   scale: [8, 6, 1], color: 0xfff2d6, intensity: 2.2 },
      { pos: [-7, 2, 4],  scale: [7, 5, 1], color: 0x72d6ff, intensity: 1.45 },
      { pos: [0, -7, 3],  scale: [9, 6, 1], color: 0x3b6e5c, intensity: 0.75 },
      { pos: [-4, 5, -7], scale: [8, 5, 1], color: 0x99b8ff, intensity: 1.0 }
    ];
    const panelGeo = new THREE.PlaneGeometry(1, 1);
    const panelMats = [];
    for (const p of panels) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(p.color).multiplyScalar(p.intensity),
        side: THREE.DoubleSide
      });
      panelMats.push(mat);
      const mesh = new THREE.Mesh(panelGeo, mat);
      mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    }

    const envRT = pmrem.fromScene(envScene, 0.05);
    panelGeo.dispose();
    panelMats.forEach(m => m.dispose());
    pmrem.dispose();
    return envRT.texture;
  }

  const tripoEnvMap = createTripoEnvMap();

  // ------------------------------------------------------------------------
  // 1. VELVET-BLACK 4K DEEP SPACE SKY DOME + 1,400 PINPOINT TWINKLING STARS
  // ------------------------------------------------------------------------
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uStars: { value: texStars4k },
      uMilky: { value: texMilkyWay }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uStars;
      uniform sampler2D uMilky;
      varying vec2 vUv;
      void main() {
        vec3 st = texture2D(uStars, vUv).rgb;
        vec3 mw = texture2D(uMilky, vUv).rgb;
        vec3 starCrisp = pow(max(st, vec3(1e-4)), vec3(0.92)) * step(vec3(0.002), st) * 1.45;
        vec3 milkyTint = pow(max(mw, vec3(1e-4)), vec3(1.45)) * step(vec3(0.001), mw) * vec3(0.32, 0.44, 0.72) * 0.36;
        vec3 deepSpace = vec3(0.0008, 0.0014, 0.0032) + starCrisp + milkyTint;
        gl_FragColor = vec4(deepSpace, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(105, 48, 32), skyMat);
  skyDome.renderOrder = 0;
  scene.add(skyDome);

  // Foreground Parallax Pinpoint Starfield (1,400 ultra-crisp circular twinkling stars)
  const STAR_COUNT = 1400;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const starSizes = new Float32Array(STAR_COUNT);
  const starPhases = new Float32Array(STAR_COUNT);
  const starSpeeds = new Float32Array(STAR_COUNT);

  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 18 + Math.random() * 58;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const temp = Math.random();
    if (temp < 0.62) {
      starColors[i * 3] = 0.96; starColors[i * 3 + 1] = 0.98; starColors[i * 3 + 2] = 1.0;
    } else if (temp < 0.86) {
      starColors[i * 3] = 0.72; starColors[i * 3 + 1] = 0.87; starColors[i * 3 + 2] = 1.0;
    } else {
      starColors[i * 3] = 1.0; starColors[i * 3 + 1] = 0.89; starColors[i * 3 + 2] = 0.70;
    }

    const mag = Math.pow(Math.random(), 2.8);
    starSizes[i] = 1.35 + mag * 3.1;
    starPhases[i] = Math.random() * Math.PI * 2;
    starSpeeds[i] = 0.75 + Math.random() * 2.15;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeeds, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        float tw = 0.68 + 0.32 * sin(uTime * aSpeed + aPhase);
        vTwinkle = tw;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float distAtten = clamp(32.0 / max(-mvPosition.z, 1.0), 0.55, 1.55);
        gl_PointSize = clamp(aSize * uPixelRatio * distAtten, 1.2, 6.2);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = 1.0 - smoothstep(0.0, 0.22, d);
        float halo = exp(-d * 8.2) * 0.48;
        float alpha = clamp((core + halo) * vTwinkle, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (0.95 + core * 0.55), alpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.renderOrder = 0;
  scene.add(starPoints);

  // ------------------------------------------------------------------------
  // 2. DRAMATIC SPACE LIGHTING (For Tripo PBR GLBs + Matched Sun Directions)
  // ------------------------------------------------------------------------
  const primarySunDir = new THREE.Vector3(0.32, 0.72, 0.61).normalize();
  // Dramatic ISS orbital day/night terminator direction for Earth (sunlit cobalt left -> golden sunset -> glowing 8K city-lights night right!)
  const earthSunDir = new THREE.Vector3(-0.78, 0.34, 0.22).normalize();
  const marsSunDir = new THREE.Vector3(-0.34, 0.74, 0.58).normalize();

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 3.25);
  keyLight.position.set(marsSunDir.x * 14, marsSunDir.y * 14, marsSunDir.z * 14);
  scene.add(keyLight);

  const spaceRimLight = new THREE.DirectionalLight(0x6bb8ff, 0.48);
  spaceRimLight.position.set(7.5, -2.2, -5.5);
  scene.add(spaceRimLight);

  const ambientLight = new THREE.AmbientLight(0x0d1424, 0.22);
  scene.add(ambientLight);

  // ------------------------------------------------------------------------
  // 3. LAYER B: PHYSICALLY PLAUSIBLE WIDE OUTER RAYLEIGH / CORONA HALO
  //    BackSide wide shell (Earth 1.13x, Mars 1.11x, Sun 1.24x) with smooth
  //    high-power view-ray grazing attenuation pow(t, 4.6 / 3.8).
  //    ZERO clamped white neon rim, ZERO vec3(1.0) blowout, smooth shadow
  //    fade to 0.0 alpha, and animated NASA SDO solar streamers!
  // ------------------------------------------------------------------------
  function createSilkyOuterAtmosphere(
    baseRadius,
    radiusRatio,
    innerColorHex,
    outerColorHex,
    falloffPow,
    intensity,
    sunDirVec,
    useSunMask = true,
    animatedCorona = false
  ) {
    const outerRadius = baseRadius * radiusRatio;
    // Exact grazing cosine at planet tangent limb (perspective & scale invariant!)
    const maxInv = Math.sqrt(Math.max(0.01, 1.0 - 1.0 / (radiusRatio * radiusRatio)));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uInnerColor: { value: new THREE.Color(innerColorHex) },
        uOuterColor: { value: new THREE.Color(outerColorHex) },
        uMaxInv: { value: maxInv },
        uFalloffPow: { value: falloffPow },
        uIntensity: { value: intensity },
        uSunDir: { value: sunDirVec.clone().normalize() },
        uUseSunMask: { value: useSunMask ? 1.0 : 0.0 },
        uAnimated: { value: animatedCorona ? 1.0 : 0.0 },
        uTime: { value: 0 },
        uHoverGlow: { value: 0 }
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vLocalDir;
        varying vec3 vViewNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          vLocalDir = normalize(position);
          vViewNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uInnerColor;
        uniform vec3 uOuterColor;
        uniform float uMaxInv;
        uniform float uFalloffPow;
        uniform float uIntensity;
        uniform vec3 uSunDir;
        uniform float uUseSunMask;
        uniform float uAnimated;
        uniform float uTime;
        uniform float uHoverGlow;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vLocalDir;
        varying vec3 vViewNormal;

        void main() {
          vec3 n = normalize(vNormalW);
          vec3 v = normalize(vViewDir);
          // BackSide sphere: inv = 0 at outer silhouette edge, inv = uMaxInv at planet horizon limb
          float inv = clamp(dot(-n, v), 0.0, 1.0);
          float t = clamp(inv / max(uMaxInv, 0.05), 0.0, 1.0);

          // High-power smooth grazing falloff -> silky exponential halo, exact 0 at outer rim!
          float rim = pow(max(t, 1e-4), uFalloffPow) * smoothstep(0.0, 0.04, t);

          float sunMask = 1.0;
          if (uUseSunMask > 0.5) {
            float ndl = dot(n, uSunDir);
            // Smooth terminator falloff fading cleanly to 0.0 alpha on shadow side
            sunMask = smoothstep(-0.24, 0.44, ndl);
            // Subtle hover illumination softly reveals the shadow limb on hover
            sunMask = mix(sunMask, max(sunMask, 0.16), uHoverGlow * 0.55);
          }

          float coronaMod = 1.0;
          float streamerAdd = 0.0;
          if (uAnimated > 0.5) {
            // View-plane radial angle around the solar disk (zero pole pinching in hero OR side mode)
            float ang = atan(vViewNormal.y, vViewNormal.x);
            float h1 = sin(ang * 7.0 + uTime * 0.52 + vLocalDir.z * 2.1);
            float h2 = sin(ang * 13.0 - uTime * 0.86 + vLocalDir.y * 2.9);
            float h3 = cos(ang * 21.0 + uTime * 1.14 - vLocalDir.x * 2.5);
            float h4 = sin(ang * 3.0 - uTime * 0.28 + 1.15);
            float fbm = 0.5 + 0.5 * (h1 * 0.40 + h2 * 0.28 + h3 * 0.20 + h4 * 0.12);
            coronaMod = 0.78 + 0.34 * fbm;
            // Multi-frequency radial NASA SDO plasma streamers fading smoothly to 0 before outer edge
            float streamerEnv = pow(max(t, 1e-4), 2.35) * smoothstep(0.10, 0.46, t);
            streamerAdd = streamerEnv * (fbm * fbm) * 0.34;
          }

          float hoverBoost = 1.0 + uHoverGlow * 0.42;
          float alpha = clamp((rim * coronaMod + streamerAdd) * uIntensity * sunMask * hoverBoost, 0.0, 0.94);
          if (alpha < 0.002) discard;

          // Pure spectral Rayleigh scattering transition (NEVER mixing vec3(1.0) white blowout!)
          float specT = pow(max(t, 1e-4), 1.85) * smoothstep(0.0, 0.04, t);
          vec3 col = mix(uOuterColor, uInnerColor, specT);
          col *= (0.94 + 0.20 * specT + uHoverGlow * 0.12);

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(new THREE.SphereGeometry(outerRadius, SPHERE_SEG_W, SPHERE_SEG_H), mat);
    mesh.renderOrder = 4;
    return mesh;
  }

  // ------------------------------------------------------------------------
  // 4. WORLD 0: 4K NASA EARTH (2-Layer Rayleigh + Twilight + Ocean Specular + Hover Rim)
  // ------------------------------------------------------------------------
  const earthGroup = new THREE.Group();
  const earthShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: texEarthDay },
      uNight: { value: texEarthNight },
      uSunDir: { value: earthSunDir.clone() },
      uHoverGlow: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDay;
      uniform sampler2D uNight;
      uniform vec3 uSunDir;
      uniform float uHoverGlow;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 v = normalize(vViewDir);
        float ndl = dot(n, uSunDir);
        float ndv = clamp(dot(n, v), 0.0, 1.0);

        float dayFac = smoothstep(-0.16, 0.26, ndl);
        vec3 dayTex = texture2D(uDay, vUv).rgb;
        vec3 nightTex = texture2D(uNight, vUv).rgb;

        // Ocean mask derived from blue dominance in linear space for crisp solar ocean glint
        float oceanMask = smoothstep(0.015, 0.08, dayTex.b - max(dayTex.r, dayTex.g) * 0.85);

        // Rich NASA orbital contrast: sunlit cobalt dome curving through sunset twilight into glowing 8K night cities
        float sunDiff = pow(max(ndl, 1e-4), 0.88) * smoothstep(0.0, 0.02, ndl);
        vec3 dayLit = dayTex * (0.012 + sunDiff * 1.92);
        float nightMask = pow(max(1.0 - dayFac, 1e-4), 1.32) * smoothstep(0.0, 0.02, 1.0 - dayFac);
        vec3 nightLights = nightTex * vec3(2.25, 1.48, 0.68) * nightMask * 2.15;

        // Crisp specular solar glint on oceans
        vec3 h = normalize(uSunDir + v);
        float ndh = max(dot(n, h), 0.0);
        float spec = pow(max(ndh, 1e-4), 48.0) * smoothstep(0.0, 0.05, ndh) * oceanMask * dayFac * 0.62;

        // Smooth golden-coral sunset twilight band along the day/night terminator
        float twiShift = ndl + 0.025;
        float twilight = exp(-twiShift * twiShift * 30.0) * 0.115;

        // Layer A: Delicate inner cobalt-azure Rayleigh surface limb scattering + hover lift
        float oneMinusNdv = clamp(1.0 - ndv, 0.0, 1.0);
        float fresnel = pow(max(oneMinusNdv, 1e-4), 4.35) * smoothstep(0.0, 0.02, oneMinusNdv);
        float dayLimb = smoothstep(-0.20, 0.44, ndl);
        vec3 surfaceRayleigh = mix(vec3(0.05, 0.28, 0.86), vec3(0.16, 0.62, 1.0), dayLimb)
                             * fresnel * (0.06 + 0.96 * dayLimb) * (1.0 + uHoverGlow * 0.52);
        vec3 hoverRim = vec3(0.24, 0.76, 1.0) * pow(max(oneMinusNdv, 1e-4), 4.8)
                      * smoothstep(0.0, 0.02, oneMinusNdv) * uHoverGlow * 0.28;

        vec3 col = dayLit + nightLights
                 + vec3(0.86, 0.94, 1.0) * spec
                 + vec3(0.96, 0.36, 0.10) * twilight * (0.55 + 0.45 * oneMinusNdv)
                 + surfaceRayleigh + hoverRim;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const earthSphere = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, SPHERE_SEG_W, SPHERE_SEG_H), earthShaderMat);
  earthSphere.rotation.y = -1.78;
  earthSphere.rotation.x = 0.24;
  earthSphere.renderOrder = 2;
  earthGroup.add(earthSphere);

  // Rotating 4K Cloud Deck properly lit by Earth's day/night terminator
  const earthCloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uClouds: { value: texEarthClouds },
      uSunDir: { value: earthSunDir.clone() },
      uHoverGlow: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uClouds;
      uniform vec3 uSunDir;
      uniform float uHoverGlow;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float c = texture2D(uClouds, vUv).r;
        float alpha = smoothstep(0.10, 0.78, c) * 0.76;
        if (alpha < 0.01) discard;
        vec3 n = normalize(vNormalW);
        vec3 v = normalize(vViewDir);
        float ndl = dot(n, uSunDir);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float lit = smoothstep(-0.16, 0.28, ndl);
        float oneMinusNdv = clamp(1.0 - ndv, 0.0, 1.0);
        float limb = pow(max(oneMinusNdv, 1e-4), 3.6) * smoothstep(0.0, 0.02, oneMinusNdv);
        float twi = exp(-(ndl + 0.02) * (ndl + 0.02) * 32.0) * 0.22;
        vec3 dayCloud = vec3(0.95, 0.98, 1.0) * (0.10 + max(ndl, 0.0) * 1.22);
        vec3 nightCloud = vec3(0.006, 0.012, 0.026);
        vec3 col = mix(nightCloud, dayCloud, lit)
                 + vec3(0.95, 0.42, 0.16) * twi
                 + vec3(0.14, 0.56, 1.0) * limb * lit * (0.34 + uHoverGlow * 0.26);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false
  });
  const earthClouds = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.006, isMobile ? 42 : 84, isMobile ? 28 : 56), earthCloudMat);
  earthClouds.rotation.x = 0.24;
  earthClouds.renderOrder = 3;
  earthGroup.add(earthClouds);

  // Layer B: Wide 1.13x silky atmospheric blue Rayleigh halo (intensity 0.72, pow 4.6)
  const earthAtmo = createSilkyOuterAtmosphere(
    EARTH_R, 1.13, 0x5ec6ff, 0x1860e8, 4.6, 0.72, earthSunDir, true, false
  );
  earthGroup.add(earthAtmo);
  scene.add(earthGroup);

  // ------------------------------------------------------------------------
  // 5. WORLD 1: 4K NASA MARS (Photorealistic Custom Bump-Relief Shader +
  //    Inner Burnt-Terracotta Rayleigh Limb + Ultra-Soft 1.11x Outer Halo)
  // ------------------------------------------------------------------------
  const marsGroup = new THREE.Group();
  const marsShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uMarsTex: { value: texMars },
      uSunDir: { value: marsSunDir.clone() },
      uBumpStrength: { value: 3.1 },
      uHoverGlow: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vTangentW;
      varying vec3 vBitangentW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 nObj = normalize(position);
        float xzLen = length(nObj.xz);
        // Analytic sphere longitude tangent (increasing U) and latitude bitangent (increasing V)
        vec3 tObj = xzLen > 1e-4 ? vec3(nObj.z / xzLen, 0.0, -nObj.x / xzLen) : vec3(1.0, 0.0, 0.0);
        vec3 bObj = cross(nObj, tObj);
        mat3 m3 = mat3(modelMatrix);
        vNormalW = normalize(m3 * nObj);
        vTangentW = normalize(m3 * tObj);
        vBitangentW = normalize(m3 * bObj);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMarsTex;
      uniform vec3 uSunDir;
      uniform float uBumpStrength;
      uniform float uHoverGlow;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vTangentW;
      varying vec3 vBitangentW;
      varying vec3 vViewDir;

      float marsHeight(vec2 uv) {
        vec3 c = texture2D(uMarsTex, uv).rgb;
        return dot(c, vec3(0.36, 0.44, 0.20));
      }

      void main() {
        vec3 n = normalize(vNormalW);
        vec3 tW = normalize(vTangentW);
        vec3 bW = normalize(vBitangentW);
        vec3 v = normalize(vViewDir);

        // Central finite-difference relief bump from 4K Mars albedo/elevation map
        vec2 du = vec2(0.00075, 0.0);
        vec2 dv = vec2(0.0, 0.00145);
        float hL = marsHeight(vUv - du);
        float hR = marsHeight(vUv + du);
        float hD = marsHeight(vec2(vUv.x, clamp(vUv.y - dv.y, 0.002, 0.998)));
        float hU = marsHeight(vec2(vUv.x, clamp(vUv.y + dv.y, 0.002, 0.998)));
        float poleFade = smoothstep(0.02, 0.14, vUv.y) * (1.0 - smoothstep(0.86, 0.98, vUv.y));
        float bStr = uBumpStrength * poleFade;
        vec3 nBump = normalize(n - tW * (hR - hL) * bStr - bW * (hU - hD) * bStr);

        // Rich oxidized iron-terracotta planetary surface albedo
        vec3 texCol = texture2D(uMarsTex, vUv).rgb;
        vec3 albedo = texCol * vec3(1.16, 0.86, 0.72);

        // Macro sunlit terminator + micro cratered bump-normal relief
        float ndl = dot(n, uSunDir);
        float ndlBump = dot(nBump, uSunDir);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float macroLit = smoothstep(-0.12, 0.18, ndl);
        float diffuse = pow(max(ndlBump, 1e-4), 0.88) * smoothstep(0.0, 0.02, ndlBump) * macroLit;

        // Subtle dusty Oren-Nayar backscatter near high solar grazing + deep velvet shadow side
        vec3 sunlit = albedo * (0.012 + diffuse * 1.72);
        vec3 velvetNight = albedo * vec3(0.008, 0.005, 0.009);

        // Warm dusty CO2 sunset terminator band
        float termBand = exp(-ndl * ndl * 24.0) * 0.11;
        vec3 terminatorGlow = vec3(0.92, 0.34, 0.12) * termBand;

        // Layer A: Delicate inner burnt-terracotta/amber Rayleigh limb scattering
        float oneMinusNdv = clamp(1.0 - ndv, 0.0, 1.0);
        float limbPow = pow(max(oneMinusNdv, 1e-4), 4.4) * smoothstep(0.0, 0.02, oneMinusNdv);
        float rayleighMask = smoothstep(-0.22, 0.45, ndl);
        vec3 innerRayleigh = vec3(0.92, 0.40, 0.15) * limbPow * rayleighMask * (0.78 + uHoverGlow * 0.62);

        // Subtle dark-side deep-space rim readability + hover luminescence boost
        float hoverRim = pow(max(oneMinusNdv, 1e-4), 4.8) * smoothstep(0.0, 0.02, oneMinusNdv);
        vec3 hoverLift = vec3(1.0, 0.50, 0.22) * hoverRim * uHoverGlow * 0.28;
        vec3 deepSpaceBounce = vec3(0.03, 0.04, 0.08) * limbPow * (1.0 - rayleighMask) * 0.42;

        vec3 col = sunlit + velvetNight + terminatorGlow + innerRayleigh + hoverLift + deepSpaceBounce;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const marsSphere = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, SPHERE_SEG_W, SPHERE_SEG_H), marsShaderMat);
  marsSphere.rotation.y = 0.65;
  marsSphere.rotation.x = 0.16;
  marsSphere.renderOrder = 2;
  marsGroup.add(marsSphere);

  // Layer B: Wide 1.11x ultra-soft dusty terracotta Martian outer halo (intensity 0.46, pow 4.6)
  const marsAtmo = createSilkyOuterAtmosphere(
    EARTH_R, 1.11, 0xe8743c, 0x983012, 4.6, 0.46, marsSunDir, true, false
  );
  marsGroup.add(marsAtmo);
  scene.add(marsGroup);

  // ------------------------------------------------------------------------
  // 6. WORLD 2: 4K NASA SUN (Seamless Integer-Tiled Plasma + 1.24x SDO Corona)
  // ------------------------------------------------------------------------
  const sunGroup = new THREE.Group();
  const sunShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunTex: { value: texSun },
      uTime: { value: 0 },
      uHoverGlow: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uSunTex;
      uniform float uTime;
      uniform float uHoverGlow;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        // Strictly periodic integer UV tiling (1.0, 2.0, 3.0) + integer 2pi waves -> ZERO UV seam!
        float TAU = 6.28318530718;
        vec2 uv1 = vUv + vec2(uTime * 0.0068, sin(vUv.x * TAU * 2.0 + uTime * 0.34) * 0.0036);
        vec2 uv2 = vUv * 2.0 + vec2(-uTime * 0.0052, cos(vUv.x * TAU * 4.0 - uTime * 0.28) * 0.0040);
        vec2 uv3 = vUv * 3.0 + vec2(uTime * 0.0034, sin(vUv.x * TAU * 6.0 + uTime * 0.44) * 0.0028);
        vec3 s1 = texture2D(uSunTex, uv1).rgb;
        vec3 s2 = texture2D(uSunTex, uv2).rgb;
        vec3 s3 = texture2D(uSunTex, uv3).rgb;
        vec3 plasma = mix(mix(s1, s2, 0.36), s3, 0.16);

        // Rich fiery Eddington limb darkening + incandescent chromosphere plasma limb
        float ndv = clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0);
        float limbDark = pow(max(ndv, 1e-4), 0.48) * smoothstep(0.0, 0.01, ndv);
        float luma = clamp(dot(plasma, vec3(0.333)), 0.0, 1.0);
        float hotSpots = pow(max(luma, 1e-4), 1.65) * smoothstep(0.0, 0.02, luma);
        float oneMinusNdv = clamp(1.0 - ndv, 0.0, 1.0);
        float chromoRim = pow(max(oneMinusNdv, 1e-4), 3.6) * smoothstep(0.0, 0.02, oneMinusNdv);
        float deepEdge = pow(max(oneMinusNdv, 1e-4), 5.4) * smoothstep(0.0, 0.02, oneMinusNdv);

        vec3 coreCol = plasma * (0.56 + 1.16 * limbDark) + vec3(1.0, 0.84, 0.38) * hotSpots * 0.42;
        vec3 rimCol = vec3(1.0, 0.44, 0.06) * chromoRim * (1.28 + uHoverGlow * 0.56)
                    + vec3(1.0, 0.70, 0.20) * deepEdge * (0.52 + uHoverGlow * 0.44);
        vec3 finalCol = coreCol * (1.0 + uHoverGlow * 0.14) + rimCol;
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const sunSphere = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, SPHERE_SEG_W, SPHERE_SEG_H), sunShaderMat);
  sunSphere.renderOrder = 2;
  sunGroup.add(sunSphere);

  // Layer B: Wide 1.24x animated radial NASA SDO plasma corona (intensity 0.82, pow 3.8)
  const sunCorona = createSilkyOuterAtmosphere(
    EARTH_R, 1.24, 0xffa638, 0xb82c04, 3.8, 0.82, primarySunDir, false, true
  );
  sunGroup.add(sunCorona);
  scene.add(sunGroup);

  // ------------------------------------------------------------------------
  // 7. WORLD 3: BLACK HOLE - REAL-TIME 60FPS GLSL INTERSTELLAR GARGANTUA
  //    Procedural relativistic shader: pitch-black star-occluding Event
  //    Horizon, blazing Einstein Photon Ring, upper/lower lensed plasma
  //    arches ("Top Hat"), tilted front Keplerian accretion disk with
  //    Doppler beaming & silky zero-edge volumetric outer coronal glow!
  // ------------------------------------------------------------------------
  const bhGroup = new THREE.Group();

  const BH_PORTAL_W = 9.6;
  const BH_PORTAL_H = 7.2; // 4:3 spacious viewport for wide disk wings + tall lensed arches
  const bhGeo = new THREE.PlaneGeometry(BH_PORTAL_W, BH_PORTAL_H, 1, 1);

  const bhPortalMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSideMix: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uHoverGlow: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSideMix;
      uniform float uOpacity;
      uniform float uHoverGlow;
      varying vec2 vUv;

      float hash21(vec2 q) {
        q = fract(q * vec2(123.34, 456.21));
        q += dot(q, q + 45.32);
        return fract(q.x * q.y);
      }

      float vnoise(vec2 q) {
        vec2 i = floor(q);
        vec2 f = fract(q);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm4(vec2 q) {
        float v = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += amp * vnoise(q);
          q = rot * q * 2.07 + vec2(17.3, 9.1);
          amp *= 0.48;
        }
        return v;
      }

      vec2 swirlPt(vec2 q, float twist) {
        float c = cos(twist);
        float s = sin(twist);
        return vec2(q.x * c - q.y * s, q.x * s + q.y * c);
      }

      vec3 blackbody(float temp, float dopp) {
        float t = clamp(temp, 0.0, 1.65);
        vec3 cDeep  = vec3(0.42, 0.055, 0.012);
        vec3 cRed   = vec3(0.95, 0.26, 0.035);
        vec3 cAmber = vec3(1.00, 0.56, 0.14);
        vec3 cGold  = vec3(1.00, 0.84, 0.48);
        vec3 cHot   = mix(vec3(1.00, 0.96, 0.86), vec3(0.98, 0.97, 1.00), dopp * 0.36);

        vec3 col = mix(cDeep, cRed, smoothstep(0.0, 0.28, t));
        col = mix(col, cAmber, smoothstep(0.24, 0.58, t));
        col = mix(col, cGold, smoothstep(0.52, 0.92, t));
        col = mix(col, cHot, smoothstep(0.86, 1.38, t));

        // Relativistic Doppler color shift: approaching left = bright cream-ivory, receding right = fiery crimson-amber
        vec3 shift = mix(vec3(1.08, 0.78, 0.56), vec3(1.04, 1.02, 1.08), dopp);
        return col * shift;
      }

      void main() {
        // Aspect-corrected 4:3 centered coordinates: x in [-1.333, 1.333], y in [-1.0, 1.0]
        vec2 p0 = (vUv - vec2(0.5)) * vec2(2.666667, 2.0);

        // Cinematic ~11 deg diagonal Interstellar tilt
        float tilt = 0.192;
        float ct = cos(tilt);
        float st = sin(tilt);
        vec2 p = vec2(p0.x * ct - p0.y * st, p0.x * st + p0.y * ct);
        float r = length(p);
        vec2 unitP = p / max(r, 1e-4);

        // Event Horizon Shadow (velvet pitch-black center occluding background stars)
        float rShadow = 0.295;
        float shadowMask = 1.0 - smoothstep(rShadow - 0.010, rShadow + 0.012, r);

        // Smooth quad-boundary & radial outer vignette -> ZERO rectangular box edges ever
        vec2 edgeUV = abs(vUv - vec2(0.5)) * 2.0;
        float quadFade = (1.0 - smoothstep(0.64, 0.96, edgeUV.x))
                       * (1.0 - smoothstep(0.62, 0.96, edgeUV.y));
        float maxRad = mix(1.26, 0.94, uSideMix);
        float radFade = 1.0 - smoothstep(maxRad * 0.56, maxRad, length(vec2(p.x / 1.18, p.y)));
        float boundsFade = quadFade * radFade;

        // Global Relativistic Doppler factor (left side approaches camera -> brighter & hotter)
        float dopplerRaw = clamp(-p.x / max(r, 0.20), -1.0, 1.0);
        float dopplerT = smoothstep(-1.0, 1.0, dopplerRaw);
        float dopplerArch = mix(0.60, 1.52, dopplerT);

        // ------------------------------------------------------------------
        // 1. UPPER & LOWER GRAVITATIONALLY LENSED HALO ARCHES ("Top Hat")
        // ------------------------------------------------------------------
        float dr = max(r - rShadow, 0.0);
        float topHem = smoothstep(-0.18, 0.32, unitP.y);
        float archWidth = mix(0.165, 0.255, topHem) * mix(1.0, 0.88, uSideMix);
        float poleSwell = 1.0 + 0.14 * unitP.y * unitP.y;
        float archN = dr / max(archWidth * poleSwell, 0.05);

        float archTwist = uTime * (0.48 + 0.32 / (dr + 0.20));
        vec2 aDir1 = swirlPt(unitP, -archTwist * 0.55 + dr * 9.0);
        vec2 aDir2 = swirlPt(unitP, -archTwist * 0.92 - dr * 14.5);
        float af1 = fbm4(aDir1 * (2.6 + dr * 8.5) + vec2(dr * 15.0, uTime * 0.09));
        float af2 = fbm4(aDir2 * (4.4 + dr * 13.0) - vec2(uTime * 0.14, dr * 21.0));
        float aTracks = 0.52 + 0.48 * sin(dr * 58.0 - uTime * 1.45 + af1 * 5.8);
        float aFine = 0.72 + 0.28 * sin(dr * 116.0 + uTime * 2.10 - af2 * 4.5);
        float archTex = mix(0.42, 1.32, af1 * 0.64 + af2 * 0.36) * mix(0.66, 1.24, aTracks) * aFine;

        float archInner = smoothstep(0.0, 0.016, dr);
        float archFalloff = exp(-archN * archN * 2.95) * (1.0 - smoothstep(0.75, 1.28, archN));
        float poleCurve = 0.42 + 0.58 * abs(unitP.y);
        float archDensity = archInner * archFalloff * archTex * mix(0.76, 1.24, topHem) * poleCurve;

        // Tight secondary gravitational-lensing photon halo just outside rShadow
        float qInLens = (dr - 0.024) / 0.026;
        float innerLens = exp(-qInLens * qInLens) * smoothstep(0.0, 0.008, dr) * (0.70 + 0.30 * af2);
        float totalArch = (archDensity * 1.16 + innerLens * 0.74) * dopplerArch;
        vec3 archCol = blackbody(0.32 + totalArch * 0.72 + innerLens * 0.42, dopplerT)
                     * totalArch * (1.14 + uHoverGlow * 0.30);

        // ------------------------------------------------------------------
        // 2. RAZOR-THIN BLAZING WHITE-GOLD EINSTEIN PHOTON RING (r = rShadow)
        // ------------------------------------------------------------------
        float dPh = (r - (rShadow + 0.005)) / 0.0125;
        float dPhWide = (r - (rShadow + 0.008)) / 0.044;
        float photonCore = exp(-dPh * dPh);
        float photonHalo = exp(-dPhWide * dPhWide) * 0.44;

        vec2 hotDir = swirlPt(unitP, -uTime * (0.92 + uHoverGlow * 0.35));
        float hotNoise = vnoise(hotDir * 3.4 + vec2(uTime * 0.22, -uTime * 0.16));
        float hotArc = 0.78 + 0.38 * smoothstep(0.34, 0.86, hotNoise);
        float phDoppler = mix(0.84, 1.34, dopplerT);
        float hoverRingBoost = 1.0 + uHoverGlow * 0.62;
        float photonE = (photonCore * 1.95 + photonHalo) * hotArc * phDoppler * hoverRingBoost;
        vec3 photonCol = mix(
          vec3(1.00, 0.72, 0.28),
          vec3(1.00, 0.96, 0.86),
          clamp(photonCore * 0.88 + dopplerT * 0.16, 0.0, 1.0)
        ) * photonE;

        // ------------------------------------------------------------------
        // 3. TILTED FRONT EQUATORIAL ACCRETION DISK SLICING ACROSS SHADOW
        // ------------------------------------------------------------------
        float wingScale = mix(1.0, 0.74, uSideMix);
        float diskFlat = 0.155;
        vec2 dPos = vec2(p.x / wingScale, (p.y + 0.008) / diskFlat);
        float rDisk = length(dPos);
        vec2 dUnit = dPos / max(rDisk, 1e-4);

        // Outside shadow full wings show; inside shadow ONLY front near-side (dPos.y < 0) crosses in front!
        float outsideShadow = smoothstep(rShadow - 0.018, rShadow + 0.020, r);
        float frontChord = 1.0 - smoothstep(-0.14, 0.16, dPos.y);
        float diskVis = max(outsideShadow, frontChord);

        // Differential Keplerian spiral plasma streams
        float kepAngle = uTime * 0.62 + 2.45 / (rDisk + 0.18);
        vec2 sp1 = swirlPt(dUnit, -kepAngle);
        vec2 sp2 = swirlPt(dUnit, -kepAngle * 1.46 + 1.35);
        float df1 = fbm4(sp1 * (2.3 + rDisk * 3.6) + vec2(rDisk * 9.5, 0.0));
        float df2 = fbm4(sp2 * (4.6 + rDisk * 6.2) - vec2(0.0, rDisk * 15.5));
        float spiralBand1 = 0.50 + 0.50 * sin(rDisk * 52.0 - uTime * 1.9 + df1 * 5.4);
        float spiralBand2 = 0.50 + 0.50 * sin(rDisk * 112.0 + uTime * 2.5 - df2 * 4.2);
        float diskStreams = (0.40 + 0.60 * (df1 * 0.62 + df2 * 0.38))
                          * (0.60 + 0.40 * spiralBand1)
                          * (0.78 + 0.22 * spiralBand2);

        float rInner = rShadow * 1.03;
        float diskIn = smoothstep(rInner - 0.032, rInner + 0.040, rDisk);
        float diskOutRaw = 1.0 - smoothstep(0.40, 1.08, rDisk);
        float diskOut = pow(max(diskOutRaw, 1e-4), 1.45) * smoothstep(0.0, 0.02, diskOutRaw);

        // Incandescent white-hot inner ISCO ridge
        float qIsco = (rDisk - (rInner + 0.038)) / 0.062;
        float iscoRidge = exp(-qIsco * qIsco) * diskIn * (0.68 + 0.32 * df1);

        // Soft volumetric plasma thickness around the equatorial midplane
        float qMidY = (p.y + 0.018) / (0.042 + 0.055 * smoothstep(0.28, 0.95, abs(p.x)));
        float midPlaneGlow = exp(-qMidY * qMidY) * diskIn * diskOut * (0.45 + 0.55 * df1) * 0.52;

        // Authentic Relativistic Doppler Beaming on equatorial disk
        float dDoppRaw = clamp(-p.x / max(rDisk * wingScale, 0.24), -1.0, 1.0);
        float dDoppT = smoothstep(-1.0, 1.0, dDoppRaw);
        float dBeam = mix(0.46, 1.78, dDoppT);

        float diskDensity = (diskIn * diskOut * diskStreams * 1.55 + iscoRidge * 1.05 + midPlaneGlow) * diskVis;
        float diskHeat = (0.28 + diskDensity * 0.68 + iscoRidge * 0.55) * mix(0.76, 1.24, dDoppT);
        vec3 frontDiskCol = blackbody(diskHeat, dDoppT) * diskDensity * dBeam * (1.18 + uHoverGlow * 0.34);

        // ------------------------------------------------------------------
        // 4. SILKY VOLUMETRIC OUTER CORONAL GLOW (Fades organically to 0)
        // ------------------------------------------------------------------
        float qCorona = max(r - rShadow * 0.85, 0.0) / mix(0.46, 0.34, uSideMix);
        float coronaRad = exp(-qCorona * qCorona * 2.15) * (1.0 - shadowMask * 0.92);
        vec2 cDisk = vec2(p.x / (0.86 * wingScale), p.y / 0.24);
        float coronaDisk = exp(-dot(cDisk, cDisk) * 1.45) * 0.38;
        float coronaE = (coronaRad * 0.42 + coronaDisk) * (1.0 + uHoverGlow * 0.48) * mix(0.80, 1.24, dopplerT);
        vec3 coronaCol = mix(
          vec3(0.95, 0.36, 0.06),
          vec3(1.00, 0.76, 0.38),
          clamp(coronaRad * 0.75 + dopplerT * 0.35, 0.0, 1.0)
        ) * coronaE;

        // ------------------------------------------------------------------
        // 5. FINAL COMPOSITE & TRUE EVENT-HORIZON STAR OCCLUSION
        // ------------------------------------------------------------------
        vec3 bgEmission = (archCol + coronaCol) * (1.0 - shadowMask) + photonCol;
        float diskOpaque = clamp(diskDensity * dBeam * 1.15, 0.0, 1.0);
        vec3 totalEmission = bgEmission * (1.0 - diskOpaque * 0.48) + frontDiskCol;
        totalEmission *= boundsFade;

        float emitPeak = max(totalEmission.r, max(totalEmission.g, totalEmission.b));
        float emitAlpha = clamp(1.0 - exp(-emitPeak * 1.45), 0.0, 1.0) * boundsFade;
        float rawAlpha = clamp(max(shadowMask, emitAlpha), 0.0, 1.0);
        float finalAlpha = rawAlpha * uOpacity;
        if (finalAlpha < 0.002) discard;

        vec3 outCol = totalEmission / max(rawAlpha, 0.24);
        gl_FragColor = vec4(outCol, finalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide
  });

  const bhPortalMesh = new THREE.Mesh(bhGeo, bhPortalMat);
  bhPortalMesh.renderOrder = 3;
  bhGroup.add(bhPortalMesh);
  scene.add(bhGroup);

  // ------------------------------------------------------------------------
  // 8. WORLD 4: CRATERED ASTEROID (REAL TRIPO 8K PBR GLB + SPACE SUN + ICE RIM)
  // ------------------------------------------------------------------------
  const asteroidGroup = new THREE.Group();
  const asteroidModelPivot = new THREE.Group();
  asteroidGroup.add(asteroidModelPivot);

  const astSunKey = new THREE.PointLight(0xfff4de, 21.0, 14, 1.45);
  astSunKey.position.set(3.0, 2.7, 3.0);
  asteroidGroup.add(astSunKey);

  const astIceRim = new THREE.PointLight(0x68c6ff, 12.5, 13, 1.45);
  astIceRim.position.set(-2.7, -1.3, -2.3);
  asteroidGroup.add(astIceRim);
  scene.add(asteroidGroup);

  let asteroidHalfExtent = 0.628;

  const gltfLoader = new GLTFLoader();
  function enhanceTripoPbr(model, envIntensity, normalBoost) {
    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    model.position.sub(center);

    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.renderOrder = 2;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        m.envMap = tripoEnvMap;
        m.envMapIntensity = envIntensity;
        if (m.normalScale) m.normalScale.set(normalBoost, normalBoost);
        ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((k) => {
          if (m[k]) m[k].anisotropy = maxAniso;
        });
        m.needsUpdate = true;
      }
    });

    return Math.max(size.x, size.y, size.z) * 0.5;
  }

  // Instant crisp procedural fallback asteroid rock so World 4 is NEVER invisible while GLB streams!
  const fallbackAstGeo = new THREE.IcosahedronGeometry(0.60, 2);
  const fPos = fallbackAstGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const vx = fPos.getX(i), vy = fPos.getY(i), vz = fPos.getZ(i);
    const n = 1.0 + 0.14 * Math.sin(vx * 5.2 + vy * 3.8) + 0.09 * Math.cos(vz * 6.4 - vx * 4.1);
    fPos.setXYZ(i, vx * n, vy * n * 0.88, vz * n);
  }
  fallbackAstGeo.computeVertexNormals();
  const fallbackAstMesh = new THREE.Mesh(
    fallbackAstGeo,
    new THREE.MeshStandardMaterial({
      map: texAsteroidRock,
      roughness: 0.92,
      metalness: 0.08,
      color: 0x8ea0b2
    })
  );
  fallbackAstMesh.renderOrder = 2;
  asteroidModelPivot.add(fallbackAstMesh);

  let asteroidGlbRequested = false;
  function loadAsteroidGlbIfNeeded() {
    if (asteroidGlbRequested) return;
    asteroidGlbRequested = true;
    gltfLoader.load('media/models/tripo_asteroid.glb', (gltf) => {
      const model = gltf.scene;
      const half = enhanceTripoPbr(model, 0.64, 1.28);
      if (half > 0.1) asteroidHalfExtent = half;
      asteroidModelPivot.remove(fallbackAstMesh);
      fallbackAstGeo.dispose();
      fallbackAstMesh.material.dispose();
      asteroidModelPivot.add(model);
    }, undefined, () => {
      // Keep clean procedural fallback asteroid on network error
    });
  }
  if (!isMobile) loadAsteroidGlbIfNeeded();

  // ------------------------------------------------------------------------
  // 10. BESPOKE STYLIZED CURVED 3D TYPOGRAPHY BEHIND EVERY PLANET (z = -3.65)
  //     Concave orbital-arc geometry + 2400x640 high-res custom artwork per
  //     world + Gravitationally Lensed chromatic shader for Black Hole!
  // ------------------------------------------------------------------------
  function createCurvedTypoGeometry(width = 13.8, height = 3.68, segX = 72, segY = 16) {
    const geo = new THREE.PlaneGeometry(width, height, segX, segY);
    const pos = geo.attributes.position;
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const maxAngle = 0.28; // Graceful 32 deg panoramic concave orbital wrap
    const arcR = halfW / maxAngle;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x / halfW;
      const ny = y / halfH;
      const angle = nx * maxAngle;
      const curvedX = Math.sin(angle) * arcR;
      const curvedZ = (1.0 - Math.cos(angle)) * arcR - 0.10 * ny * ny;
      const curvedY = y - 0.08 * nx * nx;
      pos.setXYZ(i, curvedX, curvedY, curvedZ);
    }
    geo.computeVertexNormals();
    return geo;
  }

  const typoGeo = createCurvedTypoGeometry(13.8, 3.68, 72, 16);

  const TYPO_W = 2400;
  const TYPO_H = 640;
  const TYPO_SCALE = isMobile ? 0.42 : 0.66;
  const PHYS_W = Math.round(TYPO_W * TYPO_SCALE);
  const PHYS_H = Math.round(TYPO_H * TYPO_SCALE);

  const scratchCvs = document.createElement('canvas');
  scratchCvs.width = PHYS_W;
  scratchCvs.height = PHYS_H;
  const scratchCtx = scratchCvs.getContext('2d');

  const scratchCvsB = document.createElement('canvas');
  scratchCvsB.width = PHYS_W;
  scratchCvsB.height = PHYS_H;
  const scratchCtxB = scratchCvsB.getContext('2d');

  const FONT_DISPLAY = '"Days One", "Tektur", sans-serif';
  const FONT_MONO = '"JetBrains Mono", ui-monospace, monospace';
  const UNIFIED_ARC_R = 4500;
  const UNIFIED_TELEM_R = 5400;
  const MAX_TITLE_W = TYPO_W - 680;

  // Extra offscreen buffers for true smooth 3D rounded bevel heightfield (G) & 3D extrusion wall (B)
  const heightCvs = document.createElement('canvas');
  heightCvs.width = PHYS_W;
  heightCvs.height = PHYS_H;
  const heightCtx = heightCvs.getContext('2d');

  const extrudeCvs = document.createElement('canvas');
  extrudeCvs.width = PHYS_W;
  extrudeCvs.height = PHYS_H;
  const extrudeCtx = extrudeCvs.getContext('2d');

  function resetScaledCtx(c) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, PHYS_W, PHYS_H);
    c.setTransform(TYPO_SCALE, 0, 0, TYPO_SCALE, 0, 0);
  }

  function measureTrackedWidth(ctx, text, trackingPx) {
    if (!text.length) return 0;
    let total = 0;
    for (let i = 0; i < text.length; i++) {
      total += ctx.measureText(text[i]).width;
      if (i < text.length - 1) total += trackingPx;
    }
    return total;
  }

  function fitFontSize(ctx, text, weight, family, startSize, minSize, maxWidth, trackingRatio = 0.045) {
    let size = startSize;
    while (size > minSize) {
      ctx.font = `${weight} ${size}px ${family}`;
      const w = measureTrackedWidth(ctx, text, size * trackingRatio);
      if (w <= maxWidth) break;
      size -= 4;
    }
    return size;
  }

  function drawTrackedText(ctx, text, cx, cy, trackingPx, mode = 'fill') {
    const totalW = measureTrackedWidth(ctx, text, trackingPx);
    let cursorX = cx - totalW * 0.5;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (mode === 'stroke') ctx.strokeText(ch, cursorX, cy);
      else ctx.fillText(ch, cursorX, cy);
      cursorX += ctx.measureText(ch).width + trackingPx;
    }
  }

  function drawArchedText(ctx, text, cx, cy, arcRadius, trackingPx, mode = 'fill') {
    const widths = [];
    let totalW = 0;
    for (let i = 0; i < text.length; i++) {
      const w = ctx.measureText(text[i]).width;
      widths.push(w);
      totalW += w + (i < text.length - 1 ? trackingPx : 0);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let cursor = -totalW * 0.5;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const w = widths[i];
      const midS = cursor + w * 0.5;
      const theta = midS / arcRadius;
      ctx.save();
      ctx.translate(cx, cy + arcRadius);
      ctx.rotate(theta);
      ctx.translate(0, -arcRadius);
      if (mode === 'stroke') ctx.strokeText(ch, 0, 0);
      else ctx.fillText(ch, 0, 0);
      ctx.restore();
      cursor += w + trackingPx;
    }
  }

  function drawMicroTelemetry(ctx, text, cx, y, color, lineColor, arcRadius = UNIFIED_TELEM_R) {
    ctx.save();
    ctx.font = `600 22px ${FONT_MONO}`;
    const tracking = 7.5;
    const textW = measureTrackedWidth(ctx, text, tracking);
    const halfSpan = Math.min(960, textW * 0.5 + 300);
    const innerGap = textW * 0.5 + 36;
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.6;

    const drawArcSegment = (s0, s1) => {
      ctx.beginPath();
      ctx.arc(cx, y + arcRadius, arcRadius, -Math.PI * 0.5 + s0 / arcRadius, -Math.PI * 0.5 + s1 / arcRadius);
      ctx.stroke();
    };
    drawArcSegment(-halfSpan, -innerGap);
    drawArcSegment(innerGap, halfSpan);

    for (let s = -halfSpan; s <= halfSpan; s += 56) {
      if (Math.abs(s) < innerGap + 14) continue;
      const th = s / arcRadius;
      const isMajor = Math.abs(Math.round(s / 56)) % 3 === 0;
      const len = isMajor ? 14 : 7;
      ctx.save();
      ctx.translate(cx, y + arcRadius);
      ctx.rotate(th);
      ctx.beginPath();
      ctx.moveTo(0, -arcRadius - len * 0.5);
      ctx.lineTo(0, -arcRadius + len * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = color;
    drawArchedText(ctx, text, cx, y, arcRadius, tracking, 'fill');
    ctx.restore();
  }

  // Extra offscreen buffer used to cleanly apply Mars concentric split & Asteroid seismic fracture to packed RGB mask
  const packCvs = document.createElement('canvas');
  packCvs.width = PHYS_W;
  packCvs.height = PHYS_H;
  const packCtx = packCvs.getContext('2d');

  function getAsteroidFracPts(W, cx, cy, arcR) {
    const fracOffsets = [0, 6, -10, 8, -12, 9, -8, 7, -5, 0];
    const pts = [];
    for (let i = 0; i < fracOffsets.length; i++) {
      const t = i / (fracOffsets.length - 1);
      const x = t * W;
      const dx = x - cx;
      const arcY = cy + arcR - Math.sqrt(Math.max(1, arcR * arcR - dx * dx));
      pts.push([x, arcY + fracOffsets[i]]);
    }
    return pts;
  }

  // Map curved-arc local coordinates (u = horizontal arc offset, v = perpendicular +down/-up from midline)
  function arcLocalPt(cx, cy, arcR, u, v) {
    const th = u / arcR;
    const r = arcR - v;
    return [cx + Math.sin(th) * r, cy + arcR - Math.cos(th) * r];
  }

  // Evaluate cubic Bezier point & tangent in curved-arc local space -> screen space
  function sampleArcBezier(cx, cy, arcR, p0, p1, p2, p3, steps, tStart = 0, tEnd = 1) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = tStart + (tEnd - tStart) * (i / steps);
      const mt = 1 - t;
      const u = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
      const v = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
      const [x, y] = arcLocalPt(cx, cy, arcR, u, v);
      pts.push({ x, y, u, v, t });
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      pts[i].tx = dx / len;
      pts[i].ty = dy / len;
      pts[i].nx = -dy / len;
      pts[i].ny = dx / len;
    }
    return pts;
  }

  // Build closed tapered ribbon polygon path around sampled spine points using custom half-width profile fn(t)
  function traceTaperedRibbon(ctx, pts, halfWidthFn) {
    if (pts.length < 2) return;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const hw = halfWidthFn(p.t);
      const px = p.x + p.nx * hw;
      const py = p.y + p.ny * hw;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      const hw = halfWidthFn(p.t);
      ctx.lineTo(p.x - p.nx * hw, p.y - p.ny * hw);
    }
    ctx.closePath();
  }

  // Compute exact shared Bezier geometry + pierce/flare UV anchors for Worlds 0, 2, 3
  // Guarantees 0.0px sub-pixel alignment between 2D swoosh/brush, 3D melted mask drips, and GLSL pierce VFX & optical flares!
  function getWorldSwashAnchors(wIdx, cx, cy, arcR, halfW) {
    const toUv = (pt) => new THREE.Vector2(pt.x / TYPO_W, 1.0 - pt.y / TYPO_H);
    const ptAt = (p0, p1, p2, p3, t) => sampleArcBezier(cx, cy, arcR, p0, p1, p2, p3, 2, t, t)[0];

    if (wIdx === 0) {
      // Raised cleanly onto solid letter bodies (Н stem & Я center) — NEVER grazing empty space below letters!
      const p0 = [-halfW - 125, 62];
      const p1 = [-halfW * 0.32, 86];
      const p2 = [halfW * 0.42, 34];
      const p3 = [halfW + 168, -54];
      const a = ptAt(p0, p1, p2, p3, 0.565); // Solidly centered on Н's vertical stem
      const b = ptAt(p0, p1, p2, p3, 0.842); // Solidly centered on Я's solid body
      const tip = ptAt(p0, p1, p2, p3, 0.99);
      return {
        pierceA: toUv(a), pierceB: toUv(b), flarePos: toUv(tip),
        pierceACanvas: a, pierceBCanvas: b, flareCanvas: tip
      };
    }
    if (wIdx === 2) {
      const p0 = [-halfW - 148, 92];
      const p1 = [-halfW * 0.42, 118];
      const p2 = [halfW * 0.24, -46];
      const p3 = [halfW + 178, -94];
      const off = new THREE.Vector2(-10, -10);
      const b = ptAt(p0, p1, p2, p3, 0.635); // Single hero molten plunge crater right inside Е!
      const tip = ptAt(p0, p1, p2, p3, 0.985);
      return {
        pierceA: off, pierceB: toUv(b), flarePos: toUv(tip),
        pierceACanvas: null, pierceBCanvas: b, flareCanvas: tip
      };
    }
    if (wIdx === 3) {
      const p0 = [-halfW - 96, -14];
      const p1 = [-halfW * 0.92, 164];
      const p2 = [-halfW * 0.04, 108];
      const p3 = [halfW + 198, -104];
      const off = new THREE.Vector2(-10, -10);
      const b = ptAt(p0, p1, p2, p3, 0.725); // Single crisp mini Black Hole Event-Horizon Portal inside Й!
      const tip = ptAt(p0, p1, p2, p3, 0.96);
      return {
        pierceA: off, pierceB: toUv(b), flarePos: toUv(tip),
        pierceACanvas: null, pierceBCanvas: b, flareCanvas: tip
      };
    }
    const off = new THREE.Vector2(-10, -10);
    return { pierceA: off, pierceB: off, flarePos: off, pierceACanvas: null, pierceBCanvas: null, flareCanvas: null };
  }

  // Draw compact, sharp atmospheric Mach-cone breach ring firmly inside the solid letter body (Earth · ГЛАВНАЯ)
  function drawEarthPierceRing(ctx, pt, angleRad, scale = 1.0) {
    if (!pt) return;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(angleRad);

    // Compact glowing plasma-frost aperture (tucks cleanly around the pierced beam end with ZERO vertical cut!)
    ctx.save();
    ctx.scale(0.42, 1.0);
    const core = ctx.createRadialGradient(0, 0, 2 * scale, 0, 0, 24 * scale);
    core.addColorStop(0.0, 'rgba(240, 253, 255, 0.95)');
    core.addColorStop(0.42, 'rgba(130, 224, 255, 0.62)');
    core.addColorStop(0.76, 'rgba(72, 186, 255, 0.18)');
    core.addColorStop(1.0, 'rgba(72, 186, 255, 0.0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 24 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Crisp double atmospheric shockwave rings centered tightly on the letter body
    ctx.strokeStyle = 'rgba(232, 252, 255, 0.92)';
    ctx.lineWidth = 2.0 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(132, 222, 255, 0.48)';
    ctx.lineWidth = 1.3 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 27 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Fine frost/water spray streaks radiating gently backward along the beam
    const shards = [
      [-18, -12, 3.0], [-28, -6, 2.1], [-14, 14, 2.5], [-26, 10, 1.8],
      [-10, -18, 1.9], [10, -10, 1.8], [12, 9, 1.6]
    ];
    for (const [sx, sy, sr] of shards) {
      const g = ctx.createRadialGradient(sx * scale, sy * scale, 0, sx * scale, sy * scale, sr * 1.6 * scale);
      g.addColorStop(0.0, 'rgba(232, 252, 255, 0.92)');
      g.addColorStop(0.55, 'rgba(128, 220, 255, 0.45)');
      g.addColorStop(1.0, 'rgba(128, 220, 255, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx * scale, sy * scale, sr * 1.6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw glowing molten plunge crater lip over the brush plunge point inside Sun's Е (eliminates straight cut line!)
  function drawSunMeltPlungeCrater(ctx, pt, angleRad, scale = 1.0) {
    if (!pt) return;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(angleRad);
    ctx.scale(0.58, 1.0);

    // Outer charred-crimson molten burn lip
    const rim = ctx.createRadialGradient(0, 0, 4 * scale, 0, 0, 34 * scale);
    rim.addColorStop(0.0, 'rgba(255, 252, 232, 0.98)');
    rim.addColorStop(0.32, 'rgba(255, 222, 118, 0.92)');
    rim.addColorStop(0.58, 'rgba(255, 118, 22, 0.68)');
    rim.addColorStop(0.80, 'rgba(128, 22, 4, 0.34)');
    rim.addColorStop(1.0, 'rgba(64, 8, 0, 0.0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, 34 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Inner incandescent white-hot molten weld ring hugging the plunging brush stroke
    ctx.strokeStyle = 'rgba(255, 248, 212, 0.92)';
    ctx.lineWidth = 2.8 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 15 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // World 2 (SUN · ПРИМЕРЫ): Expressive Calligraphic Dry-Brush Swash weaving 3D Behind -> In-Front -> Behind!
  // Note: Optical star flare is now computed physically in real-time GLSL (ZERO pasted 2D polygon stars!).
  function drawSunBrushSwashSegment(ctx, cx, cy, arcR, halfW, tStart, tEnd, isFront) {
    const p0 = [-halfW - 148, 92];
    const p1 = [-halfW * 0.42, 118];
    const p2 = [halfW * 0.24, -46];
    const p3 = [halfW + 178, -94];

    const pts = sampleArcBezier(cx, cy, arcR, p0, p1, p2, p3, 84, tStart, tEnd);
    const [fullX0, fullY0] = arcLocalPt(cx, cy, arcR, p0[0], p0[1]);
    const [fullX1, fullY1] = arcLocalPt(cx, cy, arcR, p3[0], p3[1]);
    const widthProfile = (t) => {
      const env = Math.sin(Math.pow(Math.max(0, Math.min(1, t)), 0.72) * Math.PI);
      const taper = Math.pow(env, 0.78);
      const organic = 1.0 + 0.14 * Math.sin(t * 21.0 + 0.6) + 0.08 * Math.cos(t * 37.0);
      let w = Math.max(1.1, 18.5 * taper * organic);
      // Taper front brush tip ONLY inside the molten plunge crater at tEnd (strictly shorter than crater radius -> ZERO exposed V-pinch!)
      if (isFront && tEnd < 0.95) {
        const endTaper = Math.min(1, Math.max(0.28, (tEnd - t) / 0.011));
        w *= endTaper;
      }
      return w;
    };

    ctx.save();
    // 1. Cast 3D contact shadow onto the bright solar letters ONLY when crossing in front!
    if (isFront) {
      ctx.save();
      ctx.translate(4, 11);
      ctx.filter = `blur(${(8 * TYPO_SCALE).toFixed(1)}px)`;
      traceTaperedRibbon(ctx, pts, (t) => {
        const edgeFade = Math.min(1, (t - tStart) / 0.04, (tEnd - t) / 0.04);
        return widthProfile(t) * 1.15 * Math.max(0, edgeFade);
      });
      ctx.fillStyle = 'rgba(22, 4, 0, 0.74)';
      ctx.fill();
      ctx.restore();
    }

    // 2. Molten fiery outer aura hugging the ink brush stroke (full-curve gradient = ZERO seam!)
    traceTaperedRibbon(ctx, pts, (t) => widthProfile(t) * 1.24);
    const rimGrad = ctx.createLinearGradient(fullX0, fullY0, fullX1, fullY1);
    rimGrad.addColorStop(0.0, 'rgba(255, 126, 24, 0.0)');
    rimGrad.addColorStop(0.14, 'rgba(255, 162, 44, 0.88)');
    rimGrad.addColorStop(0.52, 'rgba(255, 236, 152, 0.96)');
    rimGrad.addColorStop(0.86, 'rgba(255, 142, 32, 0.88)');
    rimGrad.addColorStop(1.0, 'rgba(255, 92, 16, 0.0)');
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // 3. Rich dark sumi-e volcanic eclipse ink core (full-curve gradient = ZERO seam!)
    traceTaperedRibbon(ctx, pts, (t) => widthProfile(t) * 0.92);
    const inkGrad = ctx.createLinearGradient(fullX0, fullY0, fullX1, fullY1);
    inkGrad.addColorStop(0.0, 'rgba(42, 11, 4, 0.72)');
    inkGrad.addColorStop(0.28, 'rgba(26, 7, 3, 0.96)');
    inkGrad.addColorStop(0.66, 'rgba(54, 16, 6, 0.95)');
    inkGrad.addColorStop(1.0, 'rgba(32, 9, 3, 0.65)');
    ctx.fillStyle = inkGrad;
    ctx.fill();

    // 4. Multi-bristle calligraphic dry-brush hair texture along the flow!
    const bristleOffsets = [-0.72, -0.46, -0.22, 0.04, 0.28, 0.54, 0.76];
    for (let b = 0; b < bristleOffsets.length; b++) {
      const bo = bristleOffsets[b];
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const hw = widthProfile(p.t);
        const jitter = Math.sin(p.t * 42.0 + b * 2.1) * 1.15;
        const bx = p.x + p.nx * (hw * bo + jitter);
        const by = p.y + p.ny * (hw * bo + jitter);
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      const isHotEdge = b === 0 || b === 6;
      ctx.strokeStyle = isHotEdge
        ? 'rgba(255, 244, 192, 0.88)'
        : b % 2 === 0
          ? 'rgba(255, 174, 58, 0.62)'
          : 'rgba(18, 4, 2, 0.75)';
      ctx.lineWidth = isHotEdge ? 2.1 : 1.35;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // 5. Expressive split dry-brush whip hairs + flicked golden solar paint droplets at the exit tail!
    if (!isFront && tEnd >= 0.95) {
      const tailSeeds = [
        { du: 44, dv: -22, w: 3.1, col: 'rgba(255, 212, 92, 0.86)' },
        { du: 72, dv: -6,  w: 2.2, col: 'rgba(38, 10, 4, 0.88)' },
        { du: 60, dv: 18,  w: 2.5, col: 'rgba(255, 152, 38, 0.78)' },
        { du: 96, dv: -30, w: 1.6, col: 'rgba(255, 244, 198, 0.90)' },
        { du: 34, dv: 30,  w: 1.8, col: 'rgba(255, 186, 68, 0.72)' }
      ];
      const tip = pts[pts.length - 1];
      const base = pts[Math.max(0, pts.length - 16)];
      for (const s of tailSeeds) {
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.quadraticCurveTo(tip.x + s.du * 0.45, tip.y + s.dv * 0.35, tip.x + s.du, tip.y + s.dv);
        ctx.strokeStyle = s.col;
        ctx.lineWidth = s.w;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Scattered soft glowing molten solar embers flicked off the calligraphic brush (organic soft radial glow, zero sharp ovals)
      const droplets = [
        [24, -42, 6.4], [58, -56, 4.4], [86, -24, 5.2], [112, -46, 3.4],
        [46, 24, 4.6], [78, 12, 3.5], [126, -18, 2.8], [-16, -52, 3.8],
        [98, -66, 3.0], [140, -34, 2.4]
      ];
      for (const [dx, dy, rad] of droplets) {
        const gx = tip.x + dx;
        const gy = tip.y + dy;
        const eg = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad * 1.9);
        eg.addColorStop(0.0, 'rgba(255, 250, 224, 0.96)');
        eg.addColorStop(0.35, 'rgba(255, 188, 64, 0.78)');
        eg.addColorStop(0.75, 'rgba(255, 96, 18, 0.24)');
        eg.addColorStop(1.0, 'rgba(255, 64, 0, 0.0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(gx, gy, rad * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // World 3 (BLACK HOLE · ПРАЙС): Sculpted Nike-Inspired Relativistic Kinetic Chrome-Gold Swoosh Ribbon!
  function drawBlackHoleSwooshSegment(ctx, cx, cy, arcR, halfW, tStart, tEnd, isFront) {
    // Classic high-tension Nike-style asymmetric swoosh curve hugging ПРАЙС:
    // Poised upper-left hook -> swift low-slung taut belly beneath П-Р -> explosive parabolic whip across А-Й -> needle tip past С!
    const p0 = [-halfW - 96, -14];
    const p1 = [-halfW * 0.92, 164];
    const p2 = [-halfW * 0.04, 108];
    const p3 = [halfW + 198, -104];

    const pts = sampleArcBezier(cx, cy, arcR, p0, p1, p2, p3, 96, tStart, tEnd);
    const [fullX0, fullY0] = arcLocalPt(cx, cy, arcR, p0[0], p0[1]);
    const [fullX1, fullY1] = arcLocalPt(cx, cy, arcR, p3[0], p3[1]);
    // Razor-sleek aerodynamic Nike-style width profile: sharp hook tip -> muscular taut belly at t~0.28 -> needle-sharp long whip!
    const widthProfile = (t) => {
      const tc = Math.max(0, Math.min(1, t));
      const rise = Math.pow(Math.min(1, tc / 0.26), 0.72);
      const tail = Math.pow(Math.max(0, 1 - Math.max(0, tc - 0.22) / 0.78), 1.55);
      let w = Math.max(1.0, 21.5 * rise * tail);
      // Taper cleanly into the Black Hole singularity throat at tEnd (ZERO flat cut!)
      if (isFront && tEnd < 0.95) {
        const plunge = Math.min(1, Math.max(0.14, (tEnd - t) / 0.032));
        w *= plunge;
      }
      return w;
    };

    ctx.save();
    // 1. Cast crisp dark contact shadow onto obsidian ПРАЙС letters ONLY where the swoosh sweeps in front!
    if (isFront) {
      ctx.save();
      ctx.translate(3, 12);
      ctx.filter = `blur(${(9 * TYPO_SCALE).toFixed(1)}px)`;
      traceTaperedRibbon(ctx, pts, (t) => {
        const edgeFade = Math.min(1, (t - tStart) / 0.04, (tEnd - t) / 0.04);
        return widthProfile(t) * 1.18 * Math.max(0, edgeFade);
      });
      ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
      ctx.fill();
      ctx.restore();
    }

    // 2. Crisp ice-cyan Doppler rim WITHOUT large shadowBlur capsule halo!
    ctx.save();
    ctx.translate(0, 2.4);
    traceTaperedRibbon(ctx, pts, (t) => widthProfile(t) * 1.04);
    ctx.fillStyle = 'rgba(130, 218, 255, 0.36)';
    ctx.fill();
    ctx.restore();

    // 3. Main sculpted liquid-platinum & Gargantua champagne-gold swoosh body (clean sharp blade — ZERO shadowBlur capsule!)
    traceTaperedRibbon(ctx, pts, widthProfile);
    const metalGrad = ctx.createLinearGradient(fullX0, fullY0, fullX1, fullY1);
    metalGrad.addColorStop(0.00, '#c89b5a');
    metalGrad.addColorStop(0.24, '#fff2d2');
    metalGrad.addColorStop(0.48, '#ffffff');
    metalGrad.addColorStop(0.72, '#ffd88a');
    metalGrad.addColorStop(0.92, '#fff7e6');
    metalGrad.addColorStop(1.00, 'rgba(255, 245, 224, 0.92)');
    ctx.fillStyle = metalGrad;
    ctx.fill();

    // 4. Sculpted inner aerospace metallic chamfer bevel (dark obsidian-bronze underside crease for 3D chrome volume!)
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const hw = widthProfile(p.t);
      const px = p.x - p.nx * (hw * 0.28);
      const py = p.y - p.ny * (hw * 0.28);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(48, 30, 14, 0.42)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 5. Razor white-hot specular highlight crest along top bevel of the swoosh
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const hw = widthProfile(p.t);
      const px = p.x + p.nx * (hw * 0.44);
      const py = p.y + p.ny * (hw * 0.44);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 6. Twin secondary Doppler speed-blade at the upper-right whip exit (optical flare rendered in GLSL!)
    if (!isFront && tEnd >= 0.95) {
      const echoPts = sampleArcBezier(
        cx, cy, arcR,
        [halfW * 0.16, 46],
        [halfW * 0.56, 8],
        [halfW * 0.92, -32],
        [halfW + 162, -62],
        42, 0, 1
      );
      traceTaperedRibbon(ctx, echoPts, (t) => Math.max(0.8, 5.2 * Math.sin(t * Math.PI) * (1 - t * 0.55)));
      const echoG = ctx.createLinearGradient(echoPts[0].x, echoPts[0].y, echoPts[echoPts.length - 1].x, echoPts[echoPts.length - 1].y);
      echoG.addColorStop(0.0, 'rgba(136, 218, 255, 0.0)');
      echoG.addColorStop(0.35, 'rgba(182, 234, 255, 0.85)');
      echoG.addColorStop(0.75, 'rgba(255, 232, 184, 0.92)');
      echoG.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = echoG;
      ctx.fill();
    }
    ctx.restore();
  }

  // World 0 (EARTH · ГЛАВНАЯ): Sleek Atmospheric Orbital Comet-Tail Swoosh (raised cleanly onto solid letter bodies!)
  function drawEarthCometSwashSegment(ctx, cx, cy, arcR, halfW, tStart, tEnd, isFront) {
    const p0 = [-halfW - 125, 62];
    const p1 = [-halfW * 0.32, 86];
    const p2 = [halfW * 0.42, 34];
    const p3 = [halfW + 168, -54];

    const pts = sampleArcBezier(cx, cy, arcR, p0, p1, p2, p3, 72, tStart, tEnd);
    const [fullX0, fullY0] = arcLocalPt(cx, cy, arcR, p0[0], p0[1]);
    const [fullX1, fullY1] = arcLocalPt(cx, cy, arcR, p3[0], p3[1]);
    const widthProfile = (t) => Math.max(0.9, 8.8 * Math.pow(Math.sin(t * Math.PI), 0.78) * (0.45 + 0.55 * t));

    ctx.save();
    if (isFront) {
      ctx.save();
      ctx.translate(2, 6);
      ctx.filter = `blur(${(5 * TYPO_SCALE).toFixed(1)}px)`;
      traceTaperedRibbon(ctx, pts, (t) => {
        const edgeFade = Math.min(1, (t - tStart) / 0.04, (tEnd - t) / 0.04);
        return widthProfile(t) * 1.15 * Math.max(0, edgeFade);
      });
      ctx.fillStyle = 'rgba(2, 14, 30, 0.55)';
      ctx.fill();
      ctx.restore();
    }

    traceTaperedRibbon(ctx, pts, widthProfile);
    const g = ctx.createLinearGradient(fullX0, fullY0, fullX1, fullY1);
    g.addColorStop(0.0, 'rgba(64, 178, 255, 0.0)');
    g.addColorStop(0.24, 'rgba(98, 212, 255, 0.86)');
    g.addColorStop(0.70, 'rgba(232, 250, 255, 0.98)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.94)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  // Paint FOREGROUND 3D-weaving swoosh/brush crossings + physical pierce rings/craters right over tapered handoffs!
  function paintTypoFrontDecorCanvas(cvs, spec, text) {
    const ctx = cvs.getContext('2d');
    const W = TYPO_W;
    const H = TYPO_H;
    const cx = W * 0.5;
    const cy = H * 0.51;
    const arcR = UNIFIED_ARC_R;
    resetScaledCtx(ctx);

    const wIdx = WORLD_ID_TO_INDEX[spec.id] || 0;
    const trackingRatio = text.length > 8 ? 0.044 : 0.062;
    const fontSize = fitFontSize(ctx, text, 400, FONT_DISPLAY, 224, 84, MAX_TITLE_W, trackingRatio);
    const tracking = fontSize * trackingRatio;
    ctx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    const halfW = measureTrackedWidth(ctx, text, tracking) * 0.5;
    const anchors = getWorldSwashAnchors(wIdx, cx, cy, arcR, halfW);

    if (wIdx === 0) {
      // Earth: comet emerges from Н stem through Mach-cone ring -> sweeps cleanly in front -> pierces Я through second Mach-cone ring!
      drawEarthCometSwashSegment(ctx, cx, cy, arcR, halfW, 0.565, 0.842, true);
      drawEarthPierceRing(ctx, anchors.pierceACanvas, -0.15, 0.92);
      drawEarthPierceRing(ctx, anchors.pierceBCanvas, -0.22, 1.06);
    } else if (wIdx === 2) {
      // Sun (ПРИМЕРЫ): ONE unbroken continuous calligraphic brush sweeping across П-Р-И-М straight INTO molten Е (ZERO mid-gap seam!)
      drawSunBrushSwashSegment(ctx, cx, cy, arcR, halfW, 0.0, 0.635, true);
      drawSunMeltPlungeCrater(ctx, anchors.pierceBCanvas, -0.12, 1.08);
    } else if (wIdx === 3) {
      // Black Hole (ПРАЙС): ONE unbroken continuous front Nike-swoosh from left hook straight INTO the mini Black Hole throat inside Й (ZERO cut seam under П/Р!)
      drawBlackHoleSwooshSegment(ctx, cx, cy, arcR, halfW, 0.0, 0.725, true);
    }
  }

  // Paint bespoke per-world stylized HUD arcs, solar brush swash (back), Doppler swoosh (back), Mars split laser & Asteroid seismic vein!
  function paintTypoDecorCanvas(cvs, spec, text) {
    const ctx = cvs.getContext('2d');
    const W = TYPO_W;
    const H = TYPO_H;
    const cx = W * 0.5;
    const cy = H * 0.51;
    const arcR = UNIFIED_ARC_R;
    resetScaledCtx(ctx);

    const wIdx = WORLD_ID_TO_INDEX[spec.id] || 0;
    const trackingRatio = text.length > 8 ? 0.044 : 0.062;
    const fontSize = fitFontSize(ctx, text, 400, FONT_DISPLAY, 224, 84, MAX_TITLE_W, trackingRatio);
    const tracking = fontSize * trackingRatio;
    ctx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    const totalW = measureTrackedWidth(ctx, text, tracking);

    if (wIdx === 0) {
      // WORLD 0: EARTH - Concentric orbital latitude arcs, horizon degree ticks & glowing tip nodes
      ctx.save();
      ctx.strokeStyle = 'rgba(116, 208, 255, 0.24)';
      ctx.lineWidth = 1.4;
      for (const rOff of [-152, 158]) {
        ctx.beginPath();
        ctx.arc(cx, cy + arcR, arcR + rOff, -Math.PI * 0.5 - 0.215, -Math.PI * 0.5 + 0.215);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(144, 222, 255, 0.38)';
      ctx.lineWidth = 1.5;
      for (let deg = -12; deg <= 12; deg += 2) {
        if (Math.abs(deg) < 8) continue;
        const th = (deg * Math.PI) / 180;
        const isMajor = Math.abs(deg) % 4 === 0;
        const tickLen = isMajor ? 16 : 8;
        ctx.save();
        ctx.translate(cx, cy + arcR);
        ctx.rotate(th);
        ctx.beginPath();
        ctx.moveTo(0, -(arcR + 158) - tickLen * 0.5);
        ctx.lineTo(0, -(arcR + 158) + tickLen * 0.5);
        ctx.stroke();
        ctx.restore();
      }
      for (const sign of [-1, 1]) {
        const th = sign * 0.215;
        const nx = cx + Math.sin(th) * (arcR + 158);
        const ny = cy + arcR - Math.cos(th) * (arcR + 158);
        ctx.fillStyle = 'rgba(176, 236, 255, 0.88)';
        ctx.beginPath();
        ctx.arc(nx, ny, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // Back segments of Earth's sleek orbital comet swoosh (entry left behind -> exits right behind Я into optical flare!)
      drawEarthCometSwashSegment(ctx, cx, cy, arcR, totalW * 0.5, 0.0, 0.57, false);
      drawEarthCometSwashSegment(ctx, cx, cy, arcR, totalW * 0.5, 0.84, 1.0, false);
      drawMicroTelemetry(ctx, spec.telemetry, cx, H * 0.125, 'rgba(182, 234, 255, 0.88)', 'rgba(116, 206, 255, 0.36)', UNIFIED_TELEM_R);
    } else if (wIdx === 1) {
      // WORLD 1: MARS - Concentric orbital reference arc + glowing molten-copper stencil-split beam + tactical crosshairs!
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 134, 74, 0.20)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy + arcR, arcR + 154, -Math.PI * 0.5 - 0.205, -Math.PI * 0.5 + 0.205);
      ctx.stroke();

      const splitR = arcR - 2;
      const spanAngle = Math.min(0.225, (totalW * 0.5 + 54) / splitR);
      const lx0 = cx - Math.sin(spanAngle) * splitR;
      const lx1 = cx + Math.sin(spanAngle) * splitR;
      const filGrad = ctx.createLinearGradient(lx0, 0, lx1, 0);
      filGrad.addColorStop(0.00, 'rgba(255, 132, 64, 0.0)');
      filGrad.addColorStop(0.14, 'rgba(255, 174, 108, 0.78)');
      filGrad.addColorStop(0.50, 'rgba(255, 238, 202, 0.98)');
      filGrad.addColorStop(0.86, 'rgba(255, 174, 108, 0.78)');
      filGrad.addColorStop(1.00, 'rgba(255, 132, 64, 0.0)');
      ctx.strokeStyle = filGrad;
      ctx.lineWidth = 2.8;
      ctx.shadowColor = 'rgba(255, 132, 54, 0.85)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(cx, cy + arcR, splitR, -Math.PI * 0.5 - spanAngle, -Math.PI * 0.5 + spanAngle);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 176, 118, 0.62)';
      ctx.lineWidth = 1.8;
      for (const sign of [-1, 1]) {
        const th = sign * (spanAngle - 0.004);
        const px = cx + Math.sin(th) * splitR;
        const py = cy + arcR - Math.cos(th) * splitR;
        ctx.beginPath();
        ctx.moveTo(px - 9, py); ctx.lineTo(px + 9, py);
        ctx.moveTo(px, py - 9); ctx.lineTo(px, py + 9);
        ctx.stroke();
      }
      ctx.restore();
      drawMicroTelemetry(ctx, spec.telemetry, cx, H * 0.125, 'rgba(255, 206, 172, 0.88)', 'rgba(255, 134, 76, 0.38)', UNIFIED_TELEM_R);
    } else if (wIdx === 2) {
      // WORLD 2: SUN - Warm elliptical solar coronal bloom + concentric arcs + radial solar flare rays!
      ctx.save();
      ctx.translate(cx, cy + 8);
      ctx.scale(2.55, 0.56);
      const flare = ctx.createRadialGradient(0, 0, 20, 0, 0, 340);
      flare.addColorStop(0.00, 'rgba(255, 198, 72, 0.30)');
      flare.addColorStop(0.45, 'rgba(255, 132, 28, 0.12)');
      flare.addColorStop(0.82, 'rgba(255, 96, 12, 0.015)');
      flare.addColorStop(1.00, 'rgba(255, 96, 12, 0.0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(0, 0, 340, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 198, 86, 0.24)';
      ctx.lineWidth = 1.4;
      for (const rOff of [-152, 158]) {
        ctx.beginPath();
        ctx.arc(cx, cy + arcR, arcR + rOff, -Math.PI * 0.5 - 0.21, -Math.PI * 0.5 + 0.21);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 214, 114, 0.48)';
      ctx.lineWidth = 1.6;
      for (let deg = -12; deg <= 12; deg += 1.5) {
        if (Math.abs(deg) < 7.2) continue;
        const th = (deg * Math.PI) / 180;
        const isMajor = Math.abs(Math.round(deg * 2)) % 6 === 0;
        const tickLen = isMajor ? 22 : 10;
        ctx.save();
        ctx.translate(cx, cy + arcR);
        ctx.rotate(th);
        ctx.beginPath();
        ctx.moveTo(0, -(arcR + 158));
        ctx.lineTo(0, -(arcR + 158) - tickLen);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      // Back exit whip of Sun's calligraphic brushstroke shooting out BEHIND Е, Р, Ы with dry-brush hairs & glowing embers!
      // (Entry & front sweep 0.0..0.635 is one unbroken front ribbon plunging straight into molten Е -> ZERO seam between Р & И!)
      drawSunBrushSwashSegment(ctx, cx, cy, arcR, totalW * 0.5, 0.63, 1.0, false);
      drawMicroTelemetry(ctx, spec.telemetry, cx, H * 0.125, 'rgba(255, 238, 186, 0.90)', 'rgba(255, 192, 72, 0.42)', UNIFIED_TELEM_R);
    } else if (wIdx === 3) {
      // WORLD 3: BLACK HOLE - 5 curved concentric relativistic Doppler accretion filaments + Nike-inspired kinetic swoosh (back segments)!
      ctx.save();
      for (let i = -2; i <= 2; i++) {
        const rFil = arcR + i * 40;
        const lg = ctx.createLinearGradient(cx - 940, cy, cx + 940, cy);
        lg.addColorStop(0.00, 'rgba(255, 212, 144, 0.0)');
        lg.addColorStop(0.24, 'rgba(255, 206, 132, 0.18)');
        lg.addColorStop(0.50, 'rgba(255, 242, 212, 0.28)');
        lg.addColorStop(0.76, 'rgba(136, 212, 255, 0.16)');
        lg.addColorStop(1.00, 'rgba(136, 212, 255, 0.0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = i === 0 ? 2.4 : 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy + arcR, rFil, -Math.PI * 0.5 - 0.22, -Math.PI * 0.5 + 0.22);
        ctx.stroke();
      }
      ctx.restore();
      // Back exit whip of Black Hole's Nike-inspired swoosh shooting out BEHIND Й & С into the optical flare!
      // (Entry & sweep 0.0..0.725 is one unbroken front ribbon plunging straight into the Й black-hole throat -> ZERO seam!)
      drawBlackHoleSwooshSegment(ctx, cx, cy, arcR, totalW * 0.5, 0.72, 1.0, false);
      drawMicroTelemetry(ctx, spec.telemetry, cx, H * 0.125, 'rgba(250, 228, 190, 0.90)', 'rgba(255, 204, 132, 0.38)', UNIFIED_TELEM_R);
    } else {
      // WORLD 4: ASTEROID - Luminous ice-cyan mineral vein threading the jagged seismic fracture + curved orbital brackets!
      const fracPts = getAsteroidFracPts(W, cx, cy, arcR);
      const fx0 = Math.max(240, cx - totalW * 0.505 - 32);
      const fx1 = Math.min(W - 240, cx + totalW * 0.505 + 32);

      ctx.save();
      ctx.beginPath();
      ctx.rect(fx0, 0, fx1 - fx0, H);
      ctx.clip();
      const seamG = ctx.createLinearGradient(fx0, 0, fx1, 0);
      seamG.addColorStop(0.00, 'rgba(120, 214, 255, 0.0)');
      seamG.addColorStop(0.14, 'rgba(146, 224, 255, 0.78)');
      seamG.addColorStop(0.50, 'rgba(232, 252, 255, 0.98)');
      seamG.addColorStop(0.86, 'rgba(146, 224, 255, 0.78)');
      seamG.addColorStop(1.00, 'rgba(120, 214, 255, 0.0)');
      ctx.strokeStyle = seamG;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = 'rgba(104, 208, 255, 0.85)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(fracPts[0][0], fracPts[0][1]);
      for (let i = 1; i < fracPts.length; i++) {
        ctx.lineTo(fracPts[i][0], fracPts[i][1]);
      }
      ctx.stroke();
      ctx.restore();

      // Curved orbital telemetry brackets [ ] framing both flanks along UNIFIED_ARC_R
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 214, 255, 0.46)';
      ctx.lineWidth = 2.2;
      const bSpan = Math.min(0.22, (totalW * 0.5 + 84) / arcR);
      for (const s of [-1, 1]) {
        const th = s * bSpan;
        ctx.save();
        ctx.translate(cx, cy + arcR);
        ctx.rotate(th);
        ctx.translate(0, -arcR);
        ctx.beginPath();
        ctx.moveTo(-s * 18, -104);
        ctx.lineTo(0, -104);
        ctx.lineTo(0, 104);
        ctx.lineTo(-s * 18, 104);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      drawMicroTelemetry(ctx, spec.telemetry, cx, H * 0.125, 'rgba(202, 230, 255, 0.88)', 'rgba(132, 198, 255, 0.38)', UNIFIED_TELEM_R);
    }
  }

  // Sculpt organic viscous 3D molten lava drips hanging off pierced solar letters (Sun · ПРИМЕРЫ)
  // Painted into BOTH scratchCvs (R+G 3D pillow bevel) AND extrudeCtx (B 14-step 3D depth wall)!
  function drawSunMoltenDrips(ctx, anchors, offsetX = 0, offsetY = 0) {
    if (!anchors || !anchors.pierceBCanvas) return;
    const drawDrop = (x, yTop, len, topW, bulbR) => {
      const bx = x + offsetX;
      const by = yTop + offsetY;
      ctx.beginPath();
      ctx.moveTo(bx - topW, by);
      ctx.bezierCurveTo(
        bx - topW * 0.62, by + len * 0.42,
        bx - bulbR * 1.08, by + len - bulbR * 1.15,
        bx, by + len + bulbR * 0.85
      );
      ctx.bezierCurveTo(
        bx + bulbR * 1.08, by + len - bulbR * 1.15,
        bx + topW * 0.62, by + len * 0.42,
        bx + topW, by
      );
      ctx.closePath();
      ctx.fill();
    };
    const drawFallingBead = (x, y, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(x + offsetX, y + offsetY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    const pb = anchors.pierceBCanvas; // Bullseye through Е!
    // Sculpt viscous 3D melting drips strictly rooted under the solid bottom bar of Е + 2 falling molten beads (zero stray mid-gap drips!)
    drawDrop(pb.x - 42, pb.y + 42, 54, 17, 11.8);
    drawDrop(pb.x - 6,  pb.y + 34, 78, 20, 14.0);
    drawDrop(pb.x + 28, pb.y + 40, 46, 15, 10.2);
    drawFallingBead(pb.x - 6,  pb.y + 134, 8.2, 11.8);
    drawFallingBead(pb.x + 27, pb.y + 104, 5.6, 8.0);
  }

  // Paint linear 3D Data Mask Canvas:
  //   R = Smooth rounded-corner glyph silhouette (Days One + round stroke expansion -> ZERO sharp corners!)
  //   G = True smooth 3D pillow-dome bevel heightmap (3-pass interior SDF blur -> buttery 3D normals!)
  //   B = Physical 3D extruded thickness side-wall (14 stepped depth layers -> real sculpted volume!)
  //   + Applies Mars concentric curved stencil split, Asteroid seismic fracture & Sun 3D molten drips on Е!
  function paintTypoMaskCanvas(cvs, spec, text) {
    const ctx = cvs.getContext('2d');
    const W = TYPO_W;
    const H = TYPO_H;
    const cx = W * 0.5;
    const cy = H * 0.51;
    const arcR = UNIFIED_ARC_R;
    const wIdx = WORLD_ID_TO_INDEX[spec.id] || 0;
    resetScaledCtx(ctx);

    const trackingRatio = text.length > 8 ? 0.044 : 0.062;
    const fontSize = fitFontSize(ctx, text, 400, FONT_DISPLAY, 224, 84, MAX_TITLE_W, trackingRatio);
    const tracking = fontSize * trackingRatio;
    const roundPad = Math.max(4, fontSize * 0.022); // Refined smooth corner polish on Days One (sleek, NEVER puffy!)
    ctx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    const halfW = measureTrackedWidth(ctx, text, tracking) * 0.5;
    const anchors = getWorldSwashAnchors(wIdx, cx, cy, arcR, halfW);

    // 1. Build smooth rounded-corner glyph mask in RED channel (scratchCvs)
    resetScaledCtx(scratchCtx);
    scratchCtx.save();
    scratchCtx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    scratchCtx.lineJoin = 'round';
    scratchCtx.lineCap = 'round';
    scratchCtx.lineWidth = roundPad;
    scratchCtx.strokeStyle = '#ff0000';
    scratchCtx.fillStyle = '#ff0000';
    drawArchedText(scratchCtx, text, cx, cy, arcR, tracking, 'stroke');
    drawArchedText(scratchCtx, text, cx, cy, arcR, tracking, 'fill');
    if (wIdx === 2) {
      // Sculpt viscous 3D melting solar lava teardrops directly onto Е & И!
      drawSunMoltenDrips(scratchCtx, anchors, 0, 0);
    }
    scratchCtx.restore();

    // 2. Build inverted exterior silhouette (solid black outside, transparent inside letters) in scratchCvsB
    resetScaledCtx(scratchCtxB);
    scratchCtxB.save();
    scratchCtxB.globalCompositeOperation = 'source-over';
    scratchCtxB.fillStyle = '#000000';
    scratchCtxB.fillRect(0, 0, W, H);
    scratchCtxB.globalCompositeOperation = 'destination-out';
    scratchCtxB.drawImage(scratchCvs, 0, 0, W, H);
    scratchCtxB.restore();

    // 3. Build true smooth 3D convex pillow-bevel heightfield in GREEN channel (heightCvs)
    resetScaledCtx(heightCtx);
    heightCtx.save();
    heightCtx.fillStyle = '#00ff00';
    heightCtx.fillRect(0, 0, W, H);

    heightCtx.filter = `blur(${(22 * TYPO_SCALE).toFixed(1)}px)`;
    heightCtx.globalAlpha = 0.85;
    heightCtx.drawImage(scratchCvsB, 0, 0, W, H);

    heightCtx.filter = `blur(${(10 * TYPO_SCALE).toFixed(1)}px)`;
    heightCtx.globalAlpha = 0.68;
    heightCtx.drawImage(scratchCvsB, 0, 0, W, H);

    heightCtx.filter = `blur(${(3.5 * TYPO_SCALE).toFixed(1)}px)`;
    heightCtx.globalAlpha = 0.55;
    heightCtx.drawImage(scratchCvsB, 0, 0, W, H);

    heightCtx.filter = 'none';
    heightCtx.globalAlpha = 1.0;
    heightCtx.globalCompositeOperation = 'destination-in';
    heightCtx.drawImage(scratchCvs, 0, 0, W, H);
    heightCtx.restore();

    // 4. Build physical 3D extruded side-wall thickness in BLUE channel (extrudeCvs)
    resetScaledCtx(extrudeCtx);
    extrudeCtx.save();
    extrudeCtx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    extrudeCtx.lineJoin = 'round';
    extrudeCtx.lineCap = 'round';
    extrudeCtx.lineWidth = roundPad;
    const steps = isMobile ? 8 : 14;
    for (let s = steps; s >= 1; s--) {
      const f = s / steps;
      const dy = f * 18.0;
      const dx = f * 3.5;
      const bVal = Math.round(90 + (1 - f) * 165);
      extrudeCtx.strokeStyle = `rgb(0, 0, ${bVal})`;
      extrudeCtx.fillStyle = `rgb(0, 0, ${bVal})`;
      drawArchedText(extrudeCtx, text, cx + dx, cy + dy, arcR, tracking, 'stroke');
      drawArchedText(extrudeCtx, text, cx + dx, cy + dy, arcR, tracking, 'fill');
      if (wIdx === 2) {
        drawSunMoltenDrips(extrudeCtx, anchors, dx, dy);
      }
    }
    extrudeCtx.restore();

    // 5. Pack R + G + B cleanly into packCvs first, then apply world-signature 3D splits (Mars & Asteroid)!
    const targetCtx = (wIdx === 1 || wIdx === 4) ? packCtx : ctx;
    resetScaledCtx(targetCtx);
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.fillStyle = '#000000';
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.drawImage(scratchCvs, 0, 0, W, H);
    targetCtx.drawImage(heightCvs, 0, 0, W, H);
    targetCtx.drawImage(extrudeCvs, 0, 0, W, H);
    targetCtx.restore();

    if (wIdx === 1) {
      // MARS: Curved Concentric Stencil Split slicing the thick 3D Martian rock letters cleanly in two!
      const splitR = arcR - 2;
      const splitHalfGap = 5.4;
      resetScaledCtx(ctx);
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);

      // Upper concentric half shifted +7.5px right, -2.5px up
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(cx, cy + arcR, splitR + splitHalfGap, 0, Math.PI * 2, true);
      ctx.clip('evenodd');
      ctx.drawImage(packCvs, 7.5, -2.5, W, H);
      ctx.restore();

      // Lower concentric half shifted -7.5px left, +2.5px down
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + arcR, splitR - splitHalfGap, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(packCvs, -7.5, 2.5, W, H);
      ctx.restore();
      ctx.restore();
    } else if (wIdx === 4) {
      // ASTEROID: Jagged Curved Seismic Fracture splitting the 3D meteorite stone letters along the fault line!
      const fracPts = getAsteroidFracPts(W, cx, cy, arcR);
      const gap = 4.2;
      resetScaledCtx(ctx);
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);

      // Upper tectonic half shifted -5.5px left, -2.8px up
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      for (let i = fracPts.length - 1; i >= 0; i--) {
        ctx.lineTo(fracPts[i][0], fracPts[i][1] - gap);
      }
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(packCvs, -5.5, -2.8, W, H);
      ctx.restore();

      // Lower tectonic half shifted +5.5px right, +2.8px down
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fracPts[0][0], fracPts[0][1] + gap);
      for (let i = 1; i < fracPts.length; i++) {
        ctx.lineTo(fracPts[i][0], fracPts[i][1] + gap);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(packCvs, 5.5, 2.8, W, H);
      ctx.restore();
      ctx.restore();
    }
  }

  function computeTypoAnchors(spec, text) {
    const wIdx = WORLD_ID_TO_INDEX[spec.id] || 0;
    const trackingRatio = text.length > 8 ? 0.044 : 0.062;
    const fontSize = fitFontSize(scratchCtx, text, 400, FONT_DISPLAY, 224, 84, MAX_TITLE_W, trackingRatio);
    const tracking = fontSize * trackingRatio;
    scratchCtx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    const halfW = measureTrackedWidth(scratchCtx, text, tracking) * 0.5;
    return getWorldSwashAnchors(wIdx, TYPO_W * 0.5, TYPO_H * 0.51, UNIFIED_ARC_R, halfW);
  }

  function makeTypoDataPair(spec, text) {
    const anchors = computeTypoAnchors(spec, text);

    const maskCvs = document.createElement('canvas');
    maskCvs.width = PHYS_W;
    maskCvs.height = PHYS_H;
    paintTypoMaskCanvas(maskCvs, spec, text);
    const maskTex = new THREE.CanvasTexture(maskCvs);
    maskTex.colorSpace = THREE.NoColorSpace;
    maskTex.anisotropy = maxAniso;
    maskTex.generateMipmaps = false;
    maskTex.minFilter = THREE.LinearFilter;
    maskTex.magFilter = THREE.LinearFilter;

    const decorCvs = document.createElement('canvas');
    decorCvs.width = PHYS_W;
    decorCvs.height = PHYS_H;
    paintTypoDecorCanvas(decorCvs, spec, text);
    const decorTex = new THREE.CanvasTexture(decorCvs);
    decorTex.colorSpace = THREE.SRGBColorSpace;
    decorTex.anisotropy = maxAniso;
    decorTex.generateMipmaps = false;
    decorTex.minFilter = THREE.LinearFilter;
    decorTex.magFilter = THREE.LinearFilter;

    const frontDecorCvs = document.createElement('canvas');
    frontDecorCvs.width = PHYS_W;
    frontDecorCvs.height = PHYS_H;
    paintTypoFrontDecorCanvas(frontDecorCvs, spec, text);
    const frontDecorTex = new THREE.CanvasTexture(frontDecorCvs);
    frontDecorTex.colorSpace = THREE.SRGBColorSpace;
    frontDecorTex.anisotropy = maxAniso;
    frontDecorTex.generateMipmaps = false;
    frontDecorTex.minFilter = THREE.LinearFilter;
    frontDecorTex.magFilter = THREE.LinearFilter;

    return { maskCvs, maskTex, decorCvs, decorTex, frontDecorCvs, frontDecorTex, anchors };
  }

  // Real-Time 3D Sculpted Rounded Planet-Material Shader for ALL 5 Curved Titles!
  // Includes:
  //   - Real 4K NASA planet textures + live Sobel 3D bevel/terrain bump normals + physical 3D extruded side-walls
  //   - True 3D Over-Under Weaving Swashes + Pierce-Through Physical VFX (Earth shockwave, Sun molten Е melt, Black Hole vortex portal!)
  //   - Physically-based GLSL HDR Optical Diffraction Star Flares (ZERO pasted 2D sticker polygons!)
  function createSculptedPlanetTypoMaterial(worldIdx, dataPair) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uMaskMap:       { value: dataPair.maskTex },
        uDecorMap:      { value: dataPair.decorTex },
        uFrontDecorMap: { value: dataPair.frontDecorTex },
        uEarthTex:      { value: texEarthDay },
        uCloudsTex:     { value: texEarthClouds },
        uMarsTex:       { value: texMars },
        uSunTex:        { value: texSun },
        uAsteroidTex:   { value: texAsteroidRock },
        uWorldType:     { value: worldIdx },
        uPierceA:       { value: dataPair.anchors.pierceA.clone() },
        uPierceB:       { value: dataPair.anchors.pierceB.clone() },
        uFlarePos:      { value: dataPair.anchors.flarePos.clone() },
        uTime:          { value: 0.0 },
        uOpacity:       { value: worldIdx === 0 ? 0.94 : 0.0 },
        uHoverGlow:     { value: 0.0 },
        uMouse:         { value: new THREE.Vector2(0, 0) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMaskMap;
        uniform sampler2D uDecorMap;
        uniform sampler2D uFrontDecorMap;
        uniform sampler2D uEarthTex;
        uniform sampler2D uCloudsTex;
        uniform sampler2D uMarsTex;
        uniform sampler2D uSunTex;
        uniform sampler2D uAsteroidTex;
        uniform int uWorldType;
        uniform vec2 uPierceA;
        uniform vec2 uPierceB;
        uniform vec2 uFlarePos;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uHoverGlow;
        uniform vec2 uMouse;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm4(vec2 p) {
          float v = 0.0, a = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = rot * p * 2.04 + vec2(17.1, 31.7);
            a *= 0.5;
          }
          return v;
        }
        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }
        float craterField(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float minD = 1.6;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 rnd = vec2(hash21(i + g), hash21(i + g + vec2(37.2, 91.7)));
              vec2 diff = g + 0.14 + 0.72 * rnd - f;
              minD = min(minD, length(diff));
            }
          }
          // Deep sculpted meteorite crater bowl + crisp raised rocky rim
          float bowl = smoothstep(0.05, 0.44, minD);
          float rim  = exp(-pow((minD - 0.44) / 0.09, 2.0)) * 0.42;
          return bowl * 0.78 + rim;
        }

        // Sample authentic planet surface material + micro-relief height at letter UV
        void samplePlanetMaterial(vec2 uv, out vec3 albedo, out float microH, out float rough, out vec3 emissive) {
          emissive = vec3(0.0);
          rough = 0.55;

          if (uWorldType == 0) {
            // WORLD 0: EARTH - Lush sunlit NASA continents, emerald forests, snow peaks, sapphire oceans & drifting clouds!
            vec2 eUv = vec2(fract(uv.x * 0.72 + 0.34 + uTime * 0.0022), clamp(0.22 + uv.y * 0.44, 0.14, 0.84));
            vec3 dayCol = texture2D(uEarthTex, eUv).rgb;
            vec2 cUv = vec2(fract(uv.x * 0.88 + 0.12 - uTime * 0.0045), clamp(0.20 + uv.y * 0.48, 0.10, 0.88));
            float cloud = smoothstep(0.32, 0.82, texture2D(uCloudsTex, cUv).r);

            // Detect ocean vs landmass so continents sculpt into rocky 3D relief & oceans gleam glossy!
            float oceanMask = smoothstep(0.03, 0.16, dayCol.b - max(dayCol.r, dayCol.g * 0.92));
            vec3 richLand = mix(dayCol, dayCol * vec3(1.12, 1.24, 0.94), 0.55);
            vec3 richSea  = mix(dayCol, dayCol * vec3(0.82, 1.12, 1.38), 0.55);
            albedo = mix(richLand, richSea, oceanMask);
            albedo = mix(albedo, vec3(0.95, 0.98, 1.0), cloud * 0.52);

            float terrainNoise = fbm4(uv * vec2(26.0, 9.5));
            microH = (1.0 - oceanMask) * (0.45 + luma(dayCol) * 0.95 + terrainNoise * 0.42) + cloud * 0.28;
            rough = mix(0.68, 0.18, oceanMask);
          } else if (uWorldType == 1) {
            // WORLD 1: MARS - Real 4K NASA iron-oxide red rock, craters, Valles Marineris ridges & ochre canyons!
            vec2 mUv = vec2(fract(uv.x * 0.85 + 0.18 + uTime * 0.0014), clamp(0.24 + uv.y * 0.46, 0.14, 0.84));
            vec3 marsCol = texture2D(uMarsTex, mUv).rgb;
            float grit = fbm4(uv * vec2(34.0, 12.0));
            albedo = marsCol * vec3(1.24, 1.02, 0.86) * (0.86 + grit * 0.30);
            microH = luma(marsCol) * 1.15 + grit * 0.65;
            rough = 0.78;
          } else if (uWorldType == 2) {
            // WORLD 2: SUN - Living boiling 4K NASA SDO solar photosphere plasma & incandescent filaments!
            vec2 sUv1 = vec2(uv.x * 1.15 + uTime * 0.012, uv.y * 0.58 + sin(uv.x * 5.0 + uTime * 0.4) * 0.02);
            vec2 sUv2 = vec2(uv.x * 1.65 - uTime * 0.009, uv.y * 0.82 + 0.35);
            vec3 sunA = texture2D(uSunTex, sUv1).rgb;
            vec3 sunB = texture2D(uSunTex, sUv2).rgb;
            vec3 plasma = mix(sunA, sunB, 0.42);
            float hot = smoothstep(0.25, 0.92, luma(plasma));
            albedo = mix(vec3(0.88, 0.24, 0.02), vec3(1.0, 0.76, 0.22), hot);
            emissive = mix(vec3(0.42, 0.10, 0.01), vec3(1.05, 0.84, 0.44), hot * hot) * 0.68;
            microH = hot * 1.1 + fbm4(uv * vec2(28.0, 10.0) + uTime * 0.15) * 0.45;
            rough = 0.32;
          } else if (uWorldType == 3) {
            // WORLD 3: BLACK HOLE - Deep carved obsidian cosmic matter veined with glowing Gargantua golden accretion plasma!
            vec2 p = uv * vec2(12.5, 4.4);
            float warp = fbm4(p + vec2(uTime * 0.08, -uTime * 0.04));
            float swirl = fbm4(p * 1.7 + vec2(warp * 2.4 - uTime * 0.12, warp * 1.5));
            float vein = smoothstep(0.54, 0.80, swirl);
            float hotVein = smoothstep(0.72, 0.90, swirl);
            vec3 obsidian = vec3(0.035, 0.035, 0.055) + vec3(0.08, 0.065, 0.05) * warp;
            vec3 goldStream = mix(vec3(0.95, 0.56, 0.16), vec3(1.0, 0.94, 0.78), hotVein);
            albedo = mix(obsidian, goldStream, vein * 0.92);
            emissive = goldStream * (vein * 0.36 + hotVein * 0.54);
            microH = warp * 0.72 + vein * 0.85;
            rough = mix(0.18, 0.38, vein);
          } else {
            // WORLD 4: ASTEROID - True linear-space dark olive-charcoal cratered meteorite stone matching the 3D Asteroid below!
            vec2 pRock = uv * vec2(18.0, 5.2);
            float baseFbm = fbm4(pRock);
            float fineGrit = fbm4(pRock * 3.8 + vec2(9.2, 4.1));
            float bigCrater = craterField(uv * vec2(14.5, 4.2));
            float subCrater = craterField(uv * vec2(32.0, 9.2) + vec2(4.7, 2.3));
            float craterMix = bigCrater * 0.66 + subCrater * 0.34;
            // True linear-space dark basalt-olive rock colors (matches Tripo 3D Asteroid 1:1 after ACES/sRGB!)
            vec3 pitDark  = vec3(0.022, 0.025, 0.020);
            vec3 midStone = vec3(0.072, 0.078, 0.062);
            vec3 ridgeLit = vec3(0.165, 0.172, 0.140);
            albedo = mix(pitDark, midStone, smoothstep(0.24, 0.72, craterMix));
            albedo = mix(albedo, ridgeLit, smoothstep(0.62, 1.05, craterMix * 0.65 + baseFbm * 0.55));
            albedo *= (0.76 + fineGrit * 0.48);
            microH = craterMix * 1.85 + baseFbm * 0.72 + fineGrit * 0.46;
            rough = 0.88;
          }
        }

        // Physically-based HDR Cinema Optical Starburst & Anamorphic Glint (ZERO pasted 2D sticker polygons!)
        vec3 evalOpticalFlare(vec2 uv, vec2 pos, vec3 coreTint, vec3 rayTint, float scale) {
          if (pos.x < -1.0) return vec3(0.0);
          vec2 d = (uv - pos) * vec2(3.75, 1.0) / max(scale, 0.1);
          float r2 = dot(d, d);
          float r = sqrt(r2);
          float breathe = 0.90 + 0.10 * sin(uTime * 2.8 + pos.x * 11.0);

          // 1. Inverse-square incandescent optical pinpoint core + seamless exponential scattering halo
          float pinpoint = 0.00046 / (r2 + 0.00014);
          float innerHalo = exp(-r * 16.5) * 0.42;
          float outerHaze = exp(-r * 5.2) * 0.11;

          // 2. Smooth anamorphic horizontal cinema streak + subtle tilted telescope diffraction rays
          float anamorphic = exp(-abs(d.y) * 92.0) * exp(-abs(d.x) * 4.2) * 0.62;
          float c1 = 0.955, s1 = -0.295; // Slight organic optical tilt (-17 deg)
          vec2 dr = vec2(d.x * c1 - d.y * s1, d.x * s1 + d.y * c1);
          float rayH = exp(-abs(dr.y) * 145.0) * exp(-abs(dr.x) * 11.5) * 0.48;
          float rayV = exp(-abs(dr.x) * 155.0) * exp(-abs(dr.y) * 14.5) * 0.36;
          // Delicate diagonal aperture diffraction rays (6-blade optical lens character)
          float c2 = 0.5, s2 = 0.866;
          vec2 dr2 = vec2(dr.x * c2 - dr.y * s2, dr.x * s2 + dr.y * c2);
          vec2 dr3 = vec2(dr.x * c2 + dr.y * s2, -dr.x * s2 + dr.y * c2);
          float fineRays = (exp(-abs(dr2.y) * 210.0) * exp(-abs(dr2.x) * 18.0)
                         +  exp(-abs(dr3.y) * 210.0) * exp(-abs(dr3.x) * 18.0)) * 0.22;

          // Subtle RGB prism chromatic dispersion along the anamorphic streak
          float chromaR = exp(-abs(d.y) * 85.0) * exp(-abs(d.x - 0.018) * 5.2) * 0.14;
          float chromaB = exp(-abs(d.y) * 85.0) * exp(-abs(d.x + 0.018) * 5.2) * 0.14;

          vec3 col = coreTint * (pinpoint + innerHalo)
                   + rayTint * (outerHaze + anamorphic + rayH + rayV + fineRays)
                   + vec3(chromaR, 0.0, chromaB) * rayTint;
          return col * breathe;
        }

        // Thermal Blackbody Color Ramp for Molten Solar Metal Melt-Through (World 2 · ПРИМЕРЫ)
        vec3 moltenBlackbody(float t) {
          t = clamp(t, 0.0, 1.0);
          vec3 c = mix(vec3(0.14, 0.012, 0.004), vec3(0.96, 0.18, 0.015), smoothstep(0.0, 0.32, t));
          c = mix(c, vec3(1.15, 0.64, 0.08), smoothstep(0.30, 0.64, t));
          c = mix(c, vec3(1.65, 1.38, 0.72), smoothstep(0.62, 0.88, t));
          c = mix(c, vec3(2.35, 2.15, 1.65), smoothstep(0.86, 1.00, t));
          return c;
        }

        void main() {
          vec2 uv = vUv;
          vec2 aspect = vec2(3.75, 1.0);

          // Pre-evaluate real-time HDR Optical Star Flare at swoosh tip (Worlds 0, 2, 3) BEFORE discard check!
          vec3 opticalFlare = vec3(0.0);
          if (uWorldType == 0) {
            opticalFlare = evalOpticalFlare(uv, uFlarePos, vec3(1.0, 0.99, 1.0), vec3(0.42, 0.84, 1.0), 0.92);
          } else if (uWorldType == 2) {
            opticalFlare = evalOpticalFlare(uv, uFlarePos, vec3(1.0, 0.97, 0.88), vec3(1.0, 0.72, 0.28), 0.96);
          } else if (uWorldType == 3) {
            opticalFlare = evalOpticalFlare(uv, uFlarePos, vec3(1.0, 0.98, 0.92), vec3(1.0, 0.82, 0.48), 1.04);
          }

          // Subtle live relativistic gravitational shimmer + MINI BLACK-HOLE PIERCE PORTAL VORTEX on World 3 (ПРАЙС)!
          vec2 letterUv = uv;
          float bhPortalVoid = 0.0;
          vec3 bhPortalGlow = vec3(0.0);
          float bhPortalA = 0.0;

          if (uWorldType == 3) {
            vec2 bhCenter = vec2(0.5, -0.45);
            vec2 rel = (uv - bhCenter) * aspect;
            float r = length(rel);
            float lensFactor = 1.0 / (r * r + 0.78);
            vec2 radDir = normalize(rel + vec2(1e-5)) / aspect;
            float ripple = sin(r * 9.0 - uTime * 1.35) * 0.0014 * lensFactor;
            vec2 baseShift = -radDir * ((0.008 + uHoverGlow * 0.006) * lensFactor + ripple);
            uv += baseShift;
            letterUv = uv;

            // PRIMARY MINI BLACK HOLE EVENT-HORIZON VORTEX right where the Nike-swoosh pierces Й/С (uPierceB)!
            // Smooth continuous Gaussian falloff (ZERO hard circular cutoff boundary!) + tight radius keeping ПРАЙС 100% readable!
            vec2 dB = (uv - uPierceB) * aspect;
            float rB2 = dot(dB, dB);
            float rB = sqrt(rB2);
            float portalR = 0.032;
            float gaussB = exp(-rB2 / (2.0 * 0.056 * 0.056));
            if (gaussB > 0.0005) {
              // Smooth localized gravitational swirl pulling ONLY the immediate letter edge cleanly into the singularity throat!
              float twistAng = (0.82 - 0.16 * sin(uTime * 1.6)) * gaussB;
              float sT = sin(twistAng), cT = cos(twistAng);
              vec2 warpedDB = mat2(cT, -sT, sT, cT) * dB * (1.0 + 0.34 * gaussB);
              letterUv = uPierceB + warpedDB / aspect;

              // Crisp pitch-black event horizon hole + blazing spinning miniature Gargantua photon ring & tilted accretion bar
              bhPortalVoid = 1.0 - smoothstep(portalR * 0.68, portalR * 1.04, rB);
              float angB = atan(dB.y, dB.x);
              float spiralAcc = fbm4(vec2(rB * 28.0 - uTime * 0.7, angB * 2.5 + rB * 22.0 - uTime * 1.6));
              float photonRing = exp(-pow((rB - portalR * 1.15) / 0.011, 2.0));
              float outerDisk  = exp(-pow((rB - portalR * 1.68) / 0.030, 2.0)) * (0.48 + 0.95 * spiralAcc);
              float miniDiskBar = exp(-abs(dB.y + dB.x * 0.28) * 78.0) * exp(-abs(dB.x) * 11.5) * smoothstep(portalR * 0.65, portalR * 1.18, rB);
              float dopplerSide = smoothstep(-0.06, 0.06, -dB.x);
              vec3 ringGold = mix(vec3(0.42, 0.86, 1.0), vec3(1.0, 0.76, 0.34), dopplerSide);
              bhPortalGlow += vec3(1.95, 1.78, 1.38) * photonRing * 1.42
                            + ringGold * (outerDisk * 1.20 + miniDiskBar * 1.35);
              bhPortalA = max(bhPortalVoid, clamp(photonRing * 1.25 + outerDisk * 0.92 + miniDiskBar * 0.80, 0.0, 1.0));
            }
          }

          // WORLD 2 (SUN · ПРИМЕРЫ): Live viscous downward heat-shimmer & melt-warp around pierced Е (uPierceB)!
          float sunMeltCore = 0.0;
          float sunMeltGlow = 0.0;
          float sunScorch = 0.0;
          if (uWorldType == 2) {
            vec2 dMB = (uv - uPierceB) * aspect;
            // Elongate downward slightly along the melting drips hanging below Е!
            vec2 dMBFlow = vec2(dMB.x, dMB.y > 0.0 ? dMB.y * 1.42 : dMB.y * 0.64);
            float rMB = length(dMBFlow);
            float meltNoise = fbm4(uv * vec2(26.0, 12.0) + vec2(0.0, uTime * 0.42));
            float rModB = rMB - (meltNoise - 0.5) * 0.085;
            sunMeltCore = smoothstep(0.115, 0.015, rModB);
            sunMeltGlow = smoothstep(0.245, 0.03, rModB);
            sunScorch   = smoothstep(0.285, 0.175, rModB) * (1.0 - smoothstep(0.145, 0.065, rModB));

            // Subtle living liquid-heat sag distortion inside the melting letter Е
            float shimmer = sin(uv.y * 85.0 - uTime * 4.4 + meltNoise * 5.0) * 0.0020 * sunMeltGlow;
            letterUv.x += shimmer;
            letterUv.y += 0.0042 * sunMeltCore * (0.6 + 0.4 * meltNoise);
          }

          vec4 decor = texture2D(uDecorMap, uv);
          vec4 frontDecor = texture2D(uFrontDecorMap, uv);
          vec4 mask = texture2D(uMaskMap, letterUv);
          float faceAlpha = smoothstep(0.18, 0.82, mask.r);
          float sideAlpha = smoothstep(0.06, 0.55, mask.b);
          float combinedLetterA = max(faceAlpha, sideAlpha);
          float flareLum = max(opticalFlare.r, max(opticalFlare.g, opticalFlare.b));

          if (combinedLetterA < 0.004 && decor.a < 0.004 && frontDecor.a < 0.004 && flareLum < 0.004 && bhPortalA < 0.004) discard;

          // Compute smooth 3D rounded dome/bevel normal from G channel (Sobel finite difference!)
          vec2 texel = vec2(1.0 / 2400.0, 1.0 / 640.0);
          float hL = texture2D(uMaskMap, letterUv - vec2(texel.x * 2.2, 0.0)).g;
          float hR = texture2D(uMaskMap, letterUv + vec2(texel.x * 2.2, 0.0)).g;
          float hD = texture2D(uMaskMap, letterUv - vec2(0.0, texel.y * 2.2)).g;
          float hU = texture2D(uMaskMap, letterUv + vec2(0.0, texel.y * 2.2)).g;
          vec3 bevelN = normalize(vec3((hL - hR) * 3.1, (hD - hU) * 3.1, 0.46));

          // Sample real planet material + real 3D terrain micro-bump normals!
          vec3 albedo, emissive;
          float hC, rough;
          samplePlanetMaterial(letterUv, albedo, hC, rough, emissive);

          vec3 dumA, dumE;
          float hX, hY, dumR;
          samplePlanetMaterial(letterUv + vec2(texel.x * 2.5, 0.0), dumA, hX, dumR, dumE);
          samplePlanetMaterial(letterUv + vec2(0.0, texel.y * 2.5), dumA, hY, dumR, dumE);

          float bumpStr = (uWorldType == 4) ? 2.4 : (uWorldType == 1) ? 2.1 : (uWorldType == 0) ? 1.65 : 1.35;
          vec3 microN = vec3((hC - hX) * bumpStr, (hC - hY) * bumpStr, 0.0);

          // WORLD 0 (EARTH · ГЛАВНАЯ): Living concentric atmospheric/oceanic shockwave ripples & ionospheric aurora where comet pierces Н & Я!
          if (uWorldType == 0 && combinedLetterA > 0.01) {
            vec2 dEA = (uv - uPierceA) * aspect;
            vec2 dEB = (uv - uPierceB) * aspect;
            float rEA = length(dEA);
            float rEB = length(dEB);
            float waveA = sin(rEA * 145.0 - uTime * 5.2) * exp(-rEA * 11.5);
            float waveB = sin(rEB * 145.0 - uTime * 5.6) * exp(-rEB * 9.2);
            microN.xy += normalize(dEA + vec2(1e-5)) * waveA * 0.55 + normalize(dEB + vec2(1e-5)) * waveB * 0.72;
            float auroraGlow = exp(-rEA * 11.0) * 0.72 + exp(-rEB * 8.2) * 1.10;
            float frostEdge = (exp(-pow((rEA - 0.055) / 0.022, 2.0)) * 0.65 + exp(-pow((rEB - 0.068) / 0.026, 2.0)) * 0.95);
            emissive += vec3(0.34, 0.88, 1.25) * auroraGlow * 0.75 + vec3(0.95, 1.20, 1.45) * frostEdge * 0.85;
            rough = mix(rough, 0.10, clamp(auroraGlow, 0.0, 0.85));
          }

          // WORLD 2 (SUN · ПРИМЕРЫ): Molten liquid-metal thermal melt-through right on Е & drips!
          if (uWorldType == 2 && combinedLetterA > 0.01 && (sunMeltGlow > 0.005 || sunScorch > 0.005)) {
            float dripFlow = fbm4(vec2(uv.x * 34.0, uv.y * 16.0 + uTime * 0.75));
            float heatT = clamp(sunMeltCore * 1.05 + sunMeltGlow * 0.42 * dripFlow, 0.0, 1.0);
            vec3 moltenCol = moltenBlackbody(heatT);
            // Darken scorched slag perimeter right outside the liquid melt zone so the white-hot melt POPS!
            albedo = mix(albedo, vec3(0.11, 0.015, 0.004), sunScorch * 0.88);
            albedo = mix(albedo, moltenCol * 0.72, sunMeltGlow * 0.82);
            emissive = mix(emissive, moltenCol * 1.18, clamp(sunMeltCore * 0.95 + sunMeltGlow * 0.45, 0.0, 1.0));
            rough = mix(rough, 0.08, sunMeltGlow * 0.9);
            microN.y += (dripFlow - 0.5) * 1.45 * sunMeltGlow;
          }

          vec3 N = normalize(bevelN + microN);

          // Dynamic cosmic sunlight reacting gently to cursor parallax + planet rim bounce from below!
          vec3 Lkey = normalize(vec3(-0.46 + uMouse.x * 0.24, 0.64 - uMouse.y * 0.20, 0.72));
          vec3 Lfill = normalize(vec3(0.48, -0.76, 0.44)); // Planet glow bouncing UP from the planet right underneath!
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 Hkey = normalize(Lkey + V);

          float diffKey = max(dot(N, Lkey), 0.0);
          float wrapKey = clamp((dot(N, Lkey) + 0.35) / 1.35, 0.0, 1.0);
          float diffBounce = max(dot(N, Lfill), 0.0);
          float specPow = mix(56.0, 10.0, rough);
          float spec = pow(max(dot(N, Hkey), 0.0), specPow) * mix(0.95, 0.22, rough);
          float rim = pow(clamp(1.0 - max(bevelN.z, 0.0), 0.0, 1.0), 2.15);

          // World-specific planet bounce light & atmospheric rounded-edge rim colors
          vec3 rimCol = vec3(0.38, 0.78, 1.0);
          vec3 bounceCol = vec3(0.24, 0.62, 1.0);
          if (uWorldType == 1) { rimCol = vec3(1.0, 0.56, 0.30); bounceCol = vec3(0.95, 0.42, 0.18); }
          else if (uWorldType == 2) { rimCol = vec3(1.0, 0.86, 0.44); bounceCol = vec3(1.0, 0.66, 0.18); }
          else if (uWorldType == 3) { rimCol = vec3(1.0, 0.84, 0.54); bounceCol = vec3(0.96, 0.72, 0.38); }
          else if (uWorldType == 4) { rimCol = vec3(0.32, 0.52, 0.64); bounceCol = vec3(0.28, 0.32, 0.26); }

          // Sculpted 3D pillow dome ambient occlusion (slight depth darkening right at rounded edges)
          float domeAO = mix(0.62, 1.08, smoothstep(0.0, 0.85, mask.g));

          // Front 3D sculpted letter color
          vec3 frontCol = albedo * (0.28 + wrapKey * 0.98) * domeAO
                        + albedo * bounceCol * diffBounce * 0.36
                        + vec3(1.0, 0.97, 0.92) * spec * (0.85 + uHoverGlow * 0.35)
                        + rimCol * rim * (0.48 + uHoverGlow * 0.32)
                        + emissive;

          // Physical 3D extruded side-wall thickness color (sculpted dark-lit stone/earth/gold wall!)
          float wallDepth = clamp(mask.b, 0.0, 1.0);
          vec3 sideCol = (albedo * 0.34 + rimCol * 0.16 + emissive * 0.42) * (0.42 + 0.68 * wallDepth);

          // Blend extruded 3D side wall cleanly behind rounded front face
          vec3 letterCol = mix(sideCol, frontCol, faceAlpha);

          // Delicate champagne-gold / ice-cyan relativistic chromatic edge dispersion on World 3 (Black Hole)
          if (uWorldType == 3) {
            float mR = texture2D(uMaskMap, letterUv + vec2(texel.x * 4.5, 0.0)).r;
            float mB = texture2D(uMaskMap, letterUv - vec2(texel.x * 4.5, 0.0)).r;
            float edgeDisp = abs(mR - mB);
            vec3 fringeCol = mix(vec3(0.28, 0.82, 1.0), vec3(1.0, 0.80, 0.44), step(mB, mR));
            letterCol += fringeCol * edgeDisp * (0.45 + uHoverGlow * 0.28);
          }

          // TRUE PREMULTIPLIED PORTER-DUFF COMPOSITING (mathematically eliminates ALL shadowBlur capsule halos around tips/flares!)
          vec3 compPremul = decor.rgb * decor.a;
          float compAlpha = decor.a;

          // 1. Source-Over: 3D sculpted planet letters over back decor
          compPremul = letterCol * combinedLetterA + compPremul * (1.0 - combinedLetterA);
          compAlpha  = combinedLetterA + compAlpha * (1.0 - combinedLetterA);

          // Inside Mars/Asteroid split gaps, boost glowing beam/vein bleed onto adjacent edges
          if (uWorldType == 1 || uWorldType == 4) {
            compPremul += decor.rgb * decor.a * (0.42 + (1.0 - faceAlpha) * 0.35) * combinedLetterA;
          }

          // 2. Source-Over: Foreground 3D-weaving swooshes/brushstrokes/Mach-rings over sculpted letters + live metallic sheen!
          if (frontDecor.a > 0.002) {
            float sheenWave = pow(max(0.0, sin(uv.x * 8.0 - uTime * 2.2)), 6.0);
            float fLuma = luma(frontDecor.rgb);
            vec3 frontLit = frontDecor.rgb * (1.0 + sheenWave * (0.28 + uHoverGlow * 0.24) * smoothstep(0.12, 0.72, fLuma));
            float fa = clamp(frontDecor.a, 0.0, 1.0);
            compPremul = frontLit * fa + compPremul * (1.0 - fa);
            compAlpha  = fa + compAlpha * (1.0 - fa);
          }

          // 3. WORLD 3 (ПРАЙС): Punch the pitch-black Event-Horizon Singularity Void + blazing photon ring RIGHT OVER the swoosh tip
          // so the gleaming swoosh visibly plunges straight INTO the black hole throat inside Й (ZERO flat tip!)
          if (uWorldType == 3 && bhPortalA > 0.002) {
            compPremul = mix(compPremul, vec3(0.002, 0.002, 0.006), bhPortalVoid);
            compAlpha  = max(compAlpha, bhPortalVoid);
            compPremul += bhPortalGlow * (1.0 - bhPortalVoid * 0.85);
            compAlpha  = max(compAlpha, clamp(bhPortalA, 0.0, 1.0));
          }

          // 4. WORLD 2 (SUN): Warm incandescent molten highlight right at the pierce lip on Е
          if (uWorldType == 2 && sunMeltCore > 0.02) {
            compPremul += vec3(1.25, 0.68, 0.18) * sunMeltCore * sunMeltCore * 0.36 * combinedLetterA;
          }

          // 5. Additive HDR Optical Diffraction Star Flare (NEVER amplifies faint background canvas shadow alpha!)
          if (flareLum > 0.002) {
            compPremul += opticalFlare;
            compAlpha  = max(compAlpha, clamp(flareLum * 1.15, 0.0, 1.0));
          }

          float alpha = clamp(compAlpha * uOpacity, 0.0, 1.0);
          if (alpha < 0.003) discard;

          vec3 finalCol = compPremul / max(compAlpha, 1e-4);
          gl_FragColor = vec4(finalCol, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: false
    });
  }

  // Tiny 1x1 transparent placeholder so inactive planets cost 0ms & 0MB until actually visited!
  const blankTypoTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  blankTypoTex.needsUpdate = true;
  const blankPair = {
    maskTex: blankTypoTex,
    decorTex: blankTypoTex,
    frontDecorTex: blankTypoTex,
    anchors: {
      pierceA: new THREE.Vector2(-10, -10),
      pierceB: new THREE.Vector2(-10, -10),
      flarePos: new THREE.Vector2(-10, -10)
    }
  };

  const typoEntries = [];

  for (let i = 0; i < WORLD_COUNT; i++) {
    const spec = TYPO_SPECS[i];
    // ONLY paint World 0 (Earth · ГЛАВНАЯ) synchronously on boot -> 9x faster init & zero video-end freeze!
    const std = i === 0 ? makeTypoDataPair(spec, spec.text) : null;
    const mat = createSculptedPlanetTypoMaterial(i, std || blankPair);

    const mesh = new THREE.Mesh(typoGeo, mat);
    mesh.position.set(0, 0.10, -3.65);
    mesh.renderOrder = 1;
    mesh.visible = i === 0;
    scene.add(mesh);

    typoEntries.push({ spec, std, wl: null, mat, mesh, isLensedShader: true });
  }

  function applyTypoTexture(entry, dataPair) {
    if (!dataPair) return;
    entry.mat.uniforms.uMaskMap.value = dataPair.maskTex;
    entry.mat.uniforms.uDecorMap.value = dataPair.decorTex;
    entry.mat.uniforms.uFrontDecorMap.value = dataPair.frontDecorTex;
    entry.mat.uniforms.uPierceA.value.copy(dataPair.anchors.pierceA);
    entry.mat.uniforms.uPierceB.value.copy(dataPair.anchors.pierceB);
    entry.mat.uniforms.uFlarePos.value.copy(dataPair.anchors.flarePos);
  }

  function ensureTypoBuilt(worldIdx, wlMode = false) {
    const entry = typoEntries[worldIdx];
    if (!entry) return;
    if (wlMode && entry.spec.wl !== entry.spec.text) {
      if (!entry.wl) {
        entry.wl = makeTypoDataPair(entry.spec, entry.spec.wl);
      }
      if (entry.mat.uniforms.uMaskMap.value !== entry.wl.maskTex) {
        applyTypoTexture(entry, entry.wl);
      }
    } else {
      if (!entry.std) {
        entry.std = makeTypoDataPair(entry.spec, entry.spec.text);
      }
      if (entry.mat.uniforms.uMaskMap.value !== entry.std.maskTex) {
        applyTypoTexture(entry, entry.std);
      }
    }
  }

  function applyTypoOpacity(entry, opacity) {
    entry.mat.uniforms.uOpacity.value = opacity;
  }

  // Re-paint ONLY already-built 3D titles ONCE after web fonts finish loading (never re-paints unbuilt worlds!)
  if (typeof document !== 'undefined' && document.fonts) {
    let fontsAlreadyReady = document.fonts.status === 'loaded';
    let fontRepaintDone = false;
    const repaintBuiltTypo = () => {
      if (fontRepaintDone) return;
      fontRepaintDone = true;
      for (const entry of typoEntries) {
        if (entry.std) {
          entry.std.anchors = computeTypoAnchors(entry.spec, entry.spec.text);
          paintTypoMaskCanvas(entry.std.maskCvs, entry.spec, entry.spec.text);
          entry.std.maskTex.needsUpdate = true;
          paintTypoDecorCanvas(entry.std.decorCvs, entry.spec, entry.spec.text);
          entry.std.decorTex.needsUpdate = true;
          paintTypoFrontDecorCanvas(entry.std.frontDecorCvs, entry.spec, entry.spec.text);
          entry.std.frontDecorTex.needsUpdate = true;
        }
        if (entry.wl && entry.wl !== entry.std) {
          entry.wl.anchors = computeTypoAnchors(entry.spec, entry.spec.wl);
          paintTypoMaskCanvas(entry.wl.maskCvs, entry.spec, entry.spec.wl);
          entry.wl.maskTex.needsUpdate = true;
          paintTypoDecorCanvas(entry.wl.decorCvs, entry.spec, entry.spec.wl);
          entry.wl.decorTex.needsUpdate = true;
          paintTypoFrontDecorCanvas(entry.wl.frontDecorCvs, entry.spec, entry.spec.wl);
          entry.wl.frontDecorTex.needsUpdate = true;
        }
        const activePair = (isWhiteLabel && entry.wl) ? entry.wl : entry.std;
        if (activePair) applyTypoTexture(entry, activePair);
      }
    };
    if (!fontsAlreadyReady && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(repaintBuiltTypo).catch(() => {});
    }
  }

  // ------------------------------------------------------------------------
  // 11. 3D LUMINOUS ORBITAL LOCK-ON RETICLE RING (Hugs Any Hovered Planet)
  // ------------------------------------------------------------------------
  const hoverReticleMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(WORLD_ACCENT_HEX[0]) },
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 },
      uIsCenter: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uIsCenter;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0 || r < 0.56) discard;
        float ang = atan(p.y, p.x);

        // Razor-refined thinner profile on massive hero center dome, crisp lock-on on side orbs
        float wMul = mix(1.0, 0.58, uIsCenter);

        // Primary precision orbital ring at r = 0.82 (avoid pow(0.0, 2.0) NaN in WebGL 1.0)
        float dMain = abs(r - 0.82);
        float qMain = dMain / (0.0085 * wMul);
        float qAura = dMain / (0.044 * wMul);
        float mainRing = exp(-qMain * qMain) * 0.82;
        float softAura = exp(-qAura * qAura) * 0.26;

        // 4 rotating orbital quadrant lock-on arcs
        float arcAng = ang - uTime * 0.44;
        float arcMask = smoothstep(0.30, 0.72, cos(arcAng * 4.0));
        float dArc = abs(r - 0.860);
        float qArc = dArc / (0.0092 * wMul);
        float lockArcs = exp(-qArc * qArc) * arcMask * 0.90;

        // Counter-rotating fine coordinate tick dashes
        float tickAng = ang + uTime * 0.24;
        float ticks = smoothstep(0.60, 0.86, cos(tickAng * 48.0));
        float dTick = abs(r - 0.906);
        float tickRing = (1.0 - smoothstep(0.004 * wMul, 0.024 * wMul, dTick)) * ticks * 0.54;

        // Traveling luminous orbital scanner wave
        float sweep = 0.64 + 0.36 * sin(ang * 2.0 - uTime * 2.2);

        float alpha = clamp((mainRing + softAura + lockArcs + tickRing) * sweep * uOpacity, 0.0, 1.0);
        if (alpha < 0.003) discard;

        vec3 tint = mix(uColor, vec3(0.95, 0.98, 1.0), clamp((mainRing + lockArcs) * 0.38, 0.0, 0.44));
        gl_FragColor = vec4(tint, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide
  });

  const hoverReticleMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), hoverReticleMat);
  hoverReticleMesh.renderOrder = 6;
  hoverReticleMesh.visible = false;
  scene.add(hoverReticleMesh);

  let reticleOpacity = 0.0;
  let reticleIsCenterSmooth = 0.0;
  let reticleTrackIdx = -1;
  let reticleScaleCur = 1.0;
  const reticlePosCur = new THREE.Vector3();
  const reticleTargetPos = new THREE.Vector3();
  const reticleTargetColor = new THREE.Color(WORLD_ACCENT_HEX[0]);
  const reticleToCam = new THREE.Vector3();

  // ------------------------------------------------------------------------
  // 11. CONTINUOUS 5-WORLD CURVED ORBITAL CAROUSEL & APPLE-GRADE PHYSICS
  // ------------------------------------------------------------------------
  const worlds = [
    {
      index: 0, id: 'earth', group: earthGroup,
      centerY: -3.72, centerZ: 0.75, centerScale: 1.0, typoY: 1.42,
      getSideScale: () => SIDE_TARGET_RADIUS / EARTH_R,
      getCenterHitRadius: () => EARTH_R * 1.03,
      getVisualBaseRadius: () => EARTH_R,
      centerReticlePad: 1.018,
      rotSpeed: 0.048, isPortal: false
    },
    {
      index: 1, id: 'mars', group: marsGroup,
      centerY: -3.72, centerZ: 0.75, centerScale: 1.0, typoY: 1.42,
      getSideScale: () => SIDE_TARGET_RADIUS / EARTH_R,
      getCenterHitRadius: () => EARTH_R * 1.03,
      getVisualBaseRadius: () => EARTH_R,
      centerReticlePad: 1.018,
      rotSpeed: 0.054, isPortal: false
    },
    {
      index: 2, id: 'sun', group: sunGroup,
      centerY: -3.72, centerZ: 0.75, centerScale: 1.0, typoY: 1.46,
      getSideScale: () => SIDE_TARGET_RADIUS / EARTH_R,
      getCenterHitRadius: () => EARTH_R * 1.03,
      getVisualBaseRadius: () => EARTH_R,
      centerReticlePad: 1.028,
      rotSpeed: 0.030, isPortal: false
    },
    {
      index: 3, id: 'blackhole', group: bhGroup,
      centerY: -1.42, centerZ: 1.05, centerScale: 1.0, typoY: 1.04,
      getSideScale: () => SIDE_TARGET_RADIUS / 1.95,
      getCenterHitRadius: () => 2.55,
      getVisualBaseRadius: () => 1.58,
      centerReticlePad: 1.05,
      rotSpeed: 0.0, isPortal: true
    },
    {
      index: 4, id: 'asteroid', group: asteroidGroup,
      centerY: -0.88, centerZ: 1.68, centerScale: 2.32, typoY: 1.18,
      getSideScale: () => SIDE_TARGET_RADIUS / asteroidHalfExtent,
      getCenterHitRadius: () => 2.05,
      getVisualBaseRadius: () => asteroidHalfExtent,
      centerReticlePad: 1.16,
      rotSpeed: 0.14, isPortal: false
    }
  ];

  let activeIndex = 0;
  let orbitalPos = 0.0;
  let orbitalTarget = 0.0;
  let orbitalVel = 0.0;
  let currentFov = BASE_FOV;
  let starYaw = 0.0;
  let isWhiteLabel = false;
  let enterProgress = 1.0;
  let lastRenderPerfMs = -10000;

  const hoverScales = new Float32Array(WORLD_COUNT).fill(1.0);
  const hoverLevels = new Float32Array(WORLD_COUNT).fill(0.0);
  let hoveredSide = 0; // -1 left neighbor, 1 right neighbor, 0 center or none
  let hoveredWorldIdx = -1;
  let hoveredIsCenter = false;

  // Cinematic 280ms forward camera dive impulse when clicking the active center planet
  let diveActive = false;
  let diveTarget = 0.0;
  let diveProgress = 0.0;
  let diveElapsed = 0.0;
  let diveDuration = 0.28;
  let diveFired = false;
  let diveWorldIdx = 0;
  let diveCallback = null;

  function setEnterProgress(t) {
    const num = Number(t);
    enterProgress = Number.isFinite(num) ? Math.max(0.0, Math.min(1.0, num)) : 1.0;
    if (enterProgress < 0.75) clearHoverState();
  }

  function resetDive() {
    diveActive = false;
    diveTarget = 0.0;
    diveProgress = 0.0;
    diveElapsed = 0.0;
    diveFired = false;
    diveCallback = null;
    currentFov = BASE_FOV;
    camera.fov = BASE_FOV;
    const enterInv = 1.0 - smoothstep01(enterProgress);
    camera.position.z = BASE_CAM_Z + 2.25 * enterInv;
    camera.updateProjectionMatrix();
  }

  function triggerDive(indexOrId, cb) {
    if (diveActive && !diveFired) return;
    diveWorldIdx = indexOrId !== undefined ? resolveWorldIndex(indexOrId) : activeIndex;
    diveCallback = typeof cb === 'function' ? cb : null;
    diveActive = true;
    diveTarget = 1.0;
    diveElapsed = 0.0;
    diveDuration = 0.28;
    diveFired = false;
  }

  function setWhiteLabel(wl) {
    const next = Boolean(wl);
    if (next === isWhiteLabel) return;
    isWhiteLabel = next;
    ensureTypoBuilt(activeIndex, isWhiteLabel);
    for (let i = 0; i < typoEntries.length; i++) {
      const entry = typoEntries[i];
      if (isWhiteLabel && entry.wl) applyTypoTexture(entry, entry.wl);
      else if (!isWhiteLabel && entry.std) applyTypoTexture(entry, entry.std);
    }
  }

  function setWorld(indexOrId, isWl) {
    if (typeof isWl === 'boolean') setWhiteLabel(isWl);
    const targetIdx = resolveWorldIndex(indexOrId);
    const curTargetMod = wrapMod(orbitalTarget, WORLD_COUNT);
    const shortestDelta = wrapSigned(targetIdx - curTargetMod, WORLD_COUNT);
    orbitalTarget += shortestDelta;
    activeIndex = targetIdx;
    ensureTypoBuilt(targetIdx, isWhiteLabel);
    if (targetIdx === 4) loadAsteroidGlbIfNeeded();
  }

  // ------------------------------------------------------------------------
  // 12. 3D RAYCASTING ON ALL 5 CENTER HERO & SIDE NEIGHBOR WORLDS
  //     + POINTERDOWN/POINTERUP CLICK GUARD (<= 9px) + HOVER TOOLTIP CALLBACKS
  // ------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const tmpWorldPos = new THREE.Vector3();
  const tmpHitPoint = new THREE.Vector3();
  const tmpHitSphere = new THREE.Sphere();

  const UI_BLOCK_SELECTOR =
    'button, a, input, select, textarea, .tick-ruler, .topbar, .telemetry-rail, .horizon-bottom-bar, .horizon-actions';

  function isHorizonInteractiveNow(event) {
    if (enterProgress < 0.75) return false;
    if (performance.now() - lastRenderPerfMs > 1200) return false;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      return false;
    }
    const target = event.target;
    if (target && typeof target.closest === 'function' && target.closest(UI_BLOCK_SELECTOR)) {
      return false;
    }
    return true;
  }

  function raycastWorlds(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    let bestWorldIdx = -1;
    let bestIsCenter = false;
    let bestSide = 0;
    let bestHitDistSq = Infinity;

    for (let i = 0; i < WORLD_COUNT; i++) {
      const w = worlds[i];
      if (!w.group.visible) continue;
      const d = wrapSigned(i - orbitalPos, WORLD_COUNT);
      const absD = Math.abs(d);
      if (absD > 1.45) continue;

      const isCenter = absD < 0.55;
      w.group.getWorldPosition(tmpWorldPos);
      tmpHitSphere.center.copy(tmpWorldPos);

      if (isCenter) {
        const relScale = w.group.scale.x / Math.max(0.001, w.centerScale);
        tmpHitSphere.radius = w.getCenterHitRadius() * Math.max(0.55, Math.min(1.15, relScale));
      } else {
        // Generous side neighbor hit sphere for effortless hover & click
        tmpHitSphere.radius = 0.98;
      }

      if (raycaster.ray.intersectSphere(tmpHitSphere, tmpHitPoint)) {
        const hitDistSq = camera.position.distanceToSquared(tmpHitPoint);
        if (hitDistSq < bestHitDistSq) {
          bestHitDistSq = hitDistSq;
          bestWorldIdx = i;
          bestIsCenter = isCenter;
          bestSide = isCenter ? 0 : (d < 0 ? -1 : 1);
        }
      }
    }

    return {
      worldIdx: bestWorldIdx,
      id: bestWorldIdx >= 0 ? worlds[bestWorldIdx].id : null,
      isCenter: bestIsCenter,
      side: bestSide
    };
  }

  function clearHoverState() {
    if (hoveredWorldIdx === -1 && hoveredSide === 0 && !hoveredIsCenter) return;
    const prevSide = hoveredSide;
    hoveredWorldIdx = -1;
    hoveredSide = 0;
    hoveredIsCenter = false;
    canvas.style.cursor = '';
    if (canvas.parentElement) canvas.parentElement.style.cursor = '';
    if (prevSide !== 0 && typeof onHoverSide === 'function') {
      onHoverSide(0);
    }
    if (typeof onHoverWorld === 'function') {
      onHoverWorld(null);
    }
  }

  function updateHoverFromHit(hit, clientX, clientY) {
    const nextIdx = hit.worldIdx;
    const nextCenter = hit.isCenter;
    const nextSide = hit.side;

    const changed =
      nextIdx !== hoveredWorldIdx ||
      nextCenter !== hoveredIsCenter ||
      nextSide !== hoveredSide;
    const sideChanged = nextSide !== hoveredSide;

    hoveredWorldIdx = nextIdx;
    hoveredIsCenter = nextCenter;
    hoveredSide = nextSide;

    if (changed) {
      const cursorVal = hoveredWorldIdx >= 0 ? 'pointer' : '';
      canvas.style.cursor = cursorVal;
      if (canvas.parentElement) canvas.parentElement.style.cursor = cursorVal;
      if (sideChanged && typeof onHoverSide === 'function') {
        onHoverSide(hoveredSide);
      }
    }

    if (typeof onHoverWorld === 'function') {
      if (hoveredWorldIdx >= 0) {
        onHoverWorld({
          index: hoveredWorldIdx,
          id: worlds[hoveredWorldIdx].id,
          isCenter: hoveredIsCenter,
          side: hoveredSide,
          clientX,
          clientY
        });
      } else if (changed) {
        onHoverWorld(null);
      }
    }
  }

  let pointerDownState = null;
  let lastRayTapTs = 0;

  window.addEventListener('pointermove', (e) => {
    if (!isHorizonInteractiveNow(e)) {
      clearHoverState();
      return;
    }
    const hit = raycastWorlds(e.clientX, e.clientY);
    updateHoverFromHit(hit, e.clientX, e.clientY);
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (!isHorizonInteractiveNow(e)) {
      pointerDownState = null;
      return;
    }
    pointerDownState = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      hit: raycastWorlds(e.clientX, e.clientY)
    };
  });

  window.addEventListener('pointerup', (e) => {
    if (!pointerDownState) return;
    if (
      e.pointerId !== undefined &&
      pointerDownState.pointerId !== undefined &&
      e.pointerId !== pointerDownState.pointerId
    ) {
      return;
    }
    const dx = e.clientX - pointerDownState.x;
    const dy = e.clientY - pointerDownState.y;
    const downHit = pointerDownState.hit;
    pointerDownState = null;

    // Click drag-guard: ignore drags/swipes moving more than 9px
    if (Math.hypot(dx, dy) > 9) return;
    if (!isHorizonInteractiveNow(e)) return;

    const now = performance.now();
    if (now - lastRayTapTs < 240) return;

    const hit = raycastWorlds(e.clientX, e.clientY);
    if (hit.worldIdx < 0) return;
    // Require pointerdown & pointerup to agree on the SAME planet so mid-glide / first-frame shifts never skip a world!
    if (downHit && downHit.worldIdx >= 0 && downHit.worldIdx !== hit.worldIdx) return;

    lastRayTapTs = now;
    if (hit.isCenter) {
      // Active center planet click -> crisp ~280ms cinematic camera dive + enter scene!
      triggerDive(hit.worldIdx, (idx) => {
        if (typeof onEnterWorld === 'function') {
          onEnterWorld(idx);
        }
      });
    } else {
      // Side neighbor planet click -> rotate smoothly into center focus!
      if (typeof onSelectWorld === 'function') {
        onSelectWorld(hit.worldIdx);
      } else {
        setWorld(hit.worldIdx);
      }
    }
  });

  window.addEventListener('pointercancel', () => {
    pointerDownState = null;
  }, { passive: true });

  window.addEventListener('blur', () => {
    pointerDownState = null;
    clearHoverState();
  });

  // ------------------------------------------------------------------------
  // 14. RESIZE & MAIN 60FPS RENDER LOOP
  // ------------------------------------------------------------------------
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    starMat.uniforms.uPixelRatio.value = dpr;
  }

  function getPortraitMetrics() {
    const aspect = Math.max(0.32, camera.aspect || 1.6);
    const portraitFactor = Math.max(0, Math.min(1, (1.0 - aspect) / 0.56));
    const effBaseFov = BASE_FOV + portraitFactor * 8.0;
    const effCamZ = BASE_CAM_Z + portraitFactor * 4.5;
    const effCamY = BASE_CAM_Y + portraitFactor * 0.22;
    const halfTan = Math.tan((effBaseFov * 0.5) * Math.PI / 180);
    const halfWTypo = (effCamZ + 3.65) * halfTan * aspect;
    const halfWSide = (effCamZ + 2.2) * halfTan * aspect;
    return { aspect, portraitFactor, effBaseFov, effCamZ, effCamY, halfWTypo, halfWSide };
  }

  function layoutWorlds(dt, nowSec, mx, my) {
    const pm = getPortraitMetrics();
    const sideX = pm.portraitFactor > 0.05
      ? Math.min(5.85, pm.halfWSide * 0.88)
      : 5.85 * Math.min(1.0, camera.aspect / 1.48);
    const sideY = 0.12 + pm.portraitFactor * 0.62;
    const sideZ = -2.2;

    const enterEase = smoothstep01(enterProgress);
    const enterInv = 1.0 - enterEase;
    const sideEnter = smoothstep01((enterProgress - 0.30) / 0.70);
    const typoEnter = smoothstep01((enterProgress - 0.35) / 0.65);

    for (let i = 0; i < WORLD_COUNT; i++) {
      const w = worlds[i];
      const d = wrapSigned(i - orbitalPos, WORLD_COUNT);
      const absD = Math.abs(d);
      const signD = d < 0 ? -1 : 1;

      const isHoveredCenter = i === hoveredWorldIdx && hoveredIsCenter && absD < 0.55;
      const isHoveredSide = i === hoveredWorldIdx && !hoveredIsCenter && absD >= 0.55 && absD <= 1.45;
      const isHoveredAny = isHoveredCenter || isHoveredSide;

      // Smooth spring hover scale (1.028x on giant center hero, 1.16x on side miniature)
      const targetScale = isHoveredCenter ? 1.028 : (isHoveredSide ? 1.16 : 1.0);
      hoverScales[i] += (targetScale - hoverScales[i]) * Math.min(1, dt * 10.5);

      // Smooth 0..1 hover glow level feeding shaders & lights on ALL 5 worlds
      const targetGlow = isHoveredAny ? 1.0 : 0.0;
      hoverLevels[i] += (targetGlow - hoverLevels[i]) * Math.min(1, dt * 8.8);

      // Update curved behind-planet 3D typography arc crossfade & glide (z = -3.65)
      const typo = typoEntries[i];
      const typoWeight = smoothstep01(1.0 - absD * 1.38);
      const effTypoWeight = typoWeight * typoEnter;
      typo.mesh.visible = effTypoWeight > 0.004;
      if (typo.mesh.visible) {
        ensureTypoBuilt(i, isWhiteLabel);
        const hoverLift = 1.0 + hoverLevels[i] * 0.10;
        applyTypoOpacity(typo, Math.min(1.0, effTypoWeight * 0.96 * hoverLift));
        typo.mesh.position.x = -d * (pm.portraitFactor > 0.05 ? 1.55 : 2.15);
        typo.mesh.position.y = w.typoY + pm.portraitFactor * 0.34 + (1.0 - typoWeight) * 0.14 - (1.0 - typoEnter) * 0.48;
        typo.mesh.position.z = -3.65;
        const aspectFit = pm.portraitFactor > 0.05
          ? Math.min(1.0, Math.max(0.40, (pm.halfWTypo / 7.06) * 1.04))
          : Math.min(1.0, Math.max(0.46, camera.aspect / 1.32));
        const ts = (0.93 + 0.07 * typoWeight) * (0.95 + 0.05 * typoEnter) * aspectFit;
        typo.mesh.scale.set(ts, ts, 1);
        if (typo.isLensedShader) {
          typo.mat.uniforms.uTime.value = nowSec;
          typo.mat.uniforms.uHoverGlow.value = hoverLevels[i];
          typo.mat.uniforms.uMouse.value.set(mx, my);
        }
      }

      const worldEnterMul = i === 0 ? 1.0 : sideEnter;
      if (absD >= 1.85 || worldEnterMul <= 0.003) {
        w.group.visible = false;
        continue;
      }
      w.group.visible = true;

      const sideScale = w.getSideScale();
      let px, py, pz, sc;

      if (absD <= 1.0) {
        const u = absD;
        const easeY = smoothstep01(u);
        const arcX = Math.sin(u * Math.PI * 0.5);
        const zSwoop = -Math.sin(u * Math.PI) * 1.12;
        const yArcLift = Math.sin(u * Math.PI) * 0.36;

        px = signD * sideX * arcX;
        py = w.centerY + (sideY - w.centerY) * easeY + yArcLift;
        pz = w.centerZ + (sideZ - w.centerZ) * easeY + zSwoop;

        const scaleT = Math.pow(u, 0.86);
        sc = w.centerScale * Math.pow(sideScale / w.centerScale, scaleT);
      } else {
        const v = (absD - 1.0) / 0.85;
        const fade = Math.pow(Math.max(0, 1.0 - v), 1.85);
        px = signD * (sideX + v * 2.35);
        py = sideY - v * 0.42;
        pz = sideZ - v * 5.2;
        sc = sideScale * fade;
      }

      // Cloud-break -> 3D Earth match-cut handoff offsets (zero offset at enterProgress = 1.0)
      if (i === 0) {
        py += -1.72 * enterInv;
      } else if (worldEnterMul < 0.999) {
        px += signD * (1.0 - worldEnterMul) * 1.15;
        pz -= (1.0 - worldEnterMul) * 2.6;
      }

      const bobAmp = absD < 0.5 ? 0.045 : 0.055;
      const bob = Math.sin(nowSec * 0.9 + i * 1.35) * bobAmp * enterEase;

      w.group.position.set(px, py + bob, pz);
      w.group.scale.setScalar(Math.max(0.0001, sc * hoverScales[i] * worldEnterMul));

      const centerWeight = smoothstep01(1.0 - absD);
      const hGlow = hoverLevels[i];

      if (w.isPortal) {
        bhPortalMat.uniforms.uSideMix.value = smoothstep01((absD - 0.12) / 0.72);
        const portalBaseOpacity = absD <= 1.0 ? 1.0 : Math.max(0, 1.0 - (absD - 1.0) / 0.85);
        bhPortalMat.uniforms.uOpacity.value = portalBaseOpacity * worldEnterMul;
        bhPortalMat.uniforms.uHoverGlow.value = hGlow;
        // Camera-facing portal orientation keeps Gargantua razor-circular at center & orbital flanks
        w.group.lookAt(camera.position);
        w.group.rotateZ(mx * 0.035 * centerWeight);
      } else if (i === 0) {
        earthSphere.rotation.y += dt * w.rotSpeed;
        earthClouds.rotation.y += dt * (w.rotSpeed * 1.32);
        earthShaderMat.uniforms.uHoverGlow.value = hGlow;
        earthCloudMat.uniforms.uHoverGlow.value = hGlow;
        earthAtmo.material.uniforms.uHoverGlow.value = hGlow;
      } else if (i === 1) {
        marsSphere.rotation.y += dt * w.rotSpeed;
        marsShaderMat.uniforms.uHoverGlow.value = hGlow;
        marsAtmo.material.uniforms.uHoverGlow.value = hGlow;
      } else if (i === 2) {
        sunSphere.rotation.y += dt * w.rotSpeed;
        sunShaderMat.uniforms.uHoverGlow.value = hGlow;
        sunCorona.material.uniforms.uHoverGlow.value = hGlow;
      } else if (i === 4) {
        asteroidModelPivot.rotation.y += dt * w.rotSpeed;
        asteroidModelPivot.rotation.x = Math.sin(nowSec * 0.32) * 0.14;
        asteroidModelPivot.rotation.z = Math.cos(nowSec * 0.26) * 0.10;
        const lMul = (0.32 + 0.68 * centerWeight) * worldEnterMul;
        astSunKey.intensity = 21.0 * lMul * (1.0 + hGlow * 0.26);
        astIceRim.intensity = 12.5 * lMul * (1.0 + hGlow * 0.68);
      }
    }

    // Isolate Asteroid local point lights completely when its group is hidden
    if (!asteroidGroup.visible) {
      astSunKey.intensity = 0;
      astIceRim.intensity = 0;
    }
  }

  function updateHoverReticle(dt, nowSec) {
    const hasHover = hoveredWorldIdx >= 0 && worlds[hoveredWorldIdx].group.visible && !diveActive;
    const targetOpacity = hasHover ? 0.88 : 0.0;
    const switchedTarget = hasHover && hoveredWorldIdx !== reticleTrackIdx;
    const wasHidden = reticleOpacity < 0.03 || switchedTarget;

    if (hasHover) {
      if (switchedTarget) reticleOpacity = 0.0;
      reticleTrackIdx = hoveredWorldIdx;
      reticleTargetColor.setHex(WORLD_ACCENT_HEX[hoveredWorldIdx]);
    }

    reticleOpacity += (targetOpacity - reticleOpacity) * Math.min(1, dt * (hasHover ? 9.5 : 11.0));
    hoverReticleMesh.visible = reticleOpacity > 0.008 && reticleTrackIdx >= 0;
    if (!hoverReticleMesh.visible) return;

    const w = worlds[reticleTrackIdx];
    const d = wrapSigned(reticleTrackIdx - orbitalPos, WORLD_COUNT);
    const isCenter = Math.abs(d) < 0.55;

    w.group.getWorldPosition(tmpWorldPos);
    reticleToCam.subVectors(camera.position, tmpWorldPos);
    const camDist = Math.max(1.2, reticleToCam.length());
    reticleToCam.divideScalar(camDist);

    const visualR = isCenter
      ? w.getVisualBaseRadius() * w.group.scale.x
      : SIDE_TARGET_RADIUS * hoverScales[reticleTrackIdx];

    // Exact perspective silhouette plane & radius for 3D spheres vs flush flat portal plane for Gargantua!
    let silShift;
    let silR;
    if (w.isPortal) {
      silShift = 0.08;
      silR = visualR;
    } else {
      const ratio = Math.min(0.84, visualR / camDist);
      silShift = Math.min(camDist * 0.68, (visualR * visualR) / camDist) + 0.06;
      silR = visualR * Math.sqrt(Math.max(0.16, 1.0 - ratio * ratio));
    }
    const pad = isCenter ? w.centerReticlePad : (w.isPortal ? 1.04 : 1.26);
    // Main ring lies at r = 0.82 in reticle shader UV space -> scale by silR * pad / 0.82
    const lockPop = 1.0 + (1.0 - Math.min(1.0, reticleOpacity / 0.85)) * 0.065;
    const targetScale = (silR * pad * lockPop) / 0.82;

    reticleTargetPos.copy(tmpWorldPos).addScaledVector(reticleToCam, silShift);

    if (wasHidden) {
      reticlePosCur.copy(reticleTargetPos);
      reticleScaleCur = targetScale;
      reticleIsCenterSmooth = isCenter ? 1.0 : 0.0;
      hoverReticleMat.uniforms.uColor.value.copy(reticleTargetColor);
    } else {
      const follow = Math.min(1, dt * 16.0);
      reticlePosCur.lerp(reticleTargetPos, follow);
      reticleScaleCur += (targetScale - reticleScaleCur) * follow;
      reticleIsCenterSmooth += ((isCenter ? 1.0 : 0.0) - reticleIsCenterSmooth) * Math.min(1, dt * 12.0);
      hoverReticleMat.uniforms.uColor.value.lerp(reticleTargetColor, Math.min(1, dt * 12.0));
    }

    hoverReticleMesh.position.copy(reticlePosCur);
    hoverReticleMesh.scale.setScalar(Math.max(0.05, reticleScaleCur));
    // Face directly along the planet-to-camera ray so the ring hugs the exact perspective silhouette circle
    hoverReticleMesh.lookAt(camera.position);
    hoverReticleMat.uniforms.uTime.value = nowSec;
    hoverReticleMat.uniforms.uOpacity.value = reticleOpacity;
    hoverReticleMat.uniforms.uIsCenter.value = reticleIsCenterSmooth;
  }

  function render(dt, nowSec, mx = 0, my = 0) {
    if (contextLost) return;
    const nowPerf = performance.now();
    const gapMs = nowPerf - lastRenderPerfMs;
    lastRenderPerfMs = nowPerf;

    // Auto-reset camera dive cleanly if Finale was closed and re-opened later
    if (gapMs > 650 && (diveActive || diveProgress > 0.001)) {
      resetDive();
    }

    const safeDt = Math.min(0.05, Math.max(0.001, Number.isFinite(dt) ? dt : 0.016));
    const safeNow = Number.isFinite(nowSec) ? nowSec : nowPerf * 0.001;
    const safeMx = Number.isFinite(mx) ? mx : 0;
    const safeMy = Number.isFinite(my) ? my : 0;

    // Step crisp ~280ms cinematic camera dive impulse
    if (diveActive) {
      diveElapsed += safeDt;
      if (!diveFired && diveElapsed >= diveDuration) {
        diveFired = true;
        const cb = diveCallback;
        const idx = diveWorldIdx;
        diveCallback = null;
        if (typeof cb === 'function') cb(idx);
      }
      if (diveFired && diveElapsed >= diveDuration + 0.14) {
        diveTarget = 0.0;
        if (diveProgress < 0.004) {
          diveActive = false;
          diveProgress = 0.0;
        }
      }
    }
    const diveRate = diveTarget > diveProgress ? 10.5 : 6.4;
    diveProgress += (diveTarget - diveProgress) * Math.min(1, safeDt * diveRate);
    if (!diveActive && diveProgress < 0.001) diveProgress = 0.0;
    const diveEase = diveProgress * diveProgress * (3.0 - 2.0 * diveProgress);

    // Critically-damped physical spring integration (substepped for silky 30Hz-144Hz stability)
    const subSteps = 3;
    const subDt = safeDt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      const accel = (orbitalTarget - orbitalPos) * SPRING_STIFFNESS - orbitalVel * SPRING_DAMPING;
      orbitalVel += accel * subDt;
      orbitalPos += orbitalVel * subDt;
    }
    if (Math.abs(orbitalTarget - orbitalPos) < 0.0002 && Math.abs(orbitalVel) < 0.0005) {
      orbitalPos = orbitalTarget;
      orbitalVel = 0;
    }

    // Dynamic camera FOV widening (orbital velocity surge + center-click warp dive rush + portrait framing)
    const pm = getPortraitMetrics();
    const transitSpeed = Math.abs(orbitalVel);
    const targetFov =
      pm.effBaseFov +
      Math.min(MAX_FOV - BASE_FOV, transitSpeed * 2.15) +
      diveEase * 11.5;
    currentFov += (targetFov - currentFov) * Math.min(1, safeDt * 11.0);
    if (Math.abs(camera.fov - currentFov) > 0.004) {
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    // Smooth astronaut parallax + cloud-to-Earth match-cut pullback + forward cinematic dive zoom
    const enterEase = smoothstep01(enterProgress);
    const enterInv = 1.0 - enterEase;
    const camTargetX = safeMx * 0.54 * (1.0 - diveEase * 0.55) * enterEase;
    const camTargetY = pm.effCamY - safeMy * 0.30 * enterEase - diveEase * 0.42;
    camera.position.x += (camTargetX - camera.position.x) * Math.min(1, safeDt * 4.8);
    camera.position.y += (camTargetY - camera.position.y) * Math.min(1, safeDt * 4.8);
    camera.position.z = pm.effCamZ + 2.25 * enterInv - diveEase * 2.45;
    camera.lookAt(
      safeMx * 0.08 * (1.0 - diveEase * 0.5) * enterEase,
      LOOK_TARGET_Y + pm.portraitFactor * 0.12 - safeMy * 0.06 * enterEase - diveEase * 0.18,
      0
    );

    // Starfield rotational surge during orbital transit
    starYaw += safeDt * (0.010 + orbitalVel * 0.14);
    skyDome.rotation.y = starYaw * 0.55;
    starPoints.rotation.y = starYaw;
    starPoints.rotation.x = safeMy * 0.025;

    // Update animated shaders
    starMat.uniforms.uTime.value = safeNow;
    sunShaderMat.uniforms.uTime.value = safeNow;
    sunCorona.material.uniforms.uTime.value = safeNow;
    bhPortalMat.uniforms.uTime.value = safeNow;

    layoutWorlds(safeDt, safeNow, safeMx, safeMy);
    updateHoverReticle(safeDt, safeNow);
    renderer.render(scene, camera);
  }

  // Initial placement on World 0 (Earth center, Asteroid far-left, Mars far-right)
  layoutWorlds(0.016, 0, 0, 0);
  resize();

  // Gently pre-build Earth's two immediate neighbors (Mars & Asteroid) off the boot critical path
  // so the very first tap on a side planet has 0ms synchronous canvas-build stutter!
  setTimeout(() => { if (!contextLost) ensureTypoBuilt(1, isWhiteLabel); }, 200);
  setTimeout(() => { if (!contextLost) ensureTypoBuilt(4, isWhiteLabel); }, 380);

  return {
    setWorld,
    setWhiteLabel,
    setEnterProgress,
    resize,
    render,
    triggerDive,
    resetDive,
    getHoveredWorld: () =>
      hoveredWorldIdx >= 0
        ? {
            index: hoveredWorldIdx,
            id: worlds[hoveredWorldIdx].id,
            isCenter: hoveredIsCenter,
            side: hoveredSide
          }
        : null
  };
}
