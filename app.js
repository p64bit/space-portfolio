/* ==========================================================================
   TG @site7770 · Space Portfolio v5.5 Core Orchestrator
   - True 60fps Optical-Flow Hybrid Playback + 32fps (1,808 frames) HD WebP Scrubber
   - Physical Behind-Planet Canvas Depth Typography (ПРОДАКШН / WHITE-LABEL)
   - Far Top-Right Eye HUD Hide/Show Toggle + Mars White-Label Switch
   - iPhone-Timer Swipeable Radial Dial + Explicit Markup Slider + Sparkline
   - 1:1 Living FX & Static-Arrow Space-Probe Cursor (living-fx.js)
   - 1:1 Apple-Grade 3D Orbital Arc Planet Roulette (cosmic-horizon.js)
   - Zero em-dashes in UI text
   ========================================================================== */

import { createCosmicHorizon } from './cosmic-horizon.js?v=112';
import { initLivingFX } from './living-fx.js?v=103b';
import { createLivingSceneRenderer } from './living-scene-shader.js?v=110';
import { createSpaceSoundEngine } from './sound-engine.js?v=99';

(() => {
  'use strict';
  if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
    try { history.scrollRestoration = 'manual'; } catch (_) {}
  }

  const TOTAL_FRAMES = 1808;
  const DURATION_SEC = 56.52;
  const TG_HANDLE = 'site7770';
  const FRAME_URL = (i) => `frames/f_${String(i).padStart(4, '0')}.webp?v=69`;

  // ========================================================================
  // 0. 3x READING-DWELL MONOTONIC TIME & SCROLL CURVE (Synced 1:1 with v7 Optical-Flow Cinema Video!)
  //    - 1.0x crisp transit between planets; 3.0x..3.6x silky slow-motion & scroll runway on text scenes!
  //    - Preserves all canonical progress p in [0, 1] coordinates across all 1,808 WebPs & scene triggers.
  // ========================================================================
  const DWELL_ZONES = [
    [0.000, 0.068, 0.010, 1.2], // Hero: 2.2x
    [0.084, 0.150, 0.012, 2.0], // Plateau: 3.0x
    [0.256, 0.312, 0.012, 2.5], // Asteroid: 3.5x
    [0.338, 0.388, 0.012, 2.5], // Mars: 3.5x
    [0.414, 0.466, 0.012, 2.6], // Sun (2 iPhones): 3.6x
    [0.520, 0.628, 0.014, 2.1], // Gargantua: 3.1x
    [0.692, 0.814, 0.014, 1.9], // Warp 4 Steps: 2.9x
    [0.872, 0.942, 0.012, 2.1]  // Sprout: 3.1x
  ];
  function dwellSmooth(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  function dwellMultAtP(p) {
    let m = 1.0;
    for (let i = 0; i < DWELL_ZONES.length; i++) {
      const [s, e, r, extra] = DWELL_ZONES[i];
      const w = s === 0
        ? (1 - dwellSmooth(e - r, e + r, p))
        : dwellSmooth(s - r, s + r, p) * (1 - dwellSmooth(e - r, e + r, p));
      m += extra * w;
    }
    return m;
  }

  // Synchronous analytical 512-entry LUT (exact match to build_v7_master.py; also refined by cinema-time-map.json)
  const LUT_N = 512;
  let cinemaDurationSec = DURATION_SEC;
  let lutPAtFrac = new Float64Array(LUT_N);
  let lutFracAtP = new Float64Array(LUT_N);

  function buildAnalyticalDwellLUT() {
    const N_INT = 2048;
    const cum = new Float64Array(N_INT);
    for (let i = 1; i < N_INT; i++) {
      const pMid = (i - 0.5) / (N_INT - 1);
      cum[i] = cum[i - 1] + dwellMultAtP(pMid);
    }
    const totalW = cum[N_INT - 1];
    cinemaDurationSec = DURATION_SEC * (totalW / (N_INT - 1));
    // Forward: canonical p -> extended frac
    for (let k = 0; k < LUT_N; k++) {
      const idxF = (k / (LUT_N - 1)) * (N_INT - 1);
      const i0 = Math.min(N_INT - 2, Math.floor(idxF));
      const a = idxF - i0;
      lutFracAtP[k] = (cum[i0] * (1 - a) + cum[i0 + 1] * a) / totalW;
    }
    // Inverse: extended frac -> canonical p
    let j = 0;
    for (let k = 0; k < LUT_N; k++) {
      const target = (k / (LUT_N - 1)) * totalW;
      while (j < N_INT - 2 && cum[j + 1] < target) j++;
      const span = Math.max(1e-9, cum[j + 1] - cum[j]);
      const a = Math.max(0, Math.min(1, (target - cum[j]) / span));
      lutPAtFrac[k] = (j + a) / (N_INT - 1);
    }
  }
  buildAnalyticalDwellLUT();

  fetch('cinema-time-map.json?v=69')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data || !Array.isArray(data.pAtOutFrac) || !Array.isArray(data.tAtPFrac)) return;
      const n = data.pAtOutFrac.length;
      if (n < 16 || data.durationSec <= 10) return;
      cinemaDurationSec = data.durationSec;
      lutPAtFrac = new Float64Array(data.pAtOutFrac);
      const inv = new Float64Array(data.tAtPFrac.length);
      for (let i = 0; i < data.tAtPFrac.length; i++) {
        inv[i] = Math.max(0, Math.min(1, data.tAtPFrac[i] / data.durationSec));
      }
      lutFracAtP = inv;
    })
    .catch(() => {});

  function sampleLUT(arr, x) {
    const clamped = Math.max(0, Math.min(1, x));
    const maxI = arr.length - 1;
    const f = clamped * maxI;
    const i0 = Math.min(maxI - 1, Math.floor(f));
    const a = f - i0;
    return arr[i0] * (1 - a) + arr[i0 + 1] * a;
  }
  function cinemaFracToP(frac) { return sampleLUT(lutPAtFrac, frac); }
  function pToCinemaFrac(p) { return sampleLUT(lutFracAtP, p); }
  function getActiveCinemaDur() {
    return (cinemaVideo && Number.isFinite(cinemaVideo.duration) && cinemaVideo.duration > 5)
      ? cinemaVideo.duration
      : cinemaDurationSec;
  }
  function getRevCinemaDur() {
    return (cinemaVideoRev && Number.isFinite(cinemaVideoRev.duration) && cinemaVideoRev.duration > 5)
      ? cinemaVideoRev.duration
      : getActiveCinemaDur();
  }
  function pToVideoTime(p) {
    const dur = getActiveCinemaDur();
    return Math.max(0, Math.min(dur - 0.12, pToCinemaFrac(p) * dur));
  }
  function videoTimeToP(t) {
    const dur = getActiveCinemaDur();
    return cinemaFracToP(Math.max(0, Math.min(1, t / Math.max(1, dur))));
  }

  // DOM Core
  const scrollSpace = document.getElementById('scrollSpace');
  const videoCanvas = document.getElementById('videoCanvas');
  const ctx = videoCanvas.getContext('2d', { alpha: false });
  const cinemaVideo = document.getElementById('cinemaVideo');
  const cinemaVideoRev = document.getElementById('cinemaVideoRev');
  if (cinemaVideoRev) {
    cinemaVideoRev.addEventListener('loadedmetadata', () => {
      if (cinemaVideoRev.paused && mobScrubState === 'idle') {
        const rDur = getRevCinemaDur();
        try { cinemaVideoRev.currentTime = Math.max(0, Math.min(rDur - 0.14, rDur - pToVideoTime(smoothProgress))); } catch (_) {}
      }
    }, { once: true });
    // After fwd video grabs initial Hero buffer (2.2s), pre-seek rev video to ~18s from start (the exact chunk needed for early reverse scrolls!) and upgrade to preload='auto'
    setTimeout(() => {
      if (cinemaVideoRev && cinemaVideoRev.preload !== 'auto') {
        if (cinemaVideoRev.paused && mobScrubState === 'idle' && cinemaVideoRev.readyState >= 1) {
          const rDur = getRevCinemaDur();
          const warmFwdT = Math.max(18, pToVideoTime(smoothProgress) + 8);
          try { cinemaVideoRev.currentTime = Math.max(0, Math.min(rDur - 0.14, rDur - warmFwdT)); } catch (_) {}
        }
        cinemaVideoRev.preload = 'auto';
      }
    }, 2200);
  }
  const spaceSound = createSpaceSoundEngine();
  const fxCanvas = document.getElementById('fxCanvas');
  const heroFxCanvas = document.getElementById('heroFxCanvas');
  const heroLivingWord = document.getElementById('heroLivingWord');
  const horizonCanvas = document.getElementById('horizonCanvas');
  const horizonFinale = document.getElementById('w11Finale');

  const railAlt = document.getElementById('railAlt');
  const railTime = document.getElementById('railTime');
  const railFill = document.getElementById('railFill');

  // Shared Flight & Interaction State (Pure Apple/Lenis User-Owned Damped Scrub — ZERO unwanted auto-cruise!)
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let virtualScrollY = 0;
  let currentScrollY = 0;
  let targetProgress = 0;
  let smoothProgress = 0;
  let lastDrawnFrame = -1;
  let cinemaMode = false;
  let soundOn = false;
  let isWhiteLabel = false;
  let lastWheelTs = 0;

  let mouseNormX = 0;
  let mouseNormY = 0;
  let smoothMX = 0;
  let smoothMY = 0;
  let heroWordHovered = false;
  let heroHoverLevel = 0;

  // ========================================================================
  // 1. HUD EYE HIDE/SHOW TOGGLE (Far Top-Right) & WHITE-LABEL MODE (Mars + ?wl=1)
  // ========================================================================
  const hudEyeToggle = document.getElementById('hudEyeToggle');
  const marsWlMirror = document.getElementById('marsWlMirror');
  let horizonEngine = null;
  let isHudHidden = false;

  function applyHudHidden(state) {
    isHudHidden = !!state;
    document.body.classList.toggle('hud-hidden', isHudHidden);
    if (hudEyeToggle) {
      hudEyeToggle.classList.toggle('is-on', isHudHidden);
      hudEyeToggle.setAttribute('aria-pressed', String(isHudHidden));
      hudEyeToggle.title = isHudHidden
        ? 'Показать верхнее меню и HUD'
        : 'Скрыть верхний HUD (кнопки навигации и панели)';
    }
    if (marsWlMirror) {
      marsWlMirror.classList.toggle('is-on', isHudHidden);
      marsWlMirror.setAttribute('aria-pressed', String(isHudHidden));
    }
  }
  if (hudEyeToggle) {
    hudEyeToggle.addEventListener('click', () => {
      applyHudHidden(!isHudHidden);
      spaceSound.playSwitch(isHudHidden);
    });
  }

  document.querySelectorAll('[data-wl-swap]').forEach(el => {
    el.dataset.wlOrig = el.innerHTML;
  });

  let quantumAnimItems = [];
  let quantumWasActive = false;
  let quantumAnimElapsed = 0;
  let quantumAnimSettled = false;

  function buildQuantumLetters(el) {
    if (!el) return;
    const text = (el.textContent || '').trim();
    if (!text) return;
    const frag = document.createDocumentFragment();
    const chars = Array.from(text);
    const mid = (chars.length - 1) * 0.5;
    const denom = Math.max(1, chars.length - 1);
    const spans = [];
    chars.forEach((ch, i) => {
      const sp = document.createElement('span');
      sp.className = 'qt-ch';
      sp.dataset.ch = ch;
      sp.style.setProperty('--qi', String(i));
      sp.style.setProperty('--qz', String(i + 1));
      sp.style.setProperty('--qoff', (i - mid).toFixed(2));
      sp.style.setProperty('--qt', (i / denom).toFixed(3));
      sp.textContent = ch;
      frag.appendChild(sp);
      spans.push({ el: sp, off: i - mid, dxCol: 0, measured: false });
    });
    el.textContent = '';
    el.appendChild(frag);
    quantumAnimItems = spans;
    quantumAnimElapsed = 0;
    quantumAnimSettled = false;
    quantumWasActive = false;
  }

  function measureQuantumColumns() {
    if (!quantumAnimItems.length || !sceneDrumEl) return false;
    const lastIt = quantumAnimItems[quantumAnimItems.length - 1];
    if ((lastIt.el.offsetLeft + lastIt.el.offsetWidth) < 20) return false;
    for (let i = 0; i < quantumAnimItems.length; i++) {
      const it = quantumAnimItems[i];
      let ox = it.el.offsetWidth * 0.5;
      let oy = it.el.offsetHeight * 0.5;
      let cur = it.el;
      while (cur && cur !== sceneDrumEl) {
        ox += cur.offsetLeft;
        oy += cur.offsetTop;
        cur = cur.offsetParent;
      }
      it.homeX = ox;
      it.homeY = oy;
      it.measured = true;
    }
    return true;
  }

  // Interstellar Black-Hole Gravitational Slingshot Direct-Dock Animation for ПРАЙС:
  // Letters emerge from BEHIND Gargantua's dark event horizon photon ring, curve boldly toward the viewer,
  // and smoothly dock straight into their exact resting slots in ПРАЙС!
  const sceneDrumEl = document.getElementById('sceneDrum');
  function updateQuantumRestoreAnim(dt) {
    if (!sceneDrumEl || !quantumAnimItems.length) return;
    const isActive = sceneDrumEl.classList.contains('is-active');

    if (!isActive) {
      if (quantumWasActive) {
        quantumWasActive = false;
        quantumAnimSettled = false;
        quantumAnimElapsed = 0;
        for (let i = 0; i < quantumAnimItems.length; i++) {
          quantumAnimItems[i].el.style.opacity = '0';
        }
      }
      return;
    }

    if (!quantumWasActive) {
      quantumWasActive = true;
      quantumAnimElapsed = 0;
      quantumAnimSettled = false;
      measureQuantumColumns();
    }

    if (quantumAnimSettled) return;
    if (!quantumAnimItems[0].measured && !measureQuantumColumns()) return;

    quantumAnimElapsed += dt;
    const STAGGER = 0.088;
    const FLIGHT_DUR = 1.08;

    const W = vw || window.innerWidth || 1440;
    const H = vh || window.innerHeight || 900;
    let allDone = true;

    for (let i = 0; i < quantumAnimItems.length; i++) {
      const it = quantumAnimItems[i];
      const localT = quantumAnimElapsed - i * STAGGER;

      if (localT <= 0) {
        allDone = false;
        it.el.style.opacity = '0';
        continue;
      }

      if (localT >= FLIGHT_DUR) {
        it.el.style.transform = 'translate3d(0px, 0px, 0px)';
        it.el.style.opacity = '1';
        continue;
      }

      allDone = false;
      const off = it.off; // -2 .. +2
      const u = localT / FLIGHT_DUR;
      const s = u * u * (3 - 2 * u);
      const e = Math.pow(s, 0.78);
      const inv = 1 - e;

      // Quadratic Bezier: P0 (tucked behind BH photon ring) -> P1 (clean lower-left gravity slingshot arc BELOW kicker!) -> P2 (home slot!)
      const p0x = W * 0.495, p0y = H * 0.462 + off * 7;
      const p1x = W * 0.285, p1y = Math.max(it.homeY + 46, H * 0.375) + off * 10;
      const p2x = it.homeX,  p2y = it.homeY;

      const px = inv * inv * p0x + 2 * inv * e * p1x + e * e * p2x;
      const py = inv * inv * p0y + 2 * inv * e * p1y + e * e * p2y;

      // Emerges tiny behind Black Hole -> swells slightly forward mid-flight -> locks cleanly at 1.00
      const sc = 0.14 + 0.86 * e + Math.sin(u * Math.PI) * 0.28 * (1 - 0.35 * u);
      const bank = Math.pow(inv, 1.32);
      const ry = 66 * bank;
      const rz = -16 * bank;
      const rx = 12 * bank;

      // Physically masked behind BH dark shadow until crossing the white-gold photon ring (u = 0.04..0.18)
      const op = u < 0.04 ? 0 : u < 0.18 ? (u - 0.04) / 0.14 : 1;

      const tx = px - it.homeX;
      const ty = py - it.homeY;
      it.el.style.transform =
        `perspective(1100px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0px) ` +
        `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      it.el.style.opacity = op.toFixed(3);
    }

    if (allDone) {
      quantumAnimSettled = true;
    }
  }

  const ORIG_DOC_TITLE = document.title;
  function applyWhiteLabel(state) {
    isWhiteLabel = !!state;
    document.body.classList.toggle('is-wl', isWhiteLabel);
    document.body.dataset.wlMode = isWhiteLabel ? 'on' : 'off';
    document.title = isWhiteLabel
      ? 'Интерактивный Web Production · 3D и сайты на чистом коде'
      : ORIG_DOC_TITLE;
    document.querySelectorAll('.tg-card-link').forEach((link) => {
      if (isWhiteLabel) {
        if (!link.dataset.origHref && link.hasAttribute('href')) link.dataset.origHref = link.getAttribute('href');
        link.removeAttribute('href');
      } else if (link.dataset.origHref) {
        link.setAttribute('href', link.dataset.origHref);
      }
    });
    document.querySelectorAll('[data-wl-swap]').forEach(el => {
      el.innerHTML = isWhiteLabel ? el.dataset.wlSwap : el.dataset.wlOrig;
      if (el.hasAttribute('data-quantum-title')) buildQuantumLetters(el);
    });
    if (horizonEngine && horizonEngine.setWhiteLabel) {
      horizonEngine.setWhiteLabel(isWhiteLabel);
    }
    renderRicoDial();
    updateHorizonCopy(hzIndex, true);
  }

  // Mars Day/Night Toggle mirrors the topbar Eye button (hides top HUD menus cleanly — NEVER disables Telegram!)
  if (marsWlMirror) {
    marsWlMirror.addEventListener('click', () => {
      applyHudHidden(!isHudHidden);
      spaceSound.playSwitch(isHudHidden);
    });
  }

  // ========================================================================
  // 2. CANVAS RESIZE + 32FPS OPTICAL-FLOW WEBP SUB-FRAME BLENDER (ZERO SEEK SNAPS!)
  // ========================================================================
  const frames = new Array(TOTAL_FRAMES);
  const frameRequested = new Uint8Array(TOTAL_FRAMES);
  const isAnchorFrame = new Uint8Array(TOTAL_FRAMES);
  // Mark ~65 permanent keyframe anchors across the whole route + key chapter centers for 0ms fast-fling scrubbing!
  for (let i = 0; i < TOTAL_FRAMES; i += 28) isAnchorFrame[i] = 1;
  isAnchorFrame[TOTAL_FRAMES - 1] = 1;
  [0.00, 0.12, 0.282, 0.362, 0.440, 0.538, 0.575, 0.605, 0.745, 0.905, 0.96, 0.99].forEach((cp) => {
    const ci = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(cp * (TOTAL_FRAMES - 1))));
    isAnchorFrame[ci] = 1;
  });

  let loadedCount = 0;
  let liveNonAnchorCount = 0;
  let maxFramesReady = TOTAL_FRAMES;
  let lastRenderKey = '';
  let programmaticScrollUntil = 0;
  let lastScrollActivityTs = 0;
  let isUserScrolling = false;

  // Dual-Clock Hybrid Cinema State (100% immune to iOS Safari seek resets & 00:00 flash!)
  let cinemaVirtualTime = 0;
  let cinemaVideoSynced = false;
  let cinemaLockPrevVidT = -1;
  let cinemaLastReseekTs = 0;
  let cinemaSeekIssuedTs = 0;
  let cinemaLastPlayNudgeTs = 0;
  let cinemaReseekAttempts = 0;
  let cinemaDesyncRecoveries = 0;
  let lastEnsureFrameIdx = -999;
  let lastFallbackEnsureTs = 0;
  let mobIdleVideoEl = null;
  let mobIdleVideoKey = null;
  let cinemaBoostRate = 1.0;        // Temporary forward scroll turbo-boost on top of active Play (decays smoothly to 1.0x!)
  let cinemaAppliedRate = 1.0;
  let mobCinemaBoostTouch = false;  // True while dragging forward inside active Play on mobile
  let mobAutoplayArmed = false;     // Strong forward scroll arms seamless handoff into 1.0x Play!
  let isHyperWarp = false;          // Disabled in v114: 100% pure hardware 720p 0-B-frame <video> (<=6.5x PC, <=8.0x Mobile -> 0 jumps, 60fps locked!)
  const getHwMaxRate = () => (vw > 768 ? 6.5 : 8.0);
  const getHyperEnterVel = () => 99.0;
  const getHyperExitVel = () => 98.0;
  const getMaxScrollVel = () => (vw > 768 ? 6.5 : 8.0);

  function isFrameReady(f) {
    if (!f) return false;
    if (typeof ImageBitmap !== 'undefined' && f instanceof ImageBitmap) return f.width > 0;
    return Boolean(f.complete && f.naturalWidth > 0);
  }
  const frameW = (f) => (f ? (f.naturalWidth || f.width || 0) : 0);
  const frameH = (f) => (f ? (f.naturalHeight || f.height || 0) : 0);
  function promoteToBitmap(idx, img) {
    if (typeof createImageBitmap !== 'function' || vw <= 768) return;
    createImageBitmap(img).then((bmp) => {
      if (frames[idx] === img) {
        frames[idx] = bmp;
      } else {
        try { bmp.close(); } catch (_) {}
      }
    }).catch(() => {});
  }

  // Bounded LRU Evictor: prevents 6.6 GB bitmap memory leak -> ZERO iOS Safari OOM tab reloads & ZERO scroll GC stutters!
  function evictDistantFrames(centerIdx) {
    const isMob = vw <= 768;
    const maxNonAnchors = isMob ? 52 : 220;
    if (liveNonAnchorCount <= maxNonAnchors) return;
    const keepRadius = isMob ? 34 : 110;
    for (let i = 0; i < TOTAL_FRAMES && liveNonAnchorCount > maxNonAnchors * 0.72; i++) {
      if (isAnchorFrame[i] || !frames[i]) continue;
      if (Math.abs(i - centerIdx) > keepRadius) {
        const oldImg = frames[i];
        if (oldImg && typeof oldImg.close === 'function') {
          try { oldImg.close(); } catch (_) {}
        } else if (oldImg) {
          oldImg.onload = null;
          oldImg.onerror = null;
        }
        frames[i] = undefined;
        frameRequested[i] = 0;
        liveNonAnchorCount = Math.max(0, liveNonAnchorCount - 1);
      }
    }
  }

  function requestFrameIdx(idx, highPriority = false) {
    if (idx < 0 || idx >= TOTAL_FRAMES || frameRequested[idx]) return false;
    frameRequested[idx] = 1;
    const img = new Image();
    img.decoding = 'async';
    if (highPriority && 'fetchPriority' in img) {
      try { img.fetchPriority = 'high'; } catch (_) {}
    }
    img.onload = () => {
      if (!frames[idx] && !isAnchorFrame[idx]) liveNonAnchorCount++;
      frames[idx] = img;
      loadedCount++;
      promoteToBitmap(idx, img);
      if (idx === 0 || highPriority) {
        lastRenderKey = '';
        if (!cinemaMode || !cinemaVideoSynced) {
          drawFrameForProgress(smoothProgress, bhCurZoom, performance.now() * 0.001);
        }
      }
    };
    img.onerror = () => {
      // NEVER shrink maxFramesReady on transient error! Allow clean retry on next visit while nearest anchor renders seamlessly.
      frameRequested[idx] = 0;
    };
    img.src = FRAME_URL(idx + 1);
    return true;
  }

  function ensureFramesAroundP(p) {
    const idx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(p * (TOTAL_FRAMES - 1))));
    if (Math.abs(idx - lastEnsureFrameIdx) < 1 && frames[idx]) return;
    lastEnsureFrameIdx = idx;
    requestFrameIdx(idx, true);
    requestFrameIdx(idx + 1, true);
    requestFrameIdx(idx + 2, false);
    requestFrameIdx(idx + 4, false);
    requestFrameIdx(idx - 1, false);
    if (vw > 768) requestFrameIdx(idx + 7, false);
    evictDistantFrames(idx);
  }

  // Offscreen GPU buffer for Black Hole 5-Act Cinematic FX (Glitch / Impact Zoom / Tremor / Edge Break)
  const glitchCanvas = document.createElement('canvas');
  const glitchCtx = glitchCanvas.getContext('2d', { alpha: false });

  // Black Hole 5-Act Director State (1 unique scene per drum service; works in Cinema 60fps, Auto-Cruise & Manual!)
  let bhShotActive = false;
  let bhShotP = 0.528;
  let bhShotEnd = 0.554;
  let bhTargetZoom = 1.0;
  let bhCurZoom = 1.0;

  let bhStage = 0;            // 0=Planet, 1=Astronaut, 2=ImpactZoom, 3=Tremor, 4=Overload+EdgeBreak
  let bhFxType = 'none';      // 'none' | 'glitch' | 'impact_zoom' | 'impact_tremor' | 'impact_overload'
  let bhFxElapsed = 1.0;
  let bhFxDur = 0.50;
  let bhGlitchFromP = 0.528;
  let bhGlitchSeed = 1;

  let bhTremorTarget = 0;     // 0 (calm), 1 (tremble), 2 (strong violent tremble)
  let bhTremorCur = 0;
  let bhEdgeBreakTarget = 0;  // 0 (clean), 1 (breaking perimeter screen edges!)
  let bhEdgeBreakCur = 0;

  let bhCueStage = -1;
  let bhCanvasOverlayOnCinema = false;
  let cinemaPendingSeek = -1;

  function setNativeScroll(y, lockMs = 220) {
    programmaticScrollUntil = Math.max(programmaticScrollUntil, performance.now() + lockMs);
    window.scrollTo(0, y);
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // Mobile portrait smart camera framing: gently lifts Astronaut (sitting at y=58%..86% in 16:9 source)
  // straight into the open center stage (y=42%..70%) between the upper radial drum & sleek bottom dock!
  function getMobAstronautLift(p) {
    if (vw > 768) return 0;
    return smoothstep(0.554, 0.568, p) * (1 - smoothstep(0.624, 0.642, p));
  }

  function getCoverMetrics(srcW, srcH, cw, ch, zoom = 1, p = smoothProgress) {
    const astroLift = getMobAstronautLift(p);
    const effZoom = zoom * (1 + astroLift * 0.14);
    const ir = srcW / Math.max(1, srcH);
    const cr = cw / Math.max(1, ch);
    let dw, dh;
    if (cr > ir) { dw = cw * effZoom; dh = (cw / ir) * effZoom; }
    else { dh = ch * effZoom; dw = (ch * ir) * effZoom; }
    const dx = (cw - dw) * 0.5;
    // Shift image upward on mobile during Astronaut shots so full figure + Black Hole arch are 100% unobstructed!
    const dy = (ch - dh) * 0.5 - ch * 0.088 * astroLift;
    return { dw, dh, dx, dy };
  }

  function findNearestLoadedIdx(idx) {
    if (isFrameReady(frames[idx])) return idx;
    for (let d = 1; d < TOTAL_FRAMES; d++) {
      const a = idx - d, b = idx + d;
      if (a >= 0 && isFrameReady(frames[a])) return a;
      if (b < TOTAL_FRAMES && isFrameReady(frames[b])) return b;
    }
    return -1;
  }

  function findNearestLoaded(idx) {
    const fi = findNearestLoadedIdx(idx);
    return fi >= 0 ? frames[fi] : null;
  }

  function isVideoTimeBuffered(v, t) {
    if (!v || !v.buffered || v.buffered.length === 0) return false;
    for (let i = 0; i < v.buffered.length; i++) {
      if (v.buffered.start(i) <= t + 0.18 && v.buffered.end(i) >= t - 0.18) return true;
    }
    return false;
  }

  let lastCanvasP = -1;

  function drawVideoElToCanvas(v, p) {
    if (!v || v.readyState < 2 || !v.videoWidth || !v.videoHeight) return false;
    const cw = videoCanvas.width, ch = videoCanvas.height;
    if (cw < 2 || ch < 2) return false;
    const m = getCoverMetrics(v.videoWidth, v.videoHeight, cw, ch, bhCurZoom, p);
    ctx.globalAlpha = 1;
    ctx.drawImage(v, m.dx, m.dy, m.dw, m.dh);
    lastBlitImg = null;
    lastBlitWasSingle = false;
    lastCanvasP = p;
    lastRenderKey = `vidbridge_${(v.currentTime || 0).toFixed(3)}`;
    return true;
  }

  let revBridgeActive = false;
  let revBridgeLastSeekTs = 0;
  let revBridgeDrewThisFrame = false;
  let coldFallbackReqTs = 0;

  function findBracketingLoaded(fPos) {
    const iFloor = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(fPos)));
    const iCeil = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.ceil(fPos)));
    let prevIdx = -1;
    let nextIdx = -1;
    for (let i = iFloor; i >= Math.max(0, iFloor - 180); i--) {
      if (isFrameReady(frames[i])) { prevIdx = i; break; }
    }
    for (let i = iCeil; i <= Math.min(TOTAL_FRAMES - 1, iCeil + 180); i++) {
      if (isFrameReady(frames[i])) { nextIdx = i; break; }
    }
    if (prevIdx < 0) prevIdx = nextIdx;
    if (nextIdx < 0) nextIdx = prevIdx;
    return { prevIdx, nextIdx };
  }

  let lastBlitImg = null;
  let lastBlitZoomQ = -1;
  let lastBlitLiftQ = -1;
  let lastBlitWasSingle = false;

  function drawBlendedWebp(targetCtx, p, cw, ch, zoom = 1) {
    const fPos = Math.max(0, Math.min(maxFramesReady - 1, p * (maxFramesReady - 1)));
    // Dual-Gear Hyper-Warp renderer: pre-decoded GPU ImageBitmap blits (0 CPU decode spikes, locked 60fps!)
    if (isHyperWarp) {
      const activeSpeed = cinemaMode ? cinemaBoostRate : Math.abs(mobScrollVel);
      const warpZoom = zoom * (1 + Math.min(0.042, Math.max(0, activeSpeed - getHyperExitVel()) * 0.0020));
      if (activeSpeed > 12.0) {
        const imgNear = findNearestLoaded(Math.round(fPos));
        if (!imgNear) return false;
        const m = getCoverMetrics(frameW(imgNear), frameH(imgNear), cw, ch, warpZoom, p);
        targetCtx.globalAlpha = 1;
        targetCtx.drawImage(imgNear, m.dx, m.dy, m.dw, m.dh);
        if (targetCtx === ctx) { lastBlitImg = null; lastBlitWasSingle = false; }
        return true;
      }
      const { prevIdx, nextIdx } = findBracketingLoaded(fPos);
      const img0 = prevIdx >= 0 ? frames[prevIdx] : null;
      if (!img0) return false;
      const m0 = getCoverMetrics(frameW(img0), frameH(img0), cw, ch, warpZoom, p);
      targetCtx.globalAlpha = 1;
      targetCtx.drawImage(img0, m0.dx, m0.dy, m0.dw, m0.dh);
      if (nextIdx > prevIdx) {
        const img1 = frames[nextIdx];
        const t = Math.max(0, Math.min(1, (fPos - prevIdx) / (nextIdx - prevIdx)));
        if (img1 && t > 0.025) {
          const smoothA = t * t * (3 - 2 * t);
          const m1 = getCoverMetrics(frameW(img1), frameH(img1), cw, ch, warpZoom, p);
          targetCtx.globalAlpha = smoothA;
          targetCtx.drawImage(img1, m1.dx, m1.dy, m1.dw, m1.dh);
          targetCtx.globalAlpha = 1;
        }
      }
      if (targetCtx === ctx) {
        lastBlitImg = null;
        lastBlitWasSingle = false;
      }
      return true;
    }

    const i0 = Math.floor(fPos);
    const i1 = Math.min(maxFramesReady - 1, i0 + 1);
    const frac = fPos - i0;
    const foundIdx0 = findNearestLoadedIdx(i0);
    if (foundIdx0 < 0) return false;
    const foundP0 = foundIdx0 / Math.max(1, TOTAL_FRAMES - 1);
    // NEVER overwrite a fresher canvas snapshot (e.g. from video bridge) with a stale distant WebP (like 00:00 Hero)!
    if (targetCtx === ctx && !bhShotActive && lastCanvasP >= 0 && Math.abs(foundP0 - p) > Math.abs(lastCanvasP - p) + 0.045) {
      return true;
    }
    const img0 = frames[foundIdx0];

    const singleFast = isUserScrolling || (vw <= 768 && Math.abs(targetProgress - smoothProgress) > 0.004);
    const zoomQ = Math.round(zoom * 1000);
    const liftQ = Math.round(getMobAstronautLift(p) * 1000);
    // Zero-cost dedupe during fast mobile fling: if the nearest anchor bitmap hasn't changed, skip full-screen canvas blit!
    if (singleFast && targetCtx === ctx && lastBlitWasSingle && img0 === lastBlitImg && zoomQ === lastBlitZoomQ && liftQ === lastBlitLiftQ) {
      return true;
    }

    const m = getCoverMetrics(frameW(img0), frameH(img0), cw, ch, zoom, p);
    targetCtx.globalAlpha = 1;
    targetCtx.drawImage(img0, m.dx, m.dy, m.dw, m.dh);

    if (!singleFast && frac > 0.008 && i1 !== i0) {
      const img1 = findNearestLoaded(i1);
      if (img1 && img1 !== img0) {
        const smoothA = frac * frac * (3 - 2 * frac);
        targetCtx.globalAlpha = smoothA;
        targetCtx.drawImage(img1, m.dx, m.dy, m.dw, m.dh);
        targetCtx.globalAlpha = 1;
      }
    }
    if (targetCtx === ctx) {
      lastBlitImg = img0;
      lastBlitZoomQ = zoomQ;
      lastBlitLiftQ = liftQ;
      lastBlitWasSingle = singleFast;
      lastCanvasP = foundP0;
    }
    return true;
  }

  function drawLiveVideoToCtx(targetCtx, cw, ch, zoom = 1) {
    if (cinemaVideo.readyState >= 2 && cinemaVideo.videoWidth > 0) {
      const m = getCoverMetrics(cinemaVideo.videoWidth, cinemaVideo.videoHeight, cw, ch, zoom);
      targetCtx.globalAlpha = 1;
      targetCtx.drawImage(cinemaVideo, m.dx, m.dy, m.dw, m.dh);
      return true;
    }
    return false;
  }

  // Unified 10-Mode GPU WebGL Dual-Phase Flow-Map Cinemagraph Engine
  // Mounted directly inside #stage as a ZERO-COPY GPU swapchain layer (eliminates ctx.drawImage(webglCanvas) GPU->CPU readback stalls!)
  // Runs STRICTLY while standing still + auto-adapts pacing on slow/software GPUs so UI & scrolling ALWAYS stay silky 60fps!
  const livingRenderer = createLivingSceneRenderer();
  if (livingRenderer && livingRenderer.canvas && videoCanvas && videoCanvas.parentNode) {
    videoCanvas.insertAdjacentElement('afterend', livingRenderer.canvas);
  }
  let livingCanvasVisible = false;
  let livingLastDrawMs = 0;
  let livingPrevRafTs = 0;
  let livingSlowStreak = 0;
  let livingDisabledSoftware = false;
  let livingThrottleMs = 0;

  function setLivingCanvasVisible(vis) {
    const next = Boolean(vis);
    if (next === livingCanvasVisible) return;
    livingCanvasVisible = next;
    if (!next) livingPrevRafTs = 0;
    if (livingRenderer && livingRenderer.canvas) {
      livingRenderer.canvas.classList.toggle('is-visible', next);
    }
  }

  function renderLivingDirect(p, cw, ch, zoom, nowSec) {
    if (!livingRenderer || livingDisabledSoftware || !livingRenderer.isActive(p)) return false;
    const nowMs = performance.now();
    // True GPU-compositor frame pacing check (skip first 2.5s cold boot so real GPUs never false-trip during font/asset init!)
    if (livingCanvasVisible && livingPrevRafTs > 0 && nowMs > 2500 && document.visibilityState === 'visible') {
      const rafGap = nowMs - livingPrevRafTs;
      if (rafGap > 115 && rafGap < 2500) {
        livingSlowStreak++;
        if (livingSlowStreak >= 4) {
          livingDisabledSoftware = true;
          setLivingCanvasVisible(false);
          return false;
        }
        livingThrottleMs = 66;
      } else if (rafGap > 28 && rafGap <= 105) {
        livingSlowStreak = Math.max(0, livingSlowStreak - 1);
        livingThrottleMs = 33;
      } else if (rafGap <= 24) {
        livingSlowStreak = 0;
        livingThrottleMs = 0;
      }
    }
    if (livingThrottleMs > 0 && (nowMs - livingLastDrawMs) < livingThrottleMs && livingCanvasVisible) {
      return true;
    }

    const astroLift = getMobAstronautLift(p);
    const effZoom = zoom * (1 + astroLift * 0.14);
    const liftYFrac = 0.088 * astroLift;
    let ok = false;

    // Zero-network exact-pixel handoff (Desktop & Mobile): feed the paused <video> directly into WebGL tex0 ONCE per stop!
    if (!bhShotActive && mobIdleVideoEl && mobIdleVideoKey && mobIdleVideoEl.readyState >= 2 && mobIdleVideoEl.videoWidth > 0) {
      ok = livingRenderer.render(mobIdleVideoEl, null, 0, cw, ch, effZoom, nowSec, p, liftYFrac, mobIdleVideoKey);
    }
    if (!ok) {
      const fPos = Math.max(0, Math.min(maxFramesReady - 1, p * (maxFramesReady - 1)));
      const i0 = Math.floor(fPos);
      const i1 = Math.min(maxFramesReady - 1, i0 + 1);
      const frac = fPos - i0;
      const fi0 = findNearestLoadedIdx(i0);
      const foundP0 = fi0 >= 0 ? fi0 / Math.max(1, TOTAL_FRAMES - 1) : -1;
      if (fi0 >= 0 && Math.abs(foundP0 - p) <= 0.06) {
        const img0 = frames[fi0];
        const img1 = (frac > 0.008 && i1 !== i0) ? findNearestLoaded(i1) : img0;
        const smoothA = frac * frac * (3 - 2 * frac);
        ok = livingRenderer.render(img0, img1, smoothA, cw, ch, effZoom, nowSec, p, liftYFrac, null);
      }
    }

    if (ok) {
      livingLastDrawMs = performance.now();
      livingPrevRafTs = nowMs;
      setLivingCanvasVisible(true);
      return true;
    }
    return false;
  }

  // Draws Perimeter Reality-Break Corruption ONLY around the 4 outer edges of the screen (Act 4!)
  // Center Astronaut remains clear & dramatic while universe edges fracture & bug out!
  function drawPerimeterRealityBreak(cw, ch, strength, nowSec) {
    if (strength <= 0.02) return;
    const tick = Math.floor(nowSec * 26) + bhGlitchSeed * 13;
    const hash = (k) => {
      const x = Math.sin(k * 127.1 + tick * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    // Periodic intense fracture spike every ~0.45s so edges feel truly unstable & breaking!
    const spike = 0.72 + 0.28 * Math.max(0, Math.sin(nowSec * 14.5) * Math.sin(nowSec * 6.3));
    const s = Math.min(1.15, strength * spike);

    const edgeW = cw * 0.165;
    const edgeH = ch * 0.155;

    ctx.save();
    // 1. Displaced jagged reality chunks along Left, Right, Top & Bottom borders
    const sideChunks = 14;
    for (let i = 0; i < sideChunks; i++) {
      const isRight = i % 2 === 1;
      const bw = Math.floor((0.03 + hash(i * 4 + 1) * 0.13) * cw);
      const bh = Math.floor((0.025 + hash(i * 4 + 2) * 0.10) * ch);
      const bx = isRight ? cw - bw : 0;
      const by = Math.floor(hash(i * 4 + 3) * (ch - bh));
      const shiftX = (hash(i * 4 + 4) - 0.5) * 54 * s;
      const shiftY = (hash(i * 4 + 5) - 0.5) * 14 * s;
      ctx.drawImage(glitchCanvas, bx, by, bw, bh, bx + shiftX, by + shiftY, bw, bh);

      // Chromatic cyan / molten-orange tear fringe along fractured edge
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = i % 3 === 0
        ? `rgba(56, 236, 255, ${(0.22 * s).toFixed(3)})`
        : `rgba(255, 102, 54, ${(0.19 * s).toFixed(3)})`;
      ctx.fillRect(bx + shiftX * 0.5, by, bw * 0.85, Math.max(2, bh * 0.22));
      ctx.globalCompositeOperation = 'source-over';
    }

    // Top & bottom border fracture strips
    for (let j = 0; j < 10; j++) {
      const isBot = j % 2 === 1;
      const bw = Math.floor((0.08 + hash(j * 5 + 70) * 0.22) * cw);
      const bh = Math.floor((0.018 + hash(j * 5 + 71) * 0.085) * ch);
      const bx = Math.floor(hash(j * 5 + 72) * (cw - bw));
      const by = isBot ? ch - bh : 0;
      const shiftX = (hash(j * 5 + 73) - 0.5) * 68 * s;
      ctx.drawImage(glitchCanvas, bx, by, bw, bh, bx + shiftX, by, bw, bh);
    }

    // 2. Dark void reality cracks biting into outer corners & rims
    for (let k = 0; k < 8; k++) {
      const side = k % 4;
      let vx, vy, vwR, vhR;
      if (side === 0) { vx = 0; vy = hash(k + 120) * ch; vwR = (0.015 + hash(k + 130) * 0.065) * cw * s; vhR = 3 + hash(k + 140) * 18; }
      else if (side === 1) { vwR = (0.015 + hash(k + 130) * 0.065) * cw * s; vx = cw - vwR; vy = hash(k + 120) * ch; vhR = 3 + hash(k + 140) * 18; }
      else if (side === 2) { vx = hash(k + 120) * cw; vy = 0; vwR = (0.06 + hash(k + 130) * 0.16) * cw; vhR = (0.01 + hash(k + 140) * 0.04) * ch * s; }
      else { vx = hash(k + 120) * cw; vhR = (0.01 + hash(k + 140) * 0.04) * ch * s; vy = ch - vhR; vwR = (0.06 + hash(k + 130) * 0.16) * cw; }
      ctx.fillStyle = `rgba(2, 4, 10, ${(0.78 * s).toFixed(3)})`;
      ctx.fillRect(vx, vy, vwR, vhR);
    }

    // 3. Electric perimeter RGB aberration vignette + crackling thin border scan-tears
    ctx.globalCompositeOperation = 'lighter';
    const leftGrad = ctx.createLinearGradient(0, 0, edgeW, 0);
    leftGrad.addColorStop(0, `rgba(48, 224, 255, ${(0.26 * s).toFixed(3)})`);
    leftGrad.addColorStop(1, 'rgba(48, 224, 255, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, edgeW, ch);

    const rightGrad = ctx.createLinearGradient(cw, 0, cw - edgeW, 0);
    rightGrad.addColorStop(0, `rgba(255, 92, 54, ${(0.26 * s).toFixed(3)})`);
    rightGrad.addColorStop(1, 'rgba(255, 92, 54, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(cw - edgeW, 0, edgeW, ch);

    const topGrad = ctx.createLinearGradient(0, 0, 0, edgeH);
    topGrad.addColorStop(0, `rgba(128, 232, 255, ${(0.18 * s).toFixed(3)})`);
    topGrad.addColorStop(1, 'rgba(128, 232, 255, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, cw, edgeH);

    const botGrad = ctx.createLinearGradient(0, ch, 0, ch - edgeH);
    botGrad.addColorStop(0, `rgba(255, 168, 72, ${(0.22 * s).toFixed(3)})`);
    botGrad.addColorStop(1, 'rgba(255, 168, 72, 0)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, ch - edgeH, cw, edgeH);

    // Razor-thin bright glitch lines flickering strictly along outer borders
    for (let t = 0; t < 6; t++) {
      const isHorizEdge = t < 3;
      const ly = isHorizEdge
        ? (t % 2 === 0 ? hash(t + 200) * edgeH : ch - hash(t + 200) * edgeH)
        : hash(t + 210) * ch;
      const lx = isHorizEdge ? hash(t + 220) * cw * 0.5 : (t % 2 === 0 ? 0 : cw - edgeW);
      const lw = isHorizEdge ? cw * (0.2 + hash(t + 230) * 0.4) : edgeW * (0.5 + hash(t + 230) * 0.5);
      ctx.fillStyle = t % 2 === 0
        ? `rgba(210, 250, 255, ${(0.62 * s).toFixed(3)})`
        : `rgba(255, 198, 112, ${(0.55 * s).toFixed(3)})`;
      ctx.fillRect(lx, ly, lw, 1.5);
    }
    ctx.restore();
  }

  function drawFrameForProgress(p, zoom = 1, nowSec = 0) {
    const cw = videoCanvas.width;
    const ch = videoCanvas.height;
    if (cw < 2 || ch < 2) return;

    const fxActive = bhFxElapsed < bhFxDur && bhFxType !== 'none';
    const hasOngoingBhFx = bhTremorCur > 0.015 || bhEdgeBreakCur > 0.015;
    // Skip heavy WebGL flow shader ONLY while actively scrubbing (Sun, Black Hole Panorama & Astronaut all live & breathe on stop!)
    const inLivingScene = !cinemaMode && !isUserScrolling && !livingDisabledSoftware && Boolean(livingRenderer && livingRenderer.isActive(p));
    const needDynamic = fxActive || hasOngoingBhFx || inLivingScene || cinemaMode;

    // ZERO-COPY FAST-PATH: when standing still in a Living Scene without active glitch/tremor FX,
    // render directly on the GPU-composited WebGL livingCanvas (ZERO ctx.drawImage(webglCanvas) GPU->CPU readbacks!)
    if (inLivingScene && !fxActive && !hasOngoingBhFx && !cinemaMode) {
      if (renderLivingDirect(p, cw, ch, zoom, nowSec)) {
        lastRenderKey = `liv_${nowSec.toFixed(3)}`;
        return;
      }
    }
    setLivingCanvasVisible(false);

    const quantP = Math.round(p * 32000);
    const quantZ = Math.round(zoom * 1000);
    const rKey = needDynamic ? `dyn_${nowSec.toFixed(3)}` : `p_${quantP}_z_${quantZ}`;
    if (rKey === lastRenderKey) return;

    if (!needDynamic) {
      if (drawBlendedWebp(ctx, p, cw, ch, zoom)) {
        lastRenderKey = rKey;
      }
      return;
    }

    const u = fxActive ? Math.max(0, Math.min(1, bhFxElapsed / bhFxDur)) : 1;

    // If user manually clicked/swiped a service during Кино 60fps, seek IMMEDIATELY at glitch onset (u >= 0.04) so buffer is ready before peak!
    if (cinemaMode && cinemaPendingSeek >= 0 && (!fxActive || u >= 0.04 || bhFxType !== 'glitch')) {
      const dur = getActiveCinemaDur();
      const tgt = Math.max(0, Math.min(dur - 0.2, cinemaPendingSeek));
      cinemaVirtualTime = tgt;
      cinemaVideoSynced = false;
      cinemaLockPrevVidT = -1;
      document.body.classList.remove('is-cinema-ready');
      try { cinemaVideo.currentTime = tgt; } catch (_) {}
      cinemaPendingSeek = -1;
    }

    // === MODE A: FULL UNIVERSE REALITY-GLITCH (Swaps scene cleanly RIGHT AT PEAK FLASH u = 0.38 — ZERO post-glitch delay!) ===
    if (fxActive && bhFxType === 'glitch') {
      let gInt = 0;
      if (u < 0.38) {
        gInt = Math.pow(u / 0.38, 0.55);
      } else {
        gInt = Math.pow(1 - (u - 0.38) / 0.62, 2.2);
        if (u > 0.60 && u < 0.67) gInt = Math.max(gInt, 0.32);
        if (u > 0.79 && u < 0.84) gInt = Math.max(gInt, 0.14);
      }

      // Target post-swap frame: guarantees Astronaut is ALREADY on screen at u >= 0.38 with zero lag!
      const targetSwapP = (bhStage === 1 && p < 0.564) ? 0.5655 : p;
      let sampleP = targetSwapP;
      if (u < 0.38) {
        const tickIdx = Math.floor(u * 20);
        const rewindTable = [bhGlitchFromP, 0.542, 0.568, 0.602, 0.528, targetSwapP];
        sampleP = rewindTable[(tickIdx + bhGlitchSeed) % rewindTable.length];
      }

      const punchZoom = zoom * (1 + Math.sin(u * Math.PI) * 0.068 * (0.45 + 0.55 * gInt));
      if (glitchCanvas.width !== cw || glitchCanvas.height !== ch) {
        glitchCanvas.width = cw;
        glitchCanvas.height = ch;
      }
      const videoOnTarget = cinemaMode && cinemaVideoSynced && cinemaPendingSeek < 0 && !cinemaVideo.seeking && (bhStage !== 1 || p >= 0.5636);
      const drewBase = (u >= 0.38 && videoOnTarget)
        ? (drawLiveVideoToCtx(glitchCtx, cw, ch, punchZoom) || drawBlendedWebp(glitchCtx, sampleP, cw, ch, punchZoom))
        : drawBlendedWebp(glitchCtx, sampleP, cw, ch, punchZoom);
      if (!drewBase) return;
      lastRenderKey = rKey;

      const shakeX = Math.sin(u * 82 + bhGlitchSeed) * 3.2 * gInt;
      const shakeY = Math.cos(u * 68 + bhGlitchSeed * 2) * 1.8 * gInt;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(glitchCanvas, shakeX, shakeY);

      const tick = Math.floor(u * 36) + bhGlitchSeed * 17;
      const hash = (k) => {
        const x = Math.sin(k * 127.1 + tick * 311.7) * 43758.5453;
        return x - Math.floor(x);
      };

      const sliceCount = Math.max(4, Math.round(13 * gInt));
      for (let s = 0; s < sliceCount; s++) {
        const sy = Math.floor(hash(s * 3 + 1) * ch);
        const sh = Math.max(8, Math.floor((0.015 + hash(s * 3 + 2) * 0.085) * ch));
        const maxShift = (0.025 + 0.075 * gInt) * cw;
        const sxOff = (hash(s * 3 + 3) - 0.5) * 2 * maxShift;
        ctx.drawImage(glitchCanvas, 0, sy, cw, sh, sxOff, sy, cw, sh);
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const chromaShift = (8 + 26 * gInt) * (cw / 1440);
      for (let c = 0; c < 6; c++) {
        const cy = Math.floor(hash(c * 5 + 40) * ch);
        const chBand = Math.max(16, Math.floor((0.04 + hash(c * 5 + 41) * 0.12) * ch));
        ctx.globalAlpha = 0.24 * gInt;
        ctx.drawImage(glitchCanvas, 0, cy, cw, chBand, -chromaShift, cy, cw, chBand);
        ctx.fillStyle = `rgba(56, 232, 255, ${(0.16 * gInt).toFixed(3)})`;
        ctx.fillRect(0, cy, cw, chBand);
        ctx.globalAlpha = 0.22 * gInt;
        ctx.drawImage(glitchCanvas, 0, cy, cw, chBand, chromaShift, cy, cw, chBand);
        ctx.fillStyle = `rgba(255, 114, 72, ${(0.13 * gInt).toFixed(3)})`;
        ctx.fillRect(0, cy, cw, chBand);
      }

      const tearBars = Math.round(4 * gInt);
      for (let b = 0; b < tearBars; b++) {
        const by = Math.floor(hash(b * 7 + 90) * ch);
        const bh = 1 + Math.floor(hash(b * 7 + 91) * 3.5);
        const bx = Math.floor(hash(b * 7 + 92) * cw * 0.3);
        const bw = Math.floor(cw * (0.45 + hash(b * 7 + 93) * 0.55));
        ctx.fillStyle = b % 2 === 0
          ? `rgba(220, 250, 255, ${(0.72 * gInt).toFixed(3)})`
          : `rgba(255, 224, 146, ${(0.62 * gInt).toFixed(3)})`;
        ctx.fillRect(bx, by, bw, bh);
      }

      const flashEnv = Math.max(0, 1 - Math.abs(u - 0.38) / 0.085);
      if (flashEnv > 0.01) {
        const flGrad = ctx.createRadialGradient(cw * 0.5, ch * 0.5, cw * 0.05, cw * 0.5, ch * 0.5, cw * 0.65);
        flGrad.addColorStop(0, `rgba(220, 248, 255, ${(0.34 * flashEnv).toFixed(3)})`);
        flGrad.addColorStop(0.55, `rgba(255, 214, 128, ${(0.16 * flashEnv).toFixed(3)})`);
        flGrad.addColorStop(1, 'rgba(64, 180, 255, 0)');
        ctx.fillStyle = flGrad;
        ctx.fillRect(0, 0, cw, ch);
      }
      ctx.restore();
      return;
    }

    // === MODE B: IMPACT ZOOM (Act 2) / IMPACT THUMP + GRAVITY TREMOR (Act 3) / OVERLOAD + EDGE BREAK (Act 4) ===
    let extraZoom = 0;
    let impactShakeX = 0;
    let impactShakeY = 0;
    let ringProgress = -1;
    let ringAlpha = 0;
    let focusVignette = 0;

    if (fxActive) {
      const decay = Math.exp(-u * 6.8);
      if (bhFxType === 'impact_zoom') {
        // Controlled cinematic bass-drop slam-zoom (smooth, comfortable to read cards!)
        extraZoom = u < 0.22
          ? Math.pow(u / 0.22, 0.42) * 0.085
          : Math.pow(1 - (u - 0.22) / 0.78, 1.8) * 0.085;
        impactShakeX = Math.sin(u * 42) * 3.0 * decay;
        impactShakeY = Math.cos(u * 38) * 3.4 * decay;
        ringProgress = u;
        ringAlpha = (1 - u) * (1 - u) * 0.62;
        focusVignette = Math.sin(u * Math.PI) * 0.38;
      } else if (bhFxType === 'impact_tremor' || bhFxType === 'impact_overload') {
        // Refined gravity impact thump (gentle background pulse — NEVER blurs card reading!)
        const mult = bhFxType === 'impact_overload' ? 1.25 : 1.0;
        extraZoom = Math.sin(u * Math.PI) * 0.018 * decay * mult;
        impactShakeX = Math.sin(u * 48) * 3.8 * decay * mult;
        impactShakeY = Math.cos(u * 44) * 4.2 * decay * mult;
        ringProgress = u;
        ringAlpha = (1 - u) * (1 - u) * 0.48 * mult;
        focusVignette = Math.sin(u * Math.PI) * 0.28 * mult;
      }
    }

    // Gentle atmospheric low-frequency gravitational tremor (subtle & readable — ~72% calmer!)
    let tremorX = 0, tremorY = 0, tremorRoll = 0;
    if (bhTremorCur > 0.015) {
      const scaleK = cw / 1440;
      const amp = (bhTremorCur <= 1.05 ? bhTremorCur * 1.35 : 1.35 + (bhTremorCur - 1.0) * 1.25) * scaleK;
      tremorX = (Math.sin(nowSec * 22.0) * 0.55 + Math.sin(nowSec * 37.5) * 0.30 + Math.cos(nowSec * 53.0) * 0.15) * amp;
      tremorY = (Math.cos(nowSec * 25.4) * 0.55 + Math.sin(nowSec * 41.2) * 0.30 + Math.sin(nowSec * 58.6) * 0.15) * amp;
      if (bhTremorCur > 1.05) {
        const over = bhTremorCur - 1.0;
        tremorRoll = (Math.sin(nowSec * 16.5) * 0.65 + Math.cos(nowSec * 31.0) * 0.35) * 0.0020 * over;
      }
    }

    // Minimal zoom headroom so transformed edges never expose black bars
    const shakePad = (bhTremorCur > 0.02 || fxActive) ? 0.012 + bhTremorCur * 0.004 : 0;
    const finalZoom = zoom + extraZoom + shakePad;

    if (glitchCanvas.width !== cw || glitchCanvas.height !== ch) {
      glitchCanvas.width = cw;
      glitchCanvas.height = ch;
    }
    // CRITICAL: NEVER draw <video> onto canvas unless cinemaVideoSynced is verified (prevents 00:00 Hero waterfall flash!)
    const drewBase = (cinemaMode && cinemaVideoSynced)
      ? (drawLiveVideoToCtx(glitchCtx, cw, ch, finalZoom) || drawBlendedWebp(glitchCtx, p, cw, ch, finalZoom))
      : drawBlendedWebp(glitchCtx, p, cw, ch, finalZoom);
    if (!drewBase) return;
    lastRenderKey = rKey;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.translate(cw * 0.5 + impactShakeX + tremorX, ch * 0.5 + impactShakeY + tremorY);
    if (Math.abs(tremorRoll) > 0.0001) ctx.rotate(tremorRoll);
    ctx.drawImage(glitchCanvas, -cw * 0.5, -ch * 0.5);
    ctx.restore();

    // Expanding Golden Gravity Impact Shockwave Ring + Radial Focus Vignette (Act 2/3/4 punch!)
    if (focusVignette > 0.01) {
      ctx.save();
      const vig = ctx.createRadialGradient(cw * 0.5, ch * 0.56, cw * 0.16, cw * 0.5, ch * 0.56, cw * 0.68);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(2, 4, 10, ${focusVignette.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
    if (ringProgress >= 0 && ringAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rCx = cw * 0.50;
      const rCy = ch * 0.58;
      const rad = cw * (0.06 + Math.pow(ringProgress, 0.72) * 0.68);
      const ringGrad = ctx.createRadialGradient(rCx, rCy, Math.max(1, rad - 36), rCx, rCy, rad + 18);
      ringGrad.addColorStop(0, 'rgba(255, 210, 128, 0)');
      ringGrad.addColorStop(0.55, `rgba(255, 224, 156, ${(ringAlpha * 0.55).toFixed(3)})`);
      ringGrad.addColorStop(0.82, `rgba(126, 228, 255, ${(ringAlpha * 0.35).toFixed(3)})`);
      ringGrad.addColorStop(1, 'rgba(126, 228, 255, 0)');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.arc(rCx, rCy, rad + 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Perimeter Reality-Break Edge Corruption (ONLY Act 4 — edges break while center Astronaut holds!)
    if (bhEdgeBreakCur > 0.02) {
      drawPerimeterRealityBreak(cw, ch, bhEdgeBreakCur, nowSec);
    }
  }

  function buildLoadOrder() {
    const order = [], seen = new Uint8Array(TOTAL_FRAMES);
    const push = (i) => { if (i >= 0 && i < TOTAL_FRAMES && !seen[i]) { seen[i] = 1; order.push(i); } };
    // Preload ONLY the ~65 permanent keyframe anchors (~2MB total) on BOTH Desktop & Mobile so HTTP/2 stays 100% free for the 26MB hardware MP4s!
    for (let i = 0; i < TOTAL_FRAMES; i++) if (isAnchorFrame[i]) push(i);
    return order;
  }

  const loadQueue = buildLoadOrder();
  let queuePos = 0;
  let webpActiveWorkers = 0;
  const getPreloadConcurrency = () => (vw > 768 ? 3 : 2);

  let phase2WarpAnchorsQueued = false;
  function maybeEnqueuePhase2WarpAnchors() {
    if (phase2WarpAnchorsQueued || vw <= 768) return;
    phase2WarpAnchorsQueued = true;
    // After initial ~72 anchors finish & video buffers, lazily trickle-load +64 midpoint anchors (~0.97s spacing) pre-decoded as ImageBitmap!
    for (let i = 14; i < TOTAL_FRAMES; i += 28) {
      if (!isAnchorFrame[i]) {
        isAnchorFrame[i] = 1;
        loadQueue.push(i);
      }
    }
    resumeWebpPreloader();
  }
  setTimeout(() => {
    // Pre-decode heavy iPhone showcase strips off-thread immediately at boot so cold scroll into #sceneCases has 0ms decode spike!
    document.querySelectorAll('#sceneCases .iphone3d-scroll-strip img').forEach((im) => {
      if (typeof im.decode === 'function') im.decode().catch(() => {});
    });
  }, 250);

  function loadNextFrame() {
    if (cinemaMode || isUserScrolling || queuePos >= loadQueue.length) return;
    let idx = -1;
    while (queuePos < loadQueue.length) {
      const cand = loadQueue[queuePos++];
      if (!isAnchorFrame[cand]) continue;
      if (!frameRequested[cand]) { idx = cand; break; }
    }
    if (idx < 0) return;
    frameRequested[idx] = 1;
    webpActiveWorkers++;
    const img = new Image();
    img.decoding = 'async';
    const done = () => {
      webpActiveWorkers = Math.max(0, webpActiveWorkers - 1);
      if (!cinemaMode && !isUserScrolling) loadNextFrame();
    };
    img.onload = () => {
      if (!frames[idx] && !isAnchorFrame[idx]) liveNonAnchorCount++;
      frames[idx] = img;
      loadedCount++;
      promoteToBitmap(idx, img);
      if (idx === 0) {
        lastRenderKey = '';
        drawFrameForProgress(smoothProgress, 1.0, performance.now() * 0.001);
      }
      done();
    };
    img.onerror = () => {
      frameRequested[idx] = 0;
      done();
    };
    img.src = FRAME_URL(idx + 1);
  }
  function resumeWebpPreloader() {
    if (cinemaMode || isUserScrolling || queuePos >= loadQueue.length) return;
    const lim = phase2WarpAnchorsQueued ? 1 : getPreloadConcurrency();
    while (webpActiveWorkers < lim && queuePos < loadQueue.length) {
      loadNextFrame();
    }
  }
  resumeWebpPreloader();

  // ========================================================================
  // 2B. SMART BACKGROUND RAM PRELOADER FOR 60FPS CINEMA MP4 (ZERO BUFFER STALLS!)
  //     Streams the full 60fps MP4 cleanly into an in-memory Blob URL so automatic
  //     cinema playback runs 100% from RAM with 0ms network stalls & instant seeking!
  // ========================================================================
  const CINEMA_VIDEO_SRC = cinemaVideo ? (cinemaVideo.getAttribute('src') || 'media/journey_cinema_24fps.mp4?v=69') : '';
  let cinemaBlobUrl = '';
  let cinemaBlobAttached = false;
  let cinemaRamPct = 0;
  let cinemaRamStarted = false;

  function attachCinemaBlobIfIdle() {
    if (!cinemaBlobUrl || cinemaBlobAttached || !cinemaVideo) return;
    // Never blink mid-playback or while <video> currently holds the screen -> attaches cleanly once Living Canvas owns the viewport!
    if (cinemaMode || mobScrubState !== 'idle' || mobVideoHoldingFrame) return;
    cinemaBlobAttached = true;
    cinemaVideo.src = cinemaBlobUrl;
    cinemaVideo.load();
    cinemaVideo.addEventListener('loadedmetadata', () => {
      if (cinemaMode) return;
      const syncT = Math.max(0, Math.min(getActiveCinemaDur() - 0.15, pToVideoTime(smoothProgress)));
      if (syncT > 0.05) {
        try { cinemaVideo.currentTime = syncT; } catch (_) {}
      }
    }, { once: true });
    if (window.__cinemaPerf) window.__cinemaPerf.blobAttached = true;
  }

  function getVideoBufferedAhead() {
    if (!cinemaVideo || !cinemaVideo.buffered || cinemaVideo.buffered.length === 0) return 0;
    const ct = cinemaVideo.currentTime || 0;
    for (let i = 0; i < cinemaVideo.buffered.length; i++) {
      if (cinemaVideo.buffered.start(i) <= ct + 0.5 && cinemaVideo.buffered.end(i) >= ct) {
        return Math.max(0, cinemaVideo.buffered.end(i) - ct);
      }
    }
    return 0;
  }

  function startCinemaRamPrefetch() {
    if (cinemaRamStarted || !CINEMA_VIDEO_SRC || !cinemaVideo || typeof fetch !== 'function') return;
    // Skip 103MB full-RAM prefetch on narrow mobile viewports so iOS/Android stream cleanly via HTTP 206 Range!
    if (window.innerWidth <= 768) return;
    // Never start competing 103MB RAM download while user is actively scrolling or during opening Hero playback!
    if ((mobScrubState !== 'idle' || isUserScrolling) || (cinemaMode && !cinemaBlobAttached && (smoothProgress < 0.09 || getVideoBufferedAhead() < 16))) {
      setTimeout(startCinemaRamPrefetch, 1400);
      return;
    }
    cinemaRamStarted = true;
    const btn = document.getElementById('autopilotBtn');
    const setBufProgress = (ratio) => {
      cinemaRamPct = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
      if (window.__cinemaPerf) window.__cinemaPerf.ramPct = cinemaRamPct;
      if (btn) btn.style.setProperty('--buf', ratio.toFixed(3));
    };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    fetch(CINEMA_VIDEO_SRC, { cache: 'force-cache' })
      .then(async (res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const total = parseInt(res.headers.get('content-length') || '0', 10) || 103500190;
        if (!res.body || typeof res.body.getReader !== 'function') {
          const blob = await res.blob();
          setBufProgress(1);
          return blob;
        }
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;
        let lastUiTs = 0;
        let bytesSinceYield = 0;
        while (true) {
          // Yield generously whenever user is scrubbing or playing live HTTP so <video> keeps 100% exclusive bandwidth!
          if ((mobScrubState !== 'idle' || isUserScrolling) || (cinemaMode && !cinemaBlobAttached && (smoothProgress < 0.09 || getVideoBufferedAhead() < 16))) {
            await sleep(220);
            continue;
          }
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          bytesSinceYield += value.byteLength;
          const now = performance.now();
          if (now - lastUiTs > 160) {
            lastUiTs = now;
            setBufProgress(Math.min(0.99, received / total));
          }
          if (cinemaMode && bytesSinceYield >= 2097152) {
            bytesSinceYield = 0;
            await sleep(16);
          }
        }
        setBufProgress(1);
        return new Blob(chunks, { type: 'video/mp4' });
      })
      .then((blob) => {
        cinemaBlobUrl = URL.createObjectURL(blob);
        if (window.__cinemaPerf) window.__cinemaPerf.ramReady = true;
        if (btn) btn.classList.add('is-ram-ready');
        attachCinemaBlobIfIdle();
      })
      .catch(() => {
        // Clean silent fallback to standard Range 206 streaming
        if (btn) btn.style.setProperty('--buf-op', '0');
      });
  }

  window.__cinemaPerf = { ramReady: false, ramPct: 0, blobAttached: false, horizonPrewarmed: false };
  // Lightweight 26MB 0-B-frame MP4 streams natively via HTTP 206 Range with ZERO duplicate 100MB RAM fetch contention!
  {
    const btn = document.getElementById('autopilotBtn');
    if (btn) btn.style.setProperty('--buf-op', '0');
  }

  let cachedMaxScroll = 1;
  function refreshMaxScroll() {
    cachedMaxScroll = Math.max(1, (scrollSpace ? scrollSpace.offsetHeight : 20000) - window.innerHeight);
    return cachedMaxScroll;
  }
  function getMaxScroll() {
    return cachedMaxScroll;
  }

  function resizeAll() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Match 1280x720 source cleanly (1.0x logical DPR capped at 1280px wide -> 3.2x lighter Desktop GPU WebGL shader, zero quality loss!)
    const canvasScale = vw <= 768 ? 1.0 : Math.min(1.0, 1280 / Math.max(1, vw));
    videoCanvas.width = Math.round(vw * canvasScale);
    videoCanvas.height = Math.round(vh * canvasScale);
    glitchCanvas.width = videoCanvas.width;
    glitchCanvas.height = videoCanvas.height;
    refreshMaxScroll();
    lastBlitImg = null;
    lastCanvasP = -1;
    if (fxCanvas) {
      const fxDpr = vw <= 768 ? 1.0 : Math.min(dpr, 1.25);
      fxCanvas.width = Math.round(vw * fxDpr);
      fxCanvas.height = Math.round(vh * fxDpr);
    }
    if (heroFxCanvas) { heroFxCanvas.width = 1; heroFxCanvas.height = 1; heroFxCanvas.style.display = 'none'; }
    if (horizonEngine) horizonEngine.resize();
    lastDrawnFrame = -1;
    lastRenderKey = '';
    quantumAnimItems.forEach(it => { it.measured = false; });
    drawFrameForProgress(smoothProgress, 1.0, performance.now() * 0.001);
    updateNavSlider();
    if (typeof renderRicoDial === 'function') renderRicoDial();
    if (typeof updateAsteroidCenteredCard === 'function') updateAsteroidCenteredCard();
  }
  window.addEventListener('resize', resizeAll);
  window.addEventListener('orientationchange', () => setTimeout(resizeAll, 120), { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => quantumAnimItems.forEach(it => { it.measured = false; })).catch(() => {});
  }

  // ========================================================================
  // 3. APPLE / LENIS-GRADE USER-OWNED DAMPED INERTIAL SCRUB ENGINE
  //    - 100% faithful to user scroll: glides silky-smooth & stops cleanly where you stop!
  //    - Zero unwanted auto-slow / auto-resume takeover (Cinema 60fps button handles hands-free playback)
  // ========================================================================

  // Unified Desktop Hardware-Video Bidirectional Wheel Scrub + True Mouse Acceleration & Dual-Gear Hyper-Warp (v111):
  // - Calm/normal scroll (1.2x..5.5x) -> Gear 1 hardware 720p 0-B-frame <video> (forward & reverse, 0% DXVA deadlock!)
  // - Furious wheel spin / aggressive flick (6.2x..38x!) -> RawAccel Power-Law Mouse Acceleration -> Gear 2 RAM Hyper-Warp!
  //   Pauses <video> cleanly so GPU decoder NEVER stalls, renders locked 60fps optical cross-dissolve, hands back smoothly on brake!
  // - Smart Play: forward scroll turbo-boosts active Play (even into Hyper-Warp!) without cancelling; reverse cancels Play & rewinds!
  // (Drum spins ONLY via Left-Mouse-Button drag/swipe or direct click — never hijacks page wheel scroll!)
  let desktopFwdBurst = 0;
  let desktopBurstPx = 0;           // 240ms leaky-bucket scroll energy (unifies stepped mice, free-spin & precision trackpads!)
  let desktopLastWheelDir = 0;
  let desktopWheelStreak = 0;

  function applyDesktopScrollImpulse(rawDelta, now, isKey = false) {
    const dir = Math.sign(rawDelta);
    if (!dir) return;
    const dtWheel = Math.max(8, now - lastWheelTs);
    lastWheelTs = now;
    markUserMotion();

    // True Mouse/Scroll Acceleration (Windows EPP / macOS IOHID / RawAccel Power-Law):
    // Leaky-bucket 240ms kinetic energy eliminates dt jitter & opens the throttle smoothly up to 38x when spinning furiously!
    if (dtWheel < 360 && dir === desktopLastWheelDir) {
      desktopWheelStreak = Math.min(26, desktopWheelStreak + 1);
      desktopBurstPx = Math.min(2600, desktopBurstPx * Math.exp(-dtWheel / 240) + Math.abs(rawDelta));
    } else {
      desktopWheelStreak = 0;
      desktopBurstPx = Math.abs(rawDelta);
    }
    desktopLastWheelDir = dir;

    const maxVel = getMaxScrollVel();
    // Smooth 100% pure-hardware-<video> mouse acceleration curve (1.2x..8.5x, ZERO WebP slideshow swaps!):
    // - Gentle 1 notch (b~100): ~1.7x controllable | Normal (b~280): ~3.4x | Furious spin (b>=650): smooth 8.5x hardware 60fps!
    let desiredSpeed;
    if (isKey) {
      desiredSpeed = Math.min(maxVel, (Math.abs(rawDelta) > 180 ? 5.8 : 2.8) * (1 + Math.min(0.8, desktopWheelStreak * 0.12)));
    } else if (desktopBurstPx <= 300) {
      desiredSpeed = 1.05 + (desktopBurstPx / 300) * 2.55;
    } else {
      const excess = (desktopBurstPx - 300) / 220;
      const sustainedBoost = 1.0 + Math.min(0.45, Math.max(0, desktopWheelStreak - 4) * 0.06);
      desiredSpeed = (3.6 + Math.pow(excess, 1.38) * 2.4) * sustainedBoost;
    }
    desiredSpeed = Math.max(1.20, Math.min(maxVel, desiredSpeed));
    const desiredSigned = dir * desiredSpeed;

    if (cinemaMode) {
      if (dir > 0) {
        // Scrolling FORWARD while Play is ON -> turbo-boost Play cleanly (all the way up to 38x Hyper-Warp!) without cancelling it!
        cinemaBoostRate = Math.min(maxVel, Math.max(1.6, cinemaBoostRate + (desiredSpeed - cinemaBoostRate) * 0.78));
        return;
      } else {
        // Scrolling BACKWARD while Play is ON -> user wants to rewind -> exit Play cleanly & engage reverse!
        setCinemaMode(false, false, true);
      }
    }

    if (mobScrubState === 'idle') {
      cinemaVirtualTime = pToVideoTime(smoothProgress);
    }

    // Instant direction flip without fighting momentum; snappy acceleration ramp!
    if (mobScrollVel !== 0 && Math.sign(desiredSigned) !== Math.sign(mobScrollVel)) {
      mobScrollVel = desiredSigned;
      desktopFwdBurst = 0;
      mobAutoplayArmed = false;
    } else {
      const blend = Math.abs(desiredSigned) > Math.abs(mobScrollVel) ? 0.80 : 0.45;
      mobScrollVel += (desiredSigned - mobScrollVel) * blend;
    }
    mobScrollVel = Math.max(-maxVel, Math.min(maxVel, mobScrollVel));

    const dur = getActiveCinemaDur();
    if (dir > 0 && cinemaVirtualTime < dur - 3.5) {
      desktopFwdBurst = (dtWheel < 360 ? desktopFwdBurst * Math.exp(-dtWheel / 380) : 0) + Math.abs(rawDelta);
      if (desktopFwdBurst >= 1050 || (desktopWheelStreak >= 4 && mobScrollVel >= 4.6)) {
        // Strong forward scroll -> arms seamless atomic Autoplay latch (glides smoothly into 1.0x Play!)
        mobAutoplayArmed = true;
      }
    } else if (dir < 0) {
      desktopFwdBurst = 0;
      mobAutoplayArmed = false;
    }

    const absV = Math.abs(mobScrollVel);
    if (mobScrollVel > 0.36 && cinemaVirtualTime < dur - 0.16) {
      if (absV >= getHyperEnterVel()) {
        enterHyperWarpMode('forward');
      } else if (!isHyperWarp) {
        activateMobVideoDir('forward');
      } else {
        mobScrubState = 'forward';
      }
    } else if (mobScrollVel < -0.36 && cinemaVirtualTime > 0.05) {
      if (absV >= getHyperEnterVel()) {
        enterHyperWarpMode('reverse');
      } else if (!isHyperWarp) {
        activateMobVideoDir('reverse');
      } else {
        mobScrubState = 'reverse';
      }
    }
  }

  window.addEventListener('wheel', (e) => {
    if (vw <= 768) return;

    // Inside 3D Planet Finale: scrolling UP smoothly glides back down through clouds to Sprout!
    if (horizonFinale.classList.contains('is-open')) {
      if (e.deltaY < -14) {
        e.preventDefault();
        if (cinemaMode) setCinemaMode(false);
        jumpToProgress(0.915, true);
      }
      return;
    }

    // Don't hijack wheel inside horizontal scrollable strips
    if (e.target.closest('.horizon-world-tabs')) return;

    e.preventDefault();
    const unitMul = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const rawDelta = Math.max(-640, Math.min(640, e.deltaY * unitMul));
    if (Math.abs(rawDelta) < 1) return;
    applyDesktopScrollImpulse(rawDelta, performance.now(), false);
  }, { passive: false });

  // Keyboard vertical scrub (same hardware <video> engine!) + Space Play/Pause Cinema 60fps support
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code === 'Space' && !horizonFinale.classList.contains('is-open')) {
      e.preventDefault();
      const nextState = !cinemaMode;
      setCinemaMode(nextState);
      flashCinemaCenter(nextState ? '▶' : '❚❚');
      return;
    }
    if (horizonFinale.classList.contains('is-open')) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      applyDesktopScrollImpulse(e.key === 'PageDown' ? 240 : 105, performance.now(), true);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      applyDesktopScrollImpulse(e.key === 'PageUp' ? -240 : -105, performance.now(), true);
    }
  });

  // Track exact user scrolling/motion timestamps so global translucent Start pill appears ONLY when standing still!
  let lastMotionTs = performance.now() - 600;
  let prevPillProgress = -1;
  const markUserMotion = () => {
    const t = performance.now();
    lastMotionTs = t;
    lastScrollActivityTs = t;
  };

  // Mobile Direct-Scroll Bidirectional Hardware-Video Engine (v105):
  // - Forward swipe -> hardware 720p 30fps 0-B-frame cinemaVideo (playbackRate 0.5x..8.0x)
  // - Reverse swipe -> hardware 720p 30fps 0-B-frame cinemaVideoRev (playbackRate 0.5x..8.0x, ZERO lag!)
  // - Direct responsive speed (sharp spike on hard scroll, crisp 0.25..0.50s braking on release, <80ms stop when holding finger still!)
  // - Seamless 110ms Living Idle Cinemagraph handoff (uploads exact paused <video> frame ONCE into WebGL -> Sun/Black Hole come alive!)
  let mobTouchMode = null;          // null | 'pending' | 'vertical' | 'ignored'
  let mobTouchStartX = 0;
  let mobTouchStartY = 0;
  let mobTouchLastY = 0;
  let mobTouchLastTs = 0;
  let mobTouchDragDist = 0;
  let mobFingerPxVel = 0;           // fast EMA thumb speed (px/s, + = forward / finger UP)
  let mobScrollVel = 0;             // signed video speed (sec/sec, + forward, - reverse)
  let mobScrubState = 'idle';       // 'idle' | 'forward' | 'reverse'
  let mobActiveVideoDir = null;     // null | 'forward' | 'reverse'
  let mobVideoHoldingFrame = false; // keeps crisp paused <video> visible during 110ms settle or in non-living gaps
  let mobVideoSynced = false;
  let mobLockPrevT = -1;
  let mobLastSeekTs = 0;
  let mobSeekIssuedTs = 0;
  let mobReseekAttempts = 0;
  let mobStallSec = 0;
  let mobLastVidT = -1;
  let mobAppliedRate = 1.0;
  let mobResumeGraceUntil = 0;
  let mobRevUnlocked = false;
  let mobIdleSinceTs = 0;
  let mobIdleHandoffDone = false;
  let mobSwipeStreak = 0;           // Consecutive same-direction swipe combo (Apple/RawAccel kinematic mouse acceleration!)
  let mobLastSwipeEndTs = 0;
  let mobLastSwipeDir = 0;
  let mobGesturePeakFwdPxVel = 0;   // Tracks strongest forward swipe velocity in current touch -> arms Autoplay!

  // Apple IOHID Sigmoid + RawAccel Power Hybrid Scroll Acceleration Curve (v111):
  // - Smooth, controllable 1.2x..8.5x inside Gear 1 hardware <video> on slow/medium swipes
  // - Breaks past 9x cleanly into Gear 2 RAM Hyper-Warp up to 30x on furious consecutive swipes!
  function pxVelToVideoRate(absPxPerSec, streakMult = 1.0) {
    if (absPxPerSec < 18) return 0;
    const u = absPxPerSec / 650;
    const base = 0.42 + absPxPerSec * 0.0059;
    const sig = 1 / (1 + Math.exp(-3.8 * (u - 0.88)));
    const sigBoost = sig * 3.45;
    const powerBoost = Math.pow(Math.max(0, u - 1.05), 1.62) * 4.4;
    const raw = (base + sigBoost + powerBoost) * streakMult;
    return Math.max(0.75, Math.min(getMaxScrollVel(), raw));
  }

  function enterHyperWarpMode(dir) {
    isHyperWarp = true;
    if (!cinemaMode && dir) mobScrubState = dir;
    mobActiveVideoDir = null;
    mobVideoSynced = false;
    mobVideoHoldingFrame = false;
    mobLockPrevT = -1;
    mobStallSec = 0;
    mobIdleVideoEl = null;
    mobIdleVideoKey = null;
    mobIdleHandoffDone = false;
    setLivingCanvasVisible(false);
    clearMobVideoBodyClasses();
    if (cinemaMode) {
      cinemaVideoSynced = false;
      cinemaLockPrevVidT = -1;
      document.body.classList.remove('is-cinema-ready');
    }
    if (cinemaVideo && !cinemaVideo.paused) {
      try { cinemaVideo.pause(); cinemaVideo.playbackRate = 1.0; } catch (_) {}
    }
    if (cinemaVideoRev && !cinemaVideoRev.paused) {
      try { cinemaVideoRev.pause(); cinemaVideoRev.playbackRate = 1.0; } catch (_) {}
    }
    mobAppliedRate = 1.0;
    cinemaAppliedRate = 1.0;
    lastRenderKey = '';
  }

  function getMobVideoForDir(dir) {
    return dir === 'reverse' ? cinemaVideoRev : cinemaVideo;
  }

  function clearMobVideoBodyClasses() {
    document.body.classList.remove(
      'is-video-scrub',
      'is-video-scrub-priming',
      'is-video-scrub-rev',
      'is-video-scrub-rev-priming'
    );
  }

  function exitMobVideoHold() {
    isHyperWarp = false;
    mobVideoHoldingFrame = false;
    mobVideoSynced = false;
    revBridgeActive = false;
    revBridgeDrewThisFrame = false;
    mobActiveVideoDir = null;
    mobLockPrevT = -1;
    mobStallSec = 0;
    mobLastVidT = -1;
    mobIdleVideoEl = null;
    mobIdleVideoKey = null;
    mobIdleHandoffDone = false;
    clearMobVideoBodyClasses();
    if (cinemaVideo && !cinemaMode) {
      try { cinemaVideo.pause(); } catch (_) {}
      try { cinemaVideo.playbackRate = 1.0; } catch (_) {}
    }
    if (cinemaVideoRev) {
      try { cinemaVideoRev.pause(); } catch (_) {}
      try { cinemaVideoRev.playbackRate = 1.0; } catch (_) {}
    }
    mobAppliedRate = 1.0;
  }

  function resetMobTouchScrub(p = smoothProgress) {
    isHyperWarp = false;
    mobScrubState = 'idle';
    mobTouchMode = null;
    mobFingerPxVel = 0;
    mobScrollVel = 0;
    mobSwipeStreak = 0;
    desktopBurstPx = 0;
    desktopWheelStreak = 0;
    mobAutoplayArmed = false;
    mobCinemaBoostTouch = false;
    mobGesturePeakFwdPxVel = 0;
    exitMobVideoHold();
    cinemaVirtualTime = pToVideoTime(p);
  }

  function activateMobVideoDir(dir) {
    if (cinemaMode) return;
    const now = performance.now();
    const vid = getMobVideoForDir(dir);
    const otherVid = getMobVideoForDir(dir === 'reverse' ? 'forward' : 'reverse');
    const isRev = dir === 'reverse';
    const switchingDir = mobActiveVideoDir !== dir;

    // CRITICAL FIX (v114): NEVER interrupt or re-seek an already-playing synced hardware <video> on consecutive wheel/touch ticks!
    if (!switchingDir && mobScrubState === dir && mobVideoSynced && vid && !vid.paused && !vid.seeking) {
      mobResumeGraceUntil = now + 260;
      return;
    }

    mobIdleVideoEl = null;
    mobIdleVideoKey = null;
    mobIdleHandoffDone = false;
    mobVideoHoldingFrame = false;
    setLivingCanvasVisible(false);

    if (switchingDir) {
      // Snapshot the currently visible video frame onto #videoCanvas BEFORE hiding it (ONLY if it matches current time!) so we NEVER flash a stale old static frame!
      if (otherVid && otherVid.readyState >= 2 && otherVid.videoWidth > 0 && !otherVid.seeking) {
        const otherVirtualT = isRev ? otherVid.currentTime : (getRevCinemaDur() - otherVid.currentTime);
        if (Math.abs(otherVirtualT - cinemaVirtualTime) < 2.5) {
          drawVideoElToCanvas(otherVid, smoothProgress);
        }
      }
      // Switching direction (or waking from living idle): cleanly pause opposite video & reset lock-in state
      if (otherVid && !otherVid.paused) {
        try { otherVid.pause(); otherVid.playbackRate = 1.0; } catch (_) {}
      }
      document.body.classList.remove(
        isRev ? 'is-video-scrub' : 'is-video-scrub-rev',
        isRev ? 'is-video-scrub-priming' : 'is-video-scrub-rev-priming'
      );
      mobActiveVideoDir = dir;
      mobVideoSynced = false;
      revBridgeActive = false;
      mobLockPrevT = -1;
      mobReseekAttempts = 0;
      mobStallSec = 0;
      mobLastVidT = -1;
      mobAppliedRate = 1.0;
    }

    mobScrubState = dir;
    if (!vid || !vid.src) return;

    document.body.classList.add(isRev ? 'is-video-scrub-rev-priming' : 'is-video-scrub-priming');
    vid.muted = true;
    vid.playsInline = true;
    mobResumeGraceUntil = now + 260;

    const dur = getActiveCinemaDur();
    const rDur = getRevCinemaDur();
    const targetVidT = isRev
      ? Math.max(0, Math.min(rDur - 0.14, rDur - cinemaVirtualTime))
      : Math.max(0, Math.min(dur - 0.14, cinemaVirtualTime));

    // Synchronously bless iOS Safari hardware VideoToolbox decoder inside touch gesture!
    if (vid.paused) {
      try {
        const pr = vid.play();
        if (pr && typeof pr.catch === 'function') pr.catch(() => {});
        if (isRev) mobRevUnlocked = true;
      } catch (_) {}
    }

    // Issue ONE clean lead-compensated initial seek ONLY when switching/starting direction (never spam re-seeks every wheel tick!)
    if (switchingDir && vid.readyState >= 1 && !vid.seeking) {
      const err = Math.abs(vid.currentTime - targetVidT);
      if (err > 0.35) {
        mobLastSeekTs = now;
        mobSeekIssuedTs = now;
        mobLockPrevT = -1;
        const maxT = (isRev ? rDur : dur) - 0.14;
        const lead = Math.min(1.2, 0.10 + Math.abs(mobScrollVel) * 0.11);
        try { vid.currentTime = Math.max(0, Math.min(maxT, targetVidT + lead)); } catch (_) {}
      }
    } else if (vid.readyState === 0) {
      try { vid.load(); } catch (_) {}
    }
  }

  function stopMobScrubClean(now) {
    isHyperWarp = false;
    desktopBurstPx = 0;
    desktopWheelStreak = 0;
    const prevDir = mobActiveVideoDir;
    const wasRevBridge = revBridgeActive;
    revBridgeActive = false;
    revBridgeDrewThisFrame = false;
    const vid = getMobVideoForDir(prevDir);
    if (vid) {
      try { vid.pause(); vid.playbackRate = 1.0; } catch (_) {}
    }
    mobAppliedRate = 1.0;
    mobScrollVel = 0;
    mobFingerPxVel = 0;
    mobAutoplayArmed = false;
    mobCinemaBoostTouch = false;
    mobScrubState = 'idle';
    mobIdleSinceTs = now;
    mobIdleHandoffDone = false;

    const dur = getActiveCinemaDur();
    smoothProgress = videoTimeToP(cinemaVirtualTime);
    targetProgress = smoothProgress;
    virtualScrollY = pToCinemaFrac(smoothProgress) * getMaxScroll();
    currentScrollY = virtualScrollY;
    setNativeScroll(virtualScrollY, 380);

    if (cinemaVirtualTime >= dur - 0.30 || smoothProgress >= 0.985) {
      exitMobVideoHold();
      jumpToProgress(1.0, true);
      return;
    }

    if (mobVideoSynced && prevDir) {
      // Hold crisp paused <video> frame for 110ms settle (rapid chain-swipes stay 100% on hardware <video>!),
      // then hand off exact paused frame ONCE to WebGL Living Shader so Sun/Black Hole come alive seamlessly!
      mobVideoHoldingFrame = true;
      document.body.classList.remove('is-video-scrub-priming', 'is-video-scrub-rev-priming');
      document.body.classList.add(prevDir === 'reverse' ? 'is-video-scrub-rev' : 'is-video-scrub');
      // Pre-seek ONLY the opposite hidden video so next swipe in EITHER direction starts in <30ms!
      scheduleHiddenVideoPreSeek(smoothProgress, prevDir);
    } else if (wasRevBridge && cinemaVideo && (cinemaVideo.readyState >= 2 || cinemaVideo.seeking) && isVideoTimeBuffered(cinemaVideo, cinemaVirtualTime)) {
      // Stopped mid-cold-reverse while cinemaVideoRev was still buffering -> keep exact buffered cinemaVideo frame crisp & hand off to Living Idle in 110ms!
      try {
        cinemaVideo.pause();
        cinemaVideo.playbackRate = 1.0;
        if (Math.abs(cinemaVideo.currentTime - cinemaVirtualTime) > 0.06) {
          cinemaVideo.currentTime = Math.max(0, Math.min(dur - 0.08, cinemaVirtualTime));
        }
      } catch (_) {}
      mobActiveVideoDir = 'forward';
      mobVideoHoldingFrame = true;
      document.body.classList.remove('is-video-scrub-priming', 'is-video-scrub-rev', 'is-video-scrub-rev-priming');
      document.body.classList.add('is-video-scrub');
      scheduleHiddenVideoPreSeek(smoothProgress, 'forward');
    } else {
      exitMobVideoHold();
      ensureFramesAroundP(smoothProgress);
      scheduleHiddenVideoPreSeek(smoothProgress, null);
    }
  }

  // Sync native scrollbar / external programmatic scroll cleanly (ignoring echoes during hardware-video scrub!)
  window.addEventListener('scroll', () => {
    if (cinemaMode || performance.now() < programmaticScrollUntil) return;
    if (mobTouchMode === 'vertical' || mobScrubState !== 'idle') return;
    markUserMotion();
    const nativeY = window.scrollY;
    if (Math.abs(nativeY - currentScrollY) > 22) {
      virtualScrollY = nativeY;
      currentScrollY = nativeY;
      targetProgress = cinemaFracToP(Math.max(0, Math.min(1, nativeY / getMaxScroll())));
      exitMobVideoHold();
      cinemaVirtualTime = pToVideoTime(targetProgress);
    }
  }, { passive: true });

  const MOB_WIDGET_LOCK_SEL = '#w06Drum, .rico-dial, .markup-slider-wrap, .tick-ruler, input, textarea, select, .mob-sheet-bar, .horizon-world-tabs, .mobile-case-tabs';
  const MOB_HORIZ_STRIP_SEL = '#sceneAbout .chroma-cards, #sceneCases .titanium-phones-stage';

  window.addEventListener('touchstart', (e) => {
    if (vw > 768 || !e.touches || e.touches.length !== 1 || horizonFinale.classList.contains('is-open')) {
      mobTouchMode = 'ignored';
      return;
    }
    const tgt = e.target;
    if (tgt && tgt.closest && tgt.closest(MOB_WIDGET_LOCK_SEL)) {
      mobTouchMode = 'ignored';
      return;
    }
    const touch = e.touches[0];
    mobTouchStartX = touch.clientX;
    mobTouchStartY = touch.clientY;
    mobTouchLastY = touch.clientY;
    mobTouchLastTs = performance.now();
    mobFingerPxVel = 0;
    mobTouchDragDist = 0;
    mobGesturePeakFwdPxVel = 0;
    mobCinemaBoostTouch = false;
    mobTouchMode = 'pending';
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (vw > 768 || !e.touches || e.touches.length !== 1 || horizonFinale.classList.contains('is-open') || mobTouchMode === 'ignored' || !mobTouchMode) {
      return;
    }
    const touch = e.touches[0];
    const now = performance.now();
    const totalDx = touch.clientX - mobTouchStartX;
    const totalDy = touch.clientY - mobTouchStartY;
    mobTouchDragDist = Math.max(mobTouchDragDist, Math.hypot(totalDx, totalDy));

    if (mobTouchMode === 'pending') {
      if (mobTouchDragDist < 6) return;
      const inHoriz = e.target && e.target.closest && e.target.closest(MOB_HORIZ_STRIP_SEL);
      if (inHoriz && Math.abs(totalDx) >= Math.abs(totalDy) * 0.88) {
        mobTouchMode = 'ignored';
        return;
      }
      if (Math.abs(totalDx) > Math.abs(totalDy) * 1.35) {
        mobTouchMode = 'ignored';
        return;
      }
      mobTouchMode = 'vertical';
      const initDir = totalDy < 0 ? 1 : -1;
      if ((now - mobLastSwipeEndTs) < 560 && initDir === mobLastSwipeDir) {
        mobSwipeStreak = Math.min(8, mobSwipeStreak + 1);
      } else {
        mobSwipeStreak = 0;
      }
      if (!cinemaMode && mobScrubState === 'idle') {
        cinemaVirtualTime = pToVideoTime(smoothProgress);
      }
    }

    if (mobTouchMode === 'vertical') {
      if (e.cancelable) e.preventDefault();
      markUserMotion();
      const dy = touch.clientY - mobTouchLastY;
      const dtMs = Math.max(8, now - mobTouchLastTs);
      mobTouchLastY = touch.clientY;
      mobTouchLastTs = now;

      // Positive scrollDeltaPx = finger sliding UP on screen = scrolling FORWARD down the cosmic route!
      const scrollDeltaPx = -dy;
      if (Math.abs(scrollDeltaPx) < 0.4) return;

      const instPxVel = Math.max(-3200, Math.min(3200, (scrollDeltaPx / dtMs) * 1000));
      // Instant direction flip without fighting previous momentum; responsive fast EMA!
      if (mobFingerPxVel !== 0 && Math.sign(instPxVel) !== Math.sign(mobFingerPxVel)) {
        mobFingerPxVel = instPxVel;
        mobSwipeStreak = 0;
        mobAutoplayArmed = false;
        mobGesturePeakFwdPxVel = 0;
      } else {
        mobFingerPxVel = mobFingerPxVel * 0.28 + instPxVel * 0.72;
      }

      const streakMult = 1.0 + Math.min(1.45, mobSwipeStreak * 0.18);
      const desiredSpeed = pxVelToVideoRate(Math.abs(mobFingerPxVel), streakMult);
      const desiredSigned = Math.sign(mobFingerPxVel) * desiredSpeed;

      // SMART PLAY INTENT DETECTION:
      // - If Play (cinemaMode) is ON and user scrolls FORWARD -> KEEP Play running & turbo-boost playbackRate (even into Hyper-Warp!)
      // - If Play is ON and user scrolls BACKWARD -> user wants to rewind -> stop Play cleanly & engage reverse scrub!
      if (cinemaMode) {
        if (mobFingerPxVel > 0) {
          mobCinemaBoostTouch = true;
          const targetBoost = Math.max(1.25, desiredSpeed);
          cinemaBoostRate += (targetBoost - cinemaBoostRate) * 0.78;
          return;
        } else if (mobFingerPxVel < -28) {
          mobCinemaBoostTouch = false;
          setCinemaMode(false, false, true);
        } else {
          return;
        }
      }

      if (mobFingerPxVel > 0) {
        mobGesturePeakFwdPxVel = Math.max(mobGesturePeakFwdPxVel, Math.abs(mobFingerPxVel));
      } else {
        mobGesturePeakFwdPxVel = 0;
        mobAutoplayArmed = false;
      }

      // Snappy direct scroll coupling: reacts in 1-2 frames!
      if (mobScrollVel !== 0 && Math.sign(desiredSigned) !== Math.sign(mobScrollVel)) {
        mobScrollVel = desiredSigned;
      } else {
        mobScrollVel += (desiredSigned - mobScrollVel) * 0.78;
      }

      const dur = getActiveCinemaDur();
      const absV = Math.abs(mobScrollVel);
      if (mobScrollVel > 0.36 && cinemaVirtualTime < dur - 0.16) {
        if (absV >= getHyperEnterVel()) {
          enterHyperWarpMode('forward');
        } else if (!isHyperWarp) {
          activateMobVideoDir('forward');
        } else {
          mobScrubState = 'forward';
        }
      } else if (mobScrollVel < -0.36 && cinemaVirtualTime > 0.05) {
        if (absV >= getHyperEnterVel()) {
          enterHyperWarpMode('reverse');
        } else if (!isHyperWarp) {
          activateMobVideoDir('reverse');
        } else {
          mobScrubState = 'reverse';
        }
      }
    }
  }, { passive: false });

  const finishMobTouch = (e) => {
    if (vw > 768) return;
    const now = performance.now();

    // Unlock reverse hardware <video> once on iOS Safari inside guaranteed touchend UserGestureToken!
    if (!mobRevUnlocked && cinemaVideoRev && cinemaVideoRev.src && mobScrubState !== 'reverse') {
      mobRevUnlocked = true;
      try {
        const pr = cinemaVideoRev.play();
        if (pr && typeof pr.then === 'function') {
          pr.then(() => {
            if (mobScrubState !== 'reverse') {
              try { cinemaVideoRev.pause(); } catch (_) {}
              const rDur = getRevCinemaDur();
              const targetRev = Math.max(0, Math.min(rDur - 0.14, rDur - cinemaVirtualTime));
              try { cinemaVideoRev.currentTime = targetRev; } catch (_) {}
            }
          }).catch(() => { mobRevUnlocked = false; });
        }
      } catch (_) { mobRevUnlocked = false; }
    }

    if (cinemaMode) {
      // Released after forward boost inside active Play -> keep Play running, cinemaBoostRate glides back to 1.0x!
      if (mobTouchMode === 'vertical' && mobCinemaBoostTouch) {
        mobLastSwipeEndTs = now;
        mobLastSwipeDir = 1;
      }
      mobCinemaBoostTouch = false;
      mobTouchMode = null;
      return;
    }

    if (mobTouchMode === 'pending' && mobTouchDragDist < 6 && mobScrubState !== 'idle') {
      // Stationary tap on background while braking -> instant stop right where you tapped (cancels any armed Autoplay)!
      const tgt = e && e.target;
      if (!(tgt && tgt.closest && tgt.closest('button, a'))) {
        mobAutoplayArmed = false;
        stopMobScrubClean(now);
      }
    } else if (mobTouchMode === 'vertical') {
      const idleBeforeLiftMs = now - mobTouchLastTs;
      const liftDir = Math.sign(mobScrollVel || mobFingerPxVel);
      if (liftDir !== 0) {
        mobLastSwipeEndTs = now;
        mobLastSwipeDir = liftDir;
      }
      if (idleBeforeLiftMs > 78 || Math.abs(mobScrollVel) <= 0.42) {
        // Finger stopped before lifting -> ZERO extra roll, stop dead right here!
        mobAutoplayArmed = false;
        stopMobScrubClean(now);
      } else {
        // Clamp flick release velocity cleanly (up to full 30x Hyper-Warp on furious swipes!)
        const maxMobVel = getMaxScrollVel();
        mobScrollVel = Math.max(-maxMobVel, Math.min(maxMobVel, mobScrollVel));
        const dur = getActiveCinemaDur();
        // STRONG FORWARD SCROLL -> AUTOPLAY LATCH:
        // Aggressive hard forward flick OR rapid repeated forward flicks smoothly decelerate into 1.0x Cinema Autoplay!
        if (
          mobScrollVel > 0 &&
          cinemaVirtualTime < dur - 3.5 &&
          (mobGesturePeakFwdPxVel >= 1350 || mobScrollVel >= 7.6 || (mobSwipeStreak >= 2 && mobScrollVel >= 5.2))
        ) {
          mobAutoplayArmed = true;
        } else {
          mobAutoplayArmed = false;
        }
        const absV = Math.abs(mobScrollVel);
        if (mobScrollVel > 0.36 && cinemaVirtualTime < dur - 0.16) {
          if (absV >= getHyperEnterVel()) {
            enterHyperWarpMode('forward');
          } else if (!isHyperWarp) {
            activateMobVideoDir('forward');
          } else {
            mobScrubState = 'forward';
          }
        } else if (mobScrollVel < -0.36 && cinemaVirtualTime > 0.05) {
          if (absV >= getHyperEnterVel()) {
            enterHyperWarpMode('reverse');
          } else if (!isHyperWarp) {
            activateMobVideoDir('reverse');
          } else {
            mobScrubState = 'reverse';
          }
        } else {
          stopMobScrubClean(now);
        }
      }
    }
    mobCinemaBoostTouch = false;
    mobTouchMode = null;
  };
  window.addEventListener('touchend', finishMobTouch, { passive: true });
  window.addEventListener('touchcancel', finishMobTouch, { passive: true });

  window.addEventListener('pointermove', (e) => {
    mouseNormX = (e.clientX / Math.max(1, vw) - 0.5) * 2;
    mouseNormY = (e.clientY / Math.max(1, vh) - 0.5) * 2;
  }, { passive: true });

  if (heroLivingWord) {
    heroLivingWord.addEventListener('pointerenter', () => { heroWordHovered = true; });
    heroLivingWord.addEventListener('pointerleave', () => { heroWordHovered = false; });
    heroLivingWord.addEventListener('click', () => { heroWordHovered = !heroWordHovered; });
  }

  // ========================================================================
  // 4. INITIALIZE 1:1 LIVING FX + CUSTOM SPACE-PROBE CURSOR (living-fx.js)
  // ========================================================================
  const livingFX = initLivingFX({
    fxCanvas,
    heroFxCanvas,
    heroLivingWord,
    getState: () => ({
      smoothProgress,
      isHorizonOpen: horizonFinale.classList.contains('is-open'),
      theme: document.body.dataset.theme || 'moss',
      heroHoverLevel
    })
  });

  // ========================================================================
  // 5. NATIVE 24FPS CINEMA MODE + SOUND
  // ========================================================================
  const autopilotBtn = document.getElementById('autopilotBtn');
  const soundToggle = document.getElementById('soundToggle');
  let soundManualOverride = false;

  function setSound(on, silentBoot = false) {
    soundOn = spaceSound.setEnabled(on, smoothProgress, horizonFinale.classList.contains('is-open'), silentBoot);
    if (soundToggle) {
      soundToggle.classList.toggle('is-on', soundOn);
      soundToggle.title = soundOn ? 'Выключить саунд-дизайн космоса' : 'Включить саунд-дизайн космоса';
    }
    if (cinemaVideo) cinemaVideo.muted = true;
  }
  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      soundManualOverride = true;
      setSound(!soundOn, false);
    });
  }

  // Auto-enable 3D sound smoothly on ANY first user interaction (click/tap/key/scroll) unless user muted manually!
  // Keeps 0B lazy audio before first gesture & retries if browser ignored a non-activating wheel event.
  const onFirstUserSoundGesture = (e) => {
    if (soundManualOverride) {
      detachAutoSoundListeners();
      return;
    }
    if (e && e.target && e.target.closest && e.target.closest('#soundToggle')) return;
    setSound(true, true);
    if (soundOn && spaceSound.isContextRunning()) {
      detachAutoSoundListeners();
    }
  };
  function detachAutoSoundListeners() {
    window.removeEventListener('pointerdown', onFirstUserSoundGesture, true);
    window.removeEventListener('touchstart', onFirstUserSoundGesture, true);
    window.removeEventListener('keydown', onFirstUserSoundGesture, true);
  }
  window.addEventListener('pointerdown', onFirstUserSoundGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', onFirstUserSoundGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onFirstUserSoundGesture, { capture: true, passive: true });

  let cinemaSyncToken = 0;
  let cinemaPreSeekTimer = null;

  // Silently pre-seek hidden paused <video> stream(s) to current chapter while user rests on any scene
  // so swiping forward/backward OR clicking "Кино 60fps" locks on in <30ms!
  function scheduleHiddenVideoPreSeek(p, skipDir = null) {
    if (cinemaMode) return;
    clearTimeout(cinemaPreSeekTimer);
    cinemaPreSeekTimer = setTimeout(() => {
      if (cinemaMode || mobScrubState !== 'idle') return;
      const targetT = Math.max(0, Math.min(getActiveCinemaDur() - 0.14, pToVideoTime(p)));
      if (skipDir !== 'forward' && cinemaVideo && cinemaVideo.readyState >= 1 && !cinemaVideo.seeking && cinemaVideo.paused) {
        if (Math.abs(cinemaVideo.currentTime - targetT) > 0.25) {
          try { cinemaVideo.currentTime = targetT; } catch (_) {}
        }
      }
      if (skipDir !== 'reverse' && cinemaVideoRev && cinemaVideoRev.readyState >= 1 && !cinemaVideoRev.seeking && cinemaVideoRev.paused) {
        const rDur = getRevCinemaDur();
        const targetRevT = Math.max(0, Math.min(rDur - 0.14, rDur - targetT));
        if (Math.abs(cinemaVideoRev.currentTime - targetRevT) > 0.25) {
          try { cinemaVideoRev.currentTime = targetRevT; } catch (_) {}
        }
      }
    }, 90);
  }

  // Zero-blink atomic handoff: transfers an ALREADY-PLAYING synced mobile forward <video> directly into 1.0x Cinema Autoplay!
  function enterCinemaSeamlessFromMobForward() {
    if (cinemaMode || !cinemaVideo) return;
    if (!mobVideoSynced || mobActiveVideoDir !== 'forward' || cinemaVideo.paused) {
      setCinemaMode(true);
      flashCinemaCenter('▶');
      return;
    }
    cinemaMode = true;
    cinemaSyncToken++;
    clearTimeout(cinemaPreSeekTimer);
    cinemaBoostRate = Math.max(1.0, Math.min(2.2, mobScrollVel));
    cinemaAppliedRate = cinemaBoostRate;
    try { cinemaVideo.playbackRate = cinemaAppliedRate; } catch (_) {}

    cinemaVideoSynced = true;
    cinemaVirtualTime = cinemaVideo.currentTime;
    cinemaLastVidTime = cinemaVirtualTime;
    cinemaStallSec = 0;
    cinemaLockPrevVidT = -1;
    cinemaReseekAttempts = 0;

    isHyperWarp = false;
    mobScrubState = 'idle';
    mobScrollVel = 0;
    mobFingerPxVel = 0;
    mobAutoplayArmed = false;
    mobCinemaBoostTouch = false;
    mobVideoHoldingFrame = false;
    mobVideoSynced = false;
    mobActiveVideoDir = null;
    mobIdleVideoEl = null;
    mobIdleVideoKey = null;
    mobIdleHandoffDone = false;

    // Atomic class swap in same tick -> 0ms flicker, 0 re-seek, 0 dropped frames!
    document.body.classList.add('is-cinema', 'is-cinema-ready');
    clearMobVideoBodyClasses();
    if (cinemaVideoRev) {
      try { cinemaVideoRev.pause(); cinemaVideoRev.playbackRate = 1.0; } catch (_) {}
    }
    if (typeof renderRicoDial === 'function') renderRicoDial();
    if (autopilotBtn) {
      autopilotBtn.classList.add('is-on');
      const ic = autopilotBtn.querySelector('.play-icon');
      if (ic) ic.textContent = '❚❚';
      const lbl = autopilotBtn.querySelector('.autopilot-label');
      if (lbl) lbl.textContent = 'Пауза 60fps';
    }
    if (floatingStartPill) floatingStartPill.classList.remove('is-visible');
    flashCinemaCenter('▶');
  }

  function setCinemaMode(on, forFinale = false, handoffToReverse = false) {
    const next = Boolean(on);
    cinemaMode = next;
    cinemaSyncToken++;
    const myToken = cinemaSyncToken;
    clearTimeout(cinemaPreSeekTimer);
    cinemaLastVidTime = -1;
    cinemaStallSec = 0;
    cinemaLockPrevVidT = -1;
    cinemaReseekAttempts = 0;
    cinemaLastReseekTs = 0;
    cinemaLastPlayNudgeTs = 0;
    cinemaBoostRate = 1.0;
    cinemaAppliedRate = 1.0;
    isHyperWarp = false;
    mobAutoplayArmed = false;
    mobCinemaBoostTouch = false;
    document.body.classList.toggle('is-cinema', cinemaMode);
    if (typeof renderRicoDial === 'function') renderRicoDial();
    if (autopilotBtn) {
      autopilotBtn.classList.toggle('is-on', cinemaMode);
      const ic = autopilotBtn.querySelector('.play-icon');
      if (ic) ic.textContent = cinemaMode ? '❚❚' : '▶';
      const lbl = autopilotBtn.querySelector('.autopilot-label');
      if (lbl) lbl.textContent = cinemaMode ? 'Пауза 60fps' : 'Кино 60fps';
    }
    if (cinemaMode) {
      // Clear any mobile bidirectional touch-scrub hold cleanly before taking full 1.0x Cinema ownership
      mobScrubState = 'idle';
      mobTouchMode = null;
      mobScrollVel = 0;
      mobFingerPxVel = 0;
      mobVideoHoldingFrame = false;
      mobVideoSynced = false;
      mobActiveVideoDir = null;
      mobIdleVideoEl = null;
      mobIdleVideoKey = null;
      mobIdleHandoffDone = false;
      clearMobVideoBodyClasses();
      if (cinemaVideoRev) {
        try { cinemaVideoRev.pause(); cinemaVideoRev.playbackRate = 1.0; } catch (_) {}
      }
      // ALWAYS start with videoCanvas visibly driving the exact current frame until <video> proves lock-in!
      cinemaVideoSynced = false;
      document.body.classList.remove('is-cinema-ready');

      if (smoothProgress > 0.96) {
        smoothProgress = 0; targetProgress = 0; virtualScrollY = 0; currentScrollY = 0; setNativeScroll(0, 320);
      }
      const startP = smoothProgress;
      cinemaVirtualTime = Math.max(0, Math.min(getActiveCinemaDur() - 0.15, pToVideoTime(startP)));
      ensureFramesAroundP(startP);

      // Attach preloaded 100%-in-RAM Blob URL ONLY on desktop when already finished in RAM
      if (cinemaBlobUrl && !cinemaBlobAttached && (cinemaVideo.readyState < 3 || startP > 0.05)) {
        cinemaBlobAttached = true;
        cinemaVideo.src = cinemaBlobUrl;
        cinemaVideo.load();
        if (window.__cinemaPerf) window.__cinemaPerf.blobAttached = true;
      }

      cinemaVideo.playbackRate = 1.0;
      cinemaVideo.muted = true;
      cinemaVideo.playsInline = true;

      // CRITICAL FOR iOS SAFARI: call .play() SYNCHRONOUSLY inside user gesture so Safari blesses <video>!
      try {
        const pPlay = cinemaVideo.play();
        if (pPlay && typeof pPlay.catch === 'function') {
          pPlay.catch(() => {});
        }
      } catch (_) {}

      const issueExactSeek = () => {
        if (!cinemaMode || myToken !== cinemaSyncToken) return;
        const dur = getActiveCinemaDur();
        const curT = cinemaVirtualTime;
        const alreadyClose = Math.abs(cinemaVideo.currentTime - curT) <= 0.35;
        // Lead slightly (+0.28s) when cold-seeking over network so Range RTT lands dead-on cinemaVirtualTime!
        const targetT = Math.max(0, Math.min(dur - 0.15, alreadyClose ? curT : curT + 0.28));
        cinemaLastReseekTs = performance.now();
        cinemaSeekIssuedTs = cinemaLastReseekTs;
        if (!alreadyClose) {
          try { cinemaVideo.currentTime = targetT; } catch (_) {}
        }
        if (cinemaVideo.paused) {
          try { cinemaVideo.play().catch(() => {}); } catch (_) {}
        }
      };

      if (cinemaVideo.readyState >= 1) {
        issueExactSeek();
      } else {
        cinemaVideo.addEventListener('loadedmetadata', issueExactSeek, { once: true });
        try { cinemaVideo.load(); } catch (_) {}
      }
    } else {
      if (!forFinale && cinemaVideo && cinemaVideo.readyState >= 2 && !cinemaVideo.seeking && Math.abs(cinemaVideo.currentTime - cinemaVirtualTime) < 2.5) {
        drawVideoElToCanvas(cinemaVideo, videoTimeToP(cinemaVirtualTime));
      }
      cinemaVideoSynced = false;
      document.body.classList.remove('is-cinema-ready');
      try { cinemaVideo.pause(); cinemaVideo.playbackRate = 1.0; } catch (_) {}
      cinemaVideo.style.transform = 'translate3d(0, 0, 0) scale(1)';
      bhCanvasOverlayOnCinema = false;
      cinemaPendingSeek = -1;
      videoCanvas.classList.remove('is-glitching');
      if (!forFinale) {
        // ALWAYS anchor pause position to authoritative cinemaVirtualTime (NEVER a stale/zero video.currentTime!)
        const p = videoTimeToP(cinemaVirtualTime);
        targetProgress = p; smoothProgress = p;
        virtualScrollY = pToCinemaFrac(p) * getMaxScroll(); currentScrollY = virtualScrollY;
        if (!handoffToReverse) {
          setNativeScroll(virtualScrollY, 320);
          ensureFramesAroundP(p);
          scheduleHiddenVideoPreSeek(p);
        }
      }
      attachCinemaBlobIfIdle();
      resumeWebpPreloader();
    }
  }
  const floatingStartPill = document.getElementById('floatingStartPill');
  const cinemaCenterFlash = document.getElementById('cinemaCenterFlash');
  const ccfGlyph = document.getElementById('ccfGlyph');
  let centerFlashTimer = null;

  function flashCinemaCenter(glyph) {
    if (!cinemaCenterFlash) return;
    if (ccfGlyph) ccfGlyph.textContent = glyph;
    cinemaCenterFlash.classList.remove('is-flashing');
    void cinemaCenterFlash.offsetWidth;
    cinemaCenterFlash.classList.add('is-flashing');
    clearTimeout(centerFlashTimer);
    centerFlashTimer = setTimeout(() => cinemaCenterFlash.classList.remove('is-flashing'), 580);
  }

  if (autopilotBtn) autopilotBtn.addEventListener('click', () => {
    const next = !cinemaMode;
    setCinemaMode(next);
    flashCinemaCenter(next ? '▶' : '❚❚');
    spaceSound.playClick(next ? 1.04 : 0.94);
  });
  if (floatingStartPill) floatingStartPill.addEventListener('click', () => {
    if (!soundManualOverride && !soundOn) setSound(true, true);
    setCinemaMode(true);
    floatingStartPill.classList.remove('is-visible');
    flashCinemaCenter('▶');
    spaceSound.playClick(1.06);
  });

  // Mobile Chapter 04 Sun: Segmented switcher & swipe between the 2 live 3D iPhone showcases
  const mobileCaseTabs = Array.from(document.querySelectorAll('#mobileCaseTabs .mcase-tab'));
  const mobileCaseCards = Array.from(document.querySelectorAll('#sceneCases [data-case-card]'));
  let mobileCaseIdx = 0;
  function setMobileCase(idx) {
    mobileCaseIdx = ((idx % 2) + 2) % 2;
    mobileCaseTabs.forEach((b, i) => {
      const act = i === mobileCaseIdx;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-selected', String(act));
    });
    mobileCaseCards.forEach((c, i) => {
      c.classList.toggle('is-mobile-active', i === mobileCaseIdx);
    });
  }
  mobileCaseTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.caseIdx || '0', 10);
      if (idx !== mobileCaseIdx) {
        setMobileCase(idx);
        spaceSound.playClick(idx === 0 ? 0.96 : 1.06);
      }
    });
  });
  const mcasePrev = document.getElementById('mcasePrev');
  const mcaseNext = document.getElementById('mcaseNext');
  if (mcasePrev) mcasePrev.addEventListener('click', () => { setMobileCase(mobileCaseIdx - 1); spaceSound.playClick(0.95); });
  if (mcaseNext) mcaseNext.addEventListener('click', () => { setMobileCase(mobileCaseIdx + 1); spaceSound.playClick(1.06); });

  // Mobile Chapter 02 Asteroid: highlight the card CURRENTLY CENTERED on screen (NEVER stuck on previously tapped card!)
  const asteroidCardsStrip = document.querySelector('#sceneAbout .chroma-cards');
  const asteroidMobCards = asteroidCardsStrip ? Array.from(asteroidCardsStrip.querySelectorAll('.chroma-tile')) : [];
  const asteroidMobDots = Array.from(document.querySelectorAll('#asteroidMobDots span'));
  let asteroidScrollRaf = 0;

  function updateAsteroidCenteredCard() {
    if (!asteroidCardsStrip || !asteroidMobCards.length) return;
    if (vw > 768) {
      asteroidMobCards.forEach((c) => c.classList.remove('is-mob-centered'));
      return;
    }
    const stripCenter = asteroidCardsStrip.scrollLeft + asteroidCardsStrip.clientWidth * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < asteroidMobCards.length; i++) {
      const card = asteroidMobCards[i];
      const cardCenter = card.offsetLeft + card.offsetWidth * 0.5;
      const dist = Math.abs(cardCenter - stripCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    for (let i = 0; i < asteroidMobCards.length; i++) {
      const isCentered = i === bestIdx;
      asteroidMobCards[i].classList.toggle('is-mob-centered', isCentered);
      asteroidMobCards[i].classList.remove('is-hovered');
    }
    asteroidCardsStrip.classList.remove('has-hover');
    asteroidMobDots.forEach((d, i) => d.classList.toggle('is-active', i === bestIdx));
  }

  if (asteroidCardsStrip && asteroidMobCards.length) {
    asteroidCardsStrip.addEventListener('scroll', () => {
      if (asteroidScrollRaf) return;
      asteroidScrollRaf = requestAnimationFrame(() => {
        asteroidScrollRaf = 0;
        updateAsteroidCenteredCard();
      });
    }, { passive: true });
    updateAsteroidCenteredCard();
  }

  // Mobile Chapter 05 Gargantua: Expandable Apple Bottom Sheet (Peek -> Full Calculator with Tick-Ruler, Sparkline & Calendar)
  const monolithSheetToggle = document.getElementById('monolithSheetToggle');
  const monolithCardEl = document.getElementById('marginColumn');
  const monolithSheetLbl = monolithSheetToggle ? monolithSheetToggle.querySelector('[data-sheet-lbl]') : null;
  let monolithSheetExpanded = false;
  function setMonolithSheetExpanded(exp, playSfx = true) {
    monolithSheetExpanded = Boolean(exp);
    document.body.classList.toggle('is-sheet-open', monolithSheetExpanded);
    if (monolithCardEl) monolithCardEl.classList.toggle('is-sheet-expanded', monolithSheetExpanded);
    if (monolithSheetToggle) monolithSheetToggle.setAttribute('aria-expanded', String(monolithSheetExpanded));
    if (monolithSheetLbl) monolithSheetLbl.textContent = monolithSheetExpanded ? 'Свернуть ⌄' : 'Калькулятор ⌃';
    if (playSfx) spaceSound.playSwitch(monolithSheetExpanded);
  }
  if (monolithSheetToggle) {
    monolithSheetToggle.addEventListener('click', () => setMonolithSheetExpanded(!monolithSheetExpanded, true));
    let shTouchY = 0;
    monolithSheetToggle.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) shTouchY = e.touches[0].clientY;
    }, { passive: true });
    monolithSheetToggle.addEventListener('touchend', (e) => {
      if (e.changedTouches.length !== 1) return;
      const dy = e.changedTouches[0].clientY - shTouchY;
      if (dy < -24 && !monolithSheetExpanded) setMonolithSheetExpanded(true, true);
      else if (dy > 24 && monolithSheetExpanded) setMonolithSheetExpanded(false, true);
    }, { passive: true });
  }
  const sunPhonesStage = document.querySelector('#sceneCases .titanium-phones-stage');
  if (sunPhonesStage) {
    let scTouchX = 0, scTouchY = 0;
    sunPhonesStage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) { scTouchX = e.touches[0].clientX; scTouchY = e.touches[0].clientY; }
    }, { passive: true });
    sunPhonesStage.addEventListener('touchend', (e) => {
      if (vw > 768 || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - scTouchX;
      const dy = e.changedTouches[0].clientY - scTouchY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        setMobileCase(mobileCaseIdx + (dx < 0 ? 1 : -1));
        spaceSound.playClick(dx < 0 ? 1.06 : 0.96);
      }
    }, { passive: true });
  }
  cinemaVideo.addEventListener('ended', () => {
    if (cinemaMode && cinemaVirtualTime >= getActiveCinemaDur() - 4.0) {
      setCinemaMode(false, true);
      jumpToProgress(1.0, true);
    }
  });

  // ========================================================================
  // 5B. APPLE PRODUCT-PAGE MASKED FOCAL-BLUR TYPOGRAPHY + HERO SQUEEZE PHRASE
  // ========================================================================
  function initAppleRevealTypography() {
    function splitWordsToAppleMasks(rootEl, state) {
      const nodes = Array.from(rootEl.childNodes);
      for (const node of nodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent;
          if (!text || !text.trim()) continue;
          const frag = document.createDocumentFragment();
          const tokens = text.split(/(\s+)/);
          for (const tok of tokens) {
            if (!tok) continue;
            if (/^\s+$/.test(tok)) {
              frag.appendChild(document.createTextNode(tok));
            } else {
              const wi = state.idx++;
              const maskEl = document.createElement('span');
              maskEl.className = 'ar-mask';
              const wordEl = document.createElement('span');
              wordEl.className = 'ar-word';
              wordEl.style.setProperty('--wi', String(Math.min(wi, 12)));
              wordEl.textContent = tok;
              maskEl.appendChild(wordEl);
              frag.appendChild(maskEl);
            }
          }
          node.parentNode.replaceChild(frag, node);
        } else if (node.nodeType === Node.ELEMENT_NODE && !node.classList.contains('ar-mask') && !node.getAttribute('aria-hidden')) {
          splitWordsToAppleMasks(node, state);
        }
      }
    }

    document.querySelectorAll('[data-beam-reveal]').forEach((el) => {
      if (el.dataset.appleBuilt) return;
      el.dataset.appleBuilt = '1';
      splitWordsToAppleMasks(el, { idx: 0 });
    });

    // Split Hero "дожимают трафик" into per-letter hydraulic squeeze spans (clean italic serif, zero decorative stars!)
    if (heroLivingWord && !heroLivingWord.dataset.squeezeBuilt) {
      heroLivingWord.dataset.squeezeBuilt = '1';
      const raw = (heroLivingWord.textContent || '').trim();
      const words = raw.split(/\s+/).filter(Boolean);
      const frag = document.createDocumentFragment();

      let gIdx = 0;
      words.forEach((word) => {
        const wSpan = document.createElement('span');
        wSpan.className = 'sq-word';
        const chars = Array.from(word);
        const mid = (chars.length - 1) * 0.5;
        chars.forEach((ch, ci) => {
          const cSpan = document.createElement('span');
          cSpan.className = 'sq-ch';
          cSpan.style.setProperty('--fc', (ci - mid).toFixed(2));
          cSpan.style.setProperty('--ci', String(gIdx++));
          cSpan.textContent = ch;
          wSpan.appendChild(cSpan);
        });
        frag.appendChild(wSpan);
      });

      heroLivingWord.textContent = '';
      heroLivingWord.appendChild(frag);
    }

    // Build 1:1 RESTORE / QUANTUM 3D overlapping sculpted-shadow letters for Chapter 05 Black Hole title
    document.querySelectorAll('[data-quantum-title]').forEach(buildQuantumLetters);

    // Clickable Telegram service cards respect White-Label NDA stealth mode
    document.querySelectorAll('.tg-card-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (isWhiteLabel) e.preventDefault();
      });
    });
  }
  initAppleRevealTypography();

  // ========================================================================
  // 6. FLUID SLIDING NAV PILL + TELEPORT JUMP
  // ========================================================================
  const sceneLayers = Array.from(document.querySelectorAll('.scene-layer')).map(el => ({
    el, start: parseFloat(el.dataset.start), end: parseFloat(el.dataset.end)
  }));
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const navSliderPill = document.getElementById('navSliderPill');
  const railDots = Array.from(document.querySelectorAll('.rail-dot'));

  function updateNavSlider() {
    const active = navLinks.find(b => b.classList.contains('is-active'));
    if (!active || !navSliderPill) return;
    navSliderPill.style.width = `${active.offsetWidth}px`;
    navSliderPill.style.transform = `translateX(${active.offsetLeft - 4}px)`;
  }

  let suppressWarpCardSfxUntil = 0;

  function jumpToProgress(p, instant = false) {
    const clamped = Math.max(0, Math.min(1, p));
    if (cinemaMode) setCinemaMode(false, clamped >= 0.985);
    resetMobTouchScrub(clamped);
    suppressWarpCardSfxUntil = performance.now() + 900;

    // Immediately close 3D Horizon synchronously BEFORE native scroll so iOS Safari NEVER bounces back to 100%!
    const wasHorizonOpen = horizonFinale.classList.contains('is-open');
    if (clamped < 0.98 && wasHorizonOpen) {
      horizonFinale.classList.remove('is-open');
      document.body.classList.remove('w11-open');
      horizonFinale.setAttribute('aria-hidden', 'true');
      finaleEnterAnim = 0;
      if (hzHoverCue) hzHoverCue.classList.remove('is-visible');
      horizonFinale.classList.remove('is-hovering-center');
    }

    const scrollFrac = clamped <= 0.001 ? 0 : clamped >= 0.999 ? 1 : pToCinemaFrac(clamped);
    const dest = scrollFrac * getMaxScroll();
    const useInstant = instant || vw <= 768 || wasHorizonOpen || clamped === 0 || clamped >= 0.99;
    virtualScrollY = dest;
    if (useInstant) {
      currentScrollY = dest;
      targetProgress = clamped;
      smoothProgress = clamped;
      cinemaVirtualTime = pToVideoTime(clamped);
      const lockMs = (wasHorizonOpen || vw <= 768) ? 520 : 260;
      setNativeScroll(dest, lockMs);
      // Double-confirm scroll position on next frame in case iOS Safari momentum swallowed the first scrollTo!
      if (wasHorizonOpen || vw <= 768) {
        requestAnimationFrame(() => {
          if (!cinemaMode && Math.abs(window.scrollY - dest) > 12 && Math.abs(targetProgress - clamped) < 0.01) {
            setNativeScroll(dest, 320);
          }
        });
      }
    }
    ensureFramesAroundP(clamped);
    // Pre-seek hidden paused <video> right after jumping to any chapter so hitting "Кино 60fps" starts in 0ms!
    if (clamped < 0.98) scheduleHiddenVideoPreSeek(clamped);
  }

  document.querySelectorAll('[data-jump]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      spaceSound.playClick(1.0);
      spaceSound.playTeleport();
      jumpToProgress(parseFloat(btn.dataset.jump));
    });
  });

  document.querySelectorAll('.world-pin').forEach(pin => {
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !pin.classList.contains('is-open');
      document.querySelectorAll('.world-pin.is-open').forEach(o => o.classList.remove('is-open'));
      pin.classList.toggle('is-open', willOpen);
      pin.setAttribute('aria-expanded', String(willOpen));
      spaceSound.playClick(willOpen ? 1.08 : 0.92);
    });
  });
  document.addEventListener('click', () => document.querySelectorAll('.world-pin.is-open').forEach(p => p.classList.remove('is-open')));

  const railDotJumps = railDots.map(d => parseFloat(d.dataset.jump) || 0);
  let lastNavKey = '';
  let lastAltText = '';
  let lastTimeText = '';
  let lastRailDotIdx = -1;
  let lastRailScale = -1;
  function updateThemeAndHud(p) {
    let theme = 'moss', navKey = 'island', alt = `${(0.8 + p * 40).toFixed(1)} KM`;
    if (p < 0.16) { theme = 'moss'; navKey = 'island'; }
    else if (p < 0.31) { theme = 'orbit'; navKey = 'asteroid'; alt = `${Math.round(400 + (p - 0.16) * 28000)} KM`; }
    else if (p < 0.395) { theme = 'mars'; navKey = 'mars'; alt = 'MARS'; }
    else if (p < 0.462) { theme = 'gold'; navKey = 'sun'; alt = '5778 K'; }
    else if (p < 0.520) { theme = 'orbit'; navKey = 'sun'; alt = 'LIGHTSPEED'; }
    else if (p < 0.84) { theme = 'gold'; navKey = 'blackhole'; alt = p < 0.62 ? 'HORIZON' : p < 0.688 ? 'PLUNGE' : 'WARP 9C'; }
    else if (p < 0.945) { theme = 'sprout'; navKey = 'navigator'; alt = 'GROWTH'; }
    else { theme = 'gold'; navKey = 'navigator'; alt = '3D ORBIT'; }

    if (document.body.dataset.theme !== theme) document.body.dataset.theme = theme;
    if (railAlt && alt !== lastAltText) { lastAltText = alt; railAlt.textContent = alt; }
    const sec = pToVideoTime(p);
    const timeStr = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    if (railTime && timeStr !== lastTimeText) { lastTimeText = timeStr; railTime.textContent = timeStr; }
    const scaleQ = Math.round(p * 1000) / 1000;
    if (railFill && scaleQ !== lastRailScale) {
      lastRailScale = scaleQ;
      railFill.style.transform = `scaleY(${scaleQ})`;
    }

    if (navKey !== lastNavKey) {
      lastNavKey = navKey;
      navLinks.forEach(b => b.classList.toggle('is-active', b.dataset.nav === navKey));
      updateNavSlider();
    }

    let closestIdx = 0, minD = 99;
    for (let i = 0; i < railDotJumps.length; i++) {
      const diff = Math.abs(railDotJumps[i] - p);
      if (diff < minD) { minD = diff; closestIdx = i; }
    }
    if (closestIdx !== lastRailDotIdx) {
      if (lastRailDotIdx >= 0 && railDots[lastRailDotIdx]) railDots[lastRailDotIdx].classList.remove('is-active');
      if (railDots[closestIdx]) railDots[closestIdx].classList.add('is-active');
      lastRailDotIdx = closestIdx;
    }
  }

  const cloudMatchVeil = document.getElementById('cloudMatchVeil');
  const horizonUiEl = horizonFinale ? horizonFinale.querySelector('.horizon-ui') : null;
  let finaleEnterAnim = 1.0;
  let lastCanvasTransform = '';
  let lastVeilOpacityStr = '';
  let lastHorizonUiStr = '';
  let lastHorizonVisMode = '';

  function updateScenes(p, nowSec, dt = 0.016) {
    if (!cinemaMode || bhCanvasOverlayOnCinema) {
      const nextT = (vw > 768 && p < 0.988)
        ? `translate3d(${(-smoothMX * 7.0).toFixed(1)}px, ${(-smoothMY * 4.5).toFixed(1)}px, 0) scale(1.024)`
        : 'none';
      if (nextT !== lastCanvasTransform) {
        lastCanvasTransform = nextT;
        videoCanvas.style.transform = nextT;
      }
    }

    // Global translucent #floatingStartPill visibility is driven cleanly in tick() across all stages!

    // Smooth Awwwards Cloud-Ascent -> Curved Blue Earth Horizon -> Live 3D Earth Match-Cut!
    // Video clouds finish parting onto Earth's real bottom-26% curved horizon at p = 0.984..0.998
    const matchStart = 0.981;
    const matchEnd = 0.999;
    const rawMatchT = smoothstep(matchStart, matchEnd, p);
    const finaleOpen = p >= 0.985;

    // Silky Azure-White Atmospheric Starlight Veil peaking right across the video -> WebGL handoff (0.979..0.994)
    if (cloudMatchVeil) {
      const veilU = Math.max(0, Math.min(1, (p - 0.979) / 0.015));
      const veilAlpha = (p > 0.979 && p < 0.994) ? Math.sin(veilU * Math.PI) * 0.72 : 0;
      const veilStr = veilAlpha.toFixed(3);
      if (veilStr !== lastVeilOpacityStr) {
        lastVeilOpacityStr = veilStr;
        cloudMatchVeil.style.opacity = veilStr;
      }
    }

    if (finaleOpen !== horizonFinale.classList.contains('is-open')) {
      horizonFinale.classList.toggle('is-open', finaleOpen);
      document.body.classList.toggle('w11-open', finaleOpen);
      horizonFinale.setAttribute('aria-hidden', String(!finaleOpen));
      if (finaleOpen) {
        if (!horizonEngine) initHorizon3D();
        if (horizonEngine && horizonEngine.resize) horizonEngine.resize();
        if (horizonEngine && horizonEngine.resetDive) horizonEngine.resetDive();
        // When jumping straight to 1.0 (e.g. Cinema end or nav button), gracefully glide Earth up from horizon!
        finaleEnterAnim = p >= 0.998 ? 0.14 : rawMatchT;
        if (p >= 0.982 && p < 0.998 && hzIndex !== 0) {
          selectHorizonWorld(0);
        } else {
          updateHorizonCopy(hzIndex, true);
        }
      } else {
        finaleEnterAnim = 0;
        if (hzHoverCue) hzHoverCue.classList.remove('is-visible');
        horizonFinale.classList.remove('is-hovering-center');
      }
    }

    // Pre-initialize lightweight 3D Earth ONLY while calm/idle near Sprout (p >= 0.88) or actually entering Finale (p >= 0.965)
    if (!horizonEngine && ((p >= 0.88 && !isUserScrolling && mobScrubState === 'idle') || p >= 0.965)) {
      initHorizon3D();
    }

    // Advance smooth dolly-rise ALWAYS whenever Finale opens (NEVER gets stuck on bare Earth when scrolling past p=0.985!)
    if (finaleOpen) {
      finaleEnterAnim = Math.min(1.0, finaleEnterAnim + dt * 1.18);
      if (!cinemaMode && p < 0.999) {
        const maxS = getMaxScroll();
        virtualScrollY = maxS;
        currentScrollY += (maxS - currentScrollY) * Math.min(1, dt * 6.0);
        targetProgress = 1.0;
        smoothProgress += (1.0 - smoothProgress) * Math.min(1, dt * 6.0);
      }
    }
    const effectiveEnterT = finaleOpen ? Math.max(rawMatchT, finaleEnterAnim) : rawMatchT;

    if (horizonEngine && horizonEngine.setEnterProgress && (p >= 0.975 || finaleOpen)) {
      horizonEngine.setEnterProgress(effectiveEnterT);
    }

    const canvasFade = smoothstep(0.980, 0.991, p);
    const visMode = (canvasFade > 0.005 && !finaleOpen) ? `fade_${canvasFade.toFixed(3)}` : (finaleOpen ? 'open' : 'idle');
    if (visMode !== lastHorizonVisMode) {
      lastHorizonVisMode = visMode;
      if (canvasFade > 0.005 && !finaleOpen) {
        horizonFinale.style.visibility = 'visible';
        horizonFinale.style.opacity = canvasFade.toFixed(3);
        horizonFinale.style.transform = 'none';
      } else {
        horizonFinale.style.visibility = '';
        horizonFinale.style.opacity = '';
        horizonFinale.style.transform = '';
      }
    }

    // Reveal 3D Finale UI copy & tabs gracefully AFTER 3D Earth completes its match-cut glide
    if (horizonUiEl) {
      const uiFade = finaleOpen ? smoothstep(0.38, 0.94, effectiveEnterT) : 0;
      const uiKey = uiFade.toFixed(3);
      if (uiKey !== lastHorizonUiStr) {
        lastHorizonUiStr = uiKey;
        horizonUiEl.style.opacity = uiKey;
        horizonUiEl.style.transform = `translateY(${((1 - uiFade) * 14).toFixed(1)}px)`;
      }
    }

    // High-speed flyby gate: while zipping fast past chapters (>4.8x), never wake skipped DOM/CSS chapters
    // (normal 1x..4.8x scrolling wakes every chapter right on cue; fast 5x..8.5x zip stays locked 60fps!)
    const isFastFlyby = !cinemaMode && Math.abs(mobScrollVel) > 4.8;
    for (let i = 0; i < sceneLayers.length; i++) {
      const l = sceneLayers[i];
      let nextState = finaleOpen ? 'past' : (p < l.start ? 'before' : p > l.end ? 'past' : 'active');
      if (isFastFlyby && nextState === 'active' && l.state !== 'active') {
        nextState = 'before';
      }
      if (l.state !== nextState) {
        l.state = nextState;
        l.el.classList.toggle('is-active', nextState === 'active');
        l.el.classList.toggle('is-past', nextState === 'past');
        l.el.classList.toggle('is-before', nextState === 'before');
      }
    }

    // Drive Progressive Non-Clickable Hyperspace Process Map in Sync with Flight Progress!
    updateWarpProcessMap(p);
  }

  // ========================================================================
  // 7. CHAPTER 05: 5-ACT RADIAL DRUM CHOREOGRAPHY
  //    Act 0 (Лендинг): Gargantua + Planet (Calm / Glitch Reset from Act 4->0)
  //    Act 1 (Многостраничник): GLITCH -> Switches directly onto Astronaut
  //    Act 2 (3D / Кино-сайт): IMPACT ZOOM -> Heavy bass-drop slam closer onto Astronaut (no glitch!)
  //    Act 3 (Telegram-бот): IMPACT THUMP -> No plunge, universe starts steadily TREMBLING
  //    Act 4 (Редизайн сайта): CRITICAL IMPACT -> Stronger VIOLENT TREMOR + SCREEN EDGES BREAKING APART
  // ========================================================================
  const DRUM_ITEMS = [
    { short: 'Лендинг · Директ', title: 'Лендинг под Яндекс Директ', tag: '1-2 ДНЯ · ОПТ ПАРТНЁРА', wlTag: '1-2 ДНЯ · ПОД ТРАФИК', priceLabel: '8 000 ₽', cost: 8000, defaultSell: 28000, days: 2, shotStart: 0.524, shotEnd: 0.556, zoom: 1.00, tremor: 0, edgeBreak: 0, fx: 'glitch' },
    { short: 'Многостраничник', title: 'Многостраничный сайт + виджеты', tag: '3-5 ДНЕЙ · ОПТ ПАРТНЁРА', wlTag: '3-5 ДНЕЙ · МНОГОСТРАНИЧНИК', priceLabel: '16 000 ₽', cost: 16000, defaultSell: 48000, days: 4, shotStart: 0.566, shotEnd: 0.586, zoom: 1.00, tremor: 0, edgeBreak: 0, fx: 'glitch' },
    { short: '3D / Кино-сайт', title: 'Премиум 3D · Motion · Кино-сайт', tag: '5-7 ДНЕЙ · КАСТОМ', wlTag: '5-7 ДНЕЙ · ПРЕМИУМ 3D', priceLabel: 'от 20 000 ₽', cost: 20000, defaultSell: 68000, days: 6, shotStart: 0.580, shotEnd: 0.598, zoom: 1.16, tremor: 0, edgeBreak: 0, fx: 'impact_zoom' },
    { short: 'Telegram-бот', title: 'Telegram-бот · Mini App', tag: '1-3 ДНЯ · ЗАЯВКИ И MINI APP', wlTag: '1-3 ДНЯ · TELEGRAM-БОТ', priceLabel: 'от 10 000 ₽', cost: 10000, defaultSell: 40000, days: 2, shotStart: 0.592, shotEnd: 0.604, zoom: 1.16, tremor: 1.0, edgeBreak: 0, fx: 'impact_tremor' },
    { short: 'Редизайн сайта', title: 'Редизайн готового сайта', tag: '2-3 ДНЯ · ОБНОВЛЕНИЕ ПОД КЛЮЧ', wlTag: '2-3 ДНЯ · РЕДИЗАЙН', priceLabel: 'от 10 000 ₽', cost: 10000, defaultSell: 35000, days: 3, shotStart: 0.602, shotEnd: 0.610, zoom: 1.19, tremor: 2.0, edgeBreak: 1.0, fx: 'impact_overload' }
  ];

  const ricoTicksSvg = document.getElementById('ricoTicksSvg');
  if (ricoTicksSvg) {
    let svgMarkup = '';
    const cx = 210, cy = 140, rOut = 186;
    for (let a = -44; a <= 44; a += 4) {
      const rad = ((180 + a) * Math.PI) / 180;
      const major = a % 16 === 0;
      const rIn = major ? rOut - 18 : rOut - 9;
      const x1 = cx + Math.cos(rad) * rOut, y1 = cy + Math.sin(rad) * rOut;
      const x2 = cx + Math.cos(rad) * rIn, y2 = cy + Math.sin(rad) * rIn;
      svgMarkup += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${major ? 'rgba(255,216,132,0.88)' : 'rgba(255,216,132,0.34)'}" stroke-width="${major ? 1.8 : 1}"/>`;
    }
    ricoTicksSvg.innerHTML = svgMarkup;
  }

  let w06Idx = 0;
  let w06Auto = true;
  let currentSellPrice = 28000;
  let displayProfit = 20000;
  let targetProfit = 20000;

  // iPhone-Timer Swipe Wheel Underdamped Elastic Spring + Juicy Pop-Zoom State
  let dialPos = 0;
  let dialVel = 0;
  let dialTargetPos = 0;
  let dialDragging = false;
  let dialHasTarget = false;
  let dialLastY = 0;
  let dialLastT = 0;
  let dialDragDist = 0;
  let dialPop = 0;
  let dialPopVel = 0;
  let reticleFireTimer = 0;
  let monolithSwapTimer = 0;

  const w06Drum = document.getElementById('w06Drum');
  const w06Track = document.getElementById('w06Track');
  const ricoLaserLock = w06Drum ? w06Drum.querySelector('.rico-laser-lock') : null;
  const ricoReticleDot = w06Drum ? w06Drum.querySelector('.rico-reticle-dot') : null;
  const marginColumn = document.getElementById('marginColumn');
  const sellVal = document.getElementById('sellVal');
  const profitVal = document.getElementById('profitVal');
  const costVal = document.getElementById('costVal');
  const monthVal = document.getElementById('monthVal');
  const roiBadge = document.getElementById('roiBadge');
  const markupPctBadge = document.getElementById('markupPctBadge');
  const markupSlider = document.getElementById('markupSlider');
  const markupFill = document.getElementById('markupFill');
  const markupKnob = document.getElementById('markupKnob');
  const calcTgLink = document.getElementById('calcTgLink');
  const sparkLine = document.getElementById('sparkLine');
  const sparkArea = document.getElementById('sparkArea');
  const sparkDot = document.getElementById('sparkDot');
  const miniCal = document.getElementById('miniCal');
  const calDaysLbl = document.getElementById('calDaysLbl');

  const calDots = [];
  if (miniCal) {
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('span');
      d.className = 'cal-dot';
      miniCal.appendChild(d);
      calDots.push(d);
    }
  }

  function updateMiniCalendar(days) {
    if (calDaysLbl) calDaysLbl.textContent = days === 1 ? '1 день' : days <= 4 ? `${days} дня` : `${days} дней`;
    calDots.forEach((dot, i) => {
      dot.classList.toggle('is-work', i >= 1 && i < 1 + days);
      dot.classList.toggle('is-launch', i === 1 + days);
    });
  }

  // Magnifying Tick-Ruler Scrubber (msedge_wvLKhUc5eD) + Synchronized Explicit Markup Slider!
  const priceRuler = document.getElementById('priceRuler');
  const PRICE_MIN = 14000, PRICE_MAX = 90000, RULER_TICKS = 33;
  const priceTicks = [];
  if (priceRuler) {
    for (let i = 0; i < RULER_TICKS; i++) {
      const t = document.createElement('span');
      t.className = 'ruler-tick' + (i % 4 === 0 ? ' is-major' : '');
      priceRuler.appendChild(t);
      priceTicks.push(t);
    }
  }

  function highlightRuler(ticks, ratio) {
    const idx = Math.round(ratio * (ticks.length - 1));
    ticks.forEach((t, i) => {
      const d = Math.abs(i - idx);
      t.classList.toggle('is-hot', d === 0);
      t.classList.toggle('is-near', d === 1 || d === 2);
    });
  }

  function syncSliderVisuals(ratio) {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    if (markupFill) markupFill.style.width = `${pct.toFixed(2)}%`;
    if (markupKnob) markupKnob.style.left = `${pct.toFixed(2)}%`;
    highlightRuler(priceTicks, ratio);
  }

  function setSellPriceFromRatio(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const cur = DRUM_ITEMS[w06Idx];
    const minP = Math.max(PRICE_MIN, cur.cost + 4000);
    const raw = minP + clamped * (PRICE_MAX - minP);
    const nextPrice = Math.round(raw / 1000) * 1000;
    const changed = nextPrice !== currentSellPrice;
    currentSellPrice = nextPrice;
    if (markupSlider) {
      markupSlider.min = String(minP);
      markupSlider.max = String(PRICE_MAX);
      markupSlider.value = String(currentSellPrice);
    }
    syncSliderVisuals(clamped);
    updateMarginTelemetry();
    if (changed) spaceSound.playSliderTick(clamped);
  }

  if (markupSlider) {
    markupSlider.addEventListener('input', () => {
      w06Auto = false;
      const cur = DRUM_ITEMS[w06Idx];
      const minP = Math.max(PRICE_MIN, cur.cost + 4000);
      const nextPrice = Math.max(minP, Math.min(PRICE_MAX, parseInt(markupSlider.value, 10) || cur.defaultSell));
      const changed = nextPrice !== currentSellPrice;
      currentSellPrice = nextPrice;
      const ratio = (currentSellPrice - minP) / Math.max(1, PRICE_MAX - minP);
      syncSliderVisuals(ratio);
      updateMarginTelemetry();
      if (changed) spaceSound.playSliderTick(ratio);
    });
  }

  if (priceRuler) {
    let dragging = false;
    const handlePointer = (e) => {
      const r = priceRuler.getBoundingClientRect();
      setSellPriceFromRatio((e.clientX - r.left) / r.width);
    };
    priceRuler.addEventListener('pointerdown', (e) => {
      w06Auto = false; dragging = true; priceRuler.setPointerCapture(e.pointerId); handlePointer(e);
    });
    priceRuler.addEventListener('pointermove', (e) => { if (dragging) handlePointer(e); });
    priceRuler.addEventListener('pointerup', () => { dragging = false; });
  }

  function wrapDialIdx(pos) {
    const n = DRUM_ITEMS.length;
    return ((Math.round(pos) % n) + n) % n;
  }

  function triggerBlackHoleStage(newIdx, isTimelineCue = false) {
    const inBhScene =
      smoothProgress >= 0.515 &&
      smoothProgress <= 0.630 &&
      !horizonFinale.classList.contains('is-open');
    if (!inBhScene) return;

    const item = DRUM_ITEMS[newIdx];
    if (!item) return;

    const prevStage = bhStage;
    bhStage = newIdx;
    bhGlitchFromP = bhShotActive ? bhShotP : smoothProgress;
    bhGlitchSeed = (bhGlitchSeed + 1) % 997;
    lastRenderKey = '';

    // Determine exact transition effect per act:
    // - Act 0: ONLY glitch-reset when returning from Astronaut acts (1..4 -> 0); calm on initial arrival!
    // - Act 1: THE ONE EPIC UNIVERSE GLITCH onto the Astronaut!
    // - Act 2: Heavy Impact Zoom punch (ZERO glitch!)
    // - Act 3: Heavy Gravity Thump -> steady Tremor (ZERO glitch, no plunge!)
    // - Act 4: Critical Impact -> Violent Tremor + Breaking Perimeter Screen Edges!
    let fx = item.fx || 'none';
    if (newIdx === 0) {
      const returningFromAstronaut = prevStage > 0 || (bhShotActive && bhGlitchFromP >= 0.560) || (!isTimelineCue && smoothProgress >= 0.560);
      fx = returningFromAstronaut ? 'glitch' : 'none';
    }

    bhFxType = fx;
    if (fx === 'glitch') { bhFxDur = 0.50; bhFxElapsed = 0; }
    else if (fx === 'impact_zoom') { bhFxDur = 0.46; bhFxElapsed = 0; }
    else if (fx === 'impact_tremor') { bhFxDur = 0.36; bhFxElapsed = 0; }
    else if (fx === 'impact_overload') { bhFxDur = 0.40; bhFxElapsed = 0; }
    else { bhFxDur = 0.01; bhFxElapsed = 1.0; }
    if (fx !== 'none') spaceSound.playBlackHoleFx(fx);

    bhTargetZoom = item.zoom || 1.0;
    bhTremorTarget = item.tremor || 0;
    bhEdgeBreakTarget = item.edgeBreak || 0;

    if (cinemaMode) {
      bhShotActive = false;
      // On manual click/swipe in Cinema 60fps, immediately warp BOTH virtual clock & <video> cleanly (zero desync!)
      if (!isTimelineCue) {
        const dur = getActiveCinemaDur();
        const targetT = Math.max(0, Math.min(dur - 0.25, pToVideoTime(item.shotStart)));
        cinemaPendingSeek = -1;
        cinemaVirtualTime = targetT;
        cinemaVideoSynced = false;
        cinemaLockPrevVidT = -1;
        cinemaReseekAttempts = 0;
        cinemaLastReseekTs = performance.now();
        cinemaSeekIssuedTs = cinemaLastReseekTs;
        document.body.classList.remove('is-cinema-ready');
        ensureFramesAroundP(item.shotStart);
        try { cinemaVideo.currentTime = targetT; } catch (_) {}
        if (cinemaVideo.paused) {
          cinemaVideo.play().catch(() => { cinemaVideo.muted = true; cinemaVideo.play().catch(() => {}); });
        }
      } else {
        cinemaPendingSeek = -1;
      }
    } else {
      // Manual drum control: release any paused <video> frame hold so videoCanvas renders the exact Astronaut/Glitch/Impact shot!
      exitMobVideoHold();
      bhShotActive = true;
      bhShotP = item.shotStart;
      bhShotEnd = item.shotEnd;
    }

    // Subtle visual shimmer on right Titanium Monolith for Glitch & Impact beats
    if (marginColumn && fx !== 'none') {
      marginColumn.classList.remove('is-glitch-swap');
      void marginColumn.offsetWidth;
      marginColumn.classList.add('is-glitch-swap');
      clearTimeout(monolithSwapTimer);
      monolithSwapTimer = setTimeout(() => marginColumn.classList.remove('is-glitch-swap'), 380);
    }
  }

  // Choreographed 4-Beat Timeline during Кино 60fps & Автополёт:
  // 0 (0.520): Calm Planet+Gargantua -> 1 (0.5585): GLITCH onto Astronaut -> 2 (0.582): IMPACT ZOOM -> 3 (0.602): IMPACT + TREMOR -> Plunge into Black Hole!
  let cueTriggerFlag = false;
  function updateBhTimelineCues(p) {
    if (p < 0.505 || p > 0.642) {
      bhCueStage = -1;
      return;
    }
    if (!cinemaMode) return;
    if (dialDragging) return;

    if (p >= 0.520 && p < 0.560 && bhCueStage < 0) {
      bhCueStage = 0;
      bhStage = 0;
      bhTargetZoom = 1.0;
      bhTremorTarget = 0;
      bhEdgeBreakTarget = 0;
      if (w06Idx !== 0) {
        cueTriggerFlag = true;
        spinDialToIndex(0, true);
      }
    } else if (p >= 0.5624 && bhCueStage < 1) {
      // Timed 0.18s before exact Planet->Astronaut cut (p = 0.56342) so glitch peaks RIGHT ON THE CUT!
      bhCueStage = 1;
      cueTriggerFlag = true;
      spinDialToIndex(1, true);
      if (w06Idx === 1) { fireDialLockJuice(); triggerBlackHoleStage(1, true); }
    } else if (p >= 0.584 && bhCueStage < 2) {
      bhCueStage = 2;
      cueTriggerFlag = true;
      spinDialToIndex(2, true);
      if (w06Idx === 2) { fireDialLockJuice(); triggerBlackHoleStage(2, true); }
    } else if (p >= 0.602 && bhCueStage < 3) {
      bhCueStage = 3;
      cueTriggerFlag = true;
      spinDialToIndex(3, true);
      if (w06Idx === 3) { fireDialLockJuice(); triggerBlackHoleStage(3, true); }
    }
  }

  function fireDialLockJuice() {
    // Elastic Pop-Zoom punch right at the moment the service locks into the golden laser reticle!
    dialPop = 1.0;
    dialPopVel = 4.6;

    if (ricoLaserLock) {
      ricoLaserLock.classList.add('is-firing');
      clearTimeout(reticleFireTimer);
      reticleFireTimer = setTimeout(() => ricoLaserLock.classList.remove('is-firing'), 380);
    }
    if (ricoReticleDot && livingFX && livingFX.emitBurst && smoothProgress >= 0.51 && smoothProgress <= 0.63) {
      const r = ricoReticleDot.getBoundingClientRect();
      if (r.width > 0 && r.top > 0 && r.top < vh) {
        livingFX.emitBurst(r.left + r.width * 0.5, r.top + r.height * 0.5, '255,214,122', 18);
      }
    }
  }

  function spinDialToIndex(targetIdx, withKick = true) {
    const n = DRUM_ITEMS.length;
    const curWrapped = ((dialPos % n) + n) % n;
    let delta = targetIdx - curWrapped;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    dialTargetPos = dialPos + delta;
    dialHasTarget = true;
    // Juicy physical wheel inertia kick (~11% elastic overshoot, never overshooting into wrong neighbor!)
    dialVel = withKick && Math.abs(delta) > 0.05 ? Math.sign(delta) * Math.min(5.2, 2.9 + Math.abs(delta) * 1.1) : 0;
  }

  const w06Nodes = DRUM_ITEMS.map((item, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'w06-item';
    el.dataset.dialIdx = String(i);
    el.innerHTML = `<span class="w06-item-name">${item.short}</span><span class="w06-item-price" data-w06-p>${item.priceLabel}</span>`;
    el.addEventListener('click', (e) => {
      // Keyboard activation (Enter/Space); pointer clicks are handled deterministically on pointerup!
      if (e.detail !== 0) return;
      w06Auto = false;
      spinDialToIndex(i, true);
    });
    if (w06Track) w06Track.appendChild(el);
    return el;
  });

  function fmtRub(n) { return Math.round(n).toLocaleString('ru-RU').replace(/ /g, '\u00A0') + '\u00A0₽'; }

  function syncRulerToDrum() {
    const cur = DRUM_ITEMS[w06Idx];
    currentSellPrice = cur.defaultSell;
    const minP = Math.max(PRICE_MIN, cur.cost + 4000);
    const ratio = (currentSellPrice - minP) / Math.max(1, PRICE_MAX - minP);
    if (markupSlider) {
      markupSlider.min = String(minP);
      markupSlider.max = String(PRICE_MAX);
      markupSlider.value = String(currentSellPrice);
    }
    syncSliderVisuals(Math.max(0, Math.min(1, ratio)));
    updateMiniCalendar(cur.days);
    updateMarginTelemetry();
  }

  function updateMarginTelemetry() {
    const cur = DRUM_ITEMS[w06Idx];
    const profit = Math.max(0, currentSellPrice - cur.cost);
    targetProfit = profit;
    const roi = (currentSellPrice / cur.cost).toFixed(1);
    const markupPct = Math.round((profit / cur.cost) * 100);
    if (sellVal) sellVal.textContent = fmtRub(currentSellPrice);
    if (costVal) costVal.textContent = fmtRub(cur.cost);
    if (monthVal) monthVal.textContent = '+' + fmtRub(profit * 4);
    if (roiBadge) roiBadge.textContent = `×${roi} ROI`;
    if (markupPctBadge) markupPctBadge.textContent = `+${markupPct}% наценка`;

    const norm = Math.min(1, profit / 65000);
    const yEnd = Math.round(24 - norm * 19);
    const yMid = Math.round(33 - norm * 14);
    const dLine = `M 0 38 Q 42 35, 70 ${yMid} T 140 ${yEnd}`;
    if (sparkLine) sparkLine.setAttribute('d', dLine);
    if (sparkArea) sparkArea.setAttribute('d', `${dLine} L 140 42 L 0 42 Z`);
    if (sparkDot) sparkDot.setAttribute('cy', String(yEnd));

    if (calcTgLink) {
      const msg = `Привет! Интересует формат «${cur.title}» (${cur.priceLabel}). Хочу обсудить проект.`;
      calcTgLink.href = `https://t.me/${TG_HANDLE}?text=${encodeURIComponent(msg)}`;
    }
  }

  let dialSwipeZoom = 0;            // 0..1 smooth iPhone-loupe zoom while dragging/swiping the radial drum!
  let dialZoomHoldUntil = 0;        // Holds magnified loupe open cleanly for 240ms after finger lift while detent snaps!
  let dialPendingSceneCommit = false; // Defers Black Hole background switch until user RELEASES & wheel snaps!
  let dialCommittedStageIdx = 0;

  function renderRicoDial() {
    const n = DRUM_ITEMS.length;
    const activeIdx = wrapDialIdx(dialPos);

    if (activeIdx !== w06Idx) {
      w06Idx = activeIdx;
      syncRulerToDrum();
      fireDialLockJuice();
      spaceSound.playDialTick(dialVel);
      if (cueTriggerFlag) {
        // Automated Cinema 60fps timeline cue: trigger immediately!
        cueTriggerFlag = false;
        dialPendingSceneCommit = false;
        dialCommittedStageIdx = activeIdx;
        triggerBlackHoleStage(activeIdx, true);
      } else if (dialDragging || dialPendingSceneCommit) {
        // User is actively swiping/coasting the drum -> keep background ROCK-STEADY until release & snap!
        dialPendingSceneCommit = true;
      } else {
        dialCommittedStageIdx = activeIdx;
        triggerBlackHoleStage(activeIdx, false);
      }
    }

    const velTilt = Math.max(-6.5, Math.min(6.5, dialVel * 0.58));
    const popVal = Math.max(0, dialPop);
    const zoomVal = Math.max(0, Math.min(1, dialSwipeZoom));
    const isMobDial = vw <= 768;

    if (w06Drum) {
      w06Drum.style.setProperty('--dial-zoom', zoomVal.toFixed(3));
    }

    w06Nodes.forEach((node, i) => {
      let d = ((i - dialPos) % n + n) % n;
      if (d > n / 2) d -= n;
      const abs = Math.abs(d);
      const focus = Math.max(0, 1 - abs * 2.0); // 1.0 dead-center, 0.0 at >= 0.5 away

      // Bold iPhone-Picker Loupe Magnifier (v106): active pill zooms prominently (~1.54x) with generous neighbor separation!
      const scale = isMobDial
        ? (0.76 + zoomVal * 0.10 + focus * (0.24 + zoomVal * 0.44) + focus * popVal * 0.12)
        : (0.84 + zoomVal * 0.08 + focus * (0.28 + zoomVal * 0.34) + focus * popVal * 0.16);
      const angleDeg = d * (isMobDial ? (8.0 - zoomVal * 2.4) : (11.2 - zoomVal * 2.0)) + velTilt * (1 - focus * 0.6);
      const arcX = isMobDial
        ? Math.min(34, abs * abs * 7.5) + focus * (zoomVal * 6 - 2 - popVal * 2)
        : Math.min(76, abs * abs * 14.5) + focus * (zoomVal * 6 - 4 - popVal * 5);
      const arcY = d * (isMobDial ? (28 + zoomVal * 24) : (49 + zoomVal * 18));
      const blurPx = Math.min(isMobDial ? 1.8 : 4.2, Math.pow(abs, 1.55) * 0.40 * (1 - zoomVal * 0.50));
      const opacity = Math.max(0, Math.min(1, 1 - Math.pow(abs / (isMobDial ? (1.75 + zoomVal * 0.45) : 2.55), 1.55)));

      node.style.transform = `translate3d(${arcX.toFixed(1)}px, calc(-50% + ${arcY.toFixed(1)}px), 0) rotate(${angleDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      node.style.filter = (!cinemaMode && blurPx > 0.05) ? `blur(${blurPx.toFixed(2)}px)` : 'none';
      node.style.opacity = opacity.toFixed(3);
      node.style.pointerEvents = abs <= (isMobDial ? 1.85 : 2.15) ? 'auto' : 'none';
      node.style.zIndex = String(Math.max(1, 18 - Math.round(abs * 4)));
      const isCur = i === activeIdx && abs < 0.48;
      node.classList.toggle('is-cur', isCur);
      node.classList.toggle('is-popping', isCur && (popVal > 0.18 || zoomVal > 0.35));

      const pEl = node.querySelector('[data-w06-p]');
      if (pEl) pEl.style.display = isWhiteLabel ? 'none' : '';
    });

    if (ricoTicksSvg) {
      const frac = dialPos - Math.round(dialPos);
      const stretchY = 1 + Math.min(0.20, Math.abs(dialVel) * 0.014 + popVal * 0.06 + zoomVal * 0.12);
      ricoTicksSvg.style.transform = `translateY(${(-frac * (isMobDial ? 16 : 22)).toFixed(1)}px) scaleY(${stretchY.toFixed(3)})`;
    }

    const cur = DRUM_ITEMS[w06Idx];
    const dTag = document.getElementById('drumTag');
    const dTitle = document.getElementById('drumTitle');
    if (dTag) dTag.textContent = isWhiteLabel ? cur.wlTag : cur.tag;
    if (dTitle) dTitle.textContent = cur.title;
  }

  function updateDialPhysics(dt) {
    let needsRender = false;
    const now = performance.now();

    // Smooth iPhone-loupe zoom spring: inflates boldly while dragging, stays open 240ms across detent lock-in, then relaxes!
    const loupeActive = dialDragging || now < dialZoomHoldUntil;
    if (w06Drum) w06Drum.classList.toggle('is-loupe-open', loupeActive);
    const targetZoom = loupeActive ? 1 : 0;
    if (Math.abs(targetZoom - dialSwipeZoom) > 0.004) {
      dialSwipeZoom += (targetZoom - dialSwipeZoom) * Math.min(1, dt * (loupeActive ? 15.0 : 8.2));
      needsRender = true;
    } else if (dialSwipeZoom !== targetZoom) {
      dialSwipeZoom = targetZoom;
      needsRender = true;
    }

    // Step elastic Pop-Zoom bounce spring on active service pill
    if (Math.abs(dialPop) > 0.002 || Math.abs(dialPopVel) > 0.01) {
      const popAcc = -dialPop * 165 - dialPopVel * 14.5;
      dialPopVel += popAcc * dt;
      dialPop += dialPopVel * dt;
      needsRender = true;
    } else if (dialPop !== 0) {
      dialPop = 0;
      dialPopVel = 0;
      needsRender = true;
    }

    if (!dialDragging) {
      if (dialHasTarget) {
        // Second-order underdamped titanium wheel spring: juicy ~11% overshoot + snappy lock-in!
        const diff = dialTargetPos - dialPos;
        const acc = diff * 195 - dialVel * 18.5;
        dialVel += acc * dt;
        dialPos += dialVel * dt;
        needsRender = true;
        if (Math.abs(diff) < 0.0018 && Math.abs(dialVel) < 0.018) {
          dialPos = dialTargetPos;
          dialVel = 0;
          dialHasTarget = false;
        }
      } else if (Math.abs(dialVel) > 0.025) {
        // Authentic iOS Timer inertial coasting + deceleration
        dialPos += dialVel * dt;
        dialVel *= Math.exp(-dt * 4.2);
        needsRender = true;
        if (Math.abs(dialVel) <= 0.65) {
          dialTargetPos = Math.round(dialPos);
          dialHasTarget = true;
        }
      } else {
        const nearest = Math.round(dialPos);
        if (Math.abs(nearest - dialPos) > 0.001) {
          dialTargetPos = nearest;
          dialHasTarget = true;
          needsRender = true;
        }
      }

      // Deferred Black Hole Scene Commit: fires ONCE cleanly AFTER user releases drum & detent locks onto final tariff!
      if (dialPendingSceneCommit && dialHasTarget) {
        const rem = Math.abs(dialTargetPos - dialPos);
        if (rem < 0.16 && Math.abs(dialVel) < 2.2) {
          const finalIdx = wrapDialIdx(dialTargetPos);
          dialPendingSceneCommit = false;
          if (finalIdx !== dialCommittedStageIdx) {
            dialCommittedStageIdx = finalIdx;
            triggerBlackHoleStage(finalIdx, false);
          }
        }
      } else if (dialPendingSceneCommit && !dialHasTarget && Math.abs(dialVel) < 0.05) {
        const finalIdx = wrapDialIdx(dialPos);
        dialPendingSceneCommit = false;
        if (finalIdx !== dialCommittedStageIdx) {
          dialCommittedStageIdx = finalIdx;
          triggerBlackHoleStage(finalIdx, false);
        }
      }
    }

    if (needsRender) renderRicoDial();
  }

  // Left-Mouse-Button Vertical Drag/Swipe + Direct Pill Click on #w06Drum (NEVER hijacks page wheel scroll!)
  if (w06Drum) {
    const PX_PER_ITEM = 64;
    let dialDownItemIdx = -1;
    let dialCaptured = false;
    let dialDragStartPos = 0;

    w06Drum.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      w06Auto = false;
      const itemBtn = e.target.closest('.w06-item');
      dialDownItemIdx = itemBtn ? parseInt(itemBtn.dataset.dialIdx, 10) : -1;
      dialCaptured = false;
      dialDragging = true;
      dialHasTarget = false;
      dialVel = 0;
      dialDragStartPos = dialPos;
      dialLastY = e.clientY;
      dialLastT = performance.now();
      dialDragDist = 0;
      w06Drum.classList.add('is-dragging');
    });

    w06Drum.addEventListener('pointermove', (e) => {
      if (!dialDragging) return;
      const now = performance.now();
      const dy = e.clientY - dialLastY;
      const dtMs = Math.max(8, now - dialLastT);
      dialDragDist += Math.abs(dy);
      if (dialDragDist > 5 && !dialCaptured) {
        dialCaptured = true;
        try { w06Drum.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (dialDragDist > 5) {
        // Dragging UP (dy < 0) advances to next service (+1); dragging DOWN (dy > 0) rolls back (-1)
        const pxPerItem = vw <= 768 ? 44 : PX_PER_ITEM;
        const deltaItems = -dy / pxPerItem;
        dialPos += deltaItems;
        const instVel = Math.max(-4.2, Math.min(4.2, (deltaItems / dtMs) * 1000));
        dialVel = dialVel * 0.65 + instVel * 0.35;
        renderRicoDial();
      }
      dialLastY = e.clientY;
      dialLastT = now;
    });

    const endDialDrag = () => {
      if (!dialDragging) return;
      dialDragging = false;
      dialCaptured = false;
      w06Drum.classList.remove('is-dragging');
      dialZoomHoldUntil = performance.now() + 240;
      dialPendingSceneCommit = true;
      if (dialDragDist <= 6) {
        if (dialDownItemIdx >= 0) {
          spinDialToIndex(dialDownItemIdx, true);
        } else {
          dialTargetPos = Math.round(dialPos);
          dialHasTarget = true;
          dialVel = 0;
        }
      } else {
        // Controlled mechanical detent snap: one vertical LMB drag = exact intended step, zero uncontrolled overspin!
        const moved = dialPos - dialDragStartPos;
        let target;
        if (Math.abs(moved) < 0.32 && Math.abs(dialVel) > 1.1) {
          target = Math.round(dialDragStartPos) + Math.sign(dialVel);
        } else {
          const momentum = Math.max(-0.28, Math.min(0.28, dialVel * 0.07));
          target = Math.round(dialPos + momentum);
        }
        dialTargetPos = target;
        dialHasTarget = true;
        dialVel = Math.max(-3.6, Math.min(3.6, dialVel * 0.45));
      }
      dialDownItemIdx = -1;
    };
    w06Drum.addEventListener('pointerup', endDialDrag);
    w06Drum.addEventListener('pointercancel', endDialDrag);
  }

  syncRulerToDrum();
  renderRicoDial();

  // ========================================================================
  // 8. CHAPTER 06: PROGRESSIVE NON-CLICKABLE HYPERSPACE PROCESS MAP
  //    Stages emerge one-by-one from deep Z-space as you fly through the warp tunnel!
  // ========================================================================
  const warpNodes = Array.from(document.querySelectorAll('#warpNodes .warp-node'));
  const warpMapCards = Array.from(document.querySelectorAll('#warpCards .warp-map-card'));
  const warpConduitFill = document.getElementById('warpConduitFill');
  let lastWarpStage = -1;

  function updateWarpProcessMap(p) {
    if (!warpMapCards.length) return;
    const warpStart = 0.700;
    // 4 orbs sit at exact thirds along .warp-conduit (0%, 33.33%, 66.67%, 100%).
    // Fill 0%->100% over 3 equal spans (0.700..0.781 = 3 x 0.027), then hold 100% for Stage 04 until 0.808!
    const warpFillEnd = 0.781;
    const warpEnd = 0.808;
    const conduitFrac = Math.max(0, Math.min(1, (p - warpStart) / (warpFillEnd - warpStart)));
    if (warpConduitFill) {
      warpConduitFill.style.transform = `scaleX(${conduitFrac.toFixed(4)})`;
    }
    // Stage k activates AT THE EXACT FRAME the beam tip reaches orb k's center (0, 1/3, 2/3, 1.0) — zero early pop-in!
    const stage = p < warpStart ? -1 : Math.min(3, Math.floor(conduitFrac * 3.0 + 1e-6));
    if (stage === lastWarpStage) return;
    const prevStage = lastWarpStage;
    lastWarpStage = stage;
    if (stage >= 0 && stage !== prevStage && !isHyperWarp && p >= warpStart && p <= warpEnd + 0.025 && performance.now() > suppressWarpCardSfxUntil) {
      spaceSound.playStepCard(stage);
    }

    warpNodes.forEach((node, i) => {
      node.classList.toggle('is-current', i === stage);
      node.classList.toggle('is-passed', i < stage);
    });
    warpMapCards.forEach((card, i) => {
      const st = stage < 0 ? 'upcoming' : (i < stage ? 'passed' : i === stage ? 'current' : 'upcoming');
      card.dataset.state = st;
      const stLbl = card.querySelector('[data-status-txt]');
      if (stLbl) stLbl.textContent = st === 'passed' ? 'ПРОЙДЕНО ✓' : st === 'current' ? 'В ПОЛЁТЕ' : 'ДАЛЕЕ';
    });
  }

  // ========================================================================
  // 9. FINALE: 5-WORLD 3D PLANET ORBIT (NO ISLAND — EARTH IS HOME! CLICK PLANET TO ENTER!)
  // ========================================================================
  const HORIZON_WORLDS = [
    {
      id: 'earth',
      name: 'Главная · Земля',
      desc: 'Старт маршрута: лендинги от 8 000 ₽ на чистом коде за 1-2 дня, загрузка 0.4 сек и передача без моего бренда.',
      jump: 0.00,
      thumb: 'media/worlds/earth.webp'
    },
    {
      id: 'mars',
      name: 'White-label / NDA',
      desc: 'Клиент ваш, маржа ваша, код мой. Ноль моих контактов на сайте, нейтральные превью-ссылки и живой результат в первый день.',
      jump: 0.362,
      thumb: 'media/worlds/mars.webp'
    },
    {
      id: 'sun',
      name: 'Примеры работ',
      desc: 'Интерактивные демо-проекты: многостраничная клиника «Доктор Лопатин» с 3D героем и премиум-студия BrendAuto.',
      jump: 0.440,
      thumb: 'media/worlds/sun.webp'
    },
    {
      id: 'blackhole',
      name: 'Прайс и маржа',
      desc: 'Фиксированный опт для партнёров: 8 000 ₽ лендинг, 16 000 ₽ многостраничник с виджетами, от 20 000 ₽ 3D кино-сайт.',
      jump: 0.538,
      thumb: 'media/worlds/blackhole.webp'
    },
    {
      id: 'asteroid',
      name: 'Кто я и для кого',
      desc: 'Тихий технический продакшн без посредников для директологов, специалистов по Яндекс Картам и диджитал-агентств.',
      jump: 0.282,
      thumb: 'media/worlds/asteroid.webp'
    }
  ];

  let hzIndex = 0;
  let hzSwapTimer = 0;
  const horizonCopy = document.getElementById('horizonCopy');
  const hzPrevBtn = document.getElementById('hzPrevBtn');
  const hzNextBtn = document.getElementById('hzNextBtn');
  const hzWorldTabs = document.getElementById('hzWorldTabs');
  const horizonRuler = document.getElementById('horizonRuler');
  const hzHoverCue = document.getElementById('hzHoverCue');
  const hzHoverCueLabel = document.getElementById('hzHoverCueLabel');
  const hzTicks = [];

  if (horizonRuler) {
    for (let i = 0; i < 31; i++) {
      const t = document.createElement('span');
      t.className = 'ruler-tick' + (i % 6 === 0 ? ' is-major' : '');
      horizonRuler.appendChild(t);
      hzTicks.push(t);
    }
    let hzDrag = false;
    const pick = (e) => {
      const r = horizonRuler.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const nextIdx = Math.round(ratio * (HORIZON_WORLDS.length - 1));
      if (nextIdx !== hzIndex) selectHorizonWorld(nextIdx);
      highlightRuler(hzTicks, ratio);
    };
    horizonRuler.addEventListener('pointerdown', (e) => { hzDrag = true; horizonRuler.setPointerCapture(e.pointerId); pick(e); });
    horizonRuler.addEventListener('pointermove', (e) => { if (hzDrag) pick(e); });
    horizonRuler.addEventListener('pointerup', () => { hzDrag = false; });
  }

  if (hzWorldTabs) {
    hzWorldTabs.innerHTML = HORIZON_WORLDS.map((w, i) => `
      <button type="button" class="hz-tab ${i === 0 ? 'is-active' : ''}" data-hzi="${i}">
        <img src="${w.thumb}" alt="" />
        <span>${w.name}</span>
      </button>
    `).join('');
    hzWorldTabs.querySelectorAll('.hz-tab').forEach(btn => {
      btn.addEventListener('click', () => selectHorizonWorld(parseInt(btn.dataset.hzi, 10)));
    });
  }

  function updateHorizonCopy(idx, instant = false) {
    const total = HORIZON_WORLDS.length;
    const prevIdx = (idx - 1 + total) % total;
    const nextIdx = (idx + 1) % total;
    const w = HORIZON_WORLDS[idx];
    const prevW = HORIZON_WORLDS[prevIdx];
    const nextW = HORIZON_WORLDS[nextIdx];

    const applyText = () => {
      const dEl = document.getElementById('hzDesc');
      if (dEl) dEl.textContent = w.desc;

      const pName = document.getElementById('hzPrevName');
      const nName = document.getElementById('hzNextName');
      if (pName) pName.textContent = prevW.name;
      if (nName) nName.textContent = nextW.name;
      if (hzPrevBtn) hzPrevBtn.dataset.targetIdx = String(prevIdx);
      if (hzNextBtn) hzNextBtn.dataset.targetIdx = String(nextIdx);

      if (hzWorldTabs) {
        hzWorldTabs.querySelectorAll('.hz-tab').forEach((b, i) => b.classList.toggle('is-active', i === idx));
      }
      highlightRuler(hzTicks, idx / Math.max(1, total - 1));
    };

    clearTimeout(hzSwapTimer);
    if (instant || !horizonCopy) {
      applyText();
      if (horizonCopy) horizonCopy.classList.remove('is-swapping');
    } else {
      horizonCopy.classList.add('is-swapping');
      hzSwapTimer = setTimeout(() => {
        applyText();
        horizonCopy.classList.remove('is-swapping');
      }, 170);
    }
  }

  let lastHzRaySelectTs = 0;

  function selectHorizonWorld(idx, source = 'ui') {
    const prevIdx = hzIndex;
    const total = HORIZON_WORLDS.length;
    hzIndex = ((idx % total) + total) % total;
    if (source === 'raycast') lastHzRaySelectTs = performance.now();
    if (horizonEngine) horizonEngine.setWorld(hzIndex, isWhiteLabel);
    updateHorizonCopy(hzIndex, false);
    if (hzIndex !== prevIdx && horizonFinale.classList.contains('is-open')) {
      let dir = hzIndex - prevIdx;
      if (dir > total / 2) dir -= total;
      if (dir < -total / 2) dir += total;
      spaceSound.playPlanetSwitch(dir >= 0 ? 1 : -1);
    }
  }

  function enterHorizonWorld(idx) {
    const safeIdx = ((idx % HORIZON_WORLDS.length) + HORIZON_WORLDS.length) % HORIZON_WORLDS.length;
    const w = HORIZON_WORLDS[safeIdx];
    if (hzHoverCue) hzHoverCue.classList.remove('is-visible');
    horizonFinale.classList.remove('is-hovering-center');
    if (livingFX && livingFX.setCursorMode) livingFX.setCursorMode('default');
    spaceSound.playPlanetDive();
    jumpToProgress(w.jump, true);
  }

  function initHorizon3D() {
    if (horizonEngine || !horizonCanvas) return;
    try {
      horizonEngine = createCosmicHorizon(horizonCanvas, {
        onSelectWorld: (idx) => selectHorizonWorld(idx, 'raycast'),
        onEnterWorld: (idx) => enterHorizonWorld(idx),
        onHoverSide: (dir) => livingFX && livingFX.setCursorMode && livingFX.setCursorMode(dir !== 0 ? 'pointer' : 'default'),
        onHoverWorld: (info) => {
          if (!info || !horizonFinale.classList.contains('is-open')) {
            if (hzHoverCue) hzHoverCue.classList.remove('is-visible', 'is-center');
            horizonFinale.classList.remove('is-hovering-center');
            if (livingFX && livingFX.setCursorMode) livingFX.setCursorMode('default');
            return;
          }
          const w = HORIZON_WORLDS[info.index] || HORIZON_WORLDS[0];
          horizonFinale.classList.toggle('is-hovering-center', Boolean(info.isCenter));
          if (livingFX && livingFX.setCursorMode) livingFX.setCursorMode('pointer');
          if (hzHoverCue) {
            hzHoverCue.classList.add('is-visible');
            hzHoverCue.classList.toggle('is-center', Boolean(info.isCenter));
            if (hzHoverCueLabel) {
              hzHoverCueLabel.textContent = info.isCenter
                ? `КЛИК · ${w.name.toUpperCase()} ↗`
                : `ВЫБРАТЬ · ${w.name.toUpperCase()}`;
            }
            const cx = Math.max(110, Math.min(vw - 140, (info.clientX || vw * 0.5) + 22));
            const cy = Math.max(70, Math.min(vh - 90, (info.clientY || vh * 0.5) - 34));
            hzHoverCue.style.transform = `translate3d(${cx.toFixed(0)}px, ${cy.toFixed(0)}px, 0) scale(1)`;
          }
        }
      });
      horizonEngine.setWhiteLabel(isWhiteLabel);
      horizonEngine.setWorld(hzIndex, isWhiteLabel);
    } catch (err) {
      console.error('Three.js Cosmic Horizon init error:', err);
    }
  }

  const hzDownOrb = document.getElementById('hzDownOrb');
  const hzRestartBtn = document.getElementById('hzRestartBtn');

  // Explicit target-world navigation + 420ms raycast dedupe guard: prevents iOS Safari fuzzy-tap double-fire
  // (where pointerup on 3D Mars + synthesized click on overlapping #hzNextBtn used to skip Earth -> Mars -> Sun!)
  if (hzPrevBtn) hzPrevBtn.addEventListener('click', () => {
    if ((performance.now() - lastHzRaySelectTs) < 420) return;
    const explicit = parseInt(hzPrevBtn.dataset.targetIdx, 10);
    selectHorizonWorld(Number.isFinite(explicit) ? explicit : (hzIndex - 1), 'edge');
  });
  if (hzNextBtn) hzNextBtn.addEventListener('click', () => {
    if ((performance.now() - lastHzRaySelectTs) < 420) return;
    const explicit = parseInt(hzNextBtn.dataset.targetIdx, 10);
    selectHorizonWorld(Number.isFinite(explicit) ? explicit : (hzIndex + 1), 'edge');
  });
  if (hzDownOrb) hzDownOrb.addEventListener('click', () => enterHorizonWorld(hzIndex));
  if (hzRestartBtn) hzRestartBtn.addEventListener('click', () => jumpToProgress(0, true));

  // Mobile touch-swipe on 3D Planet Horizon Finale: swipe left/right to rotate planets, swipe down to return to Sprout!
  if (horizonFinale) {
    let hzSwipeX = 0, hzSwipeY = 0, hzSwipeActive = false;
    horizonFinale.addEventListener('touchstart', (e) => {
      if (!horizonFinale.classList.contains('is-open') || e.touches.length !== 1) return;
      if (e.target.closest('.horizon-world-tabs, .tick-ruler, button, a')) return;
      hzSwipeX = e.touches[0].clientX;
      hzSwipeY = e.touches[0].clientY;
      hzSwipeActive = true;
    }, { passive: true });
    horizonFinale.addEventListener('touchend', (e) => {
      if (!hzSwipeActive || e.changedTouches.length !== 1) return;
      hzSwipeActive = false;
      const dx = e.changedTouches[0].clientX - hzSwipeX;
      const dy = e.changedTouches[0].clientY - hzSwipeY;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        selectHorizonWorld(hzIndex + (dx < 0 ? 1 : -1));
      } else if (dy > 76 && dy > Math.abs(dx) * 1.4) {
        jumpToProgress(0.915, true);
      }
    }, { passive: true });
    const hzHintEl = document.getElementById('hzPlanetHint');
    const syncHzHint = () => {
      if (!hzHintEl) return;
      const isMob = window.innerWidth <= 768 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      hzHintEl.textContent = isMob
        ? 'Свайпните или нажмите на планету, чтобы перейти в сцену'
        : 'Наведите и кликните по планете, чтобы перейти в сцену';
    };
    syncHzHint();
    window.addEventListener('resize', syncHzHint, { passive: true });
  }

  // Speed/glide sound feedback when dragging or sweeping across 3D planets on the Horizon Finale
  if (horizonCanvas) {
    let hzLastX = 0;
    let hzLastTs = 0;
    horizonCanvas.addEventListener('pointermove', (e) => {
      if (!horizonFinale.classList.contains('is-open')) return;
      const now = performance.now();
      if (hzLastTs > 0 && (e.buttons & 1 || e.pointerType === 'touch')) {
        const dtMs = Math.max(8, now - hzLastTs);
        const pxSpeed = Math.abs(e.clientX - hzLastX) / dtMs;
        if (pxSpeed > 0.12) spaceSound.pulseOrbitMotion(Math.min(1.25, pxSpeed * 0.65));
      }
      hzLastX = e.clientX;
      hzLastTs = now;
    }, { passive: true });
  }

  window.addEventListener('keydown', (e) => {
    if (!horizonFinale.classList.contains('is-open')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); selectHorizonWorld(hzIndex - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); selectHorizonWorld(hzIndex + 1); }
    if (e.key === 'Enter') { e.preventDefault(); enterHorizonWorld(hzIndex); }
  });

  // ========================================================================
  // 10. MASTER 60FPS ANIMATION LOOP
  // ========================================================================
  let lastT = performance.now();
  let cinemaLastVidTime = -1;
  let cinemaStallSec = 0;

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const nowSec = now * 0.001;

    smoothMX += (mouseNormX - smoothMX) * Math.min(1, dt * 6);
    smoothMY += (mouseNormY - smoothMY) * Math.min(1, dt * 6);
    heroHoverLevel += ((heroWordHovered ? 1 : 0) - heroHoverLevel) * Math.min(1, dt * 5.8);

    // Step iPhone-Timer Radial Dial physics smoothly at 60fps
    updateDialPhysics(dt);

    // Rolling odometer animation for profit digits
    if (Math.abs(targetProfit - displayProfit) > 12) {
      displayProfit += (targetProfit - displayProfit) * Math.min(1, dt * 11);
      if (profitVal) profitVal.textContent = '+' + fmtRub(displayProfit);
    } else if (displayProfit !== targetProfit) {
      displayProfit = targetProfit;
      if (profitVal) profitVal.textContent = '+' + fmtRub(displayProfit);
    }

    if (cinemaMode) {
      const dur = getActiveCinemaDur();

      // Forward-scroll turbo boost on top of active Play: glides smoothly back down to 1.0x when user stops pushing forward!
      if (vw <= 768 && mobTouchMode === 'vertical' && mobCinemaBoostTouch) {
        if ((now - mobTouchLastTs) > 65) {
          cinemaBoostRate = 1.0 + (cinemaBoostRate - 1.0) * Math.exp(-dt * 12.0);
        }
      } else if (cinemaBoostRate > 1.0) {
        const boostBrake = cinemaBoostRate > 10.0 ? 5.2 : 4.0;
        cinemaBoostRate = 1.0 + (cinemaBoostRate - 1.0) * Math.exp(-dt * boostBrake);
        if (cinemaBoostRate < 1.02) cinemaBoostRate = 1.0;
      }

      // Dual-Gear Overdrive during active Play: furious forward scroll shifts seamlessly into 60fps RAM Hyper-Warp (0 DXVA load!)
      if (!isHyperWarp && cinemaBoostRate >= getHyperEnterVel()) {
        enterHyperWarpMode('forward');
      } else if (isHyperWarp && cinemaBoostRate <= getHyperExitVel()) {
        isHyperWarp = false;
        cinemaReseekAttempts = 0;
        cinemaLastReseekTs = 0;
        cinemaLockPrevVidT = -1;
      }

      const maxCinemaBoost = getHwMaxRate();
      const appliedCinemaRate = isHyperWarp
        ? Math.max(1.0, Math.min(getMaxScrollVel(), cinemaBoostRate))
        : Math.max(1.0, Math.min(maxCinemaBoost, cinemaBoostRate));

      if (!isHyperWarp && cinemaVideo && Math.abs(appliedCinemaRate - cinemaAppliedRate) > 0.04) {
        cinemaAppliedRate = appliedCinemaRate;
        try { cinemaVideo.playbackRate = cinemaAppliedRate; } catch (_) {}
      }

      if (isHyperWarp) {
        // Pure 60fps virtual clock in Overdrive — zero <video> seeks or decoder pressure!
        cinemaVirtualTime = Math.min(dur, cinemaVirtualTime + dt * appliedCinemaRate);
      } else if (cinemaVideoSynced) {
        const vidT = cinemaVideo.currentTime;
        const jumpTol = 1.8 + appliedCinemaRate * 0.25;
        const jumpedAway =
          !Number.isFinite(vidT) ||
          cinemaVideo.seeking ||
          cinemaVideo.paused ||
          Math.abs(vidT - cinemaVirtualTime) > jumpTol;

        if (jumpedAway && !cinemaVideo.ended) {
          // Hardware <video> jumped/reset (e.g., iOS Safari seek drop) -> INSTANT silent fallback to videoCanvas!
          cinemaVideoSynced = false;
          cinemaLockPrevVidT = -1;
          cinemaDesyncRecoveries++;
          document.body.classList.remove('is-cinema-ready');
        } else if (!cinemaVideo.ended && Math.abs(vidT - cinemaLastVidTime) < 0.004) {
          cinemaStallSec += dt;
          if (cinemaStallSec > 0.50) {
            // Buffer stall on mobile LTE / CDN -> seamlessly continue on videoCanvas while <video> catches up!
            cinemaVideoSynced = false;
            cinemaLockPrevVidT = -1;
            cinemaStallSec = 0;
            cinemaDesyncRecoveries++;
            document.body.classList.remove('is-cinema-ready');
          }
        } else {
          cinemaVirtualTime = vidT;
          cinemaLastVidTime = vidT;
          cinemaStallSec = 0;
        }
      }

      if (!isHyperWarp && !cinemaVideoSynced) {
        // Authoritative smooth virtual cinema clock: advances immediately at t=0ms from ANY random start spot!
        cinemaVirtualTime = Math.min(dur, cinemaVirtualTime + dt * appliedCinemaRate);

        // Background strict hardware <video> sync lock (NEVER reveals <video> at 00:00 or wrong timestamp!)
        if (cinemaVideo && cinemaVideo.readyState >= 1) {
          if (cinemaVideo.paused && (now - cinemaLastPlayNudgeTs) > 650) {
            cinemaLastPlayNudgeTs = now;
            try { cinemaVideo.play().catch(() => {}); } catch (_) {}
          }
          if (!cinemaVideo.seeking) {
            const vidT = cinemaVideo.currentTime;
            const signedErr = vidT - cinemaVirtualTime;
            const resetToZero = vidT < 1.2 && cinemaVirtualTime > 3.2;
            if (resetToZero || signedErr < -1.15 || signedErr > 2.4) {
              cinemaLockPrevVidT = -1;
              if ((now - cinemaLastReseekTs) > 850 && cinemaReseekAttempts < 10) {
                const seekRttSec = cinemaSeekIssuedTs > 0 ? Math.max(0.2, Math.min(2.4, (now - cinemaSeekIssuedTs) * 0.001)) : 0.4;
                const leadSec = Math.min(2.4, seekRttSec * appliedCinemaRate * 0.65 + 0.25);
                cinemaLastReseekTs = now;
                cinemaSeekIssuedTs = now;
                cinemaReseekAttempts++;
                try { cinemaVideo.currentTime = Math.max(0, Math.min(dur - 0.15, cinemaVirtualTime + leadSec)); } catch (_) {}
              }
            } else if (Math.abs(signedErr) <= 1.15 && cinemaVideo.readyState >= 3 && !cinemaVideo.paused) {
              // Prove hardware decoder actually advanced forward at the EXACT matching timestamp!
              const maxStep = Math.max(0.65, appliedCinemaRate * 0.35);
              if (cinemaLockPrevVidT >= 0 && vidT > cinemaLockPrevVidT + 0.010 && (vidT - cinemaLockPrevVidT) < maxStep) {
                cinemaVideoSynced = true;
                cinemaVirtualTime = vidT;
                cinemaLastVidTime = vidT;
                cinemaStallSec = 0;
                cinemaReseekAttempts = 0;
                document.body.classList.add('is-cinema-ready');
              } else {
                cinemaLockPrevVidT = vidT;
              }
            }
          }
        }
      }

      smoothProgress = videoTimeToP(cinemaVirtualTime);
      targetProgress = smoothProgress;
      const maxS = getMaxScroll();
      virtualScrollY = pToCinemaFrac(smoothProgress) * maxS;
      currentScrollY = virtualScrollY;

      if ((cinemaVideo && cinemaVideo.ended && cinemaVirtualTime >= dur - 4.0) || cinemaVirtualTime >= dur - 0.16 || smoothProgress >= 0.992) {
        setCinemaMode(false, true);
        jumpToProgress(1.0, true);
      }

      if (cinemaMode) {
        updateBhTimelineCues(smoothProgress);

        const inBhZone = smoothProgress >= 0.515 && smoothProgress <= 0.635;
        if (!inBhZone) {
          bhTargetZoom = 1.0;
          bhTremorTarget = 0;
          bhEdgeBreakTarget = 0;
        }

        if (bhFxElapsed < bhFxDur) bhFxElapsed += dt;
        bhCurZoom += (bhTargetZoom - bhCurZoom) * Math.min(1, dt * 8.5);
        bhTremorCur += (bhTremorTarget - bhTremorCur) * Math.min(1, dt * 6.5);
        bhEdgeBreakCur += (bhEdgeBreakTarget - bhEdgeBreakCur) * Math.min(1, dt * 7.5);

        const needCinemaCanvasGlitch =
          (bhFxElapsed < bhFxDur && bhFxType === 'glitch') ||
          bhEdgeBreakCur > 0.025;

        if (!cinemaVideoSynced) {
          // Smooth WebP canvas playback (or 60fps RAM Hyper-Warp) while <video> seeks/rests behind it!
          bhCanvasOverlayOnCinema = false;
          videoCanvas.classList.remove('is-glitching');
          if (!isHyperWarp) ensureFramesAroundP(smoothProgress);
          drawFrameForProgress(Math.max(0, Math.min(0.999, smoothProgress)), bhCurZoom, nowSec);
        } else if (needCinemaCanvasGlitch) {
          bhCanvasOverlayOnCinema = true;
          videoCanvas.classList.add('is-glitching');
          drawFrameForProgress(smoothProgress, bhCurZoom, nowSec);
        } else {
          if (bhCanvasOverlayOnCinema) {
            bhCanvasOverlayOnCinema = false;
            videoCanvas.classList.remove('is-glitching');
          }
          // Native 60fps GPU hardware transform on <video> for Impact Zoom + Gravity Tremor + Mobile Astronaut Centering!
          let vidExtraZoom = 0;
          let vidShakeX = 0;
          let vidShakeY = 0;
          let vidRoll = 0;
          const mobAstroLift = getMobAstronautLift(smoothProgress);
          if (bhFxElapsed < bhFxDur && bhFxType !== 'none' && bhFxType !== 'glitch') {
            const u = Math.max(0, Math.min(1, bhFxElapsed / bhFxDur));
            const decay = Math.exp(-u * 6.8);
            if (bhFxType === 'impact_zoom') {
              vidExtraZoom = u < 0.22
                ? Math.pow(u / 0.22, 0.42) * 0.085
                : Math.pow(1 - (u - 0.22) / 0.78, 1.8) * 0.085;
              vidShakeX = Math.sin(u * 42) * 3.0 * decay;
              vidShakeY = Math.cos(u * 38) * 3.4 * decay;
            } else {
              const mult = bhFxType === 'impact_overload' ? 1.25 : 1.0;
              vidExtraZoom = Math.sin(u * Math.PI) * 0.018 * decay * mult;
              vidShakeX = Math.sin(u * 48) * 3.8 * decay * mult;
              vidShakeY = Math.cos(u * 44) * 4.2 * decay * mult;
            }
          }
          if (bhTremorCur > 0.015) {
            const amp = bhTremorCur <= 1.05 ? bhTremorCur * 1.35 : 1.35 + (bhTremorCur - 1.0) * 1.25;
            vidShakeX += (Math.sin(nowSec * 22.0) * 0.55 + Math.sin(nowSec * 37.5) * 0.30 + Math.cos(nowSec * 53.0) * 0.15) * amp;
            vidShakeY += (Math.cos(nowSec * 25.4) * 0.55 + Math.sin(nowSec * 41.2) * 0.30 + Math.sin(nowSec * 58.6) * 0.15) * amp;
            if (bhTremorCur > 1.05) {
              vidRoll = (Math.sin(nowSec * 16.5) * 0.65 + Math.cos(nowSec * 31.0) * 0.35) * 0.12 * (bhTremorCur - 1.0);
            }
          }
          vidShakeY -= vh * 0.088 * mobAstroLift;
          const vidShakePad = (bhTremorCur > 0.02 || (bhFxElapsed < bhFxDur && bhFxType !== 'none')) ? (0.015 + bhTremorCur * 0.006) : 0;
          const totalScale = (1.0 + vidShakePad) * (bhCurZoom + vidExtraZoom) * (1 + mobAstroLift * 0.14);
          const restVidT = 'translate3d(0px, 0px, 0px) scale(1)';
          if (Math.abs(totalScale - 1.0) > 0.0005 || Math.abs(vidShakeX) > 0.05 || Math.abs(vidShakeY) > 0.05) {
            cinemaVideo.style.transform = `translate3d(${vidShakeX.toFixed(1)}px, ${vidShakeY.toFixed(1)}px, 0) scale(${totalScale.toFixed(4)}) rotate(${vidRoll.toFixed(3)}deg)`;
          } else if (cinemaVideo.style.transform !== restVidT) {
            cinemaVideo.style.transform = restVidT;
          }
        }
      }
    } else {
      // UNIFIED BIDIRECTIONAL HARDWARE <video> SCRUB ENGINE (Desktop + Mobile, v109!):
      // - Forward: 1080p 60fps (Desktop) / 720p 0-B-frame (Mobile) hardware VideoToolbox/GPU playbackRate
      // - Reverse: 720p 0-B-frame mirrored MP4 hardware rewind (ZERO lag in both directions!)
      // - Stop: 110ms settle -> exact paused <video> frame uploaded ONCE into WebGL livingRenderer (Sun/BH come alive!)
      videoCanvas.classList.remove('is-glitching');
      const dur = getActiveCinemaDur();
      const rDur = getRevCinemaDur();
      const horizonOpen = horizonFinale.classList.contains('is-open');

      if ((mobScrubState === 'forward' || mobScrubState === 'reverse') && !horizonOpen) {
        const isRev = mobScrubState === 'reverse';
        const vid = getMobVideoForDir(mobScrubState);

        // Responsive braking (+20% softer weighted inertia on normal scroll; crisp aerodynamic brake out of Hyper-Warp!):
        // - Mobile finger held STILL on glass (>60ms) -> firm stop (<90ms dead stop under thumb!)
        // - Hyper-Warp (>10x) -> crisp 5.2 aerodynamic brake so furious warp stops decisively right where you ease off!
        if (vw <= 768 && mobTouchMode === 'vertical') {
          if ((now - mobTouchLastTs) > 60) {
            mobAutoplayArmed = false;
            mobScrollVel *= Math.exp(-dt * 20.0);
          }
        } else {
          const curAbs = Math.abs(mobScrollVel);
          const brakeK = curAbs > 10.0
            ? 5.2
            : (vw > 768
              ? (curAbs > 4.2 ? 4.4 : 3.5)
              : (curAbs > 4.2 ? 4.9 : 3.9));
          mobScrollVel *= Math.exp(-dt * brakeK);
        }

        const absVel = Math.abs(mobScrollVel);
        const hitBoundary = isRev ? (cinemaVirtualTime <= 0.05) : (cinemaVirtualTime >= dur - 0.16);

        // Dual-Gear Hysteresis Shift between Gear 1 (Hardware <video>) & Gear 2 (RAM Hyper-Warp up to 38x!)
        if (!isHyperWarp && absVel >= getHyperEnterVel() && !hitBoundary) {
          enterHyperWarpMode(mobScrubState);
        } else if (isHyperWarp && absVel <= getHyperExitVel() && !hitBoundary && absVel > 0.36) {
          isHyperWarp = false;
          mobReseekAttempts = 0;
          mobLastSeekTs = 0;
          activateMobVideoDir(mobScrubState);
        }

        // STRONG FORWARD SCROLL -> SEAMLESS AUTOPLAY LATCH (Desktop & Mobile!):
        // When strong forward momentum smoothly decelerates to ~1.18x, atomically transfer into continuous 1.0x Play!
        if (!isRev && mobAutoplayArmed && mobTouchMode !== 'vertical' && absVel <= 1.18 && cinemaVirtualTime < dur - 1.2) {
          enterCinemaSeamlessFromMobForward();
        } else if (absVel <= 0.36 || hitBoundary) {
          if (isRev && cinemaVirtualTime <= 0.05) cinemaVirtualTime = 0;
          stopMobScrubClean(now);
        } else if (isHyperWarp) {
          // GEAR 2: LIGHTSPEED HYPER-WARP (6.2x..38x) -> Pure 60fps virtual clock + RAM optical cross-dissolve, ZERO DXVA load!
          cinemaVirtualTime = Math.max(0, Math.min(dur, cinemaVirtualTime + mobScrollVel * dt));
          smoothProgress = videoTimeToP(cinemaVirtualTime);
          targetProgress = smoothProgress;
          virtualScrollY = pToCinemaFrac(smoothProgress) * getMaxScroll();
          currentScrollY = virtualScrollY;
        } else {
          // GEAR 1: Hardware-safe decode caps: Desktop DXVA <= 5.5x (165fps 720p 0-B-frame = 0 deadlocks!), iPhone VideoToolbox <= 8.5x
          const maxActiveRate = getHwMaxRate();
          const desiredRate = Math.max(0.50, Math.min(maxActiveRate, absVel));
          if (vid && Math.abs(desiredRate - mobAppliedRate) > 0.04) {
            mobAppliedRate = desiredRate;
            try { vid.playbackRate = mobAppliedRate; } catch (_) {}
          }

          const expectedVidT = isRev
            ? Math.max(0, Math.min(rDur - 0.08, rDur - cinemaVirtualTime))
            : Math.max(0, Math.min(dur - 0.08, cinemaVirtualTime));

          if (mobVideoSynced && vid) {
            const vidT = vid.currentTime;
            const inGrace = now < mobResumeGraceUntil;
            const jumpTol = 2.2 + desiredRate * 0.25;
            const jumped = !Number.isFinite(vidT) || vid.seeking || (!inGrace && vid.paused) || Math.abs(vidT - expectedVidT) > jumpTol;
            if (jumped && !vid.ended) {
              mobVideoSynced = false;
              mobVideoHoldingFrame = false;
              mobLockPrevT = -1;
              document.body.classList.remove(isRev ? 'is-video-scrub-rev' : 'is-video-scrub');
            } else if (!inGrace && !vid.ended && Math.abs(vidT - mobLastVidT) < 0.004) {
              mobStallSec += dt;
              if (mobStallSec > 0.42) {
                mobVideoSynced = false;
                mobVideoHoldingFrame = false;
                mobLockPrevT = -1;
                mobStallSec = 0;
                document.body.classList.remove(isRev ? 'is-video-scrub-rev' : 'is-video-scrub');
              }
            } else {
              cinemaVirtualTime = isRev
                ? Math.max(0, Math.min(dur, rDur - vidT))
                : Math.max(0, Math.min(dur, vidT));
              mobLastVidT = vidT;
              mobStallSec = 0;
            }
          }

          revBridgeDrewThisFrame = false;
          if (!mobVideoSynced) {
            cinemaVirtualTime = Math.max(0, Math.min(dur, cinemaVirtualTime + mobScrollVel * dt));
            const nextExpectedT = isRev
              ? Math.max(0, Math.min(rDur - 0.08, rDur - cinemaVirtualTime))
              : Math.max(0, Math.min(dur - 0.08, cinemaVirtualTime));

            // INSTANT COLD-REVERSE BRIDGE (v116): while cinemaVideoRev Range-buffers over GitHub Pages CDN,
            // scrub the ALREADY-BUFFERED forward cinemaVideo in RAM (~24fps, 0 network bytes!) so the picture moves on ms 1!
            if (isRev && cinemaVideo && (cinemaVideo.readyState >= 2 || (revBridgeActive && cinemaVideo.seeking)) && isVideoTimeBuffered(cinemaVideo, cinemaVirtualTime)) {
              revBridgeActive = true;
              if (!cinemaVideo.seeking) {
                // Draw the freshly decoded RAM frame FIRST (guaranteed ready!), THEN issue the next ~24fps step!
                if (Math.abs(cinemaVideo.currentTime - cinemaVirtualTime) < 2.2) {
                  revBridgeDrewThisFrame = drawVideoElToCanvas(cinemaVideo, videoTimeToP(cinemaVirtualTime));
                }
                if ((now - revBridgeLastSeekTs) >= 40 && Math.abs(cinemaVideo.currentTime - cinemaVirtualTime) > 0.03) {
                  revBridgeLastSeekTs = now;
                  try { cinemaVideo.currentTime = Math.max(0, Math.min(dur - 0.08, cinemaVirtualTime)); } catch (_) {}
                }
              } else {
                // Keep last freshly drawn bridge frame while 1-frame RAM seek completes (~8ms) — never overwrite with stale WebP!
                revBridgeDrewThisFrame = true;
              }
            } else {
              revBridgeActive = false;
              // If neither video has this spot buffered yet (cold menu jump + reverse), trickle-fetch 2 tiny 40KB WebPs at exact spot!
              if ((now - coldFallbackReqTs) >= 130) {
                coldFallbackReqTs = now;
                const pNow = videoTimeToP(cinemaVirtualTime);
                const curIdx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(pNow * (TOTAL_FRAMES - 1))));
                const ancIdx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(curIdx / 28) * 28));
                requestFrameIdx(curIdx, true);
                requestFrameIdx(ancIdx, true);
              }
            }

            if (vid && vid.src && vid.readyState >= 1) {
              if (vid.paused && (mobReseekAttempts === 0 || (now - mobLastSeekTs) > 500)) {
                try { vid.play().catch(() => {}); } catch (_) {}
              }
              if (!vid.seeking) {
                const vidT = vid.currentTime;
                const signedErr = vidT - nextExpectedT;
                const resetToZero = vidT < 1.0 && nextExpectedT > 3.0;
                const lockTol = 1.35 + desiredRate * 0.18;
                const seekCooldown = mobReseekAttempts === 0 ? 0 : 800;
                if (resetToZero || signedErr < -lockTol || signedErr > lockTol + 1.2) {
                  mobLockPrevT = -1;
                  if ((now - mobLastSeekTs) > seekCooldown && mobReseekAttempts < 4) {
                    const rtt = mobSeekIssuedTs > 0 ? Math.max(0.15, Math.min(1.4, (now - mobSeekIssuedTs) * 0.001)) : 0.25;
                    mobLastSeekTs = now;
                    mobSeekIssuedTs = now;
                    mobReseekAttempts++;
                    const maxT = (isRev ? rDur : dur) - 0.14;
                    try { vid.currentTime = Math.max(0, Math.min(maxT, nextExpectedT + rtt * desiredRate * 0.50)); } catch (_) {}
                  }
                } else if (Math.abs(signedErr) <= lockTol && vid.readyState >= 3 && !vid.paused) {
                  const maxStep = Math.max(1.8, desiredRate * 0.35);
                  if (mobLockPrevT >= 0 && vidT > mobLockPrevT + 0.008 && (vidT - mobLockPrevT) < maxStep) {
                    mobVideoSynced = true;
                    revBridgeActive = false;
                    revBridgeDrewThisFrame = false;
                    mobVideoHoldingFrame = true;
                    cinemaVirtualTime = isRev
                      ? Math.max(0, Math.min(dur, rDur - vidT))
                      : Math.max(0, Math.min(dur, vidT));
                    mobLastVidT = vidT;
                    mobStallSec = 0;
                    mobReseekAttempts = 0;
                    document.body.classList.add(isRev ? 'is-video-scrub-rev' : 'is-video-scrub');
                  } else {
                    mobLockPrevT = vidT;
                  }
                }
              }
            }
          } else {
            revBridgeActive = false;
          }

          smoothProgress = videoTimeToP(cinemaVirtualTime);
          targetProgress = smoothProgress;
          virtualScrollY = pToCinemaFrac(smoothProgress) * getMaxScroll();
          currentScrollY = virtualScrollY;
          // NEVER spam un-decoded WebP downloads during active scrub (72..135 pre-decoded ImageBitmap anchors cover 50ms seeks at 0ms!)
        }
      } else if (!mobVideoHoldingFrame && !horizonOpen) {
        if (now >= programmaticScrollUntil) {
          targetProgress = cinemaFracToP(Math.max(0, Math.min(1, window.scrollY / getMaxScroll())));
        }
        const prevMobP = smoothProgress;
        const gapP = Math.abs(targetProgress - smoothProgress);
        const mobSpeed = gapP / Math.max(0.008, dt);
        smoothProgress += (targetProgress - smoothProgress) * Math.min(1, dt * (gapP > 0.025 ? 16 : 11));
        cinemaVirtualTime = pToVideoTime(smoothProgress);
        if (gapP < 0.00025) {
          if (prevMobP !== targetProgress) scheduleHiddenVideoPreSeek(targetProgress, null);
          smoothProgress = targetProgress;
        }
        if (mobSpeed < 0.08 && gapP < 0.014 && !mobIdleVideoEl) {
          ensureFramesAroundP(smoothProgress);
        }
      }

      // Keep 1.000x exact framing (plus mobile Astronaut lift) synced on BOTH forward & reverse hardware <video> layers!
      if (mobVideoSynced || mobVideoHoldingFrame) {
        const activeVid = getMobVideoForDir(mobActiveVideoDir);
        if (activeVid) {
          const mobAstroLift = getMobAstronautLift(smoothProgress);
          const liftY = -vh * 0.088 * mobAstroLift;
          const liftScale = 1.0 * (1 + mobAstroLift * 0.14);
          const nextVidT = (mobAstroLift > 0.005)
            ? `translate3d(0px, ${liftY.toFixed(1)}px, 0) scale(${liftScale.toFixed(4)})`
            : 'translate3d(0px, 0px, 0px) scale(1)';
          if (activeVid.style.transform !== nextVidT) {
            activeVid.style.transform = nextVidT;
          }
        }
      }
    }

    // Fast-scroll GPU fast-path: skips heavy WebGL cinemagraph & backdrop-filter while actively scrubbing -> silky 60fps scroll!
    const vidInSettleHold = mobScrubState === 'idle' && mobVideoHoldingFrame && !mobIdleHandoffDone && (now - mobIdleSinceTs) < 110;
    const nextScrolling =
      !cinemaMode &&
      !horizonFinale.classList.contains('is-open') &&
      (mobScrubState !== 'idle' || vidInSettleHold || Math.abs(targetProgress - smoothProgress) > 0.0028);
    if (nextScrolling !== isUserScrolling) {
      isUserScrolling = nextScrolling;
      document.body.classList.toggle('is-scrolling', isUserScrolling);
      if (!isUserScrolling) resumeWebpPreloader();
    }

    // Seamless Living Idle Handoff (Desktop & Mobile!): 110ms after stopping, upload EXACT paused <video> frame ONCE
    // into WebGL livingRenderer so Sun boils, Black Hole swirls & Hero breathes with 0 network bytes & 0.00px jump!
    if (
      !cinemaMode &&
      mobScrubState === 'idle' &&
      mobVideoHoldingFrame &&
      !mobIdleHandoffDone &&
      !bhShotActive &&
      !horizonFinale.classList.contains('is-open') &&
      (now - mobIdleSinceTs) >= 110
    ) {
      if (!livingDisabledSoftware && livingRenderer && livingRenderer.isActive(smoothProgress)) {
        const pausedVid = getMobVideoForDir(mobActiveVideoDir);
        if (pausedVid && pausedVid.readyState >= 2 && pausedVid.videoWidth > 0 && !pausedVid.seeking) {
          mobIdleVideoEl = pausedVid;
          mobIdleVideoKey = `${mobActiveVideoDir}_${pausedVid.currentTime.toFixed(3)}`;
          lastRenderKey = '';
          drawFrameForProgress(Math.max(0, Math.min(0.999, smoothProgress)), bhCurZoom, nowSec);
          if (livingCanvasVisible) {
            mobIdleHandoffDone = true;
            mobVideoHoldingFrame = false;
            mobVideoSynced = false;
            clearMobVideoBodyClasses();
          } else if (livingDisabledSoftware) {
            // Software WebGL detected -> keep crisp paused <video> right on screen (0 lag, 0 WebP flash!)
            mobIdleHandoffDone = true;
          }
        }
      } else {
        // Non-living gap OR software WebGL -> keep crisp paused <video> right on screen (0 WebP download!)
        mobIdleHandoffDone = true;
      }
    }

    if (window.__cinemaPerf) {
      window.__cinemaPerf.cinemaMode = cinemaMode;
      window.__cinemaPerf.cinemaVideoSynced = cinemaVideoSynced;
      window.__cinemaPerf.cinemaVirtualTime = Number(cinemaVirtualTime.toFixed(2));
      window.__cinemaPerf.videoCurrentTime = cinemaVideo ? Number((cinemaVideo.currentTime || 0).toFixed(2)) : 0;
      window.__cinemaPerf.revVideoCurrentTime = cinemaVideoRev ? Number((cinemaVideoRev.currentTime || 0).toFixed(2)) : 0;
      window.__cinemaPerf.smoothProgress = Number(smoothProgress.toFixed(4));
      window.__cinemaPerf.desyncRecoveries = cinemaDesyncRecoveries;
      window.__cinemaPerf.liveNonAnchorFrames = liveNonAnchorCount;
      window.__cinemaPerf.horizonReady = Boolean(horizonEngine);
      window.__cinemaPerf.mobScrubState = mobScrubState;
      window.__cinemaPerf.mobActiveVideoDir = mobActiveVideoDir;
      window.__cinemaPerf.mobVideoSynced = mobVideoSynced;
      window.__cinemaPerf.revBridgeActive = revBridgeActive;
      window.__cinemaPerf.mobVideoHoldingFrame = mobVideoHoldingFrame;
      window.__cinemaPerf.mobScrollVel = Number(mobScrollVel.toFixed(2));
      window.__cinemaPerf.mobAppliedRate = Number(mobAppliedRate.toFixed(2));
      window.__cinemaPerf.cinemaBoostRate = Number(cinemaBoostRate.toFixed(2));
      window.__cinemaPerf.isHyperWarp = isHyperWarp;
      window.__cinemaPerf.virtualSpeed = Number((cinemaMode ? cinemaBoostRate : Math.abs(mobScrollVel)).toFixed(2));
      window.__cinemaPerf.mobAutoplayArmed = mobAutoplayArmed;
      window.__cinemaPerf.mobSwipeStreak = mobSwipeStreak;
      window.__cinemaPerf.mobLivingIdleActive = Boolean(livingRenderer && !isUserScrolling && !mobVideoHoldingFrame && livingRenderer.isActive(smoothProgress));
    }

    if (!cinemaMode) {
      updateBhTimelineCues(smoothProgress);

      const inBhScene =
        smoothProgress >= 0.515 &&
        smoothProgress <= 0.635 &&
        !horizonFinale.classList.contains('is-open');

      const activelyScrolling = mobScrubState !== 'idle' || ((performance.now() - lastWheelTs) < 160 && Math.abs(virtualScrollY - currentScrollY) > 6);

      // Cleanly release drum stage override & fade FX to calm when user scrolls main page past Chapter 05!
      if (!inBhScene || activelyScrolling) {
        bhShotActive = false;
        if (!inBhScene && monolithSheetExpanded) setMonolithSheetExpanded(false, false);
        if (!inBhScene || activelyScrolling) {
          bhTargetZoom = 1.0;
          bhTremorTarget = 0;
          bhEdgeBreakTarget = 0;
        }
      }

      if (bhFxElapsed < bhFxDur) bhFxElapsed += dt;
      bhCurZoom += (bhTargetZoom - bhCurZoom) * Math.min(1, dt * 8.5);
      bhTremorCur += (bhTremorTarget - bhTremorCur) * Math.min(1, dt * 6.5);
      bhEdgeBreakCur += (bhEdgeBreakTarget - bhEdgeBreakCur) * Math.min(1, dt * 7.5);

      // Skip 2D/WebGL canvas redraws completely whenever hardware <video> OR instant buffered reverse-bridge owns the screen!
      const vidOwnsScreen = (mobVideoSynced || mobVideoHoldingFrame || revBridgeDrewThisFrame) && !bhShotActive;
      revBridgeDrewThisFrame = false;
      if (!vidOwnsScreen) {
        if (bhShotActive) {
          if (bhFxElapsed >= bhFxDur && bhShotP < bhShotEnd) {
            const rem = bhShotEnd - bhShotP;
            bhShotP = Math.min(bhShotEnd, bhShotP + Math.max(0.0012, rem * 0.45) * dt);
          }
          drawFrameForProgress(bhShotP, bhCurZoom, nowSec);
        } else {
          drawFrameForProgress(Math.max(0, Math.min(0.999, smoothProgress)), bhCurZoom, nowSec);
        }
      }
    }
    updateThemeAndHud(smoothProgress);
    updateScenes(smoothProgress, nowSec, dt);
    const fastScrollNow = !cinemaMode && Math.abs(mobScrollVel) > 4.2;
    if (!fastScrollNow) {
      updateQuantumRestoreAnim(dt);
      if (livingFX && livingFX.renderFX) livingFX.renderFX(dt, nowSec);
    }
    const horizonOpenNow = horizonFinale.classList.contains('is-open');
    spaceSound.updateMix(smoothProgress, horizonOpenNow, hzIndex, cinemaMode || mobScrubState !== 'idle', bhStage);

    // Floating translucent Start pill: appears ONLY when standing still on any stage (hides on scroll/cinema/3D Horizon!)
    if (prevPillProgress >= 0 && Math.abs(smoothProgress - prevPillProgress) > 0.00018) {
      lastMotionTs = now;
    }
    if (mobScrubState !== 'idle' || Math.abs(virtualScrollY - currentScrollY) > 1.8 || (now - lastWheelTs) < 220) {
      lastMotionTs = now;
    }
    prevPillProgress = smoothProgress;
    if (floatingStartPill) {
      const inMobDrumDock = vw <= 768 && smoothProgress >= 0.515 && smoothProgress <= 0.635;
      const showStartPill =
        !cinemaMode &&
        mobScrubState === 'idle' &&
        !horizonOpenNow &&
        !isHudHidden &&
        !monolithSheetExpanded &&
        !inMobDrumDock &&
        smoothProgress < 0.962 &&
        (now - lastMotionTs) >= 440;
      floatingStartPill.classList.toggle('is-visible', showStartPill);
    }

    if ((horizonOpenNow || smoothProgress >= 0.972) && horizonEngine) {
      horizonEngine.render(dt, nowSec, smoothMX, smoothMY);
    }

    requestAnimationFrame(tick);
  }

  // Lazy 3D Planet Finale initialization: NEVER blindly freeze mid-page at t=4.5s!
  // Initializes cleanly only when approaching Sprout (p>=0.88 idle), entering Finale (p>=0.965), or clicking "3D Горизонт".

  // Boot cleanly (apply ?wl=1 STRICTLY AFTER all drum/horizon/sound declarations so TDZ crash is impossible!)
  resizeAll();
  updateNavSlider();
  updateHorizonCopy(0, true);
  if (new URLSearchParams(location.search).get('wl') === '1') applyWhiteLabel(true);
  requestAnimationFrame(tick);
})();
