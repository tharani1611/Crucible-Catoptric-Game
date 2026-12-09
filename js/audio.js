/* ==========================================================================
   CRUCIBLE CATOPTRIC — Procedural Web Audio Synthesizer
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;

  class AudioManager {
    constructor(storage) {
      this.storage = storage;
      this.ctx = null;
      this.musicGain = null;
      this.musicFilter = null;
      this.musicOscs = [];
      this.musicActive = false;
      this.musicStopTimer = null;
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

      if (this.musicStopTimer) {
        clearTimeout(this.musicStopTimer);
        this.musicStopTimer = null;
      }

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
          return { osc, lfo, lfoGain };
        });

        filter.connect(master);
        master.connect(ctx.destination);

        this.musicGain = master;
        this.musicFilter = filter;
        this.musicOscs = oscs;
        this.musicActive = true;
      } catch (_err) {
        // Ignore audio init errors before user gesture
      }
    }

    stopAmbientMusic() {
      if (!this.musicActive || !this.ctx) return;
      const oscs = this.musicOscs;
      const gain = this.musicGain;
      const filter = this.musicFilter;

      try {
        const now = this.ctx.currentTime;
        if (gain) {
          gain.gain.setTargetAtTime(0.0001, now, 0.25);
        }
        this.musicStopTimer = setTimeout(() => {
          this.musicStopTimer = null;
          oscs.forEach(({ osc, lfo, lfoGain }) => {
            try { osc.stop(); } catch (_e) {}
            try { lfo.stop(); } catch (_e) {}
            try { osc.disconnect(); } catch (_e) {}
            try { lfo.disconnect(); } catch (_e) {}
            try { lfoGain.disconnect(); } catch (_e) {}
          });
          try { if (filter) filter.disconnect(); } catch (_e) {}
          try { if (gain) gain.disconnect(); } catch (_e) {}
        }, 650);
      } catch (_err) {}

      this.musicOscs = [];
      this.musicGain = null;
      this.musicFilter = null;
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
      osc.onended = () => {
        try { osc.disconnect(); } catch (_e) {}
        try { gain.disconnect(); } catch (_e) {}
      };
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() {
      this.playTone(680, 920, 0.06, 'triangle', 0.09);
    }

    playMirrorRotate(isCoupled = false) {
      this.playTone(210, 340, 0.09, 'sawtooth', 0.07);
      this.playTone(540, 420, 0.07, 'sine', 0.06, 0.03);
      if (isCoupled) {
        this.playTone(420, 560, 0.08, 'triangle', 0.05, 0.045);
      }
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

    playReceiverCharged() {
      this.playTone(880, 1318.5, 0.24, 'sine', 0.09);
      this.playTone(1760, 1760, 0.2, 'triangle', 0.04, 0.05);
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

  NS.AudioManager = AudioManager;
})();
