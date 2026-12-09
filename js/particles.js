/* ==========================================================================
   CRUCIBLE CATOPTRIC — Particle, Ember, Glitter & Shockwave System
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, GLITTER_PALETTE } = NS;
  const { clamp, lerp } = NS.math;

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
            ctx.globalAlpha = alpha * twinkle * 0.25;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, rad * 1.45, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.globalAlpha = alpha * twinkle;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -rad);
          ctx.quadraticCurveTo(rad * 0.16, -rad * 0.16, rad, 0);
          ctx.quadraticCurveTo(rad * 0.16, rad * 0.16, 0, rad);
          ctx.quadraticCurveTo(-rad * 0.16, rad * 0.16, -rad, 0);
          ctx.quadraticCurveTo(-rad * 0.16, -rad * 0.16, 0, -rad);
          ctx.closePath();
          ctx.fill();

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

  NS.ParticleSystem = ParticleSystem;
})();
