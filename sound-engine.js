/* ==========================================================================
   TG @site7770 · Space Portfolio — Frame-Exact 3D IMAX Sound Engine (v99)
   33 clean, zero-whine real-recording stems (0B lazy before first gesture!):
   - NEW IN v99:
     * Tamed cloud lightning volumes (-7.5 dB -> 0.34 / 0.38 / 0.36) so bolts
       feel realistic & atmospheric inside the storm without ever screaming!
     * Removed ALL rustling/hissing on Sprout (deleted sfx_sprout_grow &
       amb_sprout_dew, removed Sprout music ducking) -> pure luminous music
       with ONLY ONE delicate right-leaf crystal dew drop at f=1674 (p=0.9255)!
     * Added gesture-safe auto-unlock helpers (isContextRunning) so ANY first
       click/tap/key on the page unlocks audio cleanly while honoring manual mute!
   ========================================================================== */

const AUDIO_BASE = 'media/audio/';
const AUDIO_VER = '?v=99';
const IR_FILE = 'ir_cathedral.mp3';

const LOOP_SPECS = {
  score_cosmos:     { file: 'score_cosmos.mp3',     bus: 'music',  priority: 1 },
  score_gravity:    { file: 'score_gravity.mp3',    bus: 'music',  priority: 2 },
  score_bh_inside:  { file: 'score_bh_inside.mp3',  bus: 'music',  priority: 2 },
  amb_flight:       { file: 'amb_flight.mp3',       bus: 'flight', priority: 1 },
  amb_island_water: { file: 'amb_island_water.mp3', bus: 'island', priority: 1 },
  amb_sky_rain:     { file: 'amb_sky_rain.mp3',     bus: 'island', priority: 1 },
  amb_island:       { file: 'amb_island.mp3',       bus: 'island', priority: 1 },
  amb_sky_storm:    { file: 'amb_sky_storm.mp3',    bus: 'amb',    priority: 1 },
  amb_mars:         { file: 'amb_mars.mp3',         bus: 'amb',    priority: 2 },
  amb_sun:          { file: 'amb_sun.mp3',          bus: 'sun',    priority: 2 },
  amb_gravity_sub:  { file: 'amb_gravity_sub.mp3',  bus: 'bh',     priority: 2 },
  amb_blackhole:    { file: 'amb_blackhole.mp3',    bus: 'bh',     priority: 2 },
  amb_bh_pulse:     { file: 'amb_bh_pulse.mp3',     bus: 'bh',     priority: 2 }
};

const SFX_SPECS = {
  sfx_earth_arrival:  { file: 'sfx_earth_arrival.mp3',  bus: 'sfx', priority: 1 },
  sfx_bh_plunge:      { file: 'sfx_bh_plunge.mp3',      bus: 'sfx', priority: 2 },
  sfx_speed_pass:     { file: 'sfx_speed_pass.mp3',     bus: 'sfx', priority: 1 },
  sfx_flare:          { file: 'sfx_flare.mp3',          bus: 'sfx', priority: 2 },
  sfx_warp:           { file: 'sfx_warp.mp3',           bus: 'sfx', priority: 1 },
  sfx_riser:          { file: 'sfx_riser.mp3',          bus: 'sfx', priority: 2 },
  sfx_sub_thud:       { file: 'sfx_sub_thud.mp3',       bus: 'sfx', priority: 1 },
  sfx_strain:         { file: 'sfx_strain.mp3',         bus: 'sfx', priority: 2 },
  sfx_glitch:         { file: 'sfx_glitch.mp3',         bus: 'sfx', priority: 1 },
  sfx_impact:         { file: 'sfx_impact.mp3',         bus: 'sfx', priority: 1 },
  sfx_whoosh_soft:    { file: 'sfx_whoosh_soft.mp3',    bus: 'sfx', priority: 1 },
  sfx_lightning1:     { file: 'sfx_lightning1.mp3',     bus: 'sfx', priority: 1 },
  sfx_lightning2:     { file: 'sfx_lightning2.mp3',     bus: 'sfx', priority: 1 },
  sfx_lightning_boom: { file: 'sfx_lightning_boom.mp3', bus: 'sfx', priority: 1 },
  sfx_card_reveal:    { file: 'sfx_card_reveal.mp3',    bus: 'sfx', priority: 2 },
  sfx_dew_drop:       { file: 'sfx_dew_drop.mp3',       bus: 'sfx', priority: 2 },
  ui_click:           { file: 'ui_click.mp3',           bus: 'ui',  priority: 1 },
  ui_tick:            { file: 'ui_tick.mp3',            bus: 'ui',  priority: 1 },
  ui_switch:          { file: 'ui_switch.mp3',          bus: 'ui',  priority: 1 }
};

const STEP_CARD_PANS  = [-0.52, -0.18, 0.18, 0.52];
const STEP_CARD_RATES = [0.94, 1.00, 1.06, 1.13];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothWindow(p, start, end, fadeIn, fadeOut = fadeIn) {
  if (p <= start || p >= end) return 0;
  const fi = fadeIn > 0 ? clamp((p - start) / fadeIn, 0, 1) : 1;
  const fo = fadeOut > 0 ? clamp((end - p) / fadeOut, 0, 1) : 1;
  const a = fi * fi * (3 - 2 * fi);
  const b = fo * fo * (3 - 2 * fo);
  return Math.min(a, b);
}

// Warm asymmetric analog overdrive curve for Black Hole Event Horizon crush (перегруз)
function makeOverdriveCurve(amount = 8.0) {
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    const asym = x + 0.14 * x * x;
    curve[i] = Math.tanh(asym * amount) / norm;
  }
  return curve;
}

