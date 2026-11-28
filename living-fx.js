/* ==========================================================================
   TG @site7770 · Space Portfolio v5 - Custom Cursor & Living FX Engine
   Exclusively owns:
   1. Custom Animated 3D Holographic Space-Probe Cursor (Desktop pointer: fine)
      - Static -26deg 3D-shaded faceted crystal arrowhead + reactive thruster
      - Spring-damped (k = 14) 36px chromatic orbital ring + 4 micro-ticks
      - Magnetic locking brackets on interactive targets + click shockwave
      - Flower Valley ion-sparkle wake on #fxCanvas
   2. Alive Card 3D Physics (.alive-card & .alive-group across all chapters)
      - Silky cursor-follow 3D perspective tilt (--tilt-x, --tilt-y, --mx, --my)
      - Living hover micro-quiver + directional perimeter border spark emitter
      - Sibling dim, subtle blur & physical directional recoil (--recoil-x/y)
   3. Subtle Chapter-Matched Ambient Atmosphere (#fxCanvas) & Hero Hover Burst
      - Ultra-delicate sunlit emerald pollen motes in island air (zero water streaks)
      - Chapter-matched ambient particles (zero yellow dust in Black Hole & Plunge)
   ========================================================================== */

const MAX_SPARKS = 260;
const MAX_SHOCKWAVES = 8;
const STATIC_ARROW_ANGLE = -26;

const THEME_PALETTES = {
  moss: {
    hex: '#c6f35c',
    hex2: '#7ef5c4',
    rgb: '198,243,92',
    sparks: ['198,243,92', '234,255,168', '126,245,196', '255,232,148']
  },
  orbit: {
    hex: '#7ee3ff',
    hex2: '#8b9cff',
    rgb: '126,227,255',
    sparks: ['126,227,255', '174,244,255', '138,156,255', '242,252,255']
  },
  mars: {
    hex: '#ff8e5e',
    hex2: '#ffd084',
    rgb: '255,142,94',
    sparks: ['255,148,76', '255,204,116', '255,102,52', '255,232,178']
  },
  gold: {
    hex: '#f5b759',
    hex2: '#ffe79e',
    rgb: '245,183,89',
    sparks: ['255,212,108', '255,166,56', '255,244,194', '245,183,89']
  },
  hyper: {
    hex: '#d29bff',
    hex2: '#ffd078',
    rgb: '210,155,255',
    sparks: ['198,136,255', '255,210,114', '142,178,255', '255,164,232']
  },
  sprout: {
    hex: '#9ef76b',
    hex2: '#5ef2b8',
    rgb: '158,247,107',
    sparks: ['158,247,107', '224,255,164', '98,246,192', '255,236,154']
  }
};

const INTERACTIVE_SELECTOR = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  '[role="button"]',
  '[role="slider"]',
  '.alive-card',
  '.tick-ruler',
  '.scenic-toggle',
  '.markup-slider-wrap',
  '.rico-dial',
  '.w06-item',
  '.world-pin',
  '.hz-tab',
  '.horizon-edge'
].join(', ');

const DRAG_SELECTOR = '.tick-ruler, .markup-slider-wrap, .rico-dial, input[type="range"], [role="slider"]';
const MAGNETIC_SELECTOR = 'button, .scenic-toggle, .prism-btn, .prism-cta, .nav-link, .rail-dot, .w06-item, .world-pin, .hz-tab, .horizon-edge';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function shortestAngleDelta(current, target) {
  return ((target - current + 540) % 360) - 180;
}

function normalizeRgb(input, fallback = '198,243,92') {
  if (!input || typeof input !== 'string') return fallback;
  const s = input.trim();
  if (/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(s)) {
    return s.replace(/\s+/g, '');
  }
  const rgbMatch = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return `${rgbMatch[1]},${rgbMatch[2]},${rgbMatch[3]}`;
  }
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    const n = parseInt(hex, 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }
  return fallback;
}

function resolveThemeKey(rawTheme, smoothProgress) {
  const t = String(rawTheme || '').toLowerCase();
  if (t === 'hyper' || t === 'warp') return 'hyper';
  if (t === 'gold' && smoothProgress >= 0.65 && smoothProgress < 0.83) return 'hyper';
  if (t === 'island') return 'moss';
  if (t === 'asteroid') return 'orbit';
  if (t === 'sun' || t === 'blackhole') return 'gold';
  if (THEME_PALETTES[t]) return t;
  if (smoothProgress < 0.16) return 'moss';
  if (smoothProgress < 0.31) return 'orbit';
  if (smoothProgress < 0.392) return 'mars';
  if (smoothProgress < 0.65) return 'gold';
  if (smoothProgress < 0.83) return 'hyper';
  if (smoothProgress < 0.945) return 'sprout';
  return 'gold';
}

function resolveCardPalette(card, fallbackThemeKey) {
  if (!card) return THEME_PALETTES[fallbackThemeKey] || THEME_PALETTES.moss;
  const explicit = card.dataset && card.dataset.sparkTheme;
  if (explicit && THEME_PALETTES[explicit]) return THEME_PALETTES[explicit];
  const cl = card.classList;
  if (cl.contains('tile-cyan') || card.closest('#sceneAsteroid')) return THEME_PALETTES.orbit;
  if (cl.contains('tile-mars') || card.closest('#sceneMars')) return THEME_PALETTES.mars;
  if (cl.contains('warp-mono') || cl.contains('warp-card') || card.closest('#sceneWarp')) return THEME_PALETTES.hyper;
  if (cl.contains('tablet3d-wrap') || cl.contains('monolith-3d') || card.closest('#sceneSun') || card.closest('#sceneBlackhole')) {
    return THEME_PALETTES.gold;
  }
  if (card.closest('#sceneSprout')) return THEME_PALETTES.sprout;
  return THEME_PALETTES[fallbackThemeKey] || THEME_PALETTES.moss;
}

