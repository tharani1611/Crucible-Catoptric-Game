/* ==========================================================================
   CRUCIBLE CATOPTRIC — Complete HTML5 Canvas Puzzle Game
   Pure Vanilla JavaScript (Zero External Dependencies)
   ========================================================================== */

(() => {
  'use strict';

  // Logical coordinate system for gameplay canvas (16:9 aspect ratio)
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;

  const GAME_STATES = {
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    HOW_TO_PLAY: 'HOW_TO_PLAY',
    SETTINGS: 'SETTINGS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY'
  };

  // ==================== MATH & GEOMETRY UTILITIES ====================
  const DEG_TO_RAD = Math.PI / 180;

  function normalizeDeg(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    let diff = normalizeDeg(toDeg) - normalizeDeg(fromDeg);
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    return diff;
  }

  function formatTime(totalSeconds) {
    const secs = Math.max(0, Math.floor(totalSeconds));
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Analytic ray vs line segment intersection.
   * Returns { t, x, y } or null.
   */
  function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-7) return null;

    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;

    if (t > 2.0 && u >= -0.005 && u <= 1.005) {
      return { t, x: ox + dx * t, y: oy + dy * t };
    }
    return null;
  }

  /**
   * Analytic ray vs circle intersection.
   * Returns { t, x, y, nx, ny } or null.
   */
  function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / 2;
    const t2 = (-b + sqrtDisc) / 2;
    const t = t1 > 2.0 ? t1 : (t2 > 2.0 ? t2 : -1);
    if (t <= 2.0) return null;
    const hx = ox + dx * t;
    const hy = oy + dy * t;
    const len = Math.hypot(hx - cx, hy - cy) || 1;
    return { t, x: hx, y: hy, nx: (hx - cx) / len, ny: (hy - cy) / len };
  }

  /**
   * Analytic ray vs axis-aligned rectangle (centered at cx, cy with width w, height h).
   * Returns { t, x, y, nx, ny } or null.
   */
  function intersectRayRect(ox, oy, dx, dy, cx, cy, w, h) {
    const minX = cx - w / 2;
    const maxX = cx + w / 2;
    const minY = cy - h / 2;
    const maxY = cy + h / 2;

    let tmin = -Infinity;
    let tmax = Infinity;
    let hitNx = 0;
    let hitNy = 0;

    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) return null;
    } else {
      const invX = 1 / dx;
      let t1 = (minX - ox) * invX;
      let t2 = (maxX - ox) * invX;
      let nx = -1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        nx = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = nx;
        hitNy = 0;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    if (Math.abs(dy) < 1e-8) {
      if (oy < minY || oy > maxY) return null;
    } else {
      const invY = 1 / dy;
      let t1 = (minY - oy) * invY;
      let t2 = (maxY - oy) * invY;
      let ny = -1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        ny = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = 0;
        hitNy = ny;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    const t = tmin > 2.0 ? tmin : -1;
    if (t <= 2.0) return null;
    return { t, x: ox + dx * t, y: oy + dy * t, nx: hitNx, ny: hitNy };
  }

  // ==================== 1. STORAGE MANAGER ====================
  class StorageManager {
    constructor() {
      this.storageKey = 'crucible_catoptric_save_v1';
      this.memoryFallback = null;
      this.data = this.load();
    }

    getDefaultData() {
      return {
        unlockedLevel: 1,
        completedLevels: {}, // { "1": { stars: 3, bestScore: 2800, bestTime: 12.4 } }
        settings: {
          sound: true,
          music: true,
          effects: true
        }
      };
    }

    load() {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (!raw) return this.getDefaultData();
        const parsed = JSON.parse(raw);
        const def = this.getDefaultData();
        return {
          unlockedLevel: clamp(Number(parsed.unlockedLevel) || 1, 1, 5),
          completedLevels: parsed.completedLevels && typeof parsed.completedLevels === 'object'
            ? parsed.completedLevels
            : {},
          settings: {
            sound: parsed.settings?.sound !== undefined ? Boolean(parsed.settings.sound) : def.settings.sound,
            music: parsed.settings?.music !== undefined ? Boolean(parsed.settings.music) : def.settings.music,
            effects: parsed.settings?.effects !== undefined ? Boolean(parsed.settings.effects) : def.settings.effects
          }
        };
      } catch (_err) {
        return this.memoryFallback || this.getDefaultData();
      }
    }

    save() {
      this.memoryFallback = this.data;
      try {
        window.localStorage.setItem(this.storageKey, JSON.stringify(this.data));
      } catch (_err) {
        // Fallback already stored in memory if browser blocks localStorage
      }
    }

    recordLevelWin(levelId, score, timeSec, stars, totalLevels) {
      const key = String(levelId);
      const prev = this.data.completedLevels[key];
      this.data.completedLevels[key] = {
        stars: prev ? Math.max(prev.stars, stars) : stars,
        bestScore: prev ? Math.max(prev.bestScore, score) : score,
        bestTime: prev ? Math.min(prev.bestTime, timeSec) : timeSec
      };
      if (levelId + 1 <= totalLevels && levelId + 1 > this.data.unlockedLevel) {
        this.data.unlockedLevel = levelId + 1;
      }
      this.save();
    }

    isLevelUnlocked(levelId) {
      return levelId <= this.data.unlockedLevel;
    }

    getLevelRecord(levelId) {
      return this.data.completedLevels[String(levelId)] || null;
    }

    getTotalStars() {
      return Object.values(this.data.completedLevels).reduce((sum, rec) => sum + (rec.stars || 0), 0);
    }

    getSettings() {
      return this.data.settings;
    }

    updateSetting(key, val) {
      this.data.settings[key] = Boolean(val);
      this.save();
    }

    resetProgress() {
      const currentSettings = { ...this.data.settings };
      this.data = this.getDefaultData();
      this.data.settings = currentSettings;
      this.save();
    }
  }

  // ==================== 2. AUDIO MANAGER (WEB AUDIO API) ====================
  class AudioManager {
    constructor(storage) {
      this.storage = storage;
      this.ctx = null;
      this.musicGain = null;
      this.musicOscs = [];
      this.musicActive = false;
      this.lastWarningAt = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    isSoundEnabled() {
      return this.storage.getSettings().sound;
    }

    isMusicEnabled() {
      return this.storage.getSettings().music;
    }

    syncMusicState() {
      if (this.isMusicEnabled()) {
        this.startAmbientMusic();
      } else {
        this.stopAmbientMusic();
      }
    }

    startAmbientMusic() {
      if (this.musicActive || !this.isMusicEnabled()) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      try {
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, ctx.currentTime);
        master.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 1.8);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        // Warm deep industrial harmonic pad (D2, A2, E3)
        const freqs = [73.42, 110.0, 164.81];
        const oscs = freqs.map((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          osc.frequency.value = f;

          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.value = 0.08 + idx * 0.03;
          lfoGain.gain.value = 0.6;
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);

          osc.connect(filter);
          osc.start();
          lfo.start();
          return { osc, lfo };
        });

        filter.connect(master);
        master.connect(ctx.destination);

        this.musicGain = master;
        this.musicOscs = oscs;
        this.musicActive = true;
      } catch (_err) {
        // Ignore audio init errors before user gesture
      }
    }

    stopAmbientMusic() {
      if (!this.musicActive || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        if (this.musicGain) {
          this.musicGain.gain.setTargetAtTime(0.0001, now, 0.25);
        }
        const oscs = this.musicOscs;
        setTimeout(() => {
          oscs.forEach(({ osc, lfo }) => {
            try { osc.stop(); } catch (_e) {}
            try { lfo.stop(); } catch (_e) {}
          });
        }, 650);
      } catch (_err) {}
      this.musicOscs = [];
      this.musicGain = null;
      this.musicActive = false;
    }

    playTone(freq, endFreq, duration, type = 'sine', volume = 0.14, delay = 0) {
      if (!this.isSoundEnabled()) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() {
      this.playTone(680, 920, 0.06, 'triangle', 0.09);
    }

    playMirrorRotate() {
      this.playTone(210, 340, 0.09, 'sawtooth', 0.07);
      this.playTone(540, 420, 0.07, 'sine', 0.06, 0.03);
    }

    playLockedClunk() {
      this.playTone(130, 85, 0.12, 'square', 0.08);
    }

    playSwitch(isOn) {
      if (isOn) {
        this.playTone(320, 640, 0.12, 'triangle', 0.12);
        this.playTone(880, 1120, 0.11, 'sine', 0.08, 0.05);
      } else {
        this.playTone(520, 240, 0.12, 'triangle', 0.11);
      }
    }

    playReceiverHit() {
      this.playTone(587.33, 880, 0.18, 'sine', 0.11);
      this.playTone(1174.66, 1318.5, 0.22, 'triangle', 0.06, 0.05);
    }

    playWarning() {
      const nowMs = performance.now();
      if (nowMs - this.lastWarningAt < 380) return;
      this.lastWarningAt = nowMs;
      this.playTone(220, 165, 0.16, 'sawtooth', 0.11);
      this.playTone(185, 130, 0.14, 'square', 0.06, 0.08);
    }

    playSlagBurst() {
      this.playTone(150, 45, 0.35, 'sawtooth', 0.2);
      this.playTone(95, 38, 0.4, 'square', 0.14, 0.04);
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone(n, n * 1.01, 0.26, 'triangle', 0.13, i * 0.09);
      });
    }

    playCoreRestored() {
      const chord = [146.83, 220, 293.66, 440, 587.33, 880];
      chord.forEach((n, i) => {
        this.playTone(n * 0.9, n, 1.4, i < 2 ? 'sawtooth' : 'triangle', 0.09, i * 0.08);
      });
    }

    playFailure() {
      const notes = [330, 261.63, 196, 130.81];
      notes.forEach((n, i) => {
        this.playTone(n, n * 0.88, 0.28, 'sawtooth', 0.11, i * 0.11);
      });
    }
  }

  // ==================== 3. PARTICLE SYSTEM ====================
  const GLITTER_PALETTE = ['#ffe97d', '#38f2ff', '#ff7b29', '#ff6be0', '#38f7ab', '#fff8dc'];

  class ParticleSystem {
    constructor() {
      this.particles = [];
    }

    clear() {
      this.particles.length = 0;
    }

    spawn(x, y, vx, vy, life, size, color, glow = false, kind = 'dot') {
      if (this.particles.length > 260) return;
      this.particles.push({
        x, y, vx, vy,
        life,
        maxLife: life,
        size,
        color,
        glow,
        kind,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 4.5,
        twinklePhase: Math.random() * Math.PI * 2,
        maxRadius: size
      });
    }

    spawnGlitter(x, y, vx, vy, life, size, color) {
      this.spawn(x, y, vx, vy, life, size, color, true, 'glitter');
    }

    spawnRing(x, y, maxRadius, color, life = 0.48) {
      if (this.particles.length > 280) return;
      this.particles.push({
        x, y, vx: 0, vy: 0,
        life,
        maxLife: life,
        size: 8,
        maxRadius,
        color,
        glow: true,
        kind: 'ring',
        rot: 0,
        rotSpeed: 0,
        twinklePhase: 0
      });
    }

    spawnBurst(x, y, count, color, speedMin = 40, speedMax = 180, life = 0.6, size = 3) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        this.spawn(
          x,
          y,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          life * (0.65 + Math.random() * 0.6),
          size * (0.6 + Math.random() * 0.8),
          color,
          true,
          'dot'
        );
      }
    }

    spawnGlitterBurst(x, y, count = 14, colors = GLITTER_PALETTE, speedMin = 35, speedMax = 175, life = 0.75, size = 5) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        const col = colors[Math.floor(Math.random() * colors.length)];
        this.spawnGlitter(
          x,
          y,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          life * (0.65 + Math.random() * 0.65),
          size * (0.65 + Math.random() * 0.75),
          col
        );
      }
    }

    update(dt, effectsEnabled, isCoreSequence) {
      // Ambient foundry embers
      const ambientChance = isCoreSequence ? 0.92 : (effectsEnabled ? 0.36 : 0.12);
      if (Math.random() < ambientChance) {
        const rx = Math.random() * LOGICAL_WIDTH;
        const ry = LOGICAL_HEIGHT - 10 - Math.random() * 80;
        const col = isCoreSequence
          ? (Math.random() > 0.4 ? '#ffe27a' : '#38f2ff')
          : (Math.random() > 0.35 ? '#ff7c29' : '#ffb84d');
        this.spawn(
          rx,
          ry,
          (Math.random() - 0.5) * 26,
          -24 - Math.random() * 55,
          1.4 + Math.random() * 1.8,
          1.4 + Math.random() * 2.2,
          col,
          true,
          'dot'
        );
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.982;
        p.vy *= 0.982;
        p.rot += p.rotSpeed * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    render(ctx, effectsEnabled) {
      ctx.save();
      if (effectsEnabled) {
        ctx.globalCompositeOperation = 'lighter';
      }

      for (const p of this.particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);

        if (p.kind === 'ring') {
          const progress = 1 - alpha;
          const r = lerp(10, p.maxRadius, progress);
          ctx.globalAlpha = alpha * 0.78;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3.2 * alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.stroke();
          continue;
        }

        if (p.kind === 'glitter') {
          const twinkle = 0.45 + 0.55 * Math.abs(Math.sin((1 - alpha) * 12 + p.twinklePhase));
          const rad = p.size * (0.45 + 0.65 * alpha) * (0.75 + 0.35 * twinkle);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);

          if (effectsEnabled) {
            // Fast additive outer glow halo (no costly shadowBlur per particle)
            ctx.globalAlpha = alpha * twinkle * 0.25;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, rad * 1.45, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.globalAlpha = alpha * twinkle;
          ctx.fillStyle = p.color;
          // 4-point diamond glitter star
          ctx.beginPath();
          ctx.moveTo(0, -rad);
          ctx.quadraticCurveTo(rad * 0.16, -rad * 0.16, rad, 0);
          ctx.quadraticCurveTo(rad * 0.16, rad * 0.16, 0, rad);
          ctx.quadraticCurveTo(-rad * 0.16, rad * 0.16, -rad, 0);
          ctx.quadraticCurveTo(-rad * 0.16, -rad * 0.16, 0, -rad);
          ctx.closePath();
          ctx.fill();

          // White-hot pinpoint sparkle core
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.8, rad * 0.24), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        if (effectsEnabled && p.glow) {
          ctx.globalAlpha = alpha * 0.24;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ==================== 4. GAME ENTITIES ====================

  class Mirror {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x;
      this.y = cfg.y;
      this.size = cfg.size || 38; // Half-length of mirror panel
      this.rotation = normalizeDeg(cfg.rotation || 0);
      this.visualRotation = this.rotation;
      this.active = cfg.active !== undefined ? cfg.active : true;
      this.deployAnim = this.active ? 1 : 0;
      this.kind = cfg.kind || 'standard'; // 'standard' | 'splitter' | 'switchLocked'
      this.isSplitter = cfg.isSplitter || this.kind === 'splitter';
      this.switchLocked = Boolean(cfg.switchLocked || this.kind === 'switchLocked');
      this.coupledTargets = cfg.coupledTargets || []; // Mirror IDs rotated when this mirror rotates
      this.coupledDelta = cfg.coupledDelta !== undefined ? cfg.coupledDelta : 45;
      this.controlledBySwitch = cfg.controlledBySwitch || null;
      this.litThisFrame = false;
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.lockFlash = 0;
    }

    getNormal() {
      const rad = this.rotation * DEG_TO_RAD;
      return { x: Math.cos(rad), y: Math.sin(rad) };
    }

    getSegment() {
      const rad = this.rotation * DEG_TO_RAD;
      const nx = Math.cos(rad);
      const ny = Math.sin(rad);
      const tx = -ny;
      const ty = nx;
      return {
        ax: this.x - tx * this.size,
        ay: this.y - ty * this.size,
        bx: this.x + tx * this.size,
        by: this.y + ty * this.size,
        nx,
        ny
      };
    }

    rotateBy(deltaDeg) {
      this.rotation = normalizeDeg(this.rotation + deltaDeg);
    }

    update(dt) {
      const delta = shortestAngleDelta(this.visualRotation, this.rotation);
      if (Math.abs(delta) < 0.25) {
        this.visualRotation = this.rotation;
      } else {
        this.visualRotation = normalizeDeg(this.visualRotation + delta * Math.min(1, dt * 16));
      }

      const targetDeploy = this.active ? 1 : 0;
      this.deployAnim = lerp(this.deployAnim, targetDeploy, Math.min(1, dt * 10));
      this.pulsePhase += dt * 3;
      if (this.lockFlash > 0) this.lockFlash = Math.max(0, this.lockFlash - dt * 2.5);
    }

    containsPoint(px, py) {
      return Math.hypot(px - this.x, py - this.y) <= this.size + 14;
    }

    render(ctx, isSelected, isHovered, effectsEnabled) {
      ctx.save();
      ctx.translate(this.x, this.y);

      // Floor socket mounting plate
      ctx.beginPath();
      ctx.arc(0, 0, this.size + 6, 0, Math.PI * 2);
      ctx.fillStyle = '#0c111a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.switchLocked
        ? 'rgba(255, 165, 52, 0.4)'
        : (this.isSplitter ? 'rgba(56, 232, 255, 0.35)' : 'rgba(130, 154, 188, 0.28)');
      ctx.stroke();

      // Compass tick marks (every 45°) on socket ring
      for (let a = 0; a < 360; a += 45) {
        const r = a * DEG_TO_RAD;
        const rIn = this.size + 1;
        const rOut = this.size + 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(r) * rIn, Math.sin(r) * rIn);
        ctx.lineTo(Math.cos(r) * rOut, Math.sin(r) * rOut);
        ctx.strokeStyle = 'rgba(149, 165, 189, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Selection / Hover reticle
      if (isSelected || isHovered || this.lockFlash > 0) {
        const ringColor = this.lockFlash > 0
          ? '#ff5f40'
          : (isSelected ? '#38e8ff' : 'rgba(255, 224, 128, 0.85)');
        ctx.save();
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        if (effectsEnabled) {
          ctx.shadowBlur = 14;
          ctx.shadowColor = ringColor;
        }
        ctx.beginPath();
        ctx.arc(0, 0, this.size + 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // If inactive/retracted into floor
      if (!this.active && this.deployAnim < 0.2) {
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#141a24';
        ctx.fill();
        ctx.strokeStyle = '#334157';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#6f829e';
        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('OFFLINE', 0, 0);
        ctx.restore();
        return;
      }

      // Apply visual rotation + deploy scale
      ctx.scale(0.35 + 0.65 * this.deployAnim, 0.35 + 0.65 * this.deployAnim);
      ctx.rotate(this.visualRotation * DEG_TO_RAD);

      const s = this.size;

      // Armored backing chassis (facing -X in local frame, reflective front faces +X!)
      ctx.beginPath();
      ctx.moveTo(-4, -s);
      ctx.lineTo(-15, -s + 9);
      ctx.lineTo(-15, s - 9);
      ctx.lineTo(-4, s);
      ctx.closePath();
      const backGrad = ctx.createLinearGradient(-16, 0, 0, 0);
      backGrad.addColorStop(0, '#18202c');
      backGrad.addColorStop(1, '#364459');
      ctx.fillStyle = backGrad;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = this.switchLocked ? '#ff9d3b' : '#556884';
      ctx.stroke();

      // Cooling ribs on armored back
      ctx.strokeStyle = 'rgba(255, 130, 50, 0.35)';
      ctx.lineWidth = 2;
      for (let ry = -s + 14; ry <= s - 14; ry += 11) {
        ctx.beginPath();
        ctx.moveTo(-14, ry);
        ctx.lineTo(-7, ry);
        ctx.stroke();
      }

      // Parabolic reflective dish (concave curve opening toward +X normal!)
      ctx.save();
      if (effectsEnabled && this.litThisFrame) {
        ctx.shadowBlur = 18;
        ctx.shadowColor = this.isSplitter ? '#6ff5ff' : '#ffd86b';
      }

      if (this.isSplitter) {
        // Crystal prismatic half-silvered parabolic lens
        ctx.beginPath();
        ctx.moveTo(2, -s);
        ctx.quadraticCurveTo(-5, 0, 2, s);
        ctx.lineTo(8, s - 3);
        ctx.quadraticCurveTo(2, 0, 8, -s + 3);
        ctx.closePath();
        const prismGrad = ctx.createLinearGradient(0, -s, 0, s);
        prismGrad.addColorStop(0, 'rgba(90, 240, 255, 0.85)');
        prismGrad.addColorStop(0.5, 'rgba(255, 248, 210, 0.95)');
        prismGrad.addColorStop(1, 'rgba(90, 240, 255, 0.85)');
        ctx.fillStyle = prismGrad;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#b6fbff';
        ctx.stroke();
      } else {
        // Polished parabolic metallic mirror surface
        ctx.beginPath();
        ctx.moveTo(2, -s);
        ctx.quadraticCurveTo(-4, 0, 2, s);
        ctx.lineTo(-4, s);
        ctx.lineTo(-4, -s);
        ctx.closePath();
        const mirrorGrad = ctx.createLinearGradient(0, -s, 0, s);
        mirrorGrad.addColorStop(0, '#85d9ff');
        mirrorGrad.addColorStop(0.5, this.litThisFrame ? '#fffbe2' : '#eefaff');
        mirrorGrad.addColorStop(1, '#68b9e8');
        ctx.fillStyle = mirrorGrad;
        ctx.fill();

        // Bright specular front edge
        ctx.beginPath();
        ctx.moveTo(2, -s);
        ctx.quadraticCurveTo(-4, 0, 2, s);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = this.litThisFrame ? '#fffbe6' : '#8bf2ff';
        ctx.stroke();
      }
      ctx.restore();

      // Normal reflection-direction chevron indicator (+X)
      ctx.beginPath();
      ctx.moveTo(11, -5);
      ctx.lineTo(17, 0);
      ctx.lineTo(11, 5);
      ctx.strokeStyle = this.isSplitter ? '#72f4ff' : (this.litThisFrame ? '#ffe680' : 'rgba(56, 232, 255, 0.8)');
      ctx.lineWidth = 2;
      ctx.stroke();

      // Center mechanical pivot hub
      ctx.beginPath();
      ctx.arc(-2, 0, 7, 0, Math.PI * 2);
      ctx.fillStyle = this.switchLocked ? '#332010' : '#1b2434';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.switchLocked
        ? '#ffaa33'
        : (this.coupledTargets.length > 0 ? '#bd7cff' : '#38e8ff');
      ctx.stroke();

      ctx.restore();

      // Badge label (Angle when hovered/selected, or role badge)
      if (isSelected || isHovered) {
        ctx.save();
        ctx.fillStyle = 'rgba(10, 15, 24, 0.9)';
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.6)';
        ctx.lineWidth = 1;
        const badgeText = `${this.id} · ${this.rotation}°` +
          (this.isSplitter ? ' [SPLIT]' : '') +
          (this.switchLocked ? ' [SWITCH]' : '') +
          (this.coupledTargets.length > 0 ? ' [GEAR]' : '');
        ctx.font = 'bold 11px Consolas, monospace';
        const tw = ctx.measureText(badgeText).width + 14;
        const bx = clamp(this.x - tw / 2, 8, LOGICAL_WIDTH - tw - 8);
        const by = this.y - this.size - 32 < 8 ? this.y + this.size + 14 : this.y - this.size - 32;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 20, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8f7ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + tw / 2, by + 10);
        ctx.restore();
      }
    }
  }

  class Switch {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x;
      this.y = cfg.y;
      this.radius = cfg.radius || 24;
      this.isOn = Boolean(cfg.isOn);
      this.label = cfg.label || cfg.id;
      this.timedDuration = cfg.timedDuration || 0; // >0 means timed switch
      this.timeRemaining = 0;
      this.leverAnim = this.isOn ? 1 : 0;

      // Actions
      this.rotateMirrors = cfg.rotateMirrors || [];     // Array of { id, delta } rotated on every activation
      this.toggleMirrorsActive = cfg.toggleMirrorsActive || []; // Mirror IDs whose .active follows isOn (or inverted)
      this.toggleGates = cfg.toggleGates || [];         // Gate IDs opened/toggled with switch
      this.toggleHazards = cfg.toggleHazards || [];     // Slag IDs toggled with switch
    }

    containsPoint(px, py) {
      return Math.hypot(px - this.x, py - this.y) <= this.radius + 10;
    }

    update(dt, onTimerExpire) {
      const target = this.isOn ? 1 : 0;
      this.leverAnim = lerp(this.leverAnim, target, Math.min(1, dt * 14));

      if (this.timedDuration > 0 && this.isOn) {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.timeRemaining = 0;
          this.isOn = false;
          if (onTimerExpire) onTimerExpire(this);
        }
      }
    }

    render(ctx, isSelected, isHovered, effectsEnabled) {
      ctx.save();
      ctx.translate(this.x, this.y);

      // Selection / Hover glow ring
      if (isSelected || isHovered) {
        ctx.save();
        ctx.strokeStyle = isSelected ? '#38e8ff' : '#ffd86b';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        if (effectsEnabled) {
          ctx.shadowBlur = 12;
          ctx.shadowColor = ctx.strokeStyle;
        }
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Base industrial console housing
      ctx.beginPath();
      ctx.roundRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2, 8);
      const baseGrad = ctx.createLinearGradient(-this.radius, -this.radius, this.radius, this.radius);
      baseGrad.addColorStop(0, '#263142');
      baseGrad.addColorStop(1, '#121823');
      ctx.fillStyle = baseGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.isOn ? '#38ffbf' : '#70303b';
      ctx.stroke();

      // Status LED halo
      const ledColor = this.isOn ? '#2cf5a3' : '#ff3d4d';
      ctx.save();
      if (effectsEnabled) {
        ctx.shadowBlur = this.isOn ? 18 : 10;
        ctx.shadowColor = ledColor;
      }
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = this.isOn ? 'rgba(44, 245, 163, 0.25)' : 'rgba(255, 61, 77, 0.18)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ledColor;
      ctx.stroke();

      // Animated breaker toggle core
      const knobOffset = lerp(-5, 5, this.leverAnim);
      ctx.beginPath();
      ctx.arc(knobOffset, 0, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = ledColor;
      ctx.fill();
      ctx.restore();

      // Timed switch countdown ring
      if (this.timedDuration > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 175, 50, 0.2)';
        ctx.lineWidth = 3;
        ctx.stroke();

        if (this.isOn && this.timeRemaining > 0) {
          const pct = clamp(this.timeRemaining / this.timedDuration, 0, 1);
          ctx.beginPath();
          ctx.arc(0, 0, this.radius + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.strokeStyle = pct < 0.3 ? '#ff5738' : '#38e8ff';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
      }

      // Label plate beneath switch
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.isOn ? '#99ffd9' : '#d6a4aa';
      const stateStr = this.timedDuration > 0 && this.isOn
        ? `${this.label} (${this.timeRemaining.toFixed(1)}s)`
        : `${this.label} · ${this.isOn ? 'ON' : 'OFF'}`;
      ctx.fillText(stateStr, 0, this.radius + 16);

      ctx.restore();
    }
  }

  class Receiver {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x;
      this.y = cfg.y;
      this.radius = cfg.radius || 28;
      this.charge = 0; // 0 to 1
      this.active = false;
      this.wasActive = false;
      this.spinAngle = 0;
      this.flareAnim = 0;
    }

    update(dt, audio, particles, effectsEnabled) {
      this.wasActive = this.active;
      if (this.active) {
        const prevCharge = this.charge;
        this.charge = Math.min(1, this.charge + dt / 0.52);
        this.spinAngle += dt * (2.5 + 4.5 * this.charge);
        if (prevCharge < 0.05 && this.charge >= 0.05) {
          this.flareAnim = 1;
          audio.playReceiverHit();
          if (effectsEnabled) {
            particles.spawnRing(this.x, this.y, 64, '#ffe980', 0.42);
            particles.spawnBurst(this.x, this.y, 14, '#ffe980', 40, 140, 0.55, 2.8);
          }
        }
        if (prevCharge < 1 && this.charge >= 1 && effectsEnabled) {
          this.flareAnim = 1;
          particles.spawnRing(this.x, this.y, 84, '#2cf5a3', 0.55);
          particles.spawnBurst(this.x, this.y, 20, '#ffffff', 60, 190, 0.65, 3);
        }
      } else {
        this.charge = Math.max(0, this.charge - dt * 1.45);
        this.spinAngle += dt * 0.6;
      }
      if (this.flareAnim > 0) {
        this.flareAnim = Math.max(0, this.flareAnim - dt * 2.2);
      }
    }

    render(ctx, effectsEnabled, isCoreSequence) {
      ctx.save();
      ctx.translate(this.x, this.y);

      const powered = this.charge >= 0.99;
      const glowColor = powered ? '#fff3a8' : (this.active ? '#ffba3b' : '#38e8ff');

      // Expanding activation shockwave ring
      if (this.flareAnim > 0) {
        ctx.save();
        ctx.globalAlpha = this.flareAnim * 0.8;
        ctx.strokeStyle = '#ffe982';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + (1 - this.flareAnim) * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Outer industrial collector cradle
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
      ctx.fillStyle = '#0d131d';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = powered ? '#ffe57f' : '#32445e';
      ctx.stroke();

      // Rotating collector turbine arcs
      ctx.save();
      ctx.rotate(this.spinAngle);
      ctx.strokeStyle = this.active || powered ? '#ffc94d' : 'rgba(56, 232, 255, 0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius - 4, start, start + 1.15);
        ctx.stroke();
      }
      ctx.restore();

      // Inner glowing solar core
      ctx.save();
      if (effectsEnabled && (this.active || powered || isCoreSequence)) {
        ctx.shadowBlur = powered ? 28 : 16;
        ctx.shadowColor = glowColor;
      }
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius - 9);
      if (powered || isCoreSequence) {
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.5, '#ffe785');
        coreGrad.addColorStop(1, '#ff7b1c');
      } else if (this.active) {
        coreGrad.addColorStop(0, '#fff7cc');
        coreGrad.addColorStop(0.6, '#ffaa2b');
        coreGrad.addColorStop(1, '#662b08');
      } else {
        coreGrad.addColorStop(0, '#5beeff');
        coreGrad.addColorStop(0.6, '#145a73');
        coreGrad.addColorStop(1, '#091826');
      }
      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 9, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.restore();

      // Charge progress ring
      if (this.charge > 0.01) {
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.charge);
        ctx.strokeStyle = powered ? '#2cf5a3' : '#ffe375';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }

      // Label
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = powered ? '#fff3a8' : '#8da5c4';
      const pct = Math.round(this.charge * 100);
      ctx.fillText(`${this.id} ${pct}%`, 0, this.radius + 22);

      ctx.restore();
    }
  }

  class SlagHazard {
    constructor(cfg) {
      this.id = cfg.id;
      this.x = cfg.x;
      this.y = cfg.y;
      this.baseX = cfg.x;
      this.baseY = cfg.y;
      this.w = cfg.w || 92;
      this.h = cfg.h || 56;
      this.shape = cfg.shape || 'rect';
      this.mode = cfg.mode || 'static'; // 'static' | 'moving' | 'timed' | 'switch'
      this.active = cfg.active !== undefined ? cfg.active : true;
      this.hitThisFrame = false;
      this.animTime = cfg.phaseOffset || 0;

      // Moving parameters
      this.endX = cfg.endX !== undefined ? cfg.endX : cfg.x;
      this.endY = cfg.endY !== undefined ? cfg.endY : cfg.y;
      this.movePeriod = cfg.movePeriod || 5.2;

      // Timed parameters
      this.dormantDuration = cfg.dormantDuration || 4.0;
      this.activeDuration = cfg.activeDuration || 2.4;
      this.isPreWarning = false;
    }

    update(dt, particles, effectsEnabled) {
      this.animTime += dt;

      if (this.mode === 'moving') {
        const cycle = (Math.sin((this.animTime / this.movePeriod) * Math.PI * 2 - Math.PI / 2) + 1) * 0.5;
        this.x = lerp(this.baseX, this.endX, cycle);
        this.y = lerp(this.baseY, this.endY, cycle);
      } else if (this.mode === 'timed') {
        const total = this.dormantDuration + this.activeDuration;
        const t = this.animTime % total;
        this.active = t >= this.dormantDuration;
        this.isPreWarning = !this.active && t >= this.dormantDuration - 1.25;
      }

      if (this.active && effectsEnabled && Math.random() < 0.14) {
        particles.spawn(
          this.x + (Math.random() - 0.5) * this.w * 0.75,
          this.y + (Math.random() - 0.5) * this.h * 0.75,
          (Math.random() - 0.5) * 14,
          -14 - Math.random() * 24,
          0.6 + Math.random() * 0.6,
          1.8 + Math.random() * 1.6,
          Math.random() > 0.4 ? '#ff6a1a' : '#ffbe44',
          true
        );
      }
    }

    intersectRay(ox, oy, dx, dy) {
      if (!this.active) return null;
      return intersectRayRect(ox, oy, dx, dy, this.x, this.y, this.w, this.h);
    }

    render(ctx, effectsEnabled) {
      ctx.save();

      // Draw rail track for moving slag
      if (this.mode === 'moving') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 130, 52, 0.24)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.baseX, this.baseY);
        ctx.lineTo(this.endX, this.endY);
        ctx.stroke();

        ctx.strokeStyle = '#ff8833';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(this.baseX, this.baseY);
        ctx.lineTo(this.endX, this.endY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.translate(this.x, this.y);
      const hw = this.w / 2;
      const hh = this.h / 2;

      if (!this.active) {
        // Dormant / Vented Slag Grate (SAFE)
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, this.w, this.h, 8);
        ctx.fillStyle = this.isPreWarning ? 'rgba(72, 30, 16, 0.75)' : 'rgba(14, 20, 30, 0.78)';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = this.isPreWarning ? '#ff9933' : 'rgba(92, 120, 152, 0.42)';
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Grate lines
        ctx.strokeStyle = 'rgba(70, 92, 122, 0.35)';
        ctx.lineWidth = 2;
        for (let gx = -hw + 12; gx < hw - 8; gx += 14) {
          ctx.beginPath();
          ctx.moveTo(gx, -hh + 6);
          ctx.lineTo(gx, hh - 6);
          ctx.stroke();
        }

        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.isPreWarning ? '#ffb65c' : '#6f8ea8';
        ctx.fillText(this.isPreWarning ? 'HEATING...' : 'VENTED · SAFE', 0, 0);
        ctx.restore();
        return;
      }

      // Active Cooling Slag Crust (Molten glow underneath + cracked dark obsidian crust)
      const pulse = 0.78 + 0.22 * Math.sin(this.animTime * 4.2);

      if (effectsEnabled) {
        ctx.shadowBlur = this.hitThisFrame ? 26 : 16;
        ctx.shadowColor = this.hitThisFrame ? '#ff3c24' : '#ff6f1c';
      }

      // Molten pool bed
      const glowGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(hw, hh) * 1.1);
      glowGrad.addColorStop(0, `rgba(255, 196, 66, ${0.85 * pulse})`);
      glowGrad.addColorStop(0.55, `rgba(255, 86, 18, ${0.88 * pulse})`);
      glowGrad.addColorStop(1, 'rgba(65, 16, 6, 0.95)');

      ctx.beginPath();
      ctx.roundRect(-hw, -hh, this.w, this.h, 8);
      ctx.fillStyle = glowGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.hitThisFrame ? '#ff4433' : '#ff9436';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Dark cooled basalt crust islands over glowing magma fissures
      ctx.fillStyle = '#1b1619';
      const pad = 6;
      const chunks = [
        [-hw + pad, -hh + pad, hw - 8, hh - 7],
        [4, -hh + pad, hw - pad - 4, hh - 9],
        [-hw + pad, 3, hw - 10, hh - pad - 3],
        [3, 4, hw - pad - 3, hh - pad - 4]
      ];
      for (const [cx, cy, cw, ch] of chunks) {
        if (cw > 6 && ch > 6) {
          ctx.beginPath();
          ctx.roundRect(cx, cy, cw, ch, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 130, 40, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Warning label
      ctx.font = 'bold 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd9a8';
      ctx.fillText('SLAG CRUST', 0, 0);

      // Subtle rising heat haze distortion shimmer
      if (effectsEnabled) {
        ctx.strokeStyle = 'rgba(255, 168, 76, 0.14)';
        ctx.lineWidth = 2;
        for (let w = 0; w < 2; w++) {
          const offsetY = -hh - 6 - ((this.animTime * 22 + w * 14) % 24);
          const alpha = clamp(1 - (-offsetY - hh - 6) / 24, 0, 1) * 0.25;
          ctx.strokeStyle = `rgba(255, 165, 68, ${alpha})`;
          ctx.beginPath();
          for (let px = -hw + 8; px <= hw - 8; px += 8) {
            const wy = offsetY + Math.sin(px * 0.18 + this.animTime * 6 + w) * 2.5;
            if (px === -hw + 8) ctx.moveTo(px, wy);
            else ctx.lineTo(px, wy);
          }
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  class LightBeam {
    constructor() {
      this.segments = [];
      this.pulseTime = 0;
    }

    /**
     * Traces all beams from emitters through mirrors, splitters, gates, walls,
     * moving obstacles, receivers, and slag hazards.
     */
    trace(levelState, dt) {
      this.pulseTime += dt;
      this.segments.length = 0;

      // Reset per-frame lit flags
      for (const m of levelState.mirrors) m.litThisFrame = false;
      for (const r of levelState.receivers) r.active = false;
      for (const s of levelState.slags) s.hitThisFrame = false;

      const queue = [];
      for (const em of levelState.emitters) {
        if (!em.enabled) continue;
        const rad = em.angle * DEG_TO_RAD;
        queue.push({
          ox: em.x + Math.cos(rad) * 20,
          oy: em.y + Math.sin(rad) * 20,
          dx: Math.cos(rad),
          dy: Math.sin(rad),
          depth: 0
        });
      }

      const maxBounces = 24;
      const maxSegments = 48;

      while (queue.length > 0 && this.segments.length < maxSegments) {
        const ray = queue.shift();
        if (ray.depth > maxBounces) continue;

        let closest = null;

        const consider = (hit, kind, obj) => {
          if (!hit) return;
          if (!closest || hit.t < closest.t) {
            closest = { ...hit, kind, obj };
          }
        };

        // 1. Canvas boundaries
        const boundHit = this.intersectBounds(ray.ox, ray.oy, ray.dx, ray.dy);
        consider(boundHit, 'wall', null);

        // 2. Static foundry walls
        for (const w of levelState.walls) {
          if (w.shape === 'circle') {
            consider(intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, w.x, w.y, w.radius), 'wall', w);
          } else {
            consider(intersectRayRect(ray.ox, ray.oy, ray.dx, ray.dy, w.x, w.y, w.w, w.h), 'wall', w);
          }
        }

        // 3. Closed blast gates
        for (const g of levelState.gates) {
          if (!g.open) {
            consider(intersectRayRect(ray.ox, ray.oy, ray.dx, ray.dy, g.x, g.y, g.w, g.h), 'gate', g);
          }
        }

        // 4. Moving obstacles
        for (const obs of levelState.obstacles) {
          consider(intersectRayRect(ray.ox, ray.oy, ray.dx, ray.dy, obs.x, obs.y, obs.w, obs.h), 'obstacle', obs);
        }

        // 5. Active slag crusts
        for (const slag of levelState.slags) {
          consider(slag.intersectRay(ray.ox, ray.oy, ray.dx, ray.dy), 'slag', slag);
        }

        // 6. Solar receivers
        for (const rec of levelState.receivers) {
          consider(intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, rec.x, rec.y, rec.radius), 'receiver', rec);
        }

        // 7. Emitters (housing absorbs stray beams)
        for (const em of levelState.emitters) {
          consider(intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, em.x, em.y, 20), 'emitter', em);
        }

        // 8. Active mirrors
        for (const m of levelState.mirrors) {
          if (!m.active) continue;
          const seg = m.getSegment();
          const dot = ray.dx * seg.nx + ray.dy * seg.ny;
          // Grazing edge-on pass-through
          if (Math.abs(dot) < 0.015) continue;
          const hit = intersectRaySegment(ray.ox, ray.oy, ray.dx, ray.dy, seg.ax, seg.ay, seg.bx, seg.by);
          if (hit) {
            consider({ ...hit, nx: seg.nx, ny: seg.ny, dot }, 'mirror', m);
          }
        }

        if (!closest) continue;

        this.segments.push({
          x1: ray.ox,
          y1: ray.oy,
          x2: closest.x,
          y2: closest.y,
          hitKind: closest.kind
        });

        if (closest.kind === 'receiver') {
          closest.obj.active = true;
        } else if (closest.kind === 'slag') {
          closest.obj.hitThisFrame = true;
        } else if (closest.kind === 'mirror') {
          const mirror = closest.obj;
          if (closest.dot < -0.015) {
            // Hit reflective front surface
            mirror.litThisFrame = true;
            const dDotN = ray.dx * closest.nx + ray.dy * closest.ny;
            let rx = ray.dx - 2 * dDotN * closest.nx;
            let ry = ray.dy - 2 * dDotN * closest.ny;
            // Clean near-zero floating point drift
            if (Math.abs(rx) < 1e-6) rx = 0;
            if (Math.abs(ry) < 1e-6) ry = 0;
            const rLen = Math.hypot(rx, ry) || 1;
            queue.push({
              ox: closest.x,
              oy: closest.y,
              dx: rx / rLen,
              dy: ry / rLen,
              depth: ray.depth + 1
            });

            // Crystal Splitter also transmits straight through
            if (mirror.isSplitter) {
              queue.push({
                ox: closest.x,
                oy: closest.y,
                dx: ray.dx,
                dy: ray.dy,
                depth: ray.depth + 1
              });
            }
          }
          // If dot > 0.015, beam hit armored back housing and stops cleanly
        }
      }
    }

    intersectBounds(ox, oy, dx, dy) {
      let bestT = Infinity;
      const check = (t) => {
        if (t > 2.0 && t < bestT) bestT = t;
      };
      if (dx > 1e-7) check((LOGICAL_WIDTH - ox) / dx);
      if (dx < -1e-7) check((0 - ox) / dx);
      if (dy > 1e-7) check((LOGICAL_HEIGHT - oy) / dy);
      if (dy < -1e-7) check((0 - oy) / dy);
      if (!Number.isFinite(bestT)) return null;
      return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT };
    }

    render(ctx, effectsEnabled, isCoreSequence) {
      if (this.segments.length === 0) return;

      const pulse = 1 + 0.14 * Math.sin(this.pulseTime * 9);
      const boost = isCoreSequence ? 1.65 : 1;

      ctx.save();
      ctx.lineCap = 'round';

      // Pass 1: Soft outer golden-amber glow
      for (const seg of this.segments) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.strokeStyle = isCoreSequence
          ? 'rgba(255, 224, 110, 0.36)'
          : 'rgba(255, 175, 55, 0.26)';
        ctx.lineWidth = 15 * pulse * boost;
        ctx.stroke();
      }

      // Pass 2: Bright golden beam body
      for (const seg of this.segments) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        if (effectsEnabled) {
          ctx.shadowBlur = 14 * boost;
          ctx.shadowColor = '#ffd257';
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.strokeStyle = '#ffdb6e';
        ctx.lineWidth = 6 * pulse * boost;
        ctx.stroke();
      }

      // Pass 3: Blinding golden-white inner core + traveling photon motes
      ctx.shadowBlur = 0;
      for (const seg of this.segments) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.strokeStyle = '#fffdf0';
        ctx.lineWidth = 2.5 * boost;
        ctx.stroke();

        // Animated photon motes moving forward along the beam
        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const len = Math.hypot(dx, dy);
        if (len > 16) {
          const spacing = 46;
          const offset = (this.pulseTime * 150) % spacing;
          ctx.fillStyle = '#ffffff';
          for (let d = offset; d < len; d += spacing) {
            const px = seg.x1 + (dx / len) * d;
            const py = seg.y1 + (dy / len) * d;
            ctx.beginPath();
            ctx.arc(px, py, 2.2 * boost, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // End impact flare
        const flareColor = seg.hitKind === 'slag'
          ? '#ff5130'
          : (seg.hitKind === 'receiver' ? '#fffbe2' : '#ffcf64');
        ctx.beginPath();
        ctx.arc(seg.x2, seg.y2, seg.hitKind === 'slag' ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = flareColor;
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ==================== 5. PLAYER STATE ====================
  class Player {
    constructor() {
      this.reset(3);
    }

    reset(maxLives = 3) {
      this.maxLives = maxLives;
      this.lives = maxLives;
      this.moves = 0;
      this.elapsedTime = 0;
      this.selectedObjectIndex = 0;
      this.slagContactTime = 0;
      this.slagGraceCooldown = 0;
    }
  }

  // ==================== 6. LEVEL MANAGER (ALL 5 HAND-CRAFTED LEVELS) ====================
  class LevelManager {
    constructor() {
      this.levels = [
        this.buildLevel1(),
        this.buildLevel2(),
        this.buildLevel3(),
        this.buildLevel4(),
        this.buildLevel5()
      ];
    }

    getLevelMeta(index) {
      return this.levels[index];
    }

    getCount() {
      return this.levels.length;
    }

    instantiateLevel(index) {
      const def = this.levels[index];
      return {
        id: def.id,
        name: def.name,
        difficulty: def.difficulty,
        diffClass: def.diffClass,
        description: def.description,
        hint: def.hint,
        maxLives: def.maxLives,
        parMoves: def.parMoves,
        parTime: def.parTime,
        hasCentralCore: Boolean(def.hasCentralCore),
        emitters: def.emitters.map((e) => ({ ...e })),
        mirrors: def.mirrors.map((m) => new Mirror(m)),
        switches: def.switches.map((s) => new Switch(s)),
        receivers: def.receivers.map((r) => new Receiver(r)),
        slags: def.slags.map((s) => new SlagHazard(s)),
        walls: def.walls.map((w) => ({ ...w })),
        gates: def.gates.map((g) => ({ ...g, openAnim: g.open ? 1 : 0 })),
        obstacles: def.obstacles.map((o) => ({
          ...o,
          baseX: o.x,
          baseY: o.y,
          animTime: o.phaseOffset || 0
        })),
        decorPipes: def.decorPipes ? def.decorPipes.map((p) => ({ ...p })) : []
      };
    }

    // LEVEL 1 — FIRST IGNITION (Easy | Tutorial)
    buildLevel1() {
      return {
        id: 1,
        name: 'FIRST IGNITION',
        difficulty: 'Easy',
        diffClass: 'diff-easy',
        description: 'Tutorial sector. Align the parabolic reflector to ignite the solar receiver.',
        hint: 'Click the mirror (or press SPACE) twice to aim the reflected sunbeam UP into Receiver R1.',
        maxLives: 3,
        parMoves: 2,
        parTime: 15,
        emitters: [
          { id: 'E1', x: 240, y: 440, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 680, y: 440, rotation: 135, kind: 'standard', size: 42 }
        ],
        switches: [],
        receivers: [
          { id: 'R1', x: 680, y: 170, radius: 30 }
        ],
        slags: [],
        walls: [
          { x: 680, y: 635, w: 170, h: 32, label: 'BAFFLE' },
          { x: 450, y: 210, w: 90, h: 46 },
          { x: 930, y: 440, w: 80, h: 120 }
        ],
        gates: [],
        obstacles: [],
        decorPipes: [
          { x1: 60, y1: 120, x2: 1220, y2: 120 },
          { x1: 60, y1: 600, x2: 1220, y2: 600 }
        ]
      };
    }

    // LEVEL 2 — ROTATING FORGE (Easy | Switches + Actuator Mirror + First Slag)
    buildLevel2() {
      return {
        id: 2,
        name: 'ROTATING FORGE',
        difficulty: 'Easy',
        diffClass: 'diff-easy',
        description: 'Actuator switches drive locked mirror mounts. Route clear of the overhead slag vat.',
        hint: 'Use Switch SW1 to rotate locked Mirror M2 to 45°, then aim Mirror M1 UP to hit R1.',
        maxLives: 3,
        parMoves: 3,
        parTime: 25,
        emitters: [
          { id: 'E1', x: 160, y: 500, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 480, y: 500, rotation: 135, kind: 'standard', size: 38 },
          { id: 'M2', x: 480, y: 220, rotation: 0, kind: 'switchLocked', controlledBySwitch: 'SW1', size: 38 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'SW1',
            x: 800,
            y: 480,
            isOn: false,
            rotateMirrors: [{ id: 'M2', delta: 45 }]
          }
        ],
        receivers: [
          { id: 'R1', x: 1020, y: 220, radius: 30 }
        ],
        slags: [
          { id: 'S1', x: 480, y: 105, w: 120, h: 60, mode: 'static', active: true }
        ],
        walls: [
          { x: 480, y: 635, w: 160, h: 30, label: 'BAFFLE' },
          { x: 760, y: 345, w: 130, h: 42 }
        ],
        gates: [],
        obstacles: [],
        decorPipes: [
          { x1: 80, y1: 350, x2: 1200, y2: 350 }
        ]
      };
    }

    // LEVEL 3 — SLAG CIRCUIT (Medium | Splitter + 2 Switches + 2 Receivers + Moving Slag)
    buildLevel3() {
      return {
        id: 3,
        name: 'SLAG CIRCUIT',
        difficulty: 'Medium',
        diffClass: 'diff-medium',
        description: 'Split the sunbeam across twin foundry branches and time the blast gate past moving slag.',
        hint: 'Aim Splitter M1 to 225°, solve M2 (via SW2) + M3 for R2, then open Gate G1 (SW1) when moving slag is clear!',
        maxLives: 3,
        parMoves: 7,
        parTime: 45,
        emitters: [
          { id: 'E1', x: 140, y: 360, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 480, y: 360, rotation: 135, kind: 'splitter', isSplitter: true, size: 38 },
          { id: 'M2', x: 480, y: 170, rotation: 315, kind: 'switchLocked', controlledBySwitch: 'SW2', size: 38 },
          { id: 'M3', x: 860, y: 170, rotation: 45, kind: 'standard', size: 38 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'GATE',
            x: 640,
            y: 520,
            isOn: false,
            toggleGates: ['G1']
          },
          {
            id: 'SW2',
            label: 'ROTOR',
            x: 260,
            y: 520,
            isOn: false,
            rotateMirrors: [{ id: 'M2', delta: 45 }]
          }
        ],
        receivers: [
          { id: 'R1', x: 1120, y: 360, radius: 28 },
          { id: 'R2', x: 860, y: 550, radius: 28 }
        ],
        slags: [
          { id: 'S_MOVE', x: 980, y: 220, endX: 980, endY: 500, w: 84, h: 66, mode: 'moving', movePeriod: 5.2, active: true },
          { id: 'S1', x: 285, y: 170, w: 98, h: 52, mode: 'static', active: true },
          { id: 'S2', x: 1050, y: 170, w: 98, h: 52, mode: 'static', active: true }
        ],
        walls: [
          { x: 480, y: 585, w: 140, h: 30, label: 'BAFFLE' },
          { x: 480, y: 78, w: 120, h: 28 },
          { x: 860, y: 78, w: 120, h: 28 }
        ],
        gates: [
          { id: 'G1', x: 640, y: 360, w: 28, h: 90, open: false }
        ],
        obstacles: []
      };
    }

    // LEVEL 4 — FURNACE NETWORK (Medium-Hard | Coupled Mirrors + 3 Switches + 3 Receivers + Multiple Paths)
    buildLevel4() {
      return {
        id: 4,
        name: 'FURNACE NETWORK',
        difficulty: 'Medium-Hard',
        diffClass: 'diff-medhard',
        description: 'Gear-coupled mirrors cascade together. Plan your rotation order and pick your route around timed slag.',
        hint: 'Gear cascade: M1 turns M3, M3 turns M4. Align M1->M3 first! Use SW2 to vent slag, SW1 for R1, and either M4 (timed) or M5 splitter (bypass) + SW3 for R2 & R3.',
        maxLives: 3,
        parMoves: 8,
        parTime: 65,
        emitters: [
          { id: 'E1', x: 115, y: 180, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 360, y: 180, rotation: 45, kind: 'standard', coupledTargets: ['M3'], coupledDelta: 45, size: 36 },
          { id: 'M2', x: 360, y: 480, rotation: 270, kind: 'splitter', isSplitter: true, switchLocked: true, controlledBySwitch: 'SW1', size: 36 },
          { id: 'M3', x: 700, y: 480, rotation: 90, kind: 'splitter', isSplitter: true, coupledTargets: ['M4'], coupledDelta: 45, size: 36 },
          { id: 'M4', x: 700, y: 180, rotation: 315, kind: 'standard', size: 36 },
          { id: 'M5', x: 960, y: 480, rotation: 90, kind: 'splitter', isSplitter: true, size: 36 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'DIVERT',
            x: 205,
            y: 560,
            isOn: false,
            rotateMirrors: [{ id: 'M2', delta: 45 }],
            toggleGates: ['G1']
          },
          {
            id: 'SW2',
            label: 'VENT',
            x: 530,
            y: 615,
            isOn: false,
            toggleHazards: ['S_SW']
          },
          {
            id: 'SW3',
            label: 'GATE',
            x: 805,
            y: 615,
            isOn: false,
            toggleGates: ['G2']
          }
        ],
        receivers: [
          { id: 'R1', x: 360, y: 645, radius: 26 },
          { id: 'R2', x: 960, y: 180, radius: 26 },
          { id: 'R3', x: 1165, y: 480, radius: 26 }
        ],
        slags: [
          { id: 'S_SW', x: 530, y: 480, w: 96, h: 54, mode: 'switch', active: true },
          { id: 'S_TIMED', x: 830, y: 180, w: 94, h: 54, mode: 'timed', dormantDuration: 4.5, activeDuration: 2.3, active: false },
          { id: 'S_MOVE', x: 875, y: 345, endX: 875, endY: 605, w: 72, h: 56, mode: 'moving', movePeriod: 5.6, active: true }
        ],
        walls: [
          { x: 700, y: 78, w: 110, h: 28, label: 'BAFFLE' },
          { x: 120, y: 480, w: 30, h: 110, label: 'BAFFLE' },
          { x: 530, y: 315, w: 120, h: 48 }
        ],
        gates: [
          { id: 'G1', x: 360, y: 565, w: 86, h: 24, open: false },
          { id: 'G2', x: 800, y: 480, w: 24, h: 86, open: false }
        ],
        obstacles: []
      };
    }

    // LEVEL 5 — CRUCIBLE CORE (Hard | 7 Mirrors, 4 Switches incl Timed, 4 Receivers, Moving Obstacles, Core Finale!)
    buildLevel5() {
      return {
        id: 5,
        name: 'CRUCIBLE CORE',
        difficulty: 'Hard',
        diffClass: 'diff-hard',
        description: 'The central smelting core awaits equilibrium. Combine coupled gears, timed relays, moving pistons, and four solar pylons.',
        hint: 'Align M1 (135°), M2 (315°), M3 (225°), M5 (45°), M7 (225°). Toggle SW1 (vent + M4), SW2 (Gate G2), SW4 (deploy M6 -> 135°), then time Timed Switch SW3!',
        maxLives: 4,
        parMoves: 14,
        parTime: 100,
        hasCentralCore: true,
        emitters: [
          { id: 'E1', x: 95, y: 360, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 240, y: 360, rotation: 45, kind: 'splitter', isSplitter: true, size: 34 },
          { id: 'M2', x: 240, y: 580, rotation: 225, kind: 'standard', size: 34 },
          { id: 'M3', x: 480, y: 360, rotation: 135, kind: 'standard', coupledTargets: ['M5'], coupledDelta: 45, size: 34 },
          { id: 'M4', x: 560, y: 580, rotation: 90, kind: 'splitter', isSplitter: true, switchLocked: true, controlledBySwitch: 'SW1', size: 34 },
          { id: 'M5', x: 480, y: 225, rotation: 270, kind: 'splitter', isSplitter: true, size: 34 },
          { id: 'M6', x: 480, y: 125, rotation: 90, kind: 'standard', active: false, controlledBySwitch: 'SW4', size: 34 },
          { id: 'M7', x: 1060, y: 225, rotation: 135, kind: 'standard', size: 34 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'VENT+M4',
            x: 390,
            y: 660,
            isOn: false,
            rotateMirrors: [{ id: 'M4', delta: 45 }],
            toggleHazards: ['S_SW1']
          },
          {
            id: 'SW2',
            label: 'NORTH',
            x: 575,
            y: 295,
            isOn: false,
            toggleGates: ['G2']
          },
          {
            id: 'SW3',
            label: 'SURGE',
            x: 680,
            y: 660,
            isOn: false,
            timedDuration: 12.0,
            toggleGates: ['G1']
          },
          {
            id: 'SW4',
            label: 'DEPLOY',
            x: 615,
            y: 125,
            isOn: false,
            toggleMirrorsActive: ['M6']
          }
        ],
        receivers: [
          { id: 'R1', x: 170, y: 125, radius: 26 },
          { id: 'R2', x: 560, y: 662, radius: 25 },
          { id: 'R3', x: 1060, y: 110, radius: 26 },
          { id: 'R4', x: 1155, y: 580, radius: 26 }
        ],
        slags: [
          { id: 'S_SW1', x: 390, y: 580, w: 94, h: 48, mode: 'switch', active: true },
          { id: 'S_TIMED1', x: 325, y: 125, w: 96, h: 48, mode: 'timed', dormantDuration: 6.5, activeDuration: 2.2, active: false },
          { id: 'S_MOVE1', x: 925, y: 455, endX: 925, endY: 655, w: 72, h: 52, mode: 'moving', movePeriod: 6.2, active: true },
          { id: 'S_TRAP1', x: 1060, y: 395, w: 86, h: 56, mode: 'static', active: true },
          { id: 'S_TRAP2', x: 1185, y: 225, w: 76, h: 56, mode: 'static', active: true }
        ],
        walls: [
          { x: 640, y: 360, radius: 56, shape: 'circle', label: 'CORE' },
          { x: 105, y: 580, w: 28, h: 96, label: 'BAFFLE' },
          { x: 480, y: 472, w: 96, h: 28, label: 'BAFFLE' },
          { x: 480, y: 48, w: 110, h: 24, label: 'BAFFLE' }
        ],
        gates: [
          { id: 'G1', x: 680, y: 580, w: 24, h: 80, open: false },
          { id: 'G2', x: 575, y: 225, w: 24, h: 80, open: false }
        ],
        obstacles: [
          { id: 'OBS1', x: 790, y: 465, endX: 790, endY: 575, w: 34, h: 58, period: 5.4, phaseOffset: 0 },
          { id: 'OBS2', x: 790, y: 130, endX: 790, endY: 220, w: 34, h: 58, period: 5.8, phaseOffset: 1.5 }
        ]
      };
    }
  }

  // ==================== 7. UI MANAGER ====================
  class UIManager {
    constructor(storage, audio, levelManager) {
      this.storage = storage;
      this.audio = audio;
      this.levelManager = levelManager;

      this.screens = {
        [GAME_STATES.MENU]: document.getElementById('screen-menu'),
        [GAME_STATES.LEVEL_SELECT]: document.getElementById('screen-level-select'),
        [GAME_STATES.HOW_TO_PLAY]: document.getElementById('screen-how-to-play'),
        [GAME_STATES.SETTINGS]: document.getElementById('screen-settings'),
        [GAME_STATES.PLAYING]: document.getElementById('screen-game')
      };

      this.overlays = {
        [GAME_STATES.PAUSED]: document.getElementById('overlay-pause'),
        [GAME_STATES.LEVEL_COMPLETE]: document.getElementById('overlay-complete'),
        [GAME_STATES.GAME_OVER]: document.getElementById('overlay-gameover'),
        [GAME_STATES.FINAL_VICTORY]: document.getElementById('overlay-victory')
      };

      // HUD elements
      this.hudLevelNum = document.getElementById('hud-level-num');
      this.hudLevelName = document.getElementById('hud-level-name');
      this.hudLevelDiff = document.getElementById('hud-level-diff');
      this.hudEnergyPct = document.getElementById('hud-energy-pct');
      this.hudEnergyBar = document.getElementById('hud-energy-bar');
      this.hudReceiversCount = document.getElementById('hud-receivers-count');
      this.hudTime = document.getElementById('hud-time');
      this.hudMoves = document.getElementById('hud-moves');
      this.hudLives = document.getElementById('hud-lives');
      this.hudStatusStrip = document.getElementById('hud-status-strip');
      this.hudStatusText = document.getElementById('hud-status-text');

      this.focusedButtonIndex = 0;
    }

    showState(state) {
      const gameplayScreen = this.screens[GAME_STATES.PLAYING];
      const isGameOverlay = Boolean(this.overlays[state]);

      // Toggle main screens
      for (const [key, el] of Object.entries(this.screens)) {
        const shouldShow = key === state || (isGameOverlay && key === GAME_STATES.PLAYING);
        if (shouldShow) {
          el.hidden = false;
          requestAnimationFrame(() => el.classList.add('screen-active'));
        } else {
          el.classList.remove('screen-active');
          el.hidden = true;
        }
      }

      // Toggle modal overlays
      for (const [key, el] of Object.entries(this.overlays)) {
        el.hidden = key !== state;
      }

      if (state === GAME_STATES.MENU) {
        this.refreshMenuTelemetry();
      } else if (state === GAME_STATES.LEVEL_SELECT) {
        this.renderLevelSelect();
      } else if (state === GAME_STATES.SETTINGS) {
        this.refreshSettingsUI();
      }

      this.focusedButtonIndex = 0;
      this.updateButtonFocusVisuals(state);
    }

    refreshMenuTelemetry() {
      const unlocked = this.storage.data.unlockedLevel;
      const total = this.levelManager.getCount();
      const stars = this.storage.getTotalStars();
      document.getElementById('menu-progress-text').textContent = `${unlocked} / ${total} UNLOCKED`;
      document.getElementById('menu-stars-text').textContent = `${stars} / ${total * 3} ★`;
      document.getElementById('play-level-tag').textContent = `LVL ${unlocked}`;
    }

    renderLevelSelect(onSelectLevel) {
      const grid = document.getElementById('level-grid');
      if (onSelectLevel) this.onSelectLevelCallback = onSelectLevel;
      grid.innerHTML = '';

      for (let i = 0; i < this.levelManager.getCount(); i++) {
        const meta = this.levelManager.getLevelMeta(i);
        const unlocked = this.storage.isLevelUnlocked(meta.id);
        const rec = this.storage.getLevelRecord(meta.id);

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card' +
          (!unlocked ? ' is-locked' : '') +
          (rec ? ' is-completed' : '');
        card.disabled = !unlocked;
        card.setAttribute('data-level-index', String(i));

        const starsCount = rec ? rec.stars : 0;
        const starsHtml = [1, 2, 3].map((n) =>
          `<span class="${n <= starsCount ? 'lit' : ''}">★</span>`
        ).join('');

        const statusBadge = !unlocked
          ? '<span class="card-status-badge status-locked">&#128274; LOCKED</span>'
          : (rec
            ? '<span class="card-status-badge status-done">&#10003; COMPLETED</span>'
            : '<span class="card-status-badge status-unlocked">AVAILABLE</span>');

        const recordsHtml = rec
          ? `<div class="card-records"><span>BEST: ${rec.bestScore}</span><span>TIME: ${formatTime(rec.bestTime)}</span></div>`
          : `<div class="card-records"><span>${unlocked ? 'READY FOR IGNITION' : 'COMPLETE PREVIOUS LEVEL'}</span></div>`;

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num-tag">LEVEL ${meta.id}</span>
            <span class="diff-pill ${meta.diffClass}">${meta.difficulty}</span>
          </div>
          <div>
            <div class="level-card-name">${meta.name}</div>
            <p class="level-card-desc">${meta.description}</p>
          </div>
          ${recordsHtml}
          <div class="level-card-footer">
            <div class="card-stars">${starsHtml}</div>
            ${statusBadge}
          </div>
        `;

        if (unlocked && this.onSelectLevelCallback) {
          card.addEventListener('click', () => {
            this.audio.playClick();
            this.onSelectLevelCallback(i);
          });
        }

        grid.appendChild(card);
      }
    }

    refreshSettingsUI() {
      const s = this.storage.getSettings();
      this.applyToggleVisual('toggle-sound', s.sound);
      this.applyToggleVisual('toggle-music', s.music);
      this.applyToggleVisual('toggle-effects', s.effects);
      document.getElementById('btn-reset-progress').hidden = false;
      document.getElementById('reset-confirm-group').hidden = true;
      document.getElementById('settings-feedback').textContent = '';
    }

    applyToggleVisual(id, isOn) {
      const el = document.getElementById(id);
      el.classList.toggle('is-on', isOn);
      el.setAttribute('aria-checked', String(isOn));
      el.querySelector('.toggle-label').textContent = isOn ? 'ON' : 'OFF';
    }

    initHUDForLevel(level, player) {
      this.hudLevelNum.textContent = `LEVEL ${level.id}`;
      this.hudLevelName.textContent = level.name;
      this.hudLevelDiff.textContent = `DIFFICULTY: ${level.difficulty.toUpperCase()}`;
      document.getElementById('pause-level-label').textContent = `LEVEL ${level.id} — ${level.name}`;
      this.setStatusMessage(level.hint, 'normal');
      this.updateHUD(level, player, 0, 0);
    }

    updateHUD(level, player, energyPct, litCount) {
      this.hudEnergyPct.textContent = `${energyPct}%`;
      this.hudEnergyBar.style.width = `${energyPct}%`;
      this.hudReceiversCount.textContent = `RECEIVERS: ${litCount} / ${level.receivers.length}`;
      this.hudTime.textContent = formatTime(player.elapsedTime);
      this.hudMoves.textContent = String(player.moves);

      // Update life pips cleanly when changed
      if (this.hudLives.childElementCount !== player.maxLives) {
        this.hudLives.innerHTML = '';
        for (let i = 0; i < player.maxLives; i++) {
          const pip = document.createElement('span');
          pip.className = 'life-pip';
          this.hudLives.appendChild(pip);
        }
      }
      const pips = this.hudLives.children;
      for (let i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('lost', i >= player.lives);
      }
    }

    setStatusMessage(msg, tone = 'normal') {
      this.hudStatusText.textContent = msg;
      this.hudStatusStrip.classList.toggle('is-warning', tone === 'warning');
      this.hudStatusStrip.classList.toggle('is-success', tone === 'success');
    }

    showLevelComplete(stars, timeSec, score, moves, hasNext) {
      document.getElementById('complete-energy').textContent = '100%';
      document.getElementById('complete-time').textContent = formatTime(timeSec);
      document.getElementById('complete-score').textContent = String(score);
      document.getElementById('complete-moves').textContent = String(moves);

      const starEls = document.querySelectorAll('#complete-stars .star');
      starEls.forEach((el, idx) => {
        el.classList.toggle('earned', idx < stars);
      });

      const nextBtn = document.getElementById('btn-complete-next');
      nextBtn.hidden = !hasNext;
    }

    showFinalVictory(stars, timeSec, score) {
      document.getElementById('victory-time').textContent = formatTime(timeSec);
      document.getElementById('victory-score').textContent = String(score);
      document.getElementById('victory-total-stars').textContent = `${this.storage.getTotalStars()} / ${this.levelManager.getCount() * 3}`;

      const starEls = document.querySelectorAll('#victory-stars .star');
      starEls.forEach((el, idx) => {
        el.classList.toggle('earned', idx < stars);
      });
    }

    getNavigableButtons(state) {
      let root = this.overlays[state] || this.screens[state];
      if (!root) return [];
      return Array.from(root.querySelectorAll('button:not([disabled]):not([hidden])'))
        .filter((btn) => btn.offsetParent !== null);
    }

    moveMenuFocus(state, dir) {
      const btns = this.getNavigableButtons(state);
      if (btns.length === 0) return;
      this.focusedButtonIndex = (this.focusedButtonIndex + dir + btns.length) % btns.length;
      this.updateButtonFocusVisuals(state);
    }

    updateButtonFocusVisuals(state) {
      document.querySelectorAll('.is-focused').forEach((el) => el.classList.remove('is-focused'));
      const btns = this.getNavigableButtons(state);
      if (btns.length === 0) return;
      const idx = clamp(this.focusedButtonIndex, 0, btns.length - 1);
      btns[idx].classList.add('is-focused');
      btns[idx].focus({ preventScroll: true });
    }

    activateFocusedButton(state) {
      const btns = this.getNavigableButtons(state);
      if (btns.length === 0) return false;
      const idx = clamp(this.focusedButtonIndex, 0, btns.length - 1);
      btns[idx].click();
      return true;
    }
  }

  // ==================== 8. MAIN GAME CONTROLLER ====================
  class Game {
    constructor() {
      this.storage = new StorageManager();
      this.audio = new AudioManager(this.storage);
      this.levelManager = new LevelManager();
      this.ui = new UIManager(this.storage, this.audio, this.levelManager);
      this.particles = new ParticleSystem();
      this.lightBeam = new LightBeam();
      this.player = new Player();

      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.canvasFrame = document.getElementById('canvas-frame');
      this.canvasStage = document.getElementById('canvas-stage');

      this.bgCanvas = document.getElementById('bg-canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');

      this.state = GAME_STATES.MENU;
      this.currentLevelIndex = 0;
      this.level = null;
      this.hoveredObj = null;
      this.winPendingTimer = 0;
      this.coreRestoreTimer = 0;
      this.isCoreSequence = false;
      this.screenShake = 0;
      this.ambientTime = 0;
      this.lastFrameTime = performance.now();
      this.lastStatusNote = '';
      this.statusNoteTimer = 0;

      // Menu background embers, colorful twinkling glitters, and cursor sparkle trail
      const glitterColors = ['#ffe97d', '#38f2ff', '#ff7b29', '#ff6be0', '#38f7ab', '#fff7d6'];
      this.bgParticles = Array.from({ length: 64 }, () => ({
        x: Math.random(),
        y: Math.random(),
        speed: 0.018 + Math.random() * 0.055,
        size: 1.4 + Math.random() * 2.8,
        drift: (Math.random() - 0.5) * 0.02,
        color: glitterColors[Math.floor(Math.random() * glitterColors.length)],
        phase: Math.random() * Math.PI * 2
      }));

      this.bgGlitters = Array.from({ length: 72 }, () => ({
        x: Math.random(),
        y: Math.random(),
        size: 2.5 + Math.random() * 4.5,
        speedY: 0.008 + Math.random() * 0.02,
        driftX: (Math.random() - 0.5) * 0.012,
        twinkleSpeed: 2.2 + Math.random() * 3.8,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.4,
        color: glitterColors[Math.floor(Math.random() * glitterColors.length)]
      }));

      this.menuSparkles = [];
      this.lastMenuMouseAt = 0;

      this.tutCanvases = Array.from(document.querySelectorAll('.tut-canvas'));

      this.bindUIEvents();
      this.bindGameplayEvents();
      this.resizeCanvases();
      this.ui.showState(GAME_STATES.MENU);

      requestAnimationFrame((ts) => this.loop(ts));
    }

    bindUIEvents() {
      // Unlock Web Audio on first user interaction
      const unlockAudio = () => {
        this.audio.ensureContext();
        this.audio.syncMusicState();
      };
      window.addEventListener('pointerdown', unlockAudio, { once: true });
      window.addEventListener('keydown', unlockAudio, { once: true });

      // Main Menu Buttons
      document.getElementById('btn-play').addEventListener('click', () => {
        this.audio.playClick();
        const startIdx = clamp(this.storage.data.unlockedLevel - 1, 0, this.levelManager.getCount() - 1);
        this.startLevel(startIdx);
      });

      document.getElementById('btn-level-select').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.LEVEL_SELECT);
      });

      document.getElementById('btn-how-to-play').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.HOW_TO_PLAY);
      });

      document.getElementById('btn-settings').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.SETTINGS);
      });

      // Back Buttons
      document.querySelectorAll('.back-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          this.setState(GAME_STATES.MENU);
        });
      });

      // Level Select Callback
      this.ui.renderLevelSelect((idx) => this.startLevel(idx));

      // Settings Toggles
      document.getElementById('toggle-sound').addEventListener('click', () => {
        const next = !this.storage.getSettings().sound;
        this.storage.updateSetting('sound', next);
        this.ui.applyToggleVisual('toggle-sound', next);
        if (next) this.audio.playClick();
      });

      document.getElementById('toggle-music').addEventListener('click', () => {
        const next = !this.storage.getSettings().music;
        this.storage.updateSetting('music', next);
        this.ui.applyToggleVisual('toggle-music', next);
        this.audio.playClick();
        this.audio.syncMusicState();
      });

      document.getElementById('toggle-effects').addEventListener('click', () => {
        const next = !this.storage.getSettings().effects;
        this.storage.updateSetting('effects', next);
        this.ui.applyToggleVisual('toggle-effects', next);
        this.audio.playClick();
      });

      // Two-step Reset Progress
      const btnReset = document.getElementById('btn-reset-progress');
      const confirmGroup = document.getElementById('reset-confirm-group');
      const feedback = document.getElementById('settings-feedback');

      btnReset.addEventListener('click', () => {
        this.audio.playClick();
        btnReset.hidden = true;
        confirmGroup.hidden = false;
      });

      document.getElementById('btn-reset-cancel').addEventListener('click', () => {
        this.audio.playClick();
        confirmGroup.hidden = true;
        btnReset.hidden = false;
      });

      document.getElementById('btn-reset-confirm').addEventListener('click', () => {
        this.storage.resetProgress();
        this.audio.playSwitch(false);
        confirmGroup.hidden = true;
        btnReset.hidden = false;
        feedback.textContent = 'Campaign progress reset. Level 1 is unlocked.';
        this.ui.refreshMenuTelemetry();
      });

      // HUD Buttons
      document.getElementById('btn-hud-restart').addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.audio.playClick();
        this.restartLevel();
      });

      document.getElementById('btn-hud-pause').addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.audio.playClick();
        if (this.state === GAME_STATES.PLAYING && !this.isCoreSequence) {
          this.setState(GAME_STATES.PAUSED);
        }
      });

      // Pause Overlay Buttons
      document.getElementById('btn-pause-resume').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.PLAYING);
      });
      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.audio.playClick();
        this.restartLevel();
      });
      document.getElementById('btn-pause-levels').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.MENU);
      });

      // Level Complete Buttons
      document.getElementById('btn-complete-next').addEventListener('click', () => {
        this.audio.playClick();
        if (this.currentLevelIndex + 1 < this.levelManager.getCount()) {
          this.startLevel(this.currentLevelIndex + 1);
        }
      });
      document.getElementById('btn-complete-replay').addEventListener('click', () => {
        this.audio.playClick();
        this.restartLevel();
      });
      document.getElementById('btn-complete-levels').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-complete-menu').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.MENU);
      });

      // Game Over Buttons
      document.getElementById('btn-fail-retry').addEventListener('click', () => {
        this.audio.playClick();
        this.restartLevel();
      });
      document.getElementById('btn-fail-levels').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-fail-menu').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.MENU);
      });

      // Final Victory Buttons
      document.getElementById('btn-victory-replay').addEventListener('click', () => {
        this.audio.playClick();
        this.restartLevel();
      });
      document.getElementById('btn-victory-levels').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.LEVEL_SELECT);
      });
      document.getElementById('btn-victory-menu').addEventListener('click', () => {
        this.audio.playClick();
        this.setState(GAME_STATES.MENU);
      });
    }

    bindGameplayEvents() {
      window.addEventListener('resize', () => this.scheduleResize());

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => this.scheduleResize());
        ro.observe(this.canvasStage);
      }

      const toLogical = (evt) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: ((evt.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
          y: ((evt.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT
        };
      };

      window.addEventListener('mousemove', (evt) => {
        if (this.state !== GAME_STATES.MENU && this.state !== GAME_STATES.LEVEL_SELECT) return;
        if (!this.storage.getSettings().effects) return;
        const now = performance.now();
        if (now - this.lastMenuMouseAt < 28) return;
        this.lastMenuMouseAt = now;
        const palette = ['#38f2ff', '#ffe675', '#ff6be0', '#ff8b33', '#2cf5a3'];
        for (let i = 0; i < 2; i++) {
          if (this.menuSparkles.length > 90) this.menuSparkles.shift();
          this.menuSparkles.push({
            x: evt.clientX + (Math.random() - 0.5) * 14,
            y: evt.clientY + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 32,
            vy: -16 - Math.random() * 38,
            size: 3 + Math.random() * 4.5,
            life: 0.75 + Math.random() * 0.45,
            maxLife: 1.2,
            color: palette[Math.floor(Math.random() * palette.length)]
          });
        }
      });

      this.canvas.addEventListener('mousemove', (evt) => {
        if (this.state !== GAME_STATES.PLAYING || !this.level) return;
        const pt = toLogical(evt);
        this.hoveredObj = this.findInteractiveAt(pt.x, pt.y);
        this.canvas.style.cursor = this.hoveredObj ? 'pointer' : 'crosshair';
      });

      this.canvas.addEventListener('mouseleave', () => {
        this.hoveredObj = null;
        this.canvas.style.cursor = 'crosshair';
      });

      this.canvas.addEventListener('click', (evt) => {
        if (this.state !== GAME_STATES.PLAYING || !this.level || this.isCoreSequence || this.winPendingTimer > 0) return;
        const pt = toLogical(evt);
        const obj = this.findInteractiveAt(pt.x, pt.y);
        if (obj) {
          this.selectInteractiveObject(obj);
          this.interactWithObject(obj, 45);
        }
      });

      this.canvas.addEventListener('contextmenu', (evt) => {
        evt.preventDefault();
        if (this.state !== GAME_STATES.PLAYING || !this.level || this.isCoreSequence || this.winPendingTimer > 0) return;
        const pt = toLogical(evt);
        const obj = this.findInteractiveAt(pt.x, pt.y);
        if (obj) {
          this.selectInteractiveObject(obj);
          this.interactWithObject(obj, -45);
        }
      });

      window.addEventListener('keydown', (evt) => {
        const key = evt.key;

        if (this.state === GAME_STATES.PLAYING) {
          if (!this.level || this.isCoreSequence || this.winPendingTimer > 0) {
            if (key === 'Escape') {
              evt.preventDefault();
            }
            return;
          }

          if (key === 'Escape') {
            evt.preventDefault();
            this.audio.playClick();
            this.setState(GAME_STATES.PAUSED);
            return;
          }

          if (key === 'r' || key === 'R') {
            evt.preventDefault();
            this.audio.playClick();
            this.restartLevel();
            return;
          }

          if (key === ' ' || key === 'Spacebar') {
            evt.preventDefault();
            const obj = this.getSelectedInteractive();
            if (obj) {
              this.interactWithObject(obj, evt.shiftKey ? -45 : 45);
            }
            return;
          }

          if (key === 'q' || key === 'Q') {
            evt.preventDefault();
            const obj = this.getSelectedInteractive();
            if (obj) {
              this.interactWithObject(obj, -45);
            }
            return;
          }

          const dirMap = {
            ArrowUp: { x: 0, y: -1 },
            w: { x: 0, y: -1 },
            W: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 },
            s: { x: 0, y: 1 },
            S: { x: 0, y: 1 },
            ArrowLeft: { x: -1, y: 0 },
            a: { x: -1, y: 0 },
            A: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 },
            d: { x: 1, y: 0 },
            D: { x: 1, y: 0 }
          };

          if (dirMap[key]) {
            evt.preventDefault();
            this.moveInteractiveSelection(dirMap[key]);
          }
          return;
        }

        // Menu / Overlay Keyboard Controls
        if (key === 'Escape') {
          if (this.state === GAME_STATES.PAUSED) {
            evt.preventDefault();
            this.audio.playClick();
            this.setState(GAME_STATES.PLAYING);
          } else if (
            this.state === GAME_STATES.LEVEL_SELECT ||
            this.state === GAME_STATES.HOW_TO_PLAY ||
            this.state === GAME_STATES.SETTINGS
          ) {
            evt.preventDefault();
            this.audio.playClick();
            this.setState(GAME_STATES.MENU);
          }
        } else if (key === 'ArrowDown' || key === 'ArrowRight' || key === 's' || key === 'S') {
          evt.preventDefault();
          this.ui.moveMenuFocus(this.state, 1);
        } else if (key === 'ArrowUp' || key === 'ArrowLeft' || key === 'w' || key === 'W') {
          evt.preventDefault();
          this.ui.moveMenuFocus(this.state, -1);
        } else if (key === 'Enter') {
          // If native button already focused, let native click fire unless not focused
          const activeEl = document.activeElement;
          if (!activeEl || activeEl.tagName !== 'BUTTON') {
            evt.preventDefault();
            this.ui.activateFocusedButton(this.state);
          }
        }
      });
    }

    scheduleResize() {
      if (this._resizeRaf) return;
      this._resizeRaf = requestAnimationFrame(() => {
        this._resizeRaf = null;
        this.resizeCanvases();
      });
    }

    resizeCanvases() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Background canvas
      const bgW = Math.floor(window.innerWidth * dpr);
      const bgH = Math.floor(window.innerHeight * dpr);
      if (this.bgCanvas.width !== bgW || this.bgCanvas.height !== bgH) {
        this.bgCanvas.width = bgW;
        this.bgCanvas.height = bgH;
      }
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Gameplay 16:9 canvas stage
      const stageRect = this.canvasStage.getBoundingClientRect();
      if (stageRect.width >= 10 && stageRect.height >= 10) {
        const availW = Math.max(320, stageRect.width - 24);
        const availH = Math.max(180, stageRect.height - 20);
        const targetAspect = LOGICAL_WIDTH / LOGICAL_HEIGHT;

        let frameW = availW;
        let frameH = frameW / targetAspect;
        if (frameH > availH) {
          frameH = availH;
          frameW = frameH * targetAspect;
        }

        const nextW = `${Math.floor(frameW)}px`;
        const nextH = `${Math.floor(frameH)}px`;
        if (this.canvasFrame.style.width !== nextW) this.canvasFrame.style.width = nextW;
        if (this.canvasFrame.style.height !== nextH) this.canvasFrame.style.height = nextH;
      }

      const cW = Math.floor(LOGICAL_WIDTH * dpr);
      const cH = Math.floor(LOGICAL_HEIGHT * dpr);
      if (this.canvas.width !== cW || this.canvas.height !== cH) {
        this.canvas.width = cW;
        this.canvas.height = cH;
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setState(newState) {
      this.state = newState;
      this.ui.showState(newState);
      if (newState === GAME_STATES.PLAYING) {
        this.resizeCanvases();
      }
    }

    startLevel(levelIndex) {
      this.currentLevelIndex = levelIndex;
      this.level = this.levelManager.instantiateLevel(levelIndex);
      this.player.reset(this.level.maxLives);
      this.particles.clear();
      this.hoveredObj = null;
      this.winPendingTimer = 0;
      this.coreRestoreTimer = 0;
      this.isCoreSequence = false;
      this.screenShake = 0;
      this.lastStatusNote = '';
      this.statusNoteTimer = 0;

      // Default select first interactive object
      const interactives = this.getInteractiveObjects();
      this.player.selectedObjectIndex = interactives.length > 0 ? 0 : -1;

      this.setState(GAME_STATES.PLAYING);
      this.ui.initHUDForLevel(this.level, this.player);
      this.lightBeam.trace(this.level, 0.016);
    }

    restartLevel() {
      this.startLevel(this.currentLevelIndex);
    }

    getInteractiveObjects() {
      if (!this.level) return [];
      return [...this.level.mirrors, ...this.level.switches];
    }

    getSelectedInteractive() {
      const list = this.getInteractiveObjects();
      if (list.length === 0) return null;
      const idx = clamp(this.player.selectedObjectIndex, 0, list.length - 1);
      return list[idx];
    }

    selectInteractiveObject(obj) {
      const list = this.getInteractiveObjects();
      const idx = list.indexOf(obj);
      if (idx !== -1) this.player.selectedObjectIndex = idx;
    }

    findInteractiveAt(x, y) {
      if (!this.level) return null;
      for (const sw of this.level.switches) {
        if (sw.containsPoint(x, y)) return sw;
      }
      for (const m of this.level.mirrors) {
        if (m.containsPoint(x, y)) return m;
      }
      return null;
    }

    moveInteractiveSelection(dir) {
      const list = this.getInteractiveObjects();
      if (list.length === 0) return;
      const current = this.getSelectedInteractive();
      if (!current) {
        this.player.selectedObjectIndex = 0;
        return;
      }

      let bestObj = null;
      let bestScore = Infinity;

      for (const cand of list) {
        if (cand === current) continue;
        const vx = cand.x - current.x;
        const vy = cand.y - current.y;
        const dist = Math.hypot(vx, vy) || 1;
        const dot = (vx / dist) * dir.x + (vy / dist) * dir.y;
        if (dot > 0.25) {
          const score = dist / dot;
          if (score < bestScore) {
            bestScore = score;
            bestObj = cand;
          }
        }
      }

      if (bestObj) {
        this.selectInteractiveObject(bestObj);
      } else {
        // Fallback linear wrap
        const step = dir.x + dir.y >= 0 ? 1 : -1;
        this.player.selectedObjectIndex = (this.player.selectedObjectIndex + step + list.length) % list.length;
      }
      this.audio.playClick();
    }

    interactWithObject(obj, deltaDeg = 45) {
      if (obj instanceof Mirror) {
        if (obj.switchLocked) {
          obj.lockFlash = 1;
          this.audio.playLockedClunk();
          this.showTransientStatus(
            `${obj.id} is actuator-locked — toggle Switch ${obj.controlledBySwitch} to rotate it!`,
            'warning',
            2.4
          );
          return;
        }
        if (!obj.active) {
          obj.lockFlash = 1;
          this.audio.playLockedClunk();
          this.showTransientStatus(
            `${obj.id} is offline — toggle Switch ${obj.controlledBySwitch} to deploy it!`,
            'warning',
            2.4
          );
          return;
        }

        obj.rotateBy(deltaDeg);
        // Apply gear coupling cascade if any
        if (obj.coupledTargets.length > 0) {
          const sign = deltaDeg >= 0 ? 1 : -1;
          for (const targetId of obj.coupledTargets) {
            const partner = this.level.mirrors.find((m) => m.id === targetId);
            if (partner) {
              partner.rotateBy(obj.coupledDelta * sign);
            }
          }
          this.showTransientStatus(
            `Rotated ${obj.id} (${obj.rotation}°) — Coupled gear rotated ${obj.coupledTargets.join(', ')}!`,
            'normal',
            2.2
          );
        } else {
          this.showTransientStatus(`Mirror ${obj.id} aligned to ${obj.rotation}°.`, 'normal', 1.6);
        }

        this.player.moves += 1;
        this.audio.playMirrorRotate();
        if (this.storage.getSettings().effects) {
          this.particles.spawnRing(obj.x, obj.y, 58, obj.isSplitter ? '#38f2ff' : '#ffd86b', 0.38);
          this.particles.spawnBurst(obj.x, obj.y, 10, '#62eeff', 30, 95, 0.4, 2.2);
        }
        this.lightBeam.trace(this.level, 0);
      } else if (obj instanceof Switch) {
        this.activateSwitch(obj, true);
      }
    }

    activateSwitch(sw, manualClick = true) {
      sw.isOn = !sw.isOn;
      if (sw.timedDuration > 0) {
        sw.timeRemaining = sw.isOn ? sw.timedDuration : 0;
      }

      if (manualClick) {
        this.player.moves += 1;
      }
      this.audio.playSwitch(sw.isOn);

      // Rotate connected mirrors (+45 on manual/ON, -45 if timed switch reverted OFF)
      for (const act of sw.rotateMirrors) {
        const m = this.level.mirrors.find((item) => item.id === act.id);
        if (m) {
          const step = (!manualClick && !sw.isOn && sw.timedDuration > 0) ? -act.delta : act.delta;
          m.rotateBy(step);
          if (this.storage.getSettings().effects) {
            this.particles.spawnRing(m.x, m.y, 54, '#2cf5a3', 0.38);
          }
        }
      }

      // Toggle mirror deployment
      for (const mId of sw.toggleMirrorsActive) {
        const m = this.level.mirrors.find((item) => item.id === mId);
        if (m) {
          m.active = sw.isOn;
          if (this.storage.getSettings().effects) {
            this.particles.spawnRing(m.x, m.y, 58, '#38f2ff', 0.42);
            this.particles.spawnBurst(m.x, m.y, 12, '#38e8ff', 40, 120, 0.48, 2.4);
          }
        }
      }

      // Toggle blast gates
      for (const gId of sw.toggleGates) {
        const g = this.level.gates.find((item) => item.id === gId);
        if (g) g.open = sw.isOn;
      }

      // Toggle switch-controlled slag hazards
      for (const sId of sw.toggleHazards) {
        const s = this.level.slags.find((item) => item.id === sId);
        if (s) s.active = !sw.isOn;
      }

      if (this.storage.getSettings().effects) {
        this.particles.spawnRing(sw.x, sw.y, 50, sw.isOn ? '#2cf5a3' : '#ff5e6c', 0.38);
        this.particles.spawnBurst(sw.x, sw.y, 12, sw.isOn ? '#2cf5a3' : '#ff5e6c', 35, 110, 0.45, 2.4);
      }

      if (manualClick) {
        this.showTransientStatus(
          `Switch ${sw.label} toggled ${sw.isOn ? 'ON' : 'OFF'}.`,
          sw.isOn ? 'success' : 'normal',
          1.8
        );
      } else {
        this.showTransientStatus(
          `Timed Switch ${sw.label} expired — circuit reverted!`,
          'warning',
          2.2
        );
      }

      this.lightBeam.trace(this.level, 0);
    }

    showTransientStatus(msg, tone, duration = 2.0) {
      this.lastStatusNote = msg;
      this.statusNoteTimer = duration;
      this.ui.setStatusMessage(msg, tone);
    }

    // ==================== MAIN LOOP & GAMEPLAY UPDATE ====================
    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.ambientTime += dt;

      this.renderBackgroundFoundry(dt);

      if (this.state === GAME_STATES.HOW_TO_PLAY) {
        this.renderTutorialCanvases();
      } else if (this.state === GAME_STATES.PLAYING && this.level) {
        this.updatePlaying(dt);
        this.renderGameplay();
      } else if (this.state === GAME_STATES.PAUSED && this.level) {
        this.renderGameplay();
      }

      requestAnimationFrame((ts) => this.loop(ts));
    }

    updatePlaying(dt) {
      const effects = this.storage.getSettings().effects;

      // Update level win pending or dramatic Level 5 sequence
      if (this.isCoreSequence) {
        this.coreRestoreTimer -= dt;
        this.screenShake = Math.max(0, (this.coreRestoreTimer / 3.2) * 5);
        this.lightBeam.trace(this.level, dt);
        for (const r of this.level.receivers) r.update(dt, this.audio, this.particles, effects);
        this.particles.update(dt, effects, true);

        if (this.coreRestoreTimer <= 0) {
          this.isCoreSequence = false;
          this.screenShake = 0;
          this.finalizeWin();
        }
        return;
      }

      if (this.winPendingTimer > 0) {
        this.winPendingTimer -= dt;
        this.lightBeam.trace(this.level, dt);
        for (const r of this.level.receivers) r.update(dt, this.audio, this.particles, effects);
        this.particles.update(dt, effects, false);
        if (this.winPendingTimer <= 0) {
          this.finalizeWin();
        }
        return;
      }

      this.player.elapsedTime += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 16);
      if (this.player.slagGraceCooldown > 0) {
        this.player.slagGraceCooldown = Math.max(0, this.player.slagGraceCooldown - dt);
      }

      // Animate mirrors, switches, gates, obstacles, hazards
      for (const m of this.level.mirrors) m.update(dt);

      for (const sw of this.level.switches) {
        sw.update(dt, (expiredSw) => {
          // Revert timed switch automatically
          expiredSw.isOn = true; // activateSwitch flips it to false
          this.activateSwitch(expiredSw, false);
        });
      }

      for (const g of this.level.gates) {
        g.openAnim = lerp(g.openAnim, g.open ? 1 : 0, Math.min(1, dt * 12));
      }

      for (const obs of this.level.obstacles) {
        obs.animTime += dt;
        const t = (Math.sin((obs.animTime / obs.period) * Math.PI * 2 - Math.PI / 2) + 1) * 0.5;
        obs.x = lerp(obs.baseX, obs.endX, t);
        obs.y = lerp(obs.baseY, obs.endY, t);
      }

      for (const slag of this.level.slags) {
        slag.update(dt, this.particles, effects);
      }

      // Recalculate light beams
      this.lightBeam.trace(this.level, dt);

      // Receiver charging
      let totalCharge = 0;
      let litReceivers = 0;
      for (const r of this.level.receivers) {
        r.update(dt, this.audio, this.particles, effects);
        totalCharge += r.charge;
        if (r.charge >= 0.995) litReceivers++;
      }

      const energyPct = Math.round((totalCharge / Math.max(1, this.level.receivers.length)) * 100);
      this.ui.updateHUD(this.level, this.player, energyPct, litReceivers);

      // Slag hazard detection
      const touchingSlag = this.level.slags.some((s) => s.hitThisFrame);
      if (touchingSlag) {
        if (this.player.slagGraceCooldown <= 0) {
          this.player.slagContactTime += dt;
          this.audio.playWarning();
          this.ui.setStatusMessage('WARNING: BEAM CONTACTING COOLING SLAG — REDIRECT IMMEDIATELY!', 'warning');

          if (effects) {
            for (const s of this.level.slags) {
              if (s.hitThisFrame && Math.random() < 0.6) {
                this.particles.spawnBurst(s.x, s.y, 2, '#ff592b', 40, 120, 0.35, 2.4);
              }
            }
          }

          if (this.player.slagContactTime >= 0.55) {
            this.triggerSlagDamage(energyPct, litReceivers);
            return;
          }
        } else {
          this.ui.setStatusMessage('THERMAL VENT COOLDOWN — REDIRECT BEAM AWAY FROM SLAG!', 'warning');
        }
      } else {
        this.player.slagContactTime = Math.max(0, this.player.slagContactTime - dt * 3.0);
        if (this.statusNoteTimer > 0) {
          this.statusNoteTimer -= dt;
          if (this.statusNoteTimer <= 0) {
            this.ui.setStatusMessage(this.level.hint, 'normal');
          }
        } else if (this.player.slagGraceCooldown <= 0) {
          this.ui.setStatusMessage(this.level.hint, 'normal');
        }
      }

      // Particles update
      this.particles.update(dt, effects, false);

      // Check victory condition (all receivers at 100%)
      if (litReceivers === this.level.receivers.length && this.level.receivers.length > 0) {
        if (this.level.hasCentralCore) {
          this.isCoreSequence = true;
          this.coreRestoreTimer = 3.2;
          this.audio.playCoreRestored();
          this.ui.setStatusMessage('CRUCIBLE CORE RESTORED — ALL SOLAR CHANNELS AT 100%!', 'success');
          if (effects) {
            this.particles.spawnRing(640, 360, 240, '#ffe97d', 1.0);
            this.particles.spawnBurst(640, 360, 65, '#ffe57a', 80, 310, 1.35, 3.8);
          }
        } else {
          this.winPendingTimer = 0.65;
          this.audio.playLevelComplete();
          this.ui.setStatusMessage('SOLAR RESONANCE LOCKED — 100% ENERGY!', 'success');
          if (effects) {
            for (const rec of this.level.receivers) {
              this.particles.spawnRing(rec.x, rec.y, 96, '#ffe97d', 0.55);
              this.particles.spawnBurst(rec.x, rec.y, 18, '#ffe980', 50, 180, 0.7, 3);
            }
          }
        }
      }
    }

    triggerSlagDamage(energyPct = 0, litReceivers = 0) {
      this.player.lives -= 1;
      this.player.slagContactTime = 0;
      this.player.slagGraceCooldown = 1.85;
      this.screenShake = 8;
      this.audio.playSlagBurst();

      if (this.storage.getSettings().effects) {
        for (const s of this.level.slags) {
          if (s.hitThisFrame) {
            this.particles.spawnBurst(s.x, s.y, 28, '#ff4d24', 70, 240, 0.75, 3.6);
          }
        }
      }

      this.ui.updateHUD(this.level, this.player, energyPct, litReceivers);
      this.showTransientStatus('SLAG THERMAL SURGE! -1 LIFE', 'warning', 2.0);

      if (this.player.lives <= 0) {
        this.audio.playFailure();
        this.setState(GAME_STATES.GAME_OVER);
      }
    }

    finalizeWin() {
      const lvl = this.level;
      const elapsed = this.player.elapsedTime;
      const moves = Math.max(1, this.player.moves);
      const lives = this.player.lives;

      const baseScore = lvl.id * 1000;
      const timeBonus = Math.max(0, Math.round((lvl.parTime * 2.5 - elapsed) * 18));
      const efficiencyRatio = Math.min(1.0, lvl.parMoves / moves);
      const efficiencyBonus = Math.round(efficiencyRatio * 1000);
      const livesBonus = lives * 400;
      const score = baseScore + timeBonus + efficiencyBonus + livesBonus;

      let stars = 1;
      if (lives === lvl.maxLives && moves <= lvl.parMoves + 3 && elapsed <= lvl.parTime * 1.8) {
        stars = 3;
      } else if (lives >= Math.max(1, lvl.maxLives - 1) && moves <= lvl.parMoves + 8) {
        stars = 2;
      }

      this.storage.recordLevelWin(lvl.id, score, elapsed, stars, this.levelManager.getCount());
      this.ui.refreshMenuTelemetry();

      if (lvl.id === this.levelManager.getCount()) {
        this.ui.showFinalVictory(stars, elapsed, score);
        this.setState(GAME_STATES.FINAL_VICTORY);
      } else {
        this.ui.showLevelComplete(stars, elapsed, score, this.player.moves, true);
        this.setState(GAME_STATES.LEVEL_COMPLETE);
      }
    }

    // ==================== GAMEPLAY CANVAS RENDERING ====================
    renderGameplay() {
      const ctx = this.ctx;
      const effects = this.storage.getSettings().effects;
      ctx.save();

      // Screen shake
      if (effects && this.screenShake > 0.2) {
        const sx = (Math.random() - 0.5) * this.screenShake * 2;
        const sy = (Math.random() - 0.5) * this.screenShake * 2;
        ctx.translate(sx, sy);
      }

      // 1. Industrial Foundry Chamber Floor & Architectural Grid
      this.renderFoundryFloor(ctx, effects);

      // 2. Conduit lines between Switches <-> Targets & Coupled Mirror gears
      this.renderConduitsAndCouplings(ctx);

      // 3. Static Foundry Walls & Central Crucible Core
      this.renderWallsAndCore(ctx, effects);

      // 4. Blast Gates & Moving Pistons
      this.renderGatesAndObstacles(ctx);

      // 5. Slag Crust Hazards
      for (const slag of this.level.slags) {
        slag.render(ctx, effects);
      }

      // 6. Light Beams (drawn beneath mirror hubs & emitter lens caps)
      this.lightBeam.render(ctx, effects, this.isCoreSequence);

      // 7. Solar Receivers
      for (const rec of this.level.receivers) {
        rec.render(ctx, effects, this.isCoreSequence);
      }

      // 8. Sunbeam Emitters
      for (const em of this.level.emitters) {
        this.renderEmitter(ctx, em, effects);
      }

      // 9. Parabolic Mirrors
      const selectedObj = this.getSelectedInteractive();
      for (const m of this.level.mirrors) {
        m.render(ctx, m === selectedObj, m === this.hoveredObj, effects);
      }

      // 10. Mechanical Switches
      for (const sw of this.level.switches) {
        sw.render(ctx, sw === selectedObj, sw === this.hoveredObj, effects);
      }

      // 11. Slag Overload Warning Ring on active impact
      if (this.player.slagContactTime > 0.02 && this.player.slagGraceCooldown <= 0) {
        const pct = clamp(this.player.slagContactTime / 0.55, 0, 1);
        for (const s of this.level.slags) {
          if (!s.hitThisFrame) continue;
          ctx.save();
          ctx.strokeStyle = '#ff3d2b';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 12. Particles
      this.particles.render(ctx, effects);

      // 13. Level 1 gentle diegetic floor tutorial cue
      if (this.level.id === 1 && !this.winPendingTimer) {
        ctx.save();
        ctx.fillStyle = 'rgba(130, 232, 255, 0.55)';
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CLICK MIRROR M1 TO ROTATE 45°  -->  AIM BEAM AT RECEIVER R1', 640, 686);
        ctx.restore();
      }

      // 14. Dramatic Level 5 Core Restoration Banner
      if (this.isCoreSequence) {
        const alpha = clamp(1 - Math.abs(this.coreRestoreTimer - 1.6) / 1.8, 0.25, 1);
        ctx.save();
        ctx.fillStyle = `rgba(10, 14, 22, ${0.65 * alpha})`;
        ctx.fillRect(0, 285, LOGICAL_WIDTH, 150);
        ctx.strokeStyle = `rgba(255, 206, 86, ${0.85 * alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(140, 285);
        ctx.lineTo(1140, 285);
        ctx.moveTo(140, 435);
        ctx.lineTo(1140, 435);
        ctx.stroke();

        ctx.shadowBlur = 26;
        ctx.shadowColor = '#ff9d2b';
        ctx.fillStyle = '#fff5cc';
        ctx.font = '800 50px Bahnschrift, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CRUCIBLE CORE RESTORED', LOGICAL_WIDTH / 2, 348);

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#5eeeff';
        ctx.font = 'bold 16px Consolas, monospace';
        ctx.fillText('SMELTING EQUILIBRIUM ACHIEVED // ALL REACTORS ONLINE', LOGICAL_WIDTH / 2, 400);
        ctx.restore();
      }

      ctx.restore();
    }

    renderFoundryFloor(ctx, effectsEnabled) {
      // Rich tempered steel-slate foundry background gradient (clean contrast for beams & slag)
      const bg = ctx.createRadialGradient(640, 350, 90, 640, 360, 820);
      bg.addColorStop(0, '#223149');
      bg.addColorStop(0.55, '#162033');
      bg.addColorStop(1, '#0d1422');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Subtle brushed steel plating bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
      for (let py = 64; py < LOGICAL_HEIGHT; py += 128) {
        ctx.fillRect(0, py, LOGICAL_WIDTH, 64);
      }

      // Clean industrial steel floor grid
      ctx.strokeStyle = 'rgba(130, 175, 225, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= LOGICAL_WIDTH; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y <= LOGICAL_HEIGHT; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_WIDTH, y);
        ctx.stroke();
      }

      // Background industrial pipes & balanced warm/cool corner atmosphere
      ctx.save();
      ctx.strokeStyle = '#243147';
      ctx.lineWidth = 14;
      for (const pipe of this.level.decorPipes) {
        ctx.beginPath();
        ctx.moveTo(pipe.x1, pipe.y1);
        ctx.lineTo(pipe.x2, pipe.y2);
        ctx.stroke();
      }

      if (effectsEnabled) {
        const heatPulse = 0.075 + 0.03 * Math.sin(this.ambientTime * 1.8);
        const ventLeft = ctx.createRadialGradient(40, 690, 10, 40, 690, 290);
        ventLeft.addColorStop(0, `rgba(255, 118, 36, ${heatPulse * 2.1})`);
        ventLeft.addColorStop(1, 'rgba(255, 118, 36, 0)');
        ctx.fillStyle = ventLeft;
        ctx.fillRect(0, 400, 340, 320);

        const ventRight = ctx.createRadialGradient(1240, 40, 10, 1240, 40, 280);
        ventRight.addColorStop(0, `rgba(56, 214, 255, ${heatPulse * 1.8})`);
        ventRight.addColorStop(1, 'rgba(56, 214, 255, 0)');
        ctx.fillStyle = ventRight;
        ctx.fillRect(940, 0, 340, 320);
      }

      // Crisp steel-cyan outer chamber frame
      ctx.strokeStyle = 'rgba(72, 210, 255, 0.28)';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, LOGICAL_WIDTH - 20, LOGICAL_HEIGHT - 20);
      ctx.restore();
    }

    renderConduitsAndCouplings(ctx) {
      const selected = this.getSelectedInteractive();
      const highlightObj = this.hoveredObj || selected;

      ctx.save();
      // Switch -> Target conduits
      for (const sw of this.level.switches) {
        const bright = highlightObj === sw;
        const targets = [
          ...sw.rotateMirrors.map((a) => this.level.mirrors.find((m) => m.id === a.id)),
          ...sw.toggleMirrorsActive.map((id) => this.level.mirrors.find((m) => m.id === id)),
          ...sw.toggleGates.map((id) => this.level.gates.find((g) => g.id === id)),
          ...sw.toggleHazards.map((id) => this.level.slags.find((s) => s.id === id))
        ].filter(Boolean);

        for (const t of targets) {
          const alsoHighlighted = bright || highlightObj === t;
          ctx.beginPath();
          ctx.setLineDash([7, 7]);
          ctx.lineDashOffset = -this.ambientTime * (sw.isOn ? 32 : 12);
          ctx.moveTo(sw.x, sw.y);
          ctx.lineTo(t.x, t.y);
          ctx.lineWidth = alsoHighlighted ? 2.6 : 1.5;
          ctx.strokeStyle = alsoHighlighted
            ? (sw.isOn ? 'rgba(44, 245, 163, 0.85)' : 'rgba(255, 175, 58, 0.85)')
            : (sw.isOn ? 'rgba(44, 245, 163, 0.24)' : 'rgba(130, 152, 184, 0.22)');
          ctx.stroke();
        }
      }

      // Mirror <-> Mirror coupled gear chains
      for (const m of this.level.mirrors) {
        if (!m.coupledTargets.length) continue;
        for (const tid of m.coupledTargets) {
          const partner = this.level.mirrors.find((item) => item.id === tid);
          if (!partner) continue;
          const bright = highlightObj === m || highlightObj === partner;
          ctx.beginPath();
          ctx.setLineDash([4, 6]);
          ctx.lineDashOffset = -this.ambientTime * 22;
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(partner.x, partner.y);
          ctx.lineWidth = bright ? 3 : 1.8;
          ctx.strokeStyle = bright ? 'rgba(198, 128, 255, 0.9)' : 'rgba(176, 112, 245, 0.32)';
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    renderWallsAndCore(ctx, effectsEnabled) {
      for (const w of this.level.walls) {
        ctx.save();
        if (w.shape === 'circle') {
          // Central Crucible Core Reactor
          const isLit = this.isCoreSequence;
          const speed = isLit ? 3.2 : 0.45;
          ctx.translate(w.x, w.y);

          // Outer furnace turbine ring
          ctx.save();
          ctx.rotate(this.ambientTime * speed);
          ctx.strokeStyle = isLit ? '#ffd863' : '#3a4962';
          ctx.lineWidth = 8;
          ctx.setLineDash([18, 12]);
          ctx.beginPath();
          ctx.arc(0, 0, w.radius + 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          if (effectsEnabled) {
            ctx.shadowBlur = isLit ? 42 : 16;
            ctx.shadowColor = isLit ? '#ffcf54' : '#ff621a';
          }
          const coreGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, w.radius);
          if (isLit) {
            coreGrad.addColorStop(0, '#ffffff');
            coreGrad.addColorStop(0.45, '#ffeb8f');
            coreGrad.addColorStop(0.8, '#ff7d1c');
            coreGrad.addColorStop(1, '#611b05');
          } else {
            coreGrad.addColorStop(0, '#ff9838');
            coreGrad.addColorStop(0.35, '#8a2b0d');
            coreGrad.addColorStop(0.7, '#222b3b');
            coreGrad.addColorStop(1, '#10151f');
          }
          ctx.beginPath();
          ctx.arc(0, 0, w.radius, 0, Math.PI * 2);
          ctx.fillStyle = coreGrad;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = isLit ? '#fff5b5' : '#4f627e';
          ctx.stroke();
          ctx.shadowBlur = 0;

          ctx.fillStyle = isLit ? '#3a1400' : '#b8c8e0';
          ctx.font = 'bold 11px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('CRUCIBLE', 0, -7);
          ctx.fillText('CORE', 0, 7);
        } else {
          const rx = w.x - w.w / 2;
          const ry = w.y - w.h / 2;
          const wg = ctx.createLinearGradient(rx, ry, rx, ry + w.h);
          wg.addColorStop(0, '#2a3447');
          wg.addColorStop(1, '#151c28');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.roundRect(rx, ry, w.w, w.h, 6);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#475975';
          ctx.stroke();

          // Industrial rivets
          ctx.fillStyle = '#627796';
          ctx.beginPath();
          ctx.arc(rx + 9, ry + 9, 2.2, 0, Math.PI * 2);
          ctx.arc(rx + w.w - 9, ry + 9, 2.2, 0, Math.PI * 2);
          ctx.arc(rx + 9, ry + w.h - 9, 2.2, 0, Math.PI * 2);
          ctx.arc(rx + w.w - 9, ry + w.h - 9, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    renderGatesAndObstacles(ctx) {
      // Blast Gates
      for (const g of this.level.gates) {
        ctx.save();
        ctx.translate(g.x, g.y);

        // Gate floor guide frame
        ctx.strokeStyle = g.open ? 'rgba(44, 245, 163, 0.35)' : 'rgba(255, 150, 50, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-g.w / 2 - 2, -g.h / 2 - 2, g.w + 4, g.h + 4);

        const closedRatio = 1 - g.openAnim;
        if (closedRatio > 0.05) {
          const curW = g.w >= g.h ? g.w * closedRatio : g.w;
          const curH = g.h > g.w ? g.h * closedRatio : g.h;
          ctx.fillStyle = '#2c374b';
          ctx.fillRect(-curW / 2, -curH / 2, curW, curH);
          ctx.strokeStyle = '#ff9e3d';
          ctx.lineWidth = 2;
          ctx.strokeRect(-curW / 2, -curH / 2, curW, curH);
        }

        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = g.open ? '#5ef7bc' : '#ffb866';
        ctx.fillText(g.open ? `${g.id} OPEN` : `${g.id} SHUT`, 0, -g.h / 2 - 8);
        ctx.restore();
      }

      // Moving Industrial Pistons (non-lethal beam blockers)
      for (const obs of this.level.obstacles) {
        ctx.save();
        // Track rail
        ctx.strokeStyle = 'rgba(130, 155, 190, 0.25)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(obs.baseX, obs.baseY);
        ctx.lineTo(obs.endX, obs.endY);
        ctx.stroke();

        ctx.translate(obs.x, obs.y);
        const og = ctx.createLinearGradient(-obs.w / 2, -obs.h / 2, obs.w / 2, obs.h / 2);
        og.addColorStop(0, '#44546d');
        og.addColorStop(1, '#1e2736');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.roundRect(-obs.w / 2, -obs.h / 2, obs.w, obs.h, 5);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#8fa6c9';
        ctx.stroke();

        // Hazard stripes
        ctx.strokeStyle = 'rgba(255, 196, 64, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-obs.w / 2 + 5, -obs.h / 2 + 8);
        ctx.lineTo(obs.w / 2 - 5, -obs.h / 2 + 8);
        ctx.moveTo(-obs.w / 2 + 5, obs.h / 2 - 8);
        ctx.lineTo(obs.w / 2 - 5, obs.h / 2 - 8);
        ctx.stroke();
        ctx.restore();
      }
    }

    renderEmitter(ctx, em, effectsEnabled) {
      ctx.save();
      ctx.translate(em.x, em.y);
      ctx.rotate(em.angle * DEG_TO_RAD);

      // Heavy industrial emitter turret
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      const bodyGrad = ctx.createRadialGradient(-4, -4, 3, 0, 0, 24);
      bodyGrad.addColorStop(0, '#45546b');
      bodyGrad.addColorStop(1, '#18202c');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffaa38';
      ctx.stroke();

      // Aperture barrel
      ctx.fillStyle = '#253042';
      ctx.fillRect(10, -10, 14, 20);
      ctx.strokeStyle = '#8095b3';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(10, -10, 14, 20);

      // Glowing solar lens
      if (effectsEnabled) {
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#ffd85c';
      }
      ctx.beginPath();
      ctx.arc(22, 0, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff9d6';
      ctx.fill();
      ctx.shadowBlur = 0;

      // Center sun emblem
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffbf3f';
      ctx.fill();
      ctx.restore();
    }

    // ==================== ANIMATED BACKGROUND & TUTORIAL CANVASES ====================
    renderBackgroundFoundry(dt) {
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) return;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const ctx = this.bgCtx;
      const effects = this.storage.getSettings().effects;
      const t = this.ambientTime;

      ctx.clearRect(0, 0, w, h);

      // Rich deep industrial cosmos & molten horizon gradient
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#070b14');
      bg.addColorStop(0.45, '#0e1526');
      bg.addColorStop(0.78, '#171324');
      bg.addColorStop(1, '#24110c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Colorful radial prism nebulae behind menu card
      if (effects) {
        const cyanHalo = ctx.createRadialGradient(w * 0.22, h * 0.26, 20, w * 0.22, h * 0.26, w * 0.42);
        cyanHalo.addColorStop(0, 'rgba(56, 232, 255, 0.14)');
        cyanHalo.addColorStop(1, 'rgba(56, 232, 255, 0)');
        ctx.fillStyle = cyanHalo;
        ctx.fillRect(0, 0, w, h);

        const magentaHalo = ctx.createRadialGradient(w * 0.8, h * 0.28, 20, w * 0.8, h * 0.28, w * 0.38);
        magentaHalo.addColorStop(0, 'rgba(255, 92, 214, 0.12)');
        magentaHalo.addColorStop(1, 'rgba(255, 92, 214, 0)');
        ctx.fillStyle = magentaHalo;
        ctx.fillRect(0, 0, w, h);
      }

      // Giant rotating foundry gears with subtle cyan/amber edge rims
      const drawCog = (cx, cy, r, teeth, rot, color, rimColor) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.strokeStyle = color;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = color;
        for (let i = 0; i < teeth; i++) {
          const a = (i * Math.PI * 2) / teeth;
          ctx.save();
          ctx.rotate(a);
          ctx.fillRect(r - 2, -7, 16, 14);
          ctx.restore();
        }
        ctx.restore();
      };

      drawCog(w * 0.14, h * 0.25, 112, 12, t * 0.14, 'rgba(30, 42, 64, 0.42)', 'rgba(56, 232, 255, 0.2)');
      drawCog(w * 0.86, h * 0.72, 144, 14, -t * 0.11, 'rgba(42, 46, 68, 0.38)', 'rgba(255, 154, 48, 0.22)');
      drawCog(w * 0.78, h * 0.18, 78, 10, t * 0.2, 'rgba(32, 40, 62, 0.35)', 'rgba(255, 107, 224, 0.2)');

      // Colorful sweeping catoptric prism rays
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamSweep = Math.sin(t * 0.5) * 0.1;
      const beamDefs = [
        { x1: w * 0.1, x2: w * (0.64 + beamSweep), topCol: 'rgba(255, 220, 110, 0.18)', botCol: 'rgba(255, 118, 28, 0.01)', w1: 24, w2: 110 },
        { x1: w * 0.9, x2: w * (0.34 - beamSweep), topCol: 'rgba(56, 232, 255, 0.15)', botCol: 'rgba(56, 232, 255, 0.01)', w1: 20, w2: 95 },
        { x1: w * 0.5, x2: w * (0.5 + Math.cos(t * 0.38) * 0.22), topCol: 'rgba(255, 96, 214, 0.11)', botCol: 'rgba(255, 175, 58, 0.01)', w1: 18, w2: 120 }
      ];
      for (const b of beamDefs) {
        ctx.beginPath();
        const grad = ctx.createLinearGradient(b.x1, 0, b.x2, h);
        grad.addColorStop(0, b.topCol);
        grad.addColorStop(1, b.botCol);
        ctx.fillStyle = grad;
        ctx.moveTo(b.x1 - b.w1, 0);
        ctx.lineTo(b.x1 + b.w1, 0);
        ctx.lineTo(b.x2 + b.w2, h);
        ctx.lineTo(b.x2 - b.w2, h);
        ctx.closePath();
        ctx.fill();
      }

      // Live bouncing decorative laser lines on outer wings
      if (effects) {
        const yPulse = h * (0.35 + 0.14 * Math.sin(t * 0.7));
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 228, 120, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.18);
        ctx.lineTo(w * 0.18, yPulse);
        ctx.lineTo(w * 0.06, h * 0.76);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 240, 255, 0.32)';
        ctx.beginPath();
        ctx.moveTo(w, h * 0.22);
        ctx.lineTo(w * 0.82, h - yPulse);
        ctx.lineTo(w * 0.94, h * 0.82);
        ctx.stroke();
      }
      ctx.restore();

      // Vibrant molten slag aura along the bottom edge
      const moltenGlow = 0.28 + 0.1 * Math.sin(t * 1.6);
      const slagGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
      slagGrad.addColorStop(0, 'rgba(255, 92, 20, 0)');
      slagGrad.addColorStop(0.65, `rgba(255, 92, 20, ${moltenGlow * 0.45})`);
      slagGrad.addColorStop(1, `rgba(255, 136, 36, ${moltenGlow})`);
      ctx.fillStyle = slagGrad;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      // Helper to draw a crisp glowing 4-point glitter star (additive halo, no costly shadowBlur)
      const drawSparkle = (sx, sy, rad, rot, color, alpha) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);

        // Soft glowing outer halo
        ctx.globalAlpha = alpha * 0.24;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.4, 0, Math.PI * 2);
        ctx.fill();

        // 4-point diamond glitter star rays
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -rad);
        ctx.quadraticCurveTo(rad * 0.15, -rad * 0.15, rad, 0);
        ctx.quadraticCurveTo(rad * 0.15, rad * 0.15, 0, rad);
        ctx.quadraticCurveTo(-rad * 0.15, rad * 0.15, -rad, 0);
        ctx.quadraticCurveTo(-rad * 0.15, -rad * 0.15, 0, -rad);
        ctx.closePath();
        ctx.fill();

        // White-hot center core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.8, rad * 0.25), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // Rising colorful glowing embers + twinkling 4-point glitter stars
      if (effects) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (const p of this.bgParticles) {
          p.y -= p.speed * dt;
          p.x += p.drift * dt;
          if (p.y < -0.05) {
            p.y = 1.04;
            p.x = Math.random();
          }
          if (p.x < 0) p.x = 1;
          if (p.x > 1) p.x = 0;

          const glowAlpha = 0.45 + 0.4 * Math.sin(t * 3 + p.phase);
          ctx.globalAlpha = glowAlpha;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.size, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }

        for (const g of this.bgGlitters) {
          g.y -= g.speedY * dt;
          g.x += g.driftX * dt;
          if (g.y < -0.04) {
            g.y = 1.04;
            g.x = Math.random();
          }
          if (g.x < 0) g.x = 1;
          if (g.x > 1) g.x = 0;

          const twinkle = 0.2 + 0.8 * Math.pow((Math.sin(t * g.twinkleSpeed + g.phase) + 1) * 0.5, 2);
          drawSparkle(g.x * w, g.y * h, g.size * (0.7 + 0.6 * twinkle), t * g.rotSpeed, g.color, twinkle);
        }

        // Interactive cursor glitter trail
        for (let i = this.menuSparkles.length - 1; i >= 0; i--) {
          const sp = this.menuSparkles[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
          if (sp.life <= 0) {
            this.menuSparkles.splice(i, 1);
            continue;
          }
          const alpha = clamp(sp.life / sp.maxLife, 0, 1);
          drawSparkle(sp.x, sp.y, sp.size * (0.5 + 0.8 * alpha), t * 3 + i, sp.color, alpha);
        }

        ctx.restore();
      }
    }

    renderTutorialCanvases() {
      const t = this.ambientTime;
      for (const canvas of this.tutCanvases) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const kind = canvas.getAttribute('data-demo');

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#090d15';
        ctx.fillRect(0, 0, w, h);

        if (kind === 'mirror') {
          const step = Math.floor(t * 0.8) % 2;
          const rot = step === 0 ? 135 : 225;
          ctx.strokeStyle = '#ffd966';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(24, 60);
          ctx.lineTo(110, 60);
          ctx.lineTo(110, step === 0 ? 108 : 12);
          ctx.stroke();

          ctx.save();
          ctx.translate(110, 60);
          ctx.rotate(rot * DEG_TO_RAD);
          ctx.strokeStyle = '#7cf2ff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, -22);
          ctx.lineTo(0, 22);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#8ad6ff';
          ctx.font = 'bold 10px Consolas, monospace';
          ctx.fillText(`${rot}°`, 144, 64);
        } else if (kind === 'beam') {
          ctx.strokeStyle = '#ffe078';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(20, 75);
          ctx.lineTo(105, 75);
          ctx.lineTo(195, 75);
          ctx.moveTo(105, 75);
          ctx.lineTo(105, 18);
          ctx.stroke();

          ctx.save();
          ctx.translate(105, 75);
          ctx.rotate(225 * DEG_TO_RAD);
          ctx.strokeStyle = '#a8f9ff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, -22);
          ctx.lineTo(0, 22);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#38e8ff';
          ctx.font = 'bold 9px Consolas, monospace';
          ctx.fillText('SPLITTER', 120, 30);
        } else if (kind === 'receiver') {
          const pct = (Math.sin(t * 2) + 1) * 0.5;
          ctx.strokeStyle = '#ffe278';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(25, 60);
          ctx.lineTo(132, 60);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(150, 60, 18, 0, Math.PI * 2);
          ctx.fillStyle = pct > 0.7 ? '#ffe885' : '#1d4d66';
          ctx.fill();
          ctx.strokeStyle = '#38e8ff';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(150, 60, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.strokeStyle = '#2cf5a3';
          ctx.lineWidth = 3;
          ctx.stroke();
        } else if (kind === 'switch') {
          const on = Math.floor(t * 0.9) % 2 === 1;
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = on ? '#2cf5a3' : '#ff6b78';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(58, 60);
          ctx.lineTo(155, 60);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#182232';
          ctx.fillRect(36, 40, 40, 40);
          ctx.beginPath();
          ctx.arc(56, 60, 9, 0, Math.PI * 2);
          ctx.fillStyle = on ? '#2cf5a3' : '#ff3e4e';
          ctx.fill();

          ctx.save();
          ctx.translate(155, 60);
          ctx.rotate((on ? 45 : 0) * DEG_TO_RAD);
          ctx.strokeStyle = '#ffaa38';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, -20);
          ctx.lineTo(0, 20);
          ctx.stroke();
          ctx.restore();
        } else if (kind === 'slag') {
          ctx.fillStyle = '#ff6a1a';
          ctx.fillRect(110, 36, 64, 48);
          ctx.fillStyle = '#1e1619';
          ctx.fillRect(116, 42, 24, 16);
          ctx.fillRect(144, 62, 24, 16);

          ctx.strokeStyle = '#ffe078';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(22, 60);
          ctx.lineTo(110, 60);
          ctx.stroke();

          ctx.fillStyle = '#ff5238';
          ctx.beginPath();
          ctx.arc(110, 60, 5 + 2 * Math.sin(t * 10), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(56, 232, 255, 0.5)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(32, 34, 68, 28);
          ctx.strokeRect(114, 34, 74, 28);
          ctx.fillStyle = '#9befff';
          ctx.font = 'bold 11px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('SPACE', 66, 52);
          ctx.fillText('CLICK', 151, 52);
          ctx.fillStyle = '#ffd97a';
          ctx.fillText('R: RESTART  |  ESC: PAUSE', w / 2, 90);
        }
      }
    }
  }

  // ==================== BOOTSTRAP GAME ====================
  window.addEventListener('DOMContentLoaded', () => {
    window.crucibleGame = new Game();
  });
})();
