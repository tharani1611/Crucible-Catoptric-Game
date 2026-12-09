/* ==========================================================================
   CRUCIBLE CATOPTRIC — Mechanical & Timed Actuator Switch Entity
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { LOGICAL_HEIGHT } = NS;
  const { clamp, lerp, drawRoundedRect } = NS.math;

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
      this.rotateMirrors = cfg.rotateMirrors || [];
      this.toggleMirrorsActive = cfg.toggleMirrorsActive || [];
      this.toggleGates = cfg.toggleGates || [];
      this.toggleHazards = cfg.toggleHazards || [];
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
      drawRoundedRect(ctx, -this.radius, -this.radius, this.radius * 2, this.radius * 2, 8);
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

      // Label plate (auto-position above if near bottom chamber frame)
      const labelY = this.y + this.radius + 22 > LOGICAL_HEIGHT - 12
        ? -(this.radius + 14)
        : this.radius + 16;
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.isOn ? '#99ffd9' : '#d6a4aa';
      const stateStr = this.timedDuration > 0 && this.isOn
        ? `${this.label} (${this.timeRemaining.toFixed(1)}s)`
        : `${this.label} · ${this.isOn ? 'ON' : 'OFF'}`;
      ctx.fillText(stateStr, 0, labelY);

      ctx.restore();
    }
  }

  NS.Switch = Switch;
})();