function injectLivingStyles() {
  if (typeof document === 'undefined' || document.getElementById('living-fx-styles')) return;
  const style = document.createElement('style');
  style.id = 'living-fx-styles';
  style.textContent = `
/* === Custom 3D Holographic Space-Probe Cursor (Desktop pointer: fine) === */
body.has-custom-cursor,
body.has-custom-cursor * {
  cursor: none !important;
}

#spaceCursor {
  --sc-accent: #c6f35c;
  --sc-accent-2: #7ef5c4;
  --sc-accent-rgb: 198, 243, 92;
  position: fixed;
  inset: 0;
  z-index: 99999;
  pointer-events: none;
  overflow: hidden;
  opacity: 0;
  transition: opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  contain: layout style;
}
#spaceCursor.is-visible {
  opacity: 1;
}
#spaceCursor[data-mode="hidden"],
#spaceCursor[data-mode="none"] {
  opacity: 0 !important;
}

/* Outer Spring-Damped 36px Chromatic Orbital Energy Ring */
.sc-orbit {
  position: fixed;
  top: 0;
  left: 0;
  width: 36px;
  height: 36px;
  margin-left: -18px;
  margin-top: -18px;
  will-change: transform;
  pointer-events: none;
}

.sc-orbit-visual {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  transition: transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), filter 0.35s ease;
  filter: drop-shadow(0 0 8px rgba(var(--sc-accent-rgb), 0.52));
}

.sc-ring-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
  animation: scOrbitSpin 10s linear infinite;
}

.sc-ring-stop-a {
  stop-color: var(--sc-accent);
  transition: stop-color 0.45s ease;
}
.sc-ring-stop-b {
  stop-color: var(--sc-accent-2);
  transition: stop-color 0.45s ease;
}
.sc-tick {
  stroke: var(--sc-accent);
  transition: stroke 0.45s ease, opacity 0.22s ease;
}

/* Luminous Locking Brackets (morph open on interactive hover) */
.sc-brackets {
  position: absolute;
  inset: -4px;
  opacity: 0;
  transform: scale(0.68) rotate(-18deg);
  transition:
    opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.34s cubic-bezier(0.16, 1, 0.3, 1),
    inset 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}
.sc-brk {
  position: absolute;
  width: 9px;
  height: 9px;
  border-color: var(--sc-accent);
  border-style: solid;
  border-width: 0;
  filter: drop-shadow(0 0 6px rgba(var(--sc-accent-rgb), 0.92));
  transition: border-color 0.4s ease, width 0.26s ease, height 0.26s ease;
}
.sc-brk-tl { top: 0; left: 0; border-top-width: 1.7px; border-left-width: 1.7px; border-top-left-radius: 3px; }
.sc-brk-tr { top: 0; right: 0; border-top-width: 1.7px; border-right-width: 1.7px; border-top-right-radius: 3px; }
.sc-brk-bl { bottom: 0; left: 0; border-bottom-width: 1.7px; border-left-width: 1.7px; border-bottom-left-radius: 3px; }
.sc-brk-br { bottom: 0; right: 0; border-bottom-width: 1.7px; border-right-width: 1.7px; border-bottom-right-radius: 3px; }

/* Bidirectional Drag Chevrons for Tick-Rulers & Sliders */
.sc-drag-glyphs {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
  opacity: 0;
  transform: scaleX(0.5);
  color: var(--sc-accent);
  font: 700 12px/1 'JetBrains Mono', ui-monospace, monospace;
  text-shadow: 0 0 10px rgba(var(--sc-accent-rgb), 0.95);
  transition: opacity 0.2s ease, transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), color 0.4s ease;
}

/* Mode Morph States */
#spaceCursor[data-mode="pointer"] .sc-orbit-visual,
#spaceCursor[data-mode="hover"] .sc-orbit-visual,
#spaceCursor[data-mode="interactive"] .sc-orbit-visual,
#spaceCursor[data-mode="link"] .sc-orbit-visual,
#spaceCursor[data-mode="cta"] .sc-orbit-visual {
  transform: scale(1.44);
  filter: drop-shadow(0 0 14px rgba(var(--sc-accent-rgb), 0.85));
}
#spaceCursor[data-mode="pointer"] .sc-brackets,
#spaceCursor[data-mode="hover"] .sc-brackets,
#spaceCursor[data-mode="interactive"] .sc-brackets,
#spaceCursor[data-mode="link"] .sc-brackets,
#spaceCursor[data-mode="cta"] .sc-brackets {
  opacity: 1;
  transform: scale(1) rotate(0deg);
}
#spaceCursor[data-mode="pointer"] .sc-ring-svg,
#spaceCursor[data-mode="link"] .sc-ring-svg,
#spaceCursor[data-mode="cta"] .sc-ring-svg {
  opacity: 0.48;
}

#spaceCursor[data-mode="card"] .sc-orbit-visual {
  transform: scale(1.66);
  filter: drop-shadow(0 0 18px rgba(var(--sc-accent-rgb), 0.92));
}
#spaceCursor[data-mode="card"] .sc-brackets {
  inset: -6px;
  opacity: 1;
  transform: scale(1) rotate(0deg);
}
#spaceCursor[data-mode="card"] .sc-brk {
  width: 11px;
  height: 11px;
}
#spaceCursor[data-mode="card"] .sc-ring-svg {
  opacity: 0.36;
}

#spaceCursor[data-mode="drag"] .sc-orbit-visual,
#spaceCursor[data-mode="grab"] .sc-orbit-visual,
#spaceCursor[data-mode="slider"] .sc-orbit-visual {
  transform: scale(1.52, 1.15);
  filter: drop-shadow(0 0 14px rgba(var(--sc-accent-rgb), 0.88));
}
#spaceCursor[data-mode="drag"] .sc-drag-glyphs,
#spaceCursor[data-mode="grab"] .sc-drag-glyphs,
#spaceCursor[data-mode="slider"] .sc-drag-glyphs,
#spaceCursor[data-mode="drag-active"] .sc-drag-glyphs,
#spaceCursor[data-mode="grabbing"] .sc-drag-glyphs {
  opacity: 1;
  transform: scaleX(1.38);
}
#spaceCursor[data-mode="drag-active"] .sc-orbit-visual,
#spaceCursor[data-mode="grabbing"] .sc-orbit-visual {
  transform: scale(1.22, 0.94);
}

/* Sharp Click Contraction + Shockwave */
#spaceCursor.is-down .sc-orbit-visual {
  transform: scale(0.64) !important;
  transition-duration: 0.08s;
}

.sc-ripple {
  position: fixed;
  top: 0;
  left: 0;
  width: 18px;
  height: 18px;
  margin-left: -9px;
  margin-top: -9px;
  border-radius: 50%;
  border: 1.6px solid var(--sc-accent);
  box-shadow: 0 0 16px rgba(var(--sc-accent-rgb), 0.85), inset 0 0 8px rgba(var(--sc-accent-rgb), 0.45);
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
}
.sc-ripple.is-firing-a {
  animation: scClickWaveA 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.sc-ripple.is-firing-b {
  animation: scClickWaveB 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

/* Inner 3D-Shaded Faceted Crystal Space-Probe Arrowhead */
.sc-probe {
  position: fixed;
  top: 0;
  left: 0;
  width: 30px;
  height: 36px;
  margin-left: -15px;
  margin-top: -2px;
  transform-origin: 15px 2px;
  will-change: transform;
  pointer-events: none;
  filter:
    drop-shadow(0 2px 6px rgba(0, 0, 0, 0.72))
    drop-shadow(0 0 10px rgba(var(--sc-accent-rgb), 0.62));
}
.sc-probe-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
  display: block;
}
.sc-probe-thruster {
  transform-origin: 15px 22px;
  will-change: transform, opacity;
}

@keyframes scOrbitSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes scClickWaveA {
  0% {
    opacity: 0.95;
    transform: translate3d(var(--rx), var(--ry), 0) scale(0.55);
  }
  100% {
    opacity: 0;
    transform: translate3d(var(--rx), var(--ry), 0) scale(4.2);
  }
}

@keyframes scClickWaveB {
  0% {
    opacity: 0.95;
    transform: translate3d(var(--rx), var(--ry), 0) scale(0.55);
  }
  100% {
    opacity: 0;
    transform: translate3d(var(--rx), var(--ry), 0) scale(4.2);
  }
}

/* === Zero-Specificity Fallback Physics for .alive-card & .alive-group === */
:where(.alive-card) {
  --tilt-x: 0deg;
  --tilt-y: 0deg;
  --mx: 50%;
  --my: 50%;
  --recoil-x: 0px;
  --recoil-y: 0px;
  transform-style: preserve-3d;
  will-change: transform, opacity, filter;
  transition:
    transform 0.34s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.32s ease;
}
:where(.alive-card.is-hovered) {
  z-index: 8;
  transform: perspective(1050px) translate3d(0, -4px, 24px) rotateX(var(--tilt-x)) rotateY(var(--tilt-y)) scale(1.028);
  transition:
    transform 0.08s linear,
    opacity 0.28s ease,
    filter 0.28s ease,
    box-shadow 0.28s ease;
}
:where(.alive-group.has-hover .alive-card:not(.is-hovered)) {
  opacity: 0.42;
  filter: blur(1.1px) saturate(0.76);
  transform: translate3d(var(--recoil-x), var(--recoil-y), -14px) scale(0.968);
}
`;
  document.head.prepend(style);
}

/**
 * Initialize Space Portfolio v5 Custom Cursor & Living FX Engine.
 * @param {object} config
 * @param {HTMLCanvasElement|null} [config.fxCanvas]
 * @param {HTMLCanvasElement|null} [config.heroFxCanvas]
 * @param {HTMLElement|null} [config.heroLivingWord]
 * @param {() => { smoothProgress?: number, isHorizonOpen?: boolean, theme?: string, heroHoverLevel?: number, cinemaMode?: boolean, coverRect?: { dx: number, dy: number, dw: number, dh: number } }} [config.getState]
 * @returns {{ renderFX(dt: number, nowSec: number): void, emitBurst(x: number, y: number, rgbStr?: string, count?: number): void, setCursorMode(mode: string): void }}
 */
