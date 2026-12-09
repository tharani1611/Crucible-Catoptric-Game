/* ==========================================================================
   CRUCIBLE CATOPTRIC — Solar Collector Receiver Entity
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { LOGICAL_HEIGHT } = NS;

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

    containsPoint(px, py) {
      return Math.hypot(px - this.x, py - this.y) <= this.radius + 8;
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
        if (prevCharge < 1 && this.charge >= 1) {
          this.flareAnim = 1;
          if (typeof audio.playReceiverCharged === 'function') {
            audio.playReceiverCharged();
          }
          if (effectsEnabled) {
            particles.spawnRing(this.x, this.y, 84, '#2cf5a3', 0.55);
            particles.spawnBurst(this.x, this.y, 20, '#ffffff', 60, 190, 0.65, 3);
          }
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

      // Label (auto-flip above when near bottom chamber border)
      const labelY = this.y + this.radius + 26 > LOGICAL_HEIGHT - 12
        ? -(this.radius + 16)
        : this.radius + 22;
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = powered ? '#fff3a8' : '#8da5c4';
      const pct = Math.round(this.charge * 100);
      ctx.fillText(`${this.id} ${pct}%`, 0, labelY);

      ctx.restore();
    }
  }

  NS.Receiver = Receiver;
})();
