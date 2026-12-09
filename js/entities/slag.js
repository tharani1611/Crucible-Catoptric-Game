/* ==========================================================================
   CRUCIBLE CATOPTRIC — Molten Cooling Slag Hazard Entity
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { clamp, lerp, intersectRayRect, drawRoundedRect } = NS.math;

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
      this.phaseTimeRemaining = 0;
    }

    containsPoint(px, py) {
      return Math.abs(px - this.x) <= this.w / 2 + 6 && Math.abs(py - this.y) <= this.h / 2 + 6;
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
        this.phaseTimeRemaining = this.active ? total - t : this.dormantDuration - t;
      }

      if (this.active && effectsEnabled && particles && Math.random() < 0.14) {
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
        ctx.beginPath();
        drawRoundedRect(ctx, -hw, -hh, this.w, this.h, 8);
        ctx.fillStyle = this.isPreWarning ? 'rgba(72, 30, 16, 0.75)' : 'rgba(14, 20, 30, 0.78)';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = this.isPreWarning ? '#ff9933' : 'rgba(92, 120, 152, 0.42)';
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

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
        const label = this.mode === 'timed'
          ? (this.isPreWarning ? `HEATING ${this.phaseTimeRemaining.toFixed(1)}s` : `SAFE ${this.phaseTimeRemaining.toFixed(1)}s`)
          : 'VENTED · SAFE';
        ctx.fillText(label, 0, 0);
        ctx.restore();
        return;
      }

      const pulse = 0.78 + 0.22 * Math.sin(this.animTime * 4.2);

      if (effectsEnabled) {
        ctx.shadowBlur = this.hitThisFrame ? 26 : 16;
        ctx.shadowColor = this.hitThisFrame ? '#ff3c24' : '#ff6f1c';
      }

      const glowGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(hw, hh) * 1.1);
      glowGrad.addColorStop(0, `rgba(255, 196, 66, ${0.85 * pulse})`);
      glowGrad.addColorStop(0.55, `rgba(255, 86, 18, ${0.88 * pulse})`);
      glowGrad.addColorStop(1, 'rgba(65, 16, 6, 0.95)');

      ctx.beginPath();
      drawRoundedRect(ctx, -hw, -hh, this.w, this.h, 8);
      ctx.fillStyle = glowGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.hitThisFrame ? '#ff4433' : '#ff9436';
      ctx.stroke();
      ctx.shadowBlur = 0;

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
          drawRoundedRect(ctx, cx, cy, cw, ch, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 130, 40, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      ctx.font = 'bold 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd9a8';
      ctx.fillText(this.mode === 'timed' ? `SLAG ${this.phaseTimeRemaining.toFixed(1)}s` : 'SLAG CRUST', 0, 0);

      if (effectsEnabled) {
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

  NS.SlagHazard = SlagHazard;
})();