export function initLivingFX({ fxCanvas, heroFxCanvas, heroLivingWord, getState } = {}) {
  const hasDOM = typeof window !== 'undefined' && typeof document !== 'undefined';

  if (!hasDOM) {
    return {
      renderFX() {},
      emitBurst() {},
      setCursorMode() {}
    };
  }

  injectLivingStyles();

  const resolvedFxCanvas =
    fxCanvas || document.getElementById('fxCanvas') || document.getElementById('ambientCanvas');
  const resolvedHeroFxCanvas =
    heroFxCanvas || document.getElementById('heroTextFxCanvas') || document.getElementById('heroFxCanvas');
  const resolvedHeroWord =
    heroLivingWord || document.getElementById('heroLivingWord');
  const readState = typeof getState === 'function' ? getState : () => ({});

  const fxCtx = resolvedFxCanvas ? resolvedFxCanvas.getContext('2d') : null;
  const heroFxCtx = resolvedHeroFxCanvas ? resolvedHeroFxCanvas.getContext('2d') : null;

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Viewport cache
  let vw = window.innerWidth || 1440;
  let vh = window.innerHeight || 810;

  // Pointer telemetry
  let pointerX = vw * 0.5;
  let pointerY = vh * 0.5;
  let pointerSeen = false;
  let pointerVx = 0;
  let pointerVy = 0;
  let lastPointerMoveTs = 0;
  let lastWakeTs = 0;
  let lastWakeX = pointerX;
  let lastWakeY = pointerY;

  // Theme cache
  let activeThemeKey = 'moss';

  // ========================================================================
  // 1. PRE-ALLOCATED 260-PARTICLE SPARK & FLOWER-VALLEY ENGINE (ZERO GC)
  // ========================================================================
  const sparkPool = Array.from({ length: MAX_SPARKS }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    drag: 0.94,
    gravity: 0,
    r: 2,
    life: 0,
    maxLife: 1,
    decay: 1.2,
    rot: 0,
    vRot: 0,
    rgb: '198,243,92',
    kind: 0, // 0 = bokeh orb, 1 = 4-point Flower Valley star, 2 = directional border streak
    phase: 0
  }));
  let sparkCursor = 0;

  const shockwaves = Array.from({ length: MAX_SHOCKWAVES }, () => ({
    x: 0,
    y: 0,
    r: 6,
    maxR: 64,
    life: 0,
    rgb: '198,243,92'
  }));
  let shockCursor = 0;

  function allocateSparkSlot() {
    for (let k = 0; k < MAX_SPARKS; k++) {
      const idx = (sparkCursor + k) % MAX_SPARKS;
      if (sparkPool[idx].life <= 0) {
        sparkCursor = (idx + 1) % MAX_SPARKS;
        return sparkPool[idx];
      }
    }
    // Pool at hard cap (260): recycle the lowest-life particle cleanly
    let lowestIdx = 0;
    let lowestLife = sparkPool[0].life;
    for (let i = 1; i < MAX_SPARKS; i++) {
      if (sparkPool[i].life < lowestLife) {
        lowestLife = sparkPool[i].life;
        lowestIdx = i;
      }
    }
    sparkCursor = (lowestIdx + 1) % MAX_SPARKS;
    return sparkPool[lowestIdx];
  }

  function spawnSpark(x, y, vx, vy, r, decay, rgb, kind = 0, drag = 0.93, gravity = -12) {
    const sp = allocateSparkSlot();
    sp.x = x;
    sp.y = y;
    sp.vx = vx;
    sp.vy = vy;
    sp.drag = drag;
    sp.gravity = gravity;
    sp.r = r;
    sp.life = 1;
    sp.maxLife = 1;
    sp.decay = decay;
    sp.rot = Math.random() * Math.PI * 2;
    sp.vRot = (Math.random() - 0.5) * 3.8;
    sp.rgb = rgb;
    sp.kind = kind;
    sp.phase = Math.random() * Math.PI * 2;
  }

  function spawnShockwave(x, y, rgb, maxR = 66) {
    const sw = shockwaves[shockCursor];
    shockCursor = (shockCursor + 1) % MAX_SHOCKWAVES;
    sw.x = x;
    sw.y = y;
    sw.r = 7;
    sw.maxR = maxR;
    sw.life = 1;
    sw.rgb = rgb;
  }

  function emitBurst(x, y, rgbStr, count = 18) {
    const pal = THEME_PALETTES[activeThemeKey] || THEME_PALETTES.moss;
    const baseRgb = rgbStr ? normalizeRgb(rgbStr, pal.rgb) : null;
    const n = clamp(Math.round(prefersReducedMotion ? count * 0.45 : count), 1, 64);

    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.48;
      const spd = 48 + Math.random() * 165;
      const rgb = baseRgb || pal.sparks[i % pal.sparks.length];
      const kind = i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 0;
      spawnSpark(
        x + (Math.random() - 0.5) * 6,
        y + (Math.random() - 0.5) * 6,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 12,
        kind === 1 ? 2.4 + Math.random() * 2.8 : 1.5 + Math.random() * 2.4,
        1.15 + Math.random() * 0.95,
        rgb,
        kind,
        0.91,
        kind === 0 ? -18 : 8
      );
    }
    spawnShockwave(x, y, baseRgb || pal.rgb, 52 + Math.min(48, n * 1.6));
  }

  function spawnFlowerValleyWake(x, y, speed) {
    const pal = THEME_PALETTES[activeThemeKey] || THEME_PALETTES.moss;
    const count = prefersReducedMotion ? 1 : speed > 720 ? 3 : 2;
    const moveAng = Math.atan2(pointerVy, pointerVx);

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 2.2;
      const trailAng = moveAng + Math.PI + spread;
      const spd = 14 + Math.random() * 48 + Math.min(40, speed * 0.04);
      const rgb = pal.sparks[Math.floor(Math.random() * pal.sparks.length)];
      const isStar = Math.random() > 0.48;
      spawnSpark(
        x + (Math.random() - 0.5) * 14,
        y + (Math.random() - 0.5) * 14,
        Math.cos(trailAng) * spd,
        Math.sin(trailAng) * spd - (14 + Math.random() * 18),
        isStar ? 2.0 + Math.random() * 2.5 : 1.3 + Math.random() * 2.4,
        0.92 + Math.random() * 0.82,
        rgb,
        isStar ? 1 : 0,
        0.94,
        -16
      );
    }
  }

  function drawFourPointStar(ctx, x, y, radius, rot, rgb, alpha) {
    const outer = radius * 2.25;
    const inner = radius * 0.42;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Soft outer bokeh bloom (additive, zero shadowBlur cost)
    ctx.fillStyle = `rgba(${rgb}, ${(alpha * 0.22).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, outer * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 4-point star silhouette
    ctx.fillStyle = `rgba(${rgb}, ${(alpha * 0.92).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, -outer);
    ctx.quadraticCurveTo(inner * 0.55, -inner * 0.55, outer, 0);
    ctx.quadraticCurveTo(inner * 0.55, inner * 0.55, 0, outer);
    ctx.quadraticCurveTo(-inner * 0.55, inner * 0.55, -outer, 0);
    ctx.quadraticCurveTo(-inner * 0.55, -inner * 0.55, 0, -outer);
    ctx.closePath();
    ctx.fill();

    // Hot starlight core
    ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.75, radius * 0.36), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderSparksAndShockwaves(ctx, dt, nowSec) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Shockwave rings
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = shockwaves[i];
      if (sw.life <= 0) continue;
      sw.life -= dt * 2.2;
      if (sw.life <= 0) continue;
      const t = 1 - sw.life;
      const eased = 1 - Math.pow(1 - t, 3);
      const r = 6 + eased * sw.maxR;
      ctx.strokeStyle = `rgba(${sw.rgb}, ${(sw.life * 0.56).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.7, 2.2 * sw.life);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 260-cap Spark Pool (orbs, 4-point stars, directional border streaks)
    const dragPow = dt * 60;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = sparkPool[i];
      if (sp.life <= 0) continue;
      sp.life -= dt * sp.decay;
      if (sp.life <= 0) continue;

      const damp = Math.pow(sp.drag, dragPow);
      sp.vx *= damp;
      sp.vy = sp.vy * damp + sp.gravity * dt;
      // Gentle Flower Valley organic curl on drifting orbs & stars
      if (sp.kind !== 2) {
        sp.vx += Math.sin(nowSec * 3.2 + sp.phase) * 14 * dt;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.rot += sp.vRot * dt;

      const a = sp.life * sp.life;
      const rad = Math.max(0.5, sp.r * (0.35 + 0.65 * sp.life));

      if (sp.kind === 1) {
        drawFourPointStar(ctx, sp.x, sp.y, rad, sp.rot, sp.rgb, a);
      } else if (sp.kind === 2) {
        // Directional plasma border spark streak
        const tailScale = 0.055;
        const tx = sp.x - sp.vx * tailScale;
        const ty = sp.y - sp.vy * tailScale;
        ctx.strokeStyle = `rgba(${sp.rgb}, ${(a * 0.88).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.85, rad * 0.92);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.7, rad * 0.55), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Layered Flower Valley bokeh orb (outer bloom + vivid ring + hot core)
        ctx.fillStyle = `rgba(${sp.rgb}, ${(a * 0.20).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad * 2.85, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${sp.rgb}, ${(a * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad * 1.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ========================================================================
  // 2. CUSTOM ANIMATED 3D HOLOGRAPHIC SPACE-PROBE CURSOR (DESKTOP FINE ONLY)
  // ========================================================================
  const fineMql = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: fine)') : null;
  let cursorEnabled = false;
  let cursorRoot = null;
  let orbitEl = null;
  let probeEl = null;
  let thrusterEl = null;
  let rippleEls = [];
  let rippleIdx = 0;

  let manualCursorMode = '';
  let autoCursorMode = 'default';
  let appliedCursorMode = 'default';
  let magneticTarget = null;
  let cursorDown = false;

  // Spring state for outer orbital ring (omega = 14 -> silky physical inertia)
  let ringX = pointerX;
  let ringY = pointerY;
  let ringVx = 0;
  let ringVy = 0;

  // Static arrowhead pointer (fixed classic -26deg angle, zero wobble/spin) + animated outer orbit ring & thruster
  let thrusterScale = 0.75;

  // Dirty-check caches for zero idle DOM writes
  let lastWrittenOrbitX = NaN;
  let lastWrittenOrbitY = NaN;
  let lastWrittenProbeX = NaN;
  let lastWrittenProbeY = NaN;
  let lastWrittenThruster = NaN;
  let rippleToggle = false;

  function isFineDesktop() {
    return Boolean(fineMql && fineMql.matches && window.innerWidth > 900);
  }

  function buildCursorDOM() {
    if (cursorRoot) return;
    const existing = document.getElementById('spaceCursor');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'spaceCursor';
    root.setAttribute('aria-hidden', 'true');
    root.dataset.mode = 'default';

    root.innerHTML = `
      <div class="sc-ripple" data-sc-ripple="0"></div>
      <div class="sc-ripple" data-sc-ripple="1"></div>
      <div class="sc-orbit" id="scOrbit">
        <div class="sc-orbit-visual">
          <svg class="sc-ring-svg" viewBox="0 0 40 40" fill="none">
            <defs>
              <linearGradient id="scRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" class="sc-ring-stop-a" stop-opacity="0.98" />
                <stop offset="52%" stop-color="#ffffff" stop-opacity="0.42" />
                <stop offset="100%" class="sc-ring-stop-b" stop-opacity="0.92" />
              </linearGradient>
            </defs>
            <circle cx="20" cy="20" r="17.2" stroke="url(#scRingGrad)" stroke-width="1.3" stroke-dasharray="18 5 11 4" />
            <circle cx="20" cy="20" r="14.2" stroke="rgba(255,255,255,0.16)" stroke-width="0.6" />
            <line class="sc-tick" x1="20" y1="0.5" x2="20" y2="4.2" stroke-width="1.4" stroke-linecap="round" />
            <line class="sc-tick" x1="39.5" y1="20" x2="35.8" y2="20" stroke-width="1.4" stroke-linecap="round" />
            <line class="sc-tick" x1="20" y1="39.5" x2="20" y2="35.8" stroke-width="1.4" stroke-linecap="round" />
            <line class="sc-tick" x1="0.5" y1="20" x2="4.2" y2="20" stroke-width="1.4" stroke-linecap="round" />
          </svg>
          <div class="sc-brackets">
            <span class="sc-brk sc-brk-tl"></span>
            <span class="sc-brk sc-brk-tr"></span>
            <span class="sc-brk sc-brk-bl"></span>
            <span class="sc-brk sc-brk-br"></span>
          </div>
          <div class="sc-drag-glyphs"><span>‹</span><span>›</span></div>
        </div>
      </div>
      <div class="sc-probe" id="scProbe">
        <svg class="sc-probe-svg" viewBox="0 0 30 36" fill="none">
          <defs>
            <linearGradient id="scProbeLeft" x1="15" y1="2" x2="6" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98" />
              <stop offset="48%" class="sc-ring-stop-a" stop-opacity="0.84" />
              <stop offset="100%" stop-color="#0b1522" stop-opacity="0.92" />
            </linearGradient>
            <linearGradient id="scProbeRight" x1="15" y1="2" x2="25" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#dcecff" stop-opacity="0.82" />
              <stop offset="42%" class="sc-ring-stop-b" stop-opacity="0.58" />
              <stop offset="100%" stop-color="#060c15" stop-opacity="0.96" />
            </linearGradient>
            <linearGradient id="scProbeCore" x1="15" y1="9" x2="15" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98" />
              <stop offset="55%" class="sc-ring-stop-a" stop-opacity="0.95" />
              <stop offset="100%" class="sc-ring-stop-b" stop-opacity="0.72" />
            </linearGradient>
            <linearGradient id="scThrusterGrad" x1="15" y1="21" x2="15" y2="35" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="38%" class="sc-ring-stop-a" stop-opacity="0.88" />
              <stop offset="100%" class="sc-ring-stop-b" stop-opacity="0" />
            </linearGradient>
          </defs>
          <!-- Glowing Plasma Thruster Core -->
          <path class="sc-probe-thruster" id="scThruster" d="M15 21.5 L18.2 26.8 L15 34.5 L11.8 26.8 Z" fill="url(#scThrusterGrad)" />
          <!-- Left Bright Crystalline Facet -->
          <path d="M15 2 L4.4 24.4 L15 20.1 Z" fill="url(#scProbeLeft)" stroke="rgba(255,255,255,0.78)" stroke-width="0.75" stroke-linejoin="round" />
          <!-- Right Shaded Metallic-Glass Facet -->
          <path d="M15 2 L25.6 24.4 L15 20.1 Z" fill="url(#scProbeRight)" stroke="rgba(255,255,255,0.38)" stroke-width="0.75" stroke-linejoin="round" />
          <!-- Inner Holographic Prism Jewel -->
          <path d="M15 9.2 L18.2 17.6 L15 21.5 L11.8 17.6 Z" fill="url(#scProbeCore)" />
          <!-- Sharp Dorsal Specular Ridge -->
          <line x1="15" y1="2.4" x2="15" y2="20.2" stroke="rgba(255,255,255,0.92)" stroke-width="0.9" stroke-linecap="round" />
        </svg>
      </div>
    `;

    document.body.appendChild(root);
    cursorRoot = root;
    orbitEl = root.querySelector('#scOrbit');
    probeEl = root.querySelector('#scProbe');
    thrusterEl = root.querySelector('#scThruster');
    rippleEls = Array.from(root.querySelectorAll('.sc-ripple'));
  }

  function applyCursorTheme(themeKey) {
    if (!cursorRoot) return;
    const pal = THEME_PALETTES[themeKey] || THEME_PALETTES.moss;
    cursorRoot.style.setProperty('--sc-accent', pal.hex);
    cursorRoot.style.setProperty('--sc-accent-2', pal.hex2);
    cursorRoot.style.setProperty('--sc-accent-rgb', pal.rgb);
  }

  function syncCursorAvailability() {
    const shouldEnable = isFineDesktop();
    if (shouldEnable && !cursorEnabled) {
      buildCursorDOM();
      cursorEnabled = true;
      document.body.classList.add('has-custom-cursor');
      applyCursorTheme(activeThemeKey);
      if (pointerSeen && cursorRoot) cursorRoot.classList.add('is-visible');
    } else if (!shouldEnable && cursorEnabled) {
      cursorEnabled = false;
      document.body.classList.remove('has-custom-cursor');
      if (cursorRoot) cursorRoot.classList.remove('is-visible');
    }
  }

  function syncCursorModeAttr() {
    if (!cursorRoot) return;
    const next = manualCursorMode || autoCursorMode || 'default';
    if (next !== appliedCursorMode) {
      appliedCursorMode = next;
      cursorRoot.dataset.mode = next;
    }
  }

  function setCursorMode(mode) {
    const normalized = typeof mode === 'string' ? mode.trim().toLowerCase() : '';
    manualCursorMode = !normalized || normalized === 'default' || normalized === 'auto' ? '' : normalized;
    syncCursorModeAttr();
  }

  function triggerCursorShockwave(x, y) {
    if (!cursorEnabled || !rippleEls.length) return;
    const rEl = rippleEls[rippleIdx];
    rippleIdx = (rippleIdx + 1) % rippleEls.length;
    rippleToggle = !rippleToggle;
    rEl.style.setProperty('--rx', `${x.toFixed(1)}px`);
    rEl.style.setProperty('--ry', `${y.toFixed(1)}px`);
    rEl.classList.remove('is-firing-a', 'is-firing-b');
    rEl.classList.add(rippleToggle ? 'is-firing-a' : 'is-firing-b');
  }

  function updateCursorHoverTarget(target) {
    if (!cursorEnabled || !(target instanceof Element)) {
      autoCursorMode = 'default';
      magneticTarget = null;
      syncCursorModeAttr();
      return;
    }

    const dragEl = target.closest(DRAG_SELECTOR);
    if (dragEl) {
      autoCursorMode = cursorDown ? 'drag-active' : 'drag';
      magneticTarget = null;
      syncCursorModeAttr();
      return;
    }

    // Sub-controls inside cards get crisp pointer lock
    const subInteractive = target.closest(
      'button, input, select, textarea, .scenic-toggle, .prism-btn, .prism-cta, .w06-item, .warp-orb, .world-pin, .hz-tab, .horizon-edge'
    );
    if (subInteractive && !subInteractive.classList.contains('alive-card')) {
      autoCursorMode = 'pointer';
      magneticTarget = subInteractive.matches(MAGNETIC_SELECTOR) ? subInteractive : null;
      syncCursorModeAttr();
      return;
    }

    const aliveCard = target.closest('.alive-card');
    if (aliveCard) {
      autoCursorMode = 'card';
      magneticTarget = null;
      syncCursorModeAttr();
      return;
    }

    const anyInteractive = target.closest(INTERACTIVE_SELECTOR);
    if (anyInteractive) {
      autoCursorMode = 'pointer';
      magneticTarget = anyInteractive.matches(MAGNETIC_SELECTOR) ? anyInteractive : null;
      syncCursorModeAttr();
      return;
    }

    autoCursorMode = 'default';
    magneticTarget = null;
    syncCursorModeAttr();
  }

  function syncCursorPositionImmediate(x, y) {
    ringX = x;
    ringY = y;
    ringVx = 0;
    ringVy = 0;
    if (!cursorEnabled || !cursorRoot) return;
    if (
      orbitEl &&
      (Math.abs(x - lastWrittenOrbitX) > 0.01 || Math.abs(y - lastWrittenOrbitY) > 0.01 || Number.isNaN(lastWrittenOrbitX))
    ) {
      lastWrittenOrbitX = x;
      lastWrittenOrbitY = y;
      orbitEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    }
    if (
      probeEl &&
      (Math.abs(x - lastWrittenProbeX) > 0.01 || Math.abs(y - lastWrittenProbeY) > 0.01 || Number.isNaN(lastWrittenProbeX))
    ) {
      lastWrittenProbeX = x;
      lastWrittenProbeY = y;
      probeEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${STATIC_ARROW_ANGLE}deg)`;
    }
  }

  function updateCursorPhysics(dt, nowMs) {
    if (!cursorEnabled || !cursorRoot || !pointerSeen) return;

    // 1. Velocity decay when stationary (drives thruster flame intensity only)
    const idleMs = nowMs - lastPointerMoveTs;
    if (idleMs > 32) {
      const decay = Math.exp(-dt * 12);
      pointerVx *= decay;
      pointerVy *= decay;
    }

    const speed = Math.hypot(pointerVx, pointerVy);

    // 2. Hard 1:1 positional lock: BOTH static arrow AND animated orbital ring stay rigidly locked to pointer (ZERO lag!)
    syncCursorPositionImmediate(pointerX, pointerY);

    // 3. Animated thruster glow intensity (ring spin, hover brackets, click shockwaves stay 100% active via CSS/DOM)
    const targetThruster = clamp(0.62 + (speed / 1200) * 1.15 + (cursorDown ? 0.45 : 0), 0.55, 2.05);
    thrusterScale += (targetThruster - thrusterScale) * Math.min(1, dt * 16);

    if (thrusterEl && (Math.abs(thrusterScale - lastWrittenThruster) > 0.008 || Number.isNaN(lastWrittenThruster))) {
      lastWrittenThruster = thrusterScale;
      thrusterEl.style.transform = `scaleY(${thrusterScale.toFixed(3)})`;
      thrusterEl.style.opacity = clamp(0.58 + thrusterScale * 0.28, 0.55, 1).toFixed(2);
    }
  }

  // ========================================================================
  // 3. ALIVE CARD 3D PHYSICS: TILT + QUIVER + BORDER SPARKS + SIBLING RECOIL
  // ========================================================================
  const cardStates = new WeakMap();
  const animatingCards = new Set();
  let activeAliveCard = null;
  let activeAliveGroup = null;
  let borderSparkAcc = 0;

  function getCardState(card) {
    let st = cardStates.get(card);
    if (!st) {
      st = {
        tx: 0,
        ty: 0,
        curTx: 0,
        curTy: 0,
        ctaProx: 0,
        curCtaProx: 0,
        mx: 50,
        my: 50,
        quiverAmp: 0,
        quiverPhase: Math.random() * Math.PI * 2,
        hovered: false,
        rect: null,
        rectTs: 0
      };
      cardStates.set(card, st);
    }
    return st;
  }

  function refreshCardRect(card, st, nowMs) {
    if (!st.rect || nowMs - st.rectTs > 120) {
      st.rect = card.getBoundingClientRect();
      st.rectTs = nowMs;
    }
    return st.rect;
  }

  function applySiblingRecoil(group, targetCard) {
    if (!group) return;
    const cards = Array.from(group.querySelectorAll('.alive-card'));
    if (!targetCard) {
      group.classList.remove('has-hover');
      for (let i = 0; i < cards.length; i++) {
        cards[i].style.setProperty('--recoil-x', '0px');
        cards[i].style.setProperty('--recoil-y', '0px');
      }
      return;
    }

    group.classList.add('has-hover');
    const tr = targetCard.getBoundingClientRect();
    const tcx = tr.left + tr.width * 0.5;
    const tcy = tr.top + tr.height * 0.5;

    for (let i = 0; i < cards.length; i++) {
      const sib = cards[i];
      if (sib === targetCard) {
        sib.style.setProperty('--recoil-x', '0px');
        sib.style.setProperty('--recoil-y', '0px');
        continue;
      }
      const sr = sib.getBoundingClientRect();
      const scx = sr.left + sr.width * 0.5;
      const scy = sr.top + sr.height * 0.5;
      const dx = scx - tcx;
      const dy = scy - tcy;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;

      // Closer immediate neighbors recoil stronger (14-16px), farther siblings 10-12px
      const proximity = clamp(1 - (dist - 180) / 700, 0, 1);
      const pushMag = 10 + proximity * 6;

      sib.style.setProperty('--recoil-x', `${(nx * pushMag).toFixed(1)}px`);
      sib.style.setProperty('--recoil-y', `${(ny * pushMag).toFixed(1)}px`);
    }
  }

  function emitCardBorderSparks(card, count, burstMode = false) {
    if (!card || !card.isConnected) return;
    const st = getCardState(card);
    const rect = refreshCardRect(card, st, performance.now());
    if (rect.width < 20 || rect.height < 20) return;

    const pal = resolveCardPalette(card, activeThemeKey);
    const n = prefersReducedMotion ? Math.max(1, Math.round(count * 0.4)) : count;
    const hotX = rect.left + (st.mx / 100) * rect.width;
    const hotY = rect.top + (st.my / 100) * rect.height;

    for (let i = 0; i < n; i++) {
      // Sample around all 4 illuminated edges (bias toward cursor specular edge when hovering)
      let edge;
      if (!burstMode && Math.random() < 0.58) {
        const dTop = Math.abs(hotY - rect.top);
        const dBot = Math.abs(rect.bottom - hotY);
        const dLeft = Math.abs(hotX - rect.left);
        const dRight = Math.abs(rect.right - hotX);
        const minD = Math.min(dTop, dBot, dLeft, dRight);
        edge = minD === dTop ? 0 : minD === dRight ? 1 : minD === dBot ? 2 : 3;
      } else {
        edge = burstMode ? i % 4 : Math.floor(Math.random() * 4);
      }

      const u = burstMode
        ? ((Math.floor(i / 4) + 0.35 + Math.random() * 0.3) / Math.max(1, Math.ceil(n / 4)))
        : Math.random();

      let sx = rect.left;
      let sy = rect.top;
      let nx = 0;
      let ny = 0;
      let tx = 0;
      let ty = 0;

      if (edge === 0) {
        // Top edge
        sx = rect.left + clamp(u, 0.04, 0.96) * rect.width;
        sy = rect.top;
        nx = 0;
        ny = -1;
        tx = 1;
        ty = 0;
      } else if (edge === 1) {
        // Right edge
        sx = rect.right;
        sy = rect.top + clamp(u, 0.04, 0.96) * rect.height;
        nx = 1;
        ny = 0;
        tx = 0;
        ty = 1;
      } else if (edge === 2) {
        // Bottom edge
        sx = rect.left + clamp(u, 0.04, 0.96) * rect.width;
        sy = rect.bottom;
        nx = 0;
        ny = 1;
        tx = -1;
        ty = 0;
      } else {
        // Left edge
        sx = rect.left;
        sy = rect.top + clamp(u, 0.04, 0.96) * rect.height;
        nx = -1;
        ny = 0;
        tx = 0;
        ty = -1;
      }

      const outSpd = burstMode ? 52 + Math.random() * 110 : 28 + Math.random() * 68;
      const tanSpd = (Math.random() - 0.5) * (burstMode ? 96 : 64);
      const rgb = pal.sparks[Math.floor(Math.random() * pal.sparks.length)];
      const kind = Math.random() > 0.36 ? 2 : 1;

      spawnSpark(
        sx + nx * 1.5,
        sy + ny * 1.5,
        nx * outSpd + tx * tanSpd,
        ny * outSpd + ty * tanSpd,
        kind === 1 ? 1.8 + Math.random() * 2.1 : 1.35 + Math.random() * 1.9,
        burstMode ? 1.25 + Math.random() * 0.85 : 1.65 + Math.random() * 1.15,
        rgb,
        kind,
        0.92,
        -6
      );
    }
  }

  function enterAliveCard(card, clientX, clientY) {
    // On mobile / touch viewports NEVER apply sticky hover-dimming (.is-hovered / .has-hover) so carousel swipe stays crisp!
    const isFine = Boolean(fineMql && fineMql.matches);
    if (vw <= 768 || !isFine) {
      if (activeAliveCard) {
        activeAliveCard.classList.remove('is-hovered');
        activeAliveCard = null;
      }
      if (activeAliveGroup) {
        applySiblingRecoil(activeAliveGroup, null);
        activeAliveGroup = null;
      }
      return;
    }
    if (activeAliveCard === card) return;

    // Cleanly exit previous card
    if (activeAliveCard) {
      const prevSt = getCardState(activeAliveCard);
      prevSt.hovered = false;
      prevSt.tx = 0;
      prevSt.ty = 0;
      activeAliveCard.classList.remove('is-hovered');
      animatingCards.add(activeAliveCard);
    }

    const prevGroup = activeAliveGroup;
    const nextGroup = card ? card.closest('.alive-group') : null;

    if (prevGroup && prevGroup !== nextGroup) {
      applySiblingRecoil(prevGroup, null);
    }

    activeAliveCard = card || null;
    activeAliveGroup = nextGroup || null;

    if (activeAliveCard) {
      const st = getCardState(activeAliveCard);
      st.hovered = true;
      st.rect = activeAliveCard.getBoundingClientRect();
      st.rectTs = performance.now();
      st.quiverAmp = prefersReducedMotion ? 0 : 1.0;

      if (typeof clientX === 'number' && typeof clientY === 'number') {
        updateAliveCardTiltTarget(activeAliveCard, clientX, clientY);
      }

      activeAliveCard.classList.add('is-hovered');
      animatingCards.add(activeAliveCard);

      if (activeAliveGroup) {
        applySiblingRecoil(activeAliveGroup, activeAliveCard);
      }

      // Initial joyful 18-particle border spark burst on pointerenter!
      emitCardBorderSparks(activeAliveCard, 18, true);
    } else if (prevGroup) {
      applySiblingRecoil(prevGroup, null);
    }
  }

  function updateAliveCardTiltTarget(card, clientX, clientY) {
    const st = getCardState(card);
    const r = refreshCardRect(card, st, performance.now());
    if (r.width < 10 || r.height < 10) return;

    const nx = clamp((clientX - r.left) / r.width - 0.5, -0.5, 0.5);
    const ny = clamp((clientY - r.top) / r.height - 0.5, -0.5, 0.5);

    // Adaptive tilt amplitude: large 3D cinema frames tilt tastefully, compact tiles tilt crisply
    const sizeScale = clamp(320 / Math.max(240, Math.max(r.width, r.height)), 0.62, 1.08);
    const maxTiltY = 12.5 * sizeScale;
    const maxTiltX = 10.5 * sizeScale;

    if (card.classList.contains('monolith-3d')) {
      // Attract mode: hovering down toward the Telegram CTA pulls the bottom edge & entire window TOWARD the user!
      st.tx = ny * maxTiltX * 2.15;
      st.ty = -nx * maxTiltY * 1.45;
      st.ctaProx = clamp((ny + 0.05) / 0.45, 0, 1);
    } else {
      st.tx = -ny * maxTiltX * 2;
      st.ty = nx * maxTiltY * 2;
      st.ctaProx = 0;
    }
    st.mx = (nx + 0.5) * 100;
    st.my = (ny + 0.5) * 100;

    card.style.setProperty('--mx', `${st.mx.toFixed(1)}%`);
    card.style.setProperty('--my', `${st.my.toFixed(1)}%`);
    animatingCards.add(card);
  }

  function updateAliveCards(dt, nowSec) {
    // 1. Smoothly interpolate tilt + subtle living hover quiver on active/settling cards
    for (const card of animatingCards) {
      if (!card.isConnected) {
        animatingCards.delete(card);
        continue;
      }
      const st = getCardState(card);
      const followRate = st.hovered ? 14 : 9.5;
      const factor = 1 - Math.exp(-dt * followRate);
      st.curTx += (st.tx - st.curTx) * factor;
      st.curTy += (st.ty - st.curTy) * factor;

      // Damped initial impact micro-quiver + gentle living energy harmonic while hovered
      let qx = 0;
      let qy = 0;
      if (st.hovered && !prefersReducedMotion) {
        st.quiverAmp *= Math.exp(-dt * 5.2);
        const burstQuiver = st.quiverAmp * 0.95;
        qx = Math.sin(nowSec * 19.5 + st.quiverPhase) * (0.24 + burstQuiver);
        qy = Math.cos(nowSec * 15.8 + st.quiverPhase) * (0.22 + burstQuiver);
      } else {
        st.quiverAmp = 0;
      }

      const finalX = st.curTx + qx;
      const finalY = st.curTy + qy;

      const targetProx = st.hovered ? (st.ctaProx || 0) : 0;
      st.curCtaProx += (targetProx - st.curCtaProx) * factor;

      card.style.setProperty('--tilt-x', `${finalX.toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${finalY.toFixed(2)}deg`);
      if (card.classList.contains('monolith-3d')) {
        card.style.setProperty('--cta-prox', st.curCtaProx.toFixed(3));
      }

      if (!st.hovered && Math.abs(st.curTx) < 0.03 && Math.abs(st.curTy) < 0.03 && st.curCtaProx < 0.01) {
        st.curTx = 0;
        st.curTy = 0;
        st.curCtaProx = 0;
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
        if (card.classList.contains('monolith-3d')) card.style.setProperty('--cta-prox', '0');
        animatingCards.delete(card);
      }
    }

    // 2. Throttled continuous directional border spark emitter while hovering any visible .alive-card
    if (activeAliveCard) {
      const parentScene = activeAliveCard.closest('.scene-layer');
      const cardHiddenByScene = parentScene && !parentScene.classList.contains('is-active');
      if (!activeAliveCard.isConnected || cardHiddenByScene) {
        enterAliveCard(null);
      } else {
        borderSparkAcc += dt;
        if (borderSparkAcc >= 0.034) {
          borderSparkAcc = 0;
          const count = 3 + Math.floor(Math.random() * 3); // 3-5 delicate micro-sparks per throttled step
          emitCardBorderSparks(activeAliveCard, count, false);
        }
      }
    }
  }

  // ========================================================================
  // 4. AMBIENT LIVING ATMOSPHERE PER CHAPTER (#fxCanvas)
  // ========================================================================
  const AMBIENT_PARTICLES = Array.from({ length: 76 }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: 0.35 + Math.random() * 0.9,
    r: 0.9 + Math.random() * 2.2,
    ang: Math.random() * Math.PI * 2,
    rad: 0.14 + Math.random() * 0.32,
    spd: 0.22 + Math.random() * 0.48,
    ph: Math.random() * Math.PI * 2
  }));

  function renderLivingAtmosphere(ctx, p, dt, nowSec, isHorizonOpen, cinemaMode, coverRect) {
    void cinemaMode;
    void coverRect;
    if (isHorizonOpen || p >= 0.945) return;

    // STRICT OBJECT-PRESENCE AMBIENT PARTICLES (Smooth fade-in/out strictly when each object is on screen — ZERO conflict in warp space!)
    function envWin(val, s, e, fade) {
      if (val <= s || val >= e) return 0;
      const fi = fade > 0 ? clamp((val - s) / fade, 0, 1) : 1;
      const fo = fade > 0 ? clamp((e - val) / fade, 0, 1) : 1;
      const a = fi * fi * (3 - 2 * fi);
      const b = fo * fo * (3 - 2 * fo);
      return Math.min(a, b);
    }

    const islandEnv   = p < 0.148 ? clamp(1 - Math.max(0, (p - 0.126) / 0.022), 0, 1) : 0;
    const asteroidEnv = envWin(p, 0.260, 0.308, 0.009);
    const marsEnv     = envWin(p, 0.344, 0.383, 0.008);
    const sunEnv      = envWin(p, 0.418, 0.461, 0.008);
    const warpEnv     = envWin(p, 0.698, 0.810, 0.014);
    const sproutEnv   = envWin(p, 0.876, 0.938, 0.011);

    if (islandEnv <= 0.005 && asteroidEnv <= 0.005 && marsEnv <= 0.005 && sunEnv <= 0.005 && warpEnv <= 0.005 && sproutEnv <= 0.005) {
      return;
    }

    for (let i = 0; i < AMBIENT_PARTICLES.length; i++) {
      const pt = AMBIENT_PARTICLES[i];
      if (islandEnv > 0.005) {
        if (i >= 16) continue;
        pt.y -= dt * (0.008 + pt.spd * 0.012) * pt.z;
        pt.x += Math.sin(nowSec * 0.55 + pt.ph) * dt * 0.008 + dt * 0.0032 * pt.z;
        if (pt.y < -0.04) { pt.y = 1.04; pt.x = 0.06 + Math.random() * 0.88; }
        if (pt.x > 1.04) pt.x = -0.04;
        if (pt.x < -0.04) pt.x = 1.04;

        const pulse = 0.45 + 0.55 * Math.sin(nowSec * 1.35 + pt.ph);
        const alpha = Math.min(0.22, 0.20 * pulse * islandEnv);
        if (alpha <= 0.004) continue;

        const px = pt.x * vw;
        const py = pt.y * vh;
        const rad = 0.85 + (pt.r - 0.9) * 0.72;
        ctx.fillStyle = `rgba(202, 245, 126, ${(alpha * 0.32).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad * 2.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(226, 255, 178, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      } else if (asteroidEnv > 0.005) {
        if (i >= 36) continue;
        pt.x += dt * 0.015 * pt.z;
        pt.y -= dt * 0.007 * pt.z;
        if (pt.x > 1.03) pt.x = -0.03;
        if (pt.y < -0.03) pt.y = 1.03;
        const alpha = (0.16 + 0.24 * (0.5 + 0.5 * Math.sin(nowSec * 2 + pt.ph))) * asteroidEnv;
        if (alpha <= 0.004) continue;
        ctx.fillStyle = `rgba(186, 232, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x * vw, pt.y * vh, pt.r * 0.82, 0, Math.PI * 2);
        ctx.fill();
      } else if (marsEnv > 0.005) {
        if (i >= 36) continue;
        pt.x += dt * 0.022 * pt.z;
        pt.y -= dt * 0.007 * pt.z;
        if (pt.x > 1.03) pt.x = -0.03;
        if (pt.y < -0.03) pt.y = 1.03;
        const alpha = (0.16 + 0.24 * (0.5 + 0.5 * Math.sin(nowSec * 2 + pt.ph))) * marsEnv;
        if (alpha <= 0.004) continue;
        ctx.fillStyle = `rgba(255, 162, 108, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x * vw, pt.y * vh, pt.r * 0.82, 0, Math.PI * 2);
        ctx.fill();
      } else if (sunEnv > 0.005) {
        if (i >= 44) continue;
        pt.y -= dt * (0.034 + pt.spd * 0.05);
        pt.x += Math.cos(nowSec * 1.4 + pt.ph) * dt * 0.020;
        if (pt.y < -0.04) { pt.y = 1.04; pt.x = Math.random(); }
        const alpha = (0.24 + 0.34 * (0.5 + 0.5 * Math.sin(nowSec * 3.0 + pt.ph))) * sunEnv;
        if (alpha <= 0.004) continue;
        ctx.fillStyle = `rgba(255, 208, 112, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x * vw, pt.y * vh, pt.r * 0.98, 0, Math.PI * 2);
        ctx.fill();
      } else if (warpEnv > 0.005) {
        pt.rad += dt * (0.22 + pt.spd * 0.38);
        if (pt.rad > 0.65) pt.rad = 0.04 + Math.random() * 0.08;
        const x1 = vw * 0.5 + Math.cos(pt.ang) * vw * pt.rad;
        const y1 = vh * 0.5 + Math.sin(pt.ang) * vh * pt.rad;
        const x2 = vw * 0.5 + Math.cos(pt.ang) * vw * (pt.rad + 0.034);
        const y2 = vh * 0.5 + Math.sin(pt.ang) * vh * (pt.rad + 0.034);
        const wAlpha = (i % 3 === 0 ? 0.26 : 0.24) * pt.rad * 2 * warpEnv;
        if (wAlpha <= 0.004) continue;
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(202, 152, 255, ${wAlpha.toFixed(3)})`
          : `rgba(255, 228, 160, ${wAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      } else if (sproutEnv > 0.005) {
        if (i >= 32) continue;
        pt.y -= dt * (0.016 + pt.spd * 0.022);
        pt.x += Math.sin(nowSec * 0.7 + pt.ph) * dt * 0.009;
        if (pt.y < -0.04) { pt.y = 1.04; pt.x = Math.random(); }
        const alpha = (0.18 + 0.24 * (0.5 + 0.5 * Math.sin(nowSec * 1.9 + pt.ph))) * sproutEnv;
        if (alpha <= 0.004) continue;
        ctx.fillStyle = `rgba(218, 255, 178, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x * vw, pt.y * vh, pt.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ========================================================================
  // 5. HERO PHRASE INTERACTION BURST & CLEAN #heroFxCanvas LAYER
  // ========================================================================
  if (resolvedHeroWord) {
    resolvedHeroWord.addEventListener('pointerenter', () => {
      const r = resolvedHeroWord.getBoundingClientRect();
      if (r.width > 20) {
        emitBurst(
          clamp(pointerX, r.left, r.right),
          r.top + r.height * 0.5,
          '198,243,92',
          10
        );
      }
    });
  }

  function renderHeroLivingTextFX(p, dt, nowSec, isHorizonOpen, externalHoverLevel) {
    void p;
    void dt;
    void nowSec;
    void isHorizonOpen;
    void externalHoverLevel;
    if (!heroFxCtx || !resolvedHeroFxCanvas) return;

    if (resolvedHeroFxCanvas.width === 300 && resolvedHeroFxCanvas.height === 150 && vw > 400) {
      resolvedHeroFxCanvas.width = vw;
      resolvedHeroFxCanvas.height = vh;
    }

    const sx = resolvedHeroFxCanvas.width / Math.max(1, vw);
    const sy = resolvedHeroFxCanvas.height / Math.max(1, vh);
    heroFxCtx.setTransform(sx, 0, 0, sy, 0, 0);
    heroFxCtx.clearRect(0, 0, vw, vh);
  }

  // ========================================================================
  // 6. GLOBAL DELEGATED INPUT LISTENERS (ZERO PER-ELEMENT LISTENER BLOAT)
  // ========================================================================
  window.addEventListener(
    'pointermove',
    (e) => {
      const now = performance.now();
      const dtMs = Math.max(4, now - lastPointerMoveTs);
      const dx = e.clientX - pointerX;
      const dy = e.clientY - pointerY;

      if (!pointerSeen) {
        pointerSeen = true;
        ringX = e.clientX;
        ringY = e.clientY;
        lastWakeX = e.clientX;
        lastWakeY = e.clientY;
        if (cursorEnabled && cursorRoot) cursorRoot.classList.add('is-visible');
      } else {
        const instVx = (dx / dtMs) * 1000;
        const instVy = (dy / dtMs) * 1000;
        pointerVx = pointerVx * 0.45 + instVx * 0.55;
        pointerVy = pointerVy * 0.45 + instVy * 0.55;
      }

      pointerX = e.clientX;
      pointerY = e.clientY;
      lastPointerMoveTs = now;
      // Instant synchronous lock on pointermove — zero frame lag between arrow and orbital ring!
      syncCursorPositionImmediate(pointerX, pointerY);

      // Subtle Flower Valley ion-sparkle wake while sweeping across screen
      const moveDist = Math.hypot(pointerX - lastWakeX, pointerY - lastWakeY);
      if (now - lastWakeTs > 28 && moveDist > 9) {
        lastWakeTs = now;
        lastWakeX = pointerX;
        lastWakeY = pointerY;
        spawnFlowerValleyWake(pointerX, pointerY, Math.hypot(pointerVx, pointerVy));
      }

      // Live cursor mode & Alive Card tilt tracking
      const target = e.target;
      updateCursorHoverTarget(target);

      const card = target instanceof Element ? target.closest('.alive-card') : null;
      if (card !== activeAliveCard) {
        enterAliveCard(card, pointerX, pointerY);
      } else if (card) {
        updateAliveCardTiltTarget(card, pointerX, pointerY);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    (e) => {
      cursorDown = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      syncCursorPositionImmediate(pointerX, pointerY);

      if (cursorEnabled && cursorRoot) {
        cursorRoot.classList.add('is-down');
        if (autoCursorMode === 'drag') {
          autoCursorMode = 'drag-active';
          syncCursorModeAttr();
        }
        triggerCursorShockwave(e.clientX, e.clientY);
      }

      const pal = THEME_PALETTES[activeThemeKey] || THEME_PALETTES.moss;
      emitBurst(e.clientX, e.clientY, pal.rgb, 11);
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerup',
    () => {
      cursorDown = false;
      if (cursorRoot) cursorRoot.classList.remove('is-down');
      if (autoCursorMode === 'drag-active') {
        autoCursorMode = 'drag';
        syncCursorModeAttr();
      }
    },
    { passive: true }
  );

  document.documentElement.addEventListener('pointerleave', () => {
    if (cursorRoot) cursorRoot.classList.remove('is-visible');
    enterAliveCard(null);
  });

  document.documentElement.addEventListener('pointerenter', () => {
    if (cursorEnabled && cursorRoot && pointerSeen) {
      cursorRoot.classList.add('is-visible');
    }
  });

  window.addEventListener('blur', () => {
    cursorDown = false;
    if (cursorRoot) {
      cursorRoot.classList.remove('is-visible');
      cursorRoot.classList.remove('is-down');
    }
    enterAliveCard(null);
  });

  function handleResize() {
    vw = window.innerWidth || 1440;
    vh = window.innerHeight || 810;
    syncCursorAvailability();
    if (activeAliveCard) {
      const st = getCardState(activeAliveCard);
      st.rect = activeAliveCard.getBoundingClientRect();
      st.rectTs = performance.now();
      if (activeAliveGroup) applySiblingRecoil(activeAliveGroup, activeAliveCard);
    }
  }

  window.addEventListener('resize', handleResize, { passive: true });
  if (fineMql && typeof fineMql.addEventListener === 'function') {
    fineMql.addEventListener('change', syncCursorAvailability);
  }

  // Boot cursor if on fine-pointer desktop
  activeThemeKey = resolveThemeKey(document.body.dataset.theme, 0);
  syncCursorAvailability();

  // ========================================================================
  // 7. MASTER 60FPS RENDER ENTRYPOINT
  // ========================================================================
  let fxCanvasDirty = true;

  function hasAnyActiveSparkOrWave() {
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      if (shockwaves[i].life > 0) return true;
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (sparkPool[i].life > 0) return true;
    }
    return false;
  }

  function renderFX(dt, nowSec) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
    const safeNowSec = Number.isFinite(nowSec) ? nowSec : performance.now() / 1000;
    const nowMs = safeNowSec * 1000;

    const state = readState() || {};
    const smoothProgress = Number.isFinite(state.smoothProgress) ? state.smoothProgress : 0;
    const isHorizonOpen = Boolean(
      state.isHorizonOpen !== undefined
        ? state.isHorizonOpen
        : document.body.classList.contains('w11-open')
    );
    const cinemaMode = Boolean(
      state.cinemaMode !== undefined
        ? state.cinemaMode
        : document.body.classList.contains('is-cinema')
    );

    // Sync luminous theme tint (only touches DOM when theme actually shifts!)
    const rawTheme = state.theme || document.body.dataset.theme || 'moss';
    const nextThemeKey = resolveThemeKey(rawTheme, smoothProgress);
    if (nextThemeKey !== activeThemeKey) {
      activeThemeKey = nextThemeKey;
      applyCursorTheme(activeThemeKey);
    }

    // Update Custom 3D Space-Probe Cursor & Alive Card 3D Physics (Desktop pointer: fine ONLY -> 0ms overhead on mobile!)
    if (vw > 768 && fineMql && fineMql.matches) {
      updateCursorPhysics(safeDt, performance.now());
      updateAliveCards(safeDt, safeNowSec);
    }

    // Render #fxCanvas: skip ambient dust redraws during Кино 60fps, mobile portrait, 3D Horizon, or active scrolling -> ZERO 60Hz 2D upload overhead!
    if (fxCtx && resolvedFxCanvas) {
      if (resolvedFxCanvas.width === 300 && resolvedFxCanvas.height === 150 && vw > 400) {
        resolvedFxCanvas.width = vw;
        resolvedFxCanvas.height = vh;
      }
      const activeBursts = hasAnyActiveSparkOrWave();
      const skipAmbient = cinemaMode || isHorizonOpen || vw <= 768 || document.body.classList.contains('is-scrolling');
      if (skipAmbient && !activeBursts) {
        if (fxCanvasDirty) {
          fxCtx.setTransform(1, 0, 0, 1, 0, 0);
          fxCtx.clearRect(0, 0, resolvedFxCanvas.width, resolvedFxCanvas.height);
          fxCanvasDirty = false;
        }
      } else {
        const sx = resolvedFxCanvas.width / Math.max(1, vw);
        const sy = resolvedFxCanvas.height / Math.max(1, vh);
        fxCtx.setTransform(sx, 0, 0, sy, 0, 0);
        fxCtx.clearRect(0, 0, vw, vh);

        if (!skipAmbient) {
          renderLivingAtmosphere(
            fxCtx,
            smoothProgress,
            safeDt,
            safeNowSec,
            isHorizonOpen,
            cinemaMode,
            state.coverRect || null
          );
        }
        if (activeBursts) {
          renderSparksAndShockwaves(fxCtx, safeDt, safeNowSec);
        }
        fxCanvasDirty = true;
      }
    }

    // Keep #heroFxCanvas clean (skip completely when hidden at 1x1!)
    if (resolvedHeroFxCanvas && resolvedHeroFxCanvas.style.display !== 'none') {
      renderHeroLivingTextFX(
        smoothProgress,
        safeDt,
        safeNowSec,
        isHorizonOpen,
        state.heroHoverLevel
      );
    }

    // Guard unused local warning while keeping timestamp available for future telemetry
    void nowMs;
  }

  return {
    renderFX,
    emitBurst,
    setCursorMode
  };
}