export function createSpaceSoundEngine() {
  let ctx = null;
  let compressor = null;
  let masterGain = null;
  let vacuumDuckGain = null;

  let musicFilter = null;
  let musicBus = null;
  let ambBus = null;

  // Calibrated 3D Island Distance Chain (zero sudden HRTF volume loss!)
  let islandBus = null;
  let islandFilter = null;
  let islandDistGain = null;
  let islandWetSend = null;

  // Calibrated 3D Solar Flyby Chain (distance LP + StereoPanner sweep!)
  let sunBus = null;
  let sunFilter = null;
  let sunPanner = null;

  // Black Hole Chain + Real-Time Analog Overload Shaper (перегруз!)
  let bhBus = null;
  let bhOverloadSend = null;
  let bhOverloadShaper = null;
  let bhOverloadLP = null;

  // Smooth aerodynamic flight bus
  let flightFilter = null;
  let flightBus = null;
  let sfxDryBus = null;
  let uiDryBus = null;

  let convolver = null;
  let reverbWetBus = null;
  let irLoaded = false;

  let enabled = false;
  let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
  let booted = false;
  let priority2Scheduled = false;

  const buffers = new Map();
  const loadingKeys = new Set();
  const loopNodes = new Map();

  let lastProgress = -1;
  let lastUpdateTs = 0;
  let smoothVel = 0;
  let orbitVel = 0;
  let lastHorizonOpen = false;

  const lastCueTs = new Map();
  let lastClickTs = 0;
  let lastTickTs = 0;
  let lastSliderTs = 0;
  let lastSwitchTs = 0;
  let suspendTimer = null;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 16;
    compressor.ratio.value = 3.0;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.20;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    vacuumDuckGain = ctx.createGain();
    vacuumDuckGain.gain.value = 1.0;

    // Shared Real Cathedral Hall Impulse Reverb
    convolver = ctx.createConvolver();
    reverbWetBus = ctx.createGain();
    reverbWetBus.gain.value = 0.85;
    convolver.connect(reverbWetBus);
    reverbWetBus.connect(masterGain);

    // Music bus (noble emotional bed — never drowns out world SFX!)
    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 11000;
    musicFilter.Q.value = 0.65;

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.86;
    musicBus.connect(musicFilter);
    musicFilter.connect(vacuumDuckGain);

    // General Ambience bus (storm clouds, Mars)
    ambBus = ctx.createGain();
    ambBus.gain.value = 1.0;
    ambBus.connect(vacuumDuckGain);

    // --- CALIBRATED 3D ISLAND DISTANCE CHAIN ---
    islandBus = ctx.createGain();
    islandBus.gain.value = 1.0;

    islandFilter = ctx.createBiquadFilter();
    islandFilter.type = 'lowpass';
    islandFilter.frequency.value = 2800;
    islandFilter.Q.value = 0.55;

    islandDistGain = ctx.createGain();
    islandDistGain.gain.value = 1.0;

    islandBus.connect(islandFilter);
    islandFilter.connect(islandDistGain);
    islandDistGain.connect(vacuumDuckGain);

    islandWetSend = ctx.createGain();
    islandWetSend.gain.value = 0.12;
    islandFilter.connect(islandWetSend);
    islandWetSend.connect(convolver);

    // --- CALIBRATED 3D SOLAR FLYBY CHAIN ---
    sunBus = ctx.createGain();
    sunBus.gain.value = 1.0;
    sunFilter = ctx.createBiquadFilter();
    sunFilter.type = 'lowpass';
    sunFilter.frequency.value = 2800;
    sunFilter.Q.value = 0.60;
    sunBus.connect(sunFilter);

    if (typeof ctx.createStereoPanner === 'function') {
      sunPanner = ctx.createStereoPanner();
      sunPanner.pan.value = 0;
      sunFilter.connect(sunPanner);
      sunPanner.connect(vacuumDuckGain);
    } else {
      sunFilter.connect(vacuumDuckGain);
    }

    // --- BLACK HOLE BUS + REAL-TIME ANALOG OVERLOAD (WaveShaperNode перегруз!) ---
    bhBus = ctx.createGain();
    bhBus.gain.value = 1.0;
    bhBus.connect(vacuumDuckGain);

    bhOverloadSend = ctx.createGain();
    bhOverloadSend.gain.value = 0.0001;
    bhOverloadShaper = ctx.createWaveShaper();
    bhOverloadShaper.curve = makeOverdriveCurve(8.5);
    bhOverloadShaper.oversample = '2x';
    bhOverloadLP = ctx.createBiquadFilter();
    bhOverloadLP.type = 'lowpass';
    bhOverloadLP.frequency.value = 580;
    bhOverloadLP.Q.value = 0.95;

    bhBus.connect(bhOverloadSend);
    bhOverloadSend.connect(bhOverloadShaper);
    bhOverloadShaper.connect(bhOverloadLP);
    bhOverloadLP.connect(vacuumDuckGain);

    // Smooth aerodynamic velocity bus (NO harsh scroll whoosh!)
    flightFilter = ctx.createBiquadFilter();
    flightFilter.type = 'lowpass';
    flightFilter.frequency.value = 160;
    flightFilter.Q.value = 0.72;

    flightBus = ctx.createGain();
    flightBus.gain.value = 1.0;
    flightBus.connect(flightFilter);
    flightFilter.connect(vacuumDuckGain);

    vacuumDuckGain.connect(masterGain);

    sfxDryBus = ctx.createGain();
    sfxDryBus.gain.value = 1.0;
    sfxDryBus.connect(masterGain);

    uiDryBus = ctx.createGain();
    uiDryBus.gain.value = 0.85;
    uiDryBus.connect(masterGain);

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);
    return ctx;
  }

  function getBusNode(busName) {
    if (busName === 'music') return musicBus;
    if (busName === 'island') return islandBus;
    if (busName === 'sun') return sunBus;
    if (busName === 'bh') return bhBus;
    if (busName === 'amb') return ambBus;
    if (busName === 'flight') return flightBus;
    if (busName === 'ui') return uiDryBus;
    return sfxDryBus;
  }

  async function loadImpulseResponse() {
    if (!ctx || irLoaded || loadingKeys.has('__ir__')) return;
    loadingKeys.add('__ir__');
    try {
      const res = await fetch(AUDIO_BASE + IR_FILE + AUDIO_VER, { cache: 'force-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const ab = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(ab);
      if (convolver) {
        convolver.buffer = decoded;
        irLoaded = true;
        if (window.__soundDebug) window.__soundDebug.irReady = true;
      }
    } catch (_) {
      // Dry fallback
    } finally {
      loadingKeys.delete('__ir__');
    }
  }

  async function loadAsset(key, spec) {
    if (!ctx || buffers.has(key) || loadingKeys.has(key)) return;
    loadingKeys.add(key);
    try {
      const res = await fetch(AUDIO_BASE + spec.file + AUDIO_VER, { cache: 'force-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const ab = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(ab);
      buffers.set(key, decoded);
      if (enabled && LOOP_SPECS[key]) {
        startLoopIfReady(key);
      }
      if (window.__soundDebug) {
        window.__soundDebug.loadedCount = buffers.size;
      }
    } catch (_) {
      // Graceful silent fallback
    } finally {
      loadingKeys.delete(key);
    }
  }

  function startLoopIfReady(key) {
    if (!ctx || !enabled || loopNodes.has(key)) return;
    const buf = buffers.get(key);
    const spec = LOOP_SPECS[key];
    if (!buf || !spec) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    src.connect(gain);
    gain.connect(getBusNode(spec.bus));
    try {
      src.start(0);
      loopNodes.set(key, { src, gain });
    } catch (_) {}
  }

  function ensurePriorityLoads(currentP, isHorizonOpen) {
    if (!ctx) return;
    loadImpulseResponse();

    const p1 = [
      'ui_click', 'ui_tick', 'ui_switch',
      'score_cosmos', 'amb_flight', 'amb_island_water', 'amb_sky_rain', 'amb_island', 'amb_sky_storm',
      'sfx_lightning1', 'sfx_lightning2', 'sfx_lightning_boom',
      'sfx_speed_pass', 'sfx_warp', 'sfx_sub_thud', 'sfx_earth_arrival', 'sfx_whoosh_soft'
    ];
    if (currentP >= 0.32 && currentP <= 0.40) p1.push('amb_mars');
    else if (currentP >= 0.38 && currentP <= 0.49) p1.push('amb_sun', 'sfx_flare');
    else if (currentP >= 0.49 && currentP <= 0.68) {
      p1.push('score_gravity', 'amb_gravity_sub', 'amb_blackhole', 'amb_bh_pulse', 'sfx_bh_plunge', 'sfx_impact', 'sfx_glitch', 'sfx_strain');
    } else if (currentP > 0.68 && currentP <= 0.86) {
      p1.push('score_bh_inside', 'sfx_card_reveal', 'sfx_riser');
    } else if (currentP > 0.86) {
      p1.push('sfx_dew_drop', 'sfx_riser');
    }
    if (isHorizonOpen) p1.push('amb_sun', 'amb_mars', 'amb_blackhole');

    const uniqP1 = [...new Set(p1)];
    for (const key of uniqP1) {
      const spec = LOOP_SPECS[key] || SFX_SPECS[key];
      if (spec) loadAsset(key, spec);
    }

    if (!priority2Scheduled) {
      priority2Scheduled = true;
      const rest = [...Object.keys(LOOP_SPECS), ...Object.keys(SFX_SPECS)].filter((k) => !uniqP1.includes(k));
      rest.forEach((key, idx) => {
        setTimeout(() => {
          if (!ctx) return;
          const spec = LOOP_SPECS[key] || SFX_SPECS[key];
          if (spec) loadAsset(key, spec);
        }, 70 + idx * 65);
      });
    }
  }

  function setTargetGain(key, target, tc = 0.20) {
    const entry = loopNodes.get(key);
    if (!entry || !ctx) return;
    entry.gain.gain.setTargetAtTime(Math.max(0.0001, target), ctx.currentTime, tc);
  }

  function triggerVacuumDrop(holdSec = 0.18, floor = 0.14) {
    if (!ctx || !vacuumDuckGain || !enabled) return;
    const now = ctx.currentTime;
    vacuumDuckGain.gain.cancelScheduledValues(now);
    vacuumDuckGain.gain.setTargetAtTime(floor, now, 0.026);
    vacuumDuckGain.gain.setTargetAtTime(1.0, now + holdSec, 0.24);
  }

  // Zero-loss 3D StereoPanner one-shot player (pan / panEnd in [-1..+1])
  function playOneShot(key, {
    volume = 0.50,
    rate = 1.0,
    reverb = 0.28,
    pan = 0,
    panEnd = null,
    panDur = 0.85,
    delaySec = 0,
    cooldownMs = 0
  } = {}) {
    if (!enabled || !ctx || isTabHidden) return;
    const buf = buffers.get(key);
    if (!buf) {
      const spec = SFX_SPECS[key];
      if (spec) loadAsset(key, spec);
      return;
    }
    if (cooldownMs > 0) {
      const nowMs = performance.now();
      const prev = lastCueTs.get(key) || 0;
      if (nowMs - prev < cooldownMs) return;
      lastCueTs.set(key, nowMs);
    }

    const spec = SFX_SPECS[key];
    const startAt = ctx.currentTime + Math.max(0, delaySec);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(clamp(rate, 0.55, 1.65), startAt);

    const dryGain = ctx.createGain();
    dryGain.gain.value = clamp(volume, 0.0, 1.25);

    let tailNode = dryGain;
    const usePan = Math.abs(pan) > 0.02 || (panEnd !== null && Math.abs(panEnd - pan) > 0.02);
    if (usePan && typeof ctx.createStereoPanner === 'function') {
      const sp = ctx.createStereoPanner();
      sp.pan.setValueAtTime(clamp(pan, -0.95, 0.95), startAt);
      if (panEnd !== null) {
        sp.pan.linearRampToValueAtTime(clamp(panEnd, -0.95, 0.95), startAt + Math.max(0.15, panDur));
      }
      src.connect(dryGain);
      dryGain.connect(sp);
      tailNode = sp;
    } else {
      src.connect(dryGain);
    }

    tailNode.connect(getBusNode(spec.bus));

    if (reverb > 0.01 && convolver && irLoaded) {
      const wetGain = ctx.createGain();
      wetGain.gain.value = clamp(reverb, 0, 0.95);
      tailNode.connect(wetGain);
      wetGain.connect(convolver);
    }

    try {
      src.start(startAt);
    } catch (_) {}
  }

  function syncMasterLevel(fadeSec = 0.40) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const target = enabled && !isTabHidden ? 0.94 : 0.0001;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(target, now, Math.max(0.04, fadeSec * 0.35));
  }

  function setEnabled(on, currentP = 0, isHorizonOpen = false, silentBoot = false) {
    const next = Boolean(on);
    if (next === enabled) {
      if (enabled && ctx && ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (window.__soundDebug) window.__soundDebug.state = ctx.state;
        }).catch(() => {});
      }
      return enabled;
    }
    enabled = next;

    clearTimeout(suspendTimer);
    if (enabled) {
      const ac = ensureContext();
      if (!ac) {
        enabled = false;
        return false;
      }
      if (ac.state === 'suspended') {
        ac.resume().then(() => {
          if (window.__soundDebug) window.__soundDebug.state = ac.state;
        }).catch(() => {});
      }
      if (!booted) {
        booted = true;
        ensurePriorityLoads(currentP, isHorizonOpen);
      }
      for (const key of Object.keys(LOOP_SPECS)) {
        startLoopIfReady(key);
      }
      syncMasterLevel(0.45);
      if (!silentBoot) {
        setTimeout(() => {
          if (enabled) playOneShot('ui_switch', { volume: 0.26, rate: 1.05, reverb: 0.07 });
        }, 60);
      }
    } else if (ctx) {
      playOneShot('ui_switch', { volume: 0.22, rate: 0.90, reverb: 0.05 });
      syncMasterLevel(0.28);
      suspendTimer = setTimeout(() => {
        if (!enabled && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 520);
    }

    if (window.__soundDebug) {
      window.__soundDebug.enabled = enabled;
      window.__soundDebug.state = ctx ? ctx.state : 'uninitialized';
    }
    return enabled;
  }

  function pulseOrbitMotion(normSpeed = 0) {
    orbitVel = Math.max(orbitVel, clamp(normSpeed, 0, 1.4));
  }

  function updateMix(p, isHorizonOpen = false, worldIdx = 0, cinemaMode = false, bhStage = 0) {
    const nowMs = performance.now();
    const dt = lastUpdateTs > 0 ? clamp((nowMs - lastUpdateTs) / 1000, 0.004, 0.1) : 0.016;
    lastUpdateTs = nowMs;

    if (!enabled || !ctx || isTabHidden) {
      lastProgress = p;
      lastHorizonOpen = isHorizonOpen;
      return;
    }

    if (loopNodes.size < Object.keys(LOOP_SPECS).length) {
      for (const key of Object.keys(LOOP_SPECS)) {
        if (buffers.has(key) && !loopNodes.has(key)) startLoopIfReady(key);
      }
    }

    const now = ctx.currentTime;

    // --- 0. SMOOTH AERODYNAMIC FLIGHT ENGINE (ZERO MOUSE-WHEEL "ВЖИХ-ВЖИХ" SPAM!) ---
    const rawSpeed = lastProgress >= 0 ? Math.abs(p - lastProgress) / dt : 0;
    const speedNorm = clamp(rawSpeed / 0.022, 0, 1.35);
    smoothVel += (speedNorm - smoothVel) * Math.min(1, dt * 4.2);
    orbitVel = Math.max(0, orbitVel - dt * 3.0);

    const inStarStreakTransit =
      !isHorizonOpen && (
        (p >= 0.214 && p <= 0.256) ||
        (p >= 0.305 && p <= 0.340) ||
        (p >= 0.382 && p <= 0.416) ||
        (p >= 0.466 && p <= 0.518) ||
        (p >= 0.650 && p <= 0.692)
      );

    const inQuietReadingZone =
      !isHorizonOpen && (
        p < 0.168 ||
        (p >= 0.258 && p <= 0.304) ||
        (p >= 0.341 && p <= 0.380) ||
        (p >= 0.418 && p <= 0.464) ||
        (p >= 0.522 && p <= 0.626) ||
        (p >= 0.694 && p <= 0.818) ||
        (p >= 0.858 && p <= 0.950)
      );

    let flightGainTarget = 0.0001;
    let flightHz = 165;
    let flightRate = 0.88;

    if (isHorizonOpen) {
      if (orbitVel > 0.05) {
        flightGainTarget = clamp(orbitVel * 0.30, 0.0001, 0.36);
        flightHz = 210 + orbitVel * 520;
        flightRate = 0.92 + orbitVel * 0.26;
      }
    } else if (inStarStreakTransit) {
      const corridorBase = cinemaMode ? (p >= 0.466 && p <= 0.518 ? 0.46 : 0.34) : 0;
      const scrollAir = clamp(smoothVel * 0.34, 0, 0.46);
      flightGainTarget = clamp(Math.max(corridorBase, scrollAir), 0.0001, 0.52);
      flightHz = 180 + clamp(smoothVel, 0, 1.3) * 480 + (p >= 0.466 && p <= 0.518 ? 160 : 0);
      flightRate = 0.88 + clamp(smoothVel, 0, 1.3) * 0.34;
    } else if (!inQuietReadingZone && smoothVel > 0.18) {
      const breeze = clamp((smoothVel - 0.18) * 0.20, 0, 0.22);
      flightGainTarget = Math.max(0.0001, breeze);
      flightHz = 165 + breeze * 750;
      flightRate = 0.88 + breeze * 0.45;
    }

    setTargetGain('amb_flight', flightGainTarget, 0.18);
    if (flightFilter) flightFilter.frequency.setTargetAtTime(clamp(flightHz, 150, 920), now, 0.18);
    const flightEntry = loopNodes.get('amb_flight');
    if (flightEntry && flightEntry.src) {
      flightEntry.src.playbackRate.setTargetAtTime(clamp(flightRate, 0.82, 1.38), now, 0.18);
    }

    // --- 1. THREE-ACT MUSICAL ARCHITECTURE (Pure Music on Sprout — Zero Ducking!) ---
    let wCosmos = 0;
    let wGravity = 0;
    let wBhInside = 0;
    let filterHz = 10800;

    if (isHorizonOpen) {
      wGravity  = worldIdx === 3 ? 0.28 : 0.0;
      wBhInside = worldIdx === 3 ? 0.14 : 0.0;
      const sunCarve = worldIdx === 2 ? 0.68 : 1.0;
      wCosmos   = (worldIdx === 3 ? 0.06 : 0.28) * sunCarve;
      filterHz  = worldIdx === 3 ? 4200 : worldIdx === 0 ? 12000 : 9400;
    } else {
      const gravEnv   = smoothWindow(p, 0.495, 0.668, 0.036, 0.024);
      const insideEnv = smoothWindow(p, 0.648, 0.870, 0.024, 0.030);
      const heroEnv   = smoothWindow(p, -0.05, 0.195, 0.01, 0.040);
      const sunEnv    = smoothWindow(p, 0.394, 0.484, 0.020, 0.020);

      // Duck music gently only during Hero waterfall/storm & blazing Sun; pure luminous music on Sprout!
      const sceneCarve = (1.0 - heroEnv * 0.30) * (1.0 - sunEnv * 0.32);

      wGravity  = gravEnv * 0.28;
      wBhInside = insideEnv * 0.38;
      const bhTotal = clamp(gravEnv + insideEnv, 0, 1);
      wCosmos   = clamp(1.0 - bhTotal * 0.95, 0.02, 1.0) * 0.29 * sceneCarve;

      if (p >= 0.630 && p <= 0.668) {
        filterHz = 700 + clamp((p - 0.630) / 0.038, 0, 1) * 5800;
      } else if (p > 0.668 && p <= 0.858) {
        filterHz = 9800;
      } else if (p >= 0.515 && p < 0.630) {
        filterHz = 5000;
      } else if (p >= 0.860) {
        filterHz = 12000;
      } else {
        filterHz = 10800;
      }
    }

    setTargetGain('score_cosmos', wCosmos, 0.24);
    setTargetGain('score_gravity', wGravity, 0.24);
    setTargetGain('score_bh_inside', wBhInside, 0.26);
    if (musicFilter) {
      musicFilter.frequency.setTargetAtTime(filterHz, now, 0.22);
    }

    // --- 2. CALIBRATED 3D SPATIAL SCENE AMBIENCES ---
    let aIslandWater = 0;
    let aSkyRain = 0;
    let aIsland = 0;
    let aSkyStorm = 0;
    let aMars = 0;
    let aSun = 0;
    let aGravSub = 0;
    let aBlackHole = 0;
    let aBhPulse = 0;
    let pulseRate = 1.0;
    let bhOverloadLevel = 0.0001;

    if (isHorizonOpen) {
      if (islandDistGain) islandDistGain.gain.setTargetAtTime(0.55, now, 0.2);
      if (islandFilter) islandFilter.frequency.setTargetAtTime(1600, now, 0.2);
      if (islandWetSend) islandWetSend.gain.setTargetAtTime(0.22, now, 0.2);

      if (sunPanner) sunPanner.pan.setTargetAtTime(0, now, 0.2);
      if (sunFilter) sunFilter.frequency.setTargetAtTime(2800, now, 0.2);

      if (worldIdx === 0) {
        aIsland = 0.26;
      } else if (worldIdx === 1) {
        aMars = 0.44;
      } else if (worldIdx === 2) {
        aSun = 0.68;
      } else if (worldIdx === 3) {
        aGravSub = 0.36;
        aBlackHole = 0.42;
        aBhPulse = 0.36;
        pulseRate = 0.85;
      } else if (worldIdx === 4) {
        aGravSub = 0.30;
      }
    } else {
      // ACT I: HERO ISLAND FALLING WATERFALL + RAIN WITH TRUE 3D DISTANCE RETREAT
      const islandDist = clamp((p - 0.055) / 0.115, 0, 1);
      const distGain = 1.0 - islandDist * 0.90;
      const islHz = 2800 - islandDist * 2480;
      const islWet = p < 0.185 ? (0.10 + Math.sin(islandDist * Math.PI) * 0.44) : 0.0001;

      if (islandDistGain) islandDistGain.gain.setTargetAtTime(clamp(distGain, 0.05, 1.0), now, 0.14);
      if (islandFilter) islandFilter.frequency.setTargetAtTime(clamp(islHz, 300, 3000), now, 0.14);
      if (islandWetSend) islandWetSend.gain.setTargetAtTime(Math.max(0.0001, islWet), now, 0.16);

      aIslandWater = smoothWindow(p, -0.05, 0.175, 0.01, 0.040) * 0.64;
      aSkyRain     = smoothWindow(p, -0.05, 0.175, 0.01, 0.042) * 0.42;
      aIsland      = smoothWindow(p, -0.05, 0.165, 0.01, 0.042) * 0.22;

      // Cloud-Pierce Hurricane Rush (p=0.125..0.214 -> bold storm rush, then CUTS TO ORBIT SILENCE!)
      const launchStorm = smoothWindow(p, 0.125, 0.214, 0.032, 0.014) * 0.64;
      const finaleStorm = smoothWindow(p, 0.946, 0.988, 0.014, 0.014) * 0.44;
      aSkyStorm = Math.max(launchStorm, finaleStorm);

      // ACT II: Planets (Asteroid infrasonic mass, Mars dry wind, Sun 3D blazing flames!)
      const astMass = smoothWindow(p, 0.246, 0.314, 0.015, 0.016) * 0.48;
      aMars = smoothWindow(p, 0.328, 0.394, 0.018, 0.018) * 0.48;

      const sunEnv = smoothWindow(p, 0.390, 0.486, 0.018, 0.022);
      aSun = sunEnv * 0.80;
      if (sunEnv > 0.001) {
        const sunU = clamp((p - 0.390) / 0.096, 0, 1);
        const prox = Math.sin(sunU * Math.PI);
        if (sunPanner) sunPanner.pan.setTargetAtTime(clamp((0.46 - sunU) * 1.15, -0.65, 0.65), now, 0.14);
        if (sunFilter) sunFilter.frequency.setTargetAtTime(520 + prox * 2600, now, 0.14);
      }

      // ACT IV: Black Hole Gargantua + REAL-TIME ANALOG ENTRY OVERLOAD (перегруз!)
      const bhEnv     = smoothWindow(p, 0.504, 0.678, 0.022, 0.024);
      const stageNorm = clamp(bhStage / 4, 0, 1);
      aGravSub   = Math.max(astMass, bhEnv * (0.42 + stageNorm * 0.22));
      aBlackHole = bhEnv * (0.46 + stageNorm * 0.20);
      aBhPulse   = smoothWindow(p, 0.516, 0.664, 0.020, 0.020) * (0.44 + stageNorm * 0.20);
      pulseRate  = 1.04 - stageNorm * 0.26;

      const plungeOv = smoothWindow(p, 0.608, 0.672, 0.022, 0.008);
      bhOverloadLevel = clamp(plungeOv * 0.96 + (bhStage >= 4 && p >= 0.600 && p < 0.672 ? 0.24 : 0), 0.0001, 1.0);
    }

    setTargetGain('amb_island_water', aIslandWater, 0.18);
    setTargetGain('amb_sky_rain', aSkyRain, 0.18);
    setTargetGain('amb_island', aIsland, 0.22);
    setTargetGain('amb_sky_storm', aSkyStorm, 0.16);
    setTargetGain('amb_mars', aMars, 0.22);
    setTargetGain('amb_sun', aSun, 0.16);
    setTargetGain('amb_gravity_sub', aGravSub, 0.22);
    setTargetGain('amb_blackhole', aBlackHole, 0.22);
    setTargetGain('amb_bh_pulse', aBhPulse, 0.20);

    if (bhOverloadSend) {
      bhOverloadSend.gain.setTargetAtTime(bhOverloadLevel, now, 0.07);
    }

    const pulseEntry = loopNodes.get('amb_bh_pulse');
    if (pulseEntry && pulseEntry.src) {
      pulseEntry.src.playbackRate.setTargetAtTime(clamp(pulseRate, 0.72, 1.15), now, 0.24);
    }

    if (window.__soundDebug) {
      window.__soundDebug.levels = {
        p: Number(p.toFixed(3)),
        scoreCosmos: Number(wCosmos.toFixed(2)),
        islandWater: Number(aIslandWater.toFixed(2)),
        skyRain: Number(aSkyRain.toFixed(2)),
        skyStorm: Number(aSkyStorm.toFixed(2)),
        flight: Number(flightGainTarget.toFixed(2)),
        sun: Number(aSun.toFixed(2)),
        bhOverload: Number(bhOverloadLevel.toFixed(2)),
        bhInside: Number(wBhInside.toFixed(2))
      };
    }

    // --- 3. FRAME-EXACT VISUAL-SYNCED CINEMATIC CUES (ZERO SCROLL SPAM!) ---
    if (lastProgress >= 0) {
      const dp = p - lastProgress;
      const forwardMotion = dp > 0.0001 && dp < 0.045;

      if (forwardMotion && !isHorizonOpen) {
        // 0. PHOTO 2 — ATMOSPHERIC, BALANCED FRAME-EXACT CLOUD LIGHTNING STRIKES (-7.5 dB vs v98!)
        if (lastProgress < 0.1575 && p >= 0.1575) {
          playOneShot('sfx_lightning1', {
            volume: 0.34, rate: 1.0, reverb: 0.42, pan: -0.05, cooldownMs: 3800
          });
        }
        if (lastProgress < 0.1662 && p >= 0.1662) {
          playOneShot('sfx_lightning2', {
            volume: 0.38, rate: 1.02, reverb: 0.44, pan: 0.04, cooldownMs: 3800
          });
        }
        if (lastProgress < 0.1722 && p >= 0.1722) {
          playOneShot('sfx_lightning_boom', {
            volume: 0.36, rate: 0.96, reverb: 0.48, pan: -0.26, cooldownMs: 3800
          });
        }

        // 1. Stratosphere Break (p = 0.208): Hurricane drops into silent space orbit!
        if (lastProgress < 0.208 && p >= 0.208) {
          triggerVacuumDrop(0.14, 0.34);
          playOneShot('sfx_sub_thud', { volume: 0.50, rate: 0.94, reverb: 0.44, cooldownMs: 4000 });
        }

        // 2. Interplanetary Star-Streak Crossings ONLY (no manual-scroll whoosh spam!)
        if (lastProgress < 0.228 && p >= 0.228) {
          playOneShot('sfx_speed_pass', {
            volume: 0.56, rate: 0.90, reverb: 0.32,
            pan: -0.60, panEnd: 0.60, panDur: 1.4, cooldownMs: 4500
          });
        }
        if (lastProgress < 0.308 && p >= 0.308) {
          playOneShot('sfx_speed_pass', {
            volume: 0.64, rate: 0.98, reverb: 0.34,
            pan: -0.75, panEnd: 0.75, panDur: 1.5, cooldownMs: 4500
          });
        }
        if (lastProgress < 0.388 && p >= 0.388) {
          playOneShot('sfx_speed_pass', {
            volume: 0.68, rate: 1.05, reverb: 0.34,
            pan: 0.70, panEnd: -0.70, panDur: 1.5, cooldownMs: 4500
          });
        }

        // 3. Close Solar Corona Flyby: blazing plasma surge sweeping left -> right! (p = 0.418)
        if (lastProgress < 0.418 && p >= 0.418) {
          playOneShot('sfx_flare', {
            volume: 0.80, rate: 0.98, reverb: 0.34,
            pan: -0.80, panEnd: 0.80, panDur: 2.0, cooldownMs: 4500
          });
        }

        // 4. Pre-Hyperspace Bass Inhale (0.456) -> Vacuum Contrast -> 3D Warp Launch (0.472)
        if (lastProgress < 0.456 && p >= 0.456) {
          playOneShot('sfx_riser', { volume: 0.64, rate: 0.96, reverb: 0.36, cooldownMs: 4500 });
        }
        if (lastProgress < 0.472 && p >= 0.472) {
          triggerVacuumDrop(0.18, 0.14);
          playOneShot('sfx_warp', { volume: 0.78, rate: 1.0, reverb: 0.44, delaySec: 0.14, cooldownMs: 4500 });
        }

        // 5. Hyperspace Exit onto Gargantua Horizon (0.508)
        if (lastProgress < 0.508 && p >= 0.508) {
          playOneShot('sfx_sub_thud', { volume: 0.68, rate: 0.86, reverb: 0.50, cooldownMs: 4500 });
        }

        // 6. Inner Gargantua Gravity Strain (0.585)
        if (lastProgress < 0.585 && p >= 0.585) {
          playOneShot('sfx_strain', { volume: 0.64, rate: 0.90, reverb: 0.46, cooldownMs: 5000 });
        }

        // 7. OVERLOADED SUPER-BASS EVENT HORIZON PLUNGE (0.630)
        if (lastProgress < 0.630 && p >= 0.630) {
          triggerVacuumDrop(0.18, 0.08);
          playOneShot('sfx_bh_plunge', { volume: 1.05, rate: 1.0, reverb: 0.48, delaySec: 0.14, cooldownMs: 4200 });
          playOneShot('sfx_sub_thud', { volume: 0.64, rate: 0.76, reverb: 0.46, delaySec: 0.16, cooldownMs: 4200 });
        }

        // 8. Wormhole Vortex Overload Pull into 4D Tesseract (0.652)
        if (lastProgress < 0.652 && p >= 0.652) {
          playOneShot('sfx_bh_plunge', { volume: 0.86, rate: 0.84, reverb: 0.52, cooldownMs: 3200 });
          playOneShot('sfx_warp', { volume: 0.54, rate: 0.80, reverb: 0.48, cooldownMs: 3200 });
        }

        // 9. White Singularity Light Burst leaving Tesseract -> Sprout (0.828)
        if (lastProgress < 0.828 && p >= 0.828) {
          playOneShot('sfx_riser', { volume: 0.52, rate: 1.08, reverb: 0.46, cooldownMs: 5000 });
        }

        // 10. PHOTO 3 — PURE MUSIC ON SPROUT (NO RUSTLING!) + ONE DELICATE RIGHT-LEAF DEW DROP (f=1674, p=0.9255, pan=+0.28)
        if (lastProgress < 0.9255 && p >= 0.9255) {
          playOneShot('sfx_dew_drop', {
            volume: 0.58, rate: 1.0, reverb: 0.18, pan: 0.28, cooldownMs: 4000
          });
        }

        // 11. Cloud-Break Ascent Inhale into 3D Earth Finale (0.958)
        if (lastProgress < 0.958 && p >= 0.958) {
          playOneShot('sfx_riser', { volume: 0.52, rate: 1.02, reverb: 0.42, cooldownMs: 5000 });
        }
      }

      // 12. MASSIVE INTERSTELLAR IMAX SUB-BASS DROP RIGHT WHEN 3D EARTH FINALE OPENS!
      if (!lastHorizonOpen && isHorizonOpen) {
        triggerVacuumDrop(0.10, 0.34);
        playOneShot('sfx_earth_arrival', { volume: 0.92, rate: 1.0, reverb: 0.44, cooldownMs: 2500 });
      }
    }

    lastProgress = p;
    lastHorizonOpen = isHorizonOpen;
  }

  // Photo 1: Sleek 3D stereo-positioned step-card reveal (ТОЧКА 01 -> ТОЧКА 04, left -> right!)
  function playStepCard(stageIdx = 0) {
    if (!enabled || !ctx || isTabHidden) return;
    const idx = clamp(Math.floor(stageIdx), 0, 3);
    playOneShot('sfx_card_reveal', {
      volume: 0.62,
      rate: STEP_CARD_RATES[idx],
      reverb: 0.26,
      pan: STEP_CARD_PANS[idx],
      cooldownMs: 180
    });
  }

  // Black Hole 5-Act Impact, Overloaded Plunge Accent, Gravity Strain & Glitch SFX
  function playBlackHoleFx(fxType) {
    if (!enabled || !ctx) return;
    if (fxType === 'glitch') {
      playOneShot('sfx_glitch', {
        volume: 0.46, rate: 0.94 + Math.random() * 0.10, reverb: 0.34,
        pan: -0.70, panEnd: 0.70, panDur: 0.45, cooldownMs: 320
      });
    } else if (fxType === 'impact_zoom') {
      triggerVacuumDrop(0.09, 0.32);
      playOneShot('sfx_impact', { volume: 0.68, rate: 0.98, reverb: 0.48, cooldownMs: 420 });
      playOneShot('sfx_bh_plunge', { volume: 0.56, rate: 1.06, reverb: 0.40, cooldownMs: 1200 });
    } else if (fxType === 'impact_tremor') {
      playOneShot('sfx_impact', { volume: 0.62, rate: 0.86, reverb: 0.50, cooldownMs: 420 });
      playOneShot('sfx_strain', { volume: 0.52, rate: 0.96, reverb: 0.44, cooldownMs: 850 });
    } else if (fxType === 'impact_overload') {
      triggerVacuumDrop(0.12, 0.22);
      playOneShot('sfx_bh_plunge', { volume: 0.88, rate: 0.92, reverb: 0.52, cooldownMs: 900 });
      playOneShot('sfx_impact', { volume: 0.68, rate: 0.78, reverb: 0.56, cooldownMs: 420 });
      playOneShot('sfx_strain', { volume: 0.56, rate: 0.84, reverb: 0.48, delaySec: 0.08, cooldownMs: 850 });
      playOneShot('sfx_glitch', { volume: 0.34, rate: 0.86, reverb: 0.36, cooldownMs: 420 });
    }
  }

  // Apple-grade Tactile UI
  function playDialTick(velocity = 0) {
    if (!enabled || !ctx) return;
    const now = performance.now();
    if (now - lastTickTs < 42) return;
    lastTickTs = now;
    const boost = clamp(Math.abs(velocity) * 0.08, 0, 0.14);
    playOneShot('ui_tick', {
      volume: 0.24 + boost * 0.35,
      rate: 0.96 + boost + (Math.random() - 0.5) * 0.04,
      reverb: 0.04
    });
  }

  function playSliderTick(ratio = 0.5) {
    if (!enabled || !ctx) return;
    const now = performance.now();
    if (now - lastSliderTs < 48) return;
    lastSliderTs = now;
    const r = clamp(Number.isFinite(ratio) ? ratio : 0.5, 0, 1);
    playOneShot('ui_tick', {
      volume: 0.20,
      rate: 0.88 + r * 0.28,
      reverb: 0.04
    });
  }

  function playClick(rate = 1.0) {
    if (!enabled || !ctx) return;
    const now = performance.now();
    if (now - lastClickTs < 65) return;
    lastClickTs = now;
    playOneShot('ui_click', { volume: 0.22, rate: rate + (Math.random() - 0.5) * 0.04, reverb: 0.05 });
  }

  function playSwitch(isOn = true) {
    if (!enabled || !ctx) return;
    const now = performance.now();
    if (now - lastSwitchTs < 75) return;
    lastSwitchTs = now;
    playOneShot('ui_switch', {
      volume: 0.28,
      rate: isOn ? 1.05 : 0.91,
      reverb: 0.07
    });
  }

  function playPlanetSwitch(dir = 1) {
    if (!enabled || !ctx) return;
    const d = dir >= 0 ? 1 : -1;
    pulseOrbitMotion(0.85);
    playOneShot('sfx_whoosh_soft', {
      volume: 0.58,
      rate: 0.96 + Math.random() * 0.08,
      reverb: 0.34,
      pan: -d * 0.78,
      panEnd: d * 0.78,
      panDur: 0.85,
      cooldownMs: 140
    });
    playClick(d > 0 ? 1.02 : 0.95);
  }

  function playPlanetDive() {
    if (!enabled || !ctx) return;
    triggerVacuumDrop(0.12, 0.24);
    playOneShot('sfx_warp', { volume: 0.64, rate: 1.02, reverb: 0.44, delaySec: 0.05, cooldownMs: 400 });
  }

  function playTeleport() {
    if (!enabled || !ctx) return;
    playOneShot('sfx_speed_pass', {
      volume: 0.44,
      rate: 1.02,
      reverb: 0.32,
      cooldownMs: 260
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      isTabHidden = document.hidden;
      if (enabled && ctx) syncMasterLevel(0.25);
    });
  }

  window.__soundDebug = {
    enabled: false,
    state: 'uninitialized',
    irReady: false,
    loadedCount: 0,
    totalAssets: Object.keys(LOOP_SPECS).length + Object.keys(SFX_SPECS).length,
    levels: {}
  };

  return {
    setEnabled,
    isEnabled: () => enabled,
    isContextRunning: () => Boolean(ctx && ctx.state === 'running'),
    updateMix,
    pulseOrbitMotion,
    playStepCard,
    playBlackHoleFx,
    playDialTick,
    playSliderTick,
    playClick,
    playSwitch,
    playPlanetSwitch,
    playPlanetDive,
    playTeleport
  };
}
