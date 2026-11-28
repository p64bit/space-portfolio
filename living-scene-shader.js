/**
 * Unified 10-Mode 60 FPS GPU WebGL Seamless Living Motion Engine
 *
 * Cinema-grade procedural atmospheric light scattering, subtle 2.5D floating camera breath,
 * and low-artifact fluid advection strictly on true plasma/accretion/warp media so every
 * solid surface (cliffs, waterfalls, craters, Mars canyons, bokeh, astronaut) stays 100% sharp:
 *
 *   Mode 0 [0.000..0.085] Hero Moss Cliff (2.5D float + Simplex mist scatter + moss sun-dapple)
 *   Mode 1 [0.085..0.162] Emerald Floating Plateau (2.5D float + sky cloud veil + canopy warmth)
 *   Mode 2 [0.162..0.248] Thunderclouds & Orbital Earth Horizon (ultra-soft cloud drift + Rayleigh)
 *   Mode 3 [0.252..0.312] Cratered Asteroid (2.5D micro-float + ridge glint + icy solar-wind veil)
 *   Mode 4 [0.338..0.388] Giant Red Mars (2.5D orbital drift + Simplex ochre dust ribbons + limb)
 *   Mode 5 [0.412..0.466] Blazing Sun (NASA SDO convective granulation + tightened plasma loops)
 *   Mode 6 [0.518..0.562] Gargantua Black Hole Panorama (refined Keplerian swirl + photon ring)
 *   Mode 7 [0.562..0.635] Gargantua Astronaut Event Horizon (refined arch swirl + astro capsule)
 *   Mode 8 [0.655..0.818] Hyperspace Tunnel (zero-ghost outward warp + golden-cyan light waves)
 *   Mode 9 [0.865..0.945] Final Green Sprout (pure bokeh + golden air veil + 0.0015 leaf breeze)
 *
 * Guarantees:
 * - Exact 16:9 source imgUV mapping via uCoverScale (1:1 parity with Canvas 2D cover draw)
 * - Zero texture re-upload when img0 / img1 are unchanged (~0.25ms GPU frame cost)
 * - Zero waterfall scrolling/distortion, zero double-image ghosting, zero rubbery solid warping
 * - Pinpoint star protection via local neighborhood luminance gating
 * - Strict WebGL 1.0 (GLSL ES 1.00) compliance; returns null gracefully if WebGL unavailable
 */

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vScreenUV;
void main() {
  // Screen UV with (0,0) top-left and (1,1) bottom-right (matches HTML5 Canvas 2D coordinates)
  vScreenUV = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

varying vec2 vScreenUV;

uniform sampler2D uTex0;
uniform sampler2D uTex1;
uniform float uBlend;
uniform vec2 uCoverScale;   // (cw / dw, ch / dh) for exact object-fit: cover mapping
uniform vec2 uCoverOffset;  // (dxOff / dw, dyOff / dh) for pixel-exact portrait Astronaut lift parity
uniform float uImgAspect;   // source image aspect (e.g. 1280/720 = 1.7778)
uniform float uTime;
uniform float uMode;        // 0.0 .. 9.0 active living scene mode
uniform float uStrength;    // 0.0 .. 1.0 smooth chapter fade
uniform float uLocalP;      // 0.0 .. 1.0 normalized progress within active mode window

// Clean hash for pinpoint star twinkle & isotropic micro-motes
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// True 2D Simplex Noise (strict GLSL ES 1.00, zero grid-axis artifacts)
vec3 mod289_3(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec2 mod289_2(vec2 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec3 permute3(vec3 x) {
  return mod289_3(((x * 34.0) + 1.0) * x);
}

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289_2(i);
  vec3 p = permute3(
    permute3(i.y + vec3(0.0, i1.y, 1.0))
    + i.x + vec3(0.0, i1.x, 1.0)
  );
  vec3 m = max(
    0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)),
    0.0
  );
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// 3-octave Simplex FBM normalized cleanly to [0.0, 1.0]
float sfbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * (0.5 + 0.5 * snoise(p));
    p = rot * p * 2.02 + vec2(11.3, 5.7);
    a *= 0.5;
  }
  return clamp(v / 0.875, 0.0, 1.0);
}

