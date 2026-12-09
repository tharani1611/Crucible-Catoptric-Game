/* ==========================================================================
   CRUCIBLE CATOPTRIC — Parabolic & Crystal-Splitter Mirror Entity
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { LOGICAL_WIDTH, DEG_TO_RAD } = NS;
  const { normalizeDeg, shortestAngleDelta, clamp, lerp, drawRoundedRect } = NS.math;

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

    render(ctx, isSelected, isHovered, effectsEnabled, showGuides = false) {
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
        const isAligned = a === this.rotation;
        const rIn = isAligned ? this.size - 1 : this.size + 1;
        const rOut = this.size + 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(r) * rIn, Math.sin(r) * rIn);
        ctx.lineTo(Math.cos(r) * rOut, Math.sin(r) * rOut);
        ctx.strokeStyle = isAligned ? '#38e8ff' : 'rgba(149, 165, 189, 0.25)';
        ctx.lineWidth = isAligned ? 2.4 : 1.4;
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

      // Optical normal guide line when selected/hovered and guides enabled
      if (showGuides && (isSelected || isHovered)) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = this.isSplitter
          ? 'rgba(114, 244, 255, 0.5)'
          : 'rgba(255, 232, 130, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(s + 30, 0);
        ctx.stroke();
        ctx.restore();
      }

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
        const gearNote = this.coupledTargets.length > 0
          ? ` [GEAR->${this.coupledTargets.join(',')}]`
          : '';
        const badgeText = `${this.id} · ${this.rotation}°` +
          (this.isSplitter ? ' [SPLIT]' : '') +
          (this.switchLocked ? ` [${this.controlledBySwitch || 'SWITCH'}]` : '') +
          gearNote;
        ctx.font = 'bold 11px Consolas, monospace';
        const tw = ctx.measureText(badgeText).width + 14;
        const bx = clamp(this.x - tw / 2, 8, LOGICAL_WIDTH - tw - 8);
        const by = this.y - this.size - 32 < 8 ? this.y + this.size + 14 : this.y - this.size - 32;
        ctx.beginPath();
        drawRoundedRect(ctx, bx, by, tw, 20, 4);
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

  NS.Mirror = Mirror;
})();