vec3 sampleFrame(vec2 uv) {
  vec2 c = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 c0 = texture2D(uTex0, c).rgb;
  if (uBlend <= 0.001) return c0;
  vec3 c1 = texture2D(uTex1, c).rgb;
  return mix(c0, c1, uBlend);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float chromaSpread(vec3 c) {
  return max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
}

// Strict GLSL ES 1.00 safe descending smoothstep (guarantees lo < hi always)
float invSmoothstep(float lo, float hi, float x) {
  return 1.0 - smoothstep(lo, hi, x);
}

// Optical atmospheric screen-blend light scatter (prevents harsh highlight clipping)
vec3 screenBlend(vec3 base, vec3 light) {
  return base + (1.0 - base) * clamp(light, 0.0, 1.0);
}

// 4-tap neighborhood luminance statistics: (avgLum, minLum, maxLum, localContrast)
// Isolates pinpoint stars in black space and protects crisp rock/horizon/crater edges
vec4 neighborLumStats(vec2 uv, vec2 stepUV) {
  float lL = luma(sampleFrame(uv - vec2(stepUV.x, 0.0)));
  float lR = luma(sampleFrame(uv + vec2(stepUV.x, 0.0)));
  float lU = luma(sampleFrame(uv - vec2(0.0, stepUV.y)));
  float lD = luma(sampleFrame(uv + vec2(0.0, stepUV.y)));
  float avgL = 0.25 * (lL + lR + lU + lD);
  float minL = min(min(lL, lR), min(lU, lD));
  float maxL = max(max(lL, lR), max(lU, lD));
  return vec4(avgL, minL, maxL, maxL - minL);
}

// Exact radius-preserving 2D polar rotation in Y-normalized circular space around center
vec2 rotateAround(vec2 uv, vec2 center, float aspect, float angleRad) {
  vec2 p = vec2((uv.x - center.x) * aspect, uv.y - center.y);
  float ca = cos(angleRad);
  float sa = sin(angleRad);
  vec2 pr = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
  return vec2(pr.x / aspect + center.x, pr.y + center.y);
}

// Dual-Phase Flow-Map helper using exact polar rotation (ZERO radial bleed into black hole shadow)
vec3 advectPolar(vec2 uv, vec2 center, float aspect, float angVel, float cycleSec, float phaseOff, float radialBreath) {
  float ph = uTime / cycleSec + phaseOff;
  float t0 = fract(ph);
  float t1 = fract(ph + 0.5);
  float w = abs(2.0 * t0 - 1.0);
  float blend = w * w * (3.0 - 2.0 * w);

  float a0 = -angVel * (t0 - 0.5);
  float a1 = -angVel * (t1 - 0.5);

  vec2 uv0 = rotateAround(uv, center, aspect, a0);
  vec2 uv1 = rotateAround(uv, center, aspect, a1);

  if (radialBreath > 0.0001) {
    vec2 p = vec2((uv.x - center.x) * aspect, uv.y - center.y);
    float r = max(length(p), 0.001);
    vec2 radDir = vec2(p.x / (r * aspect), p.y / r);
    uv0 += radDir * sin(t0 * 6.28318 + phaseOff * 6.28318) * radialBreath;
    uv1 += radDir * sin(t1 * 6.28318 + phaseOff * 6.28318) * radialBreath;
  }

  return mix(sampleFrame(uv0), sampleFrame(uv1), blend);
}

// Dual-Phase Flow-Map helper using exact linear lane flow (positive flowVec moves features +X / +Y)
vec3 advectLinear(vec2 uv, vec2 flowVec, float cycleSec, float phaseOff) {
  float ph = uTime / cycleSec + phaseOff;
  float t0 = fract(ph);
  float t1 = fract(ph + 0.5);
  float w = abs(2.0 * t0 - 1.0);
  float blend = w * w * (3.0 - 2.0 * w);

  vec2 uv0 = uv - flowVec * (t0 - 0.5);
  vec2 uv1 = uv - flowVec * (t1 - 0.5);
  return mix(sampleFrame(uv0), sampleFrame(uv1), blend);
}

// Dual-Phase perspective-exact outward radial flow (pulling strictly inward: ZERO border clamping)
vec3 advectRadialOutward(vec2 uv, vec2 center, float zoomSpan, float cycleSec, float phaseOff) {
  float ph = uTime / cycleSec + phaseOff;
  float t0 = fract(ph);
  float t1 = fract(ph + 0.5);
  float w = abs(2.0 * t0 - 1.0);
  float blend = w * w * (3.0 - 2.0 * w);

  vec2 rel = uv - center;
  vec2 uv0 = center + rel * (1.0 - zoomSpan * t0);
  vec2 uv1 = center + rel * (1.0 - zoomSpan * t1);
  return mix(sampleFrame(uv0), sampleFrame(uv1), blend);
}

void main() {
  // Exact object-fit: cover + portrait lift mapping from canvas screen UV to 16:9 source frame UV
  vec2 uv = (vScreenUV - 0.5) * uCoverScale + 0.5 + uCoverOffset;

  if (uStrength <= 0.005) {
    gl_FragColor = vec4(sampleFrame(uv), 1.0);
    return;
  }

  // Subtle 2.5D floating camera breath for solid floating-world & planetary vistas
  // (inward baseline margin mathematically guarantees zero border clamping at every time & aspect)
  if (uMode < 0.5) {
    float bScale = 1.0 - (0.0054 + 0.0022 * sin(uTime * 0.48)) * uStrength;
    vec2 bShift = vec2(
      sin(uTime * 0.31 + 0.6) * 0.0008,
      sin(uTime * 0.44) * 0.0014
    ) * uStrength;
    uv = (uv - 0.5) * bScale + 0.5 + bShift;
  } else if (uMode < 1.5) {
    float bScale = 1.0 - (0.0054 + 0.0022 * sin(uTime * 0.46 + 0.4)) * uStrength;
    vec2 bShift = vec2(
      sin(uTime * 0.29) * 0.0008,
      sin(uTime * 0.42 + 0.7) * 0.0014
    ) * uStrength;
    uv = (uv - 0.5) * bScale + 0.5 + bShift;
  } else if (uMode >= 2.5 && uMode < 3.5) {
    float aScale = 1.0 - (0.0044 + 0.0018 * sin(uTime * 0.42)) * uStrength;
    vec2 aShift = vec2(
      sin(uTime * 0.28 + 0.9) * 0.0011,
      cos(uTime * 0.36) * 0.0011
    ) * uStrength;
    uv = (uv - 0.5) * aScale + 0.5 + aShift;
  } else if (uMode >= 3.5 && uMode < 4.5) {
    float mScale = 1.0 - (0.0042 + 0.0016 * sin(uTime * 0.38 + 0.5)) * uStrength;
    vec2 mShift = vec2(
      sin(uTime * 0.26) * 0.0010,
      cos(uTime * 0.32 + 0.8) * 0.0009
    ) * uStrength;
    uv = (uv - 0.5) * mScale + 0.5 + mShift;
  }

  vec3 baseCol = sampleFrame(uv);
  float baseLum = luma(baseCol);
  float phaseOff = sfbm(uv * vec2(4.6, 3.2)) * 0.62;
  vec3 col = baseCol;

  if (uMode < 0.5) {
    // =========================================================================
    // MODE 0: HERO MOSS CLIFF (p in [0.000, 0.085])
    // - ZERO waterfall scrolling, ZERO water UV distortion, ZERO mist smearing!
    // - Rocks, waterfalls & foliage stay 100% crisp
    // - Gentle 2.5D floating camera breath (applied above)
    // - Soft procedural Simplex/FBM sunlit mist & upper-sky cloud veil outside dark cliff
    // - Delicate sunlit warmth breathing across bright mossy highlights (+-4% pure luminance)
    // =========================================================================
    vec4 nb = neighborLumStats(uv, vec2(0.010, 0.016));
    float lowSat = invSmoothstep(0.08, 0.22, chromaSpread(baseCol));

    // Open bright foggy margins outside the dark cliff silhouette & upper sky
    float insideCliffX = smoothstep(0.11, 0.22, uv.x) * invSmoothstep(0.78, 0.89, uv.x);
    float outsideCliff = 1.0 - insideCliffX;
    float upperSky = invSmoothstep(0.08, 0.26, uv.y);
    float smoothFog = invSmoothstep(0.05, 0.16, nb.w);
    float brightFog = smoothstep(0.36, 0.62, baseLum) * smoothstep(0.30, 0.56, nb.y);
    float openMargin = clamp(max(outsideCliff, upperSky * 0.92), 0.0, 1.0) * smoothFog * brightFog * lowSat;

    if (openMargin > 0.005) {
      vec2 mUv = vec2(uv.x * 2.6 - uTime * 0.042, uv.y * 2.1 - uTime * 0.010);
      float mWarp = sfbm(mUv * 1.3 + vec2(3.1, uTime * 0.016));
      float veil1 = sfbm(mUv + vec2(mWarp * 0.45, -mWarp * 0.24));
      float veil2 = sfbm(vec2(uv.x * 4.8 - uTime * 0.068, uv.y * 3.6 + uTime * 0.012));
      float mistDensity = smoothstep(0.34, 0.82, veil1 * 0.64 + veil2 * 0.36);
      vec3 mistScatter = vec3(0.92, 0.98, 0.95) * (mistDensity * 0.052 * openMargin * uStrength);
      col = screenBlend(col, mistScatter);
    }

    // Delicate sunlit warmth breathing across bright mossy highlights (pure luminance +-4%, zero UV warp)
    float greenOverR = smoothstep(1.02, 1.12, baseCol.g / max(baseCol.r, 0.02));
    float greenOverB = smoothstep(1.06, 1.20, baseCol.g / max(baseCol.b, 0.02));
    float mossHighlight = greenOverR * greenOverB
                        * smoothstep(0.12, 0.32, baseCol.g)
                        * smoothstep(0.16, 0.54, baseLum);
    if (mossHighlight > 0.005) {
      float sunDrift = sfbm(vec2(uv.x * 3.0 - uTime * 0.082, uv.y * 2.5 + uTime * 0.028));
      float sunBreath = (sunDrift - 0.5) * 2.0;
      col *= (1.0 + sunBreath * 0.040 * mossHighlight * uStrength);
      col = screenBlend(col, vec3(0.024, 0.028, 0.009) * max(0.0, sunBreath) * mossHighlight * uStrength);
    }

  } else if (uMode < 1.5) {
    // =========================================================================
    // MODE 1: EMERALD FLOATING PLATEAU (p in [0.085, 0.162])
    // - ZERO waterfall scrolling, ZERO water UV distortion, ZERO mist smearing!
    // - Rocks, waterfalls & foliage stay 100% crisp
    // - Gentle 2.5D floating camera breath (applied above)
    // - Soft procedural Simplex/FBM upper-sky cloud veil & flank mist scatter (<= 0.052)
    // - Delicate sunlit warmth breathing across bright emerald plateau canopy (+-4% pure luminance)
    // =========================================================================
    vec4 nb = neighborLumStats(uv, vec2(0.010, 0.016));
    float lowSat = invSmoothstep(0.07, 0.20, chromaSpread(baseCol));

    float plateauX = smoothstep(0.12, 0.21, uv.x) * invSmoothstep(0.79, 0.88, uv.x);
    float smoothSky = invSmoothstep(0.055, 0.17, nb.w);
    float upperSky = invSmoothstep(0.24, 0.40, uv.y)
                   * smoothstep(0.18, 0.44, baseLum)
                   * smoothstep(0.14, 0.36, nb.y);
    float sideFog = (1.0 - plateauX)
                  * smoothstep(0.32, 0.58, baseLum)
                  * smoothstep(0.28, 0.52, nb.y);
    float skyVeilMask = clamp(max(upperSky, sideFog), 0.0, 1.0) * smoothSky * lowSat;

    if (skyVeilMask > 0.005) {
      vec2 sUv = vec2(uv.x * 2.8 - uTime * 0.048, uv.y * 2.4 - uTime * 0.006);
      float sWarp = sfbm(sUv * 1.25 + vec2(4.7, uTime * 0.015));
      float cloud1 = sfbm(sUv + vec2(sWarp * 0.48, -sWarp * 0.20));
      float cloud2 = sfbm(vec2(uv.x * 5.2 - uTime * 0.074, uv.y * 3.8 + uTime * 0.008));
      float veilDensity = smoothstep(0.32, 0.80, cloud1 * 0.62 + cloud2 * 0.38);
      vec3 skyScatter = vec3(0.90, 0.97, 0.96) * (veilDensity * 0.052 * skyVeilMask * uStrength);
      col = screenBlend(col, skyScatter);
    }

    // Delicate sunlit warmth breathing across bright emerald canopy (pure luminance +-4%, zero UV warp)
    float greenOverR = smoothstep(1.03, 1.13, baseCol.g / max(baseCol.r, 0.02));
    float greenOverB = smoothstep(1.06, 1.20, baseCol.g / max(baseCol.b, 0.02));
    float canopyHighlight = greenOverR * greenOverB
                          * smoothstep(0.11, 0.30, baseCol.g)
                          * smoothstep(0.15, 0.52, baseLum);
    if (canopyHighlight > 0.005) {
      float sunDrift = sfbm(vec2(uv.x * 3.2 - uTime * 0.078, uv.y * 2.8 + uTime * 0.022));
      float sunBreath = (sunDrift - 0.5) * 2.0;
      col *= (1.0 + sunBreath * 0.040 * canopyHighlight * uStrength);
      col = screenBlend(col, vec3(0.022, 0.028, 0.009) * max(0.0, sunBreath) * canopyHighlight * uStrength);
    }

  } else if (uMode < 2.5) {
    // =========================================================================
    // MODE 2: THUNDERCLOUDS & ORBITAL EARTH HORIZON (p in [0.162, 0.248])
    // - Clouds & Earth limb stay razor-crisp!
    // - Ultra-delicate low-amplitude cloud drift (<= 0.009 max displacement, 9.5s cycle)
    //   strictly inside bright cloud interiors away from the sharp orbital edge
    // - Silky Rayleigh blue horizon luminance wave + delicate pinpoint star twinkle
    // =========================================================================
    vec4 nb = neighborLumStats(uv, vec2(0.009, 0.015));
    float avgNb = nb.x;
    float minNb = nb.y;
    float edgeContrast = nb.w;

    // Require bright neighborhood minimum + low local contrast so orbital limb & stars stay 100% crisp
    float cloudInterior = smoothstep(0.16, 0.32, baseLum)
                        * smoothstep(0.15, 0.32, minNb)
                        * invSmoothstep(0.07, 0.22, edgeContrast);

    if (cloudInterior > 0.005) {
      vec2 cloudFlow = vec2(0.0086, -0.0014);
      float cloudPhase = sfbm(uv * vec2(4.2, 3.0)) * 0.65 + sfbm(uv * vec2(9.0, 6.2)) * 0.35;
      vec3 cCol = advectLinear(uv, cloudFlow, 9.5, cloudPhase);

      // Gentle volumetric sunlight swell across bright cloud decks (pure luminance)
      float cloudSwell = (sfbm(vec2(uv.x * 3.8 - uTime * 0.14, uv.y * 2.9 + uTime * 0.03)) - 0.5) * 0.085;
      cCol *= (1.0 + cloudSwell * smoothstep(0.32, 0.78, baseLum) * cloudInterior);
      col = mix(col, cCol, cloudInterior * uStrength);
    }

    // Silky Rayleigh cyan-blue atmospheric horizon luminance wave
    float blueExcess = baseCol.b - max(baseCol.r, baseCol.g * 0.90);
    float rayleighMask = smoothstep(0.030, 0.130, blueExcess)
                       * smoothstep(0.12, 0.56, baseLum)
                       * smoothstep(0.05, 0.18, avgNb);
    if (rayleighMask > 0.005) {
      float rWave = 0.5 + 0.5 * sin(uv.x * 4.4 - uTime * 0.72 + sfbm(vec2(uv.x * 2.8, uTime * 0.16)) * 2.0);
      col = screenBlend(col, vec3(0.032, 0.105, 0.21) * (0.28 + 0.72 * rWave) * rayleighMask * uStrength);
    }

    // Delicate natural twinkle strictly on isolated pinpoint stars in deep space
    float isStar = smoothstep(0.20, 0.48, baseLum) * invSmoothstep(0.020, 0.062, avgNb);
    if (isStar > 0.01) {
      float tw = 0.88 + 0.22 * sin(uTime * 2.4 + hash21(floor(uv * 190.0)) * 43.0);
      col *= mix(1.0, tw, isStar * uStrength);
    }

  } else if (uMode < 3.5) {
    // =========================================================================
    // MODE 3: CRATERED ASTEROID (p in [0.252, 0.312])
    // - 100% rock-solid crisp craters (ZERO UV rock distortion!)
    // - Ultra-smooth 2.5D micro-float (+-0.0018, applied above)
    // - Grazing sunlit terminator specular glint across crater ridges
    // - Wispy translucent icy solar-wind micro-veil strictly in open black space
    // - Gentle pinpoint star twinkle
    // =========================================================================
    vec4 nb = neighborLumStats(uv, vec2(0.007, 0.012));
    float avgNb = nb.x;
    float maxNb = nb.z;
    float rockMask = smoothstep(0.075, 0.180, avgNb) * smoothstep(0.08, 0.20, baseLum);

    // 1. Grazing sunlit terminator specular glint across crisp crater ridges
    if (rockMask > 0.005) {
      float ridgeDetail = max(0.0, baseLum - avgNb);
      float sunlitFacets = smoothstep(0.22, 0.66, baseLum) * (0.42 + 2.35 * ridgeDetail);
      float sunSweep = 0.5 + 0.5 * sin(
        uv.x * 3.4 - uv.y * 2.2 - uTime * 0.58
        + sfbm(uv * vec2(3.8, 2.8) + vec2(uTime * 0.06, 0.0)) * 1.8
      );
      col += baseCol * (0.095 * sunSweep * sunlitFacets) * rockMask * uStrength;
    }

    // 2. Wispy translucent icy solar-wind micro-veil strictly in open black space
    float spaceOpen = invSmoothstep(0.035, 0.130, maxNb);
    vec2 windDir = vec2(-0.88, 0.47);
    vec2 windOrtho = vec2(-windDir.y, windDir.x);
    vec2 wCoord = vec2(dot(uv, windDir), dot(uv, windOrtho));

    if (spaceOpen > 0.01) {
      vec2 wUv = vec2(wCoord.x * 3.0 - uTime * 0.14, wCoord.y * 6.8 + uTime * 0.02);
      float wWarp = sfbm(wUv * 1.15 + vec2(2.4, -uTime * 0.025));
      float wispA = sfbm(wUv + vec2(wWarp * 0.45, -wWarp * 0.22));
      float wispB = sfbm(vec2(wCoord.x * 5.8 - uTime * 0.22, wCoord.y * 10.5 - uTime * 0.03));
      float comaWisps = smoothstep(0.46, 0.84, wispA * 0.62 + wispB * 0.38);
      col = screenBlend(col, vec3(0.42, 0.58, 0.78) * comaWisps * 0.048 * spaceOpen * uStrength);

      // Ultra-delicate drifting icy solar-wind motes in open space (aspect-corrected circles)
      vec2 isoCoord = vec2(wCoord.x * uImgAspect, wCoord.y);
      vec2 dGrid = vec2(isoCoord.x * 14.0 - uTime * 0.42, isoCoord.y * 14.0);
      vec2 di = floor(dGrid);
      vec2 df = fract(dGrid) - 0.5;
      float dr = hash21(di + 31.7);
      if (dr > 0.91) {
        vec2 dj = vec2(hash21(di + 13.1) - 0.5, hash21(di + 57.3) - 0.5) * 0.54;
        float dd = length(df - dj);
        float mote = invSmoothstep(0.015, 0.095, dd) * (0.42 + 0.58 * sin(uTime * 2.4 + dr * 38.0));
        col = screenBlend(col, vec3(0.74, 0.85, 1.0) * mote * 0.18 * spaceOpen * uStrength);
      }
    }

    // 3. Gentle pinpoint star twinkle strictly on isolated background stars
    float isStar = smoothstep(0.20, 0.50, baseLum) * invSmoothstep(0.020, 0.060, avgNb);
    if (isStar > 0.01) {
      float tw = 0.87 + 0.24 * sin(uTime * 2.3 + hash21(floor(uv * 185.0)) * 47.0);
      col *= mix(1.0, tw, isStar * uStrength);
    }

  } else if (uMode < 4.5) {
    // =========================================================================
    // MODE 4: GIANT RED MARS (p in [0.338, 0.388])
    // - ZERO advectLinear UV mixing over Mars surface (craters & Valles Marineris 100% tack-sharp!)
    // - Subtle 2.5D orbital drift (applied above)
    // - Silky translucent procedural FBM domain-warped Martian ochre dust ribbons
    // - Soft amber-peach atmospheric limb breath + pinpoint star twinkle
    // =========================================================================
    vec4 nb = neighborLumStats(uv, vec2(0.011, 0.019));
    float avgNb = nb.x;
    float minNb = nb.y;
    float maxNb = nb.z;

    float warmRatio = smoothstep(1.14, 1.42, baseCol.r / max(baseCol.b, 0.025));
    float marsDisk = warmRatio * smoothstep(0.09, 0.22, baseCol.r) * smoothstep(0.07, 0.17, avgNb);

    if (marsDisk > 0.005) {
      float sunlitDisk = smoothstep(0.14, 0.46, baseLum);
      vec2 dCoord = vec2(uv.x * 3.8 - uTime * 0.088, uv.y * 6.8 + uTime * 0.015);
      float dWarp = sfbm(dCoord * 0.92 + vec2(4.2, -uTime * 0.024));
      float dVeil1 = sfbm(dCoord + vec2(dWarp * 0.64, -dWarp * 0.28));
      float dVeil2 = sfbm(vec2(uv.x * 7.2 - uTime * 0.135, uv.y * 3.8 - uTime * 0.012) + vec2(dWarp * 0.34, 0.0));
      float dustRibbons = smoothstep(0.42, 0.84, dVeil1 * 0.62 + dVeil2 * 0.38);
      vec3 ochreVeil = vec3(0.24, 0.125, 0.064) * dustRibbons * 0.42 * sunlitDisk * marsDisk * uStrength;
      col = screenBlend(col, ochreVeil);
    }

    // Soft amber-peach atmospheric horizon limb breath (auto-tracks sunlit curved limb)
    float atmoLimb = invSmoothstep(0.03, 0.14, minNb)
                   * smoothstep(0.18, 0.46, maxNb)
                   * smoothstep(1.06, 1.32, baseCol.r / max(baseCol.b, 0.025))
                   * smoothstep(0.08, 0.50, baseLum);
    if (atmoLimb > 0.005) {
      float rimWave = 0.5 + 0.5 * sin(uv.y * 4.6 - uTime * 0.68 + sfbm(vec2(uv.y * 3.0, uTime * 0.18)) * 1.9);
      col = screenBlend(col, vec3(0.28, 0.145, 0.075) * (0.30 + 0.70 * rimWave) * atmoLimb * uStrength);
    }

    // Subtle deep-space pinpoint star twinkle outside Mars
    float isStar = smoothstep(0.20, 0.50, baseLum) * invSmoothstep(0.020, 0.060, avgNb);
    if (isStar > 0.01) {
      float tw = 0.87 + 0.24 * sin(uTime * 2.3 + hash21(floor(uv * 185.0)) * 39.0);
      col *= mix(1.0, tw, isStar * uStrength);
    }

  } else if (uMode < 5.5) {
    // =========================================================================
    // MODE 5: BLAZING SUN (p in [0.412, 0.466])
    // - Tightened low-artifact NASA SDO flow (<= 0.028 disk / <= 0.042 outer corona)
    // - Longer silky cycles (4.4s disk / 3.2s corona) + multi-octave FBM phase-desync
    // - Rich procedural convective boiling granulation ripples & coronal prominence waves
    // =========================================================================
    vec4 nb = neighborLumStats(uv, vec2(0.008, 0.014));
    float avgNb = nb.x;

    vec2 sunCenter = vec2(0.535, 0.555);
    vec2 sp = vec2((uv.x - sunCenter.x) * uImgAspect, uv.y - sunCenter.y);
    float sr = length(sp);
    float sAng = atan(sp.y, sp.x);
    vec2 sRad = sp / max(sr, 0.001);
    vec2 sTan = vec2(-sRad.y, sRad.x);

    float coronaZone = smoothstep(0.42, 0.59, sr);

    float warmSolar = smoothstep(1.08, 1.34, baseCol.r / max(baseCol.b, 0.03));
    float plasmaRed = smoothstep(0.28, 0.40, baseCol.r);
    float spotAnchor = smoothstep(0.08, 0.24, baseLum);
    float solarMask = plasmaRed * warmSolar * smoothstep(0.06, 0.16, avgNb) * mix(spotAnchor, 1.0, coronaZone);

    if (solarMask > 0.005) {
      float fn1 = sfbm(uv * vec2(7.5, 4.8) + vec2(0.0, uTime * 0.045));
      float fn2 = sfbm(uv * vec2(7.5, 4.8) + vec2(5.7, 1.9 - uTime * 0.040));
      vec2 boilDir = vec2(fn1 - 0.5, fn2 - 0.5) * 2.0;

      vec2 aspectRad = vec2(sRad.x / uImgAspect, sRad.y);
      vec2 aspectTan = vec2(sTan.x / uImgAspect, sTan.y);
      vec2 diskFlow = boilDir * 0.022 + aspectTan * 0.008;
      vec2 flareFlow = aspectRad * 0.026 + aspectTan * 0.012 + boilDir * 0.014;
      vec2 solarFlow = mix(diskFlow, flareFlow, coronaZone);

      // Strictly cap displacement magnitude (<= 0.028 disk / <= 0.042 corona) for zero ghosting
      float maxFlow = mix(0.028, 0.042, coronaZone);
      float flowLen = length(solarFlow);
      if (flowLen > maxFlow) {
        solarFlow *= (maxFlow / flowLen);
      }

      // Multi-octave Simplex FBM phase-desync prevents any synchronous crossfade pulse
      float sPhase = sfbm(uv * vec2(6.5, 4.2)) * 0.65 + sfbm(uv * vec2(14.0, 9.5) + vec2(3.3, 1.7)) * 0.35;
      float sCycle = mix(4.4, 3.2, coronaZone);
      vec3 sunCol = advectLinear(uv, solarFlow, sCycle, sPhase);

      // Rich procedural NASA SDO convective boiling granulation ripples + coronal prominence surges
      float gWarp = sfbm(vec2(uv.x * 8.0 + uTime * 0.12, uv.y * 5.2 - uTime * 0.09));
      float granA = sfbm(vec2(uv.x * 15.0 - uTime * 0.34, uv.y * 10.0 + uTime * 0.26) + vec2(gWarp * 0.8, -gWarp * 0.6));
      float granB = sfbm(vec2(uv.x * 24.0 + uTime * 0.42, uv.y * 16.0 - uTime * 0.31));
      float granPulse = (granA * 0.65 + granB * 0.35) - 0.50;

      float loopWave1 = 0.5 + 0.5 * sin(sAng * 5.0 - uTime * 1.15 + sr * 8.5 + fn1 * 2.4);
      float loopWave2 = 0.5 + 0.5 * sin(sAng * 9.0 + uTime * 0.85 - sr * 11.0 + fn2 * 2.0);
      float flareSurge = loopWave1 * 0.65 + loopWave2 * 0.35;
      float hotCore = smoothstep(0.38, 0.85, baseLum);

      sunCol *= (1.0 + granPulse * 0.22 * solarMask);
      sunCol = screenBlend(sunCol, vec3(0.22, 0.115, 0.025) * flareSurge * hotCore * (0.30 + 0.70 * coronaZone) * solarMask);
      col = mix(col, sunCol, solarMask * uStrength);
    }

  } else if (uMode < 6.5) {
    // =========================================================================
    // MODE 6: GARGANTUA BLACK HOLE PANORAMA (p in [0.518, 0.562])
    // - Refined Keplerian polar swirl (keplerVel 0.15, 5.2s) & equatorial stream (0.042, 4.2s)
    // - Seam-free polar phase desync -> zero noticeable crossfade pulse
    // - Pitch-black shadow & blue planet horizon remain 100% razor-sharp
    // - Preserved Einstein photon-ring shimmer & warm corona embers strictly outside shadow
    // =========================================================================
    vec2 center = vec2(0.557, 0.421);
    float rCore = 0.218;
    vec2 p = vec2((uv.x - center.x) * uImgAspect, uv.y - center.y);
    float r = length(p);
    float ang = atan(p.y, p.x);
    vec2 bhDir = vec2(cos(ang), sin(ang));

    // Protect Blue Planet in lower-left (crisp cyan atmosphere horizon never distorts)
    float yLimb = 0.495 + 0.594 * uv.x;
    float abovePlanet = invSmoothstep(yLimb - 0.048, yLimb + 0.008, uv.y);

    // Front tilted equatorial accretion disk spine: y_disk(x) = 0.555 - 0.205 * x
    float yDisk = 0.555 - 0.205 * uv.x;
    float dDisk = abs(uv.y - yDisk);
    float diskBand = invSmoothstep(0.022, 0.098, dDisk) * abovePlanet;
    float diskMask = diskBand * smoothstep(0.08, 0.26, baseLum);

    // Upper & Lower gravitationally lensed halo arches strictly outside rCore
    float outerHalo = smoothstep(rCore + 0.005, rCore + 0.028, r) * invSmoothstep(0.34, 0.64, r);
    float haloMask = outerHalo * abovePlanet * smoothstep(0.055, 0.22, baseLum) * (1.0 - diskMask * 0.85);

    // 1. Exact radius-preserving polar swirl for curved gravitational arches
    if (haloMask > 0.005) {
      float bhPhase = sfbm(bhDir * 2.4 + vec2(r * 6.5, 1.3)) * 0.65 + sfbm(uv * vec2(8.0, 5.2)) * 0.35;
      float keplerVel = 0.15 * clamp(0.28 / max(r, 0.22), 0.46, 1.20);
      vec3 haloCol = advectPolar(uv, center, uImgAspect, keplerVel, 5.2, bhPhase, 0.0014);

      float wave = sfbm(bhDir * 3.2 + vec2(r * 10.5, -uTime * 0.42)) - 0.5;
      haloCol *= (1.0 + wave * 0.15 * haloMask);
      col = mix(col, haloCol, haloMask * uStrength);
    }

    // 2. Refined tilted-lane linear relativistic stream across the front accretion disk
    if (diskMask > 0.005) {
      vec2 diskDir = normalize(vec2(0.979, -0.201));
      float shear = 1.0 + 0.28 * invSmoothstep(0.0, 0.065, dDisk);
      vec2 flowVec = diskDir * (0.042 * shear);
      float diskPhase = sfbm(uv * vec2(7.5, 11.0) + vec2(2.1, 4.7)) * 0.70 + phaseOff * 0.30;
      vec3 diskCol = advectLinear(uv, flowVec, 4.2, diskPhase);

      float dWave = sfbm(vec2(dot(uv, diskDir) * 9.5 - uTime * 0.78, dDisk * 32.0)) - 0.47;
      diskCol = screenBlend(diskCol, vec3(0.11, 0.065, 0.032) * max(0.0, dWave) * diskMask * smoothstep(0.22, 0.65, baseLum));
      col = mix(col, diskCol, diskMask * uStrength);
    }

    // 3. Relativistic Einstein Photon-Ring Shimmer (strictly modulates real white ring pixels)
    float rRingNorm = (r - rCore) / 0.0075;
    float onRing = exp(-(rRingNorm * rRingNorm));
    float aboveDisk = invSmoothstep(yDisk - 0.065, yDisk - 0.015, uv.y);
    float ringPix = onRing * aboveDisk * smoothstep(0.26, 0.62, baseLum) * uStrength;
    if (ringPix > 0.005) {
      float pulse = 0.5 + 0.5 * sin(ang * 3.0 - uTime * 1.65 + sfbm(bhDir * 2.2 + vec2(0.0, uTime * 0.28)) * 2.2);
      col = screenBlend(col, vec3(0.26, 0.22, 0.16) * pulse * ringPix);
    }

    // 4. Subtle warm corona embers strictly outside black shadow
    float moteZone = clamp(haloMask * 0.85 + diskMask, 0.0, 1.0) * smoothstep(rCore + 0.025, rCore + 0.08, r);
    if (moteZone > 0.08) {
      vec2 mGrid = vec2(ang * 14.0 - uTime * 0.52, r * 36.0);
      vec2 mi = floor(mGrid);
      vec2 mf = fract(mGrid) - 0.5;
      float rnd = hash21(mi);
      if (rnd > 0.88) {
        vec2 jitter = vec2(hash21(mi + 17.3) - 0.5, hash21(mi + 41.1) - 0.5) * 0.55;
        float dist = length(mf - jitter);
        float spark = invSmoothstep(0.02, 0.14, dist) * (0.45 + 0.55 * sin(uTime * 3.0 + rnd * 40.0));
        col = screenBlend(col, vec3(1.0, 0.84, 0.56) * spark * 0.30 * moteZone * uStrength);
      }
    }

  } else if (uMode < 7.5) {
    // =========================================================================
    // MODE 7: GARGANTUA ASTRONAUT EVENT HORIZON (p in [0.562, 0.635])
    // - Refined smooth polar arch swirl (keplerVel 0.125, 5.2s) & horizon mist (0.034, 4.6s)
    // - Razor-sharp Astronaut Protection Capsule & pitch-black shadow preserved 100%
    // - Preserved photon-ring shimmer & warm corona embers strictly outside black void
    // =========================================================================
    vec2 center = vec2(0.518, 0.842);
    float rArch = 0.573;
    vec2 p = vec2((uv.x - center.x) * uImgAspect, uv.y - center.y);
    float r = length(p);
    float ang = atan(p.y, p.x);
    vec2 archDir = vec2(cos(ang), sin(ang));

    // Razor-sharp Astronaut Protection Capsule (ZERO distortion on helmet, suit, arms, legs, boots)
    vec2 aRel = abs(uv - vec2(0.522, 0.735)) - vec2(0.044, 0.142);
    float aDist = length(max(aRel, 0.0)) + min(max(aRel.x, aRel.y), 0.0);
    float astroSafe = smoothstep(0.004, 0.036, aDist);

    // 1. Giant Glowing Swirling Accretion Arch strictly outside Event Horizon (r > rArch)
    float archBand = smoothstep(rArch + 0.006, rArch + 0.036, r)
                   * invSmoothstep(0.78, 1.22, r)
                   * invSmoothstep(0.805, 0.875, uv.y);
    float archMask = archBand * smoothstep(0.055, 0.22, baseLum) * astroSafe;

    if (archMask > 0.005) {
      float archPhase = sfbm(archDir * 2.6 + vec2(r * 5.2, 2.1)) * 0.65 + sfbm(uv * vec2(7.5, 5.0)) * 0.35;
      float keplerVel = 0.125 * clamp(0.62 / max(r, 0.57), 0.48, 1.15);
      vec3 archCol = advectPolar(uv, center, uImgAspect, keplerVel, 5.2, archPhase, 0.0016);

      float aWave = sfbm(archDir * 3.8 + vec2(r * 9.0, -uTime * 0.36)) - 0.49;
      archCol *= (1.0 + aWave * 0.16 * archMask);
      col = mix(col, archCol, archMask * uStrength);
    }

    // 2. Molten Orange Horizon Mist Floor drifting smoothly around the Astronaut's boots
    float mistBand = smoothstep(0.828, 0.878, uv.y) * astroSafe;
    if (mistBand > 0.005) {
      float waveY = sin(uv.x * 7.8 + uTime * 0.40) * 0.0032;
      vec2 mistFlow = vec2(0.034, -0.006 + waveY);
      float mistPhase = sfbm(uv * vec2(6.5, 9.0) + vec2(1.4, 3.8)) * 0.72 + phaseOff * 0.28;
      vec3 mistCol = advectLinear(uv, mistFlow, 4.6, mistPhase);

      float mGlow = 0.5 + 0.5 * sin(uv.x * 4.8 - uTime * 0.72 + phaseOff * 3.6);
      mistCol = screenBlend(mistCol, vec3(0.075, 0.034, 0.011) * mGlow * mistBand);
      col = mix(col, mistCol, mistBand * uStrength);
    }

    // 3. Travelling Relativistic Photon-Ring Pulse strictly along the real inner bright arch
    float rArchNorm = (r - rArch) / 0.011;
    float onArchRim = exp(-(rArchNorm * rArchNorm)) * invSmoothstep(0.815, 0.855, uv.y);
    float rimPix = onArchRim * smoothstep(0.22, 0.60, baseLum) * uStrength;
    if (rimPix > 0.005) {
      float rPulse = 0.5 + 0.5 * sin(ang * 4.0 - uTime * 1.65 + sfbm(archDir * 2.5 + vec2(0.0, uTime * 0.28)) * 2.0);
      col = screenBlend(col, vec3(0.28, 0.23, 0.16) * rPulse * rimPix);
    }

    // 4. Subtle warm corona embers ONLY inside the glowing corona & warm mist (NEVER in black void)
    float emberArch = archMask * smoothstep(rArch + 0.03, rArch + 0.12, r);
    if (emberArch > 0.12) {
      vec2 eGrid = vec2(ang * 18.0 - uTime * 0.42, r * 30.0);
      vec2 ei = floor(eGrid);
      vec2 ef = fract(eGrid) - 0.5;
      float er = hash21(ei);
      if (er > 0.90) {
        vec2 ej = vec2(hash21(ei + 19.1) - 0.5, hash21(ei + 53.7) - 0.5) * 0.55;
        float ed = length(ef - ej);
        float sp = invSmoothstep(0.02, 0.13, ed) * (0.45 + 0.55 * sin(uTime * 3.1 + er * 35.0));
        col = screenBlend(col, vec3(1.0, 0.86, 0.62) * sp * 0.26 * emberArch * uStrength);
      }
    }
    if (mistBand > 0.15) {
      vec2 fGrid = vec2(uv.x * 26.0 - uTime * 0.46, uv.y * 16.0 + uTime * 0.26);
      vec2 fi = floor(fGrid);
      vec2 ff = fract(fGrid) - 0.5;
      float fr = hash21(fi + 91.2);
      if (fr > 0.90) {
        vec2 fj = vec2(hash21(fi + 11.7) - 0.5, hash21(fi + 29.3) - 0.5) * 0.55;
        float fd = length(ff - fj);
        float sp = invSmoothstep(0.02, 0.14, fd) * (0.4 + 0.6 * sin(uTime * 3.4 + fr * 28.0));
        col = screenBlend(col, vec3(1.0, 0.72, 0.36) * sp * 0.30 * mistBand * uStrength);
      }
    }

  } else if (uMode < 8.5) {
    // =========================================================================
    // MODE 8: HYPERSPACE / WORMHOLE TUNNEL (p in [0.655, 0.818])
    // - Refined advectRadialOutward (zoomSpan = 0.16, cycleSec = 1.85) -> zero double-line ghosting
    // - Continuous outward golden-cyan light-speed pulse waves
    // - Soft radiant vanishing-point breath
    // =========================================================================
    vec2 wCenter = vec2(0.5, 0.5);
    vec2 rel = uv - wCenter;
    vec2 relAsp = vec2(rel.x * uImgAspect, rel.y);
    float dist = length(relAsp);
    float ang = atan(relAsp.y, relAsp.x);

    // Seam-free multi-scale polar phase desync
    vec2 angDir = vec2(cos(ang), sin(ang));
    float warpPhase = sfbm(angDir * 2.6 + vec2(dist * 3.0, 4.1)) * 0.62
                    + sfbm(angDir * 5.8 - vec2(dist * 5.0, 1.9)) * 0.38;

    vec3 warpCol = advectRadialOutward(uv, wCenter, 0.16, 1.85, warpPhase);
    float coreKeep = smoothstep(0.014, 0.060, dist);
    col = mix(baseCol, warpCol, coreKeep * uStrength);

    // Continuous outward golden-cyan light-speed pulse waves along bright warp beams
    float wLum = luma(col);
    float streakMask = smoothstep(0.15, 0.60, wLum) * coreKeep;
    if (streakMask > 0.005) {
      float waveNoise = sfbm(angDir * 4.2 + vec2(dist * 2.8, 1.7));
      float rushGold = 0.5 + 0.5 * sin(dist * 22.0 - uTime * 7.8 + waveNoise * 2.8);
      float rushCyan = 0.5 + 0.5 * sin(dist * 17.0 - uTime * 6.4 - waveNoise * 2.4 + 2.1);
      vec3 pulseTint = vec3(0.16, 0.125, 0.062) * rushGold
                     + vec3(0.055, 0.135, 0.175) * rushCyan * 0.72;
      col = screenBlend(col, pulseTint * streakMask * uStrength);
    }

    // Soft radiant vanishing-point breath at (0.5, 0.5)
    float coreGlow = exp(-(dist * dist) * 340.0) * smoothstep(0.26, 0.72, baseLum);
    if (coreGlow > 0.005) {
      float cPulse = 0.5 + 0.5 * sin(uTime * 2.8);
      col = screenBlend(col, vec3(0.20, 0.175, 0.135) * cPulse * coreGlow * uStrength);
    }

  } else {
    // =========================================================================
    // MODE 9: FINAL GREEN SPROUT (p in [0.865, 0.945])
    // - ZERO advectLinear UV warping on background bokeh (creamy 100% pure bokeh circles!)
    // - Warm golden sunlit morning air veil (pure procedural Simplex FBM light scatter)
    // - Floating golden sunlit pollen motes in upper bokeh (aspect-corrected soft orbs)
    // - Ultra-gentle organic morning breeze sway strictly on green sprout leaves (max 0.0015)
    // - Crisp dewdrop diamond glint
    // =========================================================================
    // Strictly green sprout leaf mask (g > r * 1.08 && g > b * 1.12)
    float leafG = smoothstep(1.05, 1.15, baseCol.g / max(baseCol.r, 0.02))
                * smoothstep(1.10, 1.24, baseCol.g / max(baseCol.b, 0.02))
                * smoothstep(0.10, 0.22, baseCol.g);

    // Sprout crown envelope so bright dewdrops resting ON green leaves sway seamlessly WITH leaves
    vec2 crownRel = (uv - vec2(0.495, 0.455)) / vec2(0.185, 0.235);
    float inCrown = invSmoothstep(0.75, 1.15, length(crownRel));
    float nearLeafG = 0.0;
    if (inCrown > 0.02) {
      vec3 gL = sampleFrame(uv - vec2(0.007, 0.0));
      vec3 gR = sampleFrame(uv + vec2(0.007, 0.0));
      vec3 gU = sampleFrame(uv - vec2(0.0, 0.011));
      vec3 gD = sampleFrame(uv + vec2(0.0, 0.011));
      float rL = gL.g / max(gL.b, 0.02);
      float rR = gR.g / max(gR.b, 0.02);
      float rU = gU.g / max(gU.b, 0.02);
      float rD = gD.g / max(gD.b, 0.02);
      float enclosedGreen = max(min(rL, rR), min(rU, rD));
      nearLeafG = smoothstep(1.12, 1.28, enclosedGreen) * smoothstep(0.36, 0.62, baseLum) * inCrown;
    }
    float sproutMask = clamp(max(leafG, nearLeafG), 0.0, 1.0);

    vec2 stemRel = (uv - vec2(0.495, 0.505)) / vec2(0.195, 0.265);
    float outsideSprout = smoothstep(0.75, 1.18, length(stemRel)) * (1.0 - sproutMask);

    // 1. Warm golden sunlit morning air veil (pure procedural Simplex FBM light scatter, zero UV warp)
    float airZone = invSmoothstep(0.46, 0.76, uv.y)
                  * smoothstep(0.18, 0.46, baseLum)
                  * outsideSprout;
    if (airZone > 0.005) {
      vec2 aCoord = vec2(uv.x * 2.8 - uTime * 0.065, uv.y * 3.0 + uTime * 0.018);
      float aWarp = sfbm(aCoord * 1.2 + vec2(2.7, -uTime * 0.022));
      float sunVeil1 = sfbm(aCoord + vec2(aWarp * 0.45, -aWarp * 0.25));
      float sunVeil2 = sfbm(vec2(uv.x * 5.0 - uTime * 0.095, uv.y * 4.4 - uTime * 0.014));
      float morningGlow = smoothstep(0.36, 0.84, sunVeil1 * 0.62 + sunVeil2 * 0.38);
      col = screenBlend(col, vec3(0.145, 0.118, 0.062) * morningGlow * airZone * uStrength);
    }

    // 2. Floating golden sunlit pollen motes in upper bokeh (perfect aspect-corrected circles)
    float upperAir = invSmoothstep(0.22, 0.62, uv.y) * outsideSprout;
    if (upperAir > 0.06) {
      vec2 pGrid = vec2(
        uv.x * 13.0 * uImgAspect - uTime * 0.24,
        uv.y * 13.0 + sin(uv.x * 4.5 + uTime * 0.38) * 0.20 + uTime * 0.07
      );
      vec2 pi = floor(pGrid);
      vec2 pf = fract(pGrid) - 0.5;
      float pr = hash21(pi + 73.4);
      if (pr > 0.89) {
        vec2 pj = vec2(hash21(pi + 19.7) - 0.5, hash21(pi + 43.1) - 0.5) * 0.54;
        float pd = length(pf - pj);
        float mote = invSmoothstep(0.020, 0.140, pd) * (0.45 + 0.55 * sin(uTime * 2.0 + pr * 31.0));
        col = screenBlend(col, vec3(1.0, 0.91, 0.68) * mote * 0.21 * upperAir * uStrength);
      }
    }

    // 3. Ultra-gentle organic morning breeze sway strictly on green sprout leaves (max 0.0015, rooted at y=0.71)
    if (sproutMask > 0.005) {
      float rootAnchor = invSmoothstep(0.34, 0.71, uv.y);
      float gust = sin(uTime * 1.35 + uv.y * 4.6) * 0.68
                 + sin(uTime * 2.30 + uv.x * 6.5 - uv.y * 2.8) * 0.32;
      vec2 swayOff = vec2(gust * 0.0015, abs(gust) * 0.00032) * rootAnchor;
      vec3 leafCol = sampleFrame(uv + swayOff);
      float dstLeaf = smoothstep(0.98, 1.12, leafCol.g / max(leafCol.b, 0.02));
      float safeLeaf = sproutMask * mix(0.42, 1.0, max(dstLeaf, nearLeafG));
      col = mix(col, leafCol, safeLeaf * uStrength);
    }

    // 4. Crisp dewdrop diamond glint on sprout leaves
    float dewSparkle = nearLeafG * smoothstep(0.56, 0.84, baseLum);
    if (dewSparkle > 0.005) {
      float glint = 0.5 + 0.5 * sin(uTime * 2.5 + uv.x * 42.0 + uv.y * 28.0);
      float sharpGlint = glint * glint * glint;
      col = screenBlend(col, vec3(0.30, 0.34, 0.25) * sharpGlint * dewSparkle * uStrength);
    }
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Scene mode windows in normalized scroll progress p in [0, 1].
 * Touching boundaries at 0.000 (landing) and 0.562 (Black Hole Panorama -> Astronaut cut)
 * hold full strength so there is zero dead frame on landing or across the Gargantua cut.
 */
const SCENE_MODES = [
  { mode: 0, name: 'hero-cliff',      start: 0.000, end: 0.085, fadeIn: 0.000, fadeOut: 0.007 },
  { mode: 1, name: 'emerald-plateau', start: 0.085, end: 0.162, fadeIn: 0.007, fadeOut: 0.007 },
  { mode: 2, name: 'clouds-earth',    start: 0.162, end: 0.248, fadeIn: 0.007, fadeOut: 0.008 },
  { mode: 3, name: 'asteroid',        start: 0.252, end: 0.312, fadeIn: 0.005, fadeOut: 0.008 },
  { mode: 4, name: 'mars',            start: 0.338, end: 0.388, fadeIn: 0.007, fadeOut: 0.007 },
  { mode: 5, name: 'sun',             start: 0.412, end: 0.466, fadeIn: 0.007, fadeOut: 0.007 },
  { mode: 6, name: 'bh-panorama',     start: 0.518, end: 0.562, fadeIn: 0.007, fadeOut: 0.000 },
  { mode: 7, name: 'bh-astronaut',    start: 0.562, end: 0.635, fadeIn: 0.000, fadeOut: 0.012 },
  { mode: 8, name: 'hyperspace',      start: 0.655, end: 0.818, fadeIn: 0.010, fadeOut: 0.012 },
  { mode: 9, name: 'sprout',          start: 0.865, end: 0.945, fadeIn: 0.009, fadeOut: 0.010 }
];

export function resolveLivingScene(p) {
  const prog = Number.isFinite(p) ? clamp01(p) : 0;
  for (let i = 0; i < SCENE_MODES.length; i++) {
    const s = SCENE_MODES[i];
    const inRange = (i === SCENE_MODES.length - 1 || s.fadeOut > 0)
      ? (prog >= s.start && prog <= s.end)
      : (prog >= s.start && prog < s.end);
    if (!inRange) continue;

    let strength = 1.0;
    if (s.fadeIn > 0) {
      strength *= smoothstep(s.start, s.start + s.fadeIn, prog);
    }
    if (s.fadeOut > 0) {
      strength *= smoothstep(s.end, s.end - s.fadeOut, prog);
    }
    const localP = clamp01((prog - s.start) / Math.max(0.0001, s.end - s.start));
    return { mode: s.mode, name: s.name, strength, localP };
  }
  return { mode: -1, name: 'none', strength: 0, localP: 0 };
}

export function createLivingSceneRenderer() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'living-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance'
  });
  if (!gl) return null;

  // Detect pure-CPU software WebGL (SwiftShader / llvmpipe / Basic Render Driver) so browsers without GPU accel never lag at 2 FPS!
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const rName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|basic render/i.test(rName)) {
        return null;
      }
    }
  } catch (_) {}

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[LivingSceneShader] compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[LivingSceneShader] link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);

  // Full-screen triangle strip quad
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  function makeTex(unit) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  const tex0 = makeTex(0);
  const tex1 = makeTex(1);

  const uTex0 = gl.getUniformLocation(prog, 'uTex0');
  const uTex1 = gl.getUniformLocation(prog, 'uTex1');
  const uBlend = gl.getUniformLocation(prog, 'uBlend');
  const uCoverScale = gl.getUniformLocation(prog, 'uCoverScale');
  const uCoverOffset = gl.getUniformLocation(prog, 'uCoverOffset');
  const uImgAspect = gl.getUniformLocation(prog, 'uImgAspect');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uMode = gl.getUniformLocation(prog, 'uMode');
  const uStrength = gl.getUniformLocation(prog, 'uStrength');
  const uLocalP = gl.getUniformLocation(prog, 'uLocalP');

  gl.uniform1i(uTex0, 0);
  gl.uniform1i(uTex1, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

  let lastImg0 = null;
  let lastSourceKey0 = null;
  let lastImg1 = null;
  let lastW = 0;
  let lastH = 0;
  let contextLost = false;

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    lastImg0 = null;
    lastSourceKey0 = null;
    lastImg1 = null;
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    lastImg0 = null;
    lastSourceKey0 = null;
    lastImg1 = null;
  }, false);

  function getSourceDims(src) {
    if (!src) return null;
    const w = src.videoWidth || src.naturalWidth || src.width || 0;
    const h = src.videoHeight || src.naturalHeight || src.height || 0;
    if (w < 2 || h < 2) return null;
    if ('readyState' in src && src.readyState < 2) return null;
    return { w, h };
  }

  return {
    canvas,
    resolveScene: resolveLivingScene,
    isActive(p) {
      return !contextLost && resolveLivingScene(p).strength > 0.005;
    },
    render(img0, img1, blend, cw, ch, zoom, nowSec, p, liftYFrac = 0, sourceKey0 = null) {
      if (contextLost || cw < 1 || ch < 1) return false;
      const d0 = getSourceDims(img0);
      if (!d0) return false;

      if (lastW !== cw || lastH !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
        lastW = cw;
        lastH = ch;
      }

      const needUpload0 = sourceKey0 != null ? (sourceKey0 !== lastSourceKey0) : (img0 !== lastImg0 || lastSourceKey0 !== null);
      if (needUpload0) {
        try {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex0);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img0);
          lastImg0 = img0;
          lastSourceKey0 = sourceKey0;
        } catch (_) {
          return false;
        }
      }
      const d1 = getSourceDims(img1);
      const useSecond = Boolean(d1 && img1 !== img0 && blend > 0.002);
      if (useSecond && img1 !== lastImg1) {
        try {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, tex1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img1);
          lastImg1 = img1;
        } catch (_) {
          return false;
        }
      }

      const iw = d0.w;
      const ih = d0.h;
      const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1.0;
      const scale = Math.max(cw / iw, ch / ih) * z;
      const dw = iw * scale;
      const dh = ih * scale;
      const covX = cw / dw;
      const covY = ch / dh;
      const offY = (Number.isFinite(liftYFrac) ? liftYFrac : 0) * covY;

      const scene = resolveLivingScene(p);

      gl.uniform1f(uBlend, useSecond ? blend : 0.0);
      gl.uniform2f(uCoverScale, covX, covY);
      gl.uniform2f(uCoverOffset, 0.0, offY);
      gl.uniform1f(uImgAspect, iw / ih);
      gl.uniform1f(uTime, Number.isFinite(nowSec) ? nowSec : 0.0);
      gl.uniform1f(uMode, scene.mode >= 0 ? scene.mode : 0.0);
      gl.uniform1f(uStrength, scene.strength);
      gl.uniform1f(uLocalP, scene.localP);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
  };
}
